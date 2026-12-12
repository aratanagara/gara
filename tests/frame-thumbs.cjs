'use strict';
// Real DOM / state routes. JSDOM_PATH may point at a temporary install; no browser or network.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {JSDOM} = require(process.env.JSDOM_PATH || 'jsdom');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const dom = new JSDOM(html, {url:'http://localhost/', runScripts:'outside-only'}), w = dom.window, doc = w.document;
w.matchMedia = ()=>({matches:false, addEventListener(){}});
w.requestAnimationFrame = ()=>1; w.setTimeout = ()=>1; w.setInterval = ()=>1;
w.HTMLCanvasElement.prototype.getContext = ()=>({measureText:s=>({width:String(s).length*8}), clearRect(){}, fillRect(){}, drawImage(){}});
w.HTMLElement.prototype.scrollIntoView = ()=>{};
w.CSS = {escape:s=>s}; w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
const docAdd = doc.addEventListener.bind(doc), winAdd = w.addEventListener.bind(w);
doc.addEventListener = (t,...a)=>{ if(t !== 'DOMContentLoaded') docAdd(t,...a); };
w.addEventListener = (t,...a)=>{ if(!['load','DOMContentLoaded'].includes(t)) winAdd(t,...a); };
w.I18n = {t:s=>s, bind:(el,s,key)=>{el[key || 'textContent']=s;return el;}};
w.VJIcon = {set(){}, scan(){}};
w.PRESETS = [];
const ctx = dom.getInternalVMContext(), run = s=>vm.runInContext(s,ctx);
for(const f of ['presetid.js','mode/texts.js','mode/sym/symtype.js','mode/beatshift.js','app.js','mode/frame-controls.js'])
  run(fs.readFileSync(path.join(root,f),'utf8'));
const {App,UI,GL,MIDI,FrameControls,STK} = run('({App,UI,GL,MIDI,FrameControls,STK:SymTypeKinds})');
run('toast=()=>{}; MIDI.armPickup=()=>{}; MIDI.syncLeds=()=>{}; MIDI.refreshLeds=()=>{};');
for(const k of ['refreshAll','refreshOverlay','refreshSlot','refreshBPM','refreshMix']) UI[k]=()=>{};
GL.forceRenderOnce=()=>{}; App.precompileState=()=>{}; App.uploadDefs=()=>{};
App._beginPresetBackground=()=>{}; // GPU background capture is outside this DOM fixture.
UI.refreshAll=()=>UI.refreshPost(); // Keep the real preset-to-Frame UI refresh route.
UI._deferPanelRefresh=()=>false; // No layout/idle loop in jsdom; refresh panel details synchronously.
GL.slots={A:{kind:'none',params:[]},B:{kind:'none',params:[]}};
App.slotBoth=true; App.paramFadeBeats=0; App._capturePresetDefaults();
const plain = x=>JSON.parse(JSON.stringify(x));
const click = el=>el.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const pointer = (el,opts={})=>el.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,cancelable:true,button:2,...opts}));
const tile = kind=>doc.querySelector('#pxFrameTiles button[data-type="'+kind+'"]');
const selected = ()=>{
  const kinds=[...doc.querySelectorAll('#pxFrameTiles button[aria-pressed="true"]')].map(b=>b.dataset.type);
  assert.deepEqual(kinds,[doc.querySelector('#pxFrame').value],'hidden value receiver and lit tile agree');
  return kinds;
};
const frameSection = doc.querySelector('#pxFrame').closest('.section');
const select=doc.querySelector('select#pxFrame'), tiles=doc.querySelector('#pxFrameTiles'), groupSelect=doc.querySelector('#pxFrameGroup');
const groups=App.frameGroups();
const groupOf = kind=>groups.find(g=>g.frames.some(([k])=>k === kind)).kind;
const choose = kind=>{select.value=kind;select.dispatchEvent(new w.Event('change',{bubbles:true}));};
const showGroup = kind=>{groupSelect.value=kind;groupSelect.dispatchEvent(new w.Event('change',{bubbles:true}));};
const loadPreset = state=>{
  App.presetApplyObj({name:'Frame test',state,_ro:true});
  App._flushPresetApply(); // requestAnimationFrame is disabled in this fixture.
};
const groupShown = kind=>{
  assert.equal(groupSelect.value,kind); assert.equal(UI._frameGroup,kind);
  assert.equal(select.hidden,true,'frame value receiver stays hidden');
  assert.equal(groupSelect.hidden,false); assert.equal(tiles.hidden,false);
  const expected=['',...groups.find(g=>g.kind === kind).frames.map(([k])=>k)];
  assert.deepEqual([...tiles.querySelectorAll('button')].filter(b=>!b.hidden).map(b=>b.dataset.type),plain(expected),
    'only None and the chosen group are visible');
};
const clickTile = kind=>{
  if(kind && tile(kind).hidden) showGroup(groupOf(kind));
  assert.equal(tile(kind).hidden,false); click(tile(kind));
};
UI.bindCollapse();
// Initialization follows an already-selected frame, including every non-default group.
for(const g of groups){
  App.post.frame=g.frames[0][0]; UI._initFrameTiles();
  groupShown(g.kind); assert.deepEqual(selected(),[App.post.frame]);
}
UI._bindStage(); UI._midiAutoTag();

// Frame Blend uses the shared button definition and the standard FX staging/MIDI routes.
const blend=doc.querySelector('#pxFrameBlend');
const blendButton=key=>blend.querySelector('button[data-type="'+key+'"]');
const blendSelected=()=>[...blend.querySelectorAll('[aria-pressed="true"]')].map(b=>b.dataset.type);
assert.deepEqual([...blend.children].map(b=>[b.dataset.type,b.textContent]),plain(GL.BLEND_MODES.map(m=>[m.key,m.label])));
assert.ok(blend.classList.contains('toggle-btns')); assert.ok(blend.hasAttribute('data-single'));
assert.ok(blend.closest('.row').hasAttribute('data-no-fold'));
assert.ok(doc.querySelector('#pxFrameAmount').compareDocumentPosition(blend)&4,'Blend follows Amount');
assert.ok(blend.compareDocumentPosition(doc.querySelector('#pxFrameTop'))&4,'Blend precedes Plate and Color');
assert.deepEqual(blendSelected(),['mix']);
App.blendMode='screen'; const frameBeforeBlend=App.post.frame;
for(const mode of GL.BLEND_MODES){
  click(blendButton(mode.key)); assert.equal(App.post.frameBlend,mode.key);
  assert.deepEqual(blendSelected(),[mode.key]); assert.equal(App.blendMode,'screen');
  assert.equal(App.post.frame,frameBeforeBlend);
  assert.equal(MIDI.buttonKey(blendButton(mode.key)),'*:btn~pxFrameBlend/'+mode.key);
}
click(blendButton('mix'));
pointer(blendButton('multiply'));
assert.equal(App.post.frameBlend,'mix'); assert.equal(App.postStage.frameBlend,'multiply');
assert.deepEqual(blendSelected(),['multiply']); assert.ok(blend.closest('.row').classList.contains('staged'));
const menu=new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true}); blendButton('multiply').dispatchEvent(menu); assert.ok(menu.defaultPrevented);
pointer(blendButton('multiply'));
assert.equal(App.postStage.frameBlend,undefined); assert.deepEqual(blendSelected(),['mix']);
assert.ok(!blend.closest('.row').classList.contains('staged'));
App.altHeld=true;
try{pointer(blendButton('difference'),{button:0,altKey:true});click(blendButton('difference'));}finally{App.altHeld=false;}
assert.equal(App.post.frameBlend,'mix'); assert.equal(App.postStage.frameBlend,'difference');
App.stageApply(); assert.equal(App.post.frameBlend,'difference'); assert.deepEqual(blendSelected(),['difference']);
pointer(blendButton('screen')); App.stageClear(true);
assert.equal(App.post.frameBlend,'difference'); assert.deepEqual(blendSelected(),['difference']);
for(const [i,mode] of GL.BLEND_MODES.entries()){
  MIDI._applyMapping('*','btn~pxFrameBlend/'+mode.key,'note:'+String(80+i),127,false);
  assert.equal(App.post.frameBlend,mode.key); assert.deepEqual(blendSelected(),[mode.key]);
}
App.altHeld=true;
try{MIDI._applyMapping('*','btn~pxFrameBlend/multiply','note:95',127,false);}finally{App.altHeld=false;}
assert.equal(App.post.frameBlend,'vividlight'); assert.equal(App.postStage.frameBlend,'multiply');
App.stageApply(); assert.equal(App.post.frameBlend,'multiply'); assert.deepEqual(blendSelected(),['multiply']);
assert.equal(App.blendMode,'screen');
App.post.frameBlend='mix'; App.blendMode='mix'; UI.refreshPost();

// Invert shares the FX toggle, staging and MIDI routes and stays between Blend and Plate.
const invert=doc.querySelector('#pxFrameInvert'), invertRow=invert.closest('.row');
const invertButton=value=>invert.querySelector('button[data-type="'+value+'"]');
const invertSelected=()=>[...invert.querySelectorAll('[aria-pressed="true"]')].map(b=>+b.dataset.type);
assert.deepEqual([...invert.children].map(b=>b.textContent),['Off','On']);
assert.ok(invert.classList.contains('toggle-btns')); assert.ok(invertRow.hasAttribute('data-no-fold'));
assert.equal(blend.closest('.row').nextElementSibling,invertRow);
assert.equal(invertRow.nextElementSibling.id,'pxFrameTop');
assert.deepEqual(invertSelected(),[0]);
App.post.inv=1;
for(const value of [1,0]){
  click(invertButton(value)); assert.equal(App.post.frameInvert,value); assert.deepEqual(invertSelected(),[value]);
  assert.equal(App.post.inv,1,'Color Invert is independent'); assert.equal(App.post.frameBlend,'mix');
  assert.equal(MIDI.buttonKey(invertButton(value)),'*:btn~pxFrameInvert/'+value);
}
pointer(invertButton(1));
assert.equal(App.post.frameInvert,0); assert.equal(App.postStage.frameInvert,1);
assert.deepEqual(invertSelected(),[1]); assert.ok(invertRow.classList.contains('staged'));
pointer(invertButton(1));
assert.equal(App.postStage.frameInvert,undefined); assert.deepEqual(invertSelected(),[0]);
assert.ok(!invertRow.classList.contains('staged'));
App.altHeld=true;
try{pointer(invertButton(1),{button:0,altKey:true});click(invertButton(1));}finally{App.altHeld=false;}
assert.equal(App.post.frameInvert,0); assert.equal(App.postStage.frameInvert,1);
App.stageApply(); assert.equal(App.post.frameInvert,1); assert.deepEqual(invertSelected(),[1]);
pointer(invertButton(0)); App.stageClear(true);
assert.equal(App.post.frameInvert,1); assert.deepEqual(invertSelected(),[1]);
for(const value of [0,1]){
  MIDI._applyMapping('*','btn~pxFrameInvert/'+value,'note:'+String(96+value),127,false);
  assert.equal(App.post.frameInvert,value); assert.deepEqual(invertSelected(),[value]);
}
App.altHeld=true;
try{MIDI._applyMapping('*','btn~pxFrameInvert/0','note:98',127,false);}finally{App.altHeld=false;}
assert.equal(App.post.frameInvert,1); assert.equal(App.postStage.frameInvert,0);
App.stageApply(); assert.equal(App.post.frameInvert,0); assert.deepEqual(invertSelected(),[0]);
const invertChoice=invert.dataset.midiKey.slice(2);
const midiRelative=MIDI.relative; MIDI.relative=false; // Absolute CC selects across the full range.
MIDI._applyMapping('*',invertChoice,'cc:104',127,false);
assert.equal(App.post.frameInvert,1,'MIDI choice control selects On');
App.altHeld=true;
try{MIDI._applyMapping('*',invertChoice,'cc:104',0,false);}finally{App.altHeld=false;}
assert.equal(App.post.frameInvert,1); assert.equal(App.postStage.frameInvert,0);
MIDI.relative=midiRelative;
App.stageClear(true); click(invertButton(0)); App.post.inv=0;

assert.deepEqual([...groupSelect.options].map(o=>[o.value,o.textContent]),[
  ['symtype','SYM TYPE'],['symjed','JED TYPE'],['symcyber','CY'],['symarab','ARAB']
]);
assert.deepEqual([...select.querySelectorAll('optgroup')].map(g=>g.label),['SYM TYPE','JED TYPE','CY','ARAB']);
assert.deepEqual([...select.options].map(o=>o.value),[...tiles.querySelectorAll('button')].map(b=>b.dataset.type));
assert.equal(tiles.dataset.midiKey,undefined,'hidden select is the single MIDI choice receiver');
assert.equal(groupSelect.dataset.midiKey,undefined,'display group has no MIDI key');
assert.equal(doc.querySelector('#pxWindowsStyle').tagName, 'SELECT');
assert.match(doc.querySelector('#pxWindows').closest('.section').querySelector('h3').textContent, /^Windows /);
assert.equal(doc.querySelector('#btnPostReset').textContent, 'Reset All');
assert.equal(doc.querySelector('.fxjump').lastElementChild.id,'btnPostReset');
assert.equal(tile('').id,'pxFrameNone'); assert.equal(tile('').textContent, 'None');
assert.equal(doc.querySelectorAll('#pxFrameTiles > button').length, 1+groups.reduce((n,g)=>n+g.frames.length,0));
for(const g of groups) for(const [kind] of g.frames) assert.equal(tile(kind).dataset.group,g.kind);

// Browsing groups does not change the selected frame or its parameters. None is always available.
choose('symjzell');
const beforeBrowse=plain(App.post);
for(const g of groups){
  showGroup(g.kind); groupShown(g.kind);
  assert.deepEqual(plain(App.post),beforeBrowse); assert.deepEqual(selected(),['symjzell']);
  UI.refreshPost(); groupShown(g.kind);
}
for(const g of groups){
  showGroup(g.kind); clickTile(''); groupShown(g.kind);
  assert.equal(App.post.frame,''); assert.deepEqual(selected(),['']);
  clickTile(g.frames[0][0]); groupShown(g.kind);
  assert.equal(App.post.frame,g.frames[0][0]); assert.deepEqual(selected(),[App.post.frame]);
}
// None at initialization keeps the current group; a fresh UI defaults to SYM TYPE.
choose(''); UI._initFrameTiles(); groupShown('symarab');
delete UI._frameGroup; UI._initFrameTiles(); groupShown('symtype');
UI._midiAutoTag();

// Preset state restores frames across groups; the browsed group is not saved in the preset.
for(const g of groups){
  clickTile(g.frames[0][0]); const saved=App._capturePresetState();
  assert.equal(saved.frameGroup,undefined); assert.equal(saved.post.frameGroup,undefined);
  assert.equal(saved._frameGroup,undefined); assert.equal(saved.post._frameGroup,undefined);
  const other=groups.find(other=>other.kind !== g.kind);
  clickTile(other.frames[0][0]);
  loadPreset(saved);
  assert.equal(App.post.frame,g.frames[0][0]); assert.deepEqual(selected(),[App.post.frame]); groupShown(g.kind);
}
choose(''); const nonePreset=App._capturePresetState();
clickTile('symxpcb');
loadPreset(nonePreset);
assert.equal(App.post.frame,''); assert.deepEqual(selected(),['']); groupShown('symcyber');

// The hidden receiver retains next/previous staging for legacy controls.
pointer(select);
assert.equal(App.post.frame,''); assert.equal(App.postStage.frame,select.options[1].value);
assert.deepEqual(selected(),[select.options[1].value]); groupShown(groupOf(App.postStage.frame));
assert.ok(select.closest('.row').classList.contains('staged'));
App.stageApply(); assert.equal(App.post.frame,select.options[1].value); assert.deepEqual(selected(),[App.post.frame]);
pointer(select,{shiftKey:true}); assert.equal(App.postStage.frame,'');
groupShown(groupOf(App.post.frame));
App.stageClear(true); assert.deepEqual(selected(),[App.post.frame]);
clickTile('symseal');
assert.equal(App.post.frame,'symseal'); assert.deepEqual(selected(),['symseal']); groupShown('symtype');
clickTile('symseal'); assert.equal(App.post.frame,'symseal','selected tile stays selected');
assert.equal(doc.querySelector('#pxFrameAmount').closest('.row').style.opacity,'');

// Failed thumbnails retry three times, then leave a selectable text label.
const image = tile('symseal').querySelector('img');
assert.ok(image.src.endsWith('/images/_framethumbs/symseal.webp'));
const timeout=w.setTimeout, retries=[];
w.setTimeout=(fn,delay)=>{retries.push({fn,delay});return 1;};
try{
  for(let attempt=1;attempt<=3;attempt++){
    image.dispatchEvent(new w.Event('error'));
    assert.equal(tile('symseal').querySelector('img'),image);
    assert.equal(retries.length,1,'one delayed retry per failure');
    const retry=retries.shift(); assert.ok(retry.delay > 0); retry.fn();
    assert.ok(image.src.endsWith('/images/_framethumbs/symseal.webp?r='+attempt));
  }
  image.dispatchEvent(new w.Event('error'));
  assert.equal(retries.length,0,'no fourth retry'); assert.equal(tile('symseal').querySelector('img'),null);
}finally{w.setTimeout=timeout;}
assert.ok(tile('symseal').textContent.trim(),'missing image leaves its label');
clickTile(''); assert.equal(App.post.frame,''); assert.deepEqual(selected(),['']); groupShown('symtype');
assert.equal(doc.querySelector('#pxFrameAmount').closest('.row').style.opacity,'0.42');
clickTile('symseal'); assert.equal(App.post.frame,'symseal','missing thumbnail remains selectable'); clickTile('');

// Staging reuses FX pointer handling, including repeated right-click and Option-click.
showGroup('symcyber'); pointer(tile('symxpcb'));
assert.equal(App.post.frame,''); assert.equal(App.postStage.frame,'symxpcb'); groupShown('symcyber');
assert.deepEqual(selected(),['symxpcb']); assert.ok(tile('symxpcb').closest('.row').classList.contains('staged'));
pointer(tile('symxpcb')); assert.equal(App.postStage.frame,undefined); assert.deepEqual(selected(),['']); groupShown('symcyber');
showGroup('symtype'); pointer(tile('symseal'),{button:0,altKey:true}); clickTile('symseal');
assert.equal(App.post.frame,''); assert.equal(App.postStage.frame,'symseal');
App.stageApply(); assert.equal(App.post.frame,'symseal'); assert.deepEqual(selected(),['symseal']); groupShown('symtype');

// Old mapped CC/Note still drive the entire choice list with the old key.
assert.equal(select.dataset.midiKey,'*:dom~pxFrame~Frame');
MIDI.relative=false;
MIDI._applyMapping('*','dom~pxFrame~Frame',15,0,false);
assert.equal(App.post.frame,''); assert.deepEqual(selected(),['']); groupShown('symtype');
MIDI._applyMapping('*','dom~pxFrame~Frame',15,127,false);
assert.equal(App.post.frame,groups.at(-1).frames.at(-1)[0]); assert.deepEqual(selected(),[App.post.frame]); groupShown('symarab');
MIDI._applyMapping('*','dom~pxFrame~Frame',15,0,false);
assert.equal(App.post.frame,''); assert.deepEqual(selected(),['']); groupShown('symarab');
MIDI._applyMapping('*','dom~pxFrame~Frame','note:42',127,false);
assert.equal(App.post.frame,groups[0].frames[0][0]); assert.deepEqual(selected(),[App.post.frame]); groupShown('symtype');
App.altHeld=true;
try{MIDI._applyMapping('*','dom~pxFrame~Frame',15,127,false);}finally{App.altHeld=false;}
assert.equal(App.postStage.frame,groups.at(-1).frames.at(-1)[0]);
assert.deepEqual(selected(),[App.postStage.frame]); groupShown('symarab');
App.stageClear(true); assert.deepEqual(selected(),[App.post.frame]); groupShown('symtype');
const singleKey=MIDI.buttonKey(tile('symseal'));
assert.ok(singleKey.endsWith('btn~pxFrame/symseal'));
choose('symjzell'); MIDI._applyMapping('*',singleKey.split(':')[1],'note:45',127,false);
assert.equal(App.post.frame,'symseal'); assert.deepEqual(selected(),['symseal']); groupShown('symtype');
const noneKey=MIDI.buttonKey(tile(''));
assert.equal(noneKey,'*:btn~pxFrameNone'); MIDI._applyMapping('*','btn~pxFrameNone','note:46',127,false);
assert.equal(App.post.frame,''); assert.deepEqual(selected(),['']); groupShown('symtype');

// Random samples all frames (excluding None), opens the chosen group, and randomizes Amount.
doc.querySelector('#pxFrameAmount').addEventListener('input',e=>{App.post.frameAmount=+e.target.value;});
const random=w.Math.random; App.post.frameBlend='difference';
try{
  for(const [value,kind,amount] of [[.999999,groups.at(-1).frames.at(-1)[0],1],[0,groups[0].frames[0][0],0]]){
    App.post.frameInvert=1-amount;
    w.Math.random=()=>value; App.post.frameAmount=1-amount; UI.refreshPost();
    UI.randomizeSection(frameSection,'post:frame');
    assert.equal(App.post.frameBlend,'difference','Frame Random preserves Blend');
    assert.equal(App.post.frameInvert,1-amount,'Frame Random preserves Invert');
    assert.equal(App.post.frame,kind); assert.equal(App.post.frameAmount,amount);
    assert.deepEqual(selected(),[kind]); groupShown(groupOf(kind));
  }
}finally{w.Math.random=random;}

// Save/preset/Undo restore selection and sparse FX-only parameter edits.
clickTile('symseal'); App.post.frameAmount=1;
const beforeCode=JSON.stringify(STK.symseal.P), beforeDefaults=w.localStorage.getItem('vj.def.symseal');
const editor=doc.querySelector('#pxFrameParams'); assert.ok(!editor.querySelector(':scope > h3'),'no Parameters heading');
const plateBox=doc.querySelector('#pxFrameTop'), sec=doc.querySelector('#fxFrameSection');
assert.ok(plateBox.querySelector('[data-pkey="plate"] input'),'Plate sits at the top'); assert.ok(plateBox.querySelector('[data-pkey="paper"]') && !editor.querySelector('[data-pkey="paper"]'),'Color rows sit at the top'); assert.ok(!editor.querySelector('[data-pkey="plate"]'));
assert.ok(sec.querySelector('#pxFrameAmount').compareDocumentPosition(sec.querySelector('#pxFrameGroup')) & 4,'Amount above the group select');
assert.ok(plateBox.compareDocumentPosition(sec.querySelector('#pxFrameGroup')) & 4,'Plate above the group select');
const plateIn=plateBox.querySelector('[data-pkey="plate"] input'); plateIn.value='.6'; plateIn.dispatchEvent(new w.Event('input',{bubbles:true}));
assert.equal(App.post.frameParams.symseal.plate,.6); delete App.post.frameParams.symseal.plate; FrameControls.refresh('symseal',true);
App.post.frameAmount=0; clickTile('symseal'); assert.equal(App.post.frameAmount,1,'pressing a frame tile sets Amount to 1');
const input=editor.querySelector('[data-pkey="selBand"] input'); assert.ok(input);
input.value='.8'; input.dispatchEvent(new w.Event('input',{bubbles:true}));
assert.equal(App.post.frameParams.symseal.selBand,.8);
assert.deepEqual(Object.keys(App.post.frameParams.symseal),['selBand']);
const beats=editor.querySelector('[data-pkey="heroBeats"] input');
beats.value=String(STK.symseal.BEATS.indexOf(8)); beats.dispatchEvent(new w.Event('input',{bubbles:true}));
assert.equal(App.post.frameParams.symseal.heroBeats,8,'beat controls use the BEATS candidates, not the 0/0 placeholder range');
assert.equal(JSON.stringify(STK.symseal.P),beforeCode); assert.equal(w.localStorage.getItem('vj.def.symseal'),beforeDefaults);
pointer(input); assert.deepEqual(plain(App.postStage),{},'details follow SYM Code Params: no staging');
click(blendButton('screen'));
click(invertButton(1));
const preset=App._capturePresetState(); assert.equal(preset.post.frameBlend,'screen');
assert.equal(preset.post.frameInvert,1); click(invertButton(0));
click(blendButton('multiply'));
assert.equal(preset.post.frameGroup,undefined,'display group is not preset state');
App.setFrameParam('symseal','selBand',.2); clickTile('symxpcb');
App._applyState(preset,{instantPost:true,resetMissingDefaults:true}); UI.refreshPost(); groupShown('symtype');
assert.deepEqual(selected(),['symseal']); assert.equal(App.post.frameParams.symseal.selBand,.8);
assert.equal(App.post.frameBlend,'screen'); assert.deepEqual(blendSelected(),['screen']);
assert.equal(App.post.frameInvert,1); assert.deepEqual(invertSelected(),[1]);
assert.ok(editor.querySelector('[data-pkey="selBand"]'));
assert.equal(+editor.querySelector('[data-pkey="selBand"] input').value,.8);
const undo=App._undoSnap(); click(blendButton('add')); App.setFrameParam('symseal','selBand',.3);
click(invertButton(0));
App._applyState(JSON.parse(undo),{instantPost:true}); UI.refreshPost(); assert.equal(App.post.frameParams.symseal.selBand,.8);
assert.equal(App.post.frameInvert,1); assert.deepEqual(invertSelected(),[1]);
assert.equal(App.post.frameBlend,'screen'); assert.deepEqual(blendSelected(),['screen']);
App.savePostGroupDefault('frame'); click(blendButton('overlay')); click(invertButton(0)); App.setFrameParam('symseal','selBand',.4); App.resetPostGroupDefault('frame');
assert.equal(App.post.frameInvert,1); assert.deepEqual(invertSelected(),[1]);
assert.equal(App.post.frameParams.symseal.selBand,.8);
assert.equal(App.post.frameBlend,'screen'); assert.deepEqual(blendSelected(),['screen']);
App._applyState({post:{frame:'symseal',frameAmount:1}},{instantPost:true,resetMissingDefaults:true}); UI.refreshPost();
assert.deepEqual(plain(App.post.frameParams),{},'old preset gets Code defaults, not saved FX overrides');
assert.equal(App.post.frameBlend,'mix'); assert.deepEqual(blendSelected(),['mix'],'old preset resets Blend to Norm');
assert.equal(App.post.frameInvert,0); assert.deepEqual(invertSelected(),[0],'old preset resets Invert to Off');
App._applyState({}, {instantPost:true,resetMissingDefaults:true}); assert.deepEqual(plain(App.post.frameParams),{});

// Block defaults save only the block, leave other Frame values and Code defaults alone.
clickTile('symseal'); App.setFrameParam('symseal','selBand',.7); App.setFrameParam('symseal','heroText','FRAME TEST');
App.frameParamDefault('symseal',['selBand'],true);
App.setFrameParam('symseal','selBand',.2); App.frameParamDefault('symseal',['selBand'],false);
assert.equal(App.post.frameParams.symseal.selBand,.7); assert.equal(App.post.frameParams.symseal.heroText,'FRAME TEST');
assert.equal(w.localStorage.getItem('vj.def.symseal'),beforeDefaults);
FrameControls.refresh('symseal',true);
const block=editor.querySelector('[data-pkey="selBand"]').closest('.section');
App.setFrameParam('symseal','selBand',.6); FrameControls.action(block.querySelector('.saveDefBtn'),block);
App.setFrameParam('symseal','selBand',.1);
const resetBlock=editor.querySelector('[data-pkey="selBand"]').closest('.section');
FrameControls.action(resetBlock.querySelector('.resetDefBtn'),resetBlock);
assert.equal(App.post.frameParams.symseal.selBand,.6,'block buttons use FX defaults');
assert.deepEqual(plain(App.frameOverrides('symseal',{style:'symxpcb',styleAuto:4,selBand:99,unknown:1,ink:[2,-1,.5]})),{selBand:1,ink:[1,0,.5]});
clickTile('symxpcb'); assert.equal(editor.querySelector('[data-pkey="selBand"]'),null);
clickTile(''); assert.equal(editor.hidden,true);

// Catalog policy only affects tile construction, not PRESETS/kinds or the user's hidden set.
const count=run('PRESETS.length'), hidden=plain(App._hiddenVisuals());
assert.ok(App.hideFrameCode('symtype')); assert.ok(App.hideFrameCode('symjed')); assert.ok(App.hideFrameCode('symcyber')); assert.ok(App.hideFrameCode('symarab'));
assert.equal(App.frameGroups().at(-1).frames.length,24);
for(const [kind] of STK.symarab.FRAMES){ assert.equal(STK[kind].root,'symarab'); assert.ok(tile(kind)); }
App.HIDE_FRAME_CODES=false; assert.equal(App.hideFrameCode('symtype'),false); assert.equal(App.hideFrameCode('symarab'),false); App.HIDE_FRAME_CODES=true;
assert.equal(run('PRESETS.length'),count); assert.deepEqual(plain(App._hiddenVisuals()),hidden);
assert.equal(App.frameParams('symseal').selBand,STK.symseal.PDefaults.selBand);
// Build the real Code grid: hiding roots must not remove registry entries or renumber MIDI indices.
UI._syncVisualNamesFromServer=()=>{}; App._modeGifFetched=true; App._thumbListFetched=true;
run('MediaImport.restoreVideos=async()=>{};');   // No IndexedDB/media I/O in this DOM fixture.
run("PRESETS.push({name:'Before',kind:'fude',ch:[],src:''})");
const registrations=fs.readFileSync(path.join(root,'app.js'),'utf8').split('\n').filter(l=>/PRESETS.push.*kind:'(?:symtype|symjed|symcyber|symarab)'/.test(l));
assert.equal(registrations.length,4); run(registrations.join('\n'));
run("PRESETS.push({name:'After',kind:'imgconstruct',ch:[],src:''})");
UI.populatePresets();
const catalog=run('PRESETS.map((p,i)=>({i,name:p.name,kind:p.kind,sid:p.sid}))');
const arabIndex=catalog.find(p=>p.kind==='symarab').i;
const codeTile=()=>doc.querySelector('#thumbGrid .visSec[data-cat="mode"] .thumb-tile[data-idx="'+arabIndex+'"]');
assert.equal(codeTile(),null,'ARAB root is hidden in Code');
App.HIDE_FRAME_CODES=false; UI.populatePresets(); assert.ok(codeTile(),'ARAB root can be restored to Code');
assert.deepEqual(plain(run('PRESETS.map((p,i)=>({i,name:p.name,kind:p.kind,sid:p.sid}))')),plain(catalog));
App.HIDE_FRAME_CODES=true; UI.populatePresets(); assert.equal(codeTile(),null);
assert.deepEqual(plain(App._hiddenVisuals()),hidden);

// Every Frame's metadata must produce usable controls without initializing a Code in either slot.
for(const g of App.frameGroups()) for(const [kind] of g.frames){
  App.post.frame=kind; FrameControls.refresh(kind);
  const keys=new Set([...editor.querySelectorAll('[data-pkey]'),...plateBox.querySelectorAll('[data-pkey]')].map(r=>r.dataset.pkey));
  for(const [,key] of [...STK[kind].SPECS,...STK[kind].COLORS])
    if(!['style','styleAuto'].includes(key)) assert.ok(keys.has(key),kind+': '+key);
}
dom.window.close();
console.log('PASS: Frame Blend + Invert buttons / pointer staging / per-button MIDI / persistence / Random preservation / four Frame groups / visible tiles and None / hidden value receiver / thumbnail retries / presets / staged pointer input / MIDI / Random / FX-only detail edits / block defaults / catalog policy');
