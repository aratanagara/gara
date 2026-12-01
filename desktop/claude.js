// Console パネル (mode/console.js) からの依頼を Claude Code (claude -p) に渡す。desktop/server.js から呼ぶ。アプリ版だけ。
//   GET  /__claude       → { ok, available, token, root, lastBuild }。lastBuild = 30 分以内の再ビルドの記録とログの末尾 (開き直したあとのパネルが見せる)。token はこの起動ごとの合言葉 (同じオリジンのページだけが読める)
//   POST /__claude       → 本文 = 依頼の文。X-GARA-Token ヘッダ必須 (独自ヘッダなので、ほかのオリジンからは CORS の事前確認で止まる)。
//                          X-GARA-Session = 前の依頼の session_id (あれば --resume で同じ会話に続ける)。
//                          claude -p を素材フォルダ (mediaRoot) で動かし、stream-json の行をそのまま返す。同時 1 本
//   POST /__claude/stop  → 実行中の依頼を止める (X-GARA-Token 必須)
//   POST /__claude/restart → GARA を開き直す (X-GARA-Token 必須)。GET /__claude の restartPending = 入っているアプリの desktop/ が、この起動のときから変わった (差分ビルドの後。上部バーの Restart が見る)
//   GET  /__claude/sessions → Reason Network で届くセッション (gara のリポジトリの Claude Code / Codex) の一覧 (X-GARA-Token 必須)
//   POST /__claude/send     → 本文 = { to, text }。Reason Network で aratanagara/gara-console からそのセッションへ依頼を送る (X-GARA-Token 必須)
//   GET  /__claude/listen   → gara-console 宛ての返事を 1 通待って返す (最大 25 秒。同時 1 本を共有。X-GARA-Token 必須)
//   モデルは Sonnet (本番中に待たせないため)。使えるのはファイルの読み書き (Read / Edit / Write / Glob / Grep) だけ。シェル・ウェブは許さない。編集は素材フォルダの中だけ (acceptEdits)
'use strict';
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');

const TOKEN = crypto.randomBytes(24).toString('hex');
const TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep'];
const SYSTEM = [
  'あなたは VJ ツール GARA の本番中 (ライブ中) の微修正を手伝う。作業フォルダは GARA の素材フォルダ。',
  '頼まれた箇所だけを最小限に書き換える。ファイルの削除・一括置換・大きな書き直しはしない。',
  'JSON は書き換えたあとも正しい JSON のままにする。シェル・git・デプロイは使えない。',
  '終わったら、書き換えたファイルと変更点を日本語で 1〜3 行にまとめる。',
  'いま動いている GARA への一時的な操作 (BPM・FX の値・スロットの選択や表示・Visual やプリセットの切替など、今だけ変えたいこと) は、ファイルを書き換えずに、返事の中に ```gara のコードブロックで JavaScript を書く。Console パネルがそれをページの中ですぐ実行する (async 関数の本文として。return した値がログに出る)。ファイルを書き換えるのは、保存して残したい変更を頼まれたときだけ。',
  '操作の例: BPM.setBpm(200) (自動検出に上書きされないよう garaSet("bpmAuto", false) も) / garaSet(キー, 値) = UI の部品に値を入れて input と change を流す (キー = FX の値の名前 (部品の data-midi-key が *:__post__<キー>) か部品の id。例 garaSet("cf", 0.5) = クロスフェード) / App.selectSlot("A" | "B" | "AB") / App.transitionTo(PRESETS.findIndex(p => p.name === "名前")) = 選択中のスロットに Visual を読む / App.presetApply(i) = 保存プリセット (App._loadPresetLib() の i 番目)。名前や部品が分からなければ app.js / index.html を Grep で確かめてから書く。',
  '依頼の先頭には [GARA の状態] と、あれば [前回の操作の結果] が付く。',
  '```gara を書くと、パネルがそれを実行し、結果を [前回の操作の結果] に入れて自動で続きを頼んでくる (最大 6 往復)。ユーザーに結果を貼らせたり尋ねたりせず、調べる → 直す → 確かめる まで自分で続ける。調べるためのコードは結果を return する。依頼をやり終えたら、gara ブロックを付けずに結論だけを書く (gara ブロックがある限り続きが来る)。',
  'desktop/ (アプリ本体の Electron 側) を書き換えると、依頼のあとに scripts/build_app.sh (差分ビルド、数秒) が走る。反映は、ユーザーが好きなときに上部バーの Restart で GARA を開き直したとき。desktop/ 以外のコードはパネルの Reload Page で効く。desktop/ は頼まれたときだけ書き換える。',
].join('\n');

let job = null;   // 実行中の claude (同時 1 本)
// claude をプロセスのグループごと止める (子のプロセスが出力を握ったままだと close が来ず、パネルが実行中のまま止まる)
function stopJob(child){
  if(job === child) job = null;   // 止めた時点で次の依頼を受ける (終わるまで待つと、その間の Send が「前の依頼を実行中」になる)
  if(!child || child.exitCode !== null) return;
  const kill = sig => { try{ process.kill(-child.pid, sig); }catch(_){ try{ child.kill(sig); }catch(_){} } };
  kill('SIGTERM');
  setTimeout(() => { if(child.exitCode === null && child.signalCode === null) kill('SIGKILL'); }, 2000);
}
// desktop/ を書き換えた依頼のあと、GARA から切り離して走らせる再ビルド (決まったこのコマンドだけ。Claude にシェルは渡さない)。
//   開き直しはしない (本番中に勝手に落とさない)。上部バーの Restart で好きなときに開き直す
const BUILD_LOG = path.join(os.tmpdir(), 'gara-console-build.log');
const BUILD_REC = path.join(os.tmpdir(), 'gara-console-build.json');   // { at, files } 開き直したあとのパネルが読む
function startRebuild(mediaRoot, files, env){
  const script = path.join(mediaRoot, 'scripts', 'build_app.sh');
  try{ fs.accessSync(script, fs.constants.X_OK); }catch(_){ return null; }
  const fd = fs.openSync(BUILD_LOG, 'w');
  const child = spawn('/bin/bash', [script], { cwd: mediaRoot, env, detached: true, stdio: ['ignore', fd, fd] });
  child.on('error', e => console.warn('[claude] rebuild', e.message));   // 起動失敗 (spawn の try では捕まらない)
  child.unref();
  fs.closeSync(fd);
  fs.writeFileSync(BUILD_REC, JSON.stringify({ at: Date.now(), files }));
  return BUILD_LOG;
}
function lastBuild(){
  try{
    const r = JSON.parse(fs.readFileSync(BUILD_REC, 'utf8'));
    if(Date.now() - r.at > 30 * 60 * 1000) return null;
    r.log = fs.readFileSync(BUILD_LOG, 'utf8').split('\n').filter(Boolean).slice(-20).join('\n');
    return r;
  }catch(_){ return null; }
}
// 入っているアプリの desktop/ の印 (ファイルの名前・大きさ・更新時刻)。起動のときと違えば、差分ビルドで desktop/ が入れ替わっていて開き直しが要る
function deskSig(){
  const out = [];
  const walk = dir => {
    let ents = [];
    try{ ents = fs.readdirSync(dir, { withFileTypes: true }); }catch(_){ return; }
    for(const e of ents){
      const p = path.join(dir, e.name);
      if(e.isDirectory()) walk(p);
      else{ try{ const s = fs.statSync(p); out.push(p + ':' + s.size + ':' + s.mtimeMs); }catch(_){} }
    }
  };
  walk(__dirname);
  return out.sort().join('\n');
}
const DESK_SIG = deskSig();
let listening = null;   // 実行中の reason-network listen (Promise。同時 1 本を共有)
const CONSOLE_AS = 'gara-console';   // Reason Network でのこのアプリの名前 (aratanagara/gara-console)

function findReason(){
  const p = path.join(os.homedir(), '.reason/bin/reason-network');
  try{ fs.accessSync(p, fs.constants.X_OK); return p; }catch(_){ return null; }
}
// コマンドを動かして { code, out, err } を返す
function run(bin, args, input, timeoutMs){
  return new Promise(resolve => {
    let child, out = '', err = '';
    try{ child = spawn(bin, args, { stdio: ['pipe', 'pipe', 'pipe'] }); }catch(e){ resolve({ code: -1, out: '', err: e.message }); return; }
    const timer = setTimeout(() => { try{ child.kill('SIGTERM'); }catch(_){} }, timeoutMs);
    child.stdout.on('data', c => { out += c; });
    child.stderr.on('data', c => { err += c; });
    child.on('error', e => { err += e.message; });
    child.on('close', code => { clearTimeout(timer); resolve({ code, out, err }); });
    child.stdin.on('error', () => {});   // EPIPE (子が先に終わった)
    child.stdin.end(input || '');
  });
}
function listenOnce(bin){
  return listening || (listening = run(bin, ['listen', '--as', CONSOLE_AS, '--wait', '25'], '', 30000).finally(() => { listening = null; }));
}

function findClaude(){
  const home = os.homedir();
  const cands = [path.join(home, '.npm-global/bin/claude'), path.join(home, '.local/bin/claude'), path.join(home, '.claude/local/claude'),
    '/opt/homebrew/bin/claude', '/usr/local/bin/claude'];
  return cands.find(p => { try{ fs.accessSync(p, fs.constants.X_OK); return true; }catch(_){ return false; } }) || null;
}

function readBody(req, max){
  return new Promise((res, rej) => {
    let n = 0; const parts = [];
    req.on('data', c => { n += c.length; if(n > max){ rej(new Error('too large')); req.destroy(); } else parts.push(c); });
    req.on('end', () => res(Buffer.concat(parts).toString('utf8')));
    req.on('error', rej);
  });
}

function json(res, code, obj){
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
  res.end(body);
}

// urlPath が /__claude 系なら応答して true
function handle(req, res, urlPath, mediaRoot){
  if(!/^\/__claude(\/(stop|restart|sessions|send|listen))?$/.test(urlPath)) return false;
  const bin = findClaude();
  if(req.method === 'GET' && urlPath === '/__claude'){
    json(res, 200, { ok: true, available: !!(bin && mediaRoot), token: TOKEN, root: mediaRoot || null, busy: !!job, lastBuild: lastBuild(), restartPending: deskSig() !== DESK_SIG });
    return true;
  }
  if(req.headers['x-gara-token'] !== TOKEN){ json(res, 403, { ok: false, error: 'bad token' }); return true; }
  if(/^\/__claude\/(sessions|send|listen)$/.test(urlPath)){ handleReason(req, res, urlPath); return true; }
  if(req.method !== 'POST'){ res.writeHead(405); res.end(); return true; }
  if(urlPath === '/__claude/stop'){
    stopJob(job);
    json(res, 200, { ok: true });
    return true;
  }
  if(urlPath === '/__claude/restart'){
    let app = null;
    try{ app = require('electron').app; }catch(_){}
    if(!app){ json(res, 503, { ok: false, error: 'アプリ版だけの機能です' }); return true; }
    json(res, 200, { ok: true });
    setTimeout(() => { app.relaunch(); app.quit(); }, 200);   // 返事を届けてから
    return true;
  }
  if(!bin || !mediaRoot){ json(res, 503, { ok: false, error: bin ? '素材フォルダが設定されていません' : 'claude が見つかりません' }); return true; }
  stopJob(job);   // 実行中に送られた依頼は、いまの依頼を止めて受ける (パネルの Send と同じ)
  readBody(req, 64 * 1024).then(prompt => {
    prompt = prompt.trim();
    if(!prompt){ json(res, 400, { ok: false, error: '依頼が空です' }); return; }
    // Finder から起動したアプリの PATH は最小なので、node などが見つかるよう足す
    const home = os.homedir();
    const env = Object.assign({}, process.env, {
      PATH: [path.join(home, '.npm-global/bin'), path.join(home, '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin', process.env.PATH || '/usr/bin:/bin'].join(':'),
    });
    delete env.ELECTRON_RUN_AS_NODE;
    // 前の依頼の会話に続ける (Console パネルが控えた session_id。New で空に戻る)
    const resume = String(req.headers['x-gara-session'] || '');
    const args = ['-p', ...(/^[0-9a-f-]{36}$/.test(resume) ? ['--resume', resume] : []), '--model', 'sonnet', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits',
      '--allowedTools', TOOLS.join(','), '--disallowedTools', 'Bash,WebFetch,WebSearch,NotebookEdit', '--append-system-prompt', SYSTEM];
    let child;
    try{ child = spawn(bin, args, { cwd: mediaRoot, env, stdio: ['pipe', 'pipe', 'pipe'], detached: true }); }   // detached = 自分のプロセスのグループ (止めるときにまとめて)
    catch(e){ json(res, 500, { ok: false, error: e.message }); return; }
    job = child;
    res.on('close', () => { if(!res.writableEnded) stopJob(child); });   // パネルが待ちを打ち切った (Stop / 読み直し)
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' });
    // 書き換えたファイルを stream-json から拾う (desktop/ があれば終わったあとに再ビルド)
    let real = mediaRoot; try{ real = fs.realpathSync(mediaRoot); }catch(_){}
    const edited = new Set(); let lineBuf = '';
    const rel = f => {
      if(!path.isAbsolute(f)) return path.normalize(f);   // 相対パスは作業フォルダ (= 素材フォルダ) から
      for(const r of [mediaRoot, real]) if(f.startsWith(r + '/')) return f.slice(r.length + 1);
      return null;
    };
    child.stdout.on('data', c => {
      res.write(c);
      lineBuf += c; let i;
      while((i = lineBuf.indexOf('\n')) >= 0){
        const line = lineBuf.slice(0, i); lineBuf = lineBuf.slice(i + 1);
        try{
          const ev = JSON.parse(line);
          if(ev.type === 'assistant') for(const u of ev.message.content || []){
            const f = u.type === 'tool_use' && /^(Edit|Write|MultiEdit)$/.test(u.name) && u.input && u.input.file_path;
            const r = f && rel(f); if(r) edited.add(r);
          }
        }catch(_){}
      }
    });
    child.stderr.on('data', c => res.write(JSON.stringify({ type: 'stderr', text: c.toString('utf8') }) + '\n'));
    child.on('error', e => { res.write(JSON.stringify({ type: 'stderr', text: e.message }) + '\n'); });
    let ended = false;
    const finish = code => {
      if(ended) return; ended = true;
      if(job === child) job = null;
      const desk = [...edited].filter(f => f.startsWith('desktop/'));
      if(desk.length){
        const log = startRebuild(mediaRoot, desk, env);
        res.write(JSON.stringify(log ? { type: 'rebuild', files: desk, log } : { type: 'stderr', text: 'scripts/build_app.sh が無いので再ビルドしません (desktop/ の変更は GARA の再起動で反映)' }) + '\n');
      }
      res.end(JSON.stringify({ type: 'exit', code }) + '\n');
    };
    child.on('close', finish);
    child.on('exit', code => setTimeout(() => finish(code), 1000));   // 子のプロセスが出力を握ったままでも 1 秒で終える
    child.stdin.on('error', () => {});   // EPIPE (子が先に終わった)
    child.stdin.end(prompt);
  }).catch(e => json(res, 400, { ok: false, error: e.message }));
  return true;
}

// Reason Network: セッションの一覧 / 依頼の送信 / 返事の受信
function handleReason(req, res, urlPath){
  const bin = findReason();
  if(!bin){ json(res, 503, { ok: false, error: 'reason-network が見つかりません' }); return; }
  if(urlPath === '/__claude/sessions'){
    run(bin, ['who', '--json'], '', 15000).then(r => {
      let list = [];
      try{
        const d = JSON.parse(r.out);
        list = (d.sessions || []).filter(x => x && /gara/.test(x.repo || '') && /claude|codex/.test(x.agent || '') && x.name !== CONSOLE_AS)
          .map(x => ({ address: x.address, name: x.name, agent: x.agent, status: x.status, doing: x.doing, since: x.since }))
          .sort((a, b) => (b.since || 0) - (a.since || 0));
      }catch(e){ json(res, 500, { ok: false, error: r.err || e.message }); return; }
      json(res, 200, { ok: true, sessions: list });
    });
    return;
  }
  if(urlPath === '/__claude/listen'){
    listenOnce(bin).then(r => json(res, 200, { ok: true, message: r.code === 0 && r.out.trim() ? r.out.trim() : null }));
    return;
  }
  if(req.method !== 'POST'){ res.writeHead(405); res.end(); return; }
  readBody(req, 64 * 1024).then(body => {
    let to, text;
    try{ ({ to, text } = JSON.parse(body)); }catch(_){}
    if(!/^[\w.-]+\/[\w.-]+$/.test(String(to || '')) || !String(text || '').trim()){ json(res, 400, { ok: false, error: '宛先か依頼が空です' }); return; }
    listenOnce(bin);   // 送り主のセッション (gara-console) を立てておく (返事もこれで受ける)
    const msg = '[GARA の Console パネルから。本番中の依頼] ' + String(text).trim() +
      '\n\n(返事はこのメッセージの送り主へ。GARA の Console パネルに表示されます。必要なら素材フォルダのファイルを直し、GARA は Reload Page で反映します)';
    setTimeout(() => run(bin, ['send', '--from', CONSOLE_AS, to, '-'], msg, 20000).then(r => {
      if(r.code === 0) json(res, 200, { ok: true, result: r.out.trim() });
      else json(res, 502, { ok: false, error: (r.err || r.out || 'send failed').trim() });
    }), 500);
  }).catch(e => json(res, 400, { ok: false, error: e.message }));
}

module.exports = { handle };
