'use strict';
// 実際のプリセット呼出経路で、最新の選択だけを先読みし、休止中のエンジンを動かさない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const raf = [], idle = [];
const ctx = vm.createContext({
  console, performance, navigator:{}, location:{hostname:'localhost'},
  window:{addEventListener(){}, requestIdleCallback:fn=>idle.push(fn)},
  document:{addEventListener(){}, querySelector(){return null;}, getElementById(){return null;}},
  localStorage:{getItem:()=>null}, setTimeout(){}, requestAnimationFrame:fn=>raf.push(fn),
});
for(const file of ['mode/pen.js','mode/image.js','app.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx,{filename:file});
}
const {App,GL,Pen,ImageMode,UI,Prefs} = vm.runInContext('({App,GL,Pen,ImageMode,UI,Prefs})',ctx);
// app.js は本体の初期化も予約する。テストでは操作由来のコールバックだけを進める。
raf.length=0; idle.length=0;
const flush = ()=>{
  for(let i=0;i<200 && (raf.length || idle.length);i++){
    for(const fn of raf.splice(0)) fn();
    for(const fn of idle.splice(0)) fn({timeRemaining:()=>20});
  }
  assert.equal(raf.length+idle.length,0,'idle queue should settle');
};

// setter の二重実行と保存データへの参照漏れ。古いプリセットにない値は既定へ戻す。
let writes=0, current={items:[2]};
const params={ get comp(){return current;}, set comp(value){writes++; current=value;}, count:2 };
App._engineP=()=>params;
App.modeStateKinds=['test'];
App._presetDefaults={modes:{test:{comp:{items:[1]},count:1}}};
const state={test:{comp:{items:[2]},count:4}};
App._restoreModeStates(state,{resetMissingDefaults:true});
assert.equal(writes,0); assert.equal(params.count,4);
params.comp.items[0]=9; params.count=7;
App._restoreModeStates(state,{resetMissingDefaults:true});
assert.equal(writes,1); assert.equal(current.items[0],2);
current.items.push(7); assert.deepEqual(state.test.comp.items,[2]);
App._restoreModeStates({},{resetMissingDefaults:true});
assert.equal(writes,2); assert.equal(current.items[0],1); assert.equal(params.count,1);

// 非表示画像の復元中は I/O を開始せず、表示または次の復元で最新の1枚を読む。
ImageMode.folders=[{dir:'a',images:['one.png','two.png']}];
const loads=[];
ImageMode._loadCurrent=st=>loads.push(st.list[st.idx]);
UI.refreshImageMode=()=>{};
const image={A:{folder:'a',image:'one.png'}};
ImageMode.applyState(image,{A:{kind:'video'}});
image.A.image='two.png'; ImageMode.applyState(image,{A:{kind:'pen'}});
assert.equal(loads.length,0);
ImageMode.applyState(image,{A:{kind:'image'}});
assert.equal(loads.length,1); assert.ok(loads[0].endsWith('/two.png'));

// 前に作った PEN は、初めて表示する時刻から再生する。まだ見えない間は元の時計・線に触れない。
Pen.P.count=12;
Pen.prepareStrokes({...Pen.P}); flush();
assert.equal(Pen.strokes.length,0); assert.equal(Pen._prepared.strokes.length,12);
const prepared=Pen._prepared.strokes[0], born=prepared.born;
Pen.clock=8; Pen.update(0);
assert.equal(Pen.strokes[0],prepared); assert.equal(prepared.born,born+8);

// Cut と通常の演出、連打で古い先読みが残らないこと。
const calls=[], warmed=[], fades=[];
GL.slots={A:{_tr:{on:true}},B:{}}; GL._presetTr={on:true};
GL.startPresetTrans=(...args)=>fades.push(args);
App.precompileState=(state,ahead)=>{if(ahead) warmed.push(state);};
App._applyState=(state,options)=>calls.push({state,options});
App._undoSchedule=()=>{}; UI.refreshAll=()=>{};
App.slotBoth=true;
vm.runInContext('toast=()=>{}; MIDI.armPickup=()=>{}',ctx);
ctx.I18n={t:t=>t};
App._presetLib=Array.from({length:3},(_,i)=>({name:'P'+i,thumb:'yes',state:{slots:{}}}));
App.presetApply(0); App.presetApply(1); flush();
assert.equal(calls.length,1); assert.ok(calls[0].options.instantPost);
assert.equal(calls[0].state,App._presetLib[1].state); assert.equal(warmed.length,1);
assert.equal(warmed[0],App._presetLib[2].state); assert.equal(fades.length,0);
assert.equal(GL.slots.A._tr.on,false); assert.equal(GL._presetTr.on,false);
Prefs.set('presetCut','0'); App.presetApply(2); flush();
assert.equal(fades.length,1); assert.equal(calls[1].options.instantPost,false);

// 未完了のリンクを待たず、準備が済んだ後に試し描きする。復帰先は作業前の GL 状態。
const binds=[], program={}, vao={};
let ready=false, warm=0;
GL._pre=new Map([['code',{prog:{},pp:{params:[]}}]]);
GL._parallelCompileExt={COMPLETION_STATUS_KHR:'ready'};
GL.gl={
  isContextLost:()=>false, LINK_STATUS:'linked', VIEWPORT:'viewport', CURRENT_PROGRAM:'program', VERTEX_ARRAY_BINDING:'vao',
  DRAW_FRAMEBUFFER_BINDING:'draw', READ_FRAMEBUFFER_BINDING:'read',DRAW_FRAMEBUFFER:'D',READ_FRAMEBUFFER:'R',
  getProgramParameter:(_,key)=>key==='ready'?ready:true,
  getParameter:key=>({viewport:[1,2,300,200],program,vao,draw:1,read:2})[key],
  bindFramebuffer:(...args)=>binds.push(args), viewport:(...args)=>binds.push(args), useProgram:p=>binds.push(p), bindVertexArray:v=>binds.push(v),
};
GL._mkFBO=()=>({fbo:3}); GL._slotProgramBindings=()=>({uniforms:{},customLocs:{}});
GL._warmSlotProgram=sl=>{ warm++; assert.equal(sl.fbos[0].fbo,3); };
GL._scheduleShaderWarm();
raf.shift()(); idle.shift()({timeRemaining:()=>20});
assert.equal(warm,0); ready=true; flush();
assert.equal(warm,1); assert.ok(GL._pre.get('code').bindings);
assert.deepEqual(binds,[['D',1],['R',2],[1,2,300,200],program,vao]);
console.log('PASS: differential restore, live edits, legacy defaults, hidden image, prepared PEN, Cut, next-preset warmup and GL state restoration');
