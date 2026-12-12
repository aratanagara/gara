'use strict';
// Exercise the real GradEditor DOM handlers and App restoration routes without network or WebGL.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {JSDOM} = require(process.env.JSDOM_PATH || 'jsdom');
const root = path.resolve(__dirname, '..');
const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), {url:'http://localhost/', runScripts:'outside-only'});
const w = dom.window, doc = w.document;
const errors=[]; w.addEventListener('error',e=>errors.push(e.error || e.message));
w.matchMedia = ()=>({matches:false, addEventListener(){}});
w.requestAnimationFrame = ()=>1; w.setTimeout = ()=>1; w.setInterval = ()=>1;
w.fetch = async()=>({ok:false}); // GradStore initialization cannot reach the shared server.
w.HTMLCanvasElement.prototype.getContext = ()=>({measureText:s=>({width:String(s).length*8}), clearRect(){}, fillRect(){}, drawImage(){}});
w.HTMLElement.prototype.scrollIntoView = ()=>{};
w.CSS = {escape:s=>s}; w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
const docAdd = doc.addEventListener.bind(doc), winAdd = w.addEventListener.bind(w);
doc.addEventListener = (t,...a)=>{ if(t !== 'DOMContentLoaded') docAdd(t,...a); };
w.addEventListener = (t,...a)=>{ if(!['load','DOMContentLoaded'].includes(t)) winAdd(t,...a); };
w.I18n = {t:s=>s, bind:(el,s,key)=>{el[key || 'textContent']=s;return el;}};
w.VJIcon = {set(){}, scan(){}}; w.PRESETS = [];
const ctx = dom.getInternalVMContext(), run = (s,opts)=>vm.runInContext(s,ctx,opts);
for(const f of ['presetid.js','mode/texts.js','mode/sym/symtype.js','mode/beatshift.js','app.js','mode/frame-controls.js'])
  run(fs.readFileSync(path.join(root,f),'utf8'), {filename:f});
const {App,UI,GL,MIDI,ColorWheelPopup} = run('({App,UI,GL,MIDI,ColorWheelPopup})');
run('toast=()=>{}; MIDI.armPickup=()=>{}; MIDI.syncLeds=()=>{}; MIDI.refreshLeds=()=>{}; Net.offline=()=>true;');
for(const k of ['refreshOverlay','refreshSlot','refreshBPM','refreshMix']) UI[k]=()=>{};
GL.forceRenderOnce=()=>{}; App.precompileState=()=>{}; App.uploadDefs=()=>{};
App._beginPresetBackground=()=>{};
UI.refreshAll=()=>UI.refreshPost(); UI._deferPanelRefresh=()=>false;
GL.slots={A:{kind:'none',params:[]},B:{kind:'none',params:[]}};
App.slotBoth=true; App.paramFadeBeats=0; App._capturePresetDefaults();
let picker=null;
ColorWheelPopup.open=(anchor,hex,change)=>{ picker={anchor,hex,change}; };
ColorWheelPopup.close=()=>{ picker=null; };
UI.bindPostFx();
const ge = UI._gradEditor, bar=doc.querySelector('#pxGradBar'), handles=doc.querySelector('#pxGradHandles');
bar.getBoundingClientRect=()=>({left:100,right:300,width:200,top:100,bottom:120,height:20});
const plain = x=>JSON.parse(JSON.stringify(x));
const near = (a,b)=>assert.ok(Math.abs(a-b)<1e-10, `${a} != ${b}`);
const mouse = (target,type,x=0,y=125,opts={})=>target.dispatchEvent(new w.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y,...opts}));
const click = (i,shift=false)=>{
  const x=100+ge.get()[i].t*200;
  mouse(handles.children[i],'mousedown',x,125,{shiftKey:shift}); mouse(w,'mouseup',x,125,{shiftKey:shift});
};
const start = (i,offset=0,shift=false)=>{
  const x=100+ge.get()[i].t*200+offset;
  mouse(handles.children[i],'mousedown',x,125,{shiftKey:shift}); return x;
};
const move = (x,y=125)=>mouse(w,'mousemove',x,y);
const end = ()=>mouse(w,'mouseup');
const colors = [[0,0,0],[1,0,0],[0,1,0],[0,0,1],[1,1,1]];
const reset = (positions=[0,.2,.4,.7,1])=>{
  App._gradPreview=null; App._gradFade=null; App._paramFades=[];
  ge.set(positions.map((t,i)=>({t,rgb:colors[i].slice()})),0,true);
  ColorWheelPopup.close();
};
const selected = expected=>{
  assert.deepEqual(plain(ge.selected),expected);
  assert.equal(ge.sel,expected.length ? expected[expected.length-1] : -1);
  assert.deepEqual([...handles.querySelectorAll('.sel')].map(h=>+h.dataset.i),expected.slice().sort((a,b)=>a-b));
};
const positions = expected=>ge.get().forEach((s,i)=>near(s.t,expected[i]));

reset(); selected([0]);
const untouched=plain(App.post), snap=App._undoSnap();
click(2,true); selected([0,2]); assert.ok(picker);
click(0,true); selected([2]); assert.equal(picker,null);
click(2,true); selected([]); assert.equal(picker,null);
assert.deepEqual(plain(App.post),untouched,'selection does not change post or enable Grad Map');
assert.equal(App._undoSnap(),snap,'selection does not create Undo state');
click(4,true); selected([4]); click(1,true); selected([4,1]);
click(4); selected([4]); assert.equal(picker.hex,'#ffffff');
let x=start(4); move(x+1,126); end(); selected([4]); assert.ok(picker,'small hand jitter still opens the picker');
positions([0,.2,.4,.7,1]);

// Group movement uses the pointer delta, preserving spacing, primary selection and identity after sorting.
reset([0,.2,.35,.6,1]); click(1); click(3,true); selected([1,3]);
x=start(1,4); move(x+50); selected([2,3]); positions([0,.35,.45,.85,1]);
assert.deepEqual(plain(ge.get()[ge.sel].rgb),[0,0,1]);
move(x+1000); positions([0,.35,.6,1,1]); selected([2,3]);
move(x-1000); positions([0,0,.35,.4,1]); selected([1,3]);
move(x); end(); positions([0,.2,.35,.6,1]); selected([1,3]); assert.equal(picker,null);
// Shift-drag adds a new point before moving the group; ordinary drag on an unselected point selects it alone.
x=start(2,0,true); move(x+10); end(); positions([0,.25,.4,.65,1]); selected([1,3,2]);
x=start(0); move(x+10); end(); positions([.05,.25,.4,.65,1]); selected([0]);

// The existing picker opened by Shift-add applies the same color to every selected point.
reset(); click(4,true); selected([0,4]);
picker.change('#336699');
assert.deepEqual(plain(ge.get().map(s=>s.rgb)),[[.2,.4,.6],[1,0,0],[0,1,0],[0,0,1],[.2,.4,.6]]);
assert.notEqual(App.post.gradStops[0].rgb,App.post.gradStops[4].rgb,'colors are independent arrays');
assert.deepEqual(plain(App.post.gradA),[.2,.4,.6]); assert.deepEqual(plain(App.post.gradB),[.2,.4,.6]);
picker.change('#ff0000'); selected([0,4]);
assert.deepEqual(plain(ge.get()[4].rgb),[1,0,0]);
click(2); picker.change('#123456'); selected([2]);
assert.deepEqual(plain(ge.get()[0].rgb),[1,0,0],'ordinary color edit stays single');

// Off-bar deletion is all-or-nothing, with a minimum of two stops and no leftover dim handles.
reset(); click(1); click(3,true);
x=start(1); move(x,150);
assert.deepEqual([...handles.querySelectorAll('.sel')].map(h=>h.style.opacity),['0.25','0.25']);
end(); positions([0,.4,1]); selected([0]);
reset([0,.2,.7,1]); click(1); click(2,true); x=start(1); move(x,70); end();
positions([0,1]); selected([0]);
click(1,true); x=start(0); move(x,150); end(); positions([0,1]); selected([0,1]);
assert.ok([...handles.children].every(h=>h.style.opacity===''));
reset([0,.5,1]); click(1,true); x=start(0); move(x,150); end();
positions([0,.5,1]); selected([0,1]);
x=start(0); move(x,150); move(x,125); end(); positions([0,.5,1]); selected([0,1]);
assert.ok([...handles.children].every(h=>h.style.opacity===''));
click(1); x=start(1); move(x,150); end(); positions([0,1]); selected([0]);

// Adding and reversing retain the existing behavior; reversal follows all selected stop references.
reset(); click(4,true); mouse(bar,'mousedown',150,110); selected([2]); positions([0,.2,.25,.4,.7,1]);
reset(); click(1); click(3,true); UI._refreshGradList();
doc.querySelector('#pxGradList [data-cur] .grad-row-btn').click();
positions([0,.3,.6,.8,1]); selected([3,1]);
assert.deepEqual(plain(ge.get()[ge.sel].rgb),[0,0,1]);
click(3,true); click(1,true); selected([]);
doc.querySelector('#pxGradList [data-cur] .grad-row-btn').click(); selected([]);

// Touch handlers stay attached to the original handle even though render replaces its DOM node.
reset();
const touchTarget=handles.children[1];
const touch=(type,x,y)=>{const e=new w.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(e,'touches',{value:[{clientX:x,clientY:y}]});touchTarget.dispatchEvent(e);};
touch('touchstart',140,125); touch('touchmove',150,125); touch('touchend',150,125);
positions([0,.25,.4,.7,1]); selected([1]);
mouse(handles.children[3],'mousedown',240,125,{button:2}); end(); selected([1]);

// State replacement (preset, Undo, legacy two-color state) always leaves valid UI-only indices.
reset(); const large=App._capturePresetState(); click(3); click(4,true);
const small=plain(large); small.post.gradStops=[{t:0,rgb:[0,0,0]},{t:1,rgb:[1,1,1]}];
App.presetApplyObj({name:'Grad test',state:small,_ro:true}); App._flushPresetApply();
positions([0,1]); selected([1]);
App._applyState(large,{instantPost:true,keepSlots:true}); UI.refreshPost();
positions([0,.2,.4,.7,1]); click(4); selected([4]);
App._undoApply(JSON.stringify(small)); positions([0,1]); selected([1]);
App._undoStack=[JSON.stringify(large)]; App._redoStack=[]; App._undoTimer=null;
App.undo(); positions([0,.2,.4,.7,1]); selected([1]);
click(4); App.redo(); positions([0,1]); selected([1]);
App.post.gradStops=null; UI.refreshPost(); selected([1]);
reset(); click(4); const saved=App._capturePresetState();
const stateJSON=JSON.stringify(saved);
click(2,true); assert.equal(JSON.stringify(App._capturePresetState()),stateJSON,'preset serialization ignores selection');
let savedStops;
UI._gradStore.save=()=>{}; App._prompt=(message,value,done)=>done('test');
UI._gradStore.add=(name,stops)=>{savedStops=stops;};
doc.querySelector('#pxGradAdd').click();
assert.deepEqual(plain(savedStops),plain(ge.get()));
assert.ok(savedStops.every(s=>Object.keys(s).sort().join(',')==='rgb,t'));

// Late picker / drag callbacks cannot restore a gradient replaced by another action.
reset(); click(4,true); const oldColor=picker.change;
App.setGradStops(plain(small.post.gradStops),1,.001); oldColor('#00ffff'); positions([0,1]); selected([0]);
reset(); x=start(2); App.setGradStops(plain(small.post.gradStops),1,.001); move(x+20); end(); positions([0,1]); selected([0]);
App.post.gradStops=null; UI.refreshPost(); click(1); const legacyColor=picker.change;
App.post.gradA=[.1,.2,.3]; UI.refreshPost(); legacyColor('#00ffff');
assert.equal(App.post.gradStops,null); assert.deepEqual(plain(App.post.gradA),[.1,.2,.3]);

// Per-slot editing enables that slot's Grad mix while the stop palette remains shared.
reset(); App._paramFades=[]; App.slotBoth=false; App.activeSlot='A';
App.post.gradMix=0; App.post.colA={}; App.post.colB={gradMix:.5};
click(4,true); picker.change('#010203');
assert.equal(App.post.gradMix,0); assert.equal(App.post.colA.gradMix,1); assert.equal(App.post.colB.gradMix,.5);
assert.deepEqual(plain(App.post.gradA),[1/255,2/255,3/255]);
assert.deepEqual(plain(App.post.gradB),[1/255,2/255,3/255]);

// Let the offline GradStore initialization finish before disposing its document.
setImmediate(()=>{
  assert.deepEqual(errors,[],'no DOM handler errors');
  dom.window.close();
  console.log('PASS grad-multisel: selection, group drag/clamp/reorder, color, deletion minimum, touch, reverse, serialization, preset/Undo and slot routing');
});
