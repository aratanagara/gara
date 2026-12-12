'use strict';
// 設定パネル最下部の Export / Import (gara-backup) を、vm に app.js を読んで確認する (ブラウザなし)。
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
  getContext() { return {measureText: text => ({width:String(text).length * 8})}; } // No installed fonts in this fixture.
}
const document = {
  addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  createElement: tag => new Element(tag), head: new Element('head'), body: new Element('body'),
};
const ctx = vm.createContext({
  I18n: {t: (text, v) => v ? String(text).replace(/\{(\w+)\}/g, (_, k) => v[k]) : text},
  document, window: {addEventListener() {}, matchMedia: () => ({matches: false})}, matchMedia: () => ({matches: false}),
  navigator: {}, performance: {now: () => 0}, requestAnimationFrame() {}, setTimeout() {}, clearTimeout() {}, Event,
  location: {hostname:'localhost'}, // localfonts.js checks whether local font URLs are available.
  localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k), key: i => [...storage.keys()][i], get length() { return storage.size; }},
  URL: {createObjectURL(blob) { blobs.push(blob); return 'blob:test'; }, revokeObjectURL() {}}, Blob, console,
});
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="([^"?]+)(?:\?[^\"]*)?"/g)].map(m => m[1]);
for(const file of files) {
  if(file === 'material.js' || file === 'presetid.js' || file === 'presets.js' || file.startsWith('mode/') || file.startsWith('shaders/') || file === 'overlay.js' || file === 'app.js')
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, {filename: file});
}
const run = src => vm.runInContext(src, ctx);
const {App, UI, PRESETS, PresetIds} = run('({App,UI,PRESETS,PresetIds})');
run('toast = m => globalThis.__toasts.push(m)');
ctx.__toasts = toasts;
UI.refreshAll = () => {}; UI.refreshPresetLib = () => {};
App._defsOn = () => false;
const calls = {lib: 0, local: 0, server: 0};
App._presetReady = Promise.resolve();
App._savePresetLib = () => { calls.lib++; };
App._savePresetLocal = () => { calls.local++; };
App._savePresetLibServer = () => { calls.server++; };
let confirmMsg = '';
App._confirm = (msg, ok) => { confirmMsg = msg; ok(); };
const plain = v => JSON.parse(JSON.stringify(v));
const file = data => ({text: async () => JSON.stringify(data)});
const shaderName = PRESETS.find(p => p.src && !p.kind && !p.replacedBy).name;
const mk = (id, name, slots, extra) => Object.assign({id, name, state: {slots, post: {bri: .5}}, thumb: 'data:t-' + id}, extra);
const sh = {kind: 'shader', presetName: shaderName, src: 'void main(){}'};
const resetLib = list => { App._presetLib = plain(list); };

(async () => {
  // ---- Export: 動画を使うプリセットの除外 3 種 + 除外しないもの ----
  const lib = [
    mk('p1', 'plain', {A: sh, B: {kind: 'none'}}),
    mk('v1', 'video slot', {A: {kind: 'video'}, B: {kind: 'none'}}),
    mk('v2', 'movie ref', {A: sh, B: {kind: 'none'}}, {}),
    mk('v3', 'blob ref', {A: sh, B: {kind: 'none'}}),
    mk('v4', 'slot video', {A: Object.assign({}, sh, {video: {src: 'x', name: 'x'}}), B: {kind: 'none'}}),
    mk('v5', 'ext ref', {A: sh, B: {kind: 'none'}}),
    mk('p3', 'old video memo', {A: {kind: 'inkelly', video: {src: 'movies/tcpt.mp4', name: 'tcpt.mp4'}}, B: {kind: 'none', video: {src: 'movies/a.mp4'}}}),
    mk('p2', 'glsl mentions movies', {A: {kind: 'shader', presetName: shaderName, src: '// movies/a.mp4 blob:x\nvoid main(){}', params: [{name: 'uX', value: 'movies/a.mp4'}]}, B: {kind: 'none'}}),
    {id: 'e1', name: 'empty', state: null},
  ];
  lib[2].state.image = {A: {folder: 'movies/clip.mov'}};
  lib[3].state.slots.B = {kind: 'shader', channels: ['blob:http://x/1']};
  lib[5].state.video = {path: 'foo/bar.webm?x=1'};
  resetLib(lib);
  storage.set('vj.def.post.color', JSON.stringify({bri: .8}));
  storage.set('vj.def.transition', JSON.stringify({style: 'a'}));
  storage.set('vj.def.ctlDefaults', JSON.stringify({x: 1}));          // 対象外
  App._fetchServerDefs = async () => ({'post.color': {bri: .3}, mix: {opacity: .4}, 'bogus.key': {a: 1}, transition: 5});
  await App.exportBackup();
  assert.equal(blobs.length, 1);
  let data = JSON.parse(await blobs[0].text());
  assert.equal(data.format, 'gara-backup'); assert.equal(data.version, 1); assert.ok(data.exportedAt);
  assert.equal(data.defs['post.color'].bri, .8, '同じキーはこの端末が優先');
  assert.deepEqual(data.defs.mix, {opacity: .4}, 'サーバーだけのキーも入る');
  assert.deepEqual(data.defs.transition, {style: 'a'});
  assert.ok(!('bogus.key' in data.defs) && !('ctlDefaults' in data.defs));
  // 実際に使うスロットだけを見る: kind video と、使っているスロットの入力 (channels) の blob。前に使った動画の記録 (slot.video・state の他の場所) は除外の対象外
  assert.deepEqual(data.presets.map(p => p.id), ['p1', 'v2', 'v4', 'v5', 'p3', 'p2']);
  assert.equal(data.presets[0].thumb, 'data:t-p1');
  assert.deepEqual(data.skipped, {video: 2});
  assert.ok(toasts.at(-1).includes('2') && !toasts.at(-1).includes('読めず'));
  assert.equal(App._presetLib.length, 9, 'エクスポートで一覧は変わらない');

  // サーバーの defs が読めない → この端末だけで書き出してトーストで知らせる
  App._fetchServerDefs = async () => { throw new Error('offline'); };
  await App.exportBackup();
  data = JSON.parse(await blobs[1].text());
  assert.ok(!('mix' in data.defs) && data.defs['post.color']);
  assert.ok(toasts.at(-1).includes('読めず'));

  // Current は今どおり Save 値だけ (gara-defaults)
  App._currentDefaultKey = () => 'post.color';
  App.exportCurrentDefaults();
  data = JSON.parse(await blobs[2].text());
  assert.equal(data.format, 'gara-defaults'); assert.deepEqual(Object.keys(data.defs), ['post.color']); assert.ok(!data.presets);

  // ---- 旧形式の Import ----
  storage.delete('vj.def.post.color');
  await App.importDefaults(file({format: 'gara-defaults', version: 1, defs: {'post.color': {bri: .6}}}));
  assert.equal(JSON.parse(storage.get('vj.def.post.color')).bri, .6);
  assert.ok(confirmMsg.includes('1'));
  await App.importDefaults(file({format: 'gara-defaults', version: 1, defs: {'bogus.key': {a: 1}}}));
  assert.ok(toasts.at(-1).startsWith('読み込み失敗'), '旧形式は対象外のキーでエラー (従来どおり)');
  assert.throws(() => App._validateDefaultsFile({format: 'gara-defaults', version: 1, defs: {'bogus.key': {a: 1}}}));
  assert.equal(calls.lib, 0);

  // ---- 新形式の Import: 追加・上書き・墓標・飛ばす・一覧を減らさない ----
  const existing = [mk('a', 'A old', {A: sh, B: {kind: 'none'}}), mk('b', 'B', {A: sh, B: {kind: 'none'}})];
  existing[0].thumb = 'data:old-a';
  resetLib(existing);
  storage.set('vj.presetTombstones', JSON.stringify([{k: 'id:dead1', t: 1}]));
  const a2 = mk('a', 'A new', {A: sh, B: {kind: 'none'}}); delete a2.thumb;
  const incoming = [
    a2, mk('c', 'C', {A: sh, B: {kind: 'none'}}), mk('dead1', 'Dead', {A: sh, B: {kind: 'none'}}),
    mk('v9', 'Vid', {A: {kind: 'video'}, B: {kind: 'none'}}),
    mk('m1', 'Manga', {A: {kind: 'manga'}, B: {kind: 'none'}}),
    mk('n1', 'NoKind', {A: {kind: 'no-such-kind'}, B: {kind: 'none'}}),
    mk('s1', 'NoShader', {A: {kind: 'shader', presetName: 'no such shader xyz', src: 'x'}, B: {kind: 'none'}}),
    mk('s2', 'EditedShader', {A: {kind: 'shader', presetName: 'no such shader xyz', edited: true, src: 'x'}, B: {kind: 'none'}}),
    mk('l1', 'Layer', {A: {kind: 'layer'}, B: {kind: 'none'}}),
    {id: 'bad', name: 5, state: {}}, 'oops',
  ];
  // 公開版 (manga なし) を模す。Code の kind は起動時に PRESETS へ登録される
  PRESETS.push({name: '★ LAYER', kind: 'layer', ch: [], src: ''});
  await App.importDefaults(file({
    format: 'gara-backup', version: 1, exportedAt: 'x',
    defs: {'post.color': {bri: .2}, mix: {opacity: .9}, 'bogus.key': {a: 1}, transition: 'nope'}, presets: incoming, skipped: {video: 0},
  }));
  assert.ok(confirmMsg.includes('追加 3 件・上書き 1 件・飛ばす 7 件 (削除済み 1・動画 1・この版に無い Visual 3・不正 2)'), confirmMsg);
  assert.ok(confirmMsg.includes('Save 値 2 件') && confirmMsg.includes('対象外のキー 2 件'), confirmMsg);
  const names = App._presetLib.map(p => p.id + ':' + p.name);
  assert.deepEqual(names, ['a:A new', 'b:B', 'c:C', 's2:EditedShader', 'l1:Layer']);
  assert.equal(App._presetLib[0].thumb, 'data:old-a', '上書きで thumb は残る');
  assert.equal(JSON.parse(storage.get('vj.def.post.color')).bri, .2);
  assert.equal(JSON.parse(storage.get('vj.def.mix')).opacity, .9);
  assert.ok(!storage.has('vj.def.bogus.key'));
  assert.equal(calls.lib, 1); assert.equal(calls.local, 0);
  assert.ok(toasts.at(-1).includes('追加 3 件') && toasts.at(-1).includes('上書き 1 件'), toasts.at(-1));

  // 一覧を減らさない: 空の presets を取り込んでも変わらない
  const before = App._presetLib.length;
  await App.importDefaults(file({format: 'gara-backup', version: 1, defs: {mix: {opacity: .1}}, presets: []}));
  assert.equal(App._presetLib.length, before);

  // 同じバックアップをもう一度 → 追加なし (id で突き合わせ)
  await App.importDefaults(file({format: 'gara-backup', version: 1, presets: [mk('c', 'C', {A: sh, B: {kind: 'none'}})]}));
  assert.equal(App._presetLib.length, before);

  // ---- 書き込めない配信 (公開版): サーバーへ保存せず、この端末の一覧にだけ入れる ----
  App._storeWritable = () => false;
  calls.lib = calls.local = calls.server = 0;
  await App.importDefaults(file({format: 'gara-backup', version: 1, presets: [mk('w1', 'W', {A: sh, B: {kind: 'none'}})]}));
  assert.ok(App._presetLib.some(p => p.id === 'w1'));
  assert.equal(calls.lib, 0); assert.equal(calls.server, 0); assert.equal(calls.local, 1);
  delete App._storeWritable;

  // ---- 形式不正 ----
  await App.importDefaults(file({format: 'gara-backup', version: 2}));
  assert.ok(toasts.at(-1).startsWith('読み込み失敗'));
  await App.importDefaults(file({format: 'gara-backup', version: 1, presets: 'x'}));
  assert.ok(toasts.at(-1).startsWith('読み込み失敗'));
  assert.ok(PresetIds);
  console.log('PASS: backup export/import (format, video exclusion x3, server defs merge, legacy import, add/overwrite/tombstone/skip, never shrinks, read-only deployment, unsupported kind/shader)');
})().catch(e => { console.error(e); process.exitCode = 1; });
