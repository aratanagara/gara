'use strict';
// 取り込み動画の ⟳ (GIF サムネ) は、サーバー共通のストア (modegifs) ではなく、その動画の保存 (IndexedDB) に入る。
// 復元すると GIF も戻り、並び順 (保存時刻 t) は変わらない。movies/ の動画は従来どおりサーバーへ。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const storage = new Map();
const ctx = vm.createContext({
  console, Blob, URL, indexedDB:{}, document:{documentElement:{}, addEventListener(){}, dispatchEvent(){}, querySelectorAll:()=>[], querySelector:()=>null, getElementById:()=>null},
  window:{addEventListener(){}, matchMedia:()=>({matches:false})}, navigator:{language:'en'}, matchMedia:()=>({matches:false}),
  performance:{now:()=>1000}, Event, CustomEvent:class {}, setTimeout(){}, clearTimeout(){}, requestAnimationFrame(){},
  localStorage:{getItem:k=>storage.get(k) ?? null, setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)},
});
for(const m of html.matchAll(/<script src="([^"?]+)(?:\?[^\"]*)?"/g)){
  const file = m[1];
  if(file === 'i18n.js' || file === 'presets.js' || file.startsWith('mode/') || file.startsWith('shaders/') || file === 'app.js'){
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'), ctx, {filename:file});
    if(file === 'i18n.js') ctx.I18n = ctx.window.I18n;
  }
}
const {App, UI, MediaImport, MediaStore} = vm.runInContext('({App,UI,MediaImport,MediaStore})', ctx);
vm.runInContext('toast = () => {};', ctx);
const db = new Map();
MediaStore.enabled = () => true;
MediaStore.videos = { put: async r => { db.set(r.id, {...r}); }, all: async () => [...db.values()], remove: async id => { db.delete(id); } };
UI.populatePresets = () => {};
App._confirm = (text, fn) => fn();
const serverGifs = [];
App._saveModeGif = (slug, gif) => { serverGifs.push(slug); };
App._captureGifThumb = () => Promise.resolve('data:image/gif;base64,R0lG');
const tick = () => new Promise(r => setImmediate(r));

(async () => {
  const id = MediaStore.VIDEO_PREFIX + 'abc/clip.mp4';
  const item = MediaImport._addVideo(id, 'clip.mp4', new Blob(['v']));
  await MediaImport._persistVideo(item, new Blob(['v']));
  const t0 = db.get(id).t;

  App.captureMovieGif(id, 'clip.mp4');
  await tick(); await tick();
  assert.equal(item._gif, 'data:image/gif;base64,R0lG');
  assert.equal(db.get(id).gif, 'data:image/gif;base64,R0lG', '取り込み動画の GIF はその動画の保存に入る');
  assert.equal(db.get(id).t, t0, '並び順の鍵 (t) は変わらない');
  assert.ok(db.get(id).blob, '動画本体も保存に残る');
  assert.deepEqual(serverGifs, [], 'サーバー共通のストアには上げない');

  // 復元で GIF も戻る
  MediaImport.storedVideos = []; MediaImport._videoBlobs = {}; MediaImport._videosRestored = null;
  await MediaImport.restoreVideos();
  assert.equal(MediaImport.storedVideos[0].url, id);
  assert.equal(MediaImport.storedVideos[0]._gif, 'data:image/gif;base64,R0lG');

  // movies/ の動画は従来どおりサーバーへ
  App.captureMovieGif('movies/a.mp4', 'a.mp4');
  await tick(); await tick();
  assert.equal(serverGifs.length, 1);
  console.log('drop-video-gif: ok');
})().catch(e => { console.error(e); process.exit(1); });
