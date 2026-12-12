var _glULoc = (typeof globalThis !== 'undefined' && globalThis._glULoc) || (globalThis._glULoc = (gl, p, n) => { if(!p) return null; let m = p._uLocMap; if(!m) m = p._uLocMap = new Map(); let l = m.get(n); if(l === undefined){ l = gl.getUniformLocation(p, n); m.set(n, l); } return l; });
'use strict';
/* 岩のメッシュ化 (RockMesh) — 表示中のシェーダの SDF をそのままポリゴンにする (S035 Flowing Metal 用)。
   対象: スロットのシェーダが fm_sdf (距離関数)・fm_cam (画面の点 → 目と光線)・fm_camBasis・fm_normal・fm_shade (色付け) を持つとき。
   シェーダのソースは Shader.preprocess で実際にコンパイルされた全文を流用し (SDF のコードを写さない)、main だけ差し替える。
   uniform の値 (時刻・解像度・@param など) はスロットのプログラムから同じ名前のものを写す。
   1) SDF を画面に沿った格子で評価して焼く: 横と縦 = 画面 (EXT だけ外まで広げる = 画面外の岩も拾う)、奥行き = 目からの距離を NEAR〜FAR の対数で刻む。
      格子は (NX × NZ) × NY の 2D 画像に並べる (i + k·NX, j)。
   2) Surface Nets: マスごとに、8 隅の符号が変わる辺の交点の平均 = マスの頂点 (マスの中の位置 0..1) を焼く。
   3) 頂点シェーダ (gl_VertexID): 格子の点ごと・軸ごとに、その辺で符号が変わるなら、辺を囲む 4 マスの頂点を結ぶ四角形 (三角形 2 枚) を張る。
   4) フラグメントシェーダ: 補間したワールドの点で fm_normal (なめらかな法線) と fm_shade (元の色付け) を呼ぶ。
   3D FX (Extrude Rock) では頂点をワールドの形のまま使い、シェーダ自身のカメラを注視点 (ワールドの原点) のまわりに回して写す
   (画面 + 深度の浮き彫りに戻さない。回すと岩の横・裏が本物の形で見え、量 0 では照合用と同じ画面)。
   S035 の形は空間全体に続く格子なので、格子を 2 組持つ: view = 上の画面に沿った格子 (量 0 で元の絵と一致) /
   ball = 手前の岩 (S035 の注視点の原点は空洞で、岩はその奥 6〜32 にある) を中心とする立方体で SDF を評価し、球 (半径 R) で切り抜いた閉じた岩。
   球の中心は、画面中央付近の 9 本の光線が最初に当たった点の平均 (少し奥へ)。1 画素のパス (center) で求め、Rock を入れた時点で固定する
   (ワールドに固定 = S035 のカメラが動いても岩は滑らない)。球の中心からの距離 C を境に、C より内は ball・外は view で描く。3D FX のカメラはこの中心のまわりに回る。
   量を上げると C が 0 → R (中心から順に球の岩へ置き換わる) → 遠く (外の格子が外へ剥がれて球の岩だけが残る) と広がる。
   形は時間でゆっくり動くので、1)〜2) は every フレームおきに作り直す (負荷を抑える)。 */
const RockMesh = {
  NX: 64, NY: 36, NZ: 64,   // view の格子の点の数 (横・縦・奥行き)
  NB: 64,                   // ball の格子の点の数 (各軸)
  EXT: 0.25,                // 画面の外へ広げる割合 (片側)
  NEAR: 0.6, FAR: 32.0,     // 奥行きの範囲 (目からの距離。レイマーチの最大距離 36 の近くまで)
  every: 3,                 // 形を作り直す間隔 (フレーム)
  _cache: null, _tex: null, _n: 0,

  supports(slot){
    const s = slot && slot.kind === 'shader' ? (slot.src || '') : '';
    return /\bfm_sdf\s*\(/.test(s) && /\bfm_camBasis\s*\(/.test(s) && /\bfm_shade\s*\(/.test(s) && /\bfm_normal\s*\(/.test(s);
  },

  // スロットのソースから、格子ごと (view / ball) に SDF・マスの頂点・メッシュ (深度の下書き + 色付け) のプログラムを作る (ソースが変わったときだけ)
  _progs(gl, slot){
    if(this._cache && this._cache.src === slot.src) return this._cache;
    if(this._cache){
      this._cache.links.cancel();
      ['view', 'ball'].forEach(g=>{ const c = this._cache[g]; if(c) ['sdf', 'cell', 'mesh', 'zpre'].forEach(k=>{ if(c[k]) gl.deleteProgram(c[k]); }); });
      if(this._cache.center) gl.deleteProgram(this._cache.center);
      if(this._tex) this._tex.centerOk = false;   // シェーダが替わったら中心を取り直す
    }
    const pp = Shader.preprocess(slot.src);
    const base = pp.code.replace(/\bvoid\s+main\s*\(\s*(void)?\s*\)/, 'void vjSlotMain_()');
    const iso = /\bconst\s+float\s+FM_EPS\b/.test(pp.code) ? 'FM_EPS' : '0.0';   // fm_sdf は真の距離でないので、0 でなくレイマーチの当たりの値で面を取る
    const setT = /\b_setBgTime\s*\(/.test(pp.code) ? '_setBgTime();' : '';   // bg 関数の time は _bgTime (拍ジャンプ込み) に置き換えられている
    const camGLSL = this._camGLSL(pp.code);
    const vsQuad = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;
    const links = Fx3d.meshLinks(gl);
    // 半径 C で描き分ける: uRmCut.x より内は描かない (view) / uRmCut.y より外は描かない (ball)
    const cut = `uniform vec2 uRmCut;
in float vR;   // 球の中心からの距離
bool rmCut(){ return vR < uRmCut.x || vR > uRmCut.y; }`;
    const meshFS = base + `
in vec3 vW;
in vec3 vEye;
${cut}
void main(){
  if(rmCut()) discard;
  ${setT}
  vec3 wd = normalize(vW - vEye);
  vec3 col = fm_shade(vW, fm_normal(vW), wd, length(vW - vEye), gl_FragCoord.xy);
  _vjFragOut = vec4(col, 1.0);
}`;
    // 深度だけの下書き用 (色付けは手前の面だけに掛ける = 奥に重なった面の重い fm_shade を計算しない)
    const zFS = `#version 300 es
precision highp float;
in vec3 vW;
${cut}
out vec4 o;
void main(){ if(rmCut()) discard; o = vec4(0.0); }`;
    const grid = (name, NX, NY, NZ, worldGLSL, sdfExpr)=>{
      const common = `
uniform vec3 uRmExt;   // EXT, NEAR, FAR
uniform vec3 uRmBall;  // ball の格子の半分の幅, 切り抜く球の半径, 目から球の中心までの距離
uniform sampler2D uRmC;   // 球の中心 (center のパスが 1 画素に書く)
vec3 rmCenter(){ return texelFetch(uRmC, ivec2(0), 0).xyz; }
${worldGLSL(NX, NY, NZ)}`;
      const sdfFS = base + common + `
void main(){
  ${setT}
  ivec2 px = ivec2(gl_FragCoord.xy);
  int i = px.x % ${NX}, k = px.x / ${NX}, j = px.y;
  vec3 P = rmWorld(vec3(float(i), float(j), float(k)));
  _vjFragOut = vec4(${sdfExpr}, 0.0, 0.0, 1.0);
}`;
      const cellFS = base + `
uniform sampler2D uSdf;
uniform int uRm12;
float S(int i, int j, int k){ return texelFetch(uSdf, ivec2(i + k * ${NX}, j), 0).r; }
const ivec3 RC[8] = ivec3[8](ivec3(0,0,0), ivec3(1,0,0), ivec3(0,1,0), ivec3(1,1,0), ivec3(0,0,1), ivec3(1,0,1), ivec3(0,1,1), ivec3(1,1,1));
const ivec2 RE[12] = ivec2[12](ivec2(0,1), ivec2(2,3), ivec2(4,5), ivec2(6,7), ivec2(0,2), ivec2(1,3), ivec2(4,6), ivec2(5,7), ivec2(0,4), ivec2(1,5), ivec2(2,6), ivec2(3,7));
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy);
  int i = px.x % ${NX - 1}, k = px.x / ${NX - 1}, j = px.y;
  float v[8];
  for(int c = 0; c < 8; c++) v[c] = S(i + RC[c].x, j + RC[c].y, k + RC[c].z);
  vec3 sum = vec3(0.0); float n = 0.0;
  for(int e = 0; e < 12; e++){
    if(e >= uRm12) break;
    float a = v[RE[e].x], b = v[RE[e].y];
    if((a < 0.0) != (b < 0.0)){ float t = a / (a - b); sum += mix(vec3(RC[RE[e].x]), vec3(RC[RE[e].y]), t); n += 1.0; }
  }
  _vjFragOut = n > 0.0 ? vec4(sum / n, 1.0) : vec4(0.0);
}`;
      // メッシュ: 頂点シェーダは格子の点 × 3 軸 × 6 頂点。符号が変わらない辺は画面外へ捨てる
      const meshVS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uSdf, uCell;
uniform vec2 resolution, iPan;
uniform float time, beat, uBgZoom, iZoom, uCamRoll;
#define bgZoom (uBgZoom * iZoom)
#define bgCamPx (iPan * resolution * 0.5)
uniform float uRmMode;            // 1 = 3D FX (カメラを注視点のまわりに回す)
uniform vec4 uRmOrb;              // 3D FX: 縦軸まわりの角, 横軸まわりの角, 後ろへ引く距離, 近い面
out vec3 vW;
out vec3 vEye;                    // 写すカメラの位置 (ワールド。色付けの視線に使う)
out float vR;                     // 球の中心からの距離 (C で描き分ける)
${camGLSL}
${common}
float S(int i, int j, int k){ return texelFetch(uSdf, ivec2(i + k * ${NX}, j), 0).r; }
vec3 Cv(int i, int j, int k){ vec4 c = texelFetch(uCell, ivec2(i + k * ${NX - 1}, j), 0); return vec3(float(i), float(j), float(k)) + c.xyz; }
void main(){
  ${setT}
  int id = gl_VertexID, vtx = id % 6, ea = id / 6, ax = ea % 3, pt = ea / 3;
  int i = pt % ${NX}, r = pt / ${NX}, j = r % ${NY}, k = r / ${NY};
  ivec3 d = ax == 0 ? ivec3(1, 0, 0) : ax == 1 ? ivec3(0, 1, 0) : ivec3(0, 0, 1);
  // 辺を囲む 4 マス: 辺の向き以外の 2 軸で -1 / 0
  ivec3 u = ax == 0 ? ivec3(0, 1, 0) : ax == 1 ? ivec3(0, 0, 1) : ivec3(1, 0, 0);
  ivec3 w = ax == 0 ? ivec3(0, 0, 1) : ax == 1 ? ivec3(1, 0, 0) : ivec3(0, 1, 0);
  ivec3 p0 = ivec3(i, j, k), p1 = p0 + d, cmin = p0 - u - w;
  bool ok = all(lessThan(p0, ivec3(${NX - 1}, ${NY - 1}, ${NZ - 1}))) && all(greaterThanEqual(cmin, ivec3(0)));   // 辺の先と 4 マスが格子の中
  float a = ok ? S(p0.x, p0.y, p0.z) : 1.0, b = ok ? S(p1.x, p1.y, p1.z) : 1.0;
  if(!ok || (a < 0.0) == (b < 0.0)){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vW = vec3(0.0); vEye = vec3(0.0); vR = 0.0; return; }
  // 四角形の隅 q (0..3) → 三角形 2 枚。中身 (負) から外への向きで巻き順をそろえる
  int q = vtx == 0 ? 0 : vtx == 1 ? 1 : vtx == 2 ? 2 : vtx == 3 ? 0 : vtx == 4 ? 2 : 3;
  if(a > 0.0) q = q == 1 ? 3 : q == 3 ? 1 : q;
  ivec3 c = cmin + (q == 1 || q == 2 ? u : ivec3(0)) + (q == 2 || q == 3 ? w : ivec3(0));
  vec3 P = rmWorld(Cv(c.x, c.y, c.z));
  vW = P;
  vR = length(P - rmCenter());
  // シェーダ自身のカメラで写した画面の点 (fm_cam の逆): ワールド → ビュー → 画素
  vec3 eye; mat3 v2w; float zf; fm_camBasis(eye, v2w, zf);
  vec3 v = transpose(v2w) * (P - eye);
  vEye = eye;
  if(uRmMode < 0.5){
    // 照合用: シェーダの画面そのまま (奥行きは NEAR〜FAR を深度に)
    float dist = max(-v.z, 1e-4);
    vec2 xy = v.xy * zf / dist;
    if(uCamRoll != 0.0){ float rl = radians(uCamRoll); float rc = cos(rl), rs = sin(rl); xy = transpose(mat2(rc, -rs, rs, rc)) * xy; }
    vec2 ndc = ((xy - bgCamPx) * max(bgZoom, 0.001) + resolution * 0.5) / resolution * 2.0 - 1.0;
    float dz = (dist - uRmExt.y) / (uRmExt.z - uRmExt.y);
    gl_Position = vec4(ndc * dist, (dz * 2.0 - 1.0) * dist, dist);
  } else {
    // 3D FX: 岩はワールドの形のまま。シェーダ自身のカメラを球の中心のまわりに回し、後ろへ引いて写す。
    //   回す角と引く距離は量 k に比例するので、k = 0 では照合用と同じ画面 (シェーダの絵と重なる)
    vec3 o = transpose(v2w) * (rmCenter() - eye);                              // 回る中心 = 球の中心 (ビュー空間)
    float ca = cos(uRmOrb.x), sa = sin(uRmOrb.x), ce = cos(uRmOrb.y), se = sin(uRmOrb.y);
    vec3 q = v - o;
    q = vec3(ca * q.x + sa * q.z, q.y, -sa * q.x + ca * q.z);                  // 縦軸まわり
    q = vec3(q.x, ce * q.y - se * q.z, se * q.y + ce * q.z);                   // 横軸まわり
    vec3 v2 = q + o - vec3(0.0, 0.0, uRmOrb.z);
    float dd = -v2.z;
    vec2 xy2 = v2.xy * zf;
    if(uCamRoll != 0.0){ float rl = radians(uCamRoll); float rc = cos(rl), rs = sin(rl); xy2 = transpose(mat2(rc, -rs, rs, rc)) * xy2; }
    float n = uRmOrb.w, f = uRmExt.z + uRmOrb.z + length(o);
    gl_Position = vec4((xy2 - bgCamPx * dd) * max(bgZoom, 0.001) * 2.0 / resolution, (f + n) / (f - n) * dd - 2.0 * f * n / (f - n), dd);
    // 写すカメラの位置: v2 の原点をビュー空間 → ワールドへ戻す
    vec3 qc = vec3(0.0, 0.0, uRmOrb.z) - o;
    qc = vec3(qc.x, ce * qc.y + se * qc.z, -se * qc.y + ce * qc.z);
    qc = vec3(ca * qc.x - sa * qc.z, qc.y, sa * qc.x + ca * qc.z);
    vEye = eye + v2w * (qc + o);
  }
}`;
      const c = {name, NX, NY, NZ};
      links.add(c, 'sdf', vsQuad, sdfFS);
      links.add(c, 'cell', vsQuad, cellFS);
      links.add(c, 'mesh', meshVS, meshFS);
      links.add(c, 'zpre', meshVS, zFS);
      return c;
    };
    // view: 画面に沿った格子 (横と縦 = 画面 + EXT、奥行き = 目からの距離を NEAR〜FAR の対数で)
    const viewWorld = (NX, NY, NZ)=>`
vec3 rmWorld(vec3 g){   // 格子の座標 (点の番号。小数可) → ワールドの点
  vec2 sc = (g.xy / vec2(${NX - 1}.0, ${NY - 1}.0)) * (1.0 + 2.0 * uRmExt.x) - uRmExt.x;
  vec3 eye, wd; fm_cam(sc * resolution, eye, wd);
  return eye + wd * (uRmExt.y * pow(uRmExt.z / uRmExt.y, g.z / ${NZ - 1}.0));
}`;
    // ball: 球の中心まわりの立方体 (半分の幅 uRmBall.x)
    const ballWorld = (NX)=>`
vec3 rmWorld(vec3 g){ return rmCenter() + (g / ${NX - 1}.0 * 2.0 - 1.0) * uRmBall.x; }`;
    // 球の中心: 画面中央付近の 9 本の光線を S035 のレイマーチ (fm_march) で進め、当たった点の平均を少し奥へ。当たらなければ視線の先 D
    const hasMarch = /\bfloat\s+fm_march\s*\(/.test(pp.code);
    const centerFS = base + `
uniform vec3 uRmExt;
uniform vec3 uRmBall;
uniform int uRmRays;
void main(){
  ${setT}
  vec3 eye0; mat3 m; float zf0; fm_camBasis(eye0, m, zf0);
  vec3 fwd = m * vec3(0.0, 0.0, -1.0), sum = vec3(0.0); float n = 0.0;
  for(int r = 0; r < 9; r++){
    if(r >= uRmRays) break;
    vec2 fc = resolution * (0.5 + 0.22 * vec2(float(r % 3) - 1.0, float(r / 3) - 1.0));
    vec3 e, wd; fm_cam(fc, e, wd);
    ${hasMarch ? 'float h = fm_march(e, wd, uRmExt.y, uRmExt.z);' : 'float h = uRmExt.z;'}
    if(h < 20.0){ sum += e + wd * h; n += 1.0; }
  }
  _vjFragOut = vec4(n > 0.0 ? sum / n + fwd * uRmBall.y * 0.35 : eye0 + fwd * uRmBall.z, 1.0);
}`;
    const NX = this.NX, NY = this.NY, NZ = this.NZ, NB = this.NB;
    this._cache = {
      src: slot.src, ul: new Map(), links,
      view: grid('view', NX, NY, NZ, viewWorld, `fm_sdf(P) - ${iso}`),   // レイマーチが当たりとみなす値 (FM_EPS) の等値面を取る
      ball: grid('ball', NB, NB, NB, ballWorld, `max(fm_sdf(P) - ${iso}, length(P - rmCenter()) - uRmBall.y)`),   // 球の外は中身なし = 切り口が閉じた岩
    };
    links.add(this._cache, 'center', vsQuad, centerFS);
    return this._cache;
  },
  // 頂点シェーダ用に、ソースからカメラまわりの関数 (fm_ry / fm_view / fm_camBasis / fm_cam) と、それが使う uniform を抜き出す
  _camGLSL(code){
    const fn = name=>{
      const m = new RegExp('\\b(?:void|vec3|mat3|float)\\s+' + name + '\\s*\\(').exec(code);
      if(!m) return '';
      let i = code.indexOf('{', m.index), depth = 0, j = i;
      for(; j < code.length; j++){ if(code[j] === '{') depth++; else if(code[j] === '}'){ depth--; if(depth === 0) break; } }
      return code.slice(m.index, j + 1);
    };
    const body = (/\b_setBgTime\s*\(/.test(code) ? 'float _bgTime;\n' : '') + ['_setBgTime', 'fm_ry', 'fm_view', 'fm_camBasis', 'fm_cam'].map(fn).join('\n');
    const used = new Set((body.match(/\bu[A-Z]\w*/g) || []).filter(n=>n !== 'uCamRoll' && n !== 'uBgZoom'));
    const decl = [...used].map(n=>{ const m = new RegExp('uniform\\s+(\\w+)\\s+' + n + '\\b').exec(code); return m ? 'uniform ' + m[1] + ' ' + n + ';' : ''; }).join('\n');
    return decl + '\n' + body;
  },
  // スロットのプログラムから同じ名前の uniform を写す (サンプラーは除く)
  _copyUniforms(gl, from, to, ul){
    let list = ul.get(to);
    if(list && list.from !== from) list = null;   // スロットのプログラムが作り直されたら場所を取り直す
    if(!list){
      list = [];
      const n = gl.getProgramParameter(to, gl.ACTIVE_UNIFORMS);
      for(let i = 0; i < n; i++){
        const u = gl.getActiveUniform(to, i);
        if(!u || u.type === gl.SAMPLER_2D || u.size > 1) continue;
        const lf = _glULoc(gl, from, u.name), lt = _glULoc(gl, to, u.name);
        if(lf && lt) list.push({ type:u.type, lf, lt });
      }
      list.from = from;
      ul.set(to, list);
    }
    for(const u of list){
      const v = gl.getUniform(from, u.lf);
      if(v == null) continue;
      switch(u.type){
        case gl.FLOAT: gl.uniform1f(u.lt, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.lt, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.lt, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.lt, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(u.lt, +v); break;
      }
    }
  },
  _mkTex(gl, w, h){
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  },
  _setCommon(gl, p){
    gl.uniform3f(_glULoc(gl, p, 'uRmExt'), this.EXT, this.NEAR, this.FAR);
    gl.uniform3f(_glULoc(gl, p, 'uRmBall'), this.ballR * 1.08, this.ballR, this.ballD);
    gl.uniform1i(_glULoc(gl, p, 'uRmC'), 2);
  },
  ballR: 5.0, ballD: 9.0,   // 切り抜く球の半径と、光線が岩に当たらないときの目から中心までの距離 (S035 の岩は目から 6〜32 にある)
  _ok(c){ return c && c.sdf && c.cell && c.mesh; },
  // 形を作り直す (every フレームおき、または force)。grids = 作り直す格子 (既定は view だけ = 照合用)。relatch = 球の中心を取り直す
  update(gl, slot, force, grids, relatch){
    const pr = this._progs(gl, slot);
    grids = grids || ['view'];
    if(!pr.links.ready() || !slot.prog || !pr.center || !grids.every(g=>this._ok(pr[g]))) return false;
    const tex = this._tex || (this._tex = {});
    if(!tex.center) tex.center = this._mkTex(gl, 1, 1);
    if(relatch || !tex.centerOk){
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
      if(!GL._emptyVAO) GL._emptyVAO = gl.createVertexArray();
      gl.bindVertexArray(GL._emptyVAO);
      gl.useProgram(pr.center);
      this._copyUniforms(gl, slot.prog, pr.center, pr.ul);
      this._setCommon(gl, pr.center);
      gl.uniform1i(_glULoc(gl, pr.center, 'uRmRays'), 9);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tex.center.fbo);
      gl.viewport(0, 0, 1, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      tex.centerOk = true;
      for(const g of ['view', 'ball']) if(tex[g]) tex[g].fresh = true;   // 中心が替わったら格子も作り直す
    }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.center.tex); gl.activeTexture(gl.TEXTURE0);
    for(const g of grids){
      const c = pr[g];
      if(!tex[g]){ tex[g] = { sdf: this._mkTex(gl, c.NX * c.NZ, c.NY), cell: this._mkTex(gl, (c.NX - 1) * (c.NZ - 1), c.NY - 1), n: 0 }; tex[g].fresh = true; }
    }
    if(!force && (this._n++ % this.every) !== 0 && grids.every(g=>!tex[g].fresh)) return true;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
    if(!GL._emptyVAO) GL._emptyVAO = gl.createVertexArray();
    gl.bindVertexArray(GL._emptyVAO);
    for(const g of grids){
      const c = pr[g], T = tex[g];
      T.fresh = false;
      // 1) SDF
      gl.useProgram(c.sdf);
      this._copyUniforms(gl, slot.prog, c.sdf, pr.ul);
      this._setCommon(gl, c.sdf);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.sdf.fbo);
      gl.viewport(0, 0, T.sdf.w, T.sdf.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // 2) マスの頂点
      gl.useProgram(c.cell);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.sdf.tex);
      gl.uniform1i(_glULoc(gl, c.cell, 'uSdf'), 0);
      gl.uniform1i(_glULoc(gl, c.cell, 'uRm12'), 12);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.cell.fbo);
      gl.viewport(0, 0, T.cell.w, T.cell.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindVertexArray(null);
    return true;
  },
  // メッシュを描く。orb = [縦軸まわりの角, 横軸まわりの角, 引く距離] を渡すと 3D FX (注視点のまわりに回したカメラ)、渡さなければシェーダ自身のカメラ (照合用)。
  //   C = 描き分ける半径 (view は C より外、ball は C より内。省略 = view だけ全部)
  draw(gl, slot, fbo, w, h, orb, C){
    const pr = this._cache;
    if(!pr || !this._tex) return false;
    const list = [];
    if(C == null){ if(this._ok(pr.view) && this._tex.view) list.push(['view', -1, 1e9]); }
    else {
      if(C < this.FAR + 8 && this._ok(pr.view) && this._tex.view) list.push(['view', C, 1e9]);
      if(C > 0 && this._ok(pr.ball) && this._tex.ball) list.push(['ball', -1, C]);
    }
    if(!list.length) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, w, h);
    if(!GL._emptyVAO) GL._emptyVAO = gl.createVertexArray();
    gl.bindVertexArray(GL._emptyVAO);
    if(this._tex.center){ gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this._tex.center.tex); }
    const bind = (g, p, cx, cy)=>{
      const T = this._tex[g];
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.sdf.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.cell.tex);
      gl.useProgram(p);
      this._copyUniforms(gl, slot.prog, p, pr.ul);
      this._setCommon(gl, p);
      gl.uniform1i(_glULoc(gl, p, 'uSdf'), 0);
      gl.uniform1i(_glULoc(gl, p, 'uCell'), 1);
      gl.uniform2f(_glULoc(gl, p, 'uRmCut'), cx, cy);
      gl.uniform1f(_glULoc(gl, p, 'uRmMode'), orb ? 1 : 0);
      if(orb) gl.uniform4f(_glULoc(gl, p, 'uRmOrb'), orb[0], orb[1], orb[2], this.NEAR * 0.5);
    };
    const cnt = g=>{ const c = pr[g]; return c.NX * c.NY * c.NZ * 18; };
    // 1) 深度だけ (色は書かない) → 2) 手前の面だけ色付け (深度が同じ所だけ)
    const zpre = list.every(([g])=>pr[g].zpre);
    if(zpre){
      gl.colorMask(false, false, false, false);
      gl.depthFunc(gl.LESS);
      for(const [g, cx, cy] of list){ bind(g, pr[g].zpre, cx, cy); gl.drawArrays(gl.TRIANGLES, 0, cnt(g)); }
      gl.colorMask(true, true, true, true);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
    }
    for(const [g, cx, cy] of list){ bind(g, pr[g].mesh, cx, cy); gl.drawArrays(gl.TRIANGLES, 0, cnt(g)); }
    gl.depthMask(true);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  },
};
