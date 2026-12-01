'use strict';
// No browser/GPU: exercise the real Post state, MIDI and GL-call paths.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const storage = new Map();
const ctx = vm.createContext({
  console, Event, performance:{now:()=>1000}, navigator:{},
  matchMedia:()=>({matches:false}), window:{addEventListener(){}},
  document:{documentElement:{},dispatchEvent(){},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];},getElementById(){return null;}},
  CustomEvent:class {constructor(type){this.type=type;}},
  localStorage:{getItem:k=>storage.get(k) ?? null,setItem:(k,v)=>storage.set(k,v)},
  setTimeout(){},clearTimeout(){},requestAnimationFrame(){}, I18n:{t:s=>s},
});
vm.runInContext(source, ctx, {filename:'app.js'});
const {App,GL,MIDI,UI,TonePatterns,ParamValues} = vm.runInContext('({App,GL,MIDI,UI,TonePatterns,ParamValues})', ctx);
const factory = App.postFactoryDefaults();
App._presetDefaults = {post:{...factory}};
App.uploadDefs = ()=>{}; UI.refreshPost = ()=>UI._syncSubRows(); UI.refreshAll = ()=>{};
App.resetUserPanZoom = ()=>{}; MIDI.armPickup = ()=>{}; MIDI.syncLeds = ()=>{};

// Factory/UI/range contracts, including type/level integer values before UI binding.
assert.equal(factory.tone, 0);
assert.ok(App.POST_AMOUNT_KEYS.has('tone'));
const TONE_KEYS = App.POST_GROUPS.tone.filter(k=>!k.startsWith('novel'));   // Tone 欄には Novel の行もある (2026-11-29〜)
for(const key of TONE_KEYS){
  assert.equal(App.post[key], factory[key], key);
  const id = 'px' + key[0].toUpperCase() + key.slice(1);
  const tag = html.match(new RegExp('<(?:input|select)\\b[^>]*id="'+id+'"[^>]*>'))?.[0];
  assert.ok(tag, id);
  if(typeof factory[key] === 'number'){
    assert.ok(MIDI.postRange[key], key);
    if(key !== 'toneType'){
      assert.equal(+tag.match(/min="([^"]+)"/)[1], MIDI.postRange[key][0], key);
      assert.equal(+tag.match(/max="([^"]+)"/)[1], MIDI.postRange[key][1], key);
      assert.equal(+tag.match(/value="([^"]+)"/)[1], factory[key], key);
    }
  }
}
assert.equal(App.snapPost('toneType', 3.7), 4);
assert.equal(App.snapPost('toneLevels', 5.6), 6);

// Execute the production slider/type bindings against lightweight DOM controls (no browser).
const elements = new Map(), controls = [], rows = new Map();
const toneSection = html.slice(html.indexOf('<h4 class="sub-label" style="margin:10px 0 4px">Tone</h4>'), html.indexOf('<h3>Audio <span'));
const optionTags = [...toneSection.matchAll(/<option value="(\d+)">([^<]+)<\/option>/g)];
assert.equal(optionTags.length, 19);
assert.deepEqual(optionTags.map(m=>m[2]), Array.from(TonePatterns.types,t=>t.name));
assert.deepEqual(optionTags.map(m=>+m[1]), Array.from({length:19},(_,i)=>i));
for(const key of TONE_KEYS){
  const id = TonePatterns.id(key), tag = html.match(new RegExp('<(?:input|select)\\b[^>]*id="'+id+'"[^>]*>'))[0];
  const attr = name=>tag.match(new RegExp(name+'="([^"\\n]+)"'))?.[1];
  const select = key === 'toneType', numeric = typeof factory[key] === 'number';
  const row = {style:{},querySelector:selector=>selector==='label.sub-label' && key==='tone' ? null : {textContent:key}}; rows.set(key,row);
  const handlers = {};
  const el = {
    id,tagName:select?'SELECT':'INPUT',type:select?'select-one':numeric?'range':'color',
    min:attr('min'),max:attr('max'),step:attr('step'),
    value:String(factory[key]),dataset:key==='tone'?{}:{subOf:'pxTone'},
    options:select?optionTags.map(m=>({value:m[1]})):[],
    get selectedIndex(){ return +this.value; },set selectedIndex(v){ this.value=String(v); },
    closest(){return row;},getAttribute:name=>attr(name),
    addEventListener(type,fn){ (handlers[type] ||= []).push(fn); },
    dispatchEvent(event){ for(const fn of handlers[event.type] || []) fn(event); },
  };
  if(attr('data-tone-type') != null) el.dataset.toneType = attr('data-tone-type');
  elements.set('#'+id,el); elements.set('#'+id+'Val',{}); controls.push(el);
}
const section = {
  querySelector:selector=>elements.get(selector) || null,
  querySelectorAll:selector=>{
    if(selector === '[data-sub-of]') return controls.filter(el=>el.dataset.subOf);
    const numeric = controls.filter(el=>el.type === 'range' || el.tagName === 'SELECT');
    return selector.includes('[data-sub-of]') ? numeric.filter(el=>el.dataset.subOf) : numeric;
  },
};
ctx.document.querySelector = selector=>selector === '.pane[data-pane="post"]' ? section : elements.get(selector) || null;
ctx.document.getElementById = id=>elements.get('#'+id) || null;
UI._postSlid = [];
const bindBegin = source.indexOf('    const slid = (id, key, format)=>{',source.indexOf('UI._postSlid = UI._postSlid || [];'));
const bindEnd = source.indexOf("    slid('pxGamma'",bindBegin);
const toneBegin = source.indexOf("    slid('pxTone','tone'");
const toneEnd = source.indexOf("    slid('pxDither'",toneBegin);
vm.runInContext('(function(){'+source.slice(bindBegin,bindEnd)+source.slice(toneBegin,toneEnd)+'})()',ctx);
for(const el of controls.filter(el=>el.type === 'range' || el.tagName === 'SELECT')) assert.ok(el.dataset.midiKey,el.id);
for(const type of [0,18,7,9,13,1,14,2,10,3,11,4,12,5,15,6,16,8,17]){
  elements.get('#pxToneType').value=String(type);
  elements.get('#pxToneType').dispatchEvent(new Event('change'));
  assert.equal(App.post.toneType,type);
  for(let i=0;i<19;i++){
    assert.ok(TonePatterns.types[i].params.length>=2 && TonePatterns.types[i].params.length<=4);
    for(const [key] of TonePatterns.types[i].params) assert.equal(rows.get(key).style.display,i===type?'':'none',key);
  }
  App.post.tone=1; UI._syncSubRows();
  assert.equal(rows.get('toneAngle').style.opacity,type===7?'0.42':'');
  App.post.tone=0; UI._syncSubRows();
  for(const key of TONE_KEYS.filter(k=>k!=='tone')) assert.equal(rows.get(key).style.opacity,'0.42',key);
}
// Force each random type once, then use ordinary random draws. Only that type's details change.
for(let type=0;type<19;type++){
  Object.assign(App.post,factory);
  for(const key of TONE_KEYS) elements.get('#'+TonePatterns.id(key)).value=String(factory[key]);
  for(const [key,,def,lo,hi,step] of TonePatterns.params){
    App.post[key] = ParamValues.number(lo+(hi-lo)*0.72,{step,min:lo});
    elements.get('#'+TonePatterns.id(key)).value=String(App.post[key]);
  }
  const before={...App.post};
  ctx.randomType=type;
  vm.runInContext('Math.random = (()=>{ let n=0; return ()=> ++n===3 ? (randomType+0.1)/19 : 0.37; })()',ctx);
  assert.equal(UI._randomizePostSection(section),8+TonePatterns.types[type].params.length);
  assert.equal(App.post.toneType,type);
  assert.ok(App.post.tone>=0.25 && App.post.tone<=0.8);
  for(const [key,,,,,step] of TonePatterns.params){
    const active=TonePatterns.types[type].params.some(p=>p[0]===key);
    if(!active) assert.equal(App.post[key],before[key],key+' inactive Random preserved');
    else assert.notEqual(App.post[key],before[key],key+' active Random changed');
    if(step>=1) assert.equal(App.post[key],Math.round(App.post[key]),key);
  }
  assert.equal(App.post.toneInk,factory.toneInk); assert.equal(App.post.tonePaper,factory.tonePaper);
}
vm.runInContext('Math.random = globalThis.normalRandom',Object.assign(ctx,{normalRandom:Math.random}));

// Every new tooltip/help has English text; labels and option values stay independent.
vm.runInContext(fs.readFileSync(path.join(root,'i18n.js'),'utf8'),ctx);
const i18n = ctx.window.I18n; i18n.setLanguage('en');
for(const [,title] of toneSection.matchAll(/title="([^"]+)"/g)) assert.notEqual(i18n.t(title),title,title);
assert.match(i18n.t('tone.help'),/^Tone follows Audio/);

// Save includes amount; section Reset restores it, while R/Esc resets only amount to off.
Object.assign(App.post, {tone:0.8,toneType:7,toneCell:12,toneLevels:5,toneInk:'#123456',tonePaper:'#abcdee',toneMix:0.4});
App.savePostGroupDefault('tone');
const saved = JSON.parse(storage.get('vj.def.post.tone'));
for(const key of TONE_KEYS) assert.deepEqual(saved[key], App.post[key], key);
Object.assign(App.post, factory); App.resetPostGroupDefault('tone');
for(const key of TONE_KEYS) assert.equal(App.post[key], saved[key], key);
for(const faded of [false,true]){
  Object.assign(App.post, saved); App._fadeBeats = ()=>0;
  App._resetParamsCore({faded});
  assert.equal(App.post.tone, 0);
  assert.equal(App.post.toneInk, '#123456');
  assert.equal(App.post.toneLevels, 5);
  for(const [key] of TonePatterns.params) assert.equal(App.post[key],saved[key],key);
}
// R also reaches OFF with a real fade; all details return to saved values. Esc is immediate.
App._fadeBeats = ()=>2; Object.assign(App.post,factory,{tone:1});
App._resetParamsCore({faded:true});
assert.ok(App._paramFades.some(f=>f.key==='tone' && f.to===0));
for(const f of App._paramFades) f.t0=-100;
App._tickParamFades();
assert.equal(App.post.tone,0);
for(const [key] of TonePatterns.params) assert.equal(App.post[key],saved[key],key);
Object.assign(App.post,factory,{tone:1}); App._resetParamsCore({faded:false});
assert.equal(App.post.tone,0); assert.equal(App._paramFades.length,0);
App._fadeBeats=()=>0;

// The production preset restore block: old presets with or without post, and new presets.
// Isolate Post from unrelated media/engine restoration; execute the source block unchanged.
const stateFn = App._applyState.toString();
const begin = stateFn.indexOf("      if(s.post && typeof s.post === 'object')");
const end = stateFn.indexOf('      // gradMix', begin);
assert.ok(begin >= 0 && end > begin);
ctx.s = {}; ctx.presetDefaults = App._presetDefaults; ctx._fadeB = 0;
for(const post of [undefined, {bri:0.2}, {tone:0.7,toneType:4,toneLevels:8}]){
  Object.assign(App.post, saved); ctx.s = post ? {post} : {};
  vm.runInContext('(function(){'+stateFn.slice(begin,end)+'}).call(App)', ctx);
  assert.equal(App.post.tone, post?.tone ?? 0);
  assert.equal(App.post.toneType, post?.toneType ?? saved.toneType);
}

// Old 0..8 presets must ignore non-neutral saved detail defaults, even during a fade.
for(let type=0;type<9;type++) for(const faded of [false,true]){
  for(const [key] of TonePatterns.types[type].params) App._presetDefaults.post[key]=0.8;
  ctx.s={post:{tone:0.7,toneType:type}}; ctx._fadeB=faded?2:0;
  Object.assign(App.post,App._presetDefaults.post);
  vm.runInContext('(function(){'+stateFn.slice(begin,end)+'}).call(App)',ctx);
  for(const [key] of TonePatterns.types[type].params) assert.equal(App.post[key],0,key+' legacy missing');
  const [key]=TonePatterns.types[type].params[0];
  ctx.s.post[key]=0.7;
  vm.runInContext('(function(){'+stateFn.slice(begin,end)+'}).call(App)',ctx);
  assert.equal(App.post[key],0.7,key+' new preset retained');
  assert.equal(App.sanitizePost({toneType:type})[key],0,key+' startup restore neutral');
}
App._paramFades.length=0;
Object.assign(App._presetDefaults.post,saved);
ctx._fadeB=0;
// Continuous details use exactly the same dead zone as Tone. Discrete details round before UI init too.
for(const [key,,def,lo,hi,step] of TonePatterns.params){
  if(step>=1){ assert.equal(App.snapPost(key,lo+0.7),lo+1,key); continue; }
  for(const value of [0,0.09,0.1,0.5,1]){
    const on=App.effectivePost({...factory,[key]:value,audioFx:1});
    assert.equal(on[key],App.deadParam(value),key+' detail dead zone');
  }
}

// Drive never activates a disabled Tone and never changes its pattern parameters.
App._audioEnv = ()=>1;
for(const tone of [0,0.09,0.1,0.5,1]){
  const p = {...saved,tone,audioFx:1};
  const off = App.effectivePost({...p,audioFx:0}), on = App.effectivePost(p);
  if(tone < 0.1) assert.equal(on.tone, 0);
  else assert.ok(on.tone >= off.tone);
  for(const key of TONE_KEYS.filter(k=>k!=='tone')) assert.equal(on[key],off[key],key);
}

// MIDI follows the new ranges and snaps categorical values; colors remain state strings.
MIDI._continuousValue = (_,v)=>v; App._fadeBeatsLive = ()=>0;
for(const [key,cc,expected] of [['tone',127,1],['toneType',64,9],['toneLevels',0,2],['toneLevels',127,16],['toneCell',127,64],['toneAngle',0,-180]]){
  MIDI._applyMapping('*','__post__'+key,'cc:1',cc,true);
  assert.equal(App.post[key], expected, key);
}
App._fadeBeatsLive = ()=>4;
App._paramFades.length = 0;
for(const [key,expected] of [['toneType',18],['toneLevels',16]]){
  App.post[key] = 2;
  MIDI._applyMapping('*','__post__'+key,'cc:1',127,true);
  assert.equal(App.post[key],expected);
}
assert.equal(App._paramFades.length,0,'MIDI type/levels do not pass through intermediate values');
// Dedicated controls are all learnable, bounded, and discrete ones bypass MIDI fades.
for(const [key,,,lo,hi,step] of TonePatterns.params){
  App._fadeBeatsLive=()=>0;
  MIDI._applyMapping('*','__post__'+key,'cc:1',0,true); assert.equal(App.post[key],lo,key+' MIDI min');
  MIDI._applyMapping('*','__post__'+key,'cc:1',127,true); assert.equal(App.post[key],hi,key+' MIDI max');
  if(step>=1){
    App._fadeBeatsLive=()=>4; App._paramFades.length=0; App.post[key]=lo;
    MIDI._applyMapping('*','__post__'+key,'cc:1',127,true);
    assert.equal(App.post[key],hi,key+' MIDI immediate'); assert.equal(App._paramFades.length,0,key);
  }
}
App._fadeBeatsLive=()=>0;


// OFF means no shader queue, GL operation or temporary FBO, including the dead-zone edge.
GL._finalFBO = {w:320,h:240,tex:{},fbo:{}};
GL.gl = new Proxy({}, {get(){ throw Error('OFF touched GL'); }});
GL._linkDeferred = ()=>{ throw Error('OFF queued shader'); };
for(const tone of [undefined,0,0.01,0.09,0.099]) GL._applyTonePost(App.effectivePost({tone}), false);
GL._applyTonePost({tone:1}, true);
assert.equal(GL._toneQueued, undefined);
assert.equal(GL._toneTmp, undefined);

// ON queues lazily, waits for the program, and uses one final pass with bounded uniforms.
let queued = 0, draws = 0;
GL._linkDeferred = (key,src)=>{ queued++; assert.equal(key,'toneProg'); ctx.toneShader = src; };
GL._applyTonePost(App.effectivePost({...factory,tone:0.1}), false);
assert.equal(queued, 1); assert.equal(GL._toneTmp, undefined);
const uniforms = {};
GL.gl = {
  getUniformLocation:(_,name)=>name,
  uniform4f:(k,...v)=>{uniforms[k]=v;}, uniform1f:(k,v)=>{uniforms[k]=v;}, uniform1i:(k,v)=>{uniforms[k]=v;}, uniform3fv:(k,v)=>{uniforms[k]=Array.from(v);},
};
GL.toneProg = {};
GL._runFinalPost = (P,key,setup)=>{assert.equal(key,'_toneTmp'); draws++; setup(P);};
for(let type=0;type<19;type++){
  GL._applyTonePost(App.effectivePost({...factory,tone:0.1,toneType:type}),false);
  assert.equal(uniforms.uType,type);
  assert.equal(uniforms.uAmount,App.deadParam(0.1),'dead zone applied exactly once');
  assert.equal(uniforms.uLevels,2);
  assert.deepEqual(uniforms.uInk,[0,0,0]); assert.deepEqual(uniforms.uPaper,[1,1,1]);
}
assert.equal(queued,1); assert.equal(draws,19);
GL._applyTonePost(App.effectivePost({...factory,tone:0.09}),false);
assert.equal(draws,19,'OFF bypasses an already compiled program too');
// Tone は 2D の欄の単位 'tone' (Novel → Tone)。既定の順は FB のトレイルの取り込みの後・Audio の前、Color の前 (2026-11-29〜)
assert.equal(App.FX_ORDER.join(','), 'glitch,blur,tone,audio');
assert.ok(source.indexOf("case 'tone':") < source.indexOf('this._applyTonePost(p, safe);') && source.indexOf('this._applyTonePost(p, safe);') < source.indexOf("case 'audio':", source.indexOf("case 'tone':")) || source.indexOf("case 'audio':") < source.indexOf("case 'tone':"));
assert.ok(source.indexOf('_u(2); _u(3);') > source.indexOf('this._captureFbEcho(this._fbTrail') && source.indexOf('_u(2); _u(3);') < source.indexOf('this._applyFinalColorGrade();', source.indexOf('_u(2); _u(3);') - 1));
console.log('PASS: Tone defaults, UI/ranges, Random/type, EN text, Save/Reset, R/Esc, old/new presets, Audio Drive, MIDI, OFF bypass and lazy single-pass uniforms');

// Baseline renderer copied verbatim from b2224ed, before the extension. No git/network needed.
const legacySource=fs.readFileSync(path.join(__dirname,'tone-legacy-renderer.txt'),'utf8');
const legacyMethod=vm.runInContext('({'+legacySource+'})._applyTonePost',ctx);
let legacyShader=''; const legacyUniforms={};
const legacyGL={
  _applyTonePost:legacyMethod, _finalFBO:GL._finalFBO, postPatternGLSL:GL.postPatternGLSL,
  _linkDeferred:(key,src)=>{legacyShader=src;},
  _runFinalPost:(prog,key,setup)=>setup(prog),
  gl:{getUniformLocation:(_,key)=>key,uniform1f:(k,v)=>legacyUniforms[k]=v,
      uniform1i:(k,v)=>legacyUniforms[k]=v,uniform3fv:(k,v)=>legacyUniforms[k]=Array.from(v)},
};
legacyGL._applyTonePost({tone:1},false); legacyGL.toneProg={};
const shader=ctx.toneShader;
const slice=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const oldShared=slice(legacyShader,'float toneLum','void main(){');
const newShared=slice(shader,'float toneLum','// 専用値は effectivePost')
  .replace('y <= uNeighborRadius','y <= 1')
  .replace('    if(uType == 8 && uDetailActive) seed += uDetail.y;\n','')
  .replace('    if(uType == 8 && uDetailActive) center = 0.5 + (center - 0.5) * exp2(uDetail.x);\n','');
assert.equal(newShared,oldShared,'legacy helper math unchanged; radius uniform is always 1');
assert.equal(slice(shader,'void main(){','  if(uType <= 8){'),slice(legacyShader,'void main(){','  if(uType < 2)'), 'legacy input coordinates/luminance');
assert.equal(slice(shader,'  if(uType < 2)','    // 追加専用値'),slice(legacyShader,'  if(uType < 2)','  // 全種類'),'all legacy 0..8 branches unchanged');
assert.equal(shader.slice(shader.indexOf('  // 全種類')),legacyShader.slice(legacyShader.indexOf('  // 全種類')),'quantization, colors, alpha and amount unchanged');
for(let type=0;type<9;type++) for(const overrides of [
  {},{toneCell:1,toneAngle:-180,toneThreshold:-1,toneContrast:1,toneLevels:16,toneMix:1},
  {toneCell:64,toneAngle:37,toneThreshold:0.09,toneContrast:-0.7,toneLevels:5,toneMix:0.6,toneInk:'#123456',tonePaper:'#abcdee'},
]){
  const p={...factory,...overrides,tone:1,toneType:type};
  for(const [key] of TonePatterns.params) delete p[key];
  const eff=App.effectivePost(p);
  legacyGL._applyTonePost(eff,false); GL._applyTonePost(eff,false);
  for(const [key,value] of Object.entries(legacyUniforms)) assert.deepEqual(uniforms[key],value,type+' '+key);
  assert.equal(uniforms.uDetailActive,0);
  assert.deepEqual(uniforms.uDetail,[0,0,0,0]);
  assert.equal(uniforms.uNeighborRadius,1);
}
for(let type=0;type<19;type++){
  for(const extreme of ['default','min','max']){
    const p={...factory,tone:1,toneType:type};
    for(const [key,,def,lo,hi] of TonePatterns.types[type].params) p[key]=extreme==='default'?def:extreme==='min'?lo:hi;
    const eff=App.effectivePost(p); GL._applyTonePost(eff,false);
    const expected=Array.from(TonePatterns.types[type].params,([key])=>eff[key]);
    while(expected.length<4) expected.push(0);
    assert.deepEqual(uniforms.uDetail,expected,type+' '+extreme);
    assert.ok(uniforms.uOctaves>=1 && uniforms.uOctaves<=4);
    for(const value of Object.values(uniforms).flat()) assert.ok(Number.isFinite(value));
  }
}
// ANGLE: the nine-neighbor search has a uniform outer bound; new FBM has <=4 uniform octaves.
assert.match(shader,/for\(int y = -1; y <= uNeighborRadius; y\+\+\)/);
assert.match(shader,/for\(int i = 0; i < uOctaves; i\+\+\)/);
const headers=[...shader.matchAll(/for\(([^)]*)\)/g)].map(m=>m[1]);
assert.equal(headers.length,4,'neighbor y/x, scribble, jagged FBM only');
for(const h of headers){
  const literal=h.match(/int (\w+) = (-?\d+); \1 (<|<=) (\d+);/);
  if(literal){ const count=+literal[4]-Number(literal[2])+(literal[3]==='<='?1:0); assert.ok(count<8,h); }
  else assert.match(h,/uNeighborRadius|uOctaves/);
}
assert.equal((GL._applyTonePost.toString().match(/this\._runFinalPost\(/g)||[]).length,1);
assert.doesNotMatch(shader,/uTime|iTime|while\s*\(/);
console.log('PASS: 19 UI bindings, type-only Random, saved details, legacy preset migration, byte-identical old branches/helpers/output and 27 uniform cases, parameter bounds, ANGLE loop caps');
