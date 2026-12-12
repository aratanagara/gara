'use strict';
// Real preprocessing, UI/state routes and renderSlot bindings. GPU comparison uses the exported fixture.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const {JSDOM} = require(process.env.JSDOM_PATH || 'jsdom');
const root = path.resolve(__dirname, '..'), read = f=>fs.readFileSync(path.join(root,f),'utf8');
const baseline = '5a0dd66a2ac83e096a5c85b1bcd1970b63cdbe9d';
const old = f=>execFileSync('git',['show',baseline+':'+f],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
const plain = x=>JSON.parse(JSON.stringify(x));
// The separate Slot B background fix is now part of the expected legacy wrapper.
// Apply only its exact GLSL/metadata delta to the historical expectation; all
// Material Off arithmetic, parameters and unrelated shaders still compare in full.
function expectedBackgroundFix(result){
  const pp = plain(result);
  const desc = '背景色。Slot A に敷く色 (Slot B の背景は透過)';
  const wrapped = pp.code.includes('uniform float uSlotIsAReal;\nuniform vec3 uBgColor;\n');
  if(wrapped){
    pp.code = pp.code.replace('uniform float uSlotIsAReal;\nuniform vec3 uBgColor;\n',
      'uniform float uSlotIsAReal;\nuniform vec3 uBgColor;\nuniform float uVjSlotB;\n')
      .replace('  c.rgb += uBgColor * (1.0 - _bgA);', '  if(uVjSlotB < 0.5) c.rgb += uBgColor * (1.0 - _bgA);');
    pp.headerLines++;
  }
  const generated = pp.code.includes('uniform vec3 uBgColor;    // 背景色 (bgAlpha<1 の領域に加算。既定=黒)');
  if(generated){
    pp.code = pp.code.replace('背景色。透ける部分 (Slot B で下が見える所) に敷く色', desc)
      .replace('uniform vec3 uBgColor;    // 背景色 (bgAlpha<1 の領域に加算。既定=黒)',
        'uniform vec3 uBgColor;\nuniform float uVjSlotB;  // app が設定: 1 = 実際の Slot B。単体サムネは既定 0')
      .replace('  if(uFx3dMatte < 0.5) col += uBgColor * (1.0 - _bgA);   // 背景を uBgColor で塗る',
        '  if(uVjSlotB < 0.5 && uFx3dMatte < 0.5) col += uBgColor * (1.0 - _bgA);   // Slot B の透明な縁には背景色を混ぜない')
      .replace('  col += uBgColor * (1.0 - _bgA);                    // 背景を uBgColor で塗る',
        '  if(uVjSlotB < 0.5) col += uBgColor * (1.0 - _bgA);   // Slot B の透明な縁には背景色を混ぜない');
  }
  if(wrapped || generated) pp.params.find(p=>p.name==='uBgColor').desc = desc;
  return pp;
}
const dom = new JSDOM(read('index.html'),{url:'http://localhost/',runScripts:'outside-only'});
const w=dom.window, doc=w.document, ctx=dom.getInternalVMContext(), run=s=>vm.runInContext(s,ctx);
w.requestAnimationFrame=w.setTimeout=w.setInterval=()=>1;
w.matchMedia=()=>({matches:false,addEventListener(){}}); w.HTMLElement.prototype.scrollIntoView=()=>{}; w.CSS={escape:s=>s};
const add=doc.addEventListener.bind(doc); doc.addEventListener=(t,...a)=>{if(t!=='DOMContentLoaded')add(t,...a);};
w.I18n={t:s=>s,bind:(el,s,k)=>{el[k||'textContent']=s;return el;}}; w.VJIcon={set(){},scan(){}};
run(read('material.js')); run(read('app.js'));
const {Material:M,Shader,App,UI,GL,MIDI,Preview}=run('({Material,Shader,App,UI,GL,MIDI,Preview})');
const oldCtx=vm.createContext({console,performance,window:{addEventListener(){}},document:{addEventListener(){},querySelector(){return null;}},navigator:{},requestAnimationFrame(){}});
vm.runInContext(old('app.js'),oldCtx); const before=vm.runInContext('({Shader,App})',oldCtx);
let untouched=0;
for(const f of fs.readdirSync(path.join(root,'shaders')).filter(f=>f.endsWith('.frag'))){
  const src=read('shaders/'+f);
  if(/^[ \t]*\/\/[ \t]*@material[ \t]*\r?$/m.test(src))continue;
  assert.deepEqual(plain(Shader.preprocess(src)),expectedBackgroundFix(before.Shader.preprocess(src)),f+' unchanged without marker'); untouched++;
}
run(read('presets.js'));
for(const p of run('PRESETS')) if(p.src && !/^[ \t]*\/\/[ \t]*@material[ \t]*\r?$/m.test(p.src)){
  assert.deepEqual(plain(Shader.preprocess(p.src)),expectedBackgroundFix(before.Shader.preprocess(p.src)),p.name+' builtin unchanged'); untouched++;
}
const minimal='// @param uOld 0..10 = 3\nuniform float uOld;\nvoid mainImage(out vec4 c, in vec2 p){c=vec4(uOld);}';
const pp=Shader.preprocess('// @material\n'+minimal), mat=pp.params.find(p=>p.name==='uMat'), amt=pp.params.find(p=>p.name==='uMatAmt');
assert.deepEqual(plain(mat.options),['Off',...M.LIB.map(m=>m.name)]); assert.equal(mat.min,0); assert.equal(mat.max,21); assert.equal(mat.value,0);
assert.equal(mat.group,'Material'); assert.equal(amt.value,100); assert.equal(amt.when,'uMat > 0');
assert.equal(pp.params.find(p=>p.name==='uOld').group,'Common');
assert.match(pp.code,/if\(uMat < 0\.5 \|\| uMatAmt <= 0\.0\) return baseCol;/);
assert.match(pp.code,/const _vjMatPreset _vjMatLib\[21\]/);
assert.ok(M.LIB.every(m=>m.opacity === 1),'all 21 materials, including glass, are opaque');
assert.match(pp.code,/struct _vjMatPreset \{ float opacity;/);
assert.match(pp.code,/c\.a = vjMaterialAlpha\(c\.a\);/,'mainImage resolves material alpha');
assert.match(pp.code,/gl_FragCoord.xy\/uMatRes/); assert.doesNotMatch(pp.code,/uniform .*\buUnder\b/);
assert.equal((Shader.preprocess('// @material\n// @material\n'+minimal).code.match(/uniform float uMat, uMatAmt;/g)||[]).length,1);
for(const marker of ['// mention @material here','// @materials','// @material extra'])
  assert.deepEqual(plain(Shader.preprocess(marker+'\n'+minimal)),plain(before.Shader.preprocess(marker+'\n'+minimal)));
assert.equal(Shader.preprocess(' \t// @material\r\n'+minimal).params.filter(p=>p.name==='uMat').length,1);
for(const s of ['void main(){gl_FragColor=vec4(vjMaterial(vec3(1),vec3(0),vec3(0,0,1),vec3(0,0,1)),1);}',minimal]){
  const p=Shader.preprocess('// @material\n'+s);
  assert.equal(p.params.filter(p=>p.group==='Material').length,2);
  assert.equal((p.code.match(/void main\(/g)||[]).length,1);
  assert.match(p.code,/\.a = vjMaterialAlpha\(/,'all entrypoint formats resolve alpha');
}
const sandboxAlpha=Shader.preprocess('// @material\nuniform float uSlotIsA;\nvoid main(){gl_FragColor=vec4(0.0);}').code;
assert.ok(sandboxAlpha.indexOf('c.a = vjMaterialAlpha(c.a);') < sandboxAlpha.indexOf('float _bgA = clamp(c.a'), 'resolve before backdrop / Slot A opacity');
const grouped=Shader.preprocess('// @material\n// @group Surface\n'+minimal);
assert.equal(grouped.params.find(p=>p.name==='uOld').group,'Surface');
// The generated table follows library edits; no duplicated preset values or label list.
const tint=M.LIB[0].tint, name=M.LIB[0].name;
M.LIB[0].tint=[.123,.456,.789]; M.LIB[0].name='Test Material';
assert.match(M.codeGLSL(),/vec3\(0.123, 0.456, 0.789\)/); assert.match(M.codeParams(),/Off\|Test Material\|/);
M.LIB[0].tint=tint; M.LIB[0].name=name;
M.LIB[0].opacity=.37;
assert.match(M.codeGLSL(),/_vjMatPreset\(0\.37, /,'opacity is unit scale and generated from LIB');
M.LIB[0].opacity=1;

const raw=read('shaders/bg_spiky.frag'), oldRaw=old('shaders/bg_spiky.frag');
// Remove only the opt-in additions: every original SDF/lighting/finish statement must remain exact.
const originalPath=raw.replace('// @material\n','')
  .replace(/\n\/\/ Same object coordinates[^]*?(?=\nfloat sp_TraceSpiky)/,'')
  .replace(/    if\(uMat > 0\.0 && uMatAmt > 0\.0\)\{[^]*?\n    \}\n/,'');
assert.equal(originalPath,oldRaw,'Off retains all authored arithmetic');
const wrap=(host,s)=>host._buildStandaloneBgShader({dir:'shaders'},{file:'bg_spiky.frag',func:'bg_spiky'},read('shaders/constants.frag'),s);
const source=wrap(App,raw), oldSource=wrap(before.App,oldRaw);
const expanded=Shader.preprocess(source), oldExpanded=before.Shader.preprocess(oldSource);
assert.ok(source.indexOf('bgAlpha = vjMaterialAlpha(bgAlpha);') < source.indexOf('float _bgA = clamp(bgAlpha'), 'standalone resolves before background fill');
assert.equal(Shader.preprocess(wrap(App,originalPath)).code,expectedBackgroundFix(oldExpanded).code,'full legacy fragment plus Slot B background fix');
const legacyParams=expanded.params.filter(p=>!['uMat','uMatAmt'].includes(p.name)).map(({group,...p})=>p);
assert.deepEqual(plain(legacyParams),expectedBackgroundFix(oldExpanded).params,'legacy parameter values/order unchanged');
assert.match(expanded.code,/gl_FragCoord.xy\/uMatRes/,'under bypasses overscan virtual coordinates');

App.uploadDefs=App._undoSchedule=()=>{}; UI.refreshAll=UI.dockText=()=>{}; run('toast=()=>{}');
const newSlot=()=>({kind:'shader',_presetName:'Material Code Test',src:source,params:Shader.preprocess(source).params,channels:[]});
GL.slots={A:newSlot(),B:{kind:'none',params:[],channels:[]}}; App.slotBoth=false; App.activeSlot='A';
const get=n=>GL.slots.A.params.find(p=>p.name===n), row=n=>doc.querySelector(`[data-pkey="${n}"]`);
UI.refreshParams(); assert.equal(get('uMat')._uiSelect.options.length,22); assert.ok(row('uMatAmt').classList.contains('param-off'));
const select=i=>{get('uMat')._uiSelect.value=String(i);get('uMat')._uiSelect.dispatchEvent(new w.Event('change',{bubbles:true}));};
select(11); assert.equal(get('uMat').value,11); assert.ok(!row('uMatAmt').classList.contains('param-off'));
get('uMatAmt')._uiRange.value='63'; get('uMatAmt')._uiRange.dispatchEvent(new w.Event('input',{bubbles:true}));
assert.equal(get('uMatAmt').value,63);
const section=row('uMat').closest('.section');
assert.ok(section.querySelector('.saveDefBtn')); assert.ok(section.querySelector('.resetDefBtn'));
const random=w.Math.random; w.Math.random=()=>.5; UI.randomizeSection(section,'sparam:Material'); w.Math.random=random;
assert.equal(get('uMat').value,11,'existing options Random policy retains the material'); assert.equal(get('uMatAmt').value,50);
MIDI.relative=false; MIDI._ccSeen={1:{mid:true}};
for(let cc=0;cc<=127;cc++){
  MIDI._applyMapping('A','uMat','cc:1',cc,false); assert.equal(get('uMat').value,Math.floor(22*cc/128));
}
select(8); get('uMatAmt').value=63;
App.saveShaderParamDefaults('A','Material'); get('uMat').value=0; get('uMatAmt').value=0; App.applyShaderParamDefaults(GL.slots.A);
assert.equal(get('uMat').value,8); assert.equal(get('uMatAmt').value,63);
const saved=App._capturePresetState(); assert.equal(saved.slots.A.params.find(p=>p.name==='uMat').value,8);
// Compile finalization is shared with normal preset and Undo restoration.
GL.gl={getProgramParameter:()=>true,deleteShader(){},deleteProgram(){},getUniformLocation:()=>null};
GL._startCompile=()=>({fs:{},prog:{}}); GL.forceRenderOnce=()=>{};
GL.compileSlot('A',source,{params:saved.slots.A.params}); assert.equal(get('uMat').value,8); assert.equal(get('uMatAmt').value,63);
w.localStorage.removeItem('vj.def.sparam.Material Code Test');
GL.compileSlot('A',source,{params:plain(oldExpanded.params)}); assert.equal(get('uMat').value,0); assert.equal(get('uMatAmt').value,100);

// Render the real slot route with every existing sampler occupied. The captured draw must use A's completed texture.
const uniforms={}, textures=new Map(); let active, drawn, framebuffer;
const gl=new Proxy({TEXTURE0:100,TEXTURE_2D:200,
  getUniformLocation:(_,n)=>n,uniform1f:(k,v)=>uniforms[k]=v,uniform1i:(k,v)=>uniforms[k]=v,
  uniform2f:(k,...v)=>uniforms[k]=v,uniform3f:(k,...v)=>uniforms[k]=v,uniform4f:(k,...v)=>uniforms[k]=v,
  activeTexture:u=>active=u,bindTexture:(_,t)=>textures.set(active,t),bindFramebuffer:(_,f)=>framebuffer=f,
  drawArrays:()=>drawn={textures:new Map(textures),uniforms:{...uniforms},framebuffer},
},{get:(o,k)=>k in o?o[k]:()=>{}});
GL.gl=gl; GL.clock=2; GL.clockDt=1/60; GL.frame=5; GL._needsSlotDepth=()=>false;
const blank={blank:true}; GL._blankTex=()=>blank; GL.audioTex={audio:true}; GL.bsodTex={text:true};
GL._bindChannel=(_,__,i,unit)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,{channel:i});return [100,50];};
const fb=(s,i)=>({fbo:{slot:s,i},tex:{slot:s,i},w:640,h:360});
for(const s of ['A','B'])GL.slots[s]={...newSlot(),ready:true,prog:{},fbos:[fb(s,0),fb(s,1)],fbIdx:1,...GL._slotProgramBindings({},expanded.params)};
const a=GL.slots.A,b=GL.slots.B;
GL.renderSlot('B'); assert.equal(drawn.textures.get(107),a.fbos[0].tex); assert.equal(drawn.uniforms.uMatUnder,7); assert.equal(drawn.uniforms.uMatHasUnder,1);
assert.deepEqual(drawn.uniforms.uMatRes,[640,360]); assert.equal(drawn.framebuffer,b.fbos[1].fbo);
assert.deepEqual(drawn.uniforms.uMatUnderUV,[1,1,0,0]);
for(let i=0;i<4;i++)assert.equal(drawn.textures.get(100+i).channel,i);
assert.equal(drawn.textures.get(104),b.fbos[0].tex); assert.equal(drawn.textures.get(105),GL.audioTex); assert.equal(drawn.textures.get(106),GL.bsodTex);
assert.equal(textures.get(107),null,'under released after draw');
a.fbIdx=0; GL.renderSlot('B'); assert.equal(drawn.textures.get(107),a.fbos[1].tex,'latest A, not previous selection');
// Different overscan rectangles still align their visible screen centers (including refraction/blur scale).
for(const f of b.fbos)Object.assign(f,{bw:512,bh:288,pad:[64,36]});
Object.assign(a.fbos[1],{bw:576,bh:324,pad:[32,18]});
GL.renderSlot('B'); assert.deepEqual(drawn.uniforms.uMatRes,[512,288]);
const uv=drawn.uniforms.uMatUnderUV;
assert.deepEqual(uv,[.9,.9,-.0625,-.0625]);
assert.equal(320/512*uv[0]+uv[2],.5); assert.equal(180/288*uv[1]+uv[3],.5);
GL.renderSlot('A'); assert.equal(drawn.uniforms.uMatHasUnder,0); assert.equal(drawn.textures.get(107),blank,'A never reads itself');
// Allocation reuses a genuinely free unit; no added bindings for shaders without @material.
const codeU={uMatUnder:'uMatUnder',uMatHasUnder:'uMatHasUnder',uMatRes:'uMatRes'};
assert.equal(M.bindCode(gl,codeU,{blank:()=>blank,w:2,h:3}),4);
assert.equal(M.bindCode(gl,{...codeU,backbuffer:'backbuffer'},{blank:()=>blank,w:2,h:3}),5);
const oldActive=active; assert.equal(M.bindCode(gl,{},{}),-1); assert.equal(active,oldActive);
// Preview owns a separate context and explicitly clears the Slot B transmission flag.
Preview.gl=gl; Preview.W=320; Preview.H=180; Preview.blankTex=blank; Preview._timeOverride=1;
Preview._drawShader({prog:{},locs:codeU,params:[],customLocs:{}},{});
assert.equal(drawn.uniforms.uMatHasUnder,0); assert.deepEqual(drawn.uniforms.uMatRes,[320,180]);
if(process.env.MATERIAL_CODE_DIR){
  const dir=process.env.MATERIAL_CODE_DIR; fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'spiky.frag'),expanded.code);
  fs.writeFileSync(path.join(dir,'spiky.before.frag'),oldExpanded.code);
  const fixture={baseline,source,oldSource,params:oldExpanded.params,oldCode:oldExpanded.code};
  fs.writeFileSync(path.join(dir,'fixture.json'),JSON.stringify(fixture,null,2));
  fs.writeFileSync(path.join(dir,'fixture.js'),'const fixture='+JSON.stringify(fixture)+';');
}
dom.window.close();
console.log(`PASS material-code: ${untouched} unchanged shaders, generated table/options, Off source identity, UI/MIDI/Random/Save/restore, live Slot A/B under and texture isolation`);
