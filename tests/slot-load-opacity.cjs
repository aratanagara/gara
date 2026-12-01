'use strict';
// Slot A に動画・画像を読み込んでも Mix の Opacity (App.crossfade) を変えない。Slot B なら 1 にして映す。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const storage = new Map();
const document = {
  documentElement:{}, addEventListener(){}, dispatchEvent(){}, querySelectorAll:()=>[],
  querySelector:()=>null, getElementById:()=>null,
};
const ctx = vm.createContext({
  console, document, window:{addEventListener(){}, matchMedia:()=>({matches:false})},
  navigator:{language:'en'}, matchMedia:()=>({matches:false}), performance:{now:()=>1000}, Event,
  localStorage:{getItem:k=>storage.get(k) ?? null, setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)},
  setTimeout(){}, clearTimeout(){}, requestAnimationFrame(){}, CustomEvent:class {},
});
for(const m of html.matchAll(/<script src="([^"?]+)(?:\?[^\"]*)?"/g)){
  const file = m[1];
  if(file === 'i18n.js' || file === 'presets.js' || file.startsWith('mode/') || file.startsWith('shaders/') || file === 'app.js'){
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'), ctx, {filename:file});
    if(file === 'i18n.js') ctx.I18n = ctx.window.I18n;
  }
}
const {App, UI, GL, MediaImport} = vm.runInContext('({App,UI,GL,MediaImport})', ctx);
vm.runInContext('toast = () => {}; Movie.initialized = true; Movie.loadUrl = () => {}; ImageMode.showImage = () => {};', ctx);
UI.refreshAll = () => {}; UI.refreshMix = () => {}; UI.refreshVideo = () => {};
App.loadPreset = (idx, k) => { GL.slots[k].kind = 'image'; };
App.transBeats = 0;

const cases = [
  ['動画タイル', k => App.transitionVideo('movies/' + k + '.mp4', k)],
  ['画像の取り込み', () => MediaImport._toImageSlot('drop', 'a.png')],
];
for(const [label, load] of cases){
  for(const k of ['A', 'B']){
    GL.slots.A = {kind:'shader'}; GL.slots.B = {kind:'shader'};
    App.activeSlot = k;
    App.crossfade = 0.6;
    load(k);
    assert.equal(App.crossfade, k === 'A' ? 0.6 : 1, `${label} → Slot ${k}`);
  }
}
console.log('slot-load-opacity: ok');
