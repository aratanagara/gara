'use strict';
// プリセット呼出でのデコーダの引き継ぎ・競合取り消しと、表示しない 3D 素材の遅延復元。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const videos = [], images = [];
class Video extends EventTarget {
  constructor(){ super(); this.currentTime = 0; this.paused = true; this.readyState = 0; videos.push(this); }
  pause(){ this.paused = true; }
  play(){ this.paused = false; return Promise.resolve(); }
  load(){}
  removeAttribute(k){ delete this[k]; }
}
const ctx = vm.createContext({
  console, Event, requestAnimationFrame(){}, setTimeout(){}, clearTimeout(){}, performance:{now:()=>1},
  document:{documentElement:{}, addEventListener(){}, querySelector(){return null;}, getElementById(){return null;},
    querySelectorAll:()=>[], createElement:()=>new Video()},
  window:{addEventListener(){}}, navigator:{}, location:{hostname:'localhost'}, localStorage:{getItem:()=>null},
  MediaStore:{isDropVideo:url=>url.startsWith('(drop)')}, Image:class { constructor(){ images.push(this); } },
});
for(const file of ['mode/video.js','mode/slicer.js','app.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'), ctx, {filename:file});
}
const {App, GL, Movie, Slicer, UI, MediaImport, Prefs} = vm.runInContext('({App,GL,Movie,Slicer,UI,MediaImport,Prefs})',ctx);
const state = (kind, src) => ({slots:{A:{kind, video:{src}}}});
async function run(){
  const a = 'movies/a.mp4', b = 'movies/b.mp4';
  GL.slots = {A:{kind:'video'}, B:{kind:'video'}};
  App._versionedAssetUrl = url=>url;
  Movie.scanFolder = ()=>assert.fail('ローカルの自動巡回');
  Movie.startPreload();
  Prefs._c.videoPreload = '0';
  App.precompileState(state('video', a));
  assert.equal(videos.length, 0);
  App.presetApplyObj({state:state('video', a)});
  const first = videos[0];
  assert.ok(first.paused && !first.autoplay);
  await Movie.loadUrl(a, 'A', 'A');
  assert.equal(Movie._slots.A.videoEl, first);
  assert.equal(videos.length, 1, 'ホバー無しの呼出でも先読み中の要素を引き継ぐ');
  assert.equal(first.paused, false);
  first.readyState = 2; first.dispatchEvent(new Event('loadeddata'));
  assert.equal(Movie._slots.A.loaded, true);
  await Movie.loadUrl(b, 'B', 'A');
  assert.ok(first.paused);
  const coldSource = Movie._videoSource.bind(Movie);
  Movie._videoSource = ()=>assert.fail('キャッシュ命中でファイルを引き直さない');
  first.currentTime = 3;
  await Movie.loadUrl('videos/a.mp4', 'A', 'A');
  assert.equal(first.currentTime, 0);
  assert.equal(Movie._slots.A.videoEl, first);
  Movie._videoSource = coldSource;
  Movie._slot('B').P.rate = 0;
  await Movie.loadUrl(a, 'A', 'B');
  assert.notEqual(Movie._slots.B.videoEl, first, '同じ動画を両スロットで独立再生');
  assert.ok(Movie._slots.B.videoEl.paused);
  [Movie._slots.A, Movie._slots.B] = [Movie._slots.B, Movie._slots.A];
  const swapped = Movie._slots.A.videoEl;
  await Movie.loadUrl(a, 'A', 'A');
  assert.equal(Movie._slots.A.videoEl, swapped);
  assert.notEqual(swapped, Movie._slots.B.videoEl);
  Movie.prepareUrl('movies/x'); const old = videos.at(-1);
  Movie.prepareUrl('movies/y'); Movie.prepareUrl('movies/z');
  assert.equal(Movie._warmVideos.size, 2);
  assert.equal(old.src, undefined);
  let resolve;
  MediaImport.videoSrc = ()=>new Promise(r=>{ resolve = r; });
  const stale = Movie.loadUrl('(drop)v/file.mp4', '', 'A');
  await Movie.loadUrl(a, 'A', 'A');
  resolve('blob:late'); await stale;
  assert.equal(Movie._slots.A.videoEl, swapped);
  const superseded = Movie.loadUrl('(drop)v/again.mp4', '', 'A');
  GL.slots.A.kind = 'none'; Movie.pauseIdle(true);
  resolve('blob:late'); await superseded;
  assert.equal(Movie._slots.A.videoEl, swapped);
  assert.ok(swapped.paused);
  Movie.setFullCacheEnabled(false);
  assert.equal(Movie._warmVideos.size, 0);
  Movie.scanFolder = async()=>[{name:'same.mp4', url:b}];
  MediaImport.videoSrc = async()=>'';
  await Movie.loadUrl('(drop)v/same.mp4', '', 'A');
  assert.equal(Movie._slots.A.src, b);
  // オンラインでの初回は本体をストリームし、オフラインでは保存済み Blob を使う。
  Movie._canUseAssetCache = ()=>true;
  let blobReads = 0;
  Movie._cachedObjectUrl = async()=>{ blobReads++; return 'blob:offline'; };
  ctx.navigator.onLine = true;
  assert.equal(Movie._videoSource('movies/network.mp4'), 'movies/network.mp4');
  assert.equal(blobReads, 0);
  ctx.navigator.onLine = false;
  assert.equal(await Movie._videoSource('movies/network.mp4'), 'blob:offline');
  assert.equal(blobReads, 1);
  // _restoreModeStates は動画プリセットに入っている Slicer の画像を論理状態だけに戻す。
  App.modeStateKinds = [];
  Slicer.library = [{name:'a.jpg',url:'images/a.jpg'}, {name:'b.jpg',url:'images/b.jpg'}];
  UI.refreshSlicer = ()=>{};
  App._restoreModeStates({...state('video',a), slicerImg:'a.jpg', slicer:{pieces:60}});
  assert.equal(Slicer._pendingImage.name, 'a.jpg');
  assert.equal(Slicer.P.pieces, 60);
  assert.equal(images.length, 0);
  App._restoreModeStates({...state('video',b), slicerImg:'b.jpg'});
  assert.equal(images.length, 0);
  const flush = Slicer.flushRestoredImage();
  Slicer.flushRestoredImage();
  assert.equal(images.length, 1);
  assert.equal(images[0].src, 'images/b.jpg');
  App._restoreModeStates({...state('video',a), slicerImg:'a.jpg'});
  images[0].onload(); await flush;
  assert.equal(Slicer.curName, null, '古い読込結果を GPU へ転送しない');
  assert.equal(Slicer._pendingImage.name, 'a.jpg');
  App._restoreModeStates({...state('slicer'), slicerImg:'a.jpg'});
  assert.equal(images.length, 2);
  images[1].onerror();
  console.log('PASS: preset entry, decoder reuse, cold/warm/rapid switches, both slots, zero rate, legacy paths, idle media and deferred Slicer');
}
run().catch(e=>{console.error(e); process.exitCode = 1;});
