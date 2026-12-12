'use strict';
// node tests/postfx-grid-stretch.cjs — 描画の入口・拍・保存値を GPU なしで確認。
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const ctx = vm.createContext({
  console, matchMedia:()=>({matches:false}), performance:{now:()=>1000}, Event,
  document:{documentElement:{},addEventListener(){},querySelector(){return null;},querySelectorAll:()=>[],getElementById(){return null;}},
  window:{addEventListener(){},matchMedia:()=>({matches:false})}, navigator:{},
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
  I18n:{t:s=>s}, setTimeout(){},clearTimeout(){},requestAnimationFrame(){},
});
vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),ctx,{filename:'app.js'});
const {App,GL,MIDI} = vm.runInContext('({App,GL,MIDI})',ctx);
function draw(p, {safe=false, ready=true, beat=7.25, mode='beat', postClock=3.25, clock=9}={}){
  const uniforms={}, calls=[];
  App.beatMode=mode; App.visualBeat=()=>beat;
  const host={gridStretchProg:ready?{}:null, postClock, clock,
    gl:{getUniformLocation:(_,name)=>name,uniform1f:(name,value)=>{uniforms[name]=value;}},
    _runFinalPost(prog,key,setup){calls.push(key);setup(prog);},
  };
  GL._applyGridStretchPost.call(host,p,safe);
  return {uniforms,calls};
}
test('zero, safe mode and pending compilation bypass without allocating a pass',()=>{
  for(const p of [undefined,{}, {gridStretch:0,gridStretchLine:1},{gridStretch:-1}]) assert.deepEqual(draw(p).calls,[]);
  assert.deepEqual(draw({gridStretch:1},{safe:true}).calls,[]);
  assert.deepEqual(draw({gridStretch:1},{ready:false}).calls,[]);
});
test('effective amount reaches the shader unchanged, including the dead-zone onset',()=>{
  for(const raw of [0,0.05,0.099,0.1,0.15,0.5,1]){
    const p=App.effectivePost({gridStretch:raw}), before=JSON.stringify(p), result=draw(p);
    if(raw<0.1) assert.deepEqual(result.calls,[]);
    else {
      assert.deepEqual(result.calls,['_gridStretchTmp']);
      assert.equal(result.uniforms.uAmount,App.deadParam(raw));
      assert.ok(result.uniforms.uAmount>0);
    }
    assert.equal(JSON.stringify(p),before);
  }
});
test('layout is held within each beat, switches at the head and uses the shared drone clock',()=>{
  const p={gridStretch:1};
  for(const beat of [7,7.25,7.99999]) assert.equal(draw(p,{beat}).uniforms.uBeat,7);
  assert.equal(draw(p,{beat:8}).uniforms.uBeat,8);
  assert.equal(draw(p,{beat:-0.01}).uniforms.uBeat,-1);
  assert.equal(draw(p,{mode:'drone',postClock:3.999}).uniforms.uBeat,7);
  assert.equal(draw(p,{mode:'drone',postClock:4}).uniforms.uBeat,8);
  assert.equal(draw(p,{mode:'drone',postClock:null,clock:4.5}).uniforms.uBeat,9);
});
test('older presets get usable details and out-of-range details are bounded',()=>{
  assert.deepEqual(draw({gridStretch:1}).uniforms,{uAmount:1,uCount:0.5,uLine:0,uBeat:7});
  const u=draw({gridStretch:2,gridStretchCount:-3,gridStretchLine:4}).uniforms;
  assert.equal(u.uAmount,1);assert.equal(u.uCount,0);assert.equal(u.uLine,1);
  const invalid=draw({gridStretch:1,gridStretchCount:NaN,gridStretchLine:Infinity}).uniforms;
  assert.equal(invalid.uCount,0.5);assert.equal(invalid.uLine,0);
});
test('Glitch calls Grid Stretch directly after Barcode and before Datamosh',()=>{
  const calls=[];
  const host=new Proxy({gl:{}},{get:(target,key)=>key in target?target[key]:(...args)=>calls.push(key)});
  GL._apply2dUnit.call(host,'glitch',{},false);
  const i=calls.indexOf('_applyGridStretchPost');
  assert.ok(i>0); assert.equal(calls[i-1],'_applyBarcodePost'); assert.equal(calls[i+1],'_applyGlitchTrail');
  assert.equal(calls.filter(k=>k==='_applyGridStretchPost').length,1);
});
test('factory values, group Save/Reset and MIDI include all three keys; only Amount resets off',()=>{
  const factory=App.postFactoryDefaults();
  for(const [key,value] of Object.entries({gridStretch:0,gridStretchCount:0.5,gridStretchLine:0})){
    assert.equal(App.post[key],value); assert.equal(factory[key],value);
    assert.ok(App.POST_GROUPS.glitch.includes(key));
    assert.deepEqual(Array.from(MIDI.postRange[key]),[0,1]);
    assert.equal(App.POST_AMOUNT_KEYS.has(key),key==='gridStretch');
  }
});
