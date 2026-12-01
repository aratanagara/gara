'use strict';
// プリセット一覧の再取得 (_presetPull) と、保存前のサーバー一覧の取り込み (_presetAbsorbRemote) を、vm に app.js を読んで確認する (ブラウザなし)。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const storage = new Map(), blobs = [], toasts = [];
class Element {
  constructor(tag = 'div') { this.tagName = tag.toUpperCase(); this.dataset = {}; this.style = {}; this.children = []; }
  addEventListener() {} appendChild(el) { this.children.push(el); return el; } querySelector() { return null; } querySelectorAll() { return []; }
  focus() {} click() {} remove() {} getAttribute() { return null; }
}
const document = {
  visibilityState: 'visible', addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  createElement: tag => new Element(tag), body: new Element('body'),
};
const ctx = vm.createContext({
  I18n: {t: (text, v) => v ? String(text).replace(/\{(\w+)\}/g, (_, k) => v[k]) : text},
  document, window: {addEventListener() {}, matchMedia: () => ({matches: false})}, matchMedia: () => ({matches: false}),
  navigator: {}, performance: {now: () => 0}, requestAnimationFrame() {}, setTimeout() {}, clearTimeout() {}, Event,
  localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k), key: i => [...storage.keys()][i], get length() { return storage.size; }},
  URL: {createObjectURL(blob) { blobs.push(blob); return 'blob:test'; }, revokeObjectURL() {}}, Blob, console,
});
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)(?:\?[^\"]*)?"/g)].map(m => m[1]);
for(const file of files) {
  if(file === 'presetid.js' || file === 'presets.js' || file.startsWith('mode/') || file.startsWith('shaders/') || file === 'overlay.js' || file === 'app.js')
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, {filename: file});
}
const run = src => vm.runInContext(src, ctx);
const {App, UI, PresetIds} = run('({App,UI,PresetIds})');
run('toast = m => {}');

const plain = v => JSON.parse(JSON.stringify(v));
const mk = (id, name) => ({id, name, state: {slots: {}, post: {}}, thumb: 'data:t-' + id});
let server = [], serverTombs = [], posts = [], ver = 1, fullGets = 0, statOk = true;
run('Net.offline = () => false; Net.fetch = (...a) => fetch(...a)');
ctx.fetch = async (url, opt) => {
  const o = opt || {};
  if(o.method === 'POST'){ posts.push({url, body: JSON.parse(o.body)}); return {ok: true, status: 200}; }
  if(/stat=1/.test(url)){ if(!statOk) return {ok: false, status: 404}; return {ok: true, status: 200, json: async () => ({mtime: ver, size: 100})}; }
  if(!/name=presetTombstones/.test(url)) fullGets++;
  const data = /name=presetTombstones/.test(url) ? serverTombs : server;
  return {ok: true, status: 200, json: async () => plain(data)};
};
UI.refreshPresetLib = () => {};
App._savePresetLocal = () => {};
App._presetReady = Promise.resolve();
const names = () => App._presetLib.map(p => p.name).sort().join(',');
const reset = (local, srv, tombs) => {
  storage.clear(); posts = []; ver++; fullGets = 0; statOk = true; App._presetStatSeen = null;
  App._presetLib = plain(local); server = plain(srv); serverTombs = tombs || [];
  App._presetSynced = false; App._presetPulling = false; App._presetPendingJson = null; App._presetSaveBusy = false;
  App._presetMarkSynced(local);
};
const settle = () => new Promise(r => setTimeout(r, 20));
ctx.setTimeout = setTimeout;

(async () => {
  const A = mk('a', 'A'), B = mk('b', 'B'), C = mk('c', 'C');
  // (a) 古いタブ + サーバーに 1 件多い → 再取得で現れる。送り直しは発生しない
  reset([A, B], [A, B, C]);
  await App._syncPresetsFromServer();
  App._presetLib = App._presetLib.filter(p => p.id !== 'c');   // 初回同期後に他端末が C を足した状態を作る
  await App._syncPresetsFromServer(true);
  assert.equal(names(), 'A,B,C');
  assert.equal(posts.length, 0);

  // 再取得: 保存の準備中・送信中・非表示では動かない
  reset([A, B], [A, B, C]); App._presetSynced = true;
  App._presetSaveBusy = true; App._presetPull(); await settle();
  assert.equal(names(), 'A,B');
  App._presetSaveBusy = false; App._presetPendingJson = '[]'; App._presetPull(); await settle();
  assert.equal(names(), 'A,B');
  App._presetPendingJson = null; document.visibilityState = 'hidden'; App._presetPull(); await settle();
  assert.equal(names(), 'A,B');
  document.visibilityState = 'visible'; App._presetPull(); await settle();
  assert.equal(names(), 'A,B,C');

  // 再取得: まだ送っていないローカル追加は残り、ほかの端末が消したものは消える
  const D = mk('d', 'D');
  reset([A, B, D], [A, C]);   // A, B, D を持つ端末。サーバーは B を消して C を足した。D は未送信
  App._presetMarkSynced([A, B]);
  await App._syncPresetsFromServer(true);
  assert.equal(names(), 'A,C,D');
  await settle();   // 未送信の D のアップロードが終わるのを待つ
  assert.deepEqual(posts[0].body.map(p => p.name).sort(), ['A', 'C', 'D']);

  // (b) 古いタブからの保存でも、サーバーにだけある C が POST に残る
  reset([A, B], [A, B, C]);
  App._savePresetLibServerNow(JSON.stringify(App._presetLib));
  await settle();
  assert.equal(posts.length, 1);
  assert.deepEqual(posts[0].body.map(p => p.name).sort(), ['A', 'B', 'C']);
  assert.equal(names(), 'A,B,C');
  assert.equal(App._presetSaveBusy, false);

  // (c) 手元で消した (墓標のある) C は、再取得でも保存の取り込みでも戻らない
  reset([A, B, C], [A, B, C]);
  const del = App._presetLib.pop();
  App._tombAdd(del);
  await App._syncPresetsFromServer(true);
  assert.equal(names(), 'A,B');
  App._savePresetLibServerNow(JSON.stringify(App._presetLib));
  await settle();
  const last = posts.filter(p => !/presetTombstones/.test(p.url)).pop();
  assert.deepEqual(last.body.map(p => p.name).sort(), ['A', 'B']);
  assert.equal(names(), 'A,B');

  // 他端末の墓標 (サーバー側) も効く
  reset([A], [A, B, C], [{k: PresetIds.key(B), t: 1}]);
  App._savePresetLibServerNow(JSON.stringify(App._presetLib));
  await settle();
  const l2 = posts.filter(p => !/presetTombstones/.test(p.url)).pop();
  assert.deepEqual(l2.body.map(p => p.name).sort(), ['A', 'C']);
  // stat が同じなら全件を取らない / 変わったら取る
  reset([A, B], [A, B, C]); App._presetSynced = true;
  await App._presetPull();
  assert.equal(names(), 'A,B,C'); assert.equal(fullGets, 1);
  server.push(mk('e', 'E'));   // stat はまだ変えない = 変更なし扱い
  await App._presetPull();
  assert.equal(names(), 'A,B,C'); assert.equal(fullGets, 1);
  ver++;
  await App._presetPull();
  assert.equal(names(), 'A,B,C,E'); assert.equal(fullGets, 2);
  // 保存の取り込みも、stat が同じなら全件を取らない
  fullGets = 0; server.push(mk('f', 'F'));
  assert.equal(await App._presetAbsorbRemote([]), 0); assert.equal(fullGets, 0);
  ver++;
  assert.equal(await App._presetAbsorbRemote([]), 1); assert.equal(fullGets, 1);
  // stat を読めないとき: 再取得は何もしない / 取り込みは全件を取る
  reset([A], [A, B]); App._presetSynced = true; statOk = false;
  await App._presetPull();
  assert.equal(names(), 'A'); assert.equal(fullGets, 0);
  assert.equal(await App._presetAbsorbRemote([]), 1); assert.equal(fullGets, 1);
  // 自分の POST が成功したら stat を控え直す (次の再取得は全件を取らない)
  reset([A, B], [A, B]); App._presetSynced = true; statOk = true;
  App._presetSaveBusy = false;
  App._savePresetLibServerNow(JSON.stringify(App._presetLib)); await settle();
  ver++; await settle(); App._presetStatRefresh(); await settle();
  fullGets = 0; await App._presetPull();
  assert.equal(fullGets, 0);
  console.log('preset-live-sync: ok');
})().catch(e => { console.error(e); process.exit(1); });
