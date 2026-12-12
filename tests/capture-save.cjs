'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const { EventEmitter } = require('node:events');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'capture-save.js'), 'utf8');
function browser(supported = true){
  const prefs = new Map(), notices = [], elements = new Map();
  for(const id of ['setCaptureDest', 'setCaptureFolder', 'setCaptureStatus']) elements.set(id, {
    value:'', disabled:false, textContent:'', events:{}, option:{},
    querySelector(){ return this.option; }, addEventListener(type, fn){ this.events[type] = fn; },
  });
  const context = vm.createContext({
    window:{ isSecureContext:true, ...(supported ? {showDirectoryPicker:async () => context.selected} : {}) },
    document:{getElementById:id => elements.get(id)},
    Prefs:{get:(k,d) => prefs.get(k) ?? d, set:(k,v) => prefs.set(k,v)},
    I18n:{t:(s,args) => s.replace(/\{0\}/g,args?.[0] || ''), bind:(el,s,prop,args) => {el[prop]=s.replace(/\{0\}/g,args?.[0] || '');}},
    toast:msg => notices.push(msg), URL, Blob,
  });
  const api = vm.runInContext(source + '\nCaptureSave', context);
  api.storedHandle = async value => { if(value) context.stored = value; return context.stored; };
  return {api, context, prefs, notices, elements};
}
function directory(){
  const files = new Map(), calls = [];
  const handle = { name:'Captures', permission:'granted',
    async queryPermission(){ calls.push('query'); return this.permission; },
    async requestPermission(){ calls.push('request'); return this.permission === 'granted' ? 'granted' : this.permission = this.answer || 'granted'; },
    async getFileHandle(name, options){
      if(!files.has(name) && !options?.create) throw Object.assign(new Error(), {name:'NotFoundError'});
      if(options?.create) files.set(name, null);
      return {createWritable:async () => ({
        write:async blob => { if(handle.fail) throw new Error('disk full'); files.set(name, await blob.text()); },
        close:async () => calls.push('close'), abort:async () => calls.push('abort'),
      })};
    },
  };
  return {handle, files, calls};
}
(async () => {
  const b = browser(), d = directory();
  await b.api.init();
  assert.equal(b.elements.get('setCaptureDest').value, 'download');
  b.context.selected = d.handle;
  await b.api.choose();
  assert.equal(b.context.stored, d.handle);
  assert.equal(b.prefs.get('captureDestination'), 'folder');
  let downloads = 0;
  const save = (name='a.png') => b.api.save(new Blob(['capture']), name, b.api.prepare(), () => downloads++);
  d.files.set('a.png', 'existing');
  await Promise.all([save(), save()]);
  assert.deepEqual([...d.files.entries()], [['a.png','existing'],['a-1.png','capture'],['a-2.png','capture']]);
  d.handle.permission = 'prompt'; await save('permission.png');
  assert.ok(d.calls.includes('request'));
  d.handle.permission = 'prompt'; d.handle.answer = 'denied'; await save();
  assert.equal(downloads, 1);
  d.handle.permission = 'granted'; d.handle.fail = true; await save('full.png');
  assert.equal(downloads, 2); assert.ok(d.calls.includes('abort'));
  b.context.window.showDirectoryPicker = async () => { throw Object.assign(new Error(), {name:'AbortError'}); };
  await b.api.choose(); assert.equal(b.api.handle, d.handle); assert.equal(b.prefs.get('captureDestination'), 'folder');
  b.api.storedHandle = async () => { throw new Error('quota'); };
  b.context.window.showDirectoryPicker = async () => ({name:'Other'});
  await b.api.choose(); assert.equal(b.api.handle, d.handle);
  const unsupported = browser(false); unsupported.prefs.set('captureDestination','folder');
  await unsupported.api.init();
  assert.equal(unsupported.prefs.get('captureDestination'), 'download');
  assert.equal(unsupported.elements.get('setCaptureDest').option.disabled, true);
  const restored = browser(); restored.context.stored = d.handle; restored.prefs.set('captureDestination','folder');
  await restored.api.init(); assert.equal(restored.api.handle,d.handle); assert.equal(restored.api.folderMode(),true);
  const native = browser(false); let saved = false;
  native.context.window.garaCapture = {directory:async () => ({name:'/Captures'}), save:async () => {saved=true;}};
  native.prefs.set('captureDestination','folder'); await native.api.init();
  await native.api.save(new Blob(['native']), 'native.mov', native.api.prepare(), () => downloads++);
  assert.equal(saved,true); assert.equal(downloads,2);
  native.context.window.garaCapture.save = async () => { throw Error('missing folder'); };
  await native.api.save(new Blob(['native']), 'native.mov', native.api.prepare(), () => downloads++);
  assert.equal(downloads,3);
  console.log('PASS browser: default, selection, persistence, permission renewal/denial, collision queue, cancellation, quota/write failure, unsupported fallback, native dispatch');

  const tmp = fs.mkdtempSync('/private/tmp/gara-capture-test-');
  try{
    const output = path.join(tmp,'captures'); fs.mkdirSync(output);
    const handlers = {}, frame = {url:'http://127.0.0.1:1234/index.html'}, wc = {mainFrame:frame, downloadURL:url => urls.push(url)}, win = {webContents:wc};
    const urls = [], event = {sender:wc,senderFrame:frame};
    let canceled = false;
    const args = {app:{getPath:() => tmp}, dialog:{showOpenDialog:async () => ({canceled,filePaths:[output]})},
      ipcMain:{removeHandler(){},handle:(name,fn) => handlers[name]=fn}, getWindow:() => win, origin:'http://127.0.0.1:1234'};
    const api = require('../desktop/capture-save').captureSave(args);
    assert.equal(handlers['capture:directory'](event),null);
    await handlers['capture:choose'](event);
    assert.equal(fs.readFileSync(path.join(tmp,'capture-directory.txt'),'utf8'),output);
    canceled = true; assert.equal(await handlers['capture:choose'](event),null);
    for(const bad of [{sender:{},senderFrame:frame}, {sender:wc,senderFrame:{url:frame.url}}])
      assert.throws(() => handlers['capture:directory'](bad), /Untrusted/);
    for(const [url,name] of [['https://example.com/x','a.png'], ['blob:http://127.0.0.1:1234/id','../a.png'], ['blob:http://127.0.0.1:1234/id','a.json']])
      assert.throws(() => handlers['capture:save'](event,url,name),/Invalid/);
    fs.writeFileSync(path.join(output,'a.png'),'existing');
    const item = () => Object.assign(new EventEmitter(), {getURL:() => urls.shift(),setSavePath(p){ this.target=p; }});
    const promises = [1,2].map(i => handlers['capture:save'](event,'blob:http://127.0.0.1:1234/'+i,'a.png'));
    const first=item(), second=item();
    assert.equal(api.handleDownload({},first,wc),true); assert.equal(api.handleDownload({},second,wc),true);
    assert.equal(path.basename(first.target),'a-1.png'); assert.equal(path.basename(second.target),'a-2.png');
    first.emit('done',{},'completed'); second.emit('done',{},'completed'); await Promise.all(promises);
    const failed = handlers['capture:save'](event,'blob:http://127.0.0.1:1234/fail','a.mov');
    const broken=item(); api.handleDownload({},broken,wc); broken.emit('done',{},'interrupted');
    await assert.rejects(failed,/interrupted/);
    assert.equal(api.handleDownload({}, {getURL:() => 'other'},wc),false);
    require('../desktop/capture-save').captureSave(args);
    assert.equal(handlers['capture:directory'](event).name,output);
    console.log('PASS Electron: directory persistence, cancellation, IPC sender/URL/name validation, download routing, collision reservations, interrupted download, unrelated downloads');
  }finally{ fs.rmSync(tmp,{recursive:true,force:true}); }
})().catch(err => { console.error(err); process.exitCode=1; });
