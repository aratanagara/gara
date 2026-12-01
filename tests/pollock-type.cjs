'use strict';
// Pollock: On のチェックを廃して量 > 0 で掛かる / 種類は FB の Mode と同じトグルボタン列。GPU を使わない検査
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// HTML: チェックボックスとセレクトが無く、種類は data-single のトグルボタン列
assert.ok(!/id="pxPollockOn"/.test(html), 'On のチェックボックスは無い');
const box = /<div id="pxPollockType" class="toggle-btns" data-single[^>]*>([\s\S]*?)<\/div>/.exec(html);
assert.ok(box, '種類はトグルボタン列');
assert.deepEqual([...box[1].matchAll(/data-type="(\w+)"/g)].map(m=>m[1]), ['gloss','matt','flat','metal']);
assert.ok(!/pollockOn/.test(source.replace(/if\(has\('pollockOn'\)\)[^\n]*/, '').replace(/\/\/[^\n]*pollockOn[^\n]*/g, '')), 'pollockOn は読み込み時の変換にしか残らない');

const storage = new Map();
const el = ()=>({ addEventListener(){}, querySelectorAll:()=>[], querySelector:()=>null, dataset:{}, style:{}, classList:{toggle(){},add(){},remove(){},contains:()=>false} });
const document = { addEventListener(){}, querySelector:()=>null, querySelectorAll:()=>[], getElementById:()=>null, createElement:el, body:el(), documentElement:el() };
const ctx = vm.createContext({
  document, window:{addEventListener(){}, matchMedia:()=>({matches:false})}, navigator:{}, matchMedia:()=>({matches:false}),
  performance:{now:()=>1000}, Event, localStorage:{getItem:k=>storage.get(k) ?? null, setItem:(k,v)=>storage.set(k,String(v)), removeItem:k=>storage.delete(k)},
  setTimeout(){}, clearTimeout(){}, requestAnimationFrame(){}, I18n:{t:s=>s}, console, PRESETS:[],
});
vm.runInContext(source, ctx, {filename:'app.js'});
const App = vm.runInContext('App', ctx);

assert.ok(!('pollockOn' in App.post), '工場出荷値に pollockOn は無い');
assert.ok(App.POST_AMOUNT_KEYS.has('pollock') && !App.POST_AMOUNT_KEYS.has('pollockOn'));
// 保存値の読み込み: On が切れていたものは量 0 (見え方を変えない)。On だったものは量のまま
const m = p=>JSON.parse(JSON.stringify(App.migratePollockPost(p)));
assert.deepEqual(m({pollockOn:0, pollockType:'matt', pollock:.42}), {pollockType:'matt', pollock:0});
assert.deepEqual(m({pollockOn:1, pollockType:'flat', pollock:.42}), {pollockType:'flat', pollock:.42});
assert.deepEqual(m({pollockMetal:.7}), {pollockType:'metal', pollock:.7});
console.log('PASS: Pollock は量 > 0 で掛かり、種類はトグルボタン列。旧 pollockOn は読み込みで量へ畳む');
