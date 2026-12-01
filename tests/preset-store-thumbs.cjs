'use strict';
// プリセット保存: サーバーが持つ thumb を POST から外す / 手元の thumb は残す / 失敗時の再試行の間隔 (vm に app.js を読む。ブラウザなし)。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const storage = new Map();
class Element {
  constructor(tag = 'div') { this.tagName = tag.toUpperCase(); this.dataset = {}; this.style = {}; this.children = []; }
  addEventListener() {} appendChild(el) { this.children.push(el); return el; } querySelector() { return null; } querySelectorAll() { return []; }
  focus() {} click() {} remove() {} getAttribute() { return null; }
}
const document = {
  visibilityState: 'visible', addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  createElement: tag => new Element(tag), body: new Element('body'),
};
const timers = [];
const ctx = vm.createContext({
  I18n: {t: (text, v) => v ? String(text).replace(/\{(\w+)\}/g, (_, k) => v[k]) : text},
  document, window: {addEventListener() {}, matchMedia: () => ({matches: false})}, matchMedia: () => ({matches: false}),
  navigator: {}, performance: {now: () => 0}, requestAnimationFrame() {}, clearTimeout() {}, Event,
  setTimeout: (fn, ms) => { timers.push({fn, ms}); return timers.length; },
  localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k), key: i => [...storage.keys()][i], get length() { return storage.size; }},
  URL: {createObjectURL() { return 'blob:test'; }, revokeObjectURL() {}}, Blob, console,
});
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)(?:\?[^\"]*)?"/g)].map(m => m[1]);
for(const file of files) {
  if(file === 'presetid.js' || file === 'presets.js' || file.startsWith('mode/') || file.startsWith('shaders/') || file === 'overlay.js' || file === 'app.js')
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, {filename: file});
}
const run = src => vm.runInContext(src, ctx);
const {App, UI} = run('({App,UI})');
run('toast = m => {}');
run('Net.offline = () => false; Net.fetch = (...a) => fetch(...a)');
UI.refreshPresetLib = () => {};
App._savePresetLocal = () => {};
App._presetStatRefresh = () => {};

const plain = v => JSON.parse(JSON.stringify(v));
const mk = (id, thumb) => ({id, name: id.toUpperCase(), state: {slots: {}, post: {}}, thumb: thumb || 'data:image/gif;base64,' + id.repeat(50)});
let server = [], posts = [], postStatus = 200;
ctx.fetch = async (url, opt) => {
  const o = opt || {};
  if(o.method === 'POST'){
    const body = JSON.parse(o.body);
    posts.push(body);
    if(postStatus < 400) server = body.map(p => p.thumb || !p.id ? p : {...p, thumb: (server.find(q => q.id === p.id) || {}).thumb});   // store.php の補完
    return {ok: postStatus < 400, status: postStatus};
  }
  if(/stat=1/.test(url)) return {ok: false, status: 404};
  return {ok: true, status: 200, json: async () => plain(/presetTombstones/.test(url) ? [] : server)};
};
const settle = () => new Promise(r => setImmediate(r));
const save = async () => { App._savePresetLibServerNow(JSON.stringify(App._presetLib)); for(let i = 0; i < 20; i++) await settle(); };
const reset = (lib, srv) => {
  storage.clear(); posts = []; timers.length = 0; postStatus = 200;
  App._presetLib = plain(lib); server = plain(srv);
  App._presetServerThumbs = null; App._presetSyncedKeys = () => null;
  App._presetRetryMs = 0; App._presetRetryT = null; App._presetSaveWarned = false; App._presetPendingJson = null;
};

(async () => {
  const A = mk('a'), B = mk('b'), C = mk('c');
  // サーバーにある thumb は POST から外れ、新規は含まれる。手元の一覧は thumb を保つ
  reset([A, B, C], [A, B]);
  await save();
  assert.equal(posts.length, 1);
  const byId = Object.fromEntries(posts[0].map(p => [p.id, p]));
  assert.equal(byId.a.thumb, undefined); assert.equal(byId.b.thumb, undefined);
  assert.equal(byId.c.thumb, C.thumb);
  assert.deepEqual(App._presetLib.map(p => p.thumb), [A.thumb, B.thumb, C.thumb]);

  // 成功後は 3 件ともサーバーにある扱い。何も足さなければ thumb は 1 つも送らない
  posts = [];
  await save();
  assert.ok(posts[0].every(p => p.thumb === undefined));
  assert.deepEqual(App._presetLib.map(p => p.thumb), [A.thumb, B.thumb, C.thumb]);

  // 変わった thumb は送る
  App._presetLib[0].thumb = 'data:image/gif;base64,CHANGED';
  posts = [];
  await save();
  assert.equal(posts[0].find(p => p.id === 'a').thumb, 'data:image/gif;base64,CHANGED');
  assert.equal(posts[0].find(p => p.id === 'b').thumb, undefined);

  // 手元の thumb が無い分は、そのまま (サーバーが補う)
  reset([{...A, thumb: undefined}, B], [A, B]);
  await save();
  assert.equal(posts[0].find(p => p.id === 'a').thumb, undefined);

  // 失敗 (500) が続くと再試行の間隔が 15 秒 → 30 秒 → 60 秒 … と延び、最長 5 分。成功で戻る
  reset([A, B], [A, B]);
  postStatus = 500;
  const waits = [];
  for(let i = 0; i < 8; i++) {
    App._presetRetryT = null;
    App._presetPendingJson = JSON.stringify(App._presetLib);
    const before = timers.length;
    await save();
    waits.push(timers[before].ms);
  }
  assert.deepEqual(waits, [15000, 30000, 60000, 120000, 240000, 300000, 300000, 300000]);
  postStatus = 200; App._presetRetryT = null;
  await save();
  assert.equal(App._presetRetryMs, 15000);
  postStatus = 500; App._presetRetryT = null; const b2 = timers.length;
  await save();
  assert.equal(timers[b2].ms, 15000);
  console.log('preset-store-thumbs ok');
})().catch(e => { console.error(e); process.exit(1); });
