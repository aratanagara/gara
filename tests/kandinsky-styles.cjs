'use strict';
// Real parser, DOM handlers and state/compile-finalization routes; no browser or GPU.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const frag = fs.readFileSync(path.join(root, 'shaders/bg_kandinsky.frag'), 'utf8');
const baseline = execFileSync('git', ['show', 'b2224edbc1b34298cc540d5b591aeb570290bcc6:shaders/bg_kandinsky.frag'], {cwd:root,encoding:'utf8'});
const plain = v => JSON.parse(JSON.stringify(v));
const storage = new Map(), elements = new Map();
class Element {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.events = {}; this.value = ''; this.classList = {add(){},remove(){},toggle(){}}; }
  appendChild(el) { this.children.push(el); el.parentElement = this; return el; }
  set innerHTML(_) { this.children = []; }
  get options() { return this.children; }
  setAttribute(k,v) { this[k] = v; }
  focus() { ctx.document.activeElement = this; }
  addEventListener(k,fn) { (this.events[k] ||= []).push(fn); }
  dispatchEvent(e) { for(const fn of this.events[e.type] || []) fn(e); }
  querySelectorAll(s) {
    return this.children.flatMap(c=>[...(s==='select' && c.tagName==='SELECT' || s==='input[type=range]' && c.type==='range' ? [c] : []),...c.querySelectorAll(s)]);
  }
  querySelector(s) { return this.children.find(c=>c.tagName === s.toUpperCase()) || null; }
  toJSON() { return {}; } // Native DOM nodes serialize to {} in saved param metadata.
}
const ctx = vm.createContext({
  console, Event, performance:{now:()=>1000}, navigator:{}, PRESETS:[{name:'Kandinsky',src:frag}],
  matchMedia:()=>({matches:false}), window:{addEventListener(){}},
  document:{documentElement:{},addEventListener(){},querySelector:s=>elements.get(s)||null,querySelectorAll:()=>[],getElementById:id=>elements.get('#'+id)||null,createElement:tag=>new Element(tag)},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
  I18n:{t:s=>s}, setTimeout(){}, clearTimeout(){}, requestAnimationFrame(){},
});
vm.runInContext(source, ctx, {filename:'app.js'});
const {Shader,ParamValues:N,App,UI,MIDI,GL} = vm.runInContext('({Shader,ParamValues,App,UI,MIDI,GL})',ctx);
UI.bindParamHelp = UI.bindParamWhen = UI.refreshAll = UI.refreshSlot = ()=>{};
UI.refreshPost = UI.refreshOverlay = UI.refreshManga = UI.refreshAudioTransport = UI.refreshBPM = ()=>{};
App.uploadDefs = ()=>{};
const names = ['Original','Composition VIII','Several Circles','Transverse Line','Composition II'];
const ps = Shader.preprocess(frag).params;
assert.deepEqual(plain(ps.find(p=>p.name==='uKdStyle').options),names);
// All six trailing-directive orders, whitespace, nonzero/negative range, and literal names.
const dirs = ['@options A title|B & C|D <E>', '@when uEnabled > 0.5', '@desc Select a work'];
for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]) {
  const p = Shader.preprocess('// @param uMode -1..1 = 0 '+order.map(i=>dirs[i]).join(' ')+'\nvoid main(){}').params[0];
  assert.deepEqual(plain(p.options),['A title','B & C','D <E>']);
  assert.equal(p.when,'uEnabled > 0.5'); assert.equal(p.desc,'Select a work');
  assert.equal(p.type,'float'); assert.equal(p.value,0); assert.equal(N.shader(p,.65),1);
  assert.equal(N.shader(p,-10),-1); assert.equal(N.shader(p,10),1);
}
for(const spec of ['0..2 = 0 @options A|B','0..2 = 0 @options A||C','0.5..2.5 = 1 @options A|B|C','bool = true @options A|B','color = #123456 @options A|B']) {
  assert.equal(Shader.preprocess('// @param uTest '+spec+'\nvoid main(){}').params[0].options,undefined);
}
const legacyParams = Shader.preprocess('// @param uValue 0..5 = 1.23 @desc Continuous @when true\n// @param uFlag bool = true\n// @param uColor color = #123456\nvoid main(){}').params;
assert.equal(legacyParams[0].options,undefined); assert.equal(legacyParams[0].value,1.23);
assert.equal(N.shaderSpec(legacyParams[0]).step,.01);
assert.equal(legacyParams[0].desc,'Continuous'); assert.equal(legacyParams[0].when,'true');
// The standalone-bg wrapper (not in the raw frag) adds camera / tempo / shared params; mirror their specs.
const extraParams=()=>Shader.preprocess(['uRingZoom 10..200 = 58.0','uHoldProb 0..1 = 0.18','uFreeHoverGain 0..30 = 12.0','uFreeDriftGain 0..1 = 0.10','uFreeZoomAmp 0..1.5 = 0.50','uFreeZoomRate 0..1 = 0.10','uBPMSync bool = true','uBPM 20..220 = 120','uBgZoom 0.1..4 = 1.0','u3DMode bool = true','uBgColor color = #000000'].map(x=>'// @param '+x).join('\n')+'\nvoid main(){}').params;
ps.push(...extraParams());
const slot = {kind:'shader',_presetName:'Kandinsky',src:frag,params:ps,channels:[]};
GL.slots = {A:slot,B:{kind:'none',params:[],channels:[]}}; App.activeSlot='A';
UI.activePresetIdx = {A:0,B:-1};
elements.set('#params',new Element('div')); elements.set('#shaderParamsSec',new Element('section'));
UI.refreshParams();
const get = name=>GL.slots.A.params.find(p=>p.name===name);
const choose = value=>{ const p=get('uKdStyle'); p._uiSelect.value=String(value); p._uiSelect.dispatchEvent(new Event('change')); };
const style = get('uKdStyle');
assert.equal(style._uiRange,undefined); assert.equal(style._uiSelect.tagName,'SELECT');
assert.deepEqual(plain(style._uiSelect.options.map(o=>o.textContent)),names);
assert.deepEqual(plain(style._uiSelect.options.map(o=>o.value)),['0','1','2','3','4','5']);
assert.equal(get('uKdCount')._uiRange.type,'range');
assert.equal(style._uiSelect['aria-label'],'uKdStyle');
ctx.document.activeElement=style._uiSelect;
choose(1); assert.equal(style.value,1); assert.equal(typeof style.value,'number');
assert.equal(ctx.document.activeElement,style._uiSelect,'keyboard focus survives the style UI rebuild');
// Style 1 -> unseen Style 2 keeps the current tuning; returning restores independent copies.
get('uKdCount').value=22; get('uKdRed').value=[.4,.2,.1];
choose(2); assert.equal(get('uKdCount').value,22);
get('uKdCount').value=57; get('uKdRed').value[0]=.8;
choose(1); assert.equal(get('uKdCount').value,22); assert.deepEqual(plain(get('uKdRed').value),[.4,.2,.1]);
assert.equal(get('uKdCount')._uiRange.value,22);
choose(2); assert.equal(get('uKdCount').value,57); assert.equal(get('uKdRed').value[0],.8);
assert.equal(slot.kdStyleParams[1].uKdStyle,undefined);
assert.equal(slot.kdStyleParams[1].u3DMode,undefined);
// Camera / tempo / composition params are banked per Style; u3DMode / uBgColor stay shared.
for(const n of ['uRingZoom','uHoldProb','uFreeHoverGain','uFreeDriftGain','uFreeZoomAmp','uFreeZoomRate','uBPMSync','uBPM','uBgZoom']) {
  assert.ok(get(n),n+' exists'); assert.ok(Object.hasOwn(slot.kdStyleParams[1],n),n+' banked');
}
assert.equal(slot.kdStyleParams[1].uBgColor,undefined);
const shared0=get('u3DMode').value;
choose(1); get('uRingZoom').value=0.7; get('uBPM').value=111; get('uBPMSync').value=0; get('u3DMode').value=0; get('uBgColor').value=[.2,.3,.4];
choose(3); assert.equal(get('uRingZoom').value,0.7,'unseen Style keeps the current value');
get('uRingZoom').value=-0.5; get('uBPM').value=90;
choose(1); assert.equal(get('uRingZoom').value,0.7); assert.equal(get('uBPM').value,111); assert.equal(get('uBPMSync').value,0);
choose(3); assert.equal(get('uRingZoom').value,-0.5); assert.equal(get('uBPM').value,90);
assert.equal(get('u3DMode').value,0,'u3DMode is shared across Styles');
assert.deepEqual(plain(get('uBgColor').value),[.2,.3,.4],'uBgColor is shared across Styles');
get('u3DMode').value=shared0; get('uBgColor').value=[0,0,0];
choose(2); assert.equal(get('uKdCount').value,57); // back to the state the checks below expect
// Random honors data-norand and cannot switch the work while changing tuning.
const randomSection = {querySelector:()=>null,querySelectorAll:s=>s==='select'?[style._uiSelect]:[]};
UI.randomizeSection(randomSection,'shader'); assert.equal(style.value,2);
// MIDI still maps numeric CC endpoints and rounds all intermediate option values.
MIDI._continuousValue=(_,v)=>v;
for(let cc=0;cc<=127;cc++) {
  MIDI._applyMapping('A','uKdStyle','cc:1',cc,true);
  assert.equal(style.value,Math.round(3*cc/127)); assert.equal(style._uiSelect.value,String(style.value));
}
choose(1); assert.equal(get('uKdCount').value,22);
// Actual state collectors (presets, local state and Undo) must include every bank.
const preset=App._capturePresetState();
assert.equal(preset.slots.A.kdStyleParams[1].uKdCount,22);
assert.equal(preset.slots.A.kdStyleParams[2].uKdCount,57);
assert.equal(preset.slots.B.kdStyleParams,undefined);
assert.equal(preset.slots.A.params.find(p=>p.name==='uKdStyle').value,1);
get('uKdCount').value=33; get('uKdRed').value[0]=.9;
assert.equal(preset.slots.A.kdStyleParams[1].uKdCount,22);
assert.equal(preset.slots.A.kdStyleParams[1].uKdRed[0],.4);
App.saveLocal(); assert.equal(JSON.parse(storage.get('vj.state')).slots.A.kdStyleParams[1].uKdCount,33);
const undo=App._undoSnap(); assert.equal(JSON.parse(undo).slots.A.kdStyleParams[2].uKdCount,57);
// Mock only GL work. Run the real compileSlot/_finalizeCompile and saved-slot restore path.
GL.gl={getProgramParameter:()=>true,deleteShader(){},deleteProgram(){},getUniformLocation:()=>null};
GL._startCompile=()=>({fs:{},prog:{}}); GL._awaitGLComplete=()=>{}; GL._resizeSlotBuffers=()=>{}; GL.forceRenderOnce=()=>{};
App._applyState(preset,{instantPost:true}); UI.refreshParams();
assert.equal(get('uKdStyle').value,1); assert.equal(get('uKdCount').value,22);
choose(2); assert.equal(get('uKdCount').value,57);
App._undoApply(undo); UI.refreshParams();
assert.equal(get('uKdStyle').value,1); assert.equal(get('uKdCount').value,33);
choose(2); assert.equal(get('uKdCount').value,57);
// Existing Save/Reset also carries the bank without turning it into a shader uniform.
App.saveShaderParamDefaults('A');
assert.equal(JSON.parse(storage.get('vj.def.sparam.Kandinsky')).kdStyleParams[1].uKdCount,33);
get('uKdCount').value=70; App.clearShaderParamDefaults('A');
assert.equal(get('uKdCount').value,57); choose(1); assert.equal(get('uKdCount').value,33);
// Legacy presets ignore current/default banks and keep their saved values on first visit.
const old=plain(preset.slots.A); delete old.kdStyleParams;
old.params.find(p=>p.name==='uKdStyle').value=2.1; old.params.find(p=>p.name==='uKdCount').value=41.23;
App._restoreShaderSlot('A',old,frag); UI.refreshParams();
assert.equal(get('uKdStyle').value,2); assert.equal(get('uKdCount').value,41.23);
assert.equal(GL.slots.A.kdStyleParams,undefined);
choose(1); assert.equal(get('uKdCount').value,41.23);
// Old banks that hold only uKd* values load as-is; newly banked params keep their current value.
{
  const legacy=plain(preset.slots.A);
  for(const i of Object.keys(legacy.kdStyleParams)) for(const k of Object.keys(legacy.kdStyleParams[i])) if(!/^uKd/.test(k)) delete legacy.kdStyleParams[i][k];
  App._restoreShaderSlot('A',legacy,frag); GL.slots.A.params.push(...extraParams()); UI.refreshParams();
  get('uRingZoom').value=0.33; get('uBPM').value=77;
  const cnt=get('uKdCount').value;
  choose(2); choose(1);
  assert.equal(get('uRingZoom').value,0.33); assert.equal(get('uBPM').value,77);
  assert.equal(get('uKdCount').value,cnt);
}
// Restored params win over any stale active-style entry in a saved bank.
const stale=plain(preset.slots.A); stale.kdStyleParams[1].uKdCount=79;
App._restoreShaderSlot('A',stale,frag); UI.refreshParams();
assert.equal(get('uKdCount').value,22);
choose(2); choose(1); assert.equal(get('uKdCount').value,22);
// Deferred compilation holds the old bank until finalization, then uses the saved bank.
GL._parallelCompileExt={COMPLETION_STATUS_KHR:1}; GL._pendingCompiles=[];
App._restoreShaderSlot('A',old,frag+'\n// uncached revision');
assert.ok(GL.slots.A.kdStyleParams); assert.equal(GL._pendingCompiles.length,1);
GL._pollCompiles(); assert.equal(GL.slots.A.kdStyleParams,undefined);
assert.equal(get('uKdCount').value,41.23); GL._parallelCompileExt=null;
// The inactive slot keeps its own styles without replacing the active Params UI.
GL.slots.B={kind:'shader',_presetName:'Kandinsky',src:frag,params:Shader.preprocess(frag).params};
const bStyle=GL.slots.B.params.find(p=>p.name==='uKdStyle'), bCount=GL.slots.B.params.find(p=>p.name==='uKdCount');
const activeControl=get('uKdStyle')._uiSelect;
bCount.value=71; App.setShaderParamValue(GL.slots.B,bStyle,1); bCount.value=19;
App.setShaderParamValue(GL.slots.B,bStyle,0);
assert.equal(bCount.value,71); assert.equal(get('uKdCount').value,41.23);
assert.equal(get('uKdStyle')._uiSelect,activeControl);
// Unrelated shaders retain the existing range/bool/color controls and no style state.
GL.compileSlot('A','// @param uValue 0..5 = 1.23\n// @param uFlag bool = true\n// @param uColor color = #123456\nvoid main(){}',{sync:true});
GL.slots.A._presetName='Other'; UI.refreshParams();
assert.equal(get('uValue')._uiRange.type,'range'); assert.equal(get('uFlag')._uiBox.type,'checkbox');
assert.equal(get('uColor')._uiSelect,undefined); assert.equal(App.captureKdStyleParams(GL.slots.A),undefined);
// Original helpers, body, dispatcher and every old parameter contract remain identical strings/values.
const original=s=>s.slice(s.indexOf('float kd_h(vec3 p)'),s.indexOf('// ── 作品別の構成'));
assert.equal(original(frag),original(baseline),'Style 0 including all its helpers must be byte-identical');
assert.equal(frag.slice(frag.indexOf('vec3 bg_kandinsky(vec2 fc)')),baseline.slice(baseline.indexOf('vec3 bg_kandinsky(vec2 fc)')).replace('0.0,5.0));','0.0,3.0));'));
const signature=s=>Shader.preprocess(s).params.map(({name,type,min,max,defaultValue})=>({name,type,min,max,defaultValue}));
assert.deepEqual(plain(signature(frag)),plain(signature(baseline).map(p=>p.name==='uKdStyle'?{...p,max:3}:p)));   // 作品は 2 案を没にして 0..3
// All long loops use a uniform-derived bound. No extra passes or texture reads in the styled path.
const code=frag.replace(/\/\/[^\n]*/g,'');
let loops=0;
for(const [,variable,bound] of code.matchAll(/for\s*\(int\s+(\w+)\s*=\s*0\s*;\s*\1\s*<\s*(\w+)\s*;/g)) {
  loops++;
  if(/^\d+$/.test(bound)) assert.ok(+bound<8,'constant long loop: '+variable);
  else assert.match(code,new RegExp('int\\s+'+bound+'\\s*=\\s*[^;]*uKdCount[^;]*;'));
}
assert.equal(loops,3);
const styled=frag.slice(frag.indexOf('vec3 kd_styled'));
assert.equal([...styled.matchAll(/\bfor\s*\(/g)].length,1);
assert.doesNotMatch(styled,/\b(?:texture|textureLod|texture2D|while)\s*\(/);
// 作品別の構成は座標表を持たず、骨格 (kd_skel) と関係の規則 (kd_lead / kd_detail) で置く
assert.doesNotMatch(frag,/KD_LAYOUT|KD_MARK/);
for(const fn of ['KdSk kd_skel','KdEl kd_lead','KdEl kd_detail']) assert.ok(frag.includes(fn),fn);
const sty=frag.match(/const float KD_STY\[24\] = float\[24\]\(([\s\S]*?)\);/)[1].split(',').map(Number);
assert.equal(sty.length,24);
const pal=frag.match(/const float KD_SPAL\[8\] = float\[8\]\(([\s\S]*?)\);/)[1].split(',').map(Number);
assert.equal(pal.length,8);
assert.match(frag,/clamp\(floor\(uKdStyle\+0\.5\),0\.0,4\.0\)/);
assert.ok(pal.every(c=>c>=1 && c<=9));
assert.doesNotMatch(frag,/Composition IX|KD_BAND/);
// Style 2〜5 は原画の構成に基づく専用の描画
assert.match(frag,/if\(style==2\) return kd_circles\(fc\);/);
assert.match(frag,/if\(style==3\) return kd_trans\(fc\);/);
assert.match(frag,/if\(style==4\) return kd_comp2b\(fc\);/);
assert.doesNotMatch(frag,/kd_yrb|kd_aqua|KD_CLOUD|kd_shard/);
console.log('PASS: @options/orders/fallbacks, select/numeric/MIDI/Random, Style banks/presets/local/Undo/defaults/legacy/deferred restore, unchanged Original, constructive layout grammar, uniform loop bounds');
