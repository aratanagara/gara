'use strict';
// 3D Finish (仕上げ段) の契約。記録用の GL スタブで実際の経路を通す。ブラウザ / GPU は使わない。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..'), storage = new Map(), elements = new Map();
const ctx = vm.createContext({
  console, matchMedia:()=>({matches:false}), performance:{now:()=>1000}, Event,
  document:{documentElement:{},addEventListener(){},querySelector:s=>elements.get(s)||null,querySelectorAll:()=>[],getElementById:id=>elements.get('#'+id)||null},
  window:{addEventListener(){},matchMedia:()=>({matches:false})}, navigator:{},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  I18n:{t:s=>s}, setTimeout(){},clearTimeout(){},requestAnimationFrame(){},
});
for(const file of ['fx3d.js','app.js']) vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const {App,GL,Fx3d,UI,MIDI} = vm.runInContext('({App,GL,Fx3d,UI,MIDI})',ctx);
const source = fs.readFileSync(path.join(root,'app.js'),'utf8');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const factory = App.postFactoryDefaults();

const AMOUNTS = ['fx3dFinishOutline','fx3dFinishShade','fx3dFinishAO','fx3dFinishFog','fx3dFinishRim','fx3dFinishSpec','fx3dFinishTint'];
const SUBS = ['fx3dFinishOutlineWidth','fx3dFinishOutlineColor','fx3dFinishLightX','fx3dFinishLightY','fx3dFinishFogColor','fx3dFinishFogNear','fx3dFinishTintColor'];
const ALL = [...AMOUNTS, ...SUBS];

// ---- 既定値・登録 ----
for(const k of AMOUNTS){
  assert.equal(factory[k],0,k+' factory 0'); assert.equal(App.post[k],0,k+' startup 0');
  assert.ok(App.POST_AMOUNT_KEYS.has(k),k+' in POST_AMOUNT_KEYS'); assert.ok(!App.FX3D_AMOUNT_KEYS.has(k),k+' not scaled by 3D Amount');
  assert.deepEqual([...MIDI.postRange[k]],[0,1]);
}
for(const k of SUBS){ assert.ok(k in factory,k+' default'); assert.ok(!App.POST_AMOUNT_KEYS.has(k),k+' is a setting, not an amount'); }
for(const k of ALL) assert.ok(App.POST_GROUPS.fx3d.includes(k),k+' in POST_GROUPS.fx3d');
assert.deepEqual([...MIDI.postRange.fx3dFinishLightX],[-1,1]); assert.deepEqual([...MIDI.postRange.fx3dFinishLightY],[-1,1]);
assert.equal(factory.fx3dFinishLightX,-0.5); assert.equal(factory.fx3dFinishLightY,0.6);
assert.equal(MIDI._paramLabel('__post__fx3dFinishOutline'),'Finish Outline');
assert.equal(MIDI._paramLabel('__post__fx3dFinishLightX'),'Light Dir X');
for(const k of ['fx3dFinishOutlineColor','fx3dFinishFogColor','fx3dFinishTintColor']) assert.ok(!/Color/.test(String(MIDI._paramLabel('__post__'+k)).replace(k,'')),'colors follow the hatchInk convention (no label)');
for(const k of ['fx3dFinishOutlineWidth','fx3dFinishLightX','fx3dFinishLightY','fx3dFinishFogNear']) assert.ok(App.AUDIO_MOD_EXCLUDE[k],k+' excluded from Audio Drive');
for(const k of AMOUNTS) assert.ok(!App.AUDIO_MOD_EXCLUDE[k],k+' follows Audio Drive');
App._audioEnv=()=>0.6;
{
  const raw={...factory,audioFx:1,fx3dFinishOutline:0.4,fx3dFinishLightX:-0.5,fx3dFinishOutlineWidth:0.3};
  const e=App.effectivePost(raw);
  assert.ok(e.fx3dFinishOutline>App.deadParam(0.4),'Drive lifts the amount');
  assert.equal(e.fx3dFinishLightX,App.deadParam(-0.5)); assert.equal(e.fx3dFinishOutlineWidth,App.deadParam(0.3));
  assert.equal(e.fx3dFinishOutlineColor,'#000000','colors pass through');
}
App._audioEnv=null;

// ---- UI: Finish 見出しは Settings の手前。横線・norand・sub-of ----
const section = html.slice(html.indexOf('<h3>3D '),html.indexOf('<h3>Pattern'));
const iFinish = section.indexOf('>Finish</h4>'), iSettings = section.indexOf('>Settings</h4>');
assert.ok(iFinish>0 && iFinish<iSettings,'Finish heading precedes Settings');
assert.match(section.slice(iFinish-120,iFinish),/<hr class="param-group-divider">\s*<h4 class="sub-label" style="margin:10px 0 4px">$|<hr class="param-group-divider">\s*<h4[^>]*$/);
assert.match(section.slice(iFinish,iSettings),/<hr class="param-group-divider">\s*<h4/);
const finishHtml = section.slice(iFinish,iSettings);
const idOf = k=>'px'+k[0].toUpperCase()+k.slice(1);
const ids = new Map([...source.matchAll(/slid\('([^']+)',\s*'([^']+)'/g)].map(m=>[m[1],m[2]]));
for(const k of ALL){
  const id=idOf(k), tag=finishHtml.match(new RegExp('<input[^>]*id="'+id+'"[^>]*>'));
  assert.ok(tag,id+' exists in Finish block'); assert.ok(tag[0].includes('data-norand="1"'),id+' norand');
  assert.match(source,new RegExp("set\\('"+id+"'"),id+' set() in refreshPost');
  if(!/Color$/.test(k)) assert.equal(ids.get(id),k,id+' slid');
  else assert.match(source,new RegExp("\\['"+id+"','"+k+"'\\]"),id+' color handler');
}
for(const k of AMOUNTS) assert.ok(!finishHtml.match(new RegExp('id="'+idOf(k)+'"[^>]*data-sub-of')),k+' is a main row');
for(const k of SUBS) assert.ok(finishHtml.match(new RegExp('id="'+idOf(k)+'"[^>]*data-sub-of')),k+' is a sub row');
assert.ok(AMOUNTS.every((k,i)=>i===0||finishHtml.indexOf('id="'+idOf(AMOUNTS[i-1])+'"')<finishHtml.indexOf('id="'+idOf(k)+'"')),'row order');
vm.runInContext(fs.readFileSync(path.join(root,'i18n.js'),'utf8'),ctx);
for(const m of finishHtml.matchAll(/title="([^"]+)"/g)){
  const en=ctx.window.I18n.t(m[1]);
  assert.ok(/^[\x20-\x7e]/.test(en)||/Outline|Shading|Darken|Fade|Rim|Specular|Color|Light|Where|Tint/.test(en),'translated: '+m[1]);
  assert.notEqual(en,m[1],'EN dictionary has: '+m[1]);
}

// ---- 描画経路 ----
let nextId=0; const calls=[], renders=[];
const gl=new Proxy({}, {get(o,k){
  if(k in o) return o[k];
  if(/^[A-Z_0-9]+$/.test(k)) return o[k]=++nextId;
  return o[k]=(...args)=>{
    calls.push([k,...args]);
    if(k.startsWith('create')) return {id:++nextId};
    if(k==='getUniformLocation') return {p:args[0],name:args[1]};
    if(k.startsWith('uniform') && args[0]) (args[0].p.u||={})[args[0].name]=args.slice(1);
  };
}});
GL.gl=gl; GL.clock=1; GL._finalFBO={w:640,h:360,tex:{},fbo:{}};
GL.slots={A:{kind:'none',params:[]},B:{kind:'none',params:[]}};
GL._ovSync=()=>null; GL._fx3dBgUnder=()=>{}; GL._fx3dOverProg={}; GL._fx3dOverProgram=()=>GL._fx3dOverProg;
GL.foldStackProg={}; GL.foldProg={};
GL._fx3dHeight={valid:true,frame:GL.frame};
vm.runInContext(fs.readFileSync(path.join(root,'fx3d-extrude.js'),'utf8'),ctx,{filename:'fx3d-extrude.js'});
const realExtrude=Fx3d.EXTRA.extrude; assert.ok(realExtrude&&realExtrude.render);
for(const n of Fx3d.ORDER) Fx3d.EXTRA[n]={foldHook:true,spikes:true};
let renderOk=true;
Fx3d.render=(name,o)=>{
  renders.push({name,depth:Fx3d.finishDepth,heightOnly:!!o.heightOnly,proj:Fx3d.finishProj});
  if(!o.heightOnly) Fx3d.noteProj([1.5,0,0,0, 0,1.5,0,0, 0,0,-1.002,-1, 0,0,-0.06,0],1.35+renders.length);
  return renderOk;
};
App.visualBeat=()=>1;
const runStage=(post)=>{ App.post={...factory,fx3dPop:'off',...post}; const p=App.effectivePost(App.post); Fx3d.popFrame(p,false); renders.length=0; calls.length=0; GL._apply3dFx(p,false); return p; };
const depthTexCalls=()=>calls.filter(c=>c[0]==='texImage2D'&&c[3]===gl.DEPTH_COMPONENT24);
const finishUniforms={};
GL.fx3dFinishProg={};
let passes=0;
GL._runFinalPost=(pr,tmp,bind)=>{ passes++; assert.equal(tmp,'_fx3dFinishTmp'); bind(pr,640,360); };

// 既定 0: 深度の準備も仕上げ段も呼ばれない
for(const stack of ['build','chain']){
  GL._fx3dFBO=null;
  const p=runStage({fx3dStack:stack,fx3dPhoto:0.8,fx3dLayer:0.8});
  assert.ok(renders.length>0);
  assert.ok(renders.every(r=>r.depth===false),'no depth write requested at defaults');
  assert.equal(depthTexCalls().length,0,'no depth texture at defaults'); assert.ok(GL._fx3dFBO.depth && !GL._fx3dFBO.depthTex,'RBO as before');
  assert.equal(calls.filter(c=>c[0]==='clear').length,0,'no extra depth clear at defaults');
  assert.equal(GL._fx3dFinT,null); passes=0;
  assert.equal(GL._applyFx3dFinish(p,false,false),false); assert.equal(passes,0);
  assert.equal(Fx3d.finishDepth,false);
}
assert.equal(GL._fx3dFinishParams(App.effectivePost({...factory,fx3dFinishLightX:0.9,fx3dFinishFogNear:1,fx3dFinishOutlineWidth:1})),null,'settings alone do nothing');
assert.equal(GL._fx3dFinishParams(App.effectivePost({...factory,fx3dFinishOutline:0.09})),null,'inside the dead zone = 0');
assert.ok(GL._fx3dFinishParams(App.effectivePost({...factory,fx3dFinishOutline:0.1})));

// 各パラメータで uniform が渡る
const uniformsFor=(post)=>{
  const p=runStage({fx3dStack:'build',fx3dLayer:0.8,...post}); passes=0; GL.fx3dFinishProg={};
  assert.equal(GL._applyFx3dFinish(p,false,false),true); assert.equal(passes,1);
  return GL.fx3dFinishProg.u;
};
{
  const u=uniformsFor({fx3dFinishOutline:0.7,fx3dFinishOutlineWidth:1,fx3dFinishOutlineColor:'#ff0000'});
  assert.equal(u.uOutline[0],App.deadParam(0.7)); assert.equal(u.uOutW[0],4); assert.equal(JSON.stringify(u.uOutCol[0]),JSON.stringify([1,0,0]));
  assert.equal(u.uShade[0],0); assert.equal(u.uAO[0],0); assert.equal(u.uFog[0],0);
  assert.equal(u.uProj[0].length,undefined); assert.equal(JSON.stringify(u.uProj.slice(0,4)),JSON.stringify([1.5,1.5,-1.002,-0.06]));
  assert.equal(u.uDepthRes.join(),'640,360'); assert.equal(u.uDepth[0],1);
  assert.ok(Math.abs(u.uZRef[0]-(1.35+renders.length))<1e-9,'zRef comes from the last stage');
}
{
  const u=uniformsFor({fx3dFinishShade:0.5,fx3dFinishLightX:0.8,fx3dFinishLightY:-0.4});
  const l=u.uLight[0]; assert.ok(Math.abs(Math.hypot(...l)-1)<1e-9); assert.ok(l[0]>0 && l[1]<0 && l[2]>0);
  assert.equal(u.uShade[0],App.deadParam(0.5)); assert.equal(u.uOutline[0],0);
  const dz=uniformsFor({fx3dFinishShade:0.5,fx3dFinishLightX:0.05,fx3dFinishLightY:0.05}).uLight[0];
  assert.equal(dz[0]+','+dz[1],'0,0','light dead zone = from the front');
}
{
  const u=uniformsFor({fx3dFinishFog:0.6,fx3dFinishFogColor:'#0000ff',fx3dFinishFogNear:0.8});
  assert.equal(u.uFog[0],App.deadParam(0.6)); assert.equal(JSON.stringify(u.uFogCol[0]),JSON.stringify([0,0,1])); assert.equal(u.uFogNear[0],App.deadParam(0.8));
  assert.equal(uniformsFor({fx3dFinishAO:0.9}).uAO[0],App.deadParam(0.9));
  assert.equal(uniformsFor({fx3dFinishRim:0.4}).uRim[0],App.deadParam(0.4));
  assert.equal(uniformsFor({fx3dFinishSpec:0.3}).uSpec[0],App.deadParam(0.3));
  const t=uniformsFor({fx3dFinishTint:0.5,fx3dFinishTintColor:'#00ff00'}); assert.equal(t.uTint[0],App.deadParam(0.5)); assert.equal(JSON.stringify(t.uTintCol[0]),JSON.stringify([0,1,0]));
}

// 深度の準備: T は深度テクスチャ付き、段の描画前に深度を 1 に戻し、描画中だけ finishDepth が立つ
for(const stack of ['build','chain']){
  GL._fx3dFBO=null;
  const p=runStage({fx3dStack:stack,fx3dExtrude:0.6,fx3dPhoto:0.8,fx3dLayer:0.8,fx3dFinishOutline:0.5});
  const drawn=renders.filter(r=>!r.heightOnly);
  assert.ok(drawn.length>0 && drawn.every(r=>r.depth===true),stack+': depth requested on every drawn stage');
  assert.ok(renders.filter(r=>r.heightOnly).every(r=>r.depth===false),'height-only pass never asks for depth');
  assert.equal(depthTexCalls().length,1); assert.ok(GL._fx3dFBO.depthTex && !GL._fx3dFBO.depth);
  assert.ok(calls.some(c=>c[0]==='framebufferTexture2D'&&c[2]===gl.DEPTH_ATTACHMENT),'depth texture attached');
  assert.equal(calls.filter(c=>c[0]==='clear'&&c[1]===gl.DEPTH_BUFFER_BIT).length,drawn.length,'depth reset once per stage');
  assert.equal(Fx3d.finishDepth,false,'flag cleared after the stage');
  const F=GL._fx3dFinT; assert.ok(F && F.T===GL._fx3dFBO,'last stage T'); assert.equal(JSON.stringify(Object.keys(F.proj).sort()),JSON.stringify(['c','d','px','py','zref']));
  assert.equal(F.proj.zref,1.35+renders.length,stack+': projection of the LAST drawn stage');
  if(stack==='build') assert.equal(renders[0].heightOnly,true);
  // 仕上げを 0 に戻すと RBO に戻る (深度の準備を止める)
  runStage({fx3dStack:stack,fx3dPhoto:0.8}); assert.ok(GL._fx3dFBO.depth && !GL._fx3dFBO.depthTex);
}
// 最後の段が描けなかった / 段が無い / 安全モード / 画面段で絵が動く / Native のフレームでは掛けない
{
  renderOk=false; const p=runStage({fx3dLayer:0.8,fx3dFinishOutline:0.5}); renderOk=true;
  passes=0; assert.equal(GL._fx3dFinT,null); assert.equal(GL._applyFx3dFinish(p,false,false),false);
  const q=runStage({fx3dFinishOutline:0.5}); assert.equal(renders.length,0,'no 3D object, no stage'); assert.equal(GL._fx3dFinT,null);
  assert.equal(GL._applyFx3dFinish(q,false,false),false,'no 3D object: nothing happens');
  const r=runStage({fx3dLayer:0.8,fx3dFinishOutline:0.5}); passes=0;
  assert.equal(GL._applyFx3dFinish(r,true,false),false,'safe mode'); assert.equal(GL._applyFx3dFinish(r,false,true),false,'screen-space warp after the stage');
  GL._fx3dFrame={}; assert.equal(GL._applyFx3dFinish(r,false,false),false,'3D Native frame'); GL._fx3dFrame=null;
  GL._apply3dFx(r,true); assert.equal(GL._fx3dFinT,null,'safe mode clears the depth handle');
  assert.equal(passes,0);
  GL.fx3dFinishProg=null; runStage({fx3dLayer:0.8,fx3dFinishOutline:0.5}); assert.equal(GL._applyFx3dFinish(r,false,false),false,'program still compiling'); GL.fx3dFinishProg={};
}
// 呼び出し位置: _fx3dBgUnder のあと・Pattern の前。warp 条件は折り / Uzumaki / Passage / Gravity の統合パス
{
  const i0=source.indexOf("this._applyFx3dFinish(p, _safe,"), i1=source.indexOf("this._applyAudioPatternPost(p, _safe, 'pattern')",i0);
  const i2=source.lastIndexOf('this._fx3dBgUnder();',i0);
  assert.ok(i2>0 && i2<i0 && i0<i1,'after BG under, before Pattern');
  const call=source.slice(i0,i1);
  for(const w of ['origami','kaiser','kaiserOld','fx3dRoll','_gravFold','p.uzumaki','p.river','_fx3dDone']) assert.ok(call.includes(w),w+' gates the finish');
}

// MSAA resolve: 仕上げのときだけ深度も resolve する
{
  Fx3d._msaa={fbo:{}}; calls.length=0; Fx3d.finishDepth=false; Fx3d.resolve(gl,{},64,64);
  assert.equal(calls.filter(c=>c[0]==='blitFramebuffer').length,1); assert.equal(calls.find(c=>c[0]==='blitFramebuffer')[9],gl.COLOR_BUFFER_BIT);
  calls.length=0; Fx3d.finishDepth=true; Fx3d.resolve(gl,{},64,64); Fx3d.finishDepth=false;
  const bl=calls.filter(c=>c[0]==='blitFramebuffer'); assert.equal(bl.length,2); assert.equal(bl[1][9],gl.DEPTH_BUFFER_BIT); assert.equal(bl[1][10],gl.NEAREST);
}
// Fx3d.camera は投影を残す
{ Fx3d.finishProj=null; Fx3d.camera(16/9,0.2,0.1,1.7); const q=Fx3d.finishProj; assert.ok(Math.abs(q.px-1.35/(16/9))<1e-9); assert.equal(q.py,1.35); assert.equal(q.zref,1.7);
  assert.ok(Math.abs(q.c-(30.03/(0.03-30)))<1e-9); assert.ok(Math.abs(q.d-(2*30*0.03/(0.03-30)))<1e-9); }
for(const f of ['mode/slicer.js','mode/photoplane.js']){ const t=fs.readFileSync(path.join(root,f),'utf8'); assert.match(t,/Fx3d\.noteProj\(proj, /,f+' reports its projection'); }
assert.match(fs.readFileSync(path.join(root,'mode/slicer.js'),'utf8'),/Fx3d\.finishDepth[\s\S]{0,260}DEPTH_BUFFER_BIT/,'Slicer copies the scene depth');

// ---- Extrude の深度版: 実際の Fx3d.prog (フック注入) を通したソース、GL 状態の後始末、リンク失敗時のフォールバック ----
{
  const origCompile=GL._compile, origLink=GL._link, origRelief=Fx3d.reliefUniforms;
  GL._compile=(t,src)=>({t,src}); GL._link=(v,f)=>({v,f}); Fx3d.reliefUniforms=()=>{};
  const gStub=Fx3d.EXTRA.globe.shapeGLSL, tStub=Fx3d.EXTRA.tunnel.shapeGLSL; Fx3d.EXTRA.globe.shapeGLSL=()=>''; Fx3d.EXTRA.tunnel.shapeGLSL=()=>'';
  const render=(fd)=>{
    calls.length=0; Fx3d.finishDepth=fd;
    const ok=realExtrude.render(gl,{heightOnly:false,k:1,asp:16/9,w:640,h:360,e:1,clock:0,beat:0,beatMode:false,post:{fx3dExtrudeMode:'flat'},dz:v=>v,srcTex:{},fbo:{},ovM:[0,0],hit:0});
    Fx3d.finishDepth=false; return ok;
  };
  const fn=(name)=>calls.filter(c=>c[0]===name);
  Fx3d._progs={};
  assert.equal(render(false),true);
  assert.equal(fn('depthFunc').length,0,'default Extrude leaves depth state alone'); assert.equal(fn('enable').filter(c=>c[1]===gl.DEPTH_TEST).length,0);
  assert.ok(fn('disable').some(c=>c[1]===gl.DEPTH_TEST)); assert.equal(fn('clear')[0][1],gl.COLOR_BUFFER_BIT);
  assert.equal(render(true),true);
  assert.ok(fn('enable').some(c=>c[1]===gl.DEPTH_TEST)); assert.ok(fn('depthFunc').some(c=>c[1]===gl.ALWAYS));
  assert.equal(fn('depthFunc').at(-1)[1],gl.LESS,'ALWAYS is not leaked to later engines (Slicer relies on the default LESS)');
  assert.ok(fn('draw'+'Arrays').length===1 && calls.findIndex(c=>c[0]==='depthFunc'&&c[1]===gl.LESS)>calls.findIndex(c=>c[0]==='drawArrays'));
  assert.equal(fn('clear')[0][1],gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT||0);
  assert.ok(fn('uniform2f').some(c=>c[1].name==='uProjCD'),'projection constants passed');
  const n=Fx3d._progs.extrude.f.src, d=Fx3d._progs.extrudeDepth.f.src;
  for(const src of [n,d]){ assert.match(src,/uniform vec2 uOvM;/,'overscan hook injected'); assert.match(src,/vec2 fx3dSrc\(/); }
  const iv=d.indexOf('#version 300 es'), id=d.indexOf('#define VJ_FDEPTH 1'), ip=d.indexOf('precision');
  assert.ok(iv===0 && id>iv && id<ip,'define sits between #version and precision');
  assert.equal(d.replace('#define VJ_FDEPTH 1\n',''),n.replace(/^/,''),'depth variant differs only by the define'); 
  assert.ok(!n.includes('VJ_FDEPTH 1'));
  // 深度版がリンクできなくても Extrude は消えない (通常プログラムで描く)
  Fx3d._progs.extrudeDepth=null; render(false);
  assert.equal(render(true),true,'falls back to the normal program'); assert.equal(fn('depthFunc').length,0); assert.equal(fn('uniform2f').filter(c=>c[1].name==='uProjCD').length,0);
  GL._compile=origCompile; GL._link=origLink; Fx3d.reliefUniforms=origRelief; Fx3d._progs={}; Fx3d.EXTRA.globe.shapeGLSL=gStub; Fx3d.EXTRA.tunnel.shapeGLSL=tStub;
}

// ---- 法線の式 (シェーダと同じ算術を JS で): 傾いた平面の深度から面の向きが戻る ----
{
  const asp=16/9, f=1.35, zn=0.03, zf=30, C=(zf+zn)/(zn-zf), D=2*zf*zn/(zn-zf), px=f/asp, py=f;
  const W=640,H=360;
  const depthOf=(x,y,z0,sx,sy)=>{ // 視点空間の平面 z_v = z0 + sx*X + sy*Y (X = z_v*xn/px)。陰解: z_v = z0 / (1 - sx*xn/px - sy*yn/py)
    const xn=(x+0.5)/W*2-1, yn=(y+0.5)/H*2-1, zv=z0/(1-sx*xn/px-sy*yn/py);
    return (-C+D/zv)*0.5+0.5; };
  const wOf=d=>(2*d-1+C)/D;
  for(const [z0,sx,sy] of [[1.35,0,0],[1.6,0.6,0],[1.1,-0.3,0.5],[2.4,0.9,-0.7]]){
    const x=Math.round(W*0.45), y=Math.round(H*0.55), at=(dx,dy)=>wOf(depthOf(x+dx,y+dy,z0,sx,sy));
    const wc=at(0,0), stx=2/W, sty=2/H;
    const gx=(Math.abs(at(1,0)-wc)<Math.abs(wc-at(-1,0))?at(1,0)-wc:wc-at(-1,0))/stx;
    const gy=(Math.abs(at(0,1)-wc)<Math.abs(wc-at(0,-1))?at(0,1)-wc:wc-at(0,-1))/sty;
    const xn=(x+0.5)/W*2-1, yn=(y+0.5)/H*2-1, q=wc-gx*xn-gy*yn;
    let n=[px*gx,py*gy,-q]; if(n[2]<0) n=n.map(v=>-v); const l=Math.hypot(...n); n=n.map(v=>v/l);
    let e=[sx,sy,1]; const el=Math.hypot(...e); e=e.map(v=>v/el);   // 面 z_v - sx·X - sy·Y = z0 の勾配 (視点空間で z 手前向き)
    for(let i=0;i<3;i++) assert.ok(Math.abs(n[i]-e[i])<2e-3,`normal ${i} for plane ${[z0,sx,sy]}: ${n} vs ${e}`);
  }
}

// ---- GLSL: 定数ループの上限・予約語・物体だけ・既定値 ----
{
  const m=source.match(/_linkDeferred\('fx3dFinishProg', `([\s\S]*?)`\);/); assert.ok(m,'finish shader found'); const glsl=m[1];
  for(const l of glsl.matchAll(/for\s*\(\s*int\s+\w+\s*=\s*0\s*;\s*\w+\s*<\s*(\w+)/g)) assert.ok(/^\d+$/.test(l[1]) && +l[1]<8,'constant loops stay under 8: '+l[1]);
  const reserved=['layout','input','output','filter','sample','common','partition','active','smooth','flat','buffer','shared','attribute','varying','centroid','patch','noperspective','packed','resource','subroutine','superp','half','fixed','long','short','double','unsigned','inline','noinline','public','static','extern','external','interface','namespace','using','template','this','goto','sizeof','cast','enum','typedef','union','asm','class','volatile','precise','coherent','restrict','readonly','writeonly','row_major'];
  const idents=new Set([...glsl.replace(/\/\/.*$/gm,'').matchAll(/\b[A-Za-z_]\w*\b/g)].map(x=>x[0]));
  for(const r of reserved) assert.ok(!idents.has(r),'reserved word used as identifier: '+r);
  assert.match(glsl,/d0 >= 0\.99999\)\{ frag = base; return; \}/,'pixels without an object are returned untouched');
  for(const u of ['uOutline','uShade','uAO','uFog','uRim','uSpec','uTint']) assert.match(glsl,new RegExp('if\\('+(u==='uOutline'?'uOutline':'.*'+u)+'.*0\\.0\\)'),u+' branch');
  assert.ok(!/uniform\s+\w+\s+\w+\s*,/.test(glsl),'one uniform per declaration line');
  assert.equal(glsl.match(/texture\(uDepth/g).length,1,'single depth fetch helper');
  const ex=fs.readFileSync(path.join(root,'fx3d-extrude.js'),'utf8');
  assert.match(ex,/#define VJ_FDEPTH 1/); assert.match(ex,/gl_FragDepth = clamp\(/); assert.match(ex,/gl_FragDepth = 1\.0;/);
  assert.match(ex,/fd = !o\.heightOnly && Fx3d\.finishDepth/,'Extrude depth variant only while finishing');
  assert.match(ex,/'extrude', VS, this\._fs \|\|/,'default Extrude program unchanged');
}

// ---- Save / Reset / R / Esc / 古いプリセット ----
App.uploadDefs=()=>{}; UI.refreshAll=()=>{}; UI.refreshPost=()=>{};
App.resetUserPanZoom=()=>{}; App._undoPushNow=()=>{}; App._undoSnap=()=>({});
GL.startPresetTrans=()=>{}; App._factoryDefaults=null;
App._presetDefaults={post:{...factory}};
App.post={...factory,fx3dFinishOutline:0.8,fx3dFinishOutlineWidth:0.7,fx3dFinishOutlineColor:'#123456',fx3dFinishShade:0.4,fx3dFinishLightX:0.3,fx3dFinishTint:0.5,fx3dFinishTintColor:'#abcdef',fx3dFinishFogNear:0.2};
App.savePostGroupDefault('fx3d');
const saved=JSON.parse(storage.get('vj.def.post.fx3d'));
for(const k of ALL) assert.ok(k in saved,k+' saved with the group');
assert.equal(saved.fx3dFinishOutlineColor,'#123456'); assert.equal(saved.fx3dFinishOutline,0.8);
for(const k of ALL) App.post[k]=factory[k]; App.post.fx3dFinishOutline=0; App.post.fx3dFinishOutlineColor='#ffffff';
App.resetPostGroupDefault('fx3d');
assert.equal(App.post.fx3dFinishOutline,0.8,'group Reset restores the saved amount'); assert.equal(App.post.fx3dFinishOutlineColor,'#123456');
assert.equal(App.post.fx3dFinishLightX,0.3); assert.equal(App.post.fx3dFinishTintColor,'#abcdef');
// 起動値 (保存あり)
const startup=App.postDefaults(); assert.equal(startup.fx3dFinishOutline,0.8); assert.equal(startup.fx3dFinishFogNear,0.2); assert.equal(startup.fx3dFinishTintColor,'#abcdef');
App._presetDefaults.post={...startup};
// R: 量は 0、設定 (幅・色・光・Fog Near) は保存値へ
App._fadeBeats=()=>0; App.post.fx3dFinishWidth=0;
App.post.fx3dFinishOutline=0.9; App.post.fx3dFinishOutlineWidth=0; App.post.fx3dFinishOutlineColor='#00ff00'; App.post.fx3dFinishLightX=-1;
App.resetParamsAll();
for(const k of AMOUNTS) assert.equal(App.post[k],0,k+' R -> 0');
assert.equal(App.post.fx3dFinishOutlineWidth,0.7); assert.equal(App.post.fx3dFinishOutlineColor,'#123456'); assert.equal(App.post.fx3dFinishLightX,0.3);
const applyFaded=App.applyPostFaded; let fadeTarget; App.applyPostFaded=t=>{fadeTarget=t;}; App._fadeBeats=()=>1;
App.post.fx3dFinishShade=0.5; App.resetParamsAll();
for(const k of AMOUNTS) assert.equal(fadeTarget[k],0,k+' fade target 0'); assert.equal(fadeTarget.fx3dFinishOutlineColor,'#123456');
App.applyPostFaded=applyFaded; App._fadeBeats=()=>0;
vm.runInContext('var PRESETS=[];',ctx);
App.post.fx3dFinishOutline=0.9; App.post.fx3dFinishRim=0.5; App.escResetAll();
for(const k of AMOUNTS) assert.equal(App.post[k],0,k+' Esc -> 0'); assert.equal(App.post.fx3dFinishOutlineWidth,0.7);
// 古いプリセット (キー無し): 仕上げの量は 0 = 今と同じ見た目 (欄に保存した量があっても使わない)
App._restoreModeStates=()=>{throw 'post-tested';}; App.setSlotABg=()=>{};
const warn=console.warn; console.warn=()=>{};
try{
  for(const state of [{post:{fx3dPhoto:0.8}},{post:{}},{}]){
    App.post={...factory,fx3dFinishOutline:0.7,fx3dFinishFog:0.5}; App._applyState(state,{resetMissingDefaults:true,instantPost:true});
    for(const k of AMOUNTS) assert.equal(App.post[k],0,'old preset has '+k+' = 0');
  }
  App._applyState({post:{fx3dFinishOutline:0.6,fx3dFinishOutlineColor:'#ff00ff'}},{resetMissingDefaults:true,instantPost:true});
  assert.equal(App.post.fx3dFinishOutline,0.6); assert.equal(App.post.fx3dFinishOutlineColor,'#ff00ff');
} finally {console.warn=warn;}
UI.activePresetIdx={A:-1,B:-1}; App.post.fx3dFinishFog=0.4; App.post.fx3dFinishFogColor='#010203';
const st=App._collectState().post; assert.equal(st.fx3dFinishFog,0.4); assert.equal(st.fx3dFinishFogColor,'#010203');
// MIDI
MIDI._continuousValue=(_,v)=>v; MIDI._applyMapping('*','__post__fx3dFinishRim','cc:1',127,true); assert.equal(App.post.fx3dFinishRim,1);
// 欄の Random は Finish を動かさない (norand)
{
  const row=(id,extra)=>({id,tagName:'INPUT',dataset:extra||{},min:'0',max:'1',step:'0.01',value:'0',closest:()=>null,getAttribute:()=>'0',dispatchEvent(){App.post.fx3dPhoto=+this.value;}});
  const fin=row('pxFx3dFinishOutline',{norand:'1'}), photo=row('pxFx3dPhoto');
  App.post.fx3dFinishOutline=0.5;
  const sec={querySelector:()=>null,querySelectorAll:s=>s.includes('data-sub-of')?[]:[fin,photo].filter(e=>!e.dataset.norand||true)};
  for(let i=0;i<8;i++) UI._randomizePostSection(sec);
  assert.equal(App.post.fx3dFinishOutline,0.5,'Random leaves Finish alone');
}
console.log('PASS: defaults 0 skip depth/pass, 14 params -> uniforms, Build/Chain last stage, object only, warp/safe/Native skips, MSAA/Slicer/Extrude depth, normal math, GLSL loops/reserved words, Save/Reset/R/Esc/old presets, MIDI/Drive/Random/i18n');
