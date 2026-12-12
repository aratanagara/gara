// GARA 内蔵 HTTP サーバ (Electron デスクトップ版 / scripts/local.sh 共通)
//   - アプリ一式の静的配信 (動画シーク用 Range 対応)
//   - 素材オーバーレイ: mediaRoot (外部素材フォルダ) を設定すると、movies/ images/ shaders/ presets/
//     はそちらを優先して配信する。素材の追加・差し替えに再ビルドが不要になる。
//     mediaRoot に無いファイルは同梱 (root) へフォールバックするので他マシンでも壊れない。
//   - manifest 配信時自動生成: movies/manifest.json, images/folders.json, images/*/manifest.json,
//     shaders/manifest.json は GET のたびに素材フォルダの実態から再生成する。
//     → Finder でファイルを置いてアプリをリロードするだけで一覧に反映される。
//   - /__media : ローカル素材の取り込み。画像 → images/drop/ 、動画 → movies/ へ実ファイルとして
//     保存し、manifest を再生成する (mediaRoot 設定時はそちらへ保存 = 再ビルドでも消えない)。
//   - /__localfont/<id>.otf : 端末の書体を縦に伸ばして配る (desktop/fontstretch.js。FFCairo)
//   file:// だと fetch(manifest.json 等) が失敗するため、ローカルでも必ず HTTP で配信する。
'use strict';
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { stretchedFont } = require('./fontstretch');

const CACHEABLE_EXT = new Set(['.html', '.js', '.css', '.json', '.svg', '.frag', '.glsl', '.txt']);
const _fileMemCache = new Map();     // key: file + ':' + mtimeMs + ':' + size -> Buffer (max 160 entries, <= 4MB each)
const _jsonWriteCache = new Map();   // file -> last written JSON string
const _regenLastAt = new Map();      // urlPath -> last regen timestamp (ms)
const REGEN_TTL_MS = 1500;

const MIME = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp',
  '.gif':'image/gif', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.bmp':'image/bmp',
  '.mp4':'video/mp4', '.webm':'video/webm', '.mov':'video/quicktime',
  '.m4v':'video/x-m4v', '.ogv':'video/ogg',
  '.woff2':'font/woff2', '.woff':'font/woff', '.ttf':'font/ttf', '.otf':'font/otf',
  '.frag':'text/plain; charset=utf-8', '.glsl':'text/plain; charset=utf-8', '.txt':'text/plain; charset=utf-8',
};

const IMG_RE = /\.(png|jpe?g|webp|gif|bmp)$/i;
const VID_RE = /\.(mp4|webm|mov|m4v|ogv|ogg)$/i;
const IMPORT_MARKER = '.gara-import';
const DROP_FOLDER = 'drop';                  // ドロップした画像の取り込み先 images/<DROP_FOLDER>/
const EXCLUDE_FOLDERS = new Set(['etc']);    // deploy.sh と同じ (CYBER UI が直接参照する UI 素材)
// 素材オーバーレイの対象 (これ以外のパス = アプリ本体コードは常に同梱 root から配信)
const CONTENT_DIRS = ['movies/', 'images/', 'shaders/', 'presets/'];

function listSorted(dir){
  try{ return fs.readdirSync(dir).sort(); }catch(_){ return []; }
}
// 2 ルートのファイル一覧を統合 (mediaRoot 優先 + 同梱フォールバックの配信実態と一致させる)
function listUnion(primary, fallback){
  const set = new Set(listSorted(primary));
  for(const f of listSorted(fallback || '')) set.add(f);
  return [...set].sort();
}
function existsEither(rel, primaryBase, fallbackBase){
  if(fs.existsSync(path.join(primaryBase, rel))) return true;
  return !!(fallbackBase && fs.existsSync(path.join(fallbackBase, rel)));
}
function writeJson(file, data, indent){
  const text = JSON.stringify(data, null, indent || 0);
  if(_jsonWriteCache.get(file) === text) return;
  try{
    if(fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text){
      _jsonWriteCache.set(file, text);
      return;
    }
  }catch(_){}
  fs.writeFileSync(file, text);
  _jsonWriteCache.set(file, text);
}

// movies/manifest.json を再生成 (deploy.sh の regen_manifest と同じ内容)
function regenMovies(root, fallbackRoot){
  const dir = path.join(root, 'movies');
  if(!fs.existsSync(dir)){ try{ fs.mkdirSync(dir, {recursive:true}); }catch(_){ return; } }
  const files = listUnion(dir, fallbackRoot ? path.join(fallbackRoot, 'movies') : null).filter(f => VID_RE.test(f));
  try{ writeJson(path.join(dir, 'manifest.json'), files); }catch(_){}
}

// shaders/thumbs/manifest.json を再生成 (Visual タブの JPG サムネの一覧。app.js は載っているものだけ取りに行く)
function regenThumbs(root, fallbackRoot){
  const dir = path.join(root, 'shaders', 'thumbs');
  if(!fs.existsSync(dir) && !fallbackRoot) return;
  const files = listUnion(dir, fallbackRoot ? path.join(fallbackRoot, 'shaders', 'thumbs') : null).filter(f => /\.jpg$/i.test(f)).sort();
  try{ if(!fs.existsSync(dir)) fs.mkdirSync(dir, {recursive:true}); writeJson(path.join(dir, 'manifest.json'), files); }catch(_){}
}

// images/ 配下の manifest.json 一式 + images/folders.json を再生成 (deploy.sh の PYIMAGES と同じ規則)
function regenImages(root, fallbackRoot){
  const base = path.join(root, 'images');
  const fbase = fallbackRoot ? path.join(fallbackRoot, 'images') : null;
  if(!fs.existsSync(base)){ try{ fs.mkdirSync(base, {recursive:true}); }catch(_){ return; } }
  const folders = [];
  const dirNames = new Set();
  for(const name of listUnion(base, fbase)){
    if(name.startsWith('_') || name.startsWith('.') || EXCLUDE_FOLDERS.has(name)) continue;
    const isDir = (p)=>{ try{ return fs.statSync(p).isDirectory(); }catch(_){ return false; } };
    const inP = isDir(path.join(base, name)), inF = fbase && isDir(path.join(fbase, name));
    if(!inP && !inF) continue;
    dirNames.add(name);
    const imgs = listUnion(inP ? path.join(base, name) : path.join(fbase, name),
                           (inP && inF) ? path.join(fbase, name) : null).filter(f => IMG_RE.test(f));
    if(!imgs.length) continue;
    // フォルダ manifest は書ける側 (primary) へ。primary に無いフォルダは fallback の manifest をそのまま使う
    if(inP){ try{ writeJson(path.join(base, name, 'manifest.json'), imgs); }catch(_){} }
    const imported = inP && isImportFolder(path.join(base, name));
    // drop/ (1 枚ずつ取り込んだ画像) はまとめず、1 枚ずつ single エントリにする
    if(name === DROP_FOLDER){
      for(const f of imgs) folders.push({ name: f.replace(/\.[^.]+$/, ''), dir: 'images/' + name + '/' + f, single: true, count: 1, images: [f],
        removable: !!(inP && fs.existsSync(path.join(base, name, f)) && !(inF && fs.existsSync(path.join(fbase, name, f)))) });
      continue;
    }
    folders.push({ name, dir: 'images/' + name, count: imgs.length, images: imgs, imported, removable: !!(imported && !inF) });
  }
  // images/ 直下の画像: manifest (Layer のフォールバック) + 一覧の先頭に 1 枚ずつ single エントリ
  const isFile = (p)=>{ try{ return fs.statSync(p).isFile(); }catch(_){ return false; } };
  const rootImgs = listUnion(base, fbase).filter(f => IMG_RE.test(f)
    && (isFile(path.join(base, f)) || (fbase && isFile(path.join(fbase, f)))));
  try{ writeJson(path.join(base, 'manifest.json'), rootImgs); }catch(_){}
  for(const f of rootImgs.slice().reverse()){
    folders.unshift({ name: f.replace(/\.[^.]+$/, ''), dir: 'images/' + f, single: true, count: 1, images: [f], removable: isFile(path.join(base, f)) && !(fbase && fs.existsSync(path.join(fbase, f))) });
  }
  try{ writeJson(path.join(base, 'folders.json'), folders, 1); }catch(_){}
}

// shaders/manifest.json: bg_*.frag を自動登録 (deploy.sh の PYMANIFEST の JS 版)。
// 既存エントリの名前・順序は保持し、新規ファイルだけ末尾へ追加 / 消えたファイルは除去。
function regenShaders(root, fallbackRoot){
  const dir = path.join(root, 'shaders');
  const mpath = path.join(dir, 'manifest.json');
  let m;
  try{ m = JSON.parse(fs.readFileSync(mpath, 'utf8')); }catch(_){ return; }
  let changed = false;
  for(const g of (m.groups || [])){
    if(g.type !== 'perBg') continue;
    const bgs = g.bgs || [];
    const known = new Set(bgs.map(b => b.file).concat(g.exclude || []));
    const fdir = fallbackRoot ? path.join(fallbackRoot, 'shaders') : null;
    const disk = listUnion(dir, fdir).filter(f => /^bg_.*\.frag$/.test(f));
    for(const f of disk){
      if(known.has(f)) continue;
      let src = '';
      try{ src = fs.readFileSync(path.join(dir, f), 'utf8'); }
      catch(_){ try{ src = fs.readFileSync(path.join(fdir, f), 'utf8'); }catch(__){ continue; } }
      const fn = src.match(/vec3\s+(bg_\w+)\s*\(\s*vec2/);
      if(!fn) continue;   // vec3 bg_*(vec2) が無いものはスキップ (deploy.sh と同じ)
      const name = f.replace(/^bg_/, '').replace(/\.frag$/, '')
        .split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      bgs.push({ file: f, func: fn[1], name });
      changed = true;
    }
    const kept = bgs.filter(b => fs.existsSync(path.join(dir, b.file || ''))
      || (fallbackRoot && fs.existsSync(path.join(fallbackRoot, 'shaders', b.file || ''))));
    if(kept.length !== bgs.length) changed = true;
    g.bgs = kept;
  }
  if(changed){
    try{ fs.writeFileSync(mpath, JSON.stringify(m, null, 1) + '\n'); }catch(_){}
  }
}

// manifest 系のリクエストパス → 再生成処理 (配信直前に呼ぶ。短時間の重複スキャンは TTL で間引く)
function regenForPath(contentRoot, fallbackRoot, urlPath){
  try{
    const now = Date.now();
    const key = contentRoot + '|' + urlPath;
    if(now - (_regenLastAt.get(key) || 0) < REGEN_TTL_MS) return;
    _regenLastAt.set(key, now);
    if(urlPath === '/movies/manifest.json') regenMovies(contentRoot, fallbackRoot);
    else if(urlPath === '/shaders/thumbs/manifest.json') regenThumbs(contentRoot, fallbackRoot);
    else if(urlPath === '/images/folders.json' || urlPath === '/images/manifest.json'
            || /^\/images\/[^/]+\/manifest\.json$/.test(urlPath)) regenImages(contentRoot, fallbackRoot);
    else if(urlPath === '/shaders/manifest.json') regenShaders(contentRoot, fallbackRoot);
  }catch(_){ /* 再生成失敗時は既存ファイルをそのまま配信 */ }
}

function sendJson(res, code, obj){
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
  res.end(body);
}

// 取り込み先が書き込み可能か (パッケージ済みアプリを読み取り専用の場所へ置いた場合は false)
function writable(root){
  try{ fs.accessSync(root, fs.constants.W_OK); return true; }catch(_){ return false; }
}

// Folder names are one path component; keep Japanese and replace platform-reserved characters.
function importFolderName(raw){
  if(String(raw).split(/[\\/]/).includes('..')) throw new Error('invalid folder');
  return Array.from(String(raw).replace(/[\\/:*?"<>|\u0000-\u001f\u007f-\u009f]/g, '_').replace(/^[._]+/, '')).slice(0, 64).join('') || 'import';
}
// 印 (.gara-import) が無くても、以前の取り込みが作った drop / drop-YYYYMMDD-HHMMSS は取り込みフォルダとして扱う
const LEGACY_IMPORT_RE = /^drop(-\d{8}-\d{6})?$/;
function isImportFolder(dir){
  try{
    if(!fs.lstatSync(dir).isDirectory()) return false;
    if(LEGACY_IMPORT_RE.test(path.basename(dir))) return true;
    return fs.lstatSync(path.join(dir, IMPORT_MARKER)).isFile();
  }catch(_){ return false; }
}
function ensureDir(dir){
  try{ fs.mkdirSync(dir); }catch(e){ if(e.code !== 'EEXIST') throw e; }
  if(!fs.lstatSync(dir).isDirectory()) throw new Error('not a directory: ' + path.basename(dir));
}
function numberedName(name, n){
  const suffix = '-' + n;
  return Array.from(name).slice(0, 64 - suffix.length).join('') + suffix;
}
function importMedia(root, fallbackRoot, req, res, u){
  const rawFolder = u.searchParams.get('folder');
  let folder;
  try{ folder = rawFolder ? importFolderName(rawFolder) : DROP_FOLDER; }
  catch(e){ sendJson(res, 400, { ok:false, error:e.message }); return; }
  // Reserve one new folder per import, before uploading its files. mkdir is atomic, so
  // overlapping drops cannot mix their contents. Check bundled names too (media overlay).
  if(u.searchParams.get('create') === '1'){
    try{
      const base = path.join(root, 'images');
      ensureDir(base);
      let name = folder;
      for(let n = 2;; n++){
        if(!EXCLUDE_FOLDERS.has(name) && !existsEither('images/' + name, root, fallbackRoot)){
          try{ fs.mkdirSync(path.join(base, name)); break; }catch(e){ if(e.code !== 'EEXIST') throw e; }
        }
        name = numberedName(folder, n);
      }
      fs.writeFileSync(path.join(base, name, IMPORT_MARKER), 'GARA imported images\n', {flag:'wx'});
      sendJson(res, 200, {ok:true, folder:name, dir:'images/' + name});
    }catch(e){ sendJson(res, 500, {ok:false, error:e.message}); }
    return;
  }
  const raw = String(u.searchParams.get('name') || '');
  const name = path.basename(raw).replace(/[\\/:*?"<>|]/g, '_').replace(/[\u0000-\u001f]/g, '');
  const isVid = VID_RE.test(name), isImg = IMG_RE.test(name);
  if(!name || name.startsWith('.') || (!isVid && !isImg)){ sendJson(res, 400, { ok:false, error:'unsupported file: ' + raw }); return; }
  const relDir = isVid ? 'movies' : ('images/' + folder);
  const dir = path.join(root, relDir);
  let target, tmp, fd;
  try{
    ensureDir(path.join(root, isVid ? 'movies' : 'images'));
    if(isImg){
      if(EXCLUDE_FOLDERS.has(folder)) throw new Error('reserved folder');
      const existed = fs.existsSync(dir);
      ensureDir(dir);
      // Existing drop/ is the legacy shared destination. Never mark a hand-made folder.
      if(existed && folder !== DROP_FOLDER && !isImportFolder(dir)) throw new Error('not an import folder');
      if(!isImportFolder(dir)) fs.writeFileSync(path.join(dir, IMPORT_MARKER), 'GARA imported images\n', {flag:'wx'});
    }
    const ext = path.extname(name), stem = name.slice(0, name.length - ext.length);
    // Reserve the temporary file too, so concurrent uploads cannot overwrite one another.
    for(let n = 0;; n++){
      target = path.join(dir, n ? stem + '-' + n + ext : name);
      tmp = target + '.part';
      if(fs.existsSync(target)) continue;
      try{ fd = fs.openSync(tmp, 'wx'); break; }catch(e){ if(e.code !== 'EEXIST') throw e; }
    }
  }catch(e){ sendJson(res, 500, { ok:false, error: String(e && e.message || e) }); return; }
  const ws = fs.createWriteStream(tmp, {fd});
  const fail = (e)=>{ try{ fs.unlinkSync(tmp); }catch(_){} if(!res.headersSent) sendJson(res, 500, { ok:false, error: String(e && e.message || e) }); };
  ws.on('error', fail);
  req.on('aborted', ()=>{ try{ ws.destroy(); fs.unlinkSync(tmp); }catch(_){} });
  ws.on('finish', ()=>{
    try{
      fs.renameSync(tmp, target);
      if(isVid) regenMovies(root, fallbackRoot); else regenImages(root, fallbackRoot);
    }catch(e){ fail(e); return; }
    const file = path.basename(target);
    sendJson(res, 200, { ok:true, kind: isVid ? 'video' : 'image', dir: relDir, name: file, url: relDir + '/' + file });
  });
  req.pipe(ws);
}

// Root images, images in drop/ and marked import folders move to _trash; bundled fallback is never modified.
function deleteMedia(root, fallbackRoot, res, u){
  const rel = String(u.searchParams.get('path') || '');
  const match = new RegExp('^images/(?:(' + DROP_FOLDER + ')/)?([^/\\\\]+)$').exec(rel), sub = match && match[1], name = match && match[2];
  if(!name || /^[._]/.test(name) || /[\u0000-\u001f\u007f]/.test(name) || (sub && !IMG_RE.test(name))){
    sendJson(res, 400, {ok:false, error:'not deletable: ' + rel}); return;
  }
  const file = sub ? path.join(root, 'images', sub, name) : path.join(root, 'images', name);
  let st;
  try{ st = fs.lstatSync(file); }catch(_){ sendJson(res, 404, {ok:false, error:'not found: ' + rel}); return; }
  if((fallbackRoot && fs.existsSync(path.join(fallbackRoot, rel)))
    || !(st.isFile() && IMG_RE.test(name) || st.isDirectory() && isImportFolder(file))){
    sendJson(res, 403, {ok:false, error:'not deletable: ' + rel}); return;
  }
  try{
    // Reject symlinks in the writable path, including an existing _trash.
    ensureDir(path.join(root, 'images'));
    const trash = path.join(root, 'images', '_trash');
    ensureDir(trash);
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const stamp = d.getFullYear() + p(d.getMonth()+1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
    const base = name + '-' + stamp;
    let dest = base;
    for(let n = 2; fs.existsSync(path.join(trash, dest)); n++) dest = base + '-' + n;
    if(st.isDirectory()) fs.renameSync(file, path.join(trash, dest));
    else { fs.mkdirSync(path.join(trash, dest)); fs.renameSync(file, path.join(trash, dest, name)); }
    regenImages(root, fallbackRoot);
    sendJson(res, 200, {ok:true, path:rel, trash:'images/_trash/' + dest + '/'});
  }catch(e){ sendJson(res, 500, {ok:false, error:e.message}); }
}

// 読み取りの失敗 (stat のあとに消えた・同期中で開けない) は未処理の例外にせず、その応答だけを切る。
//   未処理だと main.js の uncaughtException に届いてアプリごと再起動する。先に閉じられた応答のストリームも閉じる
function pipeFile(res, file, opts){
  const rs = fs.createReadStream(file, opts);
  rs.on('error', () => { res.destroy(); });
  res.on('close', () => { rs.destroy(); });
  rs.pipe(res);
}

function serveFile(req, res, file, st){
  const ext = path.extname(file).toLowerCase();
  const mime = MIME[ext] || 'application/octet-stream';
  const etag = 'W/"' + st.size.toString(16) + '-' + Math.floor(st.mtimeMs).toString(16) + '"';
  if(req.headers['if-none-match'] === etag){
    res.writeHead(304, { 'ETag': etag, 'Cache-Control': 'no-cache' });
    res.end();
    return;
  }
  if(st.size === 0 || req.method === 'HEAD'){
    // HEAD は Range を見ず、200 のヘッダだけ返す (本文は読まない)
    res.writeHead(200, {'Content-Type': mime, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'ETag': etag, 'Cache-Control': 'no-cache'});
    res.end();
    return;
  }
  // 動画シーク用の Range 対応。単一範囲 (bytes=a-b / a- / -n) だけ受け、書式に合わないものは無視して全体を返す
  const m = req.headers.range ? /^bytes=(\d*)-(\d*)$/.exec(req.headers.range.trim()) : null;
  if(m && (m[1] || m[2])){
    let start, end;
    if(m[1]){
      start = parseInt(m[1], 10);
      end = m[2] ? Math.min(parseInt(m[2], 10), st.size - 1) : st.size - 1;
    } else {
      const n = parseInt(m[2], 10);   // 末尾 n バイト
      start = Math.max(st.size - n, 0);
      end = st.size - 1;
      if(n === 0) start = st.size;
    }
    if(start >= st.size || end < start){
      res.writeHead(416, {'Content-Range': `bytes */${st.size}`});
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Type': mime,
      'Content-Range': `bytes ${start}-${end}/${st.size}`,
      'Content-Length': end - start + 1,
      'Accept-Ranges': 'bytes',
      'ETag': etag,
      'Cache-Control': 'no-cache',
    });
    pipeFile(res, file, {start, end});
  } else {
    // 127.0.0.1 ローカルループバック配信では gzip 圧縮の CPU コストが転送削減を大きく上回るため無圧縮で高速配信。
    // テキスト系コード/シェーダ/JSON は mtime+size キーでメモリキャッシュし、リロード時のディスク I/O も削減する。
    if(st.size <= 4 * 1024 * 1024 && CACHEABLE_EXT.has(ext)){
      const ck = file + ':' + st.mtimeMs + ':' + st.size;
      const cached = _fileMemCache.get(ck);
      if(cached){
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': cached.length,
          'Accept-Ranges': 'bytes',
          'ETag': etag,
          'Cache-Control': 'no-cache',
        });
        res.end(cached);
        return;
      }
      fs.readFile(file, (err, raw) => {
        if(err){ res.destroy(); return; }
        if(_fileMemCache.size >= 160) _fileMemCache.delete(_fileMemCache.keys().next().value);
        _fileMemCache.set(ck, raw);
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': raw.length,
          'Accept-Ranges': 'bytes',
          'ETag': etag,
          'Cache-Control': 'no-cache',
        });
        res.end(raw);
      });
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': st.size,
      'Accept-Ranges': 'bytes',
      'ETag': etag,
      'Cache-Control': 'no-cache',
    });
    pipeFile(res, file);
  }
}

let activeTap = null;   // /__sysaudio のヘルパプロセス (同時 1 本)

// Projector の下敷きに流す直前の映像 (backdrop-clip.js ⇄ desktop/backdrop.js)。bd = { clipPath, display(), ready() }
//   GET /__backdrop = { ok, display } / POST /__backdrop/clip = 直前の mp4 を書く / POST /__backdrop/ready = 生の絵が出た
//   POST は GARA のページからだけ受ける (Origin が自分の配信。ほかのサイトのページからの書き込みを拒む)
const BACKDROP_CLIP_MAX = 64 * 1024 * 1024;
let clipSeq = 0;
function backdropRoute(bd, req, res, urlPath, host){
  if(urlPath === '/__backdrop' && req.method === 'GET'){ sendJson(res, 200, { ok: true, display: bd.display() }); return; }
  if(req.method !== 'POST'){ res.writeHead(405); res.end(); return; }
  if(req.headers.origin !== 'http://' + host){ res.writeHead(403); res.end(); return; }
  if(urlPath === '/__backdrop/ready'){ bd.ready(); sendJson(res, 200, { ok: true }); return; }
  if(urlPath !== '/__backdrop/clip'){ res.writeHead(404); res.end(); return; }
  const bufs = []; let size = 0, over = false;
  req.on('data', (d) => { size += d.length; if(size > BACKDROP_CLIP_MAX){ over = true; req.destroy(); return; } bufs.push(d); });
  req.on('end', () => {
    if(over) return;
    const tmp = bd.clipPath + `.tmp-${process.pid}-${Date.now()}-${++clipSeq}`;   // 要求ごとに固有 (重なっても混ざらない)
    fs.writeFile(tmp, Buffer.concat(bufs), (err) => {
      if(err){ fs.unlink(tmp, () => {}); sendJson(res, 500, { ok: false }); return; }
      fs.rename(tmp, bd.clipPath, (err2) => { if(err2) fs.unlink(tmp, () => {}); sendJson(res, err2 ? 500 : 200, { ok: !err2 }); });
    });
  });
}

// root (同梱) + mediaRoot (外部素材、任意) を配信する http.Server を返す (listen は呼び出し側)
//   opts.liveCode() = true なら、アプリ本体のコード (app.js / index.html / mode/ など) も mediaRoot にあればそちらを配る
//                     (mediaRoot が vj の checkout のとき、コードの変更がページの読み直しだけで効く = 再ビルド不要。desktop/ は除く)
//   opts.backdrop = Projector の下敷きに流す直前の映像の受け口 (backdropRoute。アプリ版の main.js だけが渡す)
function createServer(root, mediaRoot, opts = {}){
  root = path.normalize(root);
  mediaRoot = mediaRoot ? path.normalize(mediaRoot) : null;
  const isContentPath = (urlPath)=> CONTENT_DIRS.some(d => urlPath.startsWith('/' + d));
  // 取り込み先: mediaRoot があればそちら (再ビルドでも消えない)
  const importRoot = ()=> (mediaRoot && writable(mediaRoot)) ? mediaRoot : root;
  return http.createServer((req, res) => {
    // DNS リバインディング対策: ループバック以外の Host を名乗るリクエストは拒否
    const host = String(req.headers.host || '');
    if(!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)){ res.writeHead(403); res.end(); return; }
    let u;
    try{ u = new URL(req.url, 'http://x'); }
    catch(e){ res.writeHead(400); res.end(); return; }
    let urlPath;
    try{ urlPath = decodeURIComponent(u.pathname); }
    catch(e){ res.writeHead(400); res.end(); return; }
    if(urlPath.includes('\0')){ res.writeHead(400); res.end(); return; }
    if(opts.backdrop && urlPath.startsWith('/__backdrop')){ backdropRoute(opts.backdrop, req, res, urlPath, host); return; }
    if(urlPath === '/__sysaudio'){
      // システム音声ストリーム (macOS): Discord 等を除外した CoreAudio プロセスタップ。
      // gara-audio-tap を spawn し、1 行目の JSON ヘッダを HTTP ヘッダに変換して
      // 以降の f32 PCM をそのまま流す。切断でヘルパも終了。同時 1 本のみ。
      if(req.method !== 'GET'){ res.writeHead(405); res.end(); return; }
      const bin = path.join(root, 'desktop', 'bin', 'gara-audio-tap');
      if(process.platform !== 'darwin' || !fs.existsSync(bin)){ res.writeHead(404); res.end(); return; }
      if(activeTap){ try{ activeTap.kill('SIGTERM'); }catch(_){} activeTap = null; }
      const child = spawn(bin, ['discord'], { stdio: ['ignore', 'pipe', 'pipe'] });
      activeTap = child;
      child.stderr.on('data', d => console.log('[sysaudio]', String(d).trim()));
      child.on('error', e => {   // 起動失敗 (spawn の try では捕まらない)
        console.warn('[sysaudio]', e.message);
        if(activeTap === child) activeTap = null;
        if(!res.headersSent){ try{ res.writeHead(503); }catch(_){} }
        try{ res.end(); }catch(_){}
      });
      res.on('drain', () => child.stdout.resume());
      let headBuf = Buffer.alloc(0), headed = false;
      child.stdout.on('data', chunk => {
        if(headed){ if(!res.write(chunk)) child.stdout.pause(); return; }
        headBuf = Buffer.concat([headBuf, chunk]);
        const nl = headBuf.indexOf(0x0a);
        if(nl < 0){ if(headBuf.length > 4096){ child.kill(); res.writeHead(500); res.end(); } return; }
        let info = {};
        try{ info = JSON.parse(headBuf.slice(0, nl).toString()); }catch(_){}
        headed = true;
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Cache-Control': 'no-store',
          'X-Audio-Rate': String(info.rate || 48000),
          'X-Audio-Channels': String(info.ch || 2),
        });
        if(headBuf.length > nl + 1 && !res.write(headBuf.slice(nl + 1))) child.stdout.pause();
        headBuf = null;
      });
      child.on('exit', () => { if(activeTap === child) activeTap = null; if(headed) res.end(); else { try{ res.writeHead(503); res.end(); }catch(_){} } });
      res.on('close', () => { try{ child.kill('SIGTERM'); }catch(_){} });
      return;
    }
    if(urlPath === '/__media'){
      // GET = 取り込み可否の問い合わせ / POST = ファイル本体を取り込む
      if(req.method === 'GET'){ sendJson(res, 200, { ok:true, writable: writable(importRoot()), mediaRoot: mediaRoot || null, movies:'movies', images:'images/' + DROP_FOLDER }); return; }
      if(req.method === 'POST'){ importMedia(importRoot(), mediaRoot && importRoot() === mediaRoot ? root : null, req, res, u); return; }
      if(req.method === 'DELETE'){ deleteMedia(mediaRoot || root, mediaRoot ? root : null, res, u); return; }
      res.writeHead(405); res.end(); return;
    }
    const lf = /^\/__localfont\/([a-z0-9]+)\.otf$/.exec(urlPath);
    if(lf){
      // 端末の書体を縦に伸ばしたもの (desktop/fontstretch.js。mode/localfonts.js の @font-face が読む)
      const buf = stretchedFont(lf[1]);
      if(!buf){ res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'font/otf', 'Content-Length': buf.length, 'Cache-Control': 'no-cache' });
      res.end(buf);
      return;
    }
    if(urlPath === '/') urlPath = '/index.html';

    // 素材パス: mediaRoot 優先 (manifest はその場で再生成) → 同梱へフォールバック
    if(isContentPath(urlPath)){
      const contentRoot = mediaRoot || root;
      regenForPath(contentRoot, mediaRoot ? root : null, urlPath);
      const candidates = mediaRoot ? [mediaRoot, root] : [root];
      const tryNext = (i)=>{
        if(i >= candidates.length){ res.writeHead(404); res.end(); return; }
        const base = candidates[i];
        const file = path.normalize(path.join(base, urlPath));
        if(!file.startsWith(base + path.sep)){ res.writeHead(403); res.end(); return; }
        fs.stat(file, (err, st) => {
          if(err || !st.isFile()){ tryNext(i + 1); return; }
          serveFile(req, res, file, st);
        });
      };
      tryNext(0);
      return;
    }

    // アプリ本体 (コード): 同梱 root から。liveCode のときは mediaRoot を先に見る (desktop/ と node_modules/ は同梱だけ)
    const codeRoots = (mediaRoot && opts.liveCode && opts.liveCode() && !/^\/(desktop|node_modules)\//.test(urlPath)) ? [mediaRoot, root] : [root];
    const tryCode = (i)=>{
      if(i >= codeRoots.length){ res.writeHead(404); res.end(); return; }
      const base = codeRoots[i];
      const file = path.normalize(path.join(base, urlPath));
      if(!file.startsWith(base + path.sep)){ res.writeHead(403); res.end(); return; }   // ルート外は拒否
      fs.stat(file, (err, st) => {
        if(err || !st.isFile()){ tryCode(i + 1); return; }
        serveFile(req, res, file, st);
      });
    };
    tryCode(0);
  });
}

module.exports = { createServer, regenMovies, regenImages, regenShaders, DROP_FOLDER };

// スタンドアローン起動: node desktop/server.js [port] [mediaRoot]  (scripts/local.sh から使用)
if(require.main === module){
  const port = parseInt(process.argv[2], 10) || 8123;
  const root = path.join(__dirname, '..');
  const mediaRoot = process.argv[3] || null;
  createServer(root, mediaRoot).listen(port, '127.0.0.1', () => {
    console.log('GARA local server: http://localhost:' + port + '/  (root: ' + root + (mediaRoot ? ' / media: ' + mediaRoot : '') + ')');
  });
}
