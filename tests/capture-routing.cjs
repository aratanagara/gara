'use strict';
// Execute the existing screenshot and recorder entry points with encoders/canvas stubbed.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const { File } = require('node:buffer');
const source = fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const prefs = new Map(), saved = [], downloads = [], shares = [], prepare = [];
let folder = false, unsupportedWebp = false;
const target = {destination:'test-folder'};
const track = {requestFrame(){},stop(){},readyState:'live',enabled:true};
class Stream {
  constructor(tracks=[track]){this.tracks=tracks;}
  getVideoTracks(){return this.tracks;} getAudioTracks(){return [];} getTracks(){return this.tracks;}
}
class Recorder {
  static isTypeSupported(type){return type.startsWith('video/webm');}
  constructor(stream,opts){this.stream=stream;this.opts=opts;}
  addEventListener(){} start(){} stop(){ this.ondataavailable({data:new Blob(['video'],{type:'video/webm'})});this.onstop(); }
}
const ctx=vm.createContext({
  console, Blob, File, Uint8Array, atob, URL, Date, Promise, MediaStream:Stream, MediaRecorder:Recorder,
  navigator:{userAgent:'desktop'}, window:{matchMedia:() => ({matches:false}),open(){}}, matchMedia:() => ({matches:false}),
  Prefs:{get:(k,d) => prefs.get(k) ?? d,on:() => false}, I18n:{t:s => s}, toast(){}, Diag:{log(){}},
  document:{body:{appendChild(){}},getElementById(){return null;},createElement(tag){
    if(tag==='canvas')return {width:1,height:1,toDataURL:mime=>'data:'+(unsupportedWebp&&mime==='image/webp'?'image/png':mime)+';base64,AQ==',
      getContext:() => ({createImageData:() => ({data:new Uint8Array(4)}),putImageData(){}})};
    return {click(){downloads.push(this.download);},remove(){}};
  }},
  CaptureSave:{prepare(){prepare.push('prepare');return target;},folderMode:() => folder,
    async save(blob,name,dest,download){saved.push({blob,name,dest,download});}},
  setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},cancelAnimationFrame(){},requestAnimationFrame(){},
  performance:{now:()=>1}, HTMLVideoElement:{prototype:{}},
});
vm.runInContext(`const GL={gl:{bindFramebuffer(){},readPixels(){}},render(){},_finalFBO:{w:1,h:1},canvas:{width:1,height:1,captureStream:()=>new MediaStream()},${source.slice(source.indexOf('  shotName(ext){'),source.indexOf('  // プリセットのサムネ用に最終出力'))}};`+
  source.slice(source.indexOf('const Record = {'),source.indexOf('const Projector = {'))+'\nglobalThis.api={GL,Record};',ctx);
const {GL,Record}=ctx.api;
(async()=>{
 for(const [fmt,ext,mime] of [['png','png','image/png'],['jpeg','jpg','image/jpeg'],['webp','webp','image/webp']]){
  prefs.set('shotFormat',fmt);folder=false;GL.screenshot();assert.ok(downloads.at(-1).endsWith('.'+ext));
  folder=true;GL.screenshot();assert.ok(saved.at(-1).name.endsWith('.'+ext));assert.equal(saved.at(-1).blob.type,mime);assert.equal(saved.at(-1).dest,target);
 }
 unsupportedWebp=true;GL.screenshot();assert.equal(saved.at(-1).blob.type,'image/png');assert.ok(saved.at(-1).name.endsWith('.png'));
 folder=false;ctx.navigator.userAgent='iPhone';ctx.navigator.canShare=()=>true;ctx.navigator.share=async data=>shares.push(data);
 const count=downloads.length;GL.screenshot();await Promise.resolve();assert.equal(shares.length,1);assert.equal(downloads.length,count);
 ctx.navigator.share=async()=>{throw Object.assign(new Error(),{name:'AbortError'});};GL.screenshot();await new Promise(r=>setImmediate(r));assert.equal(downloads.length,count);
 ctx.navigator.share=async()=>{throw new Error('share failure');};GL.screenshot();await new Promise(r=>setImmediate(r));assert.equal(downloads.length,count+1);
 ctx.navigator.userAgent='desktop';folder=true;
 for(const fmt of Object.values(Record.FORMATS)){
  Record._saveTarget=target;
  Record._mb={fmt,chain:Promise.resolve(),output:{finalize:async()=>{},target:{buffer:new Uint8Array([1,2]).buffer}}};
  assert.equal(await Record._stopMB(),true);
  assert.equal(saved.at(-1).blob.type,fmt.mime);assert.ok(saved.at(-1).name.endsWith('.'+fmt.ext));assert.equal(saved.at(-1).dest,target);
 }
 Record._watchStart=()=>{};
 assert.equal(Record.start(),true);assert.ok(Record.mr instanceof Recorder);assert.equal(Record.stop(),true);
 assert.ok(saved.at(-1).name.endsWith('.webm'));assert.equal(saved.at(-1).dest,target);assert.equal(await saved.at(-1).blob.text(),'video');
 const countBefore=downloads.length; saved.at(-1).download();assert.equal(downloads.length,countBefore+1);
 assert.ok(prepare.length>=10);
 console.log('PASS routing: PNG/JPEG/WebP download and folder MIME/extensions; unsupported format -> PNG; mobile share/cancel/error; MOV/MP4/WebM finalization and MediaRecorder fallback use selected destination');
})().catch(err=>{console.error(err);process.exitCode=1;});
