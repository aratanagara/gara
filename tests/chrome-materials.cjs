'use strict';
// CHROME TYPE: 実際の DOM / 保存復元 / MIDI の共通経路。GPU は別のブラウザ確認で検証する。
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {JSDOM} = require(process.env.JSDOM_PATH || 'jsdom');
const root = path.resolve(__dirname, '..');
const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), {url:'http://localhost/', runScripts:'outside-only'});
const w = dom.window, doc = w.document, ctx = dom.getInternalVMContext();
w.requestAnimationFrame = w.setTimeout = w.setInterval = ()=>1;
w.matchMedia = ()=>({matches:false, addEventListener(){}});
w.HTMLElement.prototype.scrollIntoView = ()=>{};
w.CSS = {escape:s=>s};
const add = doc.addEventListener.bind(doc);
doc.addEventListener = (t,...args)=>{if(t !== 'DOMContentLoaded') add(t,...args);};
w.I18n = {t:s=>s, bind:(el,s,key)=>{el[key || 'textContent']=s;return el;}};
w.VJIcon = {set(){}, scan(){}};
const run = s=>vm.runInContext(s,ctx);
for(const f of ['material.js','mode/chrometype.js','app.js']) run(fs.readFileSync(path.join(root,f),'utf8'));
const {CT,App,UI,GL,MIDI,ParamValues} = run('({CT:ChromeType,App,UI,GL,MIDI,ParamValues})');
run('toast=()=>{}');
App.uploadDefs = App._undoSchedule = ()=>{};
UI.refreshAll = UI.dockText = ()=>{};
GL.slots = {A:{kind:'chrometype',params:[]},B:{kind:'none',params:[]}};
App.modeStateKinds = ['chrometype']; App.slotBoth=false; App.activeSlot='A';
App._capturePresetDefaults();
const plain = x=>JSON.parse(JSON.stringify(x));
const keys = ['trans','ior','pattern','patScale','patAmt'];
const newValues = ()=>plain(Object.fromEntries(keys.map(k=>[k,CT.P[k]])));
const defaults = {trans:0,ior:1.5,pattern:0,patScale:100,patAmt:0};

assert.equal(CT.MATS.length,21);
assert.ok(CT.MATS.every(m=>m.opacity === 1));
assert.deepEqual(plain(CT.MATS.slice(0,6).map(m=>m.name)),['Matte (石膏)','Classic Chrome','Black Chrome','Candy Red','Gold','Pearl']);
assert.deepEqual(plain(CT.MATS.slice(6).map(m=>m.name)),['Mirror Chrome','Brushed Metal','Titanium','Obsidian','Glass','Frosted Glass','Acrylic','Iridescent','Pearlescent','Ceramic','Concrete','Stone','Fabric','Carbon Fiber','Holographic']);
assert.deepEqual(plain(CT.PATTERNS),['none','brushed','marble','concrete','fabric','carbon']);
for(let i=0;i<21;i++){
  Object.assign(CT.P,{trans:97,ior:2.3,pattern:5,patScale:250,patAmt:100});
  CT.setMat(i);
  assert.equal(CT.P.mat,i);
  for(const k of keys) assert.equal(CT.P[k],CT.MATS[i][k] ?? defaults[k],`${i}: ${k}`);
  assert.notEqual(CT.P.tint,CT.MATS[i].tint,'live tint must not edit the preset');
}
CT.setMat(5); assert.deepEqual(newValues(),defaults);
assert.deepEqual(plain(Object.fromEntries(keys.map(k=>[k,CT.PDefaults[k]]))),defaults);

// 通常のプリセット・Undo (resetMissingDefaults なし) と保存デフォルトの旧データ。
for(const opts of [{resetMissingDefaults:true},{}]){
  CT.setMat(20);
  App._presetDefaults.modes.chrometype = {...plain(CT.P), pattern:5,patAmt:90};
  App._restoreModeStates({chrometype:{mat:1,metal:100,rough:10}},opts);
  assert.deepEqual(newValues(),defaults,'old state must not inherit current or saved material effects');
  assert.equal(CT.P.mat,1); assert.equal(CT.P.rough,10);
}
CT.setMat(19); CT.P.trans=60; CT.P.ior=1.49;
const state = {chrometype:plain(App.paramValues('chrometype',CT.P))};
CT.setMat(0); App._restoreModeStates(state,{resetMissingDefaults:true});
assert.deepEqual(newValues(),{trans:60,ior:1.49,pattern:5,patScale:100,patAmt:90});
App.saveEngineDefault('chrometype'); CT.setMat(0); App.applyEngineDefault('chrometype');
assert.equal(CT.P.trans,60); assert.equal(CT.P.pattern,5); assert.equal(CT.P.ior,1.49);
w.localStorage.setItem('vj.def.chrometype',JSON.stringify({mat:1,metal:100,rough:10}));
App.applyEngineDefault('chrometype'); assert.deepEqual(newValues(),defaults);

// 21 種の選択と新しい行が Material 欄に入り、説明・依存状態が UI から反映される。
CT.initialized=true; UI.refreshChromeTypeParams();
const section = ()=>doc.querySelector('.vj-block .saveDefBtn[data-kind="block:chrometype:Material"]').closest('.section');
const row = k=>section().querySelector(`[data-pkey="${k}"]`);
const control = k=>row(k).querySelector('input,select');
const change = (k,v)=>{const el=control(k);el.value=String(v);el.dispatchEvent(new w.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));};
assert.equal(control('mat').options.length,21);
for(const k of keys){assert.ok(row(k),k);assert.ok(CT.PARAM_HELP[k],k);}
assert.equal(CT.PARAM_NEEDS.ior,'trans'); assert.equal(CT.PARAM_NEEDS.patScale,'pattern');
assert.ok(row('ior').classList.contains('param-off'));
assert.ok(row('patScale').classList.contains('param-off'));
change('mat',10); assert.equal(CT.P.trans,100); assert.ok(!row('ior').classList.contains('param-off'));
change('trans',0.05); assert.equal(CT._dz(CT.P.trans),0); assert.ok(row('ior').classList.contains('param-off'));
change('pattern',2); change('patAmt',75); change('patScale',150);
assert.equal(CT.P.pattern,2); assert.equal(CT.P.patAmt,75); assert.equal(CT.P.patScale,150);
assert.ok(!row('patScale').classList.contains('param-off'));
change('pattern',0); assert.ok(row('patAmt').classList.contains('param-off'));
change('ior',1.49); assert.equal(CT.P.ior,1.49);
assert.equal(ParamValues.read(control('ior')),1.49);

UI._midiAutoTag();
for(const k of keys){assert.ok(control(k).dataset.midiKey,`${k} MIDI binding`);assert.notEqual(control(k).dataset.norand,'1',`${k} Random`);}
MIDI.relative=false; MIDI._ccSeen={9:{mid:true}};
for(const k of keys){
  const el=control(k), [slot,pname]=el.dataset.midiKey.split(':');
  MIDI._applyMapping(slot,pname,'cc:9',127,false);
  assert.equal(CT.P[k],k==='pattern'?5:+el.max,`${k} MIDI input`);
}
const random=w.Math.random; w.Math.random=()=>0.5;
const selectedMat=CT.P.mat;
UI.randomizeSection(section(),'block:chrometype:Material');w.Math.random=random;
assert.deepEqual(newValues(),{trans:50,ior:1.75,pattern:3,patScale:205,patAmt:50});
assert.equal(CT.P.mat,selectedMat,'Random keeps the selected material number');
// Material 欄の Save / Reset は新キーも対象、ほかの欄は変更しない。
const materialKeys=CT.PARAM_GROUPS.find(g=>g[0]==='Material')[1];
change('trans',65); change('pattern',4); change('patAmt',80);
App.saveEngineBlockDefault('chrometype',materialKeys);
CT.setMat(0); CT.P.spin=47;
App.resetEngineBlockDefault('chrometype',materialKeys,'Material');
assert.equal(CT.P.trans,65); assert.equal(CT.P.pattern,4); assert.equal(CT.P.patAmt,80); assert.equal(CT.P.spin,47);

// render の実際の uniform 送信にも dz と旧データのフォールバックが効く。
const uniforms={};
CT.gl=new Proxy({uniform1f:(k,v)=>uniforms[k]=v,uniform1i:(k,v)=>uniforms[k]=v},{get:(o,k)=>k in o?o[k]:()=>{}});
CT.ok=true;CT.nIdx=3;CT.bake={w:160,h:160,F:160,cols:2,grid:1,bbox:[0,0,160,160]};
CT.U=Object.fromEntries(['uTrans','uIor','uPattern','uPatScale','uPatAmt'].map(k=>[k,k]));
CT.P.aa=0;
Object.assign(CT.P,{trans:0.05,ior:1.49,pattern:5,patScale:150,patAmt:0.05});
CT.render({w:640,h:360,clock:0});
assert.deepEqual(uniforms,{uTrans:0,uIor:1.49,uPattern:5,uPatScale:1.5,uPatAmt:0});
for(const k of keys) delete CT.P[k];
CT.render({w:640,h:360,clock:0});
assert.deepEqual(uniforms,{uTrans:0,uIor:1.5,uPattern:0,uPatScale:1,uPatAmt:0});
// Opacity is read from the selected preset even after restoring old shading controls.
CT.U.uOpacity='uOpacity';
for(let i=0;i<21;i++){
  CT.setMat(i); CT.render({w:640,h:360,clock:0});
  assert.equal(uniforms.uOpacity,1,`${i}: opaque surface`);
}
CT.MATS[10].opacity=.37; CT.setMat(10); CT.render({w:640,h:360,clock:0});
assert.equal(uniforms.uOpacity,.37,'preset opacity reaches the real renderer');
CT.MATS[10].opacity=1;
let alphaShader;
CT._link=(vs,frag)=>{alphaShader=frag;return null;}; CT.init({});
assert.match(alphaShader,/cover \* uOpacity/,'AA coverage stays separate from surface opacity');

// 展開済みのシェーダを取り出す。外部 validator があればこのファイルをそのまま渡せる。
if(process.env.CHROME_SHADER_DIR){
  const out=process.env.CHROME_SHADER_DIR; fs.mkdirSync(out,{recursive:true});
  CT._link=(vs,frag)=>{fs.writeFileSync(path.join(out,'chrome.vert'),vs);fs.writeFileSync(path.join(out,'chrome.frag'),frag);return null;};
  CT.init({});
}
dom.window.close();
console.log('PASS chrome-materials: 21 materials, setMat, legacy/modern restore, saved defaults, UI dependencies, MIDI input, Random, Material Save/Reset, uniform defaults/dead zone');
