// C026 GLITCH TYPE: Color は Layout ごとの保存値 (layoutVals) に入らず、全 Layout 共通。前に保存した色が残っていても読まない
const assert=require('assert'), path=require('path'), vm=require('vm'), fs=require('fs');
const ctx={console, document:{createElement:()=>({getContext:()=>({}), width:1920, height:1080})}, App:{deadParam:v=>v}, window:{}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','mode','texts.js'),'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','mode','glitchtype.js'),'utf8')+'\n;this.GT=GlitchType;', ctx);
const GT=ctx.GT, plain=x=>JSON.parse(JSON.stringify(x));
const colors=plain(GT.BLOCKS.color);
assert.deepEqual(colors,['ink','paper','accent','base','scrColor']);
for(const k of colors) assert.ok(!GT.LOOK_KEYS.includes(k), k+' is not saved per Layout');
for(const k of GT.BLOCKS.type) assert.ok(!GT.LOOK_KEYS.includes(k), k+' (Type) is not saved per Layout');
for(const k of ['cols','margin','gauge','cursor']) assert.ok(GT.LOOK_KEYS.includes(k), k+' is still saved per Layout');
// Save Layout は色を保存しない
GT.P.ink=[0.1,0.2,0.3]; GT.P.cols=150; GT.saveLayout('hero');
assert.ok(!('ink' in GT.P.layoutVals.hero)); assert.equal(GT.P.layoutVals.hero.cols,150);
// 前に色ごと保存した Layout を選んでも、色は今の値のまま (ほかの見た目の値は読む)
GT.P.layoutVals={giant:{cols:220,size:999,ink:[1,0,0],paper:[0,0,0],accent:[0,1,0],base:[0,0,1],scrColor:[1,1,0]}};
GT.P.ink=[0.06,0.06,0.06]; GT.P.paper=[0.93,0.92,0.89]; GT.P.cols=100; GT.P.size=77;
GT.loadLayout('giant');
assert.equal(GT.P.cols,220); assert.equal(GT.P.size,77); assert.deepEqual(plain(GT.P.ink),[0.06,0.06,0.06]); assert.deepEqual(plain(GT.P.paper),[0.93,0.92,0.89]);
// Layout = Auto の描画でも、引いた Layout の保存値から色を重ねない
GT.P.layout='auto'; GT.P.cols=100;
const o=GT._overlay(GT.P,'giant');
assert.equal(o.cols,220); assert.deepEqual(plain(o.ink),[0.06,0.06,0.06]); assert.deepEqual(plain(o.scrColor),plain(GT.P.scrColor));
console.log('glitchtype-layout-color: Color is shared by all Layouts (not saved / loaded / overlaid per Layout); other Layout values still apply');
