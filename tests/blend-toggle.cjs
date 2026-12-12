'use strict';
// State, control wiring and blend math. Actual WebGL/layout checks require a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), source = fs.readFileSync(path.join(root,'app.js'),'utf8');
const plain = x=>JSON.parse(JSON.stringify(x));
class Element {
  constructor(tag='div'){
    this.tagName=tag.toUpperCase(); this.children=[]; this.dataset={}; this.attrs={}; this.events={}; this.style={};
    const classes=new Set();
    this.classList={contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(k,on){ if(on) classes.add(k); else classes.delete(k); }};
  }
  set innerHTML(v){ this.children=[]; }
  setAttribute(k,v){ this.attrs[k]=String(v); }
  getAttribute(k){ return this.attrs[k]??null; }
  hasAttribute(k){ return k in this.attrs; }
  appendChild(el){ el.parentElement=this; this.children.push(el); return el; }
  addEventListener(k,fn){ (this.events[k]??=[]).push(fn); }
  querySelector(){ return null; }
  querySelectorAll(){ return this.children.filter(c=>c.tagName==='BUTTON'); }
  closest(s){ return s==='[id]'&&this.id ? this : s==='.grad-row-btn'&&this.classList.contains('grad-row-btn') ? this : null; }
  fire(type,props={}){
    const e={target:this,altKey:false,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;},...props};
    for(const fn of this.events[type]||[]) fn(e);
    return e;
  }
  click(){ this.fire('click'); }
}
const els=Object.fromEntries(['blendModeBtns','cf','cfVal','cfBlend'].map(id=>{const e=new Element();e.id=id;return [id,e];}));
const storage=new Map();
const document={documentElement:new Element(),addEventListener(){},createElement:tag=>new Element(tag),getElementById:id=>els[id]||null,
  querySelector:s=>els[s.slice(1)]||null,querySelectorAll:s=>s==='#blendModeBtns > button'?els.blendModeBtns.children:[]};
const ctx=vm.createContext({document,window:{addEventListener(){}},navigator:{},location:{hostname:'localhost'},console,performance,Event,Node:Element,
  requestAnimationFrame(){},setTimeout(){},clearTimeout(){},PRESETS:[],
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
  I18n:{t:s=>s,bind:(el,s,k)=>el.setAttribute(k,s)}});
for(const file of ['presetid.js','app.js']) vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const {App,GL,UI,MIDI}=vm.runInContext('({App,GL,UI,MIDI})',ctx);
vm.runInContext('toast=()=>{}',ctx);
for(const key of ['refreshAll','refreshPost','refreshOverlay','refreshSlot','refreshBPM','refreshSlotVisibility']) UI[key]=()=>{};
MIDI.refreshLeds=()=>{}; MIDI.armPickup=()=>{}; MIDI.syncLeds=()=>{};
GL.forceRenderOnce=()=>{}; App.precompileState=()=>{}; App.uploadDefs=()=>{};
GL.slots={A:{kind:'none',params:[]},B:{kind:'none',params:[]}};
App.slotBoth=true; App.paramFadeBeats=0; App._capturePresetDefaults();
const originalModes=['mix','add','multiply','screen','darken','lighten','difference','overlay'];
assert.deepEqual(plain(GL.BLEND_MODES.map(m=>m.key)),[...originalModes,'vividlight']);
for(const [i,key] of [...originalModes,'vividlight'].entries()){App.blendMode=key;assert.equal(App.blendModeIdx(),i);}
App.blendMode='unknown'; assert.equal(App.blendModeIdx(),0);

// Evaluate each channel of the actual shared GLSL function as scalar JS, without pretending to run a GPU.
const helper=vm.runInContext('BLEND_VIVID_GLSL',ctx);
const scalar=helper.replace('vec3 _blendVivid(vec3 a, vec3 b)','function vivid(a,b)').replace(/vec3 (burn|dodge)/g,'let $1').replace(/vec3\(([^)]+)\)/g,'($1)');
const math=vm.createContext({clamp:(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),max:Math.max,step:(e,v)=>v<e?0:1,mix:(a,b,t)=>a+(b-a)*t});
vm.runInContext(scalar,math);
const gpuChannel=vm.runInContext('vivid',math);
const near=(a,b,tol=1e-10)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tol,`${a} != ${b}`);
const pixel=(a,b,mi=8,k=1,ba=1)=>{const out=[];GL._blendPix(...a,1,...b,ba,mi,k,out);return out;};
const vals=[0,0.000001,0.1,0.25,0.499999,0.5,0.500001,0.75,0.9,0.999999,1];
for(const a of vals) for(const b of vals) for(const k of [0,0.35,1]){
  const out=pixel([a,a,a],[b,b,b],8,k), expected=a+(gpuChannel(a,b)-a)*k;
  out.slice(0,3).forEach(v=>near(v,expected)); assert.equal(out[3],1);
}
for(const [a,b,result] of [[.75,.25,.5],[.25,.75,.5],[.3,.5,.3],[.4,0,0],[.4,1,1]]) near(pixel([a,a,a],[b,b,b])[0],result);
assert.deepEqual(pixel([.2,.4,.6],[.8,.6,.4],8,1,0),[.2,.4,.6,1]);
near(pixel([.2,.4,.6],[.8,.6,.4],8,.5,.4)[0],.32); // Alpha path still overlays normally.
for(const a of vals) for(const b of vals){ // Overlay remains unchanged.
  near(pixel([a,a,a],[b,b,b],7)[0],a<.5?2*a*b:1-2*(1-a)*(1-b));
}
const compositeLiteral=source.match(/const COMPOSITE_FS = (`[\s\S]*?`);/)[1];
const mainShader=vm.runInContext(compositeLiteral,ctx), fallback=vm.runInContext('COMPOSITE_FALLBACK_FS',ctx);
const shaders={}; GL._linkDeferred=(name,fs)=>{shaders[name]=fs;}; GL._queueFrameOverlayPrograms();
for(const shader of [mainShader,fallback,shaders.frameOverlayBlendProg]){
  assert.ok(shader.includes(helper)); assert.ok(shader.includes(vm.runInContext('BLEND_GLSL',ctx)));
  assert.equal((shader.match(/vec3 _blendColor\(/g)||[]).length,1);
  assert.match(shader, /_blendColor\([^;]*(?:uBlendMode|uMode)\)/);
}
assert.match(mainShader, /vec3 res = _blendColor\(ca.rgb, cb.rgb, uBlendMode\)/);
assert.match(shaders.frameOverlayBlendProg, /_blendColor\(a, s.rgb, uMode\)/);
assert.match(shaders.frameOverlayBlendProg, /mix\(a, r, uK\)/);
assert.match(shaders.frameOverlayBlendProg, /if\(s.a < 0.999\)\{ o = s\*uK \+ d\*\(1.0 - s.a\*uK\); return; \}/);
// Frame Invert = Color の Invert と同じ HSL の明度反転 (色相・彩度は保つ)。乗算済みを戻して反転し、掛け直す。
const hslRef=c=>{ const mx=Math.max(...c), mn=Math.min(...c), l=(mx+mn)/2, d=mx-mn; let h=0, s=0;
  if(d>1e-5){ s=l>.5 ? d/(2-mx-mn) : d/(mx+mn); h=mx===c[0] ? (c[1]-c[2])/d+(c[1]<c[2]?6:0) : mx===c[1] ? (c[2]-c[0])/d+2 : (c[0]-c[1])/d+4; h/=6; }
  return [h,s,l]; };
const hue2=(p,q,t)=>{ if(t<0)t+=1; if(t>1)t-=1; return t<1/6 ? p+(q-p)*6*t : t<.5 ? q : t<2/3 ? p+(q-p)*(2/3-t)*6 : p; };
const rgbRef=([h,s,l])=>{ if(s<=1e-5) return [l,l,l]; const q=l<.5 ? l*(1+s) : l+s-l*s, p=2*l-q; return [hue2(p,q,h+1/3),hue2(p,q,h),hue2(p,q,h-1/3)]; };
const invRef=c=>{ const h=hslRef(c); h[2]=1-h[2]; return rgbRef(h); };
{ const r=invRef([.5,0,0]); near(r[0],1); near(r[1],.5); near(r[2],.5); }   // 暗い赤 → 明るい赤 (水色にはならない)
{ const r=invRef([1,0,0]); near(r[0],1); near(r[1],0); near(r[2],0); }
for(const shader of [shaders.frameOverlayProg,shaders.frameOverlayBlendProg]){
  assert.ok(shader.includes('vec3 _rgb2hsl(') && shader.includes('vec3 _hsl2rgb('),'shared HSL_GLSL is linked');
  const pre=shader.match(/if\(uPremul > 0.5\)[\s\S]*?(?=o = s\*uK;|if\(s.a < 0.999\))/)[0];
  assert.match(pre,/if\(uInvert > 0.5 && s.a > 1e-5\)\{ vec3 h = _rgb2hsl\(clamp\(s.rgb \/ s.a, 0.0, 1.0\)\); h.z = 1.0 - h.z; s.rgb = _hsl2rgb\(h\) \* s.a; \}/);
  assert.ok(!/vec3\(s.a\) - s.rgb/.test(pre),'no RGB complement (hue would flip)');
  const run=(rgb,alpha,premul,invert)=>{ let c=premul ? rgb.map(x=>x*alpha) : rgb.slice();
    if(invert && alpha>1e-5) c=invRef(c.map(x=>Math.min(1,Math.max(0,x/alpha)))).map(x=>x*alpha); return c; };
  for(const alpha of [0,.25,.75,1]) for(const premul of [0,1]) for(const invert of [0,1]){
    const color=[.2,.6,.9], input=color.map(c=>premul ? c : c*alpha);
    const output=run(input,alpha,premul,invert);
    const expected=(invert && alpha>0 ? invRef(color) : color).map(c=>c*alpha);
    output.forEach((c,i)=>near(c,expected[i]));
    for(let mode=0;mode<GL.BLEND_MODES.length;mode++) for(const amount of [0,.35,1]){
      const base=[.15,.4,.7];
      const got=alpha < .999 ? output.map((c,i)=>c*amount+base[i]*(1-alpha*amount)) : pixel(base,output,mode,amount);
      const want=alpha < .999 ? expected.map((c,i)=>c*amount+base[i]*(1-alpha*amount)) : pixel(base,invert ? invRef(color) : color,mode,amount);
      got.forEach((c,i)=>near(c,want[i]));
    }
  }
  assert.ok(!/s.a\s*=/.test(pre),'pre-blend transform does not replace alpha');
}
App.blendMode='vividlight';App.crossfade=1;
GL._sprev={A:{w:2,h:1,buf:new Uint8Array([64,128,192,255,0,0,0,255])},B:{w:2,h:1,buf:new Uint8Array([192,128,64,255,0,0,0,255])}};
const sample=GL.compositeSample(),expected=pixel([64/255,128/255,192/255],[192/255,128/255,64/255]);
for(let i=0;i<3;i++) near(sample[i],expected[i],1e-7);

// Real UI handlers: click, right-click, Option-click, second staging click, apply and clear.
App.blendMode='mix'; let transitions=0; GL.startPresetTrans=()=>transitions++;
UI.buildBlendBar(els.blendModeBtns,GL.BLEND_MODES);
const buttons=els.blendModeBtns.children, vivid=buttons[8], add=buttons[1];
const pressed=()=>buttons.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.type);
assert.deepEqual(pressed(),['mix']);assert.equal(vivid.textContent,'Vivid');assert.equal(vivid.tagName,'BUTTON');
assert.equal(vivid.children.length,0);
vivid.fire('contextmenu');
assert.equal(App.blendMode,'mix');assert.equal(App.postStage['@blendMode'],'vividlight');assert.equal(transitions,0);
assert.ok(vivid.classList.contains('staged'));assert.deepEqual(pressed(),['mix']);
vivid.fire('contextmenu');assert.equal(App.stageActive(),false);assert.equal(vivid.classList.contains('staged'),false);
vivid.fire('click',{altKey:true});assert.equal(App.blendMode,'mix');
App.stageApply();assert.equal(App.blendMode,'vividlight');assert.deepEqual(pressed(),['vividlight']);assert.equal(els.cfBlend.value,'vividlight');
add.fire('contextmenu');App.stageClear(true);assert.equal(App.blendMode,'vividlight');assert.equal(add.classList.contains('staged'),false);
add.click();assert.equal(App.blendMode,'add');assert.deepEqual(pressed(),['add']);
vivid.fire('contextmenu');vivid.click();assert.equal(App.stageActive(),false);assert.deepEqual(pressed(),['vividlight']);

// Named MIDI assignments (existing legacy keys and new learnable buttons), including Option staging.
assert.equal(MIDI.buttonKey(vivid),'*:btn~blendModeBtns/vividlight');
MIDI._applyMapping('*','__blend__screen','cc:25',127,false);assert.equal(App.blendMode,'screen');
MIDI._applyMapping('*','__blend__screen','cc:25',0,false);
MIDI._applyMapping('*','__blend__screen','cc:25',127,false);assert.equal(App.blendMode,'mix');
MIDI._applyMapping('*','btn~blendModeBtns/vividlight','note:64',127,false);assert.equal(App.blendMode,'vividlight');
App.setBlendMode('mix');App.altHeld=true;
MIDI._applyMapping('*','btn~blendModeBtns/vividlight','note:65',127,false);
assert.equal(App.blendMode,'mix');assert.equal(App.postStage['@blendMode'],'vividlight');
App.altHeld=false;App.stageClear(true);

// Existing defaults, preset, startup state and Undo serialization all keep the new string key.
App.setBlendMode('vividlight');App.saveMixDefault();App.setBlendMode('mix');App.applyMixDefault();
assert.equal(App.blendMode,'vividlight');assert.deepEqual(pressed(),['vividlight']);
const preset=App._capturePresetState();assert.equal(preset.blendMode,'vividlight');
App.setBlendMode('mix');App._applyState(preset,{instantPost:true,resetMissingDefaults:true});assert.equal(App.blendMode,'vividlight');
App.saveLocal();assert.equal(JSON.parse(storage.get('vj.state')).blendMode,'vividlight');
App.setBlendMode('mix');App.loadLocal();assert.equal(App.blendMode,'vividlight');
const undo=App._undoSnap();App.setBlendMode('screen');App._applyState(JSON.parse(undo),{instantPost:true});assert.equal(App.blendMode,'vividlight');
for(const mode of originalModes){ App._applyState({blendMode:mode},{instantPost:true});assert.equal(App.blendMode,mode); }

// The former ◆ action is bound to Current, and never changes Invert. A/B staging stays in that slot.
const stops=[{t:0,rgb:[.2,.1,.6]},{t:1,rgb:[.9,.8,.3]}];
UI._gradEditor={get:()=>plain(stops),set(){},render(){}};
const current=new Element();UI.bindCurrentGrad(current);
assert.equal(current.getAttribute('role'),'button');assert.equal(current.tabIndex,0);
App.slotBoth=true;App.post.gradMix=0;App.post.gradStops=plain(stops);App.post.inv=1;
current.click();assert.equal(App.post.gradMix,1);assert.equal(App.post.inv,1);assert.deepEqual(plain(App.post.gradStops),stops);
App.post.gradMix=-.4;current.click();assert.equal(App.post.gradMix,-.4);
App.post.gradMix=0;current.fire('contextmenu');assert.equal(App.post.gradMix,0);assert.equal(App.postStage.gradMix,1);assert.equal(App.post.inv,1);
App.stageApply();assert.equal(App.post.gradMix,1);
App.post.gradMix=0;current.fire('click',{altKey:true});assert.equal(App.post.gradMix,0);assert.equal(App.postStage.gradMix,1);App.stageClear(true);
App.slotBoth=false;App.activeSlot='B';App.post.gradMix=.6;App.post.colB={inv:1};
current.fire('contextmenu');assert.equal(App.post.gradMix,.6);assert.equal(App.post.colB.gradMix,undefined);
assert.equal(App.postStage.colB.gradMix,1);assert.equal(App.post.colB.inv,1);App.stageApply();assert.equal(App.post.colB.gradMix,1);
const reverse=new Element('span');reverse.classList.add('grad-row-btn');App.post.colB.gradMix=0;
current.fire('click',{target:reverse});current.fire('contextmenu',{target:reverse});assert.equal(App.post.colB.gradMix,0);assert.equal(App.stageActive(),false);
const key=current.fire('keydown',{key:'Enter'});assert.ok(key.prevented&&key.stopped);assert.equal(App.post.colB.gradMix,1);

const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.match(html,/id="blendModeBtns" class="toggle-btns" data-single/);
assert.match(html,/value="vividlight">Vivid Light/);
assert.ok(!/gradQuickBar|blendPrevBar|setMixPrev|<kbd>P<\/kbd>/.test(html));
assert.ok(!/drawMixPreviews|requestMixPreview|_drawMixCell|mixPrevVisible/.test(source));
assert.match(source,/this\.bindCurrentGrad\(cur\)/);
assert.match(html,/id="slotPrevA"/);assert.match(html,/id="slotPrevB"/);
console.log('PASS: Vivid CPU/shared GLSL math and all 3 shader routes; Frame Invert premultiplied alpha math; Blend controls/staging/MIDI/persistence; Current Grad reapply and slot staging; thumbnail removal');
