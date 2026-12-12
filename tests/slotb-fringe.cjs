'use strict';
// Regression for automatic background fill: real Slot B only; thumbnails stay unchanged.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx=vm.createContext({console,performance,window:{addEventListener(){}},document:{addEventListener(){},querySelector(){return null;}},navigator:{},requestAnimationFrame(){}});
for(const f of ['material.js','app.js','presets.js'])vm.runInContext(read(f),ctx,{filename:f});
const {App,GL,Shader,Preview,PRESETS}=vm.runInContext('({App,GL,Shader,Preview,PRESETS})',ctx);
const wrap=raw=>App._buildStandaloneBgShader({dir:'test'},{file:'test.frag',func:'testBg'},'',raw);
const cases=[
 ['normal',wrap('vec3 testBg(vec2 p){bgAlpha=0.5;return vec3(0.1);}')],
 ['auto matte',wrap('vec3 testBg(vec2 p){bgAlpha=0.5;vjDepth=0.5;return vec3(0.1);}')],
 ['own matte',wrap('// @matte uPaper\nuniform float uFx3dMatte;\nvec3 testBg(vec2 p){bgAlpha=0.5;return vec3(0.1);}')],
 ['shadertoy','uniform float uSlotIsA;\nvoid mainImage(out vec4 c,in vec2 p){c=vec4(vec3(0.1),mix(.5,1.,uSlotIsA));}'],
 ['sandbox','uniform float uSlotIsA;\nvoid main(){gl_FragColor=vec4(vec3(0.1),mix(.5,1.,uSlotIsA));}']
];
// Evaluate only the actual entrypoint statements, not a duplicated alpha formula.
for(const [name,src] of cases){const pp=Shader.preprocess(src);
 assert.equal((pp.code.match(/uniform float uVjSlotB;/g)||[]).length,1,name);
 const p=pp.params.find(p=>p.name==='uBgColor');assert.equal(p.value,App.BG_DEFAULT);assert.equal(p.defaultValue,App.BG_DEFAULT);
 assert.match(p.desc,/Slot B.*透過/);assert.ok(!pp.params.some(p=>p.name==='uVjSlotB'),'internal role is not saved/randomized');
 const block=pp.code.match(/float _bgA = clamp\((bgAlpha|c.a), 0.0, 1.0\);([^]*?)(?=\n\}|\n  _vjFragOut)/)[0];
 const scalar=block.replace('float _bgA','let _bgA').replace(/c\.rgb|\bcol\b/g,'rgb').replace(/c\.a/g,'alpha').replace(/fragColor = vec4\(rgb, ([^;]+)\);[^\n]*/,'alpha = $1;');
 const fn=new vm.Script(scalar+'; ({rgb,alpha})');
 for(const a of [0,.25,.5,1])for(const bg of [0,.3,1])for(const role of ['A','B','thumbnail'])for(const matte of [0,1]){
  const context={rgb:.12,alpha:a,bgAlpha:a,uBgColor:bg,uSlotIsA:role==='A'?1:0,uSlotIsAReal:role==='A'?1:0,uVjSlotB:role==='B'?1:0,uFx3dMatte:matte,clamp:(v,l,h)=>Math.max(l,Math.min(h,v))};
  const actual=fn.runInNewContext(context),hasMatte=/uFx3dMatte/.test(block),fill=role!=='B'&&(!hasMatte||!matte);
  assert.equal(actual.rgb,.12+(fill?bg*(1-a):0),name+' '+role+' background fill');
  assert.equal(actual.alpha,role==='A'&&(!hasMatte||!matte)?1:a,name+' '+role+' alpha');
 }
}
// Plain shaders and authored background logic do not acquire this policy.
// Opaque standalone wrappers also declare uSlotIsA and pass through bgWrap, but alpha=1 makes fill zero.
assert.doesNotMatch(Shader.preprocess('void mainImage(out vec4 c,in vec2 p){c=vec4(1.0);}').code,/uniform float uVjSlotB;/);
for(const p of PRESETS)if(p.src&&/uniform vec3 uBgColor;/.test(p.src))assert.doesNotMatch(Shader.preprocess(p.src).code,/uniform float uVjSlotB;/,p.name);
// The real renderer must bind the role for each draw, including swapping the same program B -> A.
let uniforms={};const gl=new Proxy({getUniformLocation:(_,n)=>n,uniform1f:(n,v)=>uniforms[n]=v},{get:(o,k)=>k in o?o[k]:()=>{}});
GL.gl=gl;GL.clock=1;GL.clockDt=1/60;GL.frame=1;GL._needsSlotDepth=()=>false;App.beatMode='drone';
const pp=Shader.preprocess(cases[0][1]),bindings=GL._slotProgramBindings({},pp.params);
assert.equal(bindings.uniforms.uVjSlotB,'uVjSlotB');
const slot={src:cases[0][1],kind:'shader',ready:true,prog:{},params:[],channels:[],fbIdx:0,fbos:[{w:8,h:8},{w:8,h:8}],...bindings,placedLocs:null};
GL.slots={A:slot,B:slot,T:slot};
for(const k of ['B','A','B','T']){uniforms={};GL.renderSlot(k);assert.equal(uniforms.uVjSlotB,k==='B'?1:0,k+' role uploaded');}
// Preview has a separate context and leaves this uniform at its GLSL default 0.
assert.doesNotMatch(Preview._drawShader.toString(),/uVjSlotB/);
console.log('PASS: 5 wrapper paths; A/B/thumbnail, black/white/color, matte, alpha; real renderSlot role binding');
