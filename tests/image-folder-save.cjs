'use strict';
// IMAGE (C009) の Save / Reset。ブラウザ・GPU 不要。
// 2026-11-30〜 フォルダごとの保存をやめ、全フォルダで 1 組 (vj.def.image)。見出しの Save / Reset = 全項目 / 欄の Save / Reset = その欄の項目だけ。
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');

const mk = () => {
  const store = new Map(), toasts = [], uploads = [];
  const ctx = vm.createContext({
    console, performance: { now: () => 1000 }, I18n: { t: s => s }, window: {}, document: { querySelector: () => null },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    App: { activeSlot: 'A', deadParam: v => v, uploadDefs: k => uploads.push(k), paramValues: (kind, o) => o },
    toast: m => toasts.push(m),
  });
  vm.runInContext(read('mode/image.js'), ctx, { filename: 'mode/image.js' });
  const IM = vm.runInContext('ImageMode', ctx);
  IM.folders = ['images/a', 'images/b', 'images/c.png'].map(dir => ({ name: dir, dir, images: ['x.png', 'y.png'], single: dir.endsWith('.png') }));
  // app.js の Save / Reset 周りの UI メソッドだけを取り出す
  const src = read('app.js'), pos = src.indexOf('  saveImageDefault(){'), end = src.indexOf('  // フォルダの中身を 3×2', pos);
  const UI = vm.runInContext('({' + src.slice(pos, end) + '})', ctx);
  UI.refreshImageMode = () => {};
  ctx.UI = UI; ctx.ImageMode = IM;
  return { IM, UI, store, toasts, uploads };
};

// 1. どのフォルダを開いても全体の値 (保存が無ければ初期値)。前のフォルダのライブ調整は持ち越さない
{
  const { IM, UI, store } = mk();
  const P = () => IM.P;
  IM.setFolder('images/a');
  assert.equal(P().fit, 'contain'); assert.equal(P().droneBase, 118);
  P().fit = 'cover'; P().droneBase = 130; P().rotate = 20;
  UI.saveImageHeader();                                                        // 見出しの Save = 全体の値
  assert.equal(JSON.parse(store.get('vj.def.image')).fit, 'cover');
  assert.equal(JSON.parse(store.get('vj.def.image')).folder, 'images/a');
  P().fit = 'drone'; P().rotate = 99;                                          // ライブ調整
  IM.setFolder('images/b');
  assert.equal(P().fit, 'cover'); assert.equal(P().rotate, 20); assert.equal(P().droneBase, 130);
  IM.setFolder('images/c.png'); assert.equal(P().fit, 'cover');
  assert.equal(store.has('vj.def.image.folderParams'), false, 'フォルダごとの保存は書かない');
}

// 2. 古いフォルダごとの保存が残っていても読まない
{
  const { IM, store } = mk();
  store.set('vj.def.image.folderParams', JSON.stringify({ 'images/a': { fit: 'drone', rotate: 45 } }));
  IM.setFolder('images/a');
  assert.equal(IM.P.fit, 'contain'); assert.equal(IM.P.rotate, 0);
}

// 3. 見出しの Reset: 保存値 (無ければ初期値) へ
{
  const { IM, UI } = mk();
  IM.setFolder('images/a'); IM.P.everyBeats = 16; UI.saveImageHeader();
  IM.P.everyBeats = 2; IM.P.fit = 'drone';
  UI.resetImageHeader();
  assert.equal(IM.P.everyBeats, 16); assert.equal(IM.P.fit, 'contain');
}

// 4. 欄 (Drone) の Save / Reset: その欄の項目だけを全体の保存値に重ねる / 戻す
{
  const { IM, UI, store, uploads } = mk();
  const P = () => IM.P, DK = IM.PARAM_GROUPS.find(g => g[0] === 'Drone')[1];
  IM.setFolder('images/a'); P().rotate = 20; UI.saveImageHeader();
  P().droneBase = 50; P().droneAmount = 10; P().rotate = 33;
  UI.saveImageHeader(DK);
  const d = JSON.parse(store.get('vj.def.image'));
  assert.equal(d.droneBase, 50); assert.equal(d.droneAmount, 10); assert.equal(d.rotate, 20, '欄の外の項目は保存値のまま');
  assert.ok(uploads.includes('image'));
  P().droneBase = 99; P().rotate = 77;
  UI.resetImageHeader(DK);
  assert.equal(P().droneBase, 50); assert.equal(P().rotate, 77, '欄の外の項目は戻さない');
}

// 5. noSaved (プリセット / state 復元) は復元値を優先し、保存値を当てない
{
  const { IM, UI } = mk();
  IM.setFolder('images/a'); IM.P.fit = 'cover'; UI.saveImageHeader();
  IM.P.fit = 'drone'; IM.P.rotate = 33;
  IM.setFolder('images/b', undefined, { noSaved: true, noTrans: true });
  assert.equal(IM.P.fit, 'drone'); assert.equal(IM.P.rotate, 33);
  IM.applyState({ A: { folder: 'images/b', fit: 'cover', everyBeats: 7 } });
  assert.equal(IM.P.folder, 'images/b'); assert.equal(IM.P.fit, 'cover'); assert.equal(IM.P.everyBeats, 7);
}

// 6. applyImageDefault は全体の値を当てる / folder は setFolder し直す
{
  const { IM, UI, store } = mk();
  store.set('vj.def.image', JSON.stringify({ folder: 'images/b', image: 'y.png', fit: 'drone', everyBeats: 9, droneEase: 'bad' }));
  UI.applyImageDefault();
  assert.equal(IM.P.folder, 'images/b'); assert.equal(IM.P.fit, 'drone'); assert.equal(IM.P.everyBeats, 9);
  assert.equal(IM.P.droneEase, 70, '型が合わない値は初期値'); assert.equal(IM.P.image, 'y.png');
}

// 7. 静的: Default Save / Reset のボタンは無い・見出しは英語表記の Save / Reset・英訳あり
{
  const html = read('index.html'), i18n = read('i18n.js'), app = read('app.js');
  assert.ok(!/imgDefaultSave|imgDefaultReset|Default Save/.test(html), 'Default Save / Reset のボタンは無い');
  assert.ok(!/FolderParams/.test(app + read('mode/image.js')), 'フォルダごとの保存の処理は無い');
  const head = html.match(/<button class="saveDefBtn" data-kind="image" title="([^"]+)">Save<\/button><button class="resetDefBtn" data-kind="image" title="([^"]+)">Reset<\/button>/);
  assert.ok(head, '見出しは英語表記の Save / Reset');
  for (const t of head.slice(1)) assert.ok(i18n.includes('"' + t + '": ['), 'English: ' + t);
}
console.log('image-folder-save: ok');
