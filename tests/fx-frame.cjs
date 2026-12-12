'use strict';
// Frame uses real state/default/staging routes; GPU allocation and drawing are recorded below.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), storage = new Map();
const ctx = vm.createContext({console, performance, Event, Node:class Node {}, navigator:{}, location:{hostname:'localhost'},
  window:{addEventListener(){}}, requestAnimationFrame(){}, setTimeout(){}, clearTimeout(){},
  document:{addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];},getElementById(){return null;}},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
  I18n:{t:s=>s}, PRESETS:[]});
for(const file of ['presetid.js','mode/texts.js','mode/glitchtype.js','mode/sym/symtype.js','mode/beatshift.js','app.js','crash-guard.js'])
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const run = s=>vm.runInContext(s,ctx), plain = x=>JSON.parse(JSON.stringify(x));
const {App,GL,UI,BShift,STK,MIDI} = run('({App,GL,UI,BShift,STK:SymTypeKinds,MIDI})');
run('toast=()=>{}; MIDI.armPickup=()=>{}; MIDI.syncLeds=()=>{};');
for(const key of ['refreshAll','refreshPost','refreshOverlay','refreshSlot','refreshBPM','refreshMix']) UI[key]=()=>{};
const precompileState=App.precompileState.bind(App);
GL.forceRenderOnce=()=>{}; App.precompileState=()=>{}; App.uploadDefs=()=>{};
GL.slots={A:{kind:'none',params:[]},B:{kind:'none',params:[]}};
App.slotBoth=true; App.paramFadeBeats=0; App._capturePresetDefaults();
assert.deepEqual(plain(App.POST_GROUPS.frame),['frame','frameAmount','frameBlend','frameInvert','frameParams']);
assert.equal(App.post.frame,''); assert.equal(App.postFactoryDefaults().frameAmount,1);
assert.equal(App.post.frameBlend,'mix'); assert.equal(App.postFactoryDefaults().frameBlend,'mix');
assert.equal(App.post.frameInvert,0); assert.equal(App.postFactoryDefaults().frameInvert,0);
assert.deepEqual(plain(App.frameGroups().map(g=>g.label)),['SYM TYPE','JED TYPE','CY','ARAB']);
assert.equal(STK.symarab.FRAMES.length,24,'ARAB has child frames, not a standalone drawing');
assert.deepEqual(plain(App.frameGroups().at(-1).frames),plain(STK.symarab.FRAMES));
assert.ok(App.hideFrameCode('symarab'));
for(const g of App.frameGroups()) for(const [kind,label] of g.frames) assert.equal(STK[kind].label,label);

// Section defaults, saved preset, vj.state, Undo all use existing common storage.
App.post.frame='symseal'; App.post.frameAmount=.65; App.post.frameBlend='multiply';
App.post.frameInvert=1;
App.savePostGroupDefault('frame');
assert.deepEqual(JSON.parse(storage.get('vj.def.post.frame')),{frame:'symseal',frameAmount:.65,frameBlend:'multiply',frameInvert:1,frameParams:{}});
App.post.frameInvert=0;
App.post.frame=''; App.post.frameAmount=1; App.post.frameBlend='screen'; App.resetPostGroupDefault('frame');
assert.equal(App.post.frameInvert,1);
assert.equal(App.post.frameBlend,'multiply');
assert.equal(App.post.frame,'symseal'); assert.equal(App.post.frameAmount,.65);
const preset=App._capturePresetState(); assert.equal(preset.post.frameBlend,'multiply');
assert.equal(preset.post.frameInvert,1); App.post.frameInvert=0;
App.post.frameBlend='difference';
App.post.frame='symxpcb'; App._applyState(preset,{instantPost:true,resetMissingDefaults:true});
assert.equal(App.post.frame,'symseal'); assert.equal(App.post.frameAmount,.65);
assert.equal(App.post.frameBlend,'multiply');
assert.equal(App.post.frameInvert,1);
App.saveLocal(); assert.equal(JSON.parse(storage.get('vj.state')).post.frameBlend,'multiply'); App.post.frameBlend='overlay'; assert.equal(JSON.parse(storage.get('vj.state')).post.frame,'symseal');
assert.equal(JSON.parse(storage.get('vj.state')).post.frameInvert,1); App.post.frameInvert=0;
App.post.frame=''; App.loadLocal(); assert.equal(App.post.frame,'symseal');
assert.equal(App.post.frameInvert,1);
const savedState=storage.get('vj.state');
for(const state of [{post:{frame:'symseal'}},{}]){
  App.post.frameInvert=1; storage.set('vj.state',JSON.stringify(state)); App.loadLocal();
  assert.equal(App.post.frameInvert,0,'old startup state is Off, even with no post object');
}
storage.set('vj.state',savedState); App.loadLocal();
assert.equal(App.post.frameBlend,'multiply');
const undo=App._undoSnap(); App.post.frame='symxpcb'; App.post.frameBlend='vividlight';
App.post.frameInvert=0;
App._applyState(JSON.parse(undo),{instantPost:true}); assert.equal(App.post.frame,'symseal'); assert.equal(App.post.frameBlend,'multiply');
assert.equal(App.post.frameInvert,1);
App.paramFadeBeats=4; App.applyPostFaded({frameInvert:0});
assert.equal(App.post.frameInvert,0); assert.ok(!App._paramFades.some(f=>f.key==='frameInvert'),'switch never interpolates');
App.paramFadeBeats=0;
for(const value of [undefined,null,'unknown',7]){
  App._applyState({post:{frame:'symseal',frameAmount:1,frameBlend:value}},{instantPost:true,resetMissingDefaults:true});
  assert.equal(App.post.frameBlend,'mix','old or invalid keys use Norm, regardless of saved section defaults');
  assert.equal(App.post.frameInvert,0,'missing Invert is Off despite saved section default');
}
App._applyState({post:{}},{instantPost:true,resetMissingDefaults:true}); assert.equal(App.post.frame,'','missing key is None despite saved section default');
App.post.frame='symseal'; App._applyState({}, {instantPost:true,resetMissingDefaults:true}); assert.equal(App.post.frame,'','missing post is None');
assert.equal(App.post.frameBlend,'mix','missing post also uses Norm');
assert.equal(App.post.frameInvert,0,'missing post also uses Invert Off');
App.post.frame='symseal'; App._resetParamsCore(); assert.equal(App.post.frame,'','R / Esc neutralize selection');
assert.equal(App.post.frameAmount,0,'R / Esc turn the amount off through POST_AMOUNT_KEYS');
assert.equal(App.post.frameInvert,1,'R / Esc restore saved switch');
App.stageCall(()=>{App.post.frame='symxpcb';App.post.frameAmount=.4;App.post.frameBlend='screen';});
assert.equal(App.post.frameBlend,'multiply'); assert.equal(App.postStage.frameBlend,'screen');
assert.equal(App.post.frame,''); assert.equal(App.postStage.frame,'symxpcb');
App.stageApply(); assert.equal(App.post.frameBlend,'screen'); assert.equal(App.post.frame,'symxpcb'); assert.equal(App.post.frameAmount,.4);
assert.equal(App.effectivePost({frame:'symseal',frameAmount:.05}).frameAmount,0);
assert.equal(MIDI.postRange.frameAmount[1],1);

// Per-kind saved defaults + shared root defaults, never live Slot parameters.
storage.set('vj.def.symtype',JSON.stringify({heroText:'SAVED HERO',wordSet:'land',ink:[.1,.2,.3]}));
storage.set('vj.def.symseal',JSON.stringify({selBand:.8,heroText:'STALE VARIANT'}));
STK.symtype.P.heroText='LIVE SLOT';
const params=App.frameParams('symseal');
assert.equal(params.heroText,'SAVED HERO'); assert.equal(params.wordSet,'land');
assert.equal(params.selBand,.8); params.ink[0]=.9; assert.notEqual(STK.symtype.P.ink[0],.9);
assert.equal(App.frameParams('invalid'),null);
let made=0, drawn=0, released=0, targets=0, overlays=[];
const make=BShift._make.bind(BShift);
BShift._make=kind=>{made++; const e=make(kind);
  e.init=function(){this.initialized=true;this.ok=true;};
  e.render=function(opts){drawn++;this.lastOpts=opts;};
  e.dispose=function(){released++;}; return e;};
GL._boot=()=>{}; App._preloadShow=()=>{};
GL._parallelCompileExt={COMPLETION_STATUS_KHR:'complete'};
GL.gl={LINK_STATUS:'link',createShader:()=>({}),shaderSource(){},compileShader(){},
  createProgram:()=>({ready:false}),attachShader(){},linkProgram(){},deleteShader(){},
  deleteTexture(){},deleteFramebuffer(){},getProgramParameter(p,key){
    if(key==='complete') return p.ready;
    assert.equal(key,'link'); assert.equal(p.ready,true,'never wait synchronously on LINK_STATUS'); return true;
  }};
const finishLinks=()=>{for(const p of GL._initProgPending) p.prog.ready=true; GL._pollInitProgs();};
GL._mkRGBA8FBO=(w,h)=>(targets++,{w,h,fbo:{},tex:{}});
GL._resizeFBO=(f,w,h)=>Object.assign(f,{w,h});
GL._finalFBO={w:640,h:360};
const drawFrameOverlay=GL._drawFrameOverlay.bind(GL);
GL._drawFrameOverlay=(...args)=>overlays.push(args);
App.blendMode='screen'; // A/B Blend never chooses the FX Frame program.
GL._applyFramePost({frame:'',frameAmount:1}); assert.equal(made,0); assert.equal(targets,0);
assert.equal(GL._initProgPending.length,0,'None queues no engine program');
GL._applyFramePost({frame:'symseal',frameAmount:1});
assert.equal(made,0,'pending compilation creates no clone or Canvas'); assert.equal(targets,0); assert.equal(drawn,0);
assert.deepEqual(plain(GL._initProgPending.map(p=>p.name)),['symProgram_symseal','frameOverlayProg']);
drawFrameOverlay({tex:{}},1,0,0); // B uses the same pending path: no GL drawing or synchronous status check.
GL._pollInitProgs(); // completion is false: no LINK_STATUS query
GL._initProgPending.find(p=>p.name==='symProgram_symseal').prog.ready=true;
GL._pollInitProgs(); GL._applyFramePost({frame:'symseal',frameAmount:1});
assert.equal(made,0,'engine ready alone does not allocate: the overlay must also be ready');
finishLinks(); GL._applyFramePost({frame:'symseal',frameAmount:1});
assert.equal(made,1); assert.equal(drawn,1); const live=GL._fxFrame.engine;
assert.notEqual(live.P,STK.symseal.P); assert.equal(live.P.heroText,'SAVED HERO');
live.P.heroText='PRIVATE'; assert.equal(STK.symtype.P.heroText,'LIVE SLOT');
assert.equal(live.lastOpts.opaque,false); assert.equal(overlays[0][1],1); assert.equal(overlays[0][2],0); assert.equal(overlays[0][3],0,'missing Frame Blend takes the unchanged Norm route');
assert.equal(overlays[0][4],0,'missing Invert stays Off');
App.crossfade=0; App.slotVisible.B=false;
GL._applyFramePost({frame:'symseal',frameAmount:.5}); assert.equal(overlays.at(-1)[1],.5,'independent of B visibility/crossfade');
GL._applyFramePost({frame:'symseal',frameAmount:1,frameParams:{symseal:{selBand:.42,heroText:'FX ONLY'}}});
assert.equal(GL._fxFrame.engine,live,'parameter edits reuse the FX instance');
assert.equal(live.P.selBand,.42); assert.equal(live.P.heroText,'FX ONLY');
assert.equal(STK.symtype.P.heroText,'LIVE SLOT','FX edits never write shared Code values');
GL._applyFramePost({frame:'symseal',frameAmount:1});
assert.equal(live.P.selBand,.8,'removing override restores Code saved default');
assert.equal(live.P.heroText,'SAVED HERO');
App.blendMode='add';
assert.equal(GL.prepareFramePost({frame:'symseal',frameAmount:1}),true,'FX Norm ignores non-Mix A/B');
App.blendMode='mix';
assert.equal(GL.prepareFramePost({frame:'symseal',frameAmount:1,frameBlend:'screen'}),false,'FX non-Mix waits for its own shader');
App.postStage={frame:'symxpcb',frameBlend:'difference'}; GL._stagePass=true;
GL._applyFramePost({frame:'symxpcb',frameAmount:1,frameBlend:'difference'}); finishLinks();
GL._applyFramePost({frame:'symxpcb',frameAmount:.6,frameBlend:'difference',frameInvert:1});
assert.equal(overlays.at(-1)[1],.6); assert.equal(overlays.at(-1)[3],6,'staged Frame uses its own blend');
assert.equal(overlays.at(-1)[4],1,'staged Frame uses its own Invert');
assert.notEqual(GL._stageFxFrame.engine,live); assert.equal(GL._fxFrame.engine,live);
GL._stagePass=false; App.postStage={}; GL._applyFramePost({frame:'',frameAmount:1});
assert.equal(released,2); assert.equal(GL._fxFrame,null); assert.equal(GL._stageFxFrame,null);
GL._applyFramePost({frame:'symseal',frameAmount:0}); assert.equal(made,2,'zero amount does not allocate');
GL._applyFramePost({frame:'symtype',frameAmount:1}); finishLinks();
GL._applyFramePost({frame:'symtype',frameAmount:1}); assert.equal(GL._fxFrame.engine.isRoot,false,'Mandala never delegates into shared root');
GL._applyFramePost({frame:'symxpcb',frameAmount:1}); assert.equal(released,3,'switch releases previous instance');
for(const [index,mode] of GL.BLEND_MODES.entries()) for(const invert of [0,1]){
  App.blendMode=mode.key === 'mix' ? 'screen' : 'mix';
  GL._applyFramePost({frame:'symseal',frameAmount:.4,frameBlend:mode.key,frameInvert:invert});
  assert.equal(overlays.at(-1)[1],.4); assert.equal(overlays.at(-1)[2],0); assert.equal(overlays.at(-1)[3],index);
  assert.equal(overlays.at(-1)[4],invert);
}
App.blendMode='mix';
precompileState({post:{frame:'symposter',frameAmount:1}});
assert.ok(GL._initProgPending.some(p=>p.name==='symProgram_symposter'),'saved preset precompiles FX Frame with no Slot');
ctx.window.requestIdleCallback=()=>{};
App._presetPreloadOrder=()=>[{state:{post:{frame:'symseal',frameAmount:1}}}];
App._queueCodePreinit(); assert.ok(App._codePreinitQueue.has('symseal'),'Code preloading includes saved FX Frames');

// ARAB uses its existing root defaults and isolated FX clone; the live Slot root is untouched.
const arabSlot=JSON.stringify(STK.symarab.P), arabFrame=JSON.stringify(STK.symjzell.P);
storage.set('vj.def.symarab',JSON.stringify({heroText:'SAVED ARAB'}));
assert.equal(App.frameParams('symjzell').heroText,'SAVED ARAB');
assert.equal(App.frameParams('symjzell').style,'symjzell');
assert.equal(App.frameParams('symjzell').styleAuto,0);
App.post.frame='symjzell'; App.post.frameAmount=1;
const arabPreset=App._capturePresetState(); App.post.frame='symseal';
App._applyState({post:arabPreset.post},{instantPost:true}); assert.equal(App.post.frame,'symjzell');
GL._applyFramePost(App.post); finishLinks(); GL._applyFramePost(App.post);
assert.equal(GL._fxFrame.kind,'symjzell'); assert.equal(GL._fxFrame.engine.isRoot,false);
assert.equal(GL._fxFrame.engine.P.heroText,'SAVED ARAB');
GL._applyFramePost({...App.post,frameParams:{symjzell:{heroText:'FX ARAB'}}});
assert.equal(GL._fxFrame.engine.P.heroText,'FX ARAB');
assert.equal(JSON.stringify(STK.symarab.P),arabSlot); assert.equal(JSON.stringify(STK.symjzell.P),arabFrame);
const arabClone=make('symarab'); assert.ok(arabClone.isRoot,'Slot ARAB remains a root');
assert.deepEqual(plain(arabClone.FRAMES),plain(STK.symarab.FRAMES));

// Exercise the real CrashGuard recovery, including its post / UI / runtime agreement.
const guard=run('CrashGuard');
GL._clearPresetSlot=()=>{};
let displayed;
UI.refreshAll=()=>{displayed=App.post.frame;};
App.post.frame=''; App.post.frameAmount=1; guard._good=App._undoSnap();
App.post.frame='symxpcb';
guard.recover('stall');
assert.equal(App.post.frame,''); assert.equal(displayed,'');
assert.equal(GL._fxFrame,null,'recovery releases the old clone without waiting for another render');
guard._busy=false; storage.delete(guard.LOG);
App.post.frame='symseal'; guard._good=App._undoSnap(); App.post.frame='';
assert.ok(guard._good);
guard.recover('stall');
assert.equal(App.post.frame,'symseal'); assert.equal(displayed,'symseal');
GL._applyFramePost(App.post); assert.equal(GL._fxFrame.kind,'symseal','restored active Frame resumes on the next draw');
App._resetParamsCore(); assert.equal(App.post.frame,''); assert.equal(GL._fxFrame,null,'Esc reset releases immediately');
// Disposal frees only instance assets; shared deferred programs remain usable by Slot B.
const freed=[];
for(const owns of [false,true]){
  const e=make('symseal'); e.gl={deleteTexture:x=>freed.push(['texture',x]),deleteVertexArray:x=>freed.push(['vao',x]),deleteProgram:x=>freed.push(['program',x])};
  e.tex='text'; e.vao='quad'; e.prog='shared'; e._ownsProgram=owns; e.cv={width:640,height:360};
  e.dispose(); assert.equal(e.initialized,false); assert.equal(e.tex,null); assert.equal(e.cv,null);
}
assert.equal(freed.filter(x=>x[0]==='program').length,1,'shared shader is retained');

// Drive the real GL dispatch. Norm retains the existing premultiplied alpha pipeline;
// non-Norm copies the output and sends the requested mode/Amount to the shared blend shader.
const calls=[], uniforms={}; let blendTargets=0;
Object.assign(GL.gl,{ONE:'ONE',ONE_MINUS_SRC_ALPHA:'ONE_MINUS_SRC_ALPHA',BLEND:'BLEND',
  FRAMEBUFFER:'FRAMEBUFFER',READ_FRAMEBUFFER:'READ',DRAW_FRAMEBUFFER:'DRAW',TEXTURE0:0,TEXTURE1:1,
  bindFramebuffer(...a){calls.push(['fbo',...a]);}, viewport(){}, disable(){}, enable(x){calls.push(['enable',x]);},
  blendFunc(...a){calls.push(['blendFunc',...a]);}, useProgram(p){calls.push(['program',p]);},
  activeTexture(){}, bindTexture(){}, uniform1i(n,v){uniforms[n]=v;}, uniform1f(n,v){uniforms[n]=v;}, uniform2f(){},
  bindVertexArray(){}, drawArrays(){calls.push(['draw']);}, blitFramebuffer(){calls.push(['copy']);}});
GL._uLoc=(p,n)=>n; GL.slotOs=()=>[0,0]; GL._touch=()=>{};
GL._mkFBO=(w,h)=>(blendTargets++,{w,h,fbo:'copy',tex:'copyTex'});
GL._finalFBO={w:640,h:360,fbo:'final',tex:'finalTex'};
const frame={tex:'frameTex'};
App.blendMode='screen'; drawFrameOverlay(frame,.65,0,0);
assert.ok(calls.some(c=>c[0]==='program'&&c[1]===GL.frameOverlayProg));
assert.ok(calls.some(c=>c[0]==='blendFunc'&&c[1]==='ONE'&&c[2]==='ONE_MINUS_SRC_ALPHA'));
assert.equal(uniforms.uK,.65); assert.equal(uniforms.uPremul,0); assert.equal(blendTargets,0);
assert.equal(uniforms.uInvert,0);
for(let mode=0;mode<GL.BLEND_MODES.length;mode++) for(const invert of [1,0]){
  calls.length=0; App.blendMode='mix'; drawFrameOverlay(frame,.35,0,mode,invert);
  assert.ok(calls.some(c=>c[0]==='program'&&c[1]===(mode ? GL.frameOverlayBlendProg : GL.frameOverlayProg)));
  assert.equal(calls.filter(c=>c[0]==='copy').length,mode ? 1 : 0,'Invert adds no copy pass');
  assert.equal(calls.filter(c=>c[0]==='draw').length,1,'Invert uses the existing draw');
  if(mode) assert.equal(uniforms.uMode,mode);
  assert.equal(uniforms.uK,.35); assert.equal(uniforms.uPremul,0);
  assert.equal(uniforms.uInvert,invert);
}
assert.equal(blendTargets,1,'destination copy reused across all blend modes');
calls.length=0; drawFrameOverlay(frame,0,0,2); assert.equal(calls.length,0,'zero Amount does not draw');
App.blendMode='difference'; drawFrameOverlay(frame,.7,1);
assert.equal(uniforms.uMode,6,'Slot B default still follows A/B Blend'); assert.equal(uniforms.uPremul,1);
assert.equal(uniforms.uInvert,0,'Slot B never inherits FX Frame Invert');

const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const render=app.slice(app.indexOf('    this._apply2dUnit(\'audio\', p, _safe);'));
assert.ok(render.indexOf('this._drawFrameOverlay();')<render.indexOf('this._applyFramePost(p)'));
assert.ok(render.indexOf('this._applyFramePost(p)')<render.indexOf('this._applyFinalColorGrade();'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.match(html,/id="pxFrameAmount" data-sub-of="pxFrame"/);
for(const cls of ['saveDefBtn','resetDefBtn','randDefBtn']) assert.ok(html.includes('class="'+cls+'" data-kind="post:frame"'));
console.log('PASS: FX Frame Blend + Invert state / all 9 render routes / no extra passes / staging / independent instances / deferred programs / preloading / CrashGuard recovery / zero allocation / overlay order');
