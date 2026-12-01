'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const storage = new Map();
const ctx = vm.createContext({
  window:{addEventListener(){}}, document:{addEventListener(){},querySelector(){return null;}},
  requestAnimationFrame(){}, navigator:{}, console, performance, localStorage:{getItem:k=>storage.get(k) || null},
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8'), ctx);
const {GL, UI, App} = vm.runInContext('({GL,UI,App})', ctx);
const slot = ()=>({kind:'shader', _presetName:'look', params:[], channels:[]});
GL.slots = {A:slot(), B:slot()};
GL._pre = new Map();
GL._pendingCompiles = [];
GL.PRE_MAX = 2;
UI.refreshAll = UI.showError = ()=>{};
GL.forceRenderOnce = ()=>{};
let links = 0, locations = 0, complete = true, linkOK = true;
const deleted = new Set();
GL.gl = {
  LINK_STATUS:1, isContextLost:()=>false,
  getProgramParameter:(_, key)=>key === 1 ? linkOK : complete,
  getShaderParameter:()=>true, getProgramInfoLog:()=>'test link error',
  getUniformLocation(){ locations++; return null; },
  deleteShader(){}, deleteProgram(p){ assert.ok(!deleted.has(p), 'double delete'); deleted.add(p); },
};
GL._startCompile = ()=>({fs:{}, prog:{id:++links}});
const source = id=>'// '+id+'\n// @param uAmount 0..10 = 1\n// @param uInk color = #000000\nvoid main(){}';
const a = source('a'), b = source('b'), c = source('c');
const amount = k=>GL.slots[k].params[0];
const ink = k=>GL.slots[k].params[1];
function load(k, src, params){ assert.equal(GL.compileSlot(k, src, {params}), true); return GL.slots[k].prog; }

// 同じスロット・別のスロット・別のプリセットから戻った場合。保存値、既定値、UI 参照は呼び出しごと。
const saved = [{name:'uAmount', value:7}, {name:'uInk', value:[1,0,0]}];
const a1 = load('A', a, saved), firstLocations = locations;
amount('A')._uiRange = {};
ink('A').value[1] = 1;
assert.equal(saved[1].value[1], 0);
storage.set('vj.def.sparam.look', JSON.stringify({uAmount:4}));
assert.equal(load('A', a), a1);
assert.equal(amount('A').value, 4);
assert.equal(amount('A')._uiRange, undefined);
assert.equal(ink('A').value.join(','), '0,0,0');
assert.equal(locations, firstLocations);
const a2 = load('B', a, saved);
assert.notEqual(a2, a1);
assert.equal(amount('B').value, 7);
assert.equal(amount('A').value, 4);
const b1 = load('A', b);
const calls = locations;
assert.equal(load('A', a, saved), a1);
assert.equal(locations, calls);
assert.equal(links, 3);

// 並列コンパイル中は元の絵を維持し、連打で取り消したプログラムだけを破棄する。
GL._parallelCompileExt = {COMPLETION_STATUS_KHR:2};
complete = false;
GL.precompile(c);
assert.equal(load('A', c), a1);
const pending = GL._pendingCompiles[0].entry;
GL._pollCompiles();
assert.equal(GL.slots.A.prog, a1);
assert.equal(load('A', b), b1);
assert.equal(deleted.has(pending.prog), true);
assert.equal(GL._pendingCompiles.length, 0);
GL.precompile(c);
GL.compileSlot('A', c);
complete = true;
GL._pollCompiles();
const c1 = GL.slots.A.prog;
assert.equal(GL.slots.A.src, c);
assert.ok(!deleted.has(c1) && !deleted.has(a2));

// キャッシュ満杯、A/B の同じソースを両方返す場合でも、使用中のプログラムは解放しない。
load('B', b);
assert.ok(GL._pre.size <= GL.PRE_MAX);
assert.ok(!deleted.has(c1) && !deleted.has(GL.slots.B.prog));
for(const key of ['d','e','f','g']) GL.precompile(source(key));
assert.equal(GL._pre.size, GL.PRE_MAX);
assert.ok(!deleted.has(c1) && !deleted.has(GL.slots.B.prog));
linkOK = false;
GL.compileSlot('A', source('bad'));
GL._pollCompiles();
assert.equal(GL.slots.A.prog, c1);
assert.match(GL.slots.A.errors,/test link error/);
linkOK = true;
load('A', c);
assert.equal(GL.slots.A.errors, '');
assert.equal(GL.slots.A.prog, c1);
console.log('PASS: reuse, per-slot state and defaults, async cancellation, eviction, failed links');
