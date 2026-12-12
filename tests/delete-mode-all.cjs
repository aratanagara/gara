'use strict';
// Real Settings, catalog, image tiles, confirmation dialogs and defs synchronization in jsdom.
// No HTTP requests, GPU, media files or production stores are used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {JSDOM} = require(process.env.JSDOM_PATH || 'jsdom');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const dom = new JSDOM(read('index.html'), {url:'http://localhost/', runScripts:'outside-only'});
const w = dom.window, d = w.document;
const run = code => vm.runInContext(code, dom.getInternalVMContext());
const plain = value => JSON.parse(JSON.stringify(value));
const tick = () => new Promise(resolve => setImmediate(resolve));
w.matchMedia = () => ({matches:false, addEventListener(){}});
w.requestAnimationFrame = w.setTimeout = () => 1;
const intervals = [];
w.setInterval = (fn, ms) => { intervals.push({fn,ms}); return intervals.length; };
Object.defineProperty(d, 'visibilityState', {value:'visible', configurable:true});
w.HTMLCanvasElement.prototype.getContext = () => ({drawImage(){}, fillRect(){}, clearRect(){}});
w.HTMLElement.prototype.scrollIntoView = () => {};
w.CSS = {escape:s=>s};
w.fetch = async url => { throw Error('Unexpected network request: ' + url); };
const docAdd = d.addEventListener.bind(d), winAdd = w.addEventListener.bind(w);
d.addEventListener = (type, ...args) => { if(type !== 'DOMContentLoaded') docAdd(type, ...args); };
w.addEventListener = (type, ...args) => { if(!['load','DOMContentLoaded'].includes(type)) winAdd(type, ...args); };
w.VJIcon = {set(){}};
for(const file of ['i18n.js','account.js','presets.js','mode/image.js','mode/video.js','app.js']) run(read(file));
const {App, UI, Prefs, Account, GL, PRESETS, ImageMode, MediaStore, MediaImport, Movie} = run('({App,UI,Prefs,Account,GL,PRESETS,ImageMode,MediaStore,MediaImport,Movie})');
run('toast = () => {}');
const camera = PRESETS.find(p => p.name === 'Webcam Mirror');
assert.ok(camera, 'exercise the real camera shader');
PRESETS.splice(0, PRESETS.length,
  {name:'Transparent',kind:'none'}, {name:'Test Shader',kind:'shader',src:''}, camera,
  ...['chrometype','symtype','photoshards','image'].map(kind => ({name:kind,kind,src:''})));
const catalog = [...PRESETS];
App._shaderSids = {'Test Shader':2, 'Webcam Mirror':1};
App._modeGifFetched = App._thumbListFetched = true;
UI._syncVisualNamesFromServer = UI._precompileOnHover = () => {};
UI._imgFx = () => []; UI._imgBlocks = true;
UI.refreshAll = () => {};
GL.slots = {A:{kind:'shader',ready:true,src:'running',_presetName:'Test Shader'}, B:{kind:'image',ready:true}};
App.activeSlot = 'A';
const folders = [
  {dir:'images/logo.png',name:'Built-in image',single:true,removable:true},
  {dir:'images/photo',name:'Built-in folder'},
  {dir:'images/another/photo',name:'Built-in folder'}, // same display name, different identity
  {dir:'(drop)image',name:'Browser image',single:true,_urls:['blob:image']},
  {dir:'(drop)folder',name:'Browser folder',_urls:['blob:folder']},
  {dir:'(drop)temporary',name:'Temporary image',single:true,_urls:['blob:temporary'],_unsaved:true},
  {dir:'images/drop/local.png',name:'Local import',single:true,removable:true},
  {dir:'images/imported',name:'Local folder',imported:true,removable:true},
  {dir:'images/bundled',name:'Protected folder',imported:true,removable:false},
].map(f => ({...f,count:1,images:['test.png']}));
ImageMode.folders = folders;
UI._mediaLocal = true;
const imageDB = new Set(['(drop)image','(drop)folder']);
MediaStore.images.remove = async dir => { imageDB.delete(dir); };
MediaStore.videos.remove = async id => { videoDB.delete(id); };
w.URL.revokeObjectURL = () => {};
const videoId = '(drop)vtest/Imported.mp4', videoDB = new Set([videoId]);
MediaImport.storedVideos = [{url:videoId,name:'Imported.mp4',_blob:'blob:movie'}];
MediaImport._videoBlobs[videoId] = 'blob:movie';
MediaImport._videosRestored = Promise.resolve();
Movie.scanFolder = async () => [{url:'movies/Built-in.mp4',name:'Built-in.mp4'}];
Movie.forgetUrl = async () => {};
const localDeletes = [], sharedRequests = [];
let shared = [], failShared = false, afterSharedGet = null;
w.fetch = async (url, options={}) => {
  if(new URL(url, w.location.href).searchParams.get('name') === 'visualhidden'){
    sharedRequests.push({url:String(url),...options});
    if(failShared) return {ok:false,status:503};
    if(options.method === 'POST'){
      assert.equal(options.headers['X-User-Token'],'test-session');
      assert.equal(App._canManageVisuals(),true);
      assert.equal(new URL(url,w.location.href).searchParams.get('force'),'1','Restore bypasses shrink guard');
      shared = JSON.parse(options.body);
      return {ok:true,json:async()=>({ok:true})};
    }
    assert.equal(options.headers,undefined,'GET does not require authentication');
    const value = plain(shared);
    if(afterSharedGet) afterSharedGet();
    return {ok:true,json:async()=>value};
  }
  assert.equal(options.method,'DELETE', 'only the mocked shared store and local trash API are allowed');
  assert.ok(String(url).startsWith('__media?path='));
  localDeletes.push(decodeURIComponent(String(url).split('path=')[1]));
  return {ok:true,json:async()=>({ok:true})};
};
ImageMode.loadFolderIndex = async () => ImageMode.folders;
const storeFetch = w.fetch;
const defsUploads = [], uploadDefs = App.uploadDefs;
App.uploadDefs = key => defsUploads.push(key);
const role = (value, hasToken=true) => {
  if(hasToken) w.localStorage.setItem('vj.authToken','test-session');
  else w.localStorage.removeItem('vj.authToken');
  w.localStorage.setItem('vj.authInfo',JSON.stringify({user:value === 'guest' ? 'guest' : 'alice',role:value}));
  App.applyDeleteMode();
};
const q = s => d.querySelector(s);
const click = el => { assert.ok(el, 'click target exists'); el.click(); };
const change = el => el.dispatchEvent(new w.Event('change',{bubbles:true}));
const tile = name => [...d.querySelectorAll('#thumbGrid .thumb-tile, #imageFolderGrid .thumb-tile')]
  .find(el => el.dataset.fkey === name || (el.dataset.idx !== undefined && PRESETS[+el.dataset.idx].name === name));
const restore = async () => {
  click(q('#setUnhideVisuals'));
  assert.equal(typeof App._confirmClose,'function', 'Restore asks before clearing the shared hidden list');
  click([...d.body.lastElementChild.querySelectorAll('button')].find(b=>b.textContent.startsWith('OK')));
  await tick();
};
const confirmDelete = async el => {
  click(el.querySelector('.visual-del-btn'));
  assert.equal(typeof App._confirmClose,'function', 'real confirmation opens');
  const buttons = [...d.body.lastElementChild.querySelectorAll('button')];
  click(buttons.find(b => b.textContent.startsWith('OK')));
  await tick();
};
const hidden = () => plain(App._hiddenVisuals());
const modeInput = q('#setDeleteMode');
const mode = on => { modeInput.checked = on; change(modeInput); };
const adminSection = q('#setAdminSection');
assert.equal(adminSection.style.display,'none','Admin starts hidden, including its heading');

(async()=>{
  // Load the real settings bindings with rendering-only dependencies stubbed.
  await tick();
  w.VJUI = {load:()=>({hideStats:'',thumbCols:4,acc:'#123456'}),jpFonts:[],apply(){},defaults:{}};
  w.CaptureSave = {init(){}};
  w.vjUserFonts = () => [];
  GL.shotFormatSupport = undefined;
  run(read('ui-settings.js'));
  const style = d.createElement('style'); style.textContent = read('style.css'); d.head.appendChild(style);
  w.localStorage.setItem('vj.deleteMode','1');
  for(const [r,token] of [['user',true],['guest',true],['admin',false]]){
    role(r,token);
    assert.equal(adminSection.style.display,'none');
    assert.equal(q('#setDeleteMode').closest('.row').style.display,'none');
    assert.equal(q('#setUnhideVisuals').closest('.row').style.display,'none');
    assert.equal(d.body.classList.contains('delete-mode'),false);
    assert.equal(modeInput.checked,false);
  }
  role('admin');
  assert.equal(adminSection.style.display,'');
  assert.equal(q('#setDeleteMode').closest('.row').style.display,'');
  assert.equal(d.body.classList.contains('delete-mode'),true);
  UI.populatePresets(); UI.refreshImageMode(); await tick();
  const materialTiles = [...d.querySelectorAll('#thumbGrid .thumb-tile:not(.import-tile), #imageFolderGrid .thumb-tile:not(.import-tile)')];
  assert.ok(materialTiles.length > 15);
  for(const t of materialTiles){
    const b = t.querySelector('.visual-del-btn'); assert.ok(b, t.textContent);
    assert.equal(w.getComputedStyle(b).display,'flex');
    assert.equal(w.getComputedStyle(b).position,'absolute');
    assert.equal(w.getComputedStyle(t).position,'relative');
    assert.equal(b.style.top,'2px'); assert.equal(b.style.right,'2px');
  }
  // jsdom has no layout engine; PC/mobile geometry is verified visually by Claude.
  mode(false);
  assert.equal(adminSection.style.display,'','admin can still restore hidden Visuals with Delete Mode off');
  for(const b of d.querySelectorAll('.visual-del-btn')){
    const own = b.classList.contains('own-del');
    assert.equal(w.getComputedStyle(b).display,own ? 'flex' : 'none'); assert.equal(b.disabled,!own);
  }
  const before = hidden(); await App.hideVisual('Test Shader');
  assert.deepEqual(hidden(),before, 'admin cannot hide with Delete Mode off');
  mode(true);
  console.log('PASS: real Settings checkbox; admin-only rows and buttons; saved ON ignored for non-admin; shared corner styles');

  // Built-in tiles only affect the list. No slot, media index or preset index is removed.
  const preserved = JSON.stringify({slots:GL.slots,images:ImageMode.S});
  const builtins = ['Test Shader','Webcam Mirror','chrometype','symtype','photoshards','image','Transparent',
    'Built-in.mp4','image:images/logo.png','image:images/photo','image:images/another/photo','image:images/bundled'];
  for(const name of builtins){
    const target = tile(name); assert.ok(target, name);
    await confirmDelete(target);
    assert.ok(hidden().includes(name),name);
    assert.equal(tile(name),undefined,name+' removed from every category');
    q('#visualSearch').value = name.startsWith('image:') ? 'Built-in' : name;
    UI.applyVisualFilter(); assert.equal(tile(name),undefined,name+' absent from search');
    q('#visualSearch').value = ''; UI.applyVisualFilter();
  }
  assert.equal(JSON.stringify({slots:GL.slots,images:ImageMode.S}),preserved,'hiding never changes active rendering state');
  assert.deepEqual([...PRESETS],catalog,'MIDI/preset catalog and indices are retained');
  assert.ok(ImageMode._folderByDir('images/photo'),'hidden images remain loadable by presets');
  assert.equal(localDeletes.length,0, 'built-in root images and protected folders are not trashed');
  mode(false); await restore();
  assert.deepEqual(hidden(),[]);
  for(const name of builtins) assert.ok(tile(name),name+' restored even with Delete Mode off');
  assert.equal(defsUploads.length,0,'hidden list never uploads personal defs');
  assert.deepEqual(shared,[], 'Restore clears the shared store');
  mode(true);
  q('#visualSearch').value = 'Built-in image'; UI.applyVisualFilter();
  assert.equal(tile('image:images/logo.png').style.display,'');
  assert.equal(tile('image:images/photo').style.display,'none','Image section participates in search');
  q('#visualSearch').value = ''; UI.applyVisualFilter();
  console.log('PASS: Shader, camera, engines, transparent, Movie, single images and folders hide/restore; slots/catalog preserved; image search');

  mode(false);
  const importRoles = [['user',true],['guest',true],['admin',false],['user',true],['guest',false],['guest',false]];
  for(const name of ['image:(drop)image','image:(drop)folder','image:(drop)temporary','image:images/drop/local.png','image:images/imported','Imported.mp4']){
    role(...importRoles.shift());
    const own = tile(name).querySelector('.own-del');
    assert.ok(own); assert.equal(own.disabled,false); assert.equal(w.getComputedStyle(own).display,'flex');
    if(name === 'Imported.mp4') assert.equal(tile(name).querySelector('.gif-btn').style.right,'24px');
    await confirmDelete(tile(name));
    assert.equal(tile(name),undefined,name+' deleted');
    assert.ok(!hidden().includes(name),'deleted imports are not hidden entries');
  }
  assert.equal(imageDB.size,0); assert.equal(videoDB.size,0);
  assert.deepEqual(localDeletes,['images/drop/local.png','images/imported']);
  role('admin'); await restore();
  assert.equal(tile('Imported.mp4'),undefined,'Restore does not recreate deleted movies');
  assert.equal(tile('image:(drop)image'),undefined,'Restore does not recreate deleted images');
  console.log('PASS: browser image/folder/movie data removed; temporary imports removed; local imports trashed; Restore only unhides');

  mode(true);
  // Authorization is checked again after the confirmation dialog is already open.
  click(tile('Test Shader').querySelector('.visual-del-btn'));
  role('user');
  click([...d.body.lastElementChild.querySelectorAll('button')].find(b=>b.textContent.startsWith('OK')));
  await tick(); assert.deepEqual(hidden(),[]);
  const uploadCount = defsUploads.length;
  for(const [r,hasToken] of [['user',true],['guest',true],['admin',false]]){
    role(r,hasToken);
    const b = tile('Test Shader').querySelector('.visual-del-btn');
    b.dispatchEvent(new w.MouseEvent('click',{bubbles:true})); // forged click must still be rejected
    assert.equal(App._confirmClose,null);
    await App.hideVisual('Test Shader'); await App._setHiddenVisuals(['Test Shader']); await App.unhideVisuals();
    assert.deepEqual(hidden(),[]);
    mode(true); assert.equal(modeInput.checked,false);
  }
  assert.equal(defsUploads.length,uploadCount);
  dom.reconfigure({url:'https://aratanagara.github.io/gara/'}); role('admin');
  assert.equal(App._canManageVisuals(),false,'public gara rejects even a stored admin identity');
  assert.equal(adminSection.style.display,'none','public gara hides the entire Admin section');
  assert.equal(d.body.classList.contains('delete-mode'),false);
  dom.reconfigure({url:'http://localhost/'}); role('admin');
  w.localStorage.removeItem('vj.authToken');
  w.dispatchEvent(new w.StorageEvent('storage',{key:'vj.authToken'}));
  assert.equal(adminSection.style.display,'none','other-tab logout hides the entire Admin section');
  assert.equal(d.body.classList.contains('delete-mode'),false,'other-tab logout removes controls');
  console.log('PASS: non-admin direct/forged operations and pending confirmations rejected; public host and storage logout guarded');

  // Every user reads the same shared list, regardless of legacy personal defs or Share Defaults.
  App._defsOnBoot = false;
  w.localStorage.setItem('vj.def.visualHidden',JSON.stringify(['Test Shader']));
  shared = ['Webcam Mirror','image:images/photo'];
  for(const [r,hasToken] of [['admin',true],['user',true],['guest',true],['guest',false]]){
    role(r,hasToken); Prefs.set('user',r === 'admin' ? '' : r === 'user' ? 'bob' : 'guest');
    await App._loadServerDefs();
    assert.deepEqual(hidden(),shared);
    assert.ok(tile('Test Shader'),'legacy local hide ignored');
    assert.equal(tile('Webcam Mirror'),undefined); assert.equal(tile('image:images/photo'),undefined);
  }
  assert.equal(intervals.filter(i=>i.ms===60000).length,1,'one polling watcher');
  shared = ['chrometype']; intervals.find(i=>i.ms===60000).fn(); await tick();
  assert.deepEqual(hidden(),shared); assert.equal(tile('chrometype'),undefined);
  shared = ['Test Shader']; w.dispatchEvent(new w.Event('focus')); await tick();
  assert.deepEqual(hidden(),shared);
  shared = []; d.dispatchEvent(new w.Event('visibilitychange')); await tick();
  assert.deepEqual(hidden(),[]); assert.ok(tile('Test Shader'));
  // Public github.io and distributions without Account never request or apply this store.
  const nRequests = sharedRequests.length;
  App._visualHidden = ['Test Shader'];
  dom.reconfigure({url:'https://aratanagara.github.io/gara/'});
  await App._loadServerDefs();
  assert.deepEqual(hidden(),[]); assert.equal(sharedRequests.length,nRequests);
  dom.reconfigure({url:'http://localhost/'});
  const noAccount = vm.createContext({Prefs, document:d, window:w});
  const availableMethod = App._visualHiddenAvailable.toString().replace('_visualHiddenAvailable()', 'function available()');
  assert.equal(vm.runInContext('(' + availableMethod + ')()',noAccount),false);
  App._visualHidden = [];
  Prefs.set('syncTimeout','offline'); role('admin'); mode(true);
  await App._loadServerDefs(); assert.equal(sharedRequests.length,nRequests,'Offline makes no shared request');
  await assert.rejects(App.hideVisual('Test Shader'),/offline/);
  Prefs.set('syncTimeout','none');
  console.log('PASS: shared GET for admin/other User/guest/anonymous; startup, 60s, focus, visibility; Share Defaults OFF; public bypass');

  // GET failure or POST failure never claims success or changes the visible list.
  role('admin'); mode(true); shared = ['Webcam Mirror'];
  await App._loadHiddenVisuals(); failShared = true;
  await App._loadHiddenVisuals(); assert.deepEqual(hidden(),shared);
  await assert.rejects(App.hideVisual('Test Shader'),/503/);
  assert.deepEqual(hidden(),shared); failShared = false;
  w.fetch = async (url,opts={}) => opts.method === 'POST' ? {ok:false,status:401} : storeFetch(url,opts);
  await assert.rejects(App.hideVisual('Test Shader'),/401/);
  await assert.rejects(App.unhideVisuals(),/401/);
  assert.deepEqual(hidden(),shared);
  w.fetch = storeFetch;
  afterSharedGet = () => role('user');
  const postCount = () => sharedRequests.filter(r=>r.method==='POST').length;
  const nPosts = postCount();
  await assert.rejects(App.hideVisual('Test Shader'),/admin/);
  assert.equal(postCount(),nPosts,'role revoked during GET prevents POST');
  afterSharedGet = null; role('admin'); mode(true);
  // Fresh GET retains a hide from another administrator; queued local operations retain both additions.
  shared = ['photoshards'];
  await Promise.all([App.hideVisual('Test Shader'),App.hideVisual('chrometype'),App._loadHiddenVisuals()]);
  assert.deepEqual(hidden(),['photoshards','Test Shader','chrometype']);
  assert.equal(await App.unhideVisuals(),3); assert.deepEqual(shared,[]);
  console.log('PASS: failed GET/POST, revocation during GET, latest remote data, queued writes/pulls, shared Restore');

  App.uploadDefs = uploadDefs;
  App._defsOnBoot = true;
  let server = {visualHidden:['remote legacy'],mix:{opacity:1}}, posts=[];
  w.fetch = async (url,options={}) => {
    if(options.method === 'POST'){ posts.push(JSON.parse(options.body)); server=posts.at(-1); return {ok:true}; }
    return {ok:true,json:async()=>plain(server)};
  };
  for(const r of ['admin','user','guest']){
    role(r);
    server = {visualHidden:['remote legacy'],mix:{opacity:1}};
    for(const key of Object.keys(w.localStorage)) if(key.startsWith('vj.def.')) w.localStorage.removeItem(key);
    App._defsBase = {visualHidden:JSON.stringify(['old']),mix:JSON.stringify(server.mix)};
    w.localStorage.setItem('vj.defsBase',JSON.stringify(App._defsBase));
    w.localStorage.setItem('vj.def.visualHidden',JSON.stringify(['forged']));
    w.localStorage.setItem('vj.def.mix',JSON.stringify({opacity:0.5}));
    assert.equal('visualHidden' in App._localDefs(),false);
    assert.ok(!plain(Prefs.unsentDefs()).includes('visualHidden'));
    const fetched = await App._fetchServerDefs(); assert.equal('visualHidden' in fetched,false);
    const qBefore = App._defsQ; App.uploadDefs('visualHidden'); assert.equal(App._defsQ,qBefore);
    await App._pushDefs();
    assert.equal('visualHidden' in posts.at(-1),false); assert.equal(posts.at(-1).mix.opacity,0.5);
    App._applyServerDefs({visualHidden:['must not apply'],mix:{opacity:0.5}});
    assert.deepEqual(hidden(),[]); assert.equal('visualHidden' in App._defsBase,false);
    w.localStorage.removeItem('vj.def.visualHidden');
    assert.equal(await App._pushDefs(),null,'old key removal does not trigger defs POST');
  }
  console.log('PASS: legacy visualHidden excluded from defs read/apply/upload/removal/unsent checks for every role');
  dom.window.close();
})().catch(err=>{console.error(err);dom.window.close();process.exitCode=1;});
