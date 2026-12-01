'use strict';
// No browser, image files, network, build or GPU required. Exercise the real engine,
// app persistence/dispatch and UI handlers; WebGL calls are recorded, not rasterized.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8');
const storage=new Map(), elements=new Map(), docEvents={};
class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.events={};this.dataset={};this.style={};this.value='';this.className='';this._html='';
   const names=()=>this.className.split(' ').filter(Boolean);
   this.classList={add:(...k)=>{this.className=[...new Set([...names(),...k])].join(' ');},remove:(...k)=>{this.className=names().filter(x=>!k.includes(x)).join(' ');},contains:k=>names().includes(k),[Symbol.iterator]:()=>names()[Symbol.iterator]()};}
  set innerHTML(v){this.children=[];this._html=String(v);} get innerHTML(){return this._html;}
  appendChild(el){el.remove();this.children.push(el);el.parentElement=this;return el;}
  after(el){el.remove();const p=this.parentElement;p.children.splice(p.children.indexOf(this)+1,0,el);el.parentElement=p;}
  remove(){const p=this.parentElement;if(p)p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}
  addEventListener(k,fn){(this.events[k] ||= []).push(fn);}
  dispatchEvent(e){for(const fn of this.events[e.type]||[]) fn(e);}
  querySelector(s){if(s==='label')return this.children.find(x=>x.tagName==='LABEL');if(s==='input')return this.children.find(x=>x.tagName==='INPUT');
   const all=this.children.flatMap(x=>[x,...x.querySelectorAll('*')]),pk=s.match(/^\[data-pkey="(.+)"\]$/);
   if(pk)return all.find(x=>x.dataset.pkey===pk[1])||null;if(s.startsWith('.'))return all.find(x=>x.classList.contains(s.slice(1)))||null;return null;}
  querySelectorAll(s){const all=this.children.flatMap(x=>[x,...x.querySelectorAll(s)]);return s==='*' ? this.children.flatMap(x=>[x,...x.querySelectorAll('*')]) : all.filter(x=>s==='[data-pkey]' ? x.dataset.pkey : s==='input[type=range], input[type=checkbox]' ? ['range','checkbox'].includes(x.type) : s==='input[type=range]' ? x.type==='range' : false);}
  closest(s){if(s.split(',').some(q=>{q=q.trim();return q==='[id]' ? this.id : q.startsWith('.') && this.classList.contains(q.slice(1));}))return this;return this.parentElement?.closest(s)||null;}
  getAttribute(){return null;} removeAttribute(){} focus(){} select(){} click(){} getContext(){return {drawImage(){}};}
}
const document={addEventListener(k,fn){(docEvents[k] ||= []).push(fn);},querySelector:s=>elements.get(s)||null,querySelectorAll:()=>[],getElementById:id=>elements.get('#'+id)||null,createElement:tag=>new Element(tag),body:new Element('body')};
const uploadSizes=[], calls=[], constants=new Map();let nextConst=1;
const gl=new Proxy({}, {get(o,k){if(k in o)return o[k];if(k===k.toUpperCase()){if(!constants.has(k))constants.set(k,nextConst++);return constants.get(k);}return (...args)=>{calls.push([k,...args]);if(k==='texImage2D' && args.at(-1)?.tagName==='CANVAS')uploadSizes.push([args.at(-1).width,args.at(-1).height]);return k.startsWith('create') ? {kind:k,id:calls.length} : k==='getUniformLocation' ? args[1] : k.startsWith('get') ? true : undefined;};}});
let pending=[],autoImages=true;
class FakeImage {
  constructor(){this.naturalWidth=2400;this.naturalHeight=1600;}
  set src(v){this.url=v;pending.push(this);if(autoImages)queueMicrotask(()=>{this.onload();});}
}
const ctx=vm.createContext({console,document,window:{addEventListener(){},matchMedia:()=>({matches:false})},navigator:{},matchMedia:()=>({matches:false}),performance:{now:()=>1000},requestAnimationFrame(){},setTimeout(){},clearTimeout(){},Event,Image:FakeImage,MutationObserver:class {observe(){}},
 I18n:{t:s=>s,bind(){}}, localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
 fetch:async()=>({ok:true,json:async()=>[]}),queueMicrotask});
const html=read('index.html'), app=read('app.js');
for(const [,file] of html.matchAll(/<script src="([^"?]+)(?:\?[^\"]*)?"/g))
 if(file==='presets.js'||file.startsWith('mode/')||file.startsWith('shaders/')||file==='overlay.js'||file==='app.js')vm.runInContext(read(file),ctx,{filename:file});
const run=s=>vm.runInContext(s,ctx), {ImageConstruct:E,ConstructLayout:C,Fude,TDCanvas,App,GL,UI,BPM,BShift,MIDI}=run('({ImageConstruct,ConstructLayout,Fude,TDCanvas,App,GL,UI,BPM,BShift,MIDI})');
const plain=x=>JSON.parse(JSON.stringify(x));
run('__glReady=()=>true');
GL.gl=gl;GL.slots={A:{kind:'imgconstruct',params:[],renderScale:1},B:{kind:'none',params:[]}};
App.activeSlot='A'; App.uploadDefs=()=>{}; UI.refreshAll=()=>{};UI.refreshParams=()=>{};UI.refreshPost=()=>{};const realBindHints=UI.bindEngineHints;UI.bindEngineHints=()=>{};
E._refreshUI=()=>{};
const factory=plain(E.PDefaults);
App._capturePresetDefaults();
assert.equal(E.initialized,false);assert.deepEqual(plain(E.P),factory);assert.notEqual(E.P.bg,E.PDefaults.bg);
assert.equal(E.P.projection,1);assert.equal(E.P.folder,'');
// Golden values captured from 19928d1 before extraction: saved values and 24 seeded
// layout/adjust/iso traces must stay identical, including random call order.
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
assert.equal(hash(run('JSON.stringify(Fude.PDefaults)')),'7700085f68bddaefc53dac4d1ba65fc4c0f0330aab19845e11cfb572037f5923');
const beforeFude=plain(Fude.P);ctx.savedRandom=run('Math.random');
const geometry=run(`(()=>{let seed=123456789;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const out=[];
for(const angleSys of [0,1])for(const name of FUDE_CV_PATTERNS.flatMap(p=>p[1])){Fude.P.angleSys=angleSys;
  Fude._aspect=16/9;
  const plan=(name==='constructivist'?fudeConstructivist:TDCanvas.LAYOUTS[name])(7,Fude._angleStep());
  if(name!=='constructivist')Fude._cvConstructivize(plan,name);
  Object.assign(Fude.P,{cvAngle:30,cvSpread:1.15,cvOffX:0.03,cvOffY:-0.1,cvSnap:2,cvMirror:3,cvRotVar:4,cvScaleVar:0.3});
  Fude._cvAdjust(plan);
  Fude._cvIso(plan);
  out.push({name,angleSys,axis:plan.axis,plan:plan.map(o=>({...o,faceMat:Fude._faceMat(o.face)}))});}
return JSON.stringify(out,(_,v)=>typeof v==='number'?+v.toPrecision(12):v);})()`);
assert.equal(hash(geometry),'c5516c6722a603eece5c4dfd644b415fe69c70e1a8f1b83ededefbf692119736');
Object.assign(Fude.P,beforeFude);run('Math.random=savedRandom');
assert.equal(C.PATTERNS,Fude.CV_PATTERNS);
for(const k of ['_cvAdjust','_cvConstructivize','_cvIso','_faceMat','_angleStep'])assert.equal(Fude[k],C[k]);
assert.deepEqual(plain(Fude.CV_LAYOUTS),['hero','grid','diagonal','frame','cascade','scatter','free','slash','scale','cross','radial','wedge','stairs','constructivist']);
assert.equal(E.LOOKS.length,16);assert.equal(new Set(E.LOOKS.map(l=>l.name)).size,16);
// 8 つの構成 × (Flat = 旧 1 列目 / Iso = 旧 6 列目)。id は旧版の通し番号のまま
assert.deepEqual(plain(E.LOOKS.map(l=>l.id)),[0,5,6,11,12,17,18,23,24,29,30,35,36,41,42,47]);
const allowed=new Set(C.PATTERNS.flatMap(p=>p[1]));assert.equal(allowed.has('scatter'),false);assert.equal(allowed.has('free'),false);
// Every recipe is usable, contains no media, and invokes the actual shared generator.
let delegated=0;
for(const name of allowed){if(name==='constructivist')continue;const original=TDCanvas.LAYOUTS[name];TDCanvas.LAYOUTS[name]=(...args)=>{delegated++;return original(...args);};}
for(let i=0;i<E.LOOKS.length;i++){
 const l=E.LOOKS[i];assert.ok(!('folder' in l.p));assert.doesNotMatch(JSON.stringify(l),/data:|blob:|images\//);
 E.P.folder='images/keep';E.applyLook(l.id);assert.equal(E.P.folder,'images/keep');assert.equal(E.P.look,l.id);
 const plan=E.makePlan();assert.equal(plan.length,E.P.count);assert.ok(allowed.has(plan.type));
 assert.ok([0,1].includes(E.P.angleSys));assert.equal(E.P.cvSnap,1);
 for(const o of plan){for(const k of ['x','y','s','rot','z'])assert.ok(Number.isFinite(o[k]),l.name+' '+k);assert.ok(o.s>0);assert.equal(Math.abs(o.rot%(E.P.projection ? 90 : E._angleStep())),0);assert.ok([...E.vertices(o)].every(Number.isFinite));}
 assert.ok(Math.max(...plan.map(o=>o.s))>Math.min(...plan.map(o=>o.s))*1.2);
 if(E.P.projection){assert.deepEqual([...new Set(plan.map(o=>o.face))].sort(),E.P.faces===1 ? ['t'] : E.P.faces===4 ? ['l','r'] : ['l','r','t']);}
}
assert.ok(delegated>=12);
for(let i=0;i<30;i++){const old=E.P.look;E.randomLook();assert.notEqual(E.P.look,old);}
assert.deepEqual(plain(E.PDefaults),factory);
// Baseline 96e7b91: all 48 Looks, all Snap modes and two consecutive plans.
// Hero Scale changes only the hero: every other image keeps the previous geometry and random stream exactly.
// 旧版 (d43ea4d まで) の 48 個の Look の配置の値 (旧版の軌跡と比べるときだけ使う)
function legacyLook(look){
 const pattern=Math.floor(look/6),v=look%6;
 return {pattern,angleSys:v%2,projection:v>=4 || v===2 ? 1 : 0,faces:v===4 ? 1 : v===2 ? 4 : 0,cvAngle:[0,90,0,-90,0,0][v],cvSnap:1,cvMirror:[0,1,2,3,0,1][v],
  cvSpread:[95,110,90,100,110,95][v],cvOffX:[-6,10,-12,8,0,5][v],cvOffY:[4,-6,6,-8,3,-3][v],depth:100,look};
}
// 旧版 (d43ea4d まで) の Look は Images ブロックの値も持っていた。旧版の軌跡と比べるときだけ、その値を重ねる
function legacyImages(look){
 const pattern=Math.floor(look/6),v=look%6;
 const palettes=[['#e8dfc8','#f9f3df','#b12820'],['#111318','#e6e0d0','#db3226'],['#f2eddf','#fffdf5','#202127'],['#163554','#f4e9cf','#e7ad26'],['#ddd4be','#f6efdf','#a93224'],['#eae5d8','#f7f3e8','#14314d']];
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
 return {count:[9,18,7,24,16,12][v]+(pattern%3)*2,size:[70,48,85,52,64,68][v],contrast:[150,240,180,65,90,130][v],aspect:[140,100,175,70,125,150][v],
  fit:v===1 || v===3 ? 1 : 0,padding:[3,6,8,2,1,4][v],mat:v===3 ? 0 : 1,frame:[1.2,0.6,0,2,0.5,1][v],bg:rgb(palettes[v][0]),paper:rgb(palettes[v][1]),frameColor:rgb(palettes[v][2])};
}
function seeded(seed, fn){
 ctx.traceSeed=seed;
 run('Math.random=()=>{traceSeed=(Math.imul(traceSeed,1664525)+1013904223)>>>0;return traceSeed/4294967296;}');
 try{return fn();}finally{run('Math.random=savedRandom');}
}
const flatOnly=[];
const traces=seeded(246813579,()=>{
 const out=[];E._imageCursor=0;E.textures=[];
 for(let look=0;look<48;look++)for(const cvSnap of [0,1,2]){
  Object.assign(E.P,plain(factory),legacyLook(look),legacyImages(look));E.P.cvSnap=cvSnap;
  for(let cycle=0;cycle<2;cycle++){const plan=E.makePlan();const t={type:plan.type,plan:plain(plan),vertices:plan.map(o=>Array.from(E.vertices(o)))};out.push(t);if(!E.P.projection)flatOnly.push(t);}
 }
 return out;
});
// Flat layouts (144 of the 288 traces) are byte-identical to the baseline; Iso traces changed on purpose (no overlap, see below).
assert.equal(flatOnly.length,144);
// Baseline captured from 3d9243e with the hero (largest image) masked out.
const heroMasked=flatOnly.map(t=>{const ss=t.plan.map(o=>o.s),big=ss.indexOf(Math.max(...ss));return {...t,plan:t.plan.map((o,i)=>i===big ? {...o,s:null} : o),vertices:t.vertices.map((v,i)=>i===big ? null : v)};});
assert.equal(hash(JSON.stringify(heroMasked)),'cf373fc96655daac27912462fbc30dec4233f1ebe239ee0d4ca2bca83fab96a6');
// Look は上のブロック (Source / Layout / Projection) だけを決める。Images ブロックの値は全 Look 共通で、切り替え・Random でも変わらない
{
 const top=new Set(E.TOP_KEYS);
 for(const look of E.LOOKS)for(const k of Object.keys(look.p))assert.ok(top.has(k),look.name+' holds only Layout / Projection keys: '+k);
 // 工場出荷の Images ブロック = 旧版の既定の Look (Three Axes) の値と同じ
 const legacy5=legacyImages(5);for(const k of Object.keys(legacy5))assert.deepEqual(plain(factory[k]),plain(legacy5[k]),'factory '+k+' unchanged');
 const imageKeys=E.SECTIONS.slice(E.TOP_GROUPS).flatMap(g=>g[1]);
 Object.assign(E.P,plain(factory),{count:31,size:111,contrast:77,aspect:66,fit:2,padding:9,mat:0,frame:5,bg:[0.1,0.2,0.3],heroScale:3.3,shapesOn:1,appear:2,timing:1});
 const before=Object.fromEntries(imageKeys.map(k=>[k,plain(E.P[k])]));
 for(const look of E.LOOKS){E.applyLook(look.id);for(const k of imageKeys)assert.deepEqual(plain(E.P[k]),before[k],look.name+' keeps '+k);}
 E.randomLook();E.randomize();E.applyLook(48);seeded(4242,()=>{for(let i=0;i<6;i++)E.makePlan();});
 for(const k of imageKeys)assert.deepEqual(plain(E.P[k]),before[k],'Look Random keeps '+k);
 Object.assign(E.P,plain(factory));
}
// 減らした Look の id は同じ構成・同じ投影の残した Look に読み替える。上書き保存は Look の値に重なり、Clear で元に戻る
{
 for(let id=0;id<48;id++){const v=id%6,l=E._lookById(id);assert.equal(l.id,Math.floor(id/6)*6+(v===2 || v>=4 ? 5 : 0),'id '+id);}
 Object.assign(E.P,plain(factory),{look:3,cvAngle:33});E._migrate();assert.equal(E.P.look,0,'removed Flat id → kept Flat');assert.equal(E.P.cvAngle,33,'saved layout values stay');
 E.P.look=46;E._migrate();assert.equal(E.P.look,47,'removed Iso id → kept Iso');
 E.P.look=48;E._migrate();assert.equal(E.P.look,48,'Random stays');
 Object.assign(E.P,plain(factory));E.applyLook(6);E.P.cvAngle=45;E.P.cvSpread=150;E.saveLook();
 assert.deepEqual(plain(E.P.lookVals[6]),{...plain(E.LOOKS.find(l=>l.id===6).p),cvAngle:45,cvSpread:150});
 E.applyLook(0);assert.notEqual(E.P.cvAngle,45);E.applyLook(6);assert.equal(E.P.cvAngle,45);assert.equal(E.P.cvSpread,150);
 E.applyLook(48);E._lastLook=0;seeded(77,()=>{for(let i=0;i<60;i++){E.makePlan();if(E._lastLook===6){assert.equal(E.P.cvAngle,45,'Random uses the saved Look');}}});
 E.applyLook(6);E.clearLook();assert.equal(E.P.lookVals[6],undefined);assert.equal(E.P.cvAngle,E.LOOKS.find(l=>l.id===6).p.cvAngle);
 E.P.look=48;E.saveLook();assert.deepEqual(plain(E.P.lookVals),{},'Random cannot be overwritten');
 Object.assign(E.P,plain(factory));
}
function sample(params={}, seed=123456789){
 Object.assign(E.P,plain(factory),params);E._imageCursor=0;
 return seeded(seed,()=>E.makePlan());
}
assert.equal(factory.heroScale,10);assert.equal(factory.heroVar,0);assert.equal(factory.appear,0);assert.equal(factory.appearTime,1);
const isoSeparate=E._isoSeparate;
for(let look=0;look<48;look++){
 E._isoSeparate=()=>{};   // Iso moves images away from the hero, so compare the raw layout here
 const base=sample(legacyLook(look));
 const twice=sample({...legacyLook(look),heroScale:20});
 E._isoSeparate=isoSeparate;
 const changed=base.map((o,i)=>o.s!==twice[i].s ? i : -1).filter(i=>i>=0);
 assert.equal(changed.length,1,'Look '+look+' only the hero changes');
 const hero=changed[0];assert.ok(Math.abs(twice[hero].s/base[hero].s-2)<1e-12);
 const rest=base.filter((o,i)=>i!==hero).map(o=>o.s).sort((a,b)=>a-b);
 assert.ok(Math.abs(base[hero].s-rest[Math.floor(rest.length/2)]*10)<1e-9,'Look '+look+' hero = median of the others × Hero Scale');
 for(let i=0;i<base.length;i++)assert.deepEqual({...plain(twice[i]),s:base[i].s},plain(base[i]));
}
// Legacy Hero Size (absolute %, default 65) converts to the multiplier: 65% → 10×.
for(const [legacy,scale] of [[65,10],[100,15.38],[10,1.54],[150,23.08]]){
 E.P.heroSize=legacy;E._migrate();assert.equal(E.P.heroScale,scale);assert.equal(E.P.heroSize,undefined);
}
E.P.heroScale=10;
{
 const off=sample({projection:0,cvSnap:0,count:24,heroVar:0.09}),neutral0=sample({projection:0,cvSnap:0,count:24});
 assert.deepEqual(plain(off),plain(neutral0),'heroVar dead zone');
 const ratios=new Set();
 for(let seed=1;seed<40;seed++){const a=sample({projection:0,cvSnap:0,count:24},seed),b=sample({projection:0,cvSnap:0,count:24,heroVar:100},seed);
  const ch=a.map((o,i)=>o.s!==b[i].s ? i : -1).filter(i=>i>=0);assert.ok(ch.length<=1,'heroVar changes only the hero');
  if(ch.length){const r=b[ch[0]].s/a[ch[0]].s;assert.ok(r>=0.5-1e-9 && r<=2+1e-9);ratios.add(r.toFixed(4));}}
 assert.ok(ratios.size>10,'heroVar varies');
}
// Entrance animations: Off (default) keeps every image and shape static; each motion ends at the identity.
{
 const id={sx:1,sy:1,ax:0,ay:0,dy:0,alpha:1};
 for(const k of ['pop','grow','fade','drop','draw','center']){const m=E._appear(k,1);assert.deepEqual([m.sx,m.sy,m.dy+0,m.alpha],[1,1,0,1],k+' ends at rest');}
 assert.deepEqual(plain(E._appear('draw',0)),{...id,sx:0,ax:-1});assert.deepEqual(plain(E._appear('center',0)),{...id,sx:0});
 {const pop=E._appear('pop',0),grow=E._appear('grow',0);assert.ok(Math.abs(pop.sx)<1e-9 && Math.abs(pop.sy)<1e-9);assert.ok(Math.abs(grow.sy)<1e-9 && grow.sx===1 && grow.ay===1);}
 assert.equal(E._appear('fade',0.3).alpha,0.3);
 const scene={plan:[{face:'t'},{face:'l'}],start:0,t:0.2};scene.plan.order=[1,0,1,0];scene.plan.shapes=[{shape:'line'},{shape:'circle'}];
 Object.assign(E.P,{timing:1,appear:0,shapesAppear:0});
 assert.equal(E._appearOf(scene,0,scene.plan[0]),null);assert.equal(E._shapeAppearOf(scene,0,scene.plan.shapes[0]),null);
 Object.assign(E.P,{appear:1,shapesAppear:1,appearTime:1,shapesAppearTime:1});
 assert.equal(E._appearOf(scene,0,scene.plan[0]).sx,E._appear('pop',0.2).sx,'Auto: floor image pops');
 assert.equal(E._appearOf(scene,1,scene.plan[1]).ay,1,'Auto: wall image grows from the bottom');
 assert.equal(E._shapeAppearOf(scene,0,scene.plan.shapes[0]).ax,-1,'Auto: line draws from one end');
 assert.equal(E._shapeAppearOf(scene,1,scene.plan.shapes[1]).sy,E._appear('pop',0.2).sy,'Auto: circle pops');
 scene.t=5;assert.equal(E._appearOf(scene,0,scene.plan[0]),null,'finished');
 Object.assign(E.P,{timing:0,noteWrite:1});scene.t=2.5;   // Place: image 0 sits at order 1 → starts at beat 2
 assert.ok(Math.abs(E._appearOf(scene,0,scene.plan[0]).sx-E._appear('pop',0.5).sx)<1e-12,'Place: each image starts when it is placed');
 Object.assign(E.P,plain(factory));
}
const neutral=sample({projection:0,cvSnap:0,count:24});
for(const key of E.VAR_KEYS){
 assert.equal(factory[key],0);
 const off=sample({projection:0,cvSnap:0,count:24,[key]:0.09});assert.deepEqual(plain(off),plain(neutral),key+' dead zone');
 const on=sample({projection:0,cvSnap:0,count:24,[key]:100});
 const values=on.map((o,i)=>key==='sizeVar' ? o.s/neutral[i].s : key==='aspectVar' ? o.aspect/(E.P.aspect/100) : key==='angleVar' ? o.rot-neutral[i].rot : o.y-neutral[i].y);
 assert.ok(new Set(values).size>20,key+' varies per image');
 for(let i=0;i<on.length;i++){
  const o=on[i],v=values[i],before=neutral[i];
  if(key==='sizeVar' || key==='aspectVar')assert.ok(v>=0.5 && v<=2);
  if(key==='angleVar')assert.ok(Math.abs(v)<=90);
  if(key==='positionVar'){assert.ok(Math.abs(v)<=0.25);assert.ok(Math.abs(o.x-before.x)<=0.25/E._aspect);}
  const expected={...plain(before)};
  for(const field of key==='sizeVar' ? ['s'] : key==='aspectVar' ? ['aspect'] : key==='angleVar' ? ['rot'] : ['x','y'])expected[field]=o[field];
  assert.deepEqual(plain(o),expected,key+' only changes its own geometry');
  assert.ok([...E.vertices(o)].every(Number.isFinite));
 }
 const edge=sample({projection:0,cvSnap:0,count:24,[key]:0.1});assert.notDeepEqual(plain(edge),plain(neutral),key+' activates at 0.1%');
}
for(const projection of [0,1])for(const angleSys of [0,1])for(const cvSnap of [0,1,2]){
 const varied=sample({projection,angleSys,cvSnap,angleVar:100});
 const step=cvSnap===2 ? 90 : angleSys ? 30 : 45;
 if(cvSnap)assert.ok(varied.every(o=>Math.abs(o.rot%step)===0),'Angle Var follows Snap in Flat and Iso');
 else assert.ok(varied.some(o=>Math.abs(o.rot%step)>0.01),'Snap Off allows free angles in Flat and Iso');
}
Object.assign(E.P,plain(factory),{sizeVar:70,aspectVar:80,angleVar:90,positionVar:60,timing:1,noteWrite:32,noteHold:32});
E.restart();const fixed=E.step({beat:0}).plan, fixedValues=plain(fixed),fixedVertices=fixed.map(o=>Array.from(E.vertices(o)));
run('Math.random=()=>{throw Error("per-frame random sample");}');
try{
 assert.equal(E.step({beat:0.01}).plan,fixed);assert.equal(E.step({beat:12}).plan,fixed);
 assert.deepEqual(plain(fixed),fixedValues);assert.deepEqual(fixed.map(o=>Array.from(E.vertices(o))),fixedVertices);
}finally{run('Math.random=savedRandom');}
const cycled=E.step({beat:64}).plan;assert.notEqual(cycled,fixed);assert.notDeepEqual(plain(cycled),fixedValues);
E.restart();assert.notEqual(E.step({beat:64}).plan,cycled);
for(const key of [...E.VAR_KEYS,'heroScale','heroVar']){const previous=E.step({beat:64}).plan;E.P[key]++;assert.notEqual(E.step({beat:64}).plan,previous,key+' invalidates a cached plan');}
const globalAdjustments=Object.fromEntries([...E.VAR_KEYS,'heroScale','heroVar'].map(k=>[k,E.P[k]]));
E.applyLook(7);for(const [k,v] of Object.entries(globalAdjustments))assert.equal(E.P[k],v,k+' persists across Looks');
E.randomLook();for(const [k,v] of Object.entries(globalAdjustments))assert.equal(E.P[k],v,k+' persists across Look random');
// 上のブロック (Source〜Projection) の Random: 配置・投影のキーだけが Look から当たり、Images 以降は引く前の値のまま。
{
 const topKeys=new Set(E.TOP_KEYS),all=Object.keys(E.PDefaults).filter(k=>k!=='depth3D');
 assert.deepEqual(plain(E.SECTIONS.flatMap(g=>g[1])).sort(),all.sort(),'SECTIONS covers every row key once');
 assert.deepEqual(plain(E.PARAM_GROUPS),plain([['Images',E.SECTIONS.slice(3,9).flatMap(g=>g[1])],['Animation',['appear','appearTime','shapesAppear','shapesAppearTime']]]));
 for(const k of ['pattern','angleSys','projection','faces','cvSnap','cvMirror','cvAngle','cvSpread','cvOffX','cvOffY','depth'])assert.ok(topKeys.has(k),k);
 for(const k of ['count','size','sizeVar','aspect','aspectVar','padding','frame','fit','mat','heroScale','heroVar','contrast','angleVar','positionVar','shapesOn','shapesColor','bg','paper','frameColor','timing','noteWrite','noteHold'])assert.ok(!topKeys.has(k),k);
 Object.assign(E.P,plain(factory),{folder:'images/keep',sizeVar:33,aspectVar:21,angleVar:44,positionVar:12,heroScale:8.8,heroVar:30,shapesOn:1,shapesDensity:50,count:5,size:99,contrast:222,aspect:111,fit:2,padding:9,mat:0,frame:7,bg:[0.1,0.2,0.3],paper:[0.4,0.5,0.6],frameColor:[0.7,0.8,0.9],timing:1,noteWrite:2,noteHold:4,look:5});
 const before=plain(E.P),seen=new Set();
 ctx.traceSeed=1000;run('Math.random=()=>{traceSeed=(Math.imul(traceSeed,1664525)+1013904223)>>>0;return traceSeed/4294967296;}');   // 60 回を 1 本の乱数列で
 for(let n=0;n<60;n++){
  const prev=E.P.look;E.randomize();
  assert.notEqual(E.P.look,prev);seen.add(E.P.look);
  const look=E._lookP(E._lookById(E.P.look));
  for(const k of Object.keys(before))if(!topKeys.has(k)&&k!=='look')assert.deepEqual(plain(E.P[k]),before[k],k+' kept by the top Random');
  for(const k of E.TOP_KEYS)if(k in look)assert.deepEqual(plain(E.P[k]),plain(look[k]),k+' taken from the Look');
 }
 run('Math.random=savedRandom');
 assert.ok(seen.size>10);
}
// 下のブロックの Random は Images 以降だけ (UI の randomizeSection が触る範囲 = ブロックの行) なので、上のキーは引かない。
// Iso: 同じ面の上で画像の範囲が重ならない (面の平面座標での回転した長方形の判定)。画面上の四角形も、面が違っても重ならない。
{
 const asp=16/9,ep=1e-9;
 const planeRect=o=>{
  const f=C._faceMat.call(E,o.face),det=f[0]*f[3]-f[2]*f[1],cx=o.x*asp,cy=o.y;
  const px=(f[3]*cx-f[2]*cy)/det,py=(-f[1]*cx+f[0]*cy)/det,h=0.42*o.s,w=h*(o.aspect ?? E.P.aspect/100),r=(o.rot||0)*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  return [[-0.5,-0.5],[0.5,-0.5],[0.5,0.5],[-0.5,0.5]].map(([u,v])=>{const x=u*w,y=v*h;return [px+x*c-y*s,py+x*s+y*c];});
 };
 const sat=(a,b)=>{for(const q of [a,b])for(let i=0;i<4;i++){const [x0,y0]=q[i],[x1,y1]=q[(i+1)%4],nx=y1-y0,ny=x0-x1;
  const pr=p=>p.map(([x,y])=>x*nx+y*ny),A=pr(a),B=pr(b);if(Math.max(...A)<=Math.min(...B)+ep||Math.max(...B)<=Math.min(...A)+ep)return false;}return true;};
 let moved=0,shrunk=0,checked=0,pairsSame=0,skipped=0,total=0;
 for(let look=0;look<48;look++)for(const extra of [{},{sizeVar:80,positionVar:60,angleVar:100,heroScale:16,heroVar:60},{size:140,count:30}])for(const faces of [null,1,2,3,4]){
  const params={...legacyLook(look),projection:1,...extra};if(faces!==null)params.faces=faces;
  E._isoSeparate=()=>{};const raw=sample(params,777+look);E._isoSeparate=isoSeparate;
  const plan=sample(params,777+look);
  assert.equal(plan.length,raw.length);
  const rects=plan.map(planeRect),polys=plan.map(o=>E._isoPoly(o,asp));skipped+=plan.filter(o=>o.skip).length;total+=plan.length;
  for(let i=0;i<plan.length;i++)for(let j=i+1;j<plan.length;j++){
   if(plan[i].skip||plan[j].skip)continue;
   if(plan[i].face===plan[j].face){pairsSame++;assert.ok(!sat(rects[i],rects[j]),'Look '+look+' same face '+plan[i].face+' overlap '+i+'/'+j);}
   assert.ok(!E._polyHit(polys[i],polys[j],0),'Look '+look+' screen overlap '+i+'/'+j);
  }
  const big=raw.reduce((b,o,i)=>o.s>raw[b].s ? i : b,0);
  assert.equal(plan[big].x,raw[big].x);assert.equal(plan[big].y,raw[big].y);assert.equal(plan[big].s,raw[big].s,'the largest image stays put');
  plan.forEach((o,i)=>{assert.ok(o.s<=raw[i].s+1e-12);assert.equal(o.face,raw[i].face);assert.equal(o.rot,raw[i].rot);assert.equal(o.tex,raw[i].tex);assert.ok([...E.vertices(o)].every(Number.isFinite));if(o.x!==raw[i].x||o.y!==raw[i].y)moved++;if(o.s!==raw[i].s)shrunk++;});
  // 大きい画像ほど手前 (z が小さい)。小さい画像が後から手前に乗ることはない
  const area=o=>{const p=E._isoPoly(o,asp);return Math.abs(p.reduce((a,[x,y],i)=>a+x*p[(i+1)%4][1]-p[(i+1)%4][0]*y,0))/2;};
  for(let i=0;i<plan.length;i++)for(let j=0;j<plan.length;j++)if(area(plan[i])>area(plan[j])*(1+1e-4))assert.ok(plan[i].z<plan[j].z,'larger images are nearer in Iso');
  assert.ok(plan.every(o=>o.z>0.34&&o.z<0.66));assert.ok(!plan[big].skip);
  // 重ならない配置はそのまま
  const rawPolys=raw.map(o=>E._isoPoly(o,asp));let free=true;
  for(let i=0;i<raw.length&&free;i++)for(let j=i+1;j<raw.length;j++)if(E._polyHit(rawPolys[i],rawPolys[j],0.006)){free=false;break;}
  if(free)raw.forEach((o,i)=>{assert.equal(plan[i].x,o.x);assert.equal(plan[i].y,o.y);assert.equal(plan[i].s,o.s);});
  checked++;
 }
 assert.ok(skipped<total*0.05,'skips are rare ('+skipped+'/'+total+')');assert.ok(moved>500,'Iso overlaps were actually resolved ('+moved+' moved)');assert.ok(pairsSame>5000);
 // 乱数の消費は変わらない (次の構図が Iso の整理の有無に左右されない)
 const stream=fn=>seeded(99,()=>{Object.assign(E.P,plain(factory),{projection:1});E._imageCursor=0;E.makePlan();return run('Math.random()');});
 E._isoSeparate=()=>{};const a=stream();E._isoSeparate=isoSeparate;assert.equal(stream(),a,'Iso separation consumes no random numbers');
 // Flat は整理を通らない
 let called=0;E._isoSeparate=function(){called++;};sample({projection:0});assert.equal(called,0);sample({projection:1});assert.equal(called,1);E._isoSeparate=isoSeparate;
}
// Random is Look 48; Pattern retains its eight existing numbers.
assert.equal(C.PATTERNS.length,8);
for(const timing of [0,1]){
 Object.assign(E.P,plain(factory),{folder:'images/keep',lookAuto:0,timing,noteWrite:0.5,noteHold:2,sizeVar:40,heroScale:7.2});
 E.applyLook(48);E._lastLook=5;
 seeded(5353,()=>{
  const seen=new Set();let beat=0,last=E._lastLook;
  for(let cycle=0;cycle<400;cycle++){
   const scene=E.step({beat});assert.equal(E.P.look,48);assert.notEqual(E._lastLook,last);last=E._lastLook;seen.add(last);
   assert.equal(E.P.folder,'images/keep');assert.equal(E.P.timing,timing);assert.equal(E.P.noteWrite,0.5);assert.equal(E.P.noteHold,2);
   assert.equal(E.P.sizeVar,40);assert.equal(E.P.heroScale,7.2);
   const lp=E._lookP(E._lookById(last));assert.deepEqual(Object.fromEntries(Object.keys(lp).map(k=>[k,plain(E.P[k])])),plain(lp));
   assert.equal(E.step({beat:beat+0.1}).plan,scene.plan,'Random Look does not invalidate itself next frame');
   beat+=(timing ? 0.5 : 0.5*scene.plan.length)+2;
  }
  assert.equal(seen.size,16);
 });
}
Object.assign(E.P,{lookAuto:1,lookEvery:0.5,timing:1,noteWrite:32,noteHold:0});E.restart();E.step({beat:0});
for(let beat=0.5;beat<5;beat+=0.5){const last=E._lastLook;E.step({beat});assert.equal(E.P.look,48);assert.notEqual(E._lastLook,last);const plan=E._states.A.plan;assert.equal(E.step({beat:beat+0.1}).plan,plan);}
E.P.lookAuto=0;E.restart();const randomA=E.step({slot:'A',beat:0}).plan,randomB=E.step({slot:'B',beat:0}).plan;
for(let beat=0.1;beat<1;beat+=0.1){assert.equal(E.step({slot:'A',beat}).plan,randomA);assert.equal(E.step({slot:'B',beat}).plan,randomB);}
E.P.sizeVar=57;assert.notEqual(E.step({slot:'A',beat:1}).plan,randomA);assert.notEqual(E.step({slot:'B',beat:1}).plan,randomB);
// Shapes reuse the layout axis and projection, without modifying image geometry.
assert.equal(factory.shapesOn,0);
for(const projection of [0,1])for(const cvSnap of [0,1,2]){
 const off=sample({projection,cvSnap}),on=sample({projection,cvSnap,shapesOn:1,shapesDensity:100});
 assert.deepEqual(plain(on),plain(off));assert.equal(off.shapes,undefined);assert.equal(on.shapes.length,25);
 assert.deepEqual([...new Set(on.shapes.map(o=>o.shape))],['band','line','bar','circle','arc','dot']);
 for(const o of on.shapes){
  assert.ok([...E.vertices(o)].every(Number.isFinite));assert.ok(o.z>Math.max(...on.map(i=>i.z)));
  if(cvSnap)assert.equal(Math.abs(o.rot%(cvSnap===2 ? 90 : E._angleStep())),0);
  assert.ok(on.some(i=>i.face===o.face));
 }
}
for(const key of ['shapesAmount','shapesDensity'])assert.equal(sample({shapesOn:1,[key]:0.09}).shapes,undefined,key+' dead zone');
// 構成主義の図形: 組・軸・刻み・前後
for(const [set,kinds] of [[1,['band','bar','triangle','circle','arc','line']],[2,['band','line','bar']],[3,['circle','arc','dot']],[4,['triangle']]]){
 const on=sample({shapesOn:1,shapesDensity:100,shapesSet:set});
 assert.deepEqual([...new Set(on.shapes.map(o=>o.shape))].sort(),[...kinds].sort(),'set '+set);
 assert.ok(on.shapes.every(o=>[...E.vertices(o)].every(Number.isFinite)));
}
for(const [shapesSnap,step] of [[1,15],[2,45],[3,90]])for(const o of sample({shapesOn:1,shapesDensity:100,shapesSnap,shapesAngleVar:80,cvSnap:0}).shapes)assert.equal(Math.abs(o.rot%step),0,'shape snap '+step);
assert.ok(sample({shapesOn:1,shapesDensity:100,shapesPlace:2,shapesSnap:3,cvAngle:30}).shapes.every(o=>Math.abs(o.rot%90)===0));
assert.ok(sample({shapesOn:1,shapesDensity:100,shapesLayer:1}).shapes.every(o=>o.z<Math.min(...sample({shapesOn:1}).map(i=>i.z))+0.0));
assert.equal(sample({shapesOn:1,shapesDensity:100,shapesAngleVar:0.09}).shapes.length,25,'angle var dead zone is a no-op');
Object.assign(E.P,plain(factory),{shapesOn:1,count:3,timing:0,noteWrite:0.5,noteHold:2});E.restart();
const shapeScene=E.step({beat:0}), shapePlan=shapeScene.plan;
assert.equal(shapeScene.visible,0);assert.equal(shapeScene.visibleShapes,0);
assert.equal(E.step({beat:0.5}).visibleShapes,1);assert.equal(shapeScene.visible,0);
assert.equal(E.step({beat:1}).visible,1);assert.equal(shapeScene.visibleShapes,1);
const shapeDuration=shapePlan.order.length*0.5+2;
assert.equal(E.step({beat:shapeDuration-0.1}).visibleShapes,shapePlan.shapes.length);
assert.equal(shapeScene.visible,3);assert.equal(E.step({beat:shapeDuration}).visibleShapes,0);
assert.notEqual(E._states.A.plan,shapePlan);
E.P.timing=1;E.restart();assert.equal(E.step({beat:0}).visibleShapes,E._states.A.plan.shapes.length);
E.clear();assert.equal(E.step({beat:0}).visibleShapes,0);assert.equal(E._states.A.visible,0);
assert.ok(E.step({beat:0.5}).visibleShapes>0);
Object.assign(E.P,plain(factory),{count:3,timing:0,noteWrite:0.5,noteHold:2,lookAuto:0});E.restart();App.beatMode='beat';
assert.equal(E.step({beat:0}).visible,0);assert.equal(E.step({beat:0.49}).visible,0);assert.equal(E.step({beat:0.5}).visible,1);assert.equal(E.step({beat:1.5}).visible,3);
const plan=E.step({beat:3.49}).plan;assert.equal(E.step({beat:3.5}).visible,0);assert.notEqual(E._states.A.plan,plan);
E.P.timing=1;E.restart();assert.equal(E.step({beat:0}).visible,3);const redraw=E._states.A.plan;E.step({beat:2.5});assert.notEqual(E._states.A.plan,redraw);
E.clear();assert.equal(E.step({beat:0}).visible,0);assert.equal(E.step({beat:0.5}).visible,3,'C also clears Redraw until the next write interval');
App.beatMode='drone';BPM.bpm=120;assert.equal(E._time(999,1),6);BPM.bpm=60;assert.equal(E._time(999,1),3);
E.P.timing=0;E.P.noteWrite=1;E.restart();E.step({clock:0});assert.equal(E.step({clock:1/3}).visible,1);
E.restart();assert.equal(Object.keys(E._states).length,0);assert.equal(E.step({clock:1/3}).visible,0);
App.beatMode='beat';E.P.lookAuto=1;E.P.lookEvery=0.5;E.restart();E.step({beat:0});const oldLook=E.P.look;E.step({beat:0.5});assert.notEqual(E.P.look,oldLook);const autoLook=E.P.look;E.step({beat:0.6});assert.equal(E.P.look,autoLook);E.step({beat:1});assert.notEqual(E.P.look,autoLook);
assert.equal(E._dz(0.09),0);assert.equal(E._dz(-0.09),0);assert.ok(E._dz(0.1)>0);
E.P.folder='images/saved';E.P.noteWrite=0.125;E.P.size=78.123;App.saveEngineDefault('imgconstruct');E.P.size=9;App.resetEngineDefault('imgconstruct');assert.equal(E.P.size,78.12);assert.equal(E.P.noteWrite,0.125);assert.equal(E.P.folder,'images/saved');
App._restoreModeStates({imgconstruct:{folder:'images/restored',size:43,noteWrite:0.25}});assert.equal(E.P.folder,'images/restored');assert.equal(E.P.size,43);
assert.deepEqual(App.bgTarget('A').get(),E.P.bg);
assert.ok(App.modeKinds.includes('imgconstruct'));assert.ok(App.modeStateKinds.includes('imgconstruct'));assert.equal(App._engineP('imgconstruct'),E.P);assert.equal(GL.KIND_DEPTH.imgconstruct(),E);assert.ok(GL.MATTE_KINDS.includes('imgconstruct'));assert.equal(BShift.bases.imgconstruct,E);
assert.ok(BShift.templates.imgconstruct);assert.deepEqual(plain(BShift.templates.imgconstruct.PDefaults),factory);
for(const action of ['save','reset','rand'])assert.match(html,new RegExp('class="'+action+'DefBtn" data-kind="imgconstruct"'));
assert.match(app,/kind === 'imgconstruct'\)\{ ImageConstruct.randomize\(\)/);
assert.match(app,/ImageConstruct.restart\(\)/);assert.match(app,/BShift.instances.imgconstruct.clear\(\)/);
assert.match(app,/imgconstruct:.*ImageConstruct.P/);assert.match(app,/p.kind === 'imgconstruct'/);assert.match(app,/slot.kind === 'imgconstruct'/);
assert.match(app,/p.sid = 'C' \+ String\(mn\)/);assert.doesNotMatch(read('shaders/sids.json'),/Image Construct/);
// UI sliders are ordinary engine controls, so they use the common MIDI and HUD path.
const panel=new Element();panel.id='imgconstructParams';elements.set('#imgconstructParams',panel);
const side=new Element();side.id='side';side.appendChild(panel);elements.set('#side',side);
UI.refreshImageConstructParams();UI._midiAutoTag();
const ranges=panel.querySelectorAll('input[type=range], input[type=checkbox]');const size=ranges.find(el=>el.parentElement.dataset.pkey==='size');
assert.equal(size.dataset.midiKey,'*:dom~imgconstructParams~Size');assert.equal(MIDI._paramLabel('dom~imgconstructParams~Size'),'Size');
elements.set('[data-midi-key="'+size.dataset.midiKey+'"]',size);MIDI._continuousValue=(_,v)=>v;MIDI._applyMapping('*','dom~imgconstructParams~Size','cc:1',64,true);assert.ok(E.P.size>100);assert.equal(size._paramDisplay(),E.P.size);
assert.equal(size.parentElement.children.at(-1).textContent,App.effDisplay(E.P.size,run('ParamValues').ratio));assert.match(size.parentElement.children.at(-1).textContent,/^\d+\.\d\d%$/,'Size stays in %');
const groupTitles=panel.children.filter(el=>el.tagName==='H4').map(el=>el.textContent);
assert.deepEqual(groupTitles,['Source','Layout','Projection','Images','Hero','Variation','Shapes','Color','Timing','Animation']);
assert.equal(panel.children.filter(el=>el.tagName==='HR').length,9);
const rowFor=key=>panel.children.find(el=>el.dataset.pkey===key);
const lookSelect=rowFor('look').children[1];assert.equal(lookSelect.children.length,17);assert.equal(lookSelect.children.at(-1).value,'48');assert.equal(lookSelect.children.at(-1).textContent,'Random');
assert.deepEqual(rowFor('pattern').children[1].children.map(el=>el.value),['0','1','2','3','4','5','6','7']);
const newKeys=Object.keys(E.IMAGE_DEFAULTS),percentKeys=[...E.VAR_KEYS,'heroVar','shapesAmount','shapesDensity'];
for(const key of percentKeys){   // 度合いは 0.0〜1.0 (内部は 0〜100)
 const row=rowFor(key),el=row.children[1],label=row.children[0].textContent;
 assert.equal(el.step,0.01);assert.equal(el.min,0);assert.equal(el.max,1);
 assert.equal(el.dataset.midiKey,'*:dom~imgconstructParams~'+label.replaceAll(' ','_'));
 elements.set('[data-midi-key="'+el.dataset.midiKey+'"]',el);
 MIDI._applyMapping('*',el.dataset.midiKey.slice(2),'cc:2',63,true);
 assert.ok(Math.abs(el._paramDisplay()-E.P[key]/100)<1e-3);assert.doesNotMatch(row.children.at(-1).textContent,/%/);
 run('ParamValues').enter(el,0.2346);
 assert.equal(E.P[key],23);assert.equal(row.children.at(-1).textContent,'0.23');
}
const shapesToggle=rowFor('shapesOn').children[1];assert.equal(shapesToggle.type,'checkbox');assert.ok(shapesToggle.dataset.midiKey);
{ const row=rowFor('cvOffX'),el=row.children[1];assert.equal(el.min,-1);assert.equal(el.max,1);
 el.value=-1;el.dispatchEvent(new Event('input'));assert.equal(E.P.cvOffX,-100);el.value=0;el.dispatchEvent(new Event('input'));assert.equal(E.P.cvOffX,0);assert.equal(row.children.at(-1).textContent,'0.00');
 E.P.cvOffX=-6;UI.refreshImageConstructParams();UI._midiAutoTag();assert.equal(E.P.cvOffX,-6);assert.equal(rowFor('cvOffX').children.at(-1).textContent,'-0.06'); }
{ // Line Width = 0.0〜1.0 (内部は 0.1〜4)、拍数 = 候補だけを選ぶ index スライダー。保存値は書き換えない
 const PV=run('ParamValues');
 const w0=rowFor('shapesWidth').children[1];assert.equal(w0.min,0);assert.equal(w0.max,1);assert.equal(w0.step,0.01);
 E.P.shapesWidth=0.6;UI.refreshImageConstructParams();
 const r2=rowFor('shapesWidth'),e2=r2.children[1];assert.equal(E.P.shapesWidth,0.6);assert.equal(r2.children.at(-1).textContent,'0.13');
 e2.value=0;e2.dispatchEvent(new Event('input'));assert.equal(E.P.shapesWidth,0.1);assert.equal(r2.children.at(-1).textContent,'0.00');
 e2.value=1;e2.dispatchEvent(new Event('input'));assert.equal(E.P.shapesWidth,4);assert.equal(r2.children.at(-1).textContent,'1.00');
 PV.enter(e2,0.5);assert.equal(E.P.shapesWidth,2.05);assert.equal(e2._paramDisplay(),0.5);
 for(const key of ['appearTime','shapesAppearTime']){
  E.P[key]=0.37;UI.refreshImageConstructParams();
  const r=rowFor(key),b=r.children[1];assert.equal(E.P[key],0.37);assert.equal(r.children.at(-1).textContent,'0.37');
  b.value=0;b.dispatchEvent(new Event('input'));assert.equal(E.P[key],0.25);assert.equal(r.children.at(-1).textContent,'1/4');
  b.value=1;b.dispatchEvent(new Event('input'));assert.equal(E.P[key],0.5);assert.equal(r.children.at(-1).textContent,'1/2');
  b.value=5;b.dispatchEvent(new Event('input'));assert.equal(E.P[key],4);assert.equal(r.children.at(-1).textContent,'4');
  assert.equal(b.max,7);assert.equal(b.step,1);
 }
}
shapesToggle.checked=true;shapesToggle.dispatchEvent(new Event('change'));assert.equal(E.P.shapesOn,1);
// Install the actual delegated Save/Reset/Random handler without booting the application.
const section=new Element();section.className='section';section.appendChild(panel);side.appendChild(section);
const actions=app.match(/    const side = \$\('#side'\);\n    if\(side && !side\._saveDefBound\)\{[\s\S]*?      \}, true\);\n    \}/);
assert.ok(actions);run('(function(){'+actions[0]+'}).call(UI)');
const press=action=>{const b=new Element('button');b.className=action+'DefBtn';b.dataset.kind='imgconstruct';section.appendChild(b);side.dispatchEvent({type:'click',target:b,preventDefault(){},stopPropagation(){}});};
Object.assign(E.P,{look:48,sizeVar:27.777,aspectVar:43,angleVar:64,positionVar:19,heroScale:7.7,heroVar:12,shapesOn:1,shapesAmount:81,shapesDensity:60,shapesWidth:0.77,shapesColor:2});
press('save');const savedAdjustments=plain(E.P);assert.equal(E.P.sizeVar,27.78);assert.equal(JSON.parse(storage.get('vj.def.imgconstruct')).look,48);
for(const key of newKeys)assert.equal(JSON.parse(storage.get('vj.def.imgconstruct'))[key],E.P[key]);
Object.assign(E.P,plain(factory));press('reset');for(const key of [...newKeys,'look'])assert.equal(E.P[key],savedAdjustments[key]);
const beforeSectionRandom=plain(E.P);press('rand');assert.notEqual(E.P.look,48);
for(const key of Object.keys(beforeSectionRandom))if(!E.TOP_KEYS.includes(key)&&key!=='look')assert.deepEqual(plain(E.P[key]),beforeSectionRandom[key],key+' kept by the header Random');
// 2 ブロック (実際の engineBlocks): 上 = Source / Layout / Projection、下 = 見出し Images (Images / Hero / Variation / Shapes / Color / Timing)。
{
 UI.bindEngineHints=realBindHints;UI._initParamTip=()=>{};section.className='section imgconstruct-mode';
 UI.refreshImageConstructParams();
 const blocks=side.children.filter(el=>el.classList.contains('vj-block'));assert.equal(blocks.length,2);
 const block=blocks[0],lower=block.children[1];
 assert.deepEqual(blocks[1].children[1].querySelectorAll('[data-pkey]').map(x=>x.dataset.pkey),['appear','appearTime','shapesAppear','shapesAppearTime'],'Animation block');
 assert.deepEqual(lower.children.filter(el=>el.tagName==='H4').map(el=>el.textContent),['Images','Hero','Variation','Shapes','Color','Timing']);
 assert.equal(lower.children.filter(el=>el.tagName==='HR').length,5);
 assert.deepEqual(panel.children.filter(el=>el.tagName==='H4').map(el=>el.textContent),['Source','Layout','Projection']);
 assert.equal(panel.children.filter(el=>el.tagName==='HR').length,2);
 const keysOf=el=>el.querySelectorAll('[data-pkey]').map(x=>x.dataset.pkey);
 assert.deepEqual(keysOf(panel),plain(E.TOP_KEYS));assert.deepEqual(keysOf(lower),plain(E.PARAM_GROUPS[0][1]));
 // Install the block's own buttons (the handler reads data-kind and the block's rows).
 const press2=(action,sec)=>{const b=new Element('button');b.className=action+'DefBtn';b.dataset.kind='block:imgconstruct:Images';sec.appendChild(b);side.dispatchEvent({type:'click',target:b,preventDefault(){},stopPropagation(){}});};
 const top=E.TOP_KEYS,low=E.PARAM_GROUPS[0][1];
 // Save / Reset cover the block's own keys only.
 Object.assign(E.P,plain(factory),{folder:'images/keep',look:5});
 storage.set('vj.def.imgconstruct',JSON.stringify(plain(factory)));
 Object.assign(E.P,{count:20,size:111,heroScale:7.7,sizeVar:22,shapesOn:1,timing:1,noteWrite:2,pattern:6,cvOffX:9,projection:0,depth:50,bg:[0.2,0.3,0.4]});
 const live=plain(E.P);press2('save',block);
 const saved=JSON.parse(storage.get('vj.def.imgconstruct'));
 for(const k of ['count','size','heroScale','sizeVar','shapesOn','timing','noteWrite','bg'])assert.deepEqual(saved[k],live[k],k+' saved with the block');
 for(const k of ['pattern','cvOffX','projection','depth'])assert.deepEqual(saved[k],factory[k],k+' (top block) not saved by the Images block');
 Object.assign(E.P,{count:3,size:9,heroScale:1.2,pattern:1,cvOffX:-30,projection:1,depth:150});
 press2('reset',block);
 for(const k of ['count','size','heroScale','sizeVar','shapesOn','timing','noteWrite','bg'])assert.deepEqual(plain(E.P[k]),saved[k],k+' reset by the block');
 for(const [k,v] of Object.entries({pattern:1,cvOffX:-30,projection:1,depth:150}))assert.equal(E.P[k],v,k+' (top block) not reset by the Images block');
 // 下のブロックの Random: Images 以降のスライダーだけを引き、Source〜Projection は変えない。
 Object.assign(E.P,plain(factory),{folder:'images/keep',look:5,pattern:3,cvAngle:40,projection:1,faces:4,depth:70,cvSpread:130});
 const beforeLower=plain(E.P);seeded(2468,()=>press2('rand',block));
 for(const k of top)assert.deepEqual(plain(E.P[k]),beforeLower[k],k+' kept by the Images Random');
 const changed=low.filter(k=>JSON.stringify(E.P[k])!==JSON.stringify(beforeLower[k]));
 for(const k of ['count','size','sizeVar','aspect','padding','frame','heroScale','heroVar','contrast','angleVar','positionVar','shapesAmount','shapesDensity','shapesWidth'])assert.ok(changed.includes(k),k+' drawn by the Images Random');
 for(const k of ['fit','mat','timing','noteWrite','noteHold','shapesOn','shapesColor','bg','paper','frameColor'])assert.deepEqual(plain(E.P[k]),beforeLower[k],k+' not touched (selects and colors keep their values)');
 // 上のブロック (見出し) の Random は、下のキーを変えない。
 const beforeTop=plain(E.P);press('rand');   // 見出しのボタン (data-kind="imgconstruct")
 for(const k of low)assert.deepEqual(plain(E.P[k]),beforeTop[k],k+' kept by the Source-Projection Random');
 assert.notEqual(E.P.look,beforeTop.look);
}
// Old defaults and states cannot inherit live variation, a previous hero size or enabled shapes.
storage.set('vj.def.imgconstruct',JSON.stringify({folder:'images/legacy',size:44,look:8}));
App.applyEngineDefault('imgconstruct');for(const key of newKeys)assert.equal(E.P[key],factory[key]);assert.equal(E.P.look,8);assert.equal(E.P.size,44);
Object.assign(E.P,savedAdjustments);App._restoreModeStates({imgconstruct:{size:55,look:3}},{resetMissingDefaults:true});
for(const key of newKeys)assert.equal(E.P[key],factory[key]);assert.equal(E.P.size,55);assert.equal(E.P.look,3);
Object.assign(E.P,savedAdjustments);App._restoreModeStates({imgconstruct:{size:66}});
for(const key of newKeys)assert.equal(E.P[key],factory[key]);assert.equal(E.P.size,66);
Object.assign(E.P,savedAdjustments);for(const key of newKeys)delete E.P[key];
assert.ok(E.makePlan().every(o=>Number.isFinite(o.s)));Object.assign(E.P,plain(factory));
// Real preset serialization, Undo/Redo and state application; isolate unrelated modes in snapshots.
assert.deepEqual(plain(App._collectState().imgconstruct),plain(E.P));
const collectState=App._collectState;App._collectState=()=>({imgconstruct:E.P});
UI.refreshOverlay=()=>{};UI.refreshManga=()=>{};UI.refreshSlot=()=>{};
App._undoStack=[];App._redoStack=[];App._undoLast=null;App._undoCommit(true);
Object.assign(E.P,savedAdjustments);App._undoCommit(true);App.undo();for(const key of newKeys)assert.equal(E.P[key],factory[key]);
App.redo();for(const key of [...newKeys,'look'])assert.equal(E.P[key],savedAdjustments[key]);
const savedPreset=App._capturePresetState();Object.assign(E.P,plain(factory));App._applyState(savedPreset,{instantPost:true});
for(const key of [...newKeys,'look'])assert.equal(E.P[key],savedAdjustments[key]);
App._collectState=collectState;
// Every new help entry has an English translation.
const lang=vm.createContext({document:{documentElement:{},dispatchEvent(){}},navigator:{language:'en'},window:{},localStorage:{getItem:()=>null},CustomEvent:class{}});
vm.runInContext(read('i18n.js'),lang);
for(const key of [...newKeys,'look'])assert.notEqual(lang.window.I18n.t(E.PARAM_HELP[key]),E.PARAM_HELP[key],key+' English help');
// Folder API / encoded file names / drop URLs / default resolution / stale async loads.
(async()=>{
 const IM=run('ImageMode');IM.loadFolderIndex=async()=>IM.folders;
 let fallbackReads=0;ctx.fetch=async()=>{fallbackReads++;return {ok:true,json:async()=>['fallback.png']};};
 E.gl=gl;E.P.folder='images/photo';E._indexReady=false;IM.folders=[];E._syncFolder();await E.loadFolders();await new Promise(setImmediate);assert.equal(fallbackReads,1);assert.equal(E.textures.length,1,'saved fallback folder resolves after async index');
 ctx.fetch=async()=>({ok:true,json:async()=>[]});
 IM.folders=[{dir:'images/solo.png',single:true},{name:'Test',dir:'images/日本 # % &',images:['a #%.png','b.png']}];
 E.P.folder='';E.gl=gl;await E.loadFolders();await new Promise(setImmediate);
 assert.equal(E.P.folder,IM.folders[1].dir);assert.equal(E._urls[0],'images/%E6%97%A5%E6%9C%AC%20%23%20%25%20%26/a%20%23%25.png');assert.equal(E.textures.length,2);
 IM.folders.unshift({dir:'(drop)1',images:['memory.png'],_urls:['blob:session-image']});E.P.folder='(drop)1';E._syncFolder();await new Promise(setImmediate);assert.equal(E._urls[0],'blob:session-image');assert.equal(E.textures.length,1);
 IM.folders.shift();E._syncFolder();assert.equal(E.textures.length,0);assert.equal(E._urls.length,0);
 E.P.folder='';IM.folders=[];await E.loadFolders();await new Promise(setImmediate);assert.equal(E.P.folder,'images/photo');
 E.P.folder='images/restored';IM.folders=[{dir:'images/restored',images:['saved.png']}];await E.loadFolders();await new Promise(setImmediate);assert.equal(E.P.folder,'images/restored');
 E._urls=Array.from({length:80},(_,i)=>'memory:'+i);pending=[];autoImages=false;const loading=E._loadPool();assert.equal(pending.length,3,'only three decodes in flight');
 const token=E._loadToken;E._urls=['memory:new'];const fresh=E._loadPool();assert.ok(E._loadToken>token);const obsolete=pending.slice(0,3);for(const img of obsolete)img.onload();pending[3].onload();await Promise.all([loading,fresh]);assert.equal(E.textures.length,1);
 autoImages=true;E._urls=Array.from({length:100},(_,i)=>'memory:'+i);calls.length=0;uploadSizes.length=0;await E._loadPool();assert.equal(E.textures.length,48);
 const uploads=calls.filter(c=>c[0]==='texImage2D');assert.equal(uploads.length,48);assert.ok(uploadSizes.reduce((sum,[w,h])=>sum+w*h,0)<=16e6);assert.ok(uploadSizes.every(([w,h])=>Math.max(w,h)<=1024));
 // Fixed Look (not Random: a Random Look would replace count each cycle) and a seeded layout, so the 4 × 12 cycle is deterministic.
 Object.assign(E.P,plain(factory),{look:5,count:12});E._imageCursor=0;const seen=new Set();seeded(97531,()=>{for(let i=0;i<4;i++){const plan=E.makePlan();assert.equal(plan.length,12);for(const o of plan)seen.add(o.tex);}});assert.equal(seen.size,48,'all resident images are used across cycles');
 // No real images are written: FakeImage and canvas stubs exist only in this process.
 Object.assign(E.P,plain(factory),{folder:'images/restored',lookAuto:0,timing:1,mat:0});E._syncFolder=()=>{};
 E.initialized=false;E.loadFolders=async()=>{};assert.equal(E.init(gl),true);
 E.textures=[{tex:{},aspect:1.5}];let projections=0,keep=false;
 GL.osProj=m=>{projections++;return m;};GL.kindKeepsDepth=()=>keep;
 calls.length=0;E.render({fbo:{},w:800,h:600,slot:'B',beat:0,clock:0,opaque:true});
 assert.deepEqual(calls.find(c=>c[0]==='clearColor').slice(1),[0,0,0,0]);assert.ok(calls.some(c=>c[0]==='blendFuncSeparate'));assert.ok(calls.some(c=>c[0]==='copyTexSubImage2D'));assert.equal(E.depthInfo.linear,true);assert.equal(projections,1);
 assert.ok(calls.some(c=>c[0]==='drawArrays' && c[3]===6));assert.match(E.FS,/ink\.a/);assert.doesNotMatch(E.FS,/chroma|dot\(.*rgb/);
 keep=true;calls.length=0;E.render({fbo:{},w:800,h:600,slot:'A',beat:1,clock:1});assert.equal(calls.find(c=>c[0]==='clearColor').at(-1),1);assert.ok(!calls.some(c=>c[0]==='framebufferRenderbuffer'),'shared depth attachment preserved');
 calls.length=0;E.render({fbo:{},w:800,h:600,slot:'A',beat:2,clock:2,opaque:false});assert.equal(calls.find(c=>c[0]==='clearColor').at(-1),0);
 GL._osCur={bw:1600,bh:900};E.render({fbo:{},w:2400,h:1800,slot:'A',beat:3,clock:3});assert.equal(E._aspect,16/9);GL._osCur=null;
 // Shape quads share true depth/overscan, use one bounded draw, and normalize B alpha even with paper mats.
 Object.assign(E.P,plain(factory),{shapesOn:1,shapesDensity:100,shapesAmount:75,aspectVar:100,timing:1,noteWrite:32,noteHold:0,mat:1});E.restart();
 GL._osCur={bw:1600,bh:900};calls.length=0;
 E.render({fbo:{},w:2400,h:1800,slot:'B',beat:0,clock:0});
 const shapeRenderPlan=E._states.B.plan;
 assert.equal(E._aspect,16/9);assert.equal(shapeRenderPlan.shapes.length,25);
 const batch=calls.find(c=>c[0]==='bufferData' && ArrayBuffer.isView(c[2]));
 assert.ok(batch);assert.equal(batch[2].byteLength,6600);
 assert.ok([...batch[2]].every(Number.isFinite));
 assert.equal(calls.filter(c=>c[0]==='drawArrays' && c[3]===150).length,1);
 assert.equal(calls.filter(c=>c[0]==='drawArrays' && c[3]===6).length,shapeRenderPlan.length);
 assert.ok(calls.some(c=>c[0]==='copyTexSubImage2D'),'partial shape alpha is normalized even with mat=1');
 assert.deepEqual(calls.filter(c=>c[0]==='uniform1f' && c[1]==='uAspect').map(c=>c[2]),Array.from(shapeRenderPlan,o=>o.aspect));
 assert.ok(calls.some(c=>c[0]==='vertexAttrib2f' && c[1]===2 && c[2]===0),'image quads reset the shape attribute');
 calls.length=0;E.render({fbo:{},w:2400,h:1800,slot:'B',beat:0.1,clock:0.1});
 assert.equal(E._states.B.plan,shapeRenderPlan);assert.ok(!calls.some(c=>c[0]==='bufferData'),'shape batch reused between frames');
 E.P.shapesColor=0;calls.length=0;E.render({fbo:{},w:2400,h:1800,slot:'B',beat:0.2,clock:0.2});
 const inkBatch=calls.find(c=>c[0]==='bufferData');for(let i=0;i<inkBatch[2].length;i+=11)assert.deepEqual(Array.from(inkBatch[2].slice(i+7,i+10)),[0,0,0]);
 E.P.shapesOn=0;calls.length=0;E.render({fbo:{},w:2400,h:1800,slot:'B',beat:0.3,clock:0.3});
 assert.ok(!calls.some(c=>c[0]==='bufferData' || c[0]==='copyTexSubImage2D'));assert.equal(E._states.B.visibleShapes,0);GL._osCur=null;
 // Actual B Beat Shift instance creation and parameter synchronization, with media loading stubbed.
 Object.assign(E.P,savedAdjustments,{look:48,lookAuto:0,timing:1,noteWrite:1,noteHold:0});
 const loadB=BShift.templates.imgconstruct.loadFolders;BShift.templates.imgconstruct.loadFolders=async()=>{};
 App.slotBOffsetBeats=1;const b=BShift.engine('imgconstruct','B');BShift.templates.imgconstruct.loadFolders=loadB;
 assert.notEqual(b,E);assert.notEqual(b.P,E.P);assert.notEqual(b._states,E._states);
 for(const key of [...newKeys,'look'])assert.equal(b.P[key],E.P[key]);
 const baseParams=plain(E.P),bs=b.step({slot:'B',beat:0}),bLook=b._lastLook;
 assert.ok(bs.plan.shapes.length>0);assert.equal(b.P.look,48);assert.equal(b.step({slot:'B',beat:0.1}).plan,bs.plan);
 b.step({slot:'B',beat:1});assert.notEqual(b._lastLook,bLook);assert.equal(b.P.look,48);assert.deepEqual(plain(E.P),baseParams);
 E.P.positionVar=98;BShift.engine('imgconstruct','B');assert.equal(b.P.positionVar,98);assert.equal(Object.keys(b._states).length,0);
 b.clear();assert.equal(b.step({slot:'B',beat:0}).visibleShapes,0);assert.equal(b._states.B.visible,0);App.slotBOffsetBeats=0;
 // Real loadPreset branch, with non-rendering surrounding app services stubbed.
 GL.forceRenderOnce=()=>{};GL.startPresetTrans=()=>{};GL._resizeSlotBuffers=()=>{};run('Overlay.clear=()=>{}');
 const presets=run('PRESETS');const idx=presets.push({name:'Image Construct test',kind:'imgconstruct',src:'',ch:[]})-1;
 App.loadPreset(idx,'A',{skipEngineDefault:true});assert.equal(GL.slots.A.kind,'imgconstruct');assert.equal(GL.slots.A.format,'imgconstruct');assert.equal(GL.slots.A.ready,true);
 assert.deepEqual(plain(E.PDefaults),factory);
 console.log('PASS: 288 legacy traces, 48 smaller heroes, 4 stable variations/Snap/dead zone, Look Random cycles/Auto, Shapes pacing/batched alpha/depth/overscan, 10 UI groups in 3 blocks, Iso no-overlap, Save/Reset/Random/old presets/Undo/MIDI/i18n/B Shift, folder/drop/races/budgets');
})().catch(e=>{console.error(e);process.exitCode=1;});
