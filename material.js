'use strict';
/* Shared surface materials (WebGL2). Load before engines.
   LIB indices and values are the original CHROME TYPE presets.
   GLSL owns material uniforms; callers provide geometry, albedo, and their final coverage.
   bind(): underUnit is a texture unit INDEX (not gl.TEXTUREn); caller unbinds it after drawing.
   envTexture/envUnit are optional equirectangular reflections; photo albedo belongs to the host.
   keys optionally maps parameter names, e.g. {metal:'matMetal', gloss:'matGloss'} for legacy engines.
*/
const Material = {
  LIB:[
    { opacity:1.0, name:'Matte (石膏)',      metal:0,   rough:85, gloss:15,  envBri:95,  sparkle:0,  irid:0,  grain:8,  surf:100, tint:[0.80,0.79,0.77] },
    { opacity:1.0, name:'Classic Chrome',    metal:100, rough:10, gloss:100, envBri:100, sparkle:0,  irid:0,  grain:6,  surf:0, tint:[0.90,0.91,0.94] },
    { opacity:1.0, name:'Black Chrome',      metal:100, rough:16, gloss:100, envBri:80,  sparkle:50, irid:18, grain:16, surf:0, tint:[0.30,0.28,0.30] },
    { opacity:1.0, name:'Candy Red',         metal:0,   rough:6,  gloss:140, envBri:100, sparkle:0,  irid:0,  grain:4,  surf:0, tint:[0.80,0.02,0.03] },
    { opacity:1.0, name:'Gold',              metal:100, rough:14, gloss:100, envBri:100, sparkle:10, irid:0,  grain:6,  surf:0, tint:[1.00,0.78,0.38] },
    { opacity:1.0, name:'Pearl',             metal:20,  rough:30, gloss:80,  envBri:110, sparkle:15, irid:80, grain:8,  surf:0, tint:[0.92,0.90,0.92] },
    // MATERIAL LIBRARY (既存 0..5 の番号は保つ)。% は見本の 0..1 を 100 倍。
    { opacity:1.0, name:'Mirror Chrome',     metal:100, rough:5,  gloss:110, envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:0,   ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.94,0.95,0.98] },
    { opacity:1.0, name:'Brushed Metal',     metal:100, rough:30, gloss:100, envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:0,   ior:1.5,  pattern:1, patScale:100, patAmt:80,  tint:[0.78,0.80,0.83] },
    { opacity:1.0, name:'Titanium',          metal:100, rough:25, gloss:100, envBri:100, sparkle:0, irid:45,  grain:0, surf:0, trans:0,   ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.42,0.46,0.55] },
    { opacity:1.0, name:'Obsidian',          metal:0,   rough:3,  gloss:140, envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:0,   ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.018,0.020,0.026] },
    { opacity:1.0, name:'Glass',             metal:0,   rough:5,  gloss:100, envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:100, ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.94,0.98,1.00] },
    { opacity:1.0, name:'Frosted Glass',     metal:0,   rough:75, gloss:85,  envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:80,  ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.92,0.96,0.98] },
    { opacity:1.0, name:'Acrylic',           metal:0,   rough:10, gloss:110, envBri:100, sparkle:0, irid:12,  grain:0, surf:0, trans:95,  ior:1.49, pattern:0, patScale:100, patAmt:0,   tint:[0.98,0.95,1.00] },
    { opacity:1.0, name:'Iridescent',        metal:0,   rough:20, gloss:150, envBri:110, sparkle:0, irid:100, grain:0, surf:0, trans:0,   ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.62,0.68,0.88] },
    { opacity:1.0, name:'Pearlescent',       metal:0,   rough:30, gloss:100, envBri:110, sparkle:0, irid:30,  grain:0, surf:0, trans:0,   ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.96,0.93,0.95] },
    { opacity:1.0, name:'Ceramic',           metal:0,   rough:45, gloss:80,  envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:0,   ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.94,0.93,0.90] },
    { opacity:1.0, name:'Concrete',          metal:0,   rough:90, gloss:15,  envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:0,   ior:1.5,  pattern:3, patScale:100, patAmt:100, tint:[0.48,0.47,0.45] },
    { opacity:1.0, name:'Stone',             metal:0,   rough:55, gloss:65,  envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:0,   ior:1.5,  pattern:2, patScale:100, patAmt:90,  tint:[0.90,0.89,0.86] },
    { opacity:1.0, name:'Fabric',            metal:0,   rough:80, gloss:20,  envBri:100, sparkle:0, irid:0,   grain:0, surf:0, trans:0,   ior:1.5,  pattern:4, patScale:100, patAmt:80,  tint:[0.68,0.65,0.60] },
    { opacity:1.0, name:'Carbon Fiber',      metal:90,  rough:30, gloss:120, envBri:110, sparkle:0, irid:0,   grain:0, surf:0, trans:0,   ior:1.5,  pattern:5, patScale:100, patAmt:90,  tint:[0.055,0.065,0.075] },
    { opacity:1.0, name:'Holographic',       metal:0,   rough:15, gloss:120, envBri:110, sparkle:0, irid:100, grain:0, surf:0, trans:85,  ior:1.5,  pattern:0, patScale:100, patAmt:0,   tint:[0.90,0.94,1.00] },
  ],
  ENGINES:{},
  register(kind, opts = {}){ this.ENGINES[kind] = opts; return opts; },
  DEFAULTS:{trans:0, ior:1.5, pattern:0, patScale:100, patAmt:0},
  KEYS:['mat','metal','rough','gloss','trans','ior','pattern','patScale','patAmt','envBri','envRot','sparkle','irid','grain','tint'],
  PATTERNS:['none', 'brushed', 'marble', 'concrete', 'fabric', 'carbon'],
  apply(P, i, opts = {}){
    const key = k=>opts.keys?.[k] || k;
    if(opts.off && +i < 0){ P[key('mat')] = -1; return; }
    i = Math.max(0, Math.min(this.LIB.length - 1, Math.round(+i || 0)));
    const m = this.LIB[i];
    P[key('mat')] = i;
    for(const k of ['metal','rough','gloss','envBri','sparkle','irid','grain','surf']) P[key(k)] = m[k];
    for(const k in this.DEFAULTS) P[key(k)] = m[k] ?? this.DEFAULTS[k];
    P[key('tint')] = m.tint.slice();
  },
  keys(opts = {}){ return this.KEYS.map(k=>opts.keys?.[k] || k); },
  // Old saves must not inherit transmission/patterns or enable a newly added material section.
  restoreDefaults(opts = {}){
    const d = {};
    for(const k in this.DEFAULTS) d[opts.keys?.[k] || k] = this.DEFAULTS[k];
    if(opts.off) d[opts.keys?.mat || 'mat'] = -1;
    return d;
  },
  // Metadata is shared too: the UI routes these keys through normal engine blocks/MIDI/storage.
  HELP:{
    mat:'材質のプリセット。選ぶと材質パラメータがまとめて入れ替わる',
    metal:'金属っぽさ', rough:'粗さ。映り込みのぼけ', gloss:'つや。映り込みとハイライトの強さ',
    trans:'透過の量。Slot B では Slot A の絵、Slot A では環境を屈折して見せる',
    ior:'屈折率。1 で曲げず、上げるほど屈折が強くなる。透過があるときだけ効く',
    pattern:'表面の模様。なし / ヘアライン / 大理石の脈 / コンクリートの小穴 / 布の織り目 / 炭素繊維',
    patScale:'模様の大きさ。大きいほど脈・穴・織り目の間隔が広がる',
    patAmt:'模様の強さ。色・凹凸・異方性のつやに効く。0 で模様なし',
    envBri:'照明の明るさ', envRot:'照明の向き', sparkle:'ラメの量', irid:'玉虫色の量', grain:'ざらつき', tint:'地の色',
  },
  NEEDS:{ior:'trans', patScale:'pattern', patAmt:'pattern'},
  initial(opts = {}){
    const P = {[opts.keys?.envRot || 'envRot']:0};
    this.apply(P, 1, opts);
    if(opts.off) P[opts.keys?.mat || 'mat'] = -1;
    return P;
  },
  paramOn(P, key, opts = {}){
    const k = n=>opts.keys?.[n] || n, keys = this.keys(opts);
    if(!keys.includes(key) || key === k('mat')) return true;
    if(opts.off && !(P[k('mat')] >= 0)) return false;
    if(key === k('ior')){
      const v = P[k('trans')] ?? 0;
      return ((typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v) > 0;
    }
    if(key === k('patScale') || key === k('patAmt')) return P[k('pattern')] > 0;
    return true;
  },
  bind(gl, U, P, opts = {}){
    const get = k=>P[opts.keys?.[k] || k];
    const dz = opts.dz || (v=>(typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v);
    const u1 = (n,v)=>{ if(U[n] != null) gl.uniform1f(U[n],v); };
    const i1 = (n,v)=>{ if(U[n] != null) gl.uniform1i(U[n],v); };
    const deg = Math.PI/180;
    const pct = (k, fallback=0)=>dz(get(k) ?? fallback)*0.01;
    // Opacity belongs to the selected preset, not to mutable/saved shading controls.
    u1('uOpacity', this.LIB[Math.round(get('mat'))]?.opacity ?? 1.0);
    u1('uMetal', Math.max(0, Math.min(1, pct('metal'))));
    u1('uRough', Math.max(0, Math.min(1, pct('rough'))));
    u1('uGloss', Math.max(0, pct('gloss')));
    u1('uEnvBri', Math.max(0, pct('envBri',100)));
    u1('uEnvRot', dz(get('envRot') ?? 0)*deg);
    u1('uSparkle', Math.max(0, pct('sparkle')));
    u1('uIrid', Math.max(0, Math.min(1, pct('irid'))));
    u1('uGrain', Math.max(0, pct('grain'))*0.5);
    u1('uTrans', Math.max(0, Math.min(1, pct('trans'))));
    u1('uIor', Math.max(1, Math.min(2.5, dz(get('ior') ?? 1.5))));
    i1('uPattern', Math.max(0, Math.min(5, Math.round(get('pattern') || 0))));
    u1('uPatScale', Math.max(0.05, pct('patScale',100)));
    u1('uPatAmt', Math.max(0, Math.min(1, pct('patAmt'))));
    u1('uTopK', Math.max(0, pct('topBox',100)));
    u1('uStripK', Math.max(0, pct('sideStrips',100)));
    u1('uKeyRot', dz(get('keyRot') ?? 0)*deg);
    u1('uKeyEl', dz(get('keyEl') ?? 0)*deg);
    const lc = Array.isArray(get('lightCol')) ? get('lightCol') : [1,1,1];
    const tint = Array.isArray(get('tint')) ? get('tint') : [0.8,0.8,0.8];
    if(U.uLightCol != null) gl.uniform3f(U.uLightCol,...lc);
    if(U.uTint != null) gl.uniform3f(U.uTint,...tint);
    const under = opts.under || null, unit = opts.underUnit ?? 0;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, under);
    i1('uUnder', unit); i1('uHasUnder', under ? 1 : 0);
    if(U.uRes != null) gl.uniform2f(U.uRes, opts.w, opts.h);
    // Always set these: programs are shared by Slot A/B, so no previous draw may leak in.
    const env = opts.envTexture || null, envUnit = opts.envUnit ?? (unit + 1);
    i1('uHasTex', env ? 1 : 0);
    i1('uTexMode', Math.round(+get('texMode') || 0));
    u1('uTexAmt', env ? Math.max(0, Math.min(1, pct('texAmt'))) : 0);
    i1('uTex', env ? envUnit : (opts.envUnit ?? unit));
    if(env){ gl.activeTexture(gl.TEXTURE0 + envUnit); gl.bindTexture(gl.TEXTURE_2D, env); }
  },
  // Code shaders opt in with // @material. Keep names, values and shading in this library.
  codeParams(){
    return `// @group Material
// @param uMat 0..${this.LIB.length} = 0 @options Off|${this.LIB.map(m=>m.name).join('|')} @desc 表面の材質。Off は元のシェーダの色
// @param uMatAmt 0..100 = 100 @when uMat > 0 @desc 材質を重ねる量 (%)。0 は元の色`;
  },
  codeGLSL(){
    const fields = ['opacity','metal','rough','gloss','envBri','sparkle','irid','grain','trans','ior','patScale','patAmt'];
    const num = v=>Number.isInteger(v) ? v + '.0' : String(v);
    const rows = this.LIB.map(m=>{
      const p = {...this.DEFAULTS, ...m};
      const values = fields.map(k=>num(p[k] * ((k === 'ior' || k === 'opacity') ? 1 : k === 'grain' ? 0.005 : 0.01)));
      return `  _vjMatPreset(${values.join(', ')}, ${p.pattern}, vec3(${p.tint.map(num).join(', ')}))`;
    });
    const names = Object.fromEntries(fields.map(k=>['u' + k[0].toUpperCase() + k.slice(1), '_vjMat.' + k]));
    Object.assign(names, {uPattern:'_vjMat.pattern', uTint:'_vjMat.tint',
      uUnder:'uMatUnder', uHasUnder:'uMatHasUnder', uRes:'uMatRes',
      uEnvRot:'0.0', uTopK:'1.0', uStripK:'1.0', uKeyRot:'0.0', uKeyEl:'0.0', uLightCol:'vec3(1.0)',
      uTex:'uMatUnder', uTexAmt:'0.0', uTexMode:'0', uHasTex:'0'});
    // Strip only the shared library's uniforms, then rename tokens (never the host shader).
    const shared = this.GLSL.replace(/^uniform\s+[^;]+;\s*$/gm, '')
      .replace(/\b(?:u\w+|mat_\w+)\b/g, n=>names[n] ?? (n.startsWith('mat_') ? '_vjMat_' + n.slice(4) : n))
      .replace('vec3 _vjMat_under(vec2 uv, vec2 b){', `vec3 _vjMat_under(vec2 uv, vec2 b){
  uv = uv*uMatUnderUV.xy + uMatUnderUV.zw;
  b *= uMatUnderUV.xy;`);
    return `
// ---- generated @material ----
uniform float uMat, uMatAmt;
uniform sampler2D uMatUnder;
uniform int uMatHasUnder;
uniform vec2 uMatRes;
uniform vec4 uMatUnderUV;
struct _vjMatPreset { ${fields.map(k=>'float ' + k + ';').join(' ')} int pattern; vec3 tint; };
const _vjMatPreset _vjMatLib[${rows.length}] = _vjMatPreset[${rows.length}](
${rows.join(',\n')}
);
_vjMatPreset _vjMat;
// Per-fragment pending alpha. A negative surface opacity means the output alpha is
// the surface opacity (a ray hit); explicit coverage keeps AA, fades and shadows.
float _vjMatAmount = 0.0, _vjMatCoverage = 0.0, _vjMatSurfaceOpacity = -1.0;
float vjMaterialAlpha(float alpha){
  if(_vjMatAmount <= 0.0) return alpha;
  float amount = _vjMatAmount;
  _vjMatAmount = 0.0; // Consume once: hosts may resolve before trails/layer compositing.
  float target = _vjMatCoverage * _vjMat.opacity;
  if(_vjMatSurfaceOpacity < 0.0) return mix(alpha, target, amount);
  // Only replace this surface's contribution; retain any non-material background.
  return alpha + _vjMatCoverage * (_vjMat.opacity - _vjMatSurfaceOpacity) * amount;
}
${shared}
// N / V share a space; V points from the surface to the viewer. pos is object-local.
// Optional nLocal / normalMatrix carry pattern gradients into N's space.
vec3 vjMaterial(vec3 baseCol, vec3 pos, vec3 N, vec3 V, vec3 nLocal, mat3 normalMatrix,
                float coverage, float surfaceOpacity){
  if(uMat < 0.5 || uMatAmt <= 0.0) return baseCol;
  _vjMat = _vjMatLib[clamp(int(uMat + 0.5) - 1, 0, ${rows.length - 1})];
  float amount = clamp(uMatAmt * 0.01, 0.0, 1.0);
  // Repeated max-composited surfaces (Jflow) retain the largest visible coverage.
  if(coverage > 0.0 && (_vjMatAmount <= 0.0 || coverage >= _vjMatCoverage)){
    _vjMatAmount = amount;
    _vjMatCoverage = clamp(coverage, 0.0, 1.0);
    _vjMatSurfaceOpacity = surfaceOpacity;
  }
  N = normalize(N); V = normalize(V);
  vec3 col = _vjMat_shade(N, V, pos, length(fwidth(pos)), nLocal, normalMatrix,
                        _vjMat.tint, 0.0, 1.0, 1.0, 1.0, 0.0);
  col = _vjMat_grain(col, gl_FragCoord.xy, iTime);
  return mix(baseCol, col, amount);
}
vec3 vjMaterial(vec3 baseCol, vec3 pos, vec3 N, vec3 V, vec3 nLocal, mat3 normalMatrix){
  return vjMaterial(baseCol, pos, N, V, nLocal, normalMatrix, 1.0, -1.0);
}
vec3 vjMaterial(vec3 baseCol, vec3 pos, vec3 N, vec3 V, vec3 nLocal, mat3 normalMatrix, float coverage){
  return vjMaterial(baseCol, pos, N, V, nLocal, normalMatrix, coverage, 1.0);
}
vec3 vjMaterial(vec3 baseCol, vec3 pos, vec3 N, vec3 V, float coverage, float surfaceOpacity){
  return vjMaterial(baseCol, pos, N, V, N, mat3(1.0), coverage, surfaceOpacity);
}
vec3 vjMaterial(vec3 baseCol, vec3 pos, vec3 N, vec3 V, float coverage){
  return vjMaterial(baseCol, pos, N, V, N, mat3(1.0), coverage, 1.0);
}
vec3 vjMaterial(vec3 baseCol, vec3 pos, vec3 N, vec3 V){
  return vjMaterial(baseCol, pos, N, V, N, mat3(1.0));
}
// ---- end @material ----
`;
  },
  // Units 0..3 belong to iChannel, 4/5/6 to backbuffer/FFT/BSOD when active; 15 is depth scratch.
  // Return the allocated unit so the caller can unbind it after the draw.
  bindCode(gl, U, {under = null, blank, w, h, target, underTarget}){
    if(U.uMatUnder == null) return -1;
    const occupied = [0,1,2,3];
    for(const [name, unit] of [['backbuffer',4],['uFFT',5],['uBsodText',6]]) if(U[name] != null) occupied.push(unit);
    let unit = 4;
    while(occupied.includes(unit)) unit++;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, under || blank());
    gl.uniform1i(U.uMatUnder, unit);
    if(U.uMatHasUnder != null) gl.uniform1i(U.uMatHasUnder, under ? 1 : 0);
    const bw = target?.bw || w, bh = target?.bh || h, pad = target?.pad || [0,0];
    if(U.uMatRes != null) gl.uniform2f(U.uMatRes, bw, bh);
    if(U.uMatUnderUV != null){
      // Screen UV -> Slot A's visible rectangle. A and B may have different 3D overscan.
      const sx = underTarget ? (underTarget.bw || underTarget.w)/underTarget.w : 1;
      const sy = underTarget ? (underTarget.bh || underTarget.h)/underTarget.h : 1;
      gl.uniform4f(U.uMatUnderUV, sx, sy,
        (underTarget?.pad?.[0] || 0)/(underTarget?.w || 1) - pad[0]/bw*sx,
        (underTarget?.pad?.[1] || 0)/(underTarget?.h || 1) - pad[1]/bh*sy);
    }
    return unit;
  },
  GLSL:`
uniform float uMetal, uRough, uGloss, uEnvBri, uEnvRot, uSparkle, uIrid, uGrain;
uniform float uTrans, uIor, uPatScale, uPatAmt, uOpacity;
uniform int uPattern;
uniform sampler2D uUnder;
uniform int uHasUnder;
uniform vec2 uRes;
uniform vec3 uTint;
uniform float uTopK, uStripK, uKeyRot, uKeyEl;
uniform vec3 uLightCol;
uniform sampler2D uTex;
uniform float uTexAmt;
uniform int uTexMode, uHasTex;
float mat_hash(vec3 p){ p = fract(p*vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y)*p.z); }
// 値ノイズと勾配 (x = 値 0..1 / yzw = 勾配)。石膏の肌 (Surface) に使う
vec4 mat_vnd(vec3 x){
  vec3 i = floor(x), f = fract(x);
  vec3 u = f*f*(3.0 - 2.0*f), du = 6.0*f*(1.0 - f);
  float a = mat_hash(i), b = mat_hash(i + vec3(1,0,0)), c = mat_hash(i + vec3(0,1,0)), d = mat_hash(i + vec3(1,1,0));
  float e = mat_hash(i + vec3(0,0,1)), f1 = mat_hash(i + vec3(1,0,1)), g = mat_hash(i + vec3(0,1,1)), h = mat_hash(i + vec3(1,1,1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f1, k7 = -a + b + c - d + e - f1 - g + h;
  return vec4(a + k1*u.x + k2*u.y + k3*u.z + k4*u.x*u.y + k5*u.y*u.z + k6*u.z*u.x + k7*u.x*u.y*u.z,
              du*vec3(k1 + k4*u.y + k6*u.z + k7*u.y*u.z, k2 + k5*u.z + k4*u.x + k7*u.z*u.x, k3 + k6*u.x + k5*u.y + k7*u.x*u.y));
}
// スタジオ照明: 暗い床 / 灰色の壁 / 天井の大きな面光源 / 左右の縦長の光 / 水平の細い光
vec3 mat_env(vec3 r, float rough){
  float ca = cos(uEnvRot), sa = sin(uEnvRot);
  r.xz = vec2(ca*r.x - sa*r.z, sa*r.x + ca*r.z);
  float y = r.y;
  float az = atan(r.x, r.z);
  float w = 0.015 + rough*0.55;
  vec3 c = mix(vec3(0.015), vec3(0.10), smoothstep(-1.0, -0.05, y));
  c = mix(c, vec3(0.40, 0.40, 0.41), smoothstep(-0.08, 0.5, y));
  float top = smoothstep(0.62 - w, 0.80 + w*0.5, y);
  c += vec3(1.9)*uTopK*top*(0.75 + 0.25*smoothstep(-0.5, 0.5, cos(az*2.0)));
  float ring = exp(-pow((y - 0.06)/(0.025 + rough*0.35), 2.0));
  c += vec3(1.25)*ring*(0.55 + 0.45*cos(az*3.0 + 0.7));
  for(int i=0;i<3;i++){
    float a0 = i == 0 ? -1.1 : (i == 1 ? 1.25 : 2.75);
    float da = abs(mod(az - a0 + 3.14159, 6.28318) - 3.14159);
    float strip = 1.0 - smoothstep(0.10, 0.10 + w*1.6, da);
    float vert = smoothstep(-0.35 - w, -0.15, y)*(1.0 - smoothstep(0.55, 0.70 + w, y));
    c += vec3(1.5, 1.48, 1.45)*uStripK*strip*vert*(i == 2 ? 0.55 : 1.0);
  }
  c += vec3(0.25)*exp(-pow((y + 0.35)/(0.06 + rough*0.3), 2.0))*smoothstep(-0.2, 0.6, cos(az - 0.4));   // 床の照り返し
  return c*uEnvBri;
}
vec3 mat_envImg(vec3 r){
  float ca = cos(uEnvRot), sa = sin(uEnvRot);
  r.xz = vec2(ca*r.x - sa*r.z, sa*r.x + ca*r.z);
  vec2 uv = vec2(atan(r.x, -r.z)/6.28318 + 0.5, acos(clamp(r.y, -1.0, 1.0))/3.14159);
  return texture(uTex, uv).rgb*uEnvBri;
}
// 下の Slot A を読む (曇りガラスは 5 点でぼかす)
vec3 mat_under(vec2 uv, vec2 b){
  vec3 c = texture(uUnder, uv).rgb;
  if(dot(b, b) > 1e-8){
    vec2 b2 = vec2(-b.y, b.x);
    c = (c*2.0 + texture(uUnder, uv + b).rgb + texture(uUnder, uv - b).rgb + texture(uUnder, uv + b2).rgb + texture(uUnder, uv - b2).rgb)/6.0;
  }
  return c;
}
vec2 mat_roughBlurDir(vec3 n){ return normalize(n.xy + vec2(0.31, 0.17)); }
// 新材質だけが使う環境。画像も rough に応じて方向を広げて読む (従来の経路は変えない)。
vec3 mat_materialEnv(vec3 r, float rough){
  vec3 c = mat_env(r, rough);
  if(uHasTex == 1 && uTexMode == 2 && uTexAmt > 0.0){
    vec3 img = mat_envImg(r);
    if(rough > 0.1){
      vec3 t = normalize(cross(r, abs(r.y) < 0.95 ? vec3(0,1,0) : vec3(1,0,0)));
      vec3 b = cross(r, t);
      float w = rough*rough*0.8;
      img = (img*2.0 + mat_envImg(normalize(r + t*w)) + mat_envImg(normalize(r - t*w))
           + mat_envImg(normalize(r + b*w)) + mat_envImg(normalize(r - b*w)))/6.0;
    }
    c = mix(c, img, uTexAmt);
  }
  return c;
}
// N is in/out so the caller can add its own rim/contour after material shading.
// lp + lpw: undeformed surface coordinates and length(fwidth(lp)), evaluated before discard.
// nL/normalMatrix transform local pattern gradients and tangents into N's space.
// cavity and sAlb/sCav/powder let a host retain its own geometry/surface shading.
vec3 mat_shade(inout vec3 N, vec3 V, vec3 lp, float lpw, vec3 nL, mat3 normalMatrix,
               vec3 alb, float layer, float cavity, float sAlb, float sCav, float pw){
  bool patterned = uPattern != 0 && uPatAmt > 0.0;
  // 模様は変形前の肌に固定。画素以下の細部は平均へ落とし、回転・縮小時のちらつきを抑える。
  float anis = 0.0, sheen = 0.0;
  vec3 patT = vec3(1,0,0);
  if(patterned){
    vec3 p = lp/max(uPatScale, 0.05) + layer*7.31;
    float fw = lpw/max(uPatScale, 0.05), am = min(uPatAmt, 1.0);
    vec3 g = vec3(0.0);
    if(uPattern == 1){
      // 横方向のヘアライン。微細な溝が消える距離でもサテンの異方性は残す。
      vec4 n = mat_vnd(p*vec3(3,25,3));
      float ph = p.y*180.0 + n.x*2.0;
      float fade = 1.0 - smoothstep(0.4, 1.0, fw*30.0);
      g = vec3(0, cos(ph)*0.24*fade, 0);
      sAlb *= 1.0 + am*0.09*sin(ph)*fade;
      anis = am;
    } else if(uPattern == 2){
      // 波打つ大理石の脈。脈の幅も fwidth で広げ、遠くでは平均色へ。
      float n = mat_vnd(p*3.1).x + 0.45*mat_vnd(p*7.3).x;
      float ph = p.x*10.0 + p.y*3.0 + p.z*4.0 + n*8.0;
      float w = max(fwidth(ph), max(0.02, fw*14.0));
      float vein = 1.0 - smoothstep(0.06, 0.18 + w, abs(sin(ph)));
      vein = mix(0.10, vein, 1.0 - smoothstep(0.4, 1.2, w));
      sAlb *= 1.0 - am*0.88*vein;
    } else if(uPattern == 3){
      vec4 n = mat_vnd(p*65.0);
      float fade = 1.0 - smoothstep(0.35, 0.9, fw*65.0);
      g = n.yzw*0.40*fade;
      // 小穴は近傍 8 セルのすり鉢。Surface と同じ法線・陰影の近似 (メッシュは増やさない)。
      vec3 pc = p*26.0, base = floor(pc - 0.5);
      float pit = 0.0, pf = 1.0 - smoothstep(0.12, 0.3, fw*26.0);
      for(int k=0;k<8;k++){
        vec3 cell = base + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
        if(mat_hash(cell + 3.7) > 0.48) continue;
        vec3 ctr = cell + 0.5 + (vec3(mat_hash(cell + 1.1), mat_hash(cell + 2.3), mat_hash(cell + 4.9)) - 0.5)*0.5;
        vec3 d = pc - ctr;
        float r = mix(0.12, 0.30, mat_hash(cell + 6.1));
        float bowl = max(0.0, 1.0 - dot(d,d)/(r*r));
        if(bowl > pit){ pit = bowl; g += d/(r*r)*0.07*pf; }
      }
      sAlb *= 1.0 + am*((mat_vnd(p*3.0).x - 0.5)*0.22 + (n.x - 0.5)*0.14*fade);
      sCav *= 1.0 - am*pit*pf*0.65;
      pw = max(pw, am*0.55);
    } else {
      // 縦糸と横糸。carbon は 2 over / 2 under の綾織り、fabric は平織り。
      float fr = uPattern == 5 ? 18.0 : 48.0;
      vec2 q = p.xy*fr;
      float fade = 1.0 - smoothstep(0.25, 0.75, fw*fr);
      vec2 wave = sin(q*6.28318), dw = cos(q*6.28318);
      float twill = sin((q.x - q.y)*1.570796);
      float over = uPattern == 5 ? smoothstep(-0.25, 0.25, twill) : 0.5 + 0.5*wave.x*wave.y;
      g.xy = 0.28*vec2(dw.x*(1.0 - over), dw.y*over)*fade;
      float thread = mix(wave.x, wave.y, over);
      sAlb *= 1.0 + am*thread*fade*(uPattern == 5 ? 0.40 : 0.14);
      if(uPattern == 5){
        // 溝が画素以下なら平均へ。格子の硬い境目や乱数の時間変化を作らない。
        sAlb *= 1.0 - am*0.25*(1.0 - abs(twill))*fade;
        patT = normalize(vec3(over, 1.0 - over, 0));
        anis = am*fade;
      } else sheen = am*0.45;
    }
    vec3 gw = normalMatrix*g;
    N = normalize(N - am*(gw - dot(gw, N)*N));
  }
  vec3 R = reflect(-V, N);
  float NV = clamp(dot(N, V), 0.0, 1.0);

  vec3 env = mat_env(R, uRough);
  if(uHasTex == 1 && uTexMode == 2 && uTexAmt > 0.0) env = mix(env, mat_envImg(R), uTexAmt);
  alb *= sAlb;
  vec3 tangent = vec3(0.0);
  if(anis > 0.0){
    // 余因子は法線用。接線は直交する法線を変換してから外積で戻す。
    vec3 tn = cross(nL, patT);
    if(dot(tn,tn) < 0.001) tn = cross(nL, vec3(0,0,1));
    tangent = normalize(cross(normalMatrix*tn, N));
    float aw = 0.08 + uRough*0.65;
    vec3 satin = (mat_materialEnv(normalize(R + tangent*aw), uRough)
                + mat_materialEnv(normalize(R - tangent*aw), uRough))*0.5;
    env = mix(env, satin, anis*0.8);
  }
  env *= uLightCol;
  // 拡散: 上からの大きな面光源 + 左上の主光
  vec3 L = normalize(vec3(-0.45, 0.75, 0.55));
  if(uKeyRot != 0.0 || uKeyEl != 0.0){
    float laz = atan(L.x, L.z) + uKeyRot, lel = clamp(asin(L.y) + uKeyEl, -0.2, 1.5);
    L = vec3(sin(laz)*cos(lel), sin(lel), cos(laz)*cos(lel));
  }
  float wr = 0.7*pw;   // 粉っぽさ: 光が回り込んで影が浮く (影は控えめ)
  float dif = max((dot(N, L) + wr)/(1.0 + wr), 0.0);
  float sky = 0.5 + 0.5*N.y;
  vec3 irr = vec3(0.26)*sky + vec3(0.08 + 0.12*pw) + vec3(0.9)*dif;
  irr *= uEnvBri*uLightCol;
  // 縁の暗がり (高さの低い所 = 穴の縁・付け根を少し落とす)
  float cav = mix(cavity, 1.0, 0.45*pw)*sCav;
  vec3 F0 = mix(vec3(0.06), alb, uMetal);
  vec3 Fr = F0 + (1.0 - F0)*pow(1.0 - NV, 5.0)*(1.0 - uRough*0.7);
  vec3 col = alb*irr*(1.0 - uMetal)*cav + env*Fr*uGloss*mix(1.0, cav, 0.5);
  col += alb*pow(1.0 - NV, 2.5)*0.25*pw*uEnvBri*(1.0 - uMetal);   // 粉の縁のふわっとした明るさ
  // 主光の鋭いハイライト (非金属のつや)
  vec3 Hh = normalize(L + V);
  float sp = pow(max(dot(N, Hh), 0.0), mix(400.0, 12.0, uRough));
  col += uLightCol*sp*uGloss*(1.0 - uMetal)*0.6*uEnvBri;
  if(anis > 0.0){
    vec3 bitangent = cross(N, tangent);
    float nh = max(dot(N, Hh), 0.001);
    float ax = 0.12 + uRough*0.3, ay = ax*(1.0 + anis*5.0);
    float ah = exp(-(pow(dot(tangent,Hh)/ax, 2.0) + pow(dot(bitangent,Hh)/ay, 2.0))/(nh*nh));
    col += uLightCol*mix(vec3(0.08), alb, uMetal)*ah*anis*uGloss*uEnvBri;
  }
  if(sheen > 0.0) col += alb*uLightCol*pow(1.0 - NV, 2.5)*sheen*uEnvBri;
  // 透過: Slot B では下の Slot A の絵を屈折して見せる。Slot A では環境を屈折する
  if(uTrans > 0.0){
    float ior = max(1.0, uIor);
    vec3 rn = dot(N,V) < 0.0 ? -N : N;
    float disp = (0.012 + 0.05*uIrid)*pow(1.0 - NV, 2.0)*(1.0 - uRough)*min(1.0, (ior - 1.0)*2.0);
    vec3 tr = refract(-V, rn, 1.0/max(1.0, ior - disp));
    vec3 tg = refract(-V, rn, 1.0/ior);
    vec3 tb = refract(-V, rn, 1.0/(ior + disp));
    vec3 through;
    if(uHasUnder == 1){
      vec2 suv = gl_FragCoord.xy/uRes;
      vec2 k = vec2(uRes.y/uRes.x, 1.0)*0.35;
      vec2 br = mat_roughBlurDir(N)*uRough*0.04;
      through = vec3(mat_under(suv + (tr + V).xy*k, br).r, mat_under(suv + (tg + V).xy*k, br).g, mat_under(suv + (tb + V).xy*k, br).b);
    } else {
      through = vec3(mat_materialEnv(tr, uRough).r, mat_materialEnv(tg, uRough).g, mat_materialEnv(tb, uRough).b);
    }
    float f0 = pow((ior - 1.0)/(ior + 1.0), 2.0);
    float fresnel = f0 + (1.0 - f0)*pow(1.0 - NV, 5.0);
    vec3 glass = through*alb*uLightCol*(1.0 - fresnel) + env*uGloss*fresnel;
    col = mix(col, glass, uTrans);
  }
  // 玉虫色 (薄膜): 見る角度で色相が回る
  if(uIrid > 0.0){
    vec3 film = 0.5 + 0.5*cos(6.28318*(vec3(0.0, 0.33, 0.67) + 1.3*(1.0 - NV) + 0.12*lp.x));
    col = mix(col, col*mix(vec3(1.0), film*1.7, 0.7), uIrid);
  }
  // ラメ: 細かい粒が光の向きで瞬く
  if(uSparkle > 0.0){
    vec3 cell = floor(lp*vec3(260.0));
    float hsh = mat_hash(cell + layer*13.0);
    vec3 fn = normalize(vec3(mat_hash(cell + 1.3), mat_hash(cell + 2.7), mat_hash(cell + 5.1)) - 0.5);
    float g = pow(max(dot(normalize(N + fn*0.6), Hh), 0.0), 60.0)*step(0.55, hsh);
    col += vec3(1.0, 0.97, 0.95)*g*uSparkle*2.5*uEnvBri;
  }
  return col;
}
vec3 mat_grain(vec3 col, vec2 screen, float time){
  if(uGrain > 0.0){
    float n = mat_hash(vec3(screen, floor(time*24.0)));
    col *= 1.0 + (n - 0.5)*uGrain;
  }
  return col;
}
`
};
