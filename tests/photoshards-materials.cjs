'use strict';
// Real engine render + shared UI/persistence/MIDI routes; WebGL compilation/pixels are a separate browser check.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {JSDOM} = require(process.env.JSDOM_PATH || 'jsdom');
const root = path.resolve(__dirname,'..');
const dom = new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'), {url:'http://localhost/',runScripts:'outside-only'});
const w=dom.window, doc=w.document, ctx=dom.getInternalVMContext(), run=s=>vm.runInContext(s,ctx);
w.requestAnimationFrame=w.setTimeout=w.setInterval=()=>1;
w.matchMedia=()=>({matches:false,addEventListener(){}}); w.HTMLElement.prototype.scrollIntoView=()=>{}; w.CSS={escape:s=>s};
const add=doc.addEventListener.bind(doc); doc.addEventListener=(t,...args)=>{if(t!=='DOMContentLoaded') add(t,...args);};
w.I18n={t:s=>s,bind:(el,s,key)=>{el[key || 'textContent']=s;return el;}}; w.VJIcon={set(){},scan(){}};
for(const f of ['material.js','mode/chrometype.js','mode/photoshards.js','mode/beatshift.js','app.js']) run(fs.readFileSync(path.join(root,f),'utf8'));
const {M,PS,CT,App,UI,GL,MIDI,BShift}=run('({M:Material,PS:PhotoShards,CT:ChromeType,App,UI,GL,MIDI,BShift})');
const plain=x=>JSON.parse(JSON.stringify(x)); run('toast=()=>{}');
App.uploadDefs=App._undoSchedule=()=>{}; UI.refreshAll=UI.dockText=()=>{};
GL.slots={A:{kind:'photoshards',params:[]},B:{kind:'none',params:[]}};
App.modeStateKinds=['photoshards','chrometype']; App.slotBoth=false; App.activeSlot='A'; App._capturePresetDefaults();
assert.equal(CT.MATS,M.LIB); assert.equal(CT.MATERIAL_DEFAULTS,M.DEFAULTS);
assert.equal(PS.P.mat,-1); assert.equal(PS.PDefaults.mat,-1);
assert.equal(PS.P.metal,.6); assert.equal(PS.P.gloss,.6);
const legacy={metal:.35,gloss:.8,photo:.75,crop:.4,count:71}; Object.assign(PS.P,legacy);
for(let i=0;i<21;i++){
  PS.setMat(i); assert.equal(PS.P.mat,i);
  for(const [k,v] of Object.entries(legacy)) assert.equal(PS.P[k],v,`material ${i} preserves ${k}`);
  assert.equal(PS.P.matMetal,M.LIB[i].metal); assert.equal(PS.P.matGloss,M.LIB[i].gloss);
  assert.notEqual(PS.P.tint,M.LIB[i].tint);
}
PS.setMat(-1); assert.equal(PS.P.mat,-1);
for(const opts of [{resetMissingDefaults:true},{}]){
  PS.setMat(20); App._presetDefaults.modes.photoshards=plain(PS.P);
  App._restoreModeStates({photoshards:legacy},opts);
  assert.equal(PS.P.mat,-1,'old preset/Undo stays Off even after a saved material');
  for(const [k,v] of Object.entries(legacy)) assert.equal(PS.P[k],v);
  for(const [k,v] of Object.entries(M.DEFAULTS)) assert.equal(PS.P[k],v);
}
PS.setMat(19); Object.assign(PS.P,{trans:63,ior:1.49,patScale:175,envRot:-45});
const state={photoshards:plain(App.paramValues('photoshards',PS.P))};
PS.setMat(-1); App._restoreModeStates(state,{resetMissingDefaults:true});
assert.deepEqual(plain(PS.P),state.photoshards);
PS.P.tint[0]=.77; assert.notEqual(state.photoshards.tint[0],.77,'no saved tint alias');
App.saveEngineDefault('photoshards'); PS.setMat(-1); App.applyEngineDefault('photoshards'); assert.equal(PS.P.mat,19);
w.localStorage.setItem('vj.def.photoshards',JSON.stringify(legacy));
App.applyEngineDefault('photoshards'); assert.equal(PS.P.mat,-1);
// Even when a whole engine is missing, resetMissingDefaults must not resurrect a saved material.
PS.setMat(20); App._restoreModeStates({}, {resetMissingDefaults:true}); assert.equal(PS.P.mat,-1);

PS.initialized=true; UI.refreshPhotoShardsParams();
const section=()=>doc.querySelector('.saveDefBtn[data-kind="block:photoshards:Material"]').closest('.section');
const row=k=>section().querySelector(`[data-pkey="${k}"]`), control=k=>row(k).querySelector('input,select');
const change=(k,v)=>{const el=control(k);el.value=String(v);el.dispatchEvent(new w.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));};
assert.equal(control('mat').options.length,22); assert.equal(control('mat').value,'-1');
const keys=M.keys(PS.MATERIAL);
for(const k of keys){ assert.ok(row(k),k); assert.ok(PS.PARAM_HELP[k],`${k} help`); }
assert.ok(row('rough').classList.contains('param-off'));
change('mat',10); assert.equal(PS.P.trans,100); assert.ok(!row('ior').classList.contains('param-off'));
change('trans',.05); assert.ok(row('ior').classList.contains('param-off'));
change('pattern',4); change('patAmt',80); change('matGloss',135);
assert.equal(PS.P.pattern,4); assert.equal(PS.P.matGloss,135); assert.equal(PS.P.gloss,.8);
UI._midiAutoTag(); MIDI.relative=false; MIDI._ccSeen={9:{mid:true}};
for(const k of ['matMetal','matGloss','trans','ior','pattern','patScale','patAmt','envRot']){
  const el=control(k); assert.ok(el.dataset.midiKey,k);
  const [slot,pname]=el.dataset.midiKey.split(':'); MIDI._applyMapping(slot,pname,'cc:9',127,false);
  assert.equal(PS.P[k],k==='pattern'?5:+el.max,`${k} MIDI input`);
}
const [slot,pname]=control('mat').dataset.midiKey.split(':');
MIDI._applyMapping(slot,pname,'cc:9',127,false); assert.equal(PS.P.mat,20); assert.equal(PS.P.trans,85);
change('mat',19); const random=w.Math.random; w.Math.random=()=>.5;
UI.randomizeSection(section(),'block:photoshards:Material'); w.Math.random=random;
assert.equal(PS.P.mat,19); assert.equal(PS.P.matMetal,50); assert.equal(PS.P.matGloss,150); assert.equal(PS.P.trans,50);
assert.equal(PS.P.metal,.35); assert.equal(PS.P.gloss,.8);
change('trans',65); change('pattern',4); change('patAmt',80);
const materialKeys=PS.PARAM_GROUPS.find(g=>g[0]==='Material')[1];
App.saveEngineBlockDefault('photoshards',materialKeys); PS.setMat(-1); PS.P.count=123;
App.resetEngineBlockDefault('photoshards',materialKeys,'Material');
assert.equal(PS.P.mat,19); assert.equal(PS.P.trans,65); assert.equal(PS.P.pattern,4); assert.equal(PS.P.count,123);
change('mat',-1); assert.equal(PS.P.metal,.35); assert.equal(PS.P.gloss,.8);
assert.equal(doc.querySelectorAll('.saveDefBtn[data-kind="block:photoshards:Material"]').length,1);
// Captured presets/startup state/Undo use the same flat material keys as all other engine parameters.
PS.setMat(10); const captured=App._capturePresetState();
assert.equal(captured.photoshards.mat,10); assert.equal(captured.photoshards.matMetal,0); assert.equal(captured.photoshards.metal,.35);
PS.setMat(-1); App._restoreModeStates(captured); assert.equal(PS.P.mat,10);

// Actual renderer: Off uses the old unit-scale uniforms; shared material uniforms have percent scale/dead zone.
const uniforms={}, textures=new Map(); let active, atDraw;
const gl=new Proxy({TEXTURE0:100,TEXTURE_2D:200,
  uniform1f:(k,v)=>{if(k!=null) uniforms[k]=v;}, uniform1i:(k,v)=>{if(k!=null) uniforms[k]=v;},
  uniform2f:(k,...v)=>{if(k!=null) uniforms[k]=v;},uniform3f:(k,...v)=>{if(k!=null) uniforms[k]=v;},
  activeTexture:u=>active=u,bindTexture:(_,t)=>textures.set(active,t),
  drawElementsInstanced:()=>{atDraw=new Map(textures);},
},{get:(o,k)=>k in o?o[k]:()=>{}});
PS.gl=gl; PS.ok=true; PS.nIdx=3; PS._syncPhotos=()=>{}; PS._ensureMSAA=()=>({fbo:{}});
PS.loc=Object.fromEntries(['uMaterial','uLegacyMetal','uLegacyGloss','uMetal','uGloss','uRough','uTrans','uIor','uPattern','uPatAmt','uPatScale','uHasUnder','uUnder','uRes','uTexN'].map(k=>[k,k]));
PS.texs=[{photo:0},{photo:1}]; PS.texAsp=[1,2];
const draw=under=>PS.render({fbo:{},w:640,h:360,clock:1,under});
PS.setMat(-1); draw(null);
assert.equal(uniforms.uMaterial,0); assert.equal(uniforms.uLegacyMetal,App.deadParam(.35)); assert.equal(uniforms.uLegacyGloss,App.deadParam(.8));
PS.setMat(10); const under={slotA:true}; draw(under);
assert.equal(uniforms.uMaterial,1); assert.equal(uniforms.uMetal,0); assert.equal(uniforms.uGloss,1); assert.equal(uniforms.uTrans,1); assert.equal(uniforms.uIor,1.5);
assert.equal(uniforms.uHasUnder,1); assert.equal(uniforms.uUnder,8); assert.deepEqual(uniforms.uRes,[640,360]);
assert.equal(atDraw.get(108),under); assert.equal(atDraw.get(100),PS.texs[0]); assert.equal(atDraw.get(101),PS.texs[1]);
assert.equal(textures.get(108),null,'under unbound after draw');
Object.assign(PS.P,{trans:.05,patAmt:.05,patScale:150}); draw(null);
assert.equal(uniforms.uTrans,0); assert.equal(uniforms.uPatAmt,0); assert.equal(uniforms.uPatScale,1.5); assert.equal(uniforms.uHasUnder,0);
for(const k of Object.keys(M.DEFAULTS)) delete PS.P[k]; delete PS.P.mat; draw(null);
assert.equal(uniforms.uMaterial,0); assert.equal(uniforms.uTrans,0); assert.equal(uniforms.uIor,1.5); assert.equal(uniforms.uPatScale,1);
PS.loc.uOpacity='uOpacity';
for(let i=0;i<21;i++){
  PS.setMat(i); draw(null); assert.equal(uniforms.uOpacity,1,`${i}: opaque surface`);
}
M.LIB[10].opacity=.37; PS.setMat(10); draw(null);
assert.equal(uniforms.uOpacity,.37,'preset opacity reaches the real renderer');
M.LIB[10].opacity=1; PS.setMat(-1); draw(null);
assert.equal(uniforms.uOpacity,1,'Off falls back to legacy opacity');
assert.match(PS.FS,/uMaterial == 1 \? uOpacity : 1\.0/,'Off alpha remains 1; raster coverage is left to MSAA');
// Slot B must receive the most recently completed A texture, not the current render target.
const appSource=fs.readFileSync(path.join(root,'app.js'),'utf8');
const branch=appSource.slice(appSource.indexOf("    if(slot.kind === 'svgvertex' || slot.kind === 'photoshards'"),appSource.indexOf("    if(slot.kind === 'tower4149')",appSource.indexOf("    if(slot.kind === 'svgvertex' || slot.kind === 'photoshards'")));
const route=new Function('slot','slotKey','engine','slotScaledBeat','slotClock',branch);
const a=[{tex:{A:0}},{tex:{A:1}}], b=[{fbo:{B:0},w:640,h:360},{fbo:{B:1},w:640,h:360}];
const host={gl,slots:{A:{fbos:a,fbIdx:1}},_matteOpaque:()=>true}; let rendered;
const engine={initialized:true,update(){},render:o=>rendered=o};
route.call(host,{kind:'photoshards',fbos:b,fbIdx:0},'B',engine,1,2); assert.equal(rendered.under,a[0].tex);
route.call(host,{kind:'photoshards',fbos:b,fbIdx:0},'A',engine,1,2); assert.equal(rendered.under,null);
assert.equal(BShift.bases.photoshards,PS);
if(process.env.MATERIAL_SHADER_DIR){
  const out=process.env.MATERIAL_SHADER_DIR;fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'photoshards.vert'),PS.VS);fs.writeFileSync(path.join(out,'photoshards.frag'),PS.FS);
  CT._link=(vs,frag)=>{fs.writeFileSync(path.join(out,'chrome.vert'),vs);fs.writeFileSync(path.join(out,'chrome.frag'),frag);return null;}; CT.init({});
}
dom.window.close();
console.log('PASS photoshards-materials: legacy Off, 21 materials, shared UI, MIDI, Random, Save/Reset, preset/default/Undo restore, uniform scale/dead zone, texture units, Slot A/B routing');
