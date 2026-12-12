'use strict';
// Real Settings DOM, bindings and App._confirm. GPU/media/network boundaries are isolated.
// Run with JSDOM_PATH (or an installed jsdom); no production requests are made.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {JSDOM, VirtualConsole} = require(process.env.JSDOM_PATH || 'jsdom');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const tick = async () => { for(let i=0;i<4;i++) await new Promise(resolve=>setImmediate(resolve)); };
const token = user => Buffer.from(JSON.stringify({u:user,e:Date.now()/1000+3600})).toString('base64url')+'.fixture';

async function check(language){
  const errors = [], navigation = [], requests = [], downloads = [], uploads = [], cache = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if(e.message.includes('navigation')) navigation.push(e.message); else errors.push(e); });
  const dom = new JSDOM(read('index.html'), {url:'http://localhost/',runScripts:'outside-only',virtualConsole:vc});
  const w = dom.window, d = w.document, storage = w.localStorage;
  const run = code => vm.runInContext(code, dom.getInternalVMContext());
  const q = s => d.querySelector(s);
  const click = s => { const el = typeof s === 'string' ? q(s) : s; assert.ok(el,s); assert.equal(el.disabled,false); el.click(); };
  const change = el => el.dispatchEvent(new w.Event('change',{bubbles:true}));
  w.confirm = w.alert = () => { throw Error('Native dialogs must not be used by Settings'); };
  w.matchMedia = () => ({matches:false,addEventListener(){}});
  w.requestAnimationFrame = w.setTimeout = w.setInterval = () => 1;
  w.CSS = {escape:s=>s}; w.VJIcon = {set(){}};
  w.HTMLCanvasElement.prototype.getContext = () => ({measureText:()=>({width:10})});
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.HTMLAnchorElement.prototype.click = function(){ downloads.push(this.getAttribute('href')); };
  const da = d.addEventListener.bind(d), wa = w.addEventListener.bind(w);
  d.addEventListener = (type,...args) => { if(type !== 'DOMContentLoaded') da(type,...args); };
  w.addEventListener = (type,...args) => { if(!['load','DOMContentLoaded'].includes(type)) wa(type,...args); };
  storage.setItem('vj.authToken',token('alice'));
  storage.setItem('vj.authInfo',JSON.stringify({user:'alice',role:'admin'}));
  storage.setItem('gara.lang',language);
  for(const file of ['i18n.js','account.js','presetid.js','presets.js','app.js','mode/localfonts.js','mode/spotify.js','mode/setlist.js']) run(read(file));
  const {App,UI,Prefs,Account,GL,Record,MIDI,Diag,MusicLink,SpotifyLink,Setlist,I18n} = run('({App,UI,Prefs,Account,GL,Record,MIDI,Diag,MusicLink,SpotifyLink,Setlist,I18n})');
  run('toast = () => {}; vjHasFont = () => true;');
  run([...d.head.querySelectorAll('script')].find(s=>s.textContent.includes('window.VJUI =')).textContent);
  const display = {...plain(w.VJUI.defaults),acc:'#123456'};
  storage.setItem('vj.ui',JSON.stringify(display));
  storage.setItem('vj.def.userFonts',JSON.stringify([{name:'Fixture Font',serif:false}]));
  w.CaptureSave = {init(){}};
  GL.shotFormatSupport = Record.formatSupport = undefined;
  UI.refreshAll = UI.populatePresets = UI.refreshImageMode = UI.refreshPresetLib = UI.refreshAudioButtons = () => {};
  MIDI.syncLeds = () => {};
  App.uploadDefs = key => uploads.push(key);
  App.saveLocal = () => uploads.push('session');
  App._defsOn = () => false;
  App._presetLib = []; App._presetReady = Promise.resolve();
  App._savePresetLibServer = () => {}; // Keep the real private-build capability; isolate the preset network boundary.
  App._presetPurge = App._savePresetLocal = () => {};
  let sharedHidden = ['Test Shader'], serverMap = {'*:test':{cc:12}}, base = {'sparam.Test':{uX:0.5}};
  const cfg = {spotifyClientId:'old-client',youtubeKeyConfigured:true,youtubeKeyLast4:'test'};
  const response = value => ({ok:true,json:async()=>plain(value)});
  w.fetch = async (url, options={}) => {
    const u = new URL(url,w.location.href);
    requests.push({path:u.pathname,search:u.search,method:options.method || 'GET',body:options.body});
    if(u.pathname.endsWith('/music.php')){
      if(options.body){
        const b = JSON.parse(options.body);
        if('spotify_client_id' in b) cfg.spotifyClientId=b.spotify_client_id.trim();
        if(b.clear_youtube_api_key) cfg.youtubeKeyConfigured=false;
        if(b.youtube_api_key?.trim()) cfg.youtubeKeyConfigured=true;
      }
      return response(cfg);
    }
    if(u.pathname.endsWith('/defaults_visual.json')) return response(base);
    if(u.searchParams.get('name') === 'visualhidden'){
      if(options.body) sharedHidden=JSON.parse(options.body);
      return response(sharedHidden);
    }
    if(u.searchParams.get('name') === 'midimap_alice'){
      if(options.body) serverMap=JSON.parse(options.body);
      return response(serverMap);
    }
    throw Error('Unexpected request: '+u.pathname+u.search);
  };
  w.Movie = {setFullCacheEnabled:on=>cache.push(['enabled',on]),initialized:true,scanFolder:async()=>[],prewarmLibrary:async()=>cache.push(['warm'])};
  App.cacheStaticLibraries = async () => cache.push(['assets']);
  Setlist._build = Setlist._render = Setlist._restorePos = () => {};
  await Setlist.init(); await tick();
  // Evaluate the actual UI.init section for Settings controls, without initializing GPU-only panels.
  const src = read('app.js'), start=src.indexOf("    { const b = $('#btnMidiPush');"), end=src.indexOf("    $('#side').addEventListener('mouseover'",start);
  assert.ok(start>0 && end>start);
  run('(function(){'+src.slice(start,end)+'}).call(UI)');
  await tick(); run(read('ui-settings.js'));
  I18n.setLanguage(language);
  click('#btnSettings');
  const dialog = () => {
    assert.equal(typeof App._confirmClose,'function','real confirmation is open');
    const ov = d.body.lastElementChild;
    assert.equal(ov.querySelectorAll('button').length,2);
    assert.equal([...d.body.children].filter(el=>el.style.zIndex==='1000000').length,1,'only one dialog');
    const text = ov.firstElementChild.firstElementChild.textContent;
    assert.equal(/[ぁ-んァ-ヶ一-龠]/.test(text),language==='ja','dialog language: '+text);
    return ov;
  };
  const finish = async (ok, how='button') => {
    const ov = dialog();
    if(how==='key') w.dispatchEvent(new w.KeyboardEvent('keydown',{key:ok?'Enter':'Escape',bubbles:true,cancelable:true}));
    else if(how==='backdrop') ov.click();
    else click([...ov.querySelectorAll('button')].find(b=>b.textContent.startsWith(ok?'OK':'Cancel')));
    await tick();
    assert.equal(App._confirmClose,null,'dialog closed');
    assert.ok(q('#settingsPane').classList.contains('on'),'Esc cancels the dialog without closing Settings');
  };
  const state = () => JSON.stringify({storage:Object.fromEntries(Object.keys(storage).sort().map(k=>[k,storage.getItem(k)])),requests,downloads,uploads,cache,navigation,
    hidden:App._hiddenVisuals(),sharedHidden,serverMap,map:MIDI.map,presets:App._presetLib,diag:[Diag.events,Diag.hb],fullCache:App.fullCacheEnabled,
    cacheButton:[q('#btnLoadAll').className,q('#btnLoadAll').textContent,q('#btnLoadAll').dataset.busy],
    display:[q('#setAcc').value,q('#setLine').value,q('#setBorder').value,q('#setDirty').hidden,d.documentElement.style.cssText]});
  let guarded = 0;
  const guard = async (trigger, verify, cancelHow='button') => {
    const fire = typeof trigger === 'function' ? trigger : ()=>click(trigger);
    const before=state();
    await fire(); await tick(); dialog();
    assert.equal(state(),before,'no mutation before OK');
    await finish(false,cancelHow); assert.equal(state(),before,'cancel preserves all state');
    await fire(); await tick(); dialog(); assert.equal(state(),before);
    await finish(true,cancelHow==='key'?'key':'button'); await verify(); guarded++;
  };
  q('#setAcc').value='#abcdef';q('#setAcc').dispatchEvent(new w.Event('input',{bubbles:true}));
  const direct = async (sel,verify) => { click(sel); await tick(); assert.equal(App._confirmClose||null,null,sel+' runs without a dialog'); await verify(); };
  await direct('#setSave',()=>assert.equal(JSON.parse(storage.getItem('vj.ui')).acc,'#abcdef'));
  await guard('#setReset',()=>assert.deepEqual(JSON.parse(storage.getItem('vj.ui')),plain(w.VJUI.defaults)),'backdrop');
  storage.setItem('vj.def.sparam.Test',JSON.stringify({uX:99}));
  storage.setItem('vj.def.sparam.Old',JSON.stringify({uX:88}));
  storage.setItem('vj.def.mix',JSON.stringify({opacity:0.7})); Prefs.set('shareDefaults','0');
  await guard('#setVisDefReset',()=>{
    assert.equal(JSON.parse(storage.getItem('vj.def.sparam.Test')).uX,0.5);
    assert.equal(storage.getItem('vj.def.sparam.Old'),null);
    assert.equal(JSON.parse(storage.getItem('vj.def.mix')).opacity,0.7);
  });
  App._applyHiddenVisuals(sharedHidden);
  await guard('#setUnhideVisuals',()=>{assert.deepEqual(sharedHidden,[]);assert.deepEqual(plain(App._hiddenVisuals()),[]);});
  // Authorization must be rechecked when OK is pressed, including queued operations.
  click('#setUnhideVisuals'); const requestCount=requests.length;
  storage.setItem('vj.authInfo',JSON.stringify({user:'alice',role:'user'}));
  await finish(true);assert.equal(requests.length,requestCount);
  storage.setItem('vj.authInfo',JSON.stringify({user:'alice',role:'admin'}));
  storage.setItem('vj.midi',JSON.stringify({'*:local':{cc:3}}));
  await guard('#btnMidiPush',()=>assert.deepEqual(serverMap,{'*:local':{cc:3}}));
  serverMap={'*:remote':{cc:44}};
  await guard('#btnMidiPull',()=>assert.deepEqual(JSON.parse(storage.getItem('vj.midi')),serverMap));
  Diag.log('fixture','test');Diag.hb=[{fps:24}];storage.setItem(Diag.HB_KEY,JSON.stringify(Diag.hb));
  await guard('#btnDiagClear',()=>{assert.equal(Diag.events.length,0);assert.equal(Diag.hb.length,0);assert.equal(storage.getItem(Diag.EV_KEY),null);});
  await guard('#btnLoadAll',()=>{assert.equal(storage.getItem('vj.fullCache'),'1');assert.equal(App.fullCacheEnabled,true);assert.ok(cache.some(x=>x[0]==='assets'));});
  click('#btnLoadAll');await tick();assert.equal(App._confirmClose,null);assert.equal(App.fullCacheEnabled,false);assert.equal(storage.getItem('vj.fullCache'),'0');
  await guard('#btnExportToolAll',()=>assert.equal(downloads.at(-1),'export.php?all=1'));
  await guard('#setYtKeyClear',()=>assert.equal(cfg.youtubeKeyConfigured,false));
  q('#setYtApiKey').value='fixture-key';
  await guard('#setYtKeySave',()=>assert.equal(cfg.youtubeKeyConfigured,true));
  q('#setSpClientId').value='replacement-client';
  await guard('#setSpClientSave',()=>assert.equal(cfg.spotifyClientId,'replacement-client'));
  q('#setSpClientId').value='';
  await guard('#setSpClientSave',()=>assert.equal(cfg.spotifyClientId,''));
  q('#setYtApiKey').value='';click('#setYtKeySave');await tick();assert.equal(App._confirmClose,null);assert.equal(cfg.youtubeKeyConfigured,true,'blank Save retains the key');
  q('#setSpClientId').value='must-not-save';click('#setSpClientSave');const beforeRoleChange=requests.length;
  storage.setItem('vj.authInfo',JSON.stringify({user:'alice',role:'user'}));
  await finish(true);assert.equal(requests.length,beforeRoleChange);
  storage.setItem('vj.authInfo',JSON.stringify({user:'alice',role:'admin'}));
  storage.setItem('vj.spToken',JSON.stringify({clientId:'fixture',refresh:'fixture',accountUser:'alice'}));
  await guard('#setSpLogin',()=>assert.equal(storage.getItem('vj.spToken'),null));
  await guard('#setFontItems button',()=>{assert.deepEqual(JSON.parse(storage.getItem('vj.def.userFonts')),[]);assert.ok(uploads.includes('userFonts'));});
  // Adding a font retains all saved entries; only the existing reload question is shown.
  q('#setFontName').value='Added Fixture';click('#setFontAdd');
  assert.equal(JSON.parse(storage.getItem('vj.def.userFonts'))[0].name,'Added Fixture');
  const reloadCount=navigation.length;await finish(false);assert.equal(navigation.length,reloadCount);
  assert.equal(q('#setFontItems label').textContent,'Added Fixture');
  // File selection itself is not destructive. Both formats ask after reading/validation.
  let picked=0;const input=q('#defaultsFile'); input.click=()=>picked++;
  click('#btnDefaultsImport');assert.equal(picked,1);assert.equal(App._confirmClose,null);
  const selectFile = data => {Object.defineProperty(input,'files',{configurable:true,value:[{text:async()=>JSON.stringify(data)}]});change(input);};
  await guard(()=>selectFile({format:'gara-defaults',version:1,defs:{mix:{opacity:0.2}}}),()=>assert.equal(JSON.parse(storage.getItem('vj.def.mix')).opacity,0.2));
  App._presetLib=[{id:'existing',name:'Old',state:{slots:{A:{kind:'none'}}}}];
  await guard(()=>selectFile({format:'gara-backup',version:1,defs:{mix:{opacity:0.4}},presets:[{id:'existing',name:'New',state:{slots:{A:{kind:'none'}}}}]}),()=>{
    assert.equal(JSON.parse(storage.getItem('vj.def.mix')).opacity,0.4);assert.equal(App._presetLib[0].name,'New');
  });
  Object.defineProperty(input,'files',{configurable:true,value:[]});change(input);await tick();assert.equal(App._confirmClose,null,'cancelled picker does nothing');
  selectFile({format:'invalid'});await tick();assert.equal(App._confirmClose,null,'invalid file never asks or applies');
  // Random / Auto は保存値を書き換えない色の編集なので確認なし。
  const savedUI=storage.getItem('vj.ui');
  w.Math.random=()=>0.5;
  await direct('#setRandom',()=>{assert.notEqual(q('#setAcc').value,JSON.parse(savedUI).acc);assert.equal(storage.getItem('vj.ui'),savedUI);});
  for(const [id,key] of [['setLine','line'],['setBorder','line2']]){
    q('#'+id).value='#abcdef';q('#'+id).dispatchEvent(new w.Event('input',{bubbles:true}));
    await direct('[data-auto="'+key+'"]',()=>{assert.equal(q('[data-auto="'+key+'"]').getAttribute('aria-pressed'),'true');assert.equal(storage.getItem('vj.ui'),savedUI);});
  }
  click('#btnSettings');click('#btnSettings');assert.equal(q('#setAcc').value,JSON.parse(savedUI).acc);
  // Account logout: first cancel does not flush; failure does not change user; success waits for both queues.
  const settle=App.settleDefs;let flushes=0, releaseFlush, releaseVisibility;
  App.settleDefs=async()=>{flushes++;return false;};
  click('#setAccountBtn');await finish(false);assert.equal(flushes,0);
  click('#setAccountBtn');await finish(true);assert.equal(flushes,1);assert.ok(Account.token());
  App.settleDefs=()=>new Promise(resolve=>{releaseFlush=resolve;});
  App._visibilitySaving=new Promise(resolve=>{releaseVisibility=resolve;});
  const oldToken=Account.token();click('#setAccountBtn');await finish(true);assert.equal(Account.token(),oldToken);
  releaseFlush(true);await tick();assert.equal(Account.token(),oldToken,'waits for visibility save as well');
  releaseVisibility();await tick();assert.equal(Account.token(),'');assert.equal(Prefs.user(),'guest');
  let logins=0;Account.login=()=>logins++;click('#setAccountBtn');assert.equal(logins,1);assert.equal(App._confirmClose,null);
  // Local-only unsent values use App._confirm too, never native confirm. Cancel preserves the session.
  storage.setItem('vj.authToken',token('alice'));storage.setItem('vj.authInfo',JSON.stringify({user:'alice',role:'admin'}));Prefs.switchUser('alice');
  App.settleDefs=settle;App._visibilitySaving=null;const unsent=Prefs.unsentDefs;Prefs.unsentDefs=()=>['mix'];
  click('#setAccountBtn');click([...dialog().querySelectorAll('button')].find(b=>b.textContent.startsWith('OK')));await tick();
  dialog();await finish(false);assert.ok(Account.token());assert.equal(Prefs.user(),'alice');Prefs.unsentDefs=unsent;
  // Shared action implementations remain usable directly without a new Settings prompt.
  await MIDI.pullMap();assert.equal(App._confirmClose,null);
  assert.deepEqual(errors,[],'no runtime errors, including accidental native dialogs');
  assert.ok(navigation.length>=3,'real reload paths were reached (jsdom cannot navigate)');
  console.log(`PASS ${language}: ${guarded} guarded actions; no side effects before OK or on Cancel/Esc/backdrop; auth checks, account flush order, local-only discard, imports, reversible previews and direct MIDI calls`);
  dom.window.close();
}
(async()=>{await check('ja');await check('en');})().catch(e=>{console.error(e);process.exitCode=1;});
