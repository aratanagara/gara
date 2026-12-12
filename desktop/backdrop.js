// Projector の下敷き。GARA が落ちた・リロードした・Cmd + Q で終了したとき、外部画面にデスクトップを出さず、直前の映像を流す。
//   同じ GARA の実行ファイルを --gara-backdrop 付きで別プロセスとして立てる (main.js の先頭で振り分け)。GARA 本体が落ちても再起動しても残る。
//   直前の映像 = userData/backdrop-clip.mp4 (ページの backdrop-clip.js が Projector を全画面にしている間、直前 8 秒を数秒ごとに書く)。
//   下敷きはそれを最後のフレームから逆向きに、Ping-Pong (往復) で流す (desktop/backdrop.html。デコードは Movie の逆再生と同じ MovieReverse、Dither Blur 1.0 を掛ける)。
//   直前の映像が無い・読めないときは、同梱の desktop/backdrop-fallback.mp4 (保存プリセット P134 eyrie logo を録ったもの) を同じく往復で流す (Dither Blur は掛けない)。それも無ければ黒。
//   やり取りは状態ファイル userData/backdrop.json だけ:
//     { display: 全画面にしている Projector の画面 id (無ければ null), alive: Projector の窓がある, beat: 本体の生存の合図 (ms),
//       hold: ループを出し続ける (ms。リロード・描画プロセスが落ちた・ハング・Cmd + Q。ページが生の絵を出したら 0), quit: 本体が普通に終了した }
//   下敷きは 0.2 秒ごとに読み、display があって「Projector が無い (alive=false、または beat が 1.5 秒途絶えた)」か hold のときに出す。
//   出すときは Projector より上 (screen-saver の層)。Projector が生きている間に出すとき (hold) と、消すときはフェードでつなぐ。
//   hold は HOLD_MAX 経っても生の絵の知らせが来なければ外す (ループを出し続けない)。quit なら終わる。
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const FLAG = '--gara-backdrop';
const SCHEME = 'garabd';   // 下敷きのページ・mediabunny・映像を配る (同じオリジンにして fetch を通す)
const HOLD_MAX = 40000;
const FADE_IN = 300, FADE_OUT = 1200;
const isBackdrop = () => process.argv.includes(FLAG);
const stateFileArg = () => { const a = process.argv.find(x => x.startsWith('--gara-backdrop-state=')); return a ? a.slice(a.indexOf('=') + 1) : null; };
const clipFile = (stateFile) => path.join(path.dirname(stateFile), 'backdrop-clip.mp4');

function readState(file){ try{ return JSON.parse(fs.readFileSync(file, 'utf8')); }catch(_){ return {}; } }
function writeState(file, st){ try{ fs.writeFileSync(file + '.tmp', JSON.stringify(st)); fs.renameSync(file + '.tmp', file); }catch(_){} }

// ── 本体 (main.js) の側 ──
function controller(app, root){
  const file = path.join(app.getPath('userData'), 'backdrop.json');
  const st = Object.assign({ display: null, alive: false, beat: 0, hold: 0, quit: false, pid: 0 }, readState(file));
  const crashed = !st.quit && st.display != null;   // 前回は普通に終了していない (落ちた・ループを残して終了した) のに Projector を全画面にしていた
  st.quit = false;
  st.hold = crashed ? Date.now() : 0;   // 落ちたあとの起動: Projector を開き直して生の絵が出るまでループを出す
  let kept = false;   // Cmd + Q でループを残して終了するところ (このあとの display の変更は無視する)
  let _saving = false, _saveDirty = false;
  const saveAsync = () => {
    st.beat = Date.now();
    if(_saving){ _saveDirty = true; return; }
    _saving = true;
    const snap = { display: st.display, alive: st.alive, beat: st.beat, hold: st.hold, quit: st.quit };
    fs.promises.readFile(file, 'utf8').then(t => { try{ return JSON.parse(t); }catch(_){ return {}; } }, () => ({})).then(cur => {
      const payload = JSON.stringify(Object.assign(cur, snap));
      const tmp = file + '.tmp';
      return fs.promises.writeFile(tmp, payload).then(() => fs.promises.rename(tmp, file));
    }).catch(() => {}).finally(() => {
      _saving = false;
      if(_saveDirty){ _saveDirty = false; saveAsync(); }
    });
  };
  const saveSync = () => { st.beat = Date.now(); writeState(file, Object.assign(readState(file), { display: st.display, alive: st.alive, beat: st.beat, hold: st.hold, quit: st.quit })); };
  const running = () => { const p = readState(file).pid; if(!p) return false; try{ process.kill(p, 0); return true; }catch(_){ return false; } };
  const ensure = () => {
    if(running()) return;
    const args = (process.defaultApp ? [root] : []).concat([FLAG, '--gara-backdrop-state=' + file]);
    try{ const c = spawn(process.execPath, args, { detached: true, stdio: 'ignore' }); c.on('error', e => console.warn('[backdrop]', e.message)); c.unref(); }catch(e){ console.warn('[backdrop]', e.message); }   // 起動失敗の 'error' は後から出る
  };
  setInterval(saveAsync, 500);   // 生存の合図 (メインスレッドをブロックしない非同期書き出し)
  saveSync();
  if(crashed) ensure();
  return {
    crashed,                                   // 起動時: 前回は落ちる前に Projector を全画面にしていた
    clipPath: clipFile(file),
    lastDisplay: () => st.display,
    // Projector を全画面にした (displayId) / 窓に戻した・閉じた (null)
    setDisplay(id){ if(kept) return; st.display = id; if(id == null) st.hold = 0; saveAsync(); if(id != null) ensure(); },
    setAlive(on){ st.alive = !!on; saveAsync(); },
    // ループを出す (Projector を全画面にしているときだけ) / ページが生の絵を出した
    hold(){ if(st.display == null) return; st.hold = Date.now(); saveAsync(); ensure(); },
    ready(){ if(!st.hold || kept) return; st.hold = 0; saveAsync(); },
    // Cmd + Q: Projector を全画面にしていればループを残して終わる (true)。次に開いたときは落ちたときと同じく Projector を開き直す
    keep(){ if(st.display == null) return false; kept = true; st.hold = Date.now(); saveSync(); ensure(); return true; },
    quit(){ if(kept) return; st.quit = true; st.display = null; st.alive = false; st.hold = 0; saveSync(); },
  };
}

// ── 下敷きのプロセスの側 ──
function runBackdrop(app){
  const { BrowserWindow, screen, protocol } = require('electron');
  const file = stateFileArg();
  if(!file){ app.exit(0); return; }
  // 本体と別の userData にする (二重起動のロック・保存先を本体と分ける)
  app.setPath('userData', path.join(path.dirname(file), 'backdrop-process'));
  if(process.platform === 'darwin' && app.dock) app.dock.hide();
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
  const FILES = {
    '/backdrop.html': [path.join(__dirname, 'backdrop.html'), 'text/html'],
    '/mediabunny.min.js': [path.join(__dirname, '..', 'vendor', 'mediabunny.min.js'), 'text/javascript'],
    '/video-reverse.js': [path.join(__dirname, '..', 'mode', 'video-reverse.js'), 'text/javascript'],
    '/ditherblur.js': [path.join(__dirname, '..', 'ditherblur.js'), 'text/javascript'],
    '/clip.mp4': [clipFile(file), 'video/mp4'],
    '/fallback.mp4': [path.join(__dirname, 'backdrop-fallback.mp4'), 'video/mp4'],   // 直前の映像が無い・読めないとき (P134 eyrie logo を録ったもの)
  };
  // 下敷きは GARA.app と同じ実行ファイルなので、本体が止まっている間に GARA のアイコンを押すと、macOS は新しく起動せず
  // この下敷きを前に出すだけになる (activate)。そのときは代わりに本体を起動する (本体の合図が途絶えているときだけ。連打は 15 秒まとめる)
  let launchedAt = 0;
  app.on('activate', () => {
    const st = readState(file);
    if(Date.now() - (st.beat || 0) < 1500 || Date.now() - launchedAt < 15000) return;
    launchedAt = Date.now();
    try{ const c = spawn(process.execPath, process.defaultApp ? [app.getAppPath()] : [], { detached: true, stdio: 'ignore' }); c.on('error', e => console.warn('[backdrop]', e.message)); c.unref(); }catch(e){ console.warn('[backdrop]', e.message); }
  });
  app.whenReady().then(() => {
    protocol.handle(SCHEME, async (req) => {
      const f = FILES[new URL(req.url).pathname];
      if(!f) return new Response('', { status: 404 });
      try{ return new Response(await fs.promises.readFile(f[0]), { headers: { 'Content-Type': f[1], 'Cache-Control': 'no-store' } }); }
      catch(_){ return new Response('', { status: 404 }); }
    });
    writeState(file, Object.assign(readState(file), { pid: process.pid }));
    const w = new BrowserWindow({ show: false, frame: false, backgroundColor: '#000000', skipTaskbar: true, focusable: false, hasShadow: false,
      enableLargerThanScreen: true, webPreferences: { backgroundThrottling: false } });
    w.loadURL(SCHEME + '://app/backdrop.html');
    const js = (code) => w.webContents.executeJavaScript(code, true).catch(() => null);
    let shownOn = null, fadeT = null, fadingOut = false, opacity = 1;
    const setOp = (v) => { opacity = v; w.setOpacity(v); };
    const fade = (to, ms, done) => {
      clearInterval(fadeT); fadeT = null;
      if(ms <= 0){ setOp(to); if(done) done(); return; }
      const from = opacity, t0 = Date.now();
      fadeT = setInterval(() => {
        const k = Math.min(1, (Date.now() - t0) / ms);
        setOp(from + (to - from) * k);
        if(k >= 1){ clearInterval(fadeT); fadeT = null; if(done) done(); }
      }, 16);
    };
    const hideNow = () => {
      clearInterval(fadeT); fadeT = null; fadingOut = false;
      shownOn = null;
      js('BD.stop()');
      if(process.platform === 'darwin') w.setSimpleFullScreen(false);
      w.hide();
      setOp(1);
    };
    const show = async (d, over) => {   // over = Projector がまだ映っている上に出す (フェードで重ねる)
      clearInterval(fadeT); fadeT = null;
      shownOn = d.id;
      setOp(over ? 0 : 1);
      w.setBounds(d.bounds);
      if(process.platform === 'darwin') w.setSimpleFullScreen(true); else w.setFullScreen(true);
      w.setAlwaysOnTop(true, 'screen-saver');
      w.showInactive();
      await js('BD.play()');   // 最初のフレームを描くまで待つ (映像が無ければ黒のまま)
      if(over && shownOn === d.id && !fadingOut) fade(1, FADE_IN);
    };
    setInterval(() => {
      const st = readState(file);
      if(st.pid && st.pid !== process.pid){ app.exit(0); return; }   // 別の下敷きに入れ替わった
      if(st.quit){ app.exit(0); return; }
      const lost = !st.alive || Date.now() - (st.beat || 0) > 1500;
      const hold = !!st.hold && Date.now() - st.hold < HOLD_MAX;
      const d = st.display != null && (lost || hold) ? screen.getAllDisplays().find(x => x.id === st.display) : null;
      if(!d){
        if(shownOn == null || fadingOut) return;
        if(st.display == null || !screen.getAllDisplays().some(x => x.id === shownOn)){ hideNow(); return; }   // 窓に戻した・画面が外れた
        fadingOut = true;   // 生の絵が戻った: ループを薄くして見せる
        fade(0, FADE_OUT, hideNow);
        return;
      }
      if(fadingOut){ fadingOut = false; fade(1, lost ? 0 : FADE_IN); }   // 戻りかけでまた要るようになった
      else if(lost && opacity < 1){ fade(1, 0); }                      // Projector が消えた: 薄いままにしない
      if(shownOn === d.id) return;
      show(d, !lost);
    }, 200);
  });
  app.on('window-all-closed', () => {});
}

module.exports = { isBackdrop, controller, runBackdrop };
