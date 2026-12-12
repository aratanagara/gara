'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({
  window:{addEventListener(){}, requestIdleCallback(){}}, document:{addEventListener(){},querySelector(){return null;},getElementById(){return null;}},
  requestAnimationFrame(){}, navigator:{}, console, performance, localStorage:{getItem:()=>null},
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8'), ctx);
const {GL, UI, App} = vm.runInContext('({GL,UI,App})', ctx);

const src = id=>'// '+id+'\nvoid main(){}';
const mk = (id, ...shaders)=>({id, state:{slots:{A:{kind:'shader', src:src(shaders[0])}, B:shaders[1] ? {kind:'shader', src:src(shaders[1])} : {kind:'none'}}}});
const lib = [mk('p1','s1'), mk('p2','s2'), mk('p3','s3'), mk('p4','s4'), mk('p5','s5')];
App._loadPresetLib = ()=>lib;
App._presetShaderSources = st=>['A', 'B'].map(k=>st.slots[k].src).filter(Boolean);
App.folders = ()=>[{id:'f1', items:['p3', 'p4']}];
App.frameBudgetMs = ()=>16.7;
const ids = ()=>App._presetPreloadOrder().map(p=>p.id).join(',');

// 順序: (a) 選択中・ホバー中 → (b) 表示中 (フォルダが閉じていれば未収納、開いていれば中身) → (c) 残り。各組は一覧の順
assert.equal(ids(), 'p1,p2,p5,p3,p4');
UI._hoverPresetId = 'p4';
assert.equal(ids(), 'p4,p1,p2,p5,p3');
App._lastPresetId = 'p5';
assert.equal(ids(), 'p4,p5,p1,p2,p3');
UI._hoverPresetId = null; App._lastPresetId = null;
UI._openFolder = {preset:'f1'};
assert.equal(ids(), 'p3,p4,p1,p2,p5');
UI._openFolder = {};

// キュー: 順に積み、上限 (PRE_MAX - 既にあるキャッシュ) を超えない
App._presetPrecompileReady = App._extShadersLoaded = true;
App._queueCodePreinit = ()=>{};
App._preloadShow = ()=>{};
App._schedulePresetPrecompile = ()=>{};
GL._parallelCompileExt = {};
GL._pre = new Map([['x', {}]]);
GL.slots = {A:{}, B:{}};
GL._pendingCompiles = [];
GL.PRE_MAX = 4;
ctx.window.requestIdleCallback = ()=>{};
App._queuePresetPrecompile();
assert.equal(App._presetPrecompileQueue.map(i=>i.src).join('|'), [src('s1'), src('s2'), src('s5')].join('|'));
assert.equal(App._preload.shTotal, 3);

// 中断: 切替中・CrashGuard の復旧中・描画の遅れ・コンパイル待ちの間は進めない。余裕があれば 1 回に 1 つ
const compiled = [];
GL.precompile = s=>{ compiled.push(s); GL._pre.set(s, {}); };
GL._compileHoldsUI = ()=>false;
GL.gl = {isContextLost:()=>false};
GL.lastDt = 0.016;
const room = {timeRemaining:()=>10};
App._pendingPresetApply = true;
assert.equal(App._presetPrecompileStep(room), false);
App._pendingPresetApply = false;
ctx.CrashGuard = {_busy:true};
assert.equal(App._presetPrecompileStep(room), false);
ctx.CrashGuard._busy = false;
GL.lastDt = 0.1;
assert.equal(App._presetPrecompileStep(room), false);
GL.lastDt = 0.016;
assert.equal(App._presetPrecompileStep({timeRemaining:()=>1}), false);
assert.equal(compiled.length, 0);
assert.equal(App._presetPrecompileStep(room), true);
assert.equal(compiled.join('|'), src('s1'));
assert.equal(App._preload.shDone, 1);

// キャッシュが満杯になったら残りのシェーダは捨てる (演奏中に使ったプログラムを追い出さない)
assert.equal(App._presetPrecompileStep(room), true);
assert.equal(GL._pre.size, 3);
GL._pre.set('y', {});
App._presetPrecompileStep(room);
assert.equal(App._presetPrecompileQueue.length, 0);
assert.equal(compiled.length, 2);
assert.equal(App._preload.shTotal, App._preload.shDone);
console.log('PASS: preset preload order, cap, gating, abort');
