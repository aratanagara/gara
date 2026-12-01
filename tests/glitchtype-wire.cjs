// C026 GLITCH TYPE の Wireframe: OFF (既定) は 3d9243e と同じ描画命令、ON は大きい字・太い罫線だけ輪郭線
const assert=require('assert'), path=require('path');
const vm=require('vm'), fs=require('fs');
const file=path.join(__dirname,'..','mode','glitchtype.js');
const mk=()=>{ const log=[]; const h={get(t,k){ if(k==='log') return log; if(k==='getTransform') return ()=>({a:1,b:0,c:0,d:1,e:0,f:0}); return (...a)=>{ log.push([k,...a.map(v=>typeof v==='object'?JSON.stringify(v):v)]); return {width:10}; }; }, set(t,k,v){ log.push(['set',k,v]); return true; }}; return new Proxy({},h); };
const ctx={console, document:{createElement:()=>({getContext:()=>mk(), width:1920, height:1080})}, App:{deadParam:v=>v}, window:{}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','mode','texts.js'),'utf8'), ctx);
vm.runInContext(fs.readFileSync(file,'utf8')+'\n;this.GT=GlitchType;', ctx);
const GT=ctx.GT; GT.cv={width:1920,height:1080}; GT._lay=null;
const out=[];
const F={col:{base:[0,0,0],accent:[1,0,0],scr:[1,0,0],ink:[0,0,0]},T:5,H:1080,W:1920};
GT._colOf=(F,c)=>[0.1,0.2,0.3];
for(const P of [{},{topRuleW:600,botRuleW:600,ruleW:300},{mainStyle:1},{mainStyle:2,numStyle:1}]){
  Object.assign(GT.P,GT.PDefaults||{},P);
  const L={rules:[{x:10,y:20,w:500,h:8,band:'top'},{x:10,y:300,w:6,h:400,color:'accent'},{x:40,y:900,w:900,h:30}],m:40,footLine:1000,ruleH:4};
  let c=mk(); GT._layT0=0; GT._drawRules(c,F,L,1); out.push(c.log);
  for(const px of [12,60,200]){ c=mk(); GT._cursor(c,{x:5,y:5,rot:0},100,200,px,[1,0,0],1); out.push(c.log);
    for(const role of ['main','num','sub']){ c=mk(); GT._drawItems(c,{role,px,x:0,y:0,font:px+'px A'},[{ch:'A',x:0,y:0,col:[1,0,0],key:false},{ch:'B',x:10,y:0,col:[0,0,0],key:true}]); out.push(c.log); } }
}
assert.equal(GT.PDefaults.wire,0);
// Captured from 3d9243e (Wireframe なし): rules / block cursor / main・num・sub blocks at 12・60・200px, four styles.
assert.equal(require('crypto').createHash('sha256').update(JSON.stringify(out)).digest('hex'),'081f9a03e888e7e6462137c01e3fd60750446ea0328e213c75de9ef5469030bd');
Object.assign(GT.P,GT.PDefaults,{wire:1,wireMin:60,wireW:100});
const ops=fn=>{ const c=mk(); fn(c); return c.log.map(e=>e[0]); };
const block=px=>ops(c=>GT._drawItems(c,{role:'main',px,x:0,y:0,font:px+'px A'},[{ch:'A',x:0,y:0,col:[0,0,0],key:false}]));
assert.ok(!block(12).includes('drawImage') && block(12).includes('fillText'),'small type stays filled');
assert.ok(block(200).includes('drawImage') && !block(200).includes('fillText'),'large type becomes an outline');
const rules=ops(c=>GT._drawRules(c,F,{rules:[{x:0,y:0,w:500,h:2},{x:0,y:100,w:500,h:40}]},1));
assert.deepEqual(rules.filter(k=>k==='fillRect' || k==='strokeRect'),['fillRect','strokeRect'],'thin rules stay filled, thick bands become frames');
assert.ok(ops(c=>GT._cursor(c,{x:0,y:0,rot:0},0,0,200,[1,0,0],1)).includes('strokeRect'),'large block cursor becomes a frame');
assert.ok(ops(c=>GT._cursor(c,{x:0,y:0,rot:0},0,0,12,[1,0,0],1)).includes('fillRect'),'small block cursor stays filled');
console.log('glitchtype-wire: Off = 3d9243e draw calls; On = large type / thick rules / block cursor as outlines, small type filled');
