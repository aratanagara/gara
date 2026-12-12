var _glULoc = (typeof globalThis !== 'undefined' && globalThis._glULoc) || (globalThis._glULoc = (gl, p, n) => { if(!p) return null; let m = p._uLocMap; if(!m) m = p._uLocMap = new Map(); let l = m.get(n); if(l === undefined){ l = gl.getUniformLocation(p, n); m.set(n, l); } return l; });
'use strict';
/* Slicer engine — /Users/aratanagara/Dropbox/shader/slicer の 3D 断片散布シェーダを VJ 用に移植。
   - 既存の vj WebGL2 コンテキストを共有
   - 指定 FBO に描画 → 通常のクロスフェード/Post FX パイプラインに合流
   - images/slicer/ から画像を自動列挙
   - 元実装の WEBGL_depth_texture は WebGL2 (DEPTH_COMPONENT24) で代替
*/

// 画像ごとの保存対象キー (postScale=品質設定は共通のまま)
const SL_IMG_KEYS = ['depth3D','pieces','seed','sides','maxSides','explode','bend','curl','warpAmp','warpFreq',
  'overlapShadow','shadowStr','shadowRadius','shadowBias','autorot','camEl','fov','dist',
  'autoMode','autoRebuildBeats','autoZoomAmp','autoElAmp','bgMode','bgColor',
  'shardScale','smallShare','largeShare','scatterX','scatterY','polyBoost','sliverBoost','alignPull','alignAngle',
  'tiltAmt','depthAmt','curlFreqAmt','texZoom','texRotate','drift','pieceTint','pieceSat','depthShade',
  'camRoll','camAz','lookX','lookY','reshuffle'];

/* Object.create(Slicer) で派生インスタンス (3D FX 等) を作るとき、own プロパティにしなければならないもの:
     P, PDefaults, cam   (in-place 更新される。deep copy を渡す)
     posBuf, uvBuf, seedBuf, ctrBuf, nrmBuf, idxBuf, numIdx   (buildScene が delete→createBuffer で代入)
     sceneFbo, sceneColorTex, sceneDepthTex, postFbo, postColorTex, fboW, fboH   (_ensureSceneTargets が作り直す)
     imgTex, imgW, imgH, imgAsp, imageReady, bgFromImage   (loadFromUrl 系が delete→create。FX 側は imgTex=ソース, imgAsp=w/h, imageReady=true)
     _needsRebuild, _t, _autoBase, _autoEpoch, _imgEpoch, _imgLoading, curName, library, _skipImgParams
       (update/loadRandomImage が代入するので自然に own になるが、初期値は明示しておく)
   buildScene が画像に依存するのは imgAsp のみ。FX 側は imgAsp=w/h → markDirty() で組み直せる。
   プロトタイプ共有でよいもの: gl, prog, postProg, locs, pLocs, quadBuf, m4, VS/FS, initialized, startTime。
   texFlipY           (true にすると uv の v を反転。画面 (FBO テクスチャ: v=1 が上) を素材にするとき。既定 undefined)
   _fx                (own プロパティ {w:0..1}。3D FX が設定すると「画面にぴったり収まる真正面 (w=0) → 通常のカメラ (w=1)」へ render 内で補間し、
                       後段の白飛ばし処理も w で弱める。未設定なら従来どおり)
   FX 用: this._meta3d=true で update() がスロットの userPan/userZoom を無視 (pan=0, zoom=1)。
          update(beat, dt, clock) の clock (数値) を時刻に使う。
          imgMode は 'fixed'、bgMode は 'color' 等に (random 切替・loadRandomImage を呼ばせない)。 */
const Slicer = {
  overscan: true,   // 3D Overscan に対応 (描画の投影を GL.osProj に通す)
  gl:null,
  initialized:false,
  prog:null,                 // メインシェーダ (断片描画)
  postProg:null,             // ポストエフェクト (overlap shadow / AO)
  posBuf:null, uvBuf:null, seedBuf:null, ctrBuf:null, idxBuf:null, numIdx:0,
  quadBuf:null,
  sceneFbo:null, sceneColorTex:null, sceneDepthTex:null,
  fboW:0, fboH:0,
  imgTex:null, imgW:1, imgH:1, imgAsp:1, imageReady:false,
  library:[],

  P:{
    pieces:150,
    seed:0,            // 断片配置のランダムシード (offset)
    sides:3,           // N-gon フラグメントの頂点数 (maxSides=0 なら固定)
    maxSides:8,        // 0=固定, 3以上=sides..maxSides のランダム
    explode:2.5,
    bend:0.8,
    curl:0.4,
    warpAmp:0.0,       // グローバル warp 振幅 (0=off。M006 相当に空間全体を曲げる)
    warpFreq:2.0,      // グローバル warp 周波数
    overlapShadow:true,
    shadowStr:0.45,
    shadowRadius:2.2,
    shadowBias:0.006,
    autorot:1.20,      // 自動回転速度 (0.5→1.2)
    camEl:0.30,        // 仰角
    fov:60,            // 視野角 (deg)
    dist:2.5,          // カメラ距離 (元 CAM_Z)
    autoMode:true,     // Auto: パラメータ & カメラを連続変調
    autoRebuildBeats:1,  // Auto 時、シーン再構築の周期 (拍) — 毎拍リシャッフル
    autoZoomAmp:0.75,  // ズーム振幅 (1.0=±100%) — 0.45→0.75 でダイナミック
    autoElAmp:0.65,    // 仰角ドリフト振幅 (rad) — 0.40→0.65
    postScale:0.75,    // ポストエフェクトの解像度スケール (0.75 = 約 56% ピクセル)
    bgMode:'image',    // 'black' | 'white' | 'image' (平均色で画像になじませる) | 'color' (bgColor)
    bgColor:[0,0,0],   // bgMode='color' のときの背景色 (Slot A で敷く / Slot B は透過)
    // ── 第 2 弾: 思い通りに操る param (既定値で従来と同じ絵) ──
    shardScale:100,    // 断片の大きさ (%)
    smallShare:50,     // 小さい断片の割合 (%)
    largeShare:18,     // 大きい断片の割合 (%)
    scatterX:90,       // 断片を撒く幅 (画像幅に対する %)
    scatterY:90,       // 断片を撒く高さ (%)
    polyBoost:0,       // 多角形の断片へ置き換える割合 (%)
    sliverBoost:0,     // 細い針の断片へ置き換える割合 (%)
    alignPull:0,       // 断片の向きを揃える (%)
    alignAngle:0,      // 揃える向き (deg)
    tiltAmt:100,       // 断片の傾き (%)
    depthAmt:100,      // 断片の奥行きの散らばり (%)
    curlFreqAmt:100,   // Curl のうねりの細かさ (%)
    texZoom:100,       // 断片に写る画像の拡大 (%)
    texRotate:0,       // 断片に写る画像の回転 (deg)
    drift:100,         // 断片の浮遊の振れ幅 (%)
    pieceTint:[1,1,1], // 断片の色掛け
    pieceSat:100,      // 断片の彩度 (%)
    depthShade:0,      // 奥の断片を暗くする (%)
    camRoll:0,         // カメラの回転 (deg)
    camAz:0,           // カメラの方位のずれ (deg)
    lookX:0,           // 注視点の X (%)
    lookY:0,           // 注視点の Y (%)
    reshuffle:100,     // Auto: 拍ごとに断片配置を組み直す割合 (%)
    // ── 画像選択 (ランタイム設定。画像ごと保存 SL_IMG_KEYS には含めない。
    //    含めると画像を読むたびにモードが上書きされ、Random が即 fixed に戻る) ──
    imgMode:'fixed',   // 'fixed' = 選んだ画像 / 'random' = ランダム表示
    imgBeats:8,        // random 時に画像を切り替える拍数 (0=自動切替なし)
  },
  PDefaults:null,

  cam:{az:0, el:0.3, dist:2.5},
  startTime:0,
  _t:0,
  _needsRebuild:false,

  // ==== shaders ====
  // 頂点の動き (グローバル warp + 浮遊)。断片の VS と面ごとの針の VS で共有
  DISP_GLSL:`uniform float u_time;
uniform float u_warpAmp;    // グローバル warp 振幅 (M006 相当・空間全体を曲げる)
uniform float u_warpFreq;   // グローバル warp 周波数
uniform float u_drift;      // 浮遊の振れ幅 (1=従来)
vec3 slDisp(vec3 pos, float seed){
  // グローバル warp: 空間全体を正弦場で曲げる/波打たせる (アニメ)
  if(u_warpAmp > 0.0001){
    float wf = u_warpFreq;
    pos.z += u_warpAmp * sin(pos.x*wf + u_time*1.1) * cos(pos.y*wf*0.8 - u_time*0.9);
    pos.x += u_warpAmp * 0.6 * sin(pos.y*wf*0.7 + u_time*0.8);
    pos.y += u_warpAmp * 0.4 * cos(pos.z*wf*0.9 - u_time*0.7);
  }
  float d = 0.004 * u_drift;
  pos.x += sin(u_time*0.17 + seed*13.7) * d;
  pos.y += cos(u_time*0.13 + seed*7.31) * d * 0.7;
  pos.z += sin(u_time*0.11 + seed*5.17) * d * 0.4;
  return pos;
}
`,
  get VS(){ return `#version 300 es
in vec3 a_pos;
in vec3 a_nrm;              // CPU の wpos 差分。動的な高さは VS で読む
in vec2 a_uv;
in float a_seed;
in vec3 a_ctr;              // 断片の中心 (3D FX のポップ = 断片の中心から拡大縮小)
in vec4 a_plane;            // Build の形へ渡す平面上の位置 xy と断片中心 zw (素材 UV と独立)
uniform mat4 u_proj;
uniform mat4 u_view;
${this.DISP_GLSL}
out vec2 v_uv;
out vec3 v_vp;              // 視点座標 (厚みのある断片の面の向きの陰影)
void main(){
  v_uv = a_uv;
  vec3 base = a_pos;
  if(uFx3dHeightOn > 0.5) base += a_nrm * fx3dHeight(clamp(a_uv, 0.0, 1.0));
  vec3 pos = slDisp(a_ctr + (base - a_ctr) * fx3dPop(floor(a_seed / 7.3713 + 0.5)), a_seed);
  vec2 plane = a_plane.zw + (a_plane.xy - a_plane.zw) * fx3dPop(floor(a_seed / 7.3713 + 0.5));
  v_vp = (u_view * vec4(pos, 1.0)).xyz;
  gl_Position = fx3dApply(fx3dShape(u_proj * u_view * vec4(pos, 1.0), clamp(v_uv, 0.0, 1.0), plane));   // Code / Chain では素通し
}`; },
  // 3D FX の Needle: 断片の代わりに描く針の面 (buildScene の spikesFor)。a_k = (w, 面の種, 格子 1 つぶんの長さ, 断片番号)。
  //   法線方向へ突起 / 凹み (表の突起は裏から見ると凹み = 1 枚の紙がでこぼこになる)
  get SPK_VS(){ return `#version 300 es
layout(location = 0) in vec3 a_sp;
layout(location = 1) in vec3 a_sn;
layout(location = 2) in vec2 a_suv;
layout(location = 3) in vec4 a_sk;
layout(location = 4) in vec3 a_sc;   // 断片の中心 (ポップ)
layout(location = 5) in vec4 a_plane;
uniform mat4 u_proj;
uniform mat4 u_view;
${this.DISP_GLSL}
out vec2 v_uv; out vec3 v_w;
void main(){
  float h = a_sk.x * fx3dNeedleH(vec2(a_sk.y, 3.7), a_suv * vec2(1.78, 1.0) * 3.2) * a_sk.z;
  if(uFx3dHeightOn > 0.5) h += fx3dHeight(clamp(a_suv, 0.0, 1.0));
  vec3 pos = slDisp(a_sc + (a_sp + a_sn * h - a_sc) * fx3dPop(a_sk.w), a_sk.w * 7.3713);
  v_uv = a_suv;
  v_w = pos;
  vec2 plane = a_plane.zw + (a_plane.xy - a_plane.zw) * fx3dPop(a_sk.w);
  gl_Position = fx3dApply(fx3dShape(u_proj * u_view * vec4(pos, 1.0), clamp(v_uv, 0.0, 1.0), plane));
}`; },
  get SPK_FS(){ return `#version 300 es
precision highp float;
uniform sampler2D u_map;
uniform vec3 u_tint;
uniform float u_sat;
uniform vec3 u_eye;
in vec2 v_uv; in vec3 v_w;
out vec4 fragOut;
${Fx3d.GLSL_LIT}
void main(){
  vec4 t0 = texture(u_map, v_uv);
  if(t0.a < 0.5) discard;
  vec3 c = t0.rgb;
  if(u_sat != 1.0){ float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, u_sat); }
  c *= u_tint;
  fragOut = vec4(fx3dFoldShade(fx3dShapeShade(fx3dLit(c, v_w, u_eye, 1.0), c)), 1.0);
}`; },
  FS:`#version 300 es
precision highp float;
uniform sampler2D u_map;
uniform vec3 u_tint;       // 断片の色掛け
uniform float u_sat;       // 断片の彩度 (1=そのまま)
uniform float u_shade;     // 奥を暗くする (0..1)
uniform float u_camDist;
uniform float u_thick;     // 1 = Build の高さで断片に厚みが付いている (面の向きで陰影を付け、側面を暗く)
in vec2 v_uv;
in vec3 v_vp;
out vec4 fragOut;
void main(){
  vec4 t0 = texture(u_map, v_uv);
  if(t0.a < 0.5) discard;   // 透過の所 (3D FX で前の段が抜いた背景 / 透過画像) は断片を描かない
  vec3 c = t0.rgb;
  if(u_sat != 1.0){
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(l), c, u_sat);
  }
  c *= u_tint;
  if(u_shade > 0.0) c *= 1.0 - u_shade * clamp((1.0 / gl_FragCoord.w - u_camDist) * 0.8, 0.0, 1.0);
  if(u_thick > 0.5) c *= 0.45 + 0.55 * abs(normalize(cross(dFdx(v_vp), dFdy(v_vp))).z);
  fragOut = vec4(fx3dShapeShade(c, c), 1.0);
}`,
  POST_VS:`#version 300 es
in vec2 a_xy;
out vec2 v_uv;
void main(){
  v_uv = a_xy*0.5 + 0.5;
  gl_Position = vec4(a_xy, 0.0, 1.0);
}`,
  POST_FS:`#version 300 es
precision highp float;
uniform sampler2D u_color;
uniform sampler2D u_depth;
uniform vec2 u_invRes;
uniform float u_strength;
uniform float u_radius;
uniform float u_bias;
uniform float u_enabled;
uniform float u_seam;       // 3D FX: 明部の白寄せを弱める係数 (スロットは 1)
in vec2 v_uv;
out vec4 fragOut;

float getDepth(vec2 uv){
  return texture(u_depth, clamp(uv, 0.0, 1.0)).r;
}
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }

void main(){
  vec3 color = texture(u_color, v_uv).rgb;
  // 背景(ジオメトリなし=深度1.0)はアルファ0で透過。断片はアルファ1。
  if(u_enabled < 0.5){ fragOut = vec4(color, getDepth(v_uv) < 0.999999 ? 1.0 : 0.0); return; }
  float centerDepth = getDepth(v_uv);
  if(centerDepth >= 0.999999){ fragOut = vec4(color, 0.0); return; }
  float px = 1.0 + u_radius * 0.55;
  vec2 texel = u_invRes * px;
  vec2 lightDir = normalize(vec2(-0.82, -0.57));
  vec2 perpDir = vec2(-lightDir.y, lightDir.x);
  float dirShadow = 0.0;
  float dirWeight = 0.0;
  // 軽量化: lane 5→3, step max 32→12
  float maxSteps = max(4.0, floor(u_radius * 2.5 + 3.0));
  for(int lane = 0; lane < 3; lane++){
    float laneT = float(lane) - 1.0;
    vec2 laneOffset = perpDir * laneT * texel * 1.4;
    float laneShadow = 0.0;
    float laneWeight = 0.0;
    for(int i = 1; i <= min(12, int(maxSteps)); i++){
      float fi = float(i);
      if(fi > maxSteps) break;
      float t = fi / maxSteps;
      vec2 sampleUv = v_uv - lightDir * texel * fi * 1.75 + laneOffset * (0.5 + 0.7 * t);
      float sampleDepth = getDepth(sampleUv);
      float blocker = smoothstep(u_bias * 0.55, u_bias * 4.5 + 0.00022, centerDepth - sampleDepth);
      float falloff = mix(1.0, 0.2, t * t);
      laneShadow += blocker * falloff;
      laneWeight += falloff;
    }
    dirShadow += laneShadow / max(laneWeight, 1e-4);
    dirWeight += 1.0;
  }
  dirShadow /= max(dirWeight, 1e-4);
  // AO: 8 方向 → 4 方向 (X+Y+対角ペア)、step 3→2
  vec2 dirs[4];
  dirs[0]=vec2(1.0,0.0); dirs[1]=vec2(0.0,1.0);
  dirs[2]=normalize(vec2(1.0,1.0));  dirs[3]=normalize(vec2(-1.0,1.0));
  float ao = 0.0, edge = 0.0, aoWeight = 0.0;
  for(int d = 0; d < 4; d++){
    vec2 dir = dirs[d];
    for(int i = 1; i <= 2; i++){
      float fi = float(i);
      float w = 1.0 / fi;
      // ±方向を 1 サンプル内でまとめて評価 (2 方向ぶん)
      vec2 sampleUv1 = v_uv + dir * texel * fi * 0.95;
      vec2 sampleUv2 = v_uv - dir * texel * fi * 0.95;
      float sd1 = getDepth(sampleUv1);
      float sd2 = getDepth(sampleUv2);
      float closer1 = smoothstep(u_bias * 0.3, u_bias * 2.2 + 0.00018, centerDepth - sd1);
      float closer2 = smoothstep(u_bias * 0.3, u_bias * 2.2 + 0.00018, centerDepth - sd2);
      float delta1 = abs(centerDepth - sd1);
      float delta2 = abs(centerDepth - sd2);
      ao   += (closer1 + closer2) * 0.5 * w;
      edge += (smoothstep(u_bias * 0.12, u_bias * 1.2 + 0.00012, delta1)
             + smoothstep(u_bias * 0.12, u_bias * 1.2 + 0.00012, delta2)) * 0.5 * w;
      aoWeight += w;
    }
  }
  ao /= max(aoWeight, 1e-4);
  edge /= max(aoWeight, 1e-4);
  float dFront = getDepth(v_uv - lightDir * texel * 0.9);
  float dBack  = getDepth(v_uv + lightDir * texel * 0.9);
  float edgeSide = smoothstep(u_bias * 0.12, u_bias * 1.8 + 0.00012, dBack - dFront);
  float lum = luma(color);
  float whiteBoost = smoothstep(0.9, 1.0, lum) * u_seam;
  float faintFloor = whiteBoost * (0.016 + 0.032 * ao + 0.05 * dirShadow + 0.03 * edge) * clamp(u_strength, 0.0, 1.5);
  vec3 paperBase = mix(color, vec3(1.0 - faintFloor), whiteBoost);
  float shadowMix =
      dirShadow * (0.22 + 0.12 * whiteBoost) +
      ao        * (0.20 + 0.10 * whiteBoost) +
      edge      * (0.07 + 0.08 * whiteBoost) +
      edgeSide  * 0.08;
  float darken = clamp(shadowMix * clamp(u_strength, 0.0, 1.5), 0.0, 0.42);
  fragOut = vec4(paperBase * (1.0 - darken), 1.0);
}`,

  // ===== math helpers =====
  m4:{
    perspective(fov,asp,n,f){
      const t=1/Math.tan(fov*.5), nf=1/(n-f);
      return new Float32Array([t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0]);
    },
    lookAt(eye, ctr, up){
      const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
      const norm=(a)=>{const l=Math.hypot(a[0],a[1],a[2]);return l>1e-8?[a[0]/l,a[1]/l,a[2]/l]:[0,1,0];};
      const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
      const z=norm(sub(eye,ctr));
      const x=norm(cross(up,z));
      const y=cross(z,x);
      return new Float32Array([
        x[0],y[0],z[0],0,
        x[1],y[1],z[1],0,
        x[2],y[2],z[2],0,
        -dot(x,eye),-dot(y,eye),-dot(z,eye),1
      ]);
    },
  },

  init(gl){
    if(this.initialized) return true;
    this.gl = gl;
    this.PDefaults = JSON.parse(JSON.stringify(this.P));
    // メインシェーダ
    // 折りの頂点フック (GL.fx3dHookGLSL) を #version の直後へ差し込む。uFx3dOn = 0 (既定) では gl_Position をそのまま返す
    this.prog = this._compileProg(this.VS.replace('#version 300 es\n', '#version 300 es\nprecision highp float;\n' + GL.reliefGLSL() + GL.fx3dShapeGLSL() + GL.fx3dHookGLSL() + (typeof Fx3d !== 'undefined' ? Fx3d.POP_GLSL : 'float fx3dPop(float i){ return 1.0; }\n')), this.FS.replace('precision highp float;\n', 'precision highp float;\n' + GL.fx3dShapeShadeGLSL()));
    this.postProg = this._compileProg(this.POST_VS, this.POST_FS);
    if(!this.prog || !this.postProg){ console.error('Slicer: shader compile failed'); return false; }
    this.locs = {
      a_pos:  gl.getAttribLocation(this.prog,'a_pos'),
      a_nrm:  gl.getAttribLocation(this.prog,'a_nrm'),
      a_uv:   gl.getAttribLocation(this.prog,'a_uv'),
      a_seed: gl.getAttribLocation(this.prog,'a_seed'),
      a_ctr:  gl.getAttribLocation(this.prog,'a_ctr'),
      a_plane:gl.getAttribLocation(this.prog,'a_plane'),
      u_popM: _glULoc(gl, this.prog,'uPopM'),
      u_proj: _glULoc(gl, this.prog,'u_proj'),
      u_view: _glULoc(gl, this.prog,'u_view'),
      u_map:  _glULoc(gl, this.prog,'u_map'),
      u_time: _glULoc(gl, this.prog,'u_time'),
      u_warpAmp:  _glULoc(gl, this.prog,'u_warpAmp'),
      u_warpFreq: _glULoc(gl, this.prog,'u_warpFreq'),
      u_drift:    _glULoc(gl, this.prog,'u_drift'),
      u_tint:     _glULoc(gl, this.prog,'u_tint'),
      u_sat:      _glULoc(gl, this.prog,'u_sat'),
      u_shade:    _glULoc(gl, this.prog,'u_shade'),
      u_camDist:  _glULoc(gl, this.prog,'u_camDist'),
    };
    this.pLocs = {
      a_xy:       gl.getAttribLocation(this.postProg,'a_xy'),
      u_color:    _glULoc(gl, this.postProg,'u_color'),
      u_depth:    _glULoc(gl, this.postProg,'u_depth'),
      u_invRes:   _glULoc(gl, this.postProg,'u_invRes'),
      u_strength: _glULoc(gl, this.postProg,'u_strength'),
      u_radius:   _glULoc(gl, this.postProg,'u_radius'),
      u_bias:     _glULoc(gl, this.postProg,'u_bias'),
      u_enabled:  _glULoc(gl, this.postProg,'u_enabled'),
      u_seam:     _glULoc(gl, this.postProg,'u_seam'),
    };
    // 全画面 quad
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
    // ダミーテクスチャ
    this.imgTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.imgTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([180,180,180,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.startTime = performance.now();
    this.initialized = true;
    return true;
  },

  _dz(v){ return (typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v; },

  _compileShader(type, src){
    const gl = this.gl;
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if(!__glReady(gl, s, false)){
      console.error('Slicer shader error:', gl.getShaderInfoLog(s), src);
      return null;
    }
    return s;
  },
  _compileProg(vs, fs){
    const gl = this.gl;
    const v = this._compileShader(gl.VERTEX_SHADER, vs);
    const f = this._compileShader(gl.FRAGMENT_SHADER, fs);
    if(!v || !f) return null;
    const p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if(!__glReady(gl, p, true)){
      console.error('Slicer link error:', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  },

  _ensureSceneTargets(w, h){
    const gl = this.gl;
    if(this.sceneFbo && this.fboW===w && this.fboH===h) return;
    if(this.sceneColorTex) gl.deleteTexture(this.sceneColorTex);
    if(this.sceneDepthTex) gl.deleteTexture(this.sceneDepthTex);
    if(this.sceneFbo) gl.deleteFramebuffer(this.sceneFbo);
    if(this.postFbo) gl.deleteFramebuffer(this.postFbo);
    if(this.postColorTex) gl.deleteTexture(this.postColorTex);

    this.fboW = w; this.fboH = h;
    this.sceneFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);

    this.sceneColorTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneColorTex, 0);

    this.sceneDepthTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sceneDepthTex, 0);

    // ポスト出力用の小型 FBO (低解像度) — blit で目的 FBO へアップスケール
    this.postFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.postFbo);
    this.postColorTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.postColorTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.postColorTex, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },

  // ====== シーン生成 (元 slicer の buildScene を移植) ======
  buildScene(){
    const A = this.imgAsp;
    const N_FRAGS = this.P.pieces|0;
    const EXPLODE = this.P.explode;
    const BEND    = this.P.bend;
    const CURL    = this.P.curl;
    const CAM_Z   = this.P.dist;
    const dz = (v)=>this._dz(v);
    const SHARD   = dz(this.P.shardScale) / 100;
    const T_SMALL = dz(this.P.smallShare) / 100;
    const T_LARGE = Math.max(T_SMALL, (100 - dz(this.P.largeShare)) / 100);
    const SCAT_X  = dz(this.P.scatterX) / 100;
    const SCAT_Y  = dz(this.P.scatterY) / 100;
    const POLY    = dz(this.P.polyBoost) / 100;
    const SLIVER  = dz(this.P.sliverBoost) / 100;
    const ALIGN   = Math.min(1, dz(this.P.alignPull) / 100);
    const ALIGN_A = dz(this.P.alignAngle) * Math.PI / 180;
    const TILT    = dz(this.P.tiltAmt) / 100;
    const DEPTH   = dz(this.P.depthAmt) / 100;
    const CURLF   = dz(this.P.curlFreqAmt) / 100;
    const TEXZ    = Math.max(0.05, dz(this.P.texZoom) / 100);
    const TEXR    = dz(this.P.texRotate) * Math.PI / 180;
    const texFx   = (TEXZ !== 1 || TEXR !== 0);
    const tcs = Math.cos(TEXR), tsn = Math.sin(TEXR);
    const FLIPV = !!this.texFlipY;

    const posArr=[], uvArr=[], seedArr=[], idxArr=[], ctrArr=[], nrmArr=[], planeArr=[];
    const heightFX = !!this._fx;
    // 3D FX: 断片の裏面と側面 (Build の高さで表だけが法線方向へ出る = 高さの分の厚みの板)。高さが無いときは描かない (idxArr の後ろに置き、表だけの数を numIdxFront に)
    const thickIdx = [];
    let leafTris = [];
    let vi = 0;
    const SEED = (this.P.seed || 0) * 0.137;
    const rnd  = (s)=> Math.abs(Math.sin((s+SEED)*127.1+1.3)*43758.5453%1);
    const rnds = (s)=> rnd(s)*2-1;

    function wpos(fx, fy, p){
      let lx=fx-p.cx, ly=fy-p.cy;
      let lz=0;
      // ── bend: 曲げ軸に沿って円弧に巻く(弧長保存 → 伸びずに曲がる。x,y も曲げ、z は有界) ──
      const bax=Math.cos(p.bendAxis), bay=Math.sin(p.bendAxis);
      const bpx=-bay, bpy=bax;
      let u = lx*bax + ly*bay;              // 曲げ軸方向
      const wperp = lx*bpx + ly*bpy;        // 直交成分(保持)
      const kb = p.bendAmt*0.6;             // 曲率(大きいほどきつく巻く)
      if(Math.abs(kb) > 1e-4){
        lz += (1 - Math.cos(u*kb))/kb;
        u = Math.sin(u*kb)/kb;              // 巻き込みで軸方向が縮む(=伸びない)
      }
      lx = u*bax + wperp*bpx;
      ly = u*bay + wperp*bpy;
      // ── curl: 直交軸で細かくうねる(振幅は有界・curl大でうねりを細かく。面内も縮めて伸び抑制) ──
      const cax=Math.cos(p.curlAxis), cay=Math.sin(p.curlAxis);
      const v = lx*cax + ly*cay;
      if(Math.abs(p.curlAmt) > 1e-4){
        const amp = Math.min(Math.abs(p.curlAmt), 4.0)*0.28*Math.sign(p.curlAmt);
        const freq = p.curlFreq*(1 + Math.abs(p.curlAmt)*0.3);
        const ph = v*freq;
        lz += Math.sin(ph)*amp;
        const shr = (Math.cos(ph)-1)*Math.abs(amp)*0.5;   // うねる分 軸方向を縮める
        lx += shr*cax; ly += shr*cay;
      }
      // ── tilt(元と同様 z へシア) ──
      const cosY=Math.cos(p.tiltY),sinY=Math.sin(p.tiltY);
      const lz2=-lx*sinY+lz*cosY;
      const cosX=Math.cos(p.tiltX),sinX=Math.sin(p.tiltX);
      const lz3=ly*sinX+lz2*cosX;
      const wz=p.baseZ+lz3;
      const sc=Math.max(0.01,1-wz/CAM_Z);
      return [(p.cx+lx)*sc, (p.cy+ly)*sc, wz];
    }
    function uvOf(fx, fy){
      if(texFx){
        const rx = (fx*tcs - fy*tsn) / TEXZ, ry = (fx*tsn + fy*tcs) / TEXZ;
        return [rx/A*0.5+0.5, FLIPV ? ry*0.5+0.5 : 1-(ry*0.5+0.5)];
      }
      return [fx/A*0.5+0.5, FLIPV ? fy*0.5+0.5 : 1-(fy*0.5+0.5)];
    }
    // base = true: 法線 0 = Build の高さで動かない頂点 (厚みのある断片の裏面と側面の下端)
    function emit(fx, fy, fid, p, base){
      const w = wpos(fx, fy, p);
      posArr.push(w[0], w[1], w[2]);
      if(heightFX){
        planeArr.push(fx, fy, p.cx, p.cy);
        if(base) nrmArr.push(0, 0, 0);
        else {
          const E = 1e-3, a = wpos(fx + E, fy, p), b = wpos(fx, fy + E, p);
          const T = a.map((v, i)=>v - w[i]), B = b.map((v, i)=>v - w[i]);
          const n = [T[1]*B[2]-T[2]*B[1], T[2]*B[0]-T[0]*B[2], T[0]*B[1]-T[1]*B[0]];
          const len = Math.hypot(...n) || 1;
          nrmArr.push(n[0] / len, n[1] / len, n[2] / len);
        }
      }
      const uv = uvOf(fx, fy);
      uvArr.push(uv[0], uv[1]);
      seedArr.push(fid*7.3713);
      const c = p._ctr || (p._ctr = wpos(p.cx, p.cy, p));
      ctrArr.push(c[0], c[1], c[2]);
      return vi++;
    }
    // 3D FX の Needle: 断片の平らな座標を揺らした格子で区切り、四角形のまま / 三角形 2 枚に割った面ごとに、重心の真上を頂点とする角錐にする
    //   (GL.needleCellGLSL と同じ作り。隣の面と底の辺で接する)。断片の形 (上位の三角形) で切り抜くので、断片は隙間なく針の面で覆われる。
    //   頂点 = 底の位置 (世界)・法線・uv・(w = 頂点 1 → 底 0, 面の種, 格子 1 つぶんの世界の長さ, 断片番号)。高さは VS (fx3dNeedleH)
    const spk = this._fx ? [] : null;
    let fragTris = [];
    const NM = GL.needleMods(App.post);
    const SP = 2/14 * NM.thick;   // 重ねたときの紙と同じ間隔 (画面の高さを 14 分割) × Needle の太さ (次の組み直しで反映)
    const JW = 0.35 + 0.5 * Math.max(0, Math.min(1, App.deadParam(App.post && App.post.needleScatter != null ? +App.post.needleScatter : 0.6)));   // Scatter: 種の揺らし幅 (次の組み直しで反映)
    const nvSeed=(cx,cy)=>[(cx+0.5+(rnd(cx*1.37+cy*2.11+0.5)-0.5)*JW)*SP, (cy+0.5+(rnd(cx*1.37+cy*2.11+9.6)-0.5)*JW)*SP];
    const nvSplit=(cx,cy)=>{ const h=rnd(cx*2.71+cy*1.93+17.3); if(NM.sides<4) return h<0.5 ? 1 : 2; return h<0.5 ? 0 : (h<0.75 ? 1 : 2); };
    function clipTri(poly, t){   // 凸の三角形 t で多角形を切る (Sutherland–Hodgman)
      const o = (t[2]-t[0])*(t[5]-t[1])-(t[4]-t[0])*(t[3]-t[1]) >= 0 ? 1 : -1;
      for(let e=0;e<3 && poly.length;e++){
        const ax=t[e*2], ay=t[e*2+1], bx=t[((e+1)%3)*2], by=t[((e+1)%3)*2+1];
        const side=(p)=>o*((bx-ax)*(p[1]-ay)-(by-ay)*(p[0]-ax));
        const out=[];
        for(let i=0;i<poly.length;i++){
          const P=poly[i], Q=poly[(i+1)%poly.length], sp=side(P), sq=side(Q);
          if(sp>=0) out.push(P);
          if((sp>=0)!==(sq>=0)){ const k=sp/(sp-sq); out.push([P[0]+(Q[0]-P[0])*k, P[1]+(Q[1]-P[1])*k]); }
        }
        poly=out;
      }
      return poly;
    }
    function spikesFor(fid, p){
      if(!fragTris.length) return;
      let x0=Infinity, y0=Infinity, x1=-Infinity, y1=-Infinity;
      for(const t of fragTris) for(let i=0;i<3;i++){ x0=Math.min(x0,t[i*2]); x1=Math.max(x1,t[i*2]); y0=Math.min(y0,t[i*2+1]); y1=Math.max(y1,t[i*2+1]); }
      const E=1e-3;
      const vtx=(x,y,w,key)=>{
        const b=wpos(x,y,p), a=wpos(x+E,y,p), c=wpos(x,y+E,p);
        const T=[a[0]-b[0],a[1]-b[1],a[2]-b[2]], B=[c[0]-b[0],c[1]-b[1],c[2]-b[2]];
        let n=[T[1]*B[2]-T[2]*B[1], T[2]*B[0]-T[0]*B[2], T[0]*B[1]-T[1]*B[0]]; const nl=Math.hypot(n[0],n[1],n[2])||1e-12; n=[n[0]/nl,n[1]/nl,n[2]/nl];
        const cw=SP*0.5*(Math.hypot(T[0],T[1],T[2])+Math.hypot(B[0],B[1],B[2]))/E;
        const uv=uvOf(x,y);
        const pc = p._ctr || (p._ctr = wpos(p.cx, p.cy, p));
        spk.push(b[0],b[1],b[2], n[0],n[1],n[2], uv[0],uv[1], w,key,cw,fid, pc[0],pc[1],pc[2], x,y,p.cx,p.cy);
      };
      for(let cy=Math.floor(y0/SP)-1; cy<=Math.floor(y1/SP)+1; cy++) for(let cx=Math.floor(x0/SP)-1; cx<=Math.floor(x1/SP)+1; cx++){
        const LL=nvSeed(cx,cy), LR=nvSeed(cx+1,cy), UR=nvSeed(cx+1,cy+1), UL=nvSeed(cx,cy+1);
        const t=nvSplit(cx,cy);
        const faces = t===0 ? [[LL,LR,UR,UL]] : t===1 ? [[LL,LR,UR],[LL,UR,UL]] : [[LL,LR,UL],[LR,UR,UL]];
        faces.forEach((f, fi)=>{
          const A=[0,0]; for(const v of f){ A[0]+=v[0]/f.length; A[1]+=v[1]/f.length; }
          const key = cx*1.37 + cy*2.11 + fi*5.13 + 31.7;
          for(let e=0;e<f.length;e++){
            const B=f[e], C=f[(e+1)%f.length];
            const den=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);
            if(Math.abs(den)<1e-14) continue;
            const wOf=(q)=>1-(((q[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(q[1]-A[1]))+((B[0]-A[0])*(q[1]-A[1])-(q[0]-A[0])*(B[1]-A[1])))/den;
            for(const st of fragTris){
              const poly=clipTri([A,B,C], st);
              for(let i=1;i+1<poly.length;i++) for(const q of [poly[0],poly[i],poly[i+1]]) vtx(q[0],q[1],Math.max(0,Math.min(1,wOf(q))),key);
            }
          }
        });
      }
    }
    const SUBDIV = 2; // 3→2 (各三角形 64tri → 16tri)
    function subdivTri(ax,ay,bx,by,cx,cy,fid,p,d){
      if(spk && d===SUBDIV) fragTris.push([ax,ay,bx,by,cx,cy]);
      if(d<=0){
        idxArr.push(emit(ax,ay,fid,p), emit(bx,by,fid,p), emit(cx,cy,fid,p));
        if(heightFX) leafTris.push([ax,ay,bx,by,cx,cy]);
        return;
      }
      const mx=(ax+bx)/2,my=(ay+by)/2;
      const nx=(bx+cx)/2,ny=(by+cy)/2;
      const ox=(cx+ax)/2,oy=(cy+ay)/2;
      d--;
      subdivTri(ax,ay,mx,my,ox,oy,fid,p,d);
      subdivTri(mx,my,bx,by,nx,ny,fid,p,d);
      subdivTri(ox,oy,nx,ny,cx,cy,fid,p,d);
      subdivTri(mx,my,nx,ny,ox,oy,fid,p,d);
    }
    function subdivQuad(ax,ay,bx,by,cx,cy,dx,dy,fid,p,d){
      subdivTri(ax,ay,bx,by,dx,dy,fid,p,d);
      subdivTri(bx,by,cx,cy,dx,dy,fid,p,d);
    }
    // 断片の裏面 (表と逆の巻き順) と、輪郭の辺 (断片の三角形のうち 1 枚にしか属さない辺) から立てる側面
    function thickFor(fid, p){
      const key = (x, y)=>Math.round(x * 1e6) + ',' + Math.round(y * 1e6);
      const edges = new Map();
      for(const t of leafTris){
        thickIdx.push(emit(t[0],t[1],fid,p,true), emit(t[4],t[5],fid,p,true), emit(t[2],t[3],fid,p,true));
        for(let e=0;e<3;e++){
          const ax=t[e*2], ay=t[e*2+1], bx=t[(e+1)%3*2], by=t[(e+1)%3*2+1];
          const k1 = key(ax,ay), k2 = key(bx,by), k = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
          const g = edges.get(k);
          if(g) g.n++; else edges.set(k, { n:1, ax, ay, bx, by });
        }
      }
      for(const g of edges.values()){
        if(g.n !== 1) continue;
        const a = emit(g.ax,g.ay,fid,p), b = emit(g.bx,g.by,fid,p), a0 = emit(g.ax,g.ay,fid,p,true), b0 = emit(g.bx,g.by,fid,p,true);
        thickIdx.push(a, b, b0, a, b0, a0);
      }
    }
    function makeParams(fid, cx, cy){
      const s=fid*13.71+3.3;
      const dr=rnd(s+0.80);
      const dbi=dr<0.5?Math.pow(dr*2,1.8)*0.5:1-Math.pow((1-dr)*2,1.8)*0.5;
      const baseZ=(rnd(s+0.81)>0.5?1:-1)*dbi*EXPLODE*1.2*DEPTH;
      return {
        cx, cy, baseZ,
        bendAxis: rnd(s+0.20)*6.2832, bendAmt: rnds(s+0.21)*BEND,
        curlAxis: rnd(s+0.30)*6.2832, curlAmt: rnds(s+0.31)*CURL,
        curlFreq: (1.5+rnd(s+0.32)*6.0)*CURLF,
        tiltX: rnds(s+0.40)*0.5*EXPLODE*TILT,
        tiltY: rnds(s+0.41)*0.5*EXPLODE*TILT,
      };
    }

    for(let fid=0; fid<N_FRAGS; fid++){
      const s=fid*17.31+1.1;
      const cx=rnds(s+0.1)*A*SCAT_X;
      const cy=rnds(s+0.2)*SCAT_Y;
      const p=makeParams(fid, cx, cy);
      fragTris = [];
      leafTris = [];
      const sizeSeed = rnd(s+0.50);
      const sizeClass = rnd(s+0.51);
      let baseSize;
      if(sizeClass < T_SMALL){
        baseSize = Math.pow(sizeSeed, 2.0) * 0.08 * A + 0.005 * A;
      } else if(sizeClass < T_LARGE){
        baseSize = (0.05 + sizeSeed * 0.15) * A;
      } else {
        baseSize = (0.15 + sizeSeed * 0.35) * A;
      }
      baseSize *= SHARD;
      let rot = rnd(s+0.55)*Math.PI*2;
      if(ALIGN > 0) rot += (ALIGN_A - rot) * ALIGN;
      const cr=Math.cos(rot), sr=Math.sin(rot);
      const R=(lx,ly,c,ss)=>[lx*c-ly*ss+cx, lx*ss+ly*c+cy];
      let shapeType = Math.floor(rnd(s+0.60)*7);
      if(POLY > 0 && rnd(s+0.69) < POLY) shapeType = 0;
      else if(SLIVER > 0 && rnd(s+0.70) < SLIVER) shapeType = 2;

      if(shapeType===0){
        const minN = Math.max(3, this.P.sides|0);
        const maxN = (this.P.maxSides >= 3) ? Math.max(minN, this.P.maxSides|0) : minN;
        const N = Math.floor(rnd(s+0.67) * (maxN - minN + 1)) + minN;
        for(let k=0;k<N;k++){
          const a0=(k/N)*Math.PI*2+rot;
          const a1=((k+1)/N)*Math.PI*2+rot;
          const r0=baseSize*(0.6+rnd(s+0.61+k*0.07)*0.8);
          const r1=baseSize*(0.6+rnd(s+0.62+k*0.07)*0.8);
          subdivTri(cx, cy,
                    cx+Math.cos(a0)*r0, cy+Math.sin(a0)*r0,
                    cx+Math.cos(a1)*r1, cy+Math.sin(a1)*r1, fid,p,SUBDIV);
        }
      } else if(shapeType===1){
        const w=baseSize*(0.4+rnd(s+0.61)*0.8);
        const h=baseSize*(0.3+rnd(s+0.62)*0.7);
        const shear=(rnd(s+0.63)-0.5)*w*0.6;
        const [ax,ay]=R(-w,-h+shear,cr,sr);
        const [bx,by]=R( w,-h-shear,cr,sr);
        const [ccx,ccy]=R( w, h-shear,cr,sr);
        const [dx,dy]=R(-w, h+shear,cr,sr);
        subdivQuad(ax,ay,bx,by,ccx,ccy,dx,dy,fid,p,SUBDIV);
      } else if(shapeType===2){
        const len=baseSize*(2.0+rnd(s+0.61)*5.0);
        const wid=baseSize*(0.015+rnd(s+0.62)*0.06);
        const [ax,ay]=R(-len*0.5,-wid,cr,sr);
        const [bx,by]=R( len*0.5,-wid*(0.3+rnd(s+0.63)*0.5),cr,sr);
        const [ccx,ccy]=R( len*0.5, wid*(0.3+rnd(s+0.64)*0.5),cr,sr);
        const [dx,dy]=R(-len*0.5, wid,cr,sr);
        subdivQuad(ax,ay,bx,by,ccx,ccy,dx,dy,fid,p,SUBDIV);
      } else if(shapeType===3){
        const w=baseSize*(0.3+rnd(s+0.61)*0.7);
        const h=baseSize*(0.5+rnd(s+0.62)*1.0);
        const [ax,ay]=R(0,-h,cr,sr);
        const [bx,by]=R(w, 0,cr,sr);
        const [ccx,ccy]=R(0, h,cr,sr);
        const [dx,dy]=R(-w,0,cr,sr);
        subdivQuad(ax,ay,bx,by,ccx,ccy,dx,dy,fid,p,SUBDIV);
      } else if(shapeType===4){
        p.bendAmt = (rnd(s+0.67)*0.5+0.8) * BEND * (rnd(s+0.68)>0.5?1:-1);
        p.bendAxis = rot;
        const len=baseSize*(1.5+rnd(s+0.61)*3.0);
        const wid=baseSize*(0.08+rnd(s+0.62)*0.18);
        const [ax,ay]=R(-len*0.5,-wid,cr,sr);
        const [bx,by]=R( len*0.5,-wid,cr,sr);
        const [ccx,ccy]=R( len*0.5, wid,cr,sr);
        const [dx,dy]=R(-len*0.5, wid,cr,sr);
        subdivQuad(ax,ay,bx,by,ccx,ccy,dx,dy,fid,p,SUBDIV);
      } else if(shapeType===5){
        const rx=baseSize*(0.3+rnd(s+0.61)*0.7);
        const ry=baseSize*(0.3+rnd(s+0.62)*0.7);
        const [ax,ay]=R(0,  -ry, cr,sr);
        const [bx,by]=R(rx,   0, cr,sr);
        const [ccx,ccy]=R(0,  ry, cr,sr);
        const [dx,dy]=R(-rx,  0, cr,sr);
        subdivQuad(ax,ay,bx,by,ccx,ccy,dx,dy,fid,p,SUBDIV);
      } else {
        const len=baseSize*(3.0+rnd(s+0.61)*6.0);
        const wid=baseSize*0.008;
        const [ax,ay]=R(-len*0.5,-wid,cr,sr);
        const [bx,by]=R( len*0.5,-wid,cr,sr);
        const [ccx,ccy]=R( len*0.5, wid,cr,sr);
        const [dx,dy]=R(-len*0.5, wid,cr,sr);
        subdivQuad(ax,ay,bx,by,ccx,ccy,dx,dy,fid,p,SUBDIV);
      }
      if(spk) spikesFor(fid, p);
      if(heightFX) thickFor(fid, p);
    }

    const gl = this.gl;
    if(this.posBuf) gl.deleteBuffer(this.posBuf);
    if(this.uvBuf)  gl.deleteBuffer(this.uvBuf);
    if(this.seedBuf)gl.deleteBuffer(this.seedBuf);
    if(this.ctrBuf) gl.deleteBuffer(this.ctrBuf);
    if(this.nrmBuf) gl.deleteBuffer(this.nrmBuf);
    if(this.planeBuf) gl.deleteBuffer(this.planeBuf);
    if(this.idxBuf) gl.deleteBuffer(this.idxBuf);
    this.posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(posArr), gl.STATIC_DRAW);
    this.uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvArr), gl.STATIC_DRAW);
    this.seedBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.seedBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seedArr), gl.STATIC_DRAW);
    this.ctrBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ctrBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ctrArr), gl.STATIC_DRAW);
    this.nrmBuf = null;
    this.planeBuf = null;
    if(heightFX){
      this.planeBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.planeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(planeArr), gl.STATIC_DRAW);
      this.nrmBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.nrmBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(nrmArr), gl.STATIC_DRAW);
    }
    this.idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    // 頂点数が多いので UNSIGNED_INT 推奨 (WebGL2 ネイティブ対応)
    this.numIdxFront = idxArr.length;
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(thickIdx.length ? idxArr.concat(thickIdx) : idxArr), gl.STATIC_DRAW);
    this.numIdx = idxArr.length + thickIdx.length;
    if(spk){
      if(!this.spkBuf){
        this.spkBuf = gl.createBuffer();
        this.spkVAO = gl.createVertexArray();
        gl.bindVertexArray(this.spkVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.spkBuf);
        const st = 19 * 4, L = [[0,3,0],[1,3,3],[2,2,6],[3,4,8],[4,3,12],[5,4,15]];
        for(const [loc, n, off] of L){ gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, st, off * 4); }
        gl.bindVertexArray(null);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spkBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spk), gl.DYNAMIC_DRAW);
      this.spkN = spk.length / 19;
    }
    this._needsRebuild = false;
  },

  markDirty(){ this._needsRebuild = true; },

  // 画像ロード
  async loadFromUrl(url, restore = null){
    if(!url) return false;
    if(!restore) this._pendingImage = null;   // 手動の選択が先読み中のプリセットに優先する
    const req = this._imageRequest = (this._imageRequest || 0) + 1;
    const safe = /^(blob:|data:|https?:|file:)/i.test(url) ? url : url.split('/').map(encodeURIComponent).join('/');
    this._loads = (this._loads || 0) + 1;   // 読み込み中の数 (App.ensureLazyImages が既定の画像で割り込まないように)
    return new Promise((res0)=>{
      const res = (v)=>{ this._loads--; res0(v); };
      const img = new Image();
      if(/^https?:/i.test(safe)){ try{ img.crossOrigin = 'anonymous'; }catch(e){} }
      img.onload = ()=>{
        if(req !== this._imageRequest || (restore && this._pendingImage !== restore)){ res(false); return; }
        try{
          const gl = this.gl;
          this.imgW = img.width; this.imgH = img.height;
          this.imgAsp = this.imgW / this.imgH;
          // B Beat Shift may borrow A's source image; only delete textures owned by this instance.
          if(this.imgTex && this.imgTex !== this._bShiftSourceTex) gl.deleteTexture(this.imgTex);
          this.imgTex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, this.imgTex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          // 平均色を計算 → 補色 (色相180°回転) + 彩度/明度を持ち上げて「原色寄り」へ
          try{
            const cv = document.createElement('canvas');
            const S = 32;
            cv.width = S; cv.height = S;
            const ctx = cv.getContext('2d');
            ctx.drawImage(img, 0, 0, S, S);
            const d = ctx.getImageData(0,0,S,S).data;
            let r=0,g=0,b=0;
            for(let i=0;i<d.length;i+=4){ r+=d[i]; g+=d[i+1]; b+=d[i+2]; }
            const n = (d.length/4);
            const ar = r/n/255, ag = g/n/255, ab = b/n/255;
            // RGB → HSV
            const max = Math.max(ar, ag, ab), min = Math.min(ar, ag, ab);
            const v = max;
            const s = max === 0 ? 0 : (max - min) / max;
            let h = 0;
            if(max !== min){
              if(max === ar) h = ((ag - ab) / (max - min)) % 6;
              else if(max === ag) h = (ab - ar) / (max - min) + 2;
              else h = (ar - ag) / (max - min) + 4;
              h = (h * 60 + 360) % 360;
            }
            // グレースケール (= 彩度が低い) の場合は色付けせず、輝度の反転だけを bg にする
            if(s < 0.08){
              // 平均輝度の補色 (明暗反転)。あまり真っ黒/真っ白にならないよう中央寄せ
              const L = 0.299*ar + 0.587*ag + 0.114*ab;
              const inv = Math.max(0.1, Math.min(0.9, 1.0 - L));
              this.bgFromImage = [inv, inv, inv];
            } else {
              // 彩度ありの画像 → 補色 + 原色寄り (彩度/明度引き上げ)
              const h2 = (h + 180) % 360;
              const s2 = 0.95;
              const v2 = 0.85;
              const c = v2 * s2;
              const x = c * (1 - Math.abs(((h2 / 60) % 2) - 1));
              const m = v2 - c;
              let rr=0, gg=0, bb=0;
              if(h2 <  60){ rr=c; gg=x; bb=0; }
              else if(h2 < 120){ rr=x; gg=c; bb=0; }
              else if(h2 < 180){ rr=0; gg=c; bb=x; }
              else if(h2 < 240){ rr=0; gg=x; bb=c; }
              else if(h2 < 300){ rr=x; gg=0; bb=c; }
              else              { rr=c; gg=0; bb=x; }
              this.bgFromImage = [rr+m, gg+m, bb+m];
            }
          }catch(e){ this.bgFromImage = [0.5,0.5,0.5]; }
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          this.imageReady = true;
          // 画像名を記録し、その画像に保存済みのパラメータがあれば適用してから構築する
          this.curName = /^(blob:|data:)/i.test(url) ? null
            : decodeURIComponent(url.split('?')[0].split('#')[0].split('/').pop() || '') || null;
          if(restore || this._skipImgParams || !this.curName || !this._applyImgParams(this.curName)) this.noteAutoBase();
          this.markDirty();   // 使用中のスロットの次の update で一度だけ構築する
        }catch(e){ console.warn('Slicer texture:', e); }
        res(true);
      };
      img.onerror = ()=> res(false);
      img.src = safe;
    });
  },

  // ================= 画像ごとのパラメータ保存 =================
  _imgParamStoreKey: 'vj.slicer.imgParams',
  curName: null,
  _storedImgParams(){
    try{ return JSON.parse(localStorage.getItem(this._imgParamStoreKey) || '{}'); }
    catch(e){ return {}; }
  },
  saveImgParams(){
    if(!this.curName) return false;
    const all = this._storedImgParams();
    // 初期値と同じ値も含めて全キーを保存する (差分保存にしない。md 保存と同じ方針)
    const out = {};
    for(const k of SL_IMG_KEYS) out[k] = this.P[k];
    all[this.curName] = out;
    try{ localStorage.setItem(this._imgParamStoreKey, JSON.stringify(all)); }catch(e){ return false; }
    return true;
  },
  clearImgParams(){
    if(!this.curName) return;
    const all = this._storedImgParams();
    delete all[this.curName];
    try{ localStorage.setItem(this._imgParamStoreKey, JSON.stringify(all)); }catch(e){}
  },
  hasImgParams(name){
    return !!this._storedImgParams()[name || this.curName];
  },
  _applyImgParams(name){
    const saved = this._storedImgParams()[name];
    if(!saved) return false;
    const base = this.PDefaults || this.P;
    for(const k of SL_IMG_KEYS) this.P[k] = (saved[k] !== undefined) ? saved[k] : base[k];
    this.noteAutoBase();
    this._needsRebuild = true;
    return true;
  },
  // ライブラリからランダムに1枚選んで読み込む (画像ごとの保存パラメータもそのまま適用される)
  loadRandomImage(){
    const lib = this.library || [];
    if(!lib.length || this._imgLoading) return false;
    let pick = lib[Math.floor(Math.random()*lib.length)];
    if(lib.length > 1){                                   // 同じ絵の連続を避ける
      let guard = 0;
      while(pick && this.curName && pick.name === this.curName && guard++ < 8) pick = lib[Math.floor(Math.random()*lib.length)];
    }
    if(!pick) return false;
    this._imgLoading = true;
    this.loadFromUrl(pick.url).then(()=>{
      this._imgLoading = false;
      if(typeof UI !== 'undefined' && UI.refreshSlicer) UI.refreshSlicer();
    });
    return true;
  },
  // パラメータと保存対象の画像名はすぐ復元し、デコードとメッシュの用意は Slicer の描画に合わせる。
  restoreImage(name, params, defer = false){
    if(!name) return;
    if(params && typeof params === 'object') Object.assign(this.P, params);
    this.noteAutoBase();
    this.markDirty();
    if(!this._pendingImage || this._pendingImage.name !== name || (defer && this._pendingImage.started)){
      this._imageRequest = (this._imageRequest || 0) + 1;
      this._pendingImage = this.curName === name ? null : {name, started:false};
    }
    if(!defer) this.flushRestoredImage();
  },
  async flushRestoredImage(){
    const target = this._pendingImage;
    if(!target || target.started) return;
    target.started = true;
    try{
      const list = this.library && this.library.length ? this.library : await this.scanFolder('images/slicer');
      if(this._pendingImage !== target) return;
      const it = list.find(x=>x.name === target.name);
      if(it) await this.loadFromUrl(it.url, target);
    }finally{
      if(this._pendingImage === target){
        this._pendingImage = null;
        if(typeof UI !== 'undefined' && UI.refreshSlicer) UI.refreshSlicer();
      }
    }
  },
  // Auto モードのドリフト中心を現在値で更新 (画像ロード・スライダー操作・保存時に呼ぶ)
  noteAutoBase(){
    const P = this.P;
    this._autoBase = { explode: P.explode, bend: P.bend, curl: P.curl };
    this._autoEpoch = -1;   // 次フレームで中心を反映して組み直す
  },

  loadFile(file){
    if(!file) return;
    const url = URL.createObjectURL(file);
    this.loadFromUrl(url);
  },

  async scanFolder(dir='images/slicer'){
    const exts = '(?:png|jpe?g|webp|gif|bmp)';
    const list = [];
    try{
      const r = await fetch(dir+'/', {cache:'no-cache'});
      if(r.ok){
        const text = await r.text();
        const ct = r.headers.get('Content-Type') || '';
        if(ct.includes('json') || text.trim().startsWith('[') || text.trim().startsWith('{')){
          try{
            const data = JSON.parse(text);
            const files = Array.isArray(data) ? data : (data.files || []);
            for(const f of files) list.push({url: dir+'/'+f, name: f});
          }catch(e){}
        } else {
          const re = new RegExp('href="([^"]+\\.'+exts+')"', 'gi');
          const set = new Set();
          let m;
          while((m = re.exec(text))){
            let h = m[1];
            if(h === '../' || h.startsWith('?') || h.startsWith('#')) continue;
            const fn = h.split('?')[0].split('#')[0].split('/').pop();
            if(fn) set.add(fn);
          }
          for(const fn of [...set].sort()) list.push({url: dir+'/'+fn, name: fn});
        }
      }
    }catch(e){}
    if(list.length === 0){
      try{
        const r = await fetch(dir+'/manifest.json', {cache:'no-cache'});
        if(r.ok){
          const data = await r.json();
          const files = Array.isArray(data) ? data : (data.files || []);
          for(const f of files) list.push({url: dir+'/'+f, name: f});
        }
      }catch(e){}
    }
    this.library = list;
    return list;
  },

  // 毎フレーム呼ぶ
  update(beatCount, dt, clock){
    if(!this.initialized) return;
    // 全体 speed 反映済みクロック (GL.clock) を使用。利用不可なら従来の実時刻。
    this._t = (typeof clock === 'number') ? clock : ((typeof GL !== 'undefined' && typeof GL.clock === 'number') ? GL.clock : (performance.now() - this.startTime) / 1000);
    // ズームアウト(<1)はカメラに適用せず base 描画 → 合成段で画面全体をミラータイル化する
    const _uz = (!this._meta3d && typeof App !== 'undefined' && App.userZoom != null) ? App.userZoom : 1;
    const _zoomedOut = _uz < 1.0;
    const userPanX  = (!this._meta3d && typeof App !== 'undefined' && !_zoomedOut) ? App.userPan.x : 0;
    const userPanY  = (!this._meta3d && typeof App !== 'undefined' && !_zoomedOut) ? App.userPan.y : 0;
    const userZoom  = Math.max(1.0, _uz);
    const beatMode  = (typeof App !== 'undefined' ? App.beatMode : 'drone');

    // ── 画像 Random: imgBeats 拍ごとに次の画像へ ──
    if(this.P.imgMode === 'random' && this.P.imgBeats > 0){
      const bAll = (typeof beatCount === 'number') ? beatCount : (typeof BPM !== 'undefined' ? BPM.beatCount() : 0);
      const iEpoch = Math.floor(bAll / this.P.imgBeats);
      if(this._imgEpoch == null) this._imgEpoch = iEpoch;
      else if(this._imgEpoch !== iEpoch){ this._imgEpoch = iEpoch; this.loadRandomImage(); }
    }

    // ── Auto モード: パラメータ & カメラを連続変調 ──
    if(this.P.autoMode){
      const t = this._t;
      // 拍周期 (autoRebuildBeats 拍) ごとにパラメータをドリフト + 再構築
      const bAcc = (typeof beatCount === 'number') ? beatCount : (typeof BPM !== 'undefined' ? BPM.beatCount() : 0);
      const epoch = Math.floor(bAcc / Math.max(0.0625, this.P.autoRebuildBeats));
      if(this._autoEpoch !== epoch){
        this._autoEpoch = epoch;
        // 各パラメータを sin で位相違いにドリフト。
        // 中心は「画像ごとの保存値 / ユーザ設定値」(_autoBase)。無ければ初期値。
        // PDefaults 固定だと画像に保存した explode/bend/curl が Auto に即上書きされてしまう。
        // Pieces はユーザ設定値を保持 (rebuild 時にも変えない)。
        const D = this._autoBase || this.PDefaults;
        const seedT = epoch * 1.0;
        this.P.explode = D.explode * (0.6 + 0.4 * Math.sin(seedT * 0.71));
        this.P.bend    = D.bend    * (0.5 + 0.5 * Math.sin(seedT * 0.83 + 1.7));
        this.P.curl    = D.curl    * (0.5 + 0.5 * Math.sin(seedT * 0.97 + 3.1));
        // シードもエポックごとに更新 → 断片配置を変える (reshuffle < 100 なら、その割合の拍だけ)
        const rs = this._dz(this.P.reshuffle);
        const keep = rs < 100 && (Math.abs(Math.sin(epoch * 12.9898) * 43758.5453) % 1) >= rs / 100;
        if(!keep) this.P.seed = Math.floor(Math.abs(Math.sin(seedT * 1.31 + 4.7)) * 9999);
        this._needsRebuild = true;
      }
      // カメラ自動: ダイナミック回転 + 仰角ドリフト + ズーム呼吸 (複合周期)
      const rotT = (beatMode === 'beat') ? bAcc * 0.35 : t * 0.40;
      this.cam.az = userPanX * Math.PI + rotT * (this.P.autorot > 0.01 ? this.P.autorot : 1.0);
      // 仰角は 2 周期合成 (大きな揺らぎ + 速い揺らぎ)
      const elDrift = (Math.sin(t * 0.17) * 0.7 + Math.sin(t * 0.41 + 1.3) * 0.3) * this.P.autoElAmp;
      this.cam.el = this.P.camEl - userPanY * 0.5 + elDrift;
      // ズーム呼吸も複合周期 (大きく+速く)
      const zoomBreathe = 1.0 + this.P.autoZoomAmp * (Math.sin(t * 0.13) * 0.7 + Math.sin(t * 0.29 + 2.1) * 0.3);
      this.cam.dist = this.P.dist / Math.max(0.1, userZoom) * Math.max(0.15, zoomBreathe);
    } else {
      // 手動モード
      this.cam.az  = userPanX * Math.PI;
      this.cam.el  = this.P.camEl - userPanY * 0.5;
      this.cam.dist = this.P.dist / Math.max(0.1, userZoom);
      if(this.P.autorot > 0.001){
        const rotT = (beatMode === 'beat') ? beatCount * 0.25 : this._t * 0.15;
        this.cam.az += rotT * this.P.autorot;
      }
    }

    if(this._needsRebuild && this.imageReady) this.buildScene();
  },

  spikeProgram(gl){ return Fx3d.prog(gl, 'slicerSpike', this.SPK_VS, this.SPK_FS); },
  render({fbo, w, h, slot, opaque}){
    if(!this.initialized) return;
    const gl = this.gl;
    const nvOn = this._fx && this.spkN > 0 && typeof Fx3d !== 'undefined' && !!Fx3d.spikeFrame;   // Needle: 断片の代わりに針の面を描く
    const sp = nvOn ? this.spikeProgram(gl) : null;
    if(nvOn && sp === Fx3d.PENDING) return Fx3d.PENDING;
    const transparentBg = (slot === 'B') || opaque === false;   // Slot B / 3D FX の紙抜きは背景色を塗らず最初から透過で描画
    // postScale 適用: シーン/ポストは低解像度で計算 → blit で目的 FBO へアップスケール
    const ps = Math.max(0.25, Math.min(1.0, this.P.postScale || 1.0));
    const sw = Math.max(2, Math.round(w * ps));
    const sh = Math.max(2, Math.round(h * ps));
    this._ensureSceneTargets(sw, sh);

    // ── pass1: シーンを sceneFbo に描画 (color + depth) ──
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.viewport(0, 0, sw, sh);
    let bg;
    if(this.P.bgMode === 'white') bg = [1,1,1];
    else if(this.P.bgMode === 'color') bg = App.bgOf(this.P.bgColor) || [0,0,0];
    else if(this.P.bgMode === 'image') bg = this.bgFromImage || [0.5,0.5,0.5];
    else bg = [0,0,0];
    // Slot B: 背景色を塗らず透明(0,0,0,0)でクリア → 断片の縁に背景色が滲まず真に透過。
    if(transparentBg) gl.clearColor(0, 0, 0, 0);
    else gl.clearColor(bg[0], bg[1], bg[2], 1);
    gl.clearDepth(1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    if(this.imageReady && this.numIdx > 0){
      gl.useProgram(this.prog);
      const asp = sw / Math.max(1, sh);
      const fovRad = (this.P.fov * Math.PI / 180);
      const proj = this.m4.perspective(fovRad, asp, 0.01, 100);
      const dz = (v)=>this._dz(v);
      const roll = dz(this.P.camRoll) * Math.PI / 180;
      if(roll !== 0){
        // 画面の回転 (縦横比を保ったまま)
        const cs = Math.cos(roll), sn = Math.sin(roll);
        const m00 = proj[0], m11 = proj[5];
        proj[0] = cs * m00; proj[1] = sn * asp * m00;
        proj[4] = -sn / asp * m11; proj[5] = cs * m11;
      }
      const az = this.cam.az + dz(this.P.camAz) * Math.PI / 180, el = this.cam.el, d = this.cam.dist;
      this.depthInfo = { near:0.01, far:100, cam:d*0.875, R:d*0.725, tex:this.sceneDepthTex };   // Code の 3D 深度: シーンの深度テクスチャをそのまま読む
      let ex = Math.cos(el) * Math.sin(az) * d;
      let ey = Math.sin(el) * d;
      let ez = Math.cos(el) * Math.cos(az) * d;
      if(this._fx){   // w=0 は z=0 平面 (高さ 2) が画面にぴったり収まる真正面 (位置は有界なので補間しても時刻で跳ねない)
        const w0 = this._fx.w, d0 = 1 / Math.tan(fovRad * 0.5);
        ex *= w0; ey *= w0; ez = d0 + (ez - d0) * w0;
      }
      let view = this.m4.lookAt([ex, ey, ez], [dz(this.P.lookX) * 0.01 * this.imgAsp, dz(this.P.lookY) * 0.01, 0], [0,1,0]);
      if(this._fx && typeof GL !== 'undefined' && GL._stretchView) view = GL._stretchView(view);   // 3D FX のときだけ 3D Stretch X / Y / Z
      if(typeof GL !== 'undefined' && GL.osProj && GL._osCur){ const o = GL.osProj(proj); for(let i = 0; i < 16; i++) proj[i] = o[i]; }   // 3D Overscan: スロットに余白があれば画角を広げる (針・折りのフックも同じ投影)
      gl.uniformMatrix4fv(this.locs.u_proj, false, proj);
      gl.uniformMatrix4fv(this.locs.u_view, false, view);
      // 3D FX の最後の段のときだけ Fx3d.foldFrame が立つ (紙の距離 = w=0 の正面距離)。Code の Slicer は常に OFF
      if(this._fx && typeof Fx3d !== 'undefined'){ Fx3d.fold(gl, this.prog, proj, 1 / Math.tan(fovRad * 0.5), view, 1); Fx3d.noteProj(proj, 1 / Math.tan(fovRad * 0.5)); }
      else { GL.fx3dShapeUniforms(this.prog, null, 0, null); GL.fx3dUniforms(this.prog, proj, 0, null); }
      gl.uniform1f(this.locs.u_time, this._t);
      gl.uniform1f(this.locs.u_warpAmp,  this.P.warpAmp || 0);
      gl.uniform1f(this.locs.u_warpFreq, this.P.warpFreq || 2.0);
      gl.uniform1f(this.locs.u_drift, dz(this.P.drift) / 100);
      gl.uniform3fv(this.locs.u_tint, this.P.pieceTint);
      gl.uniform1f(this.locs.u_sat, dz(this.P.pieceSat) / 100);
      gl.uniform1f(this.locs.u_shade, Math.max(0, Math.min(1, dz(this.P.depthShade) / 100)));
      gl.uniform1f(this.locs.u_camDist, d);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.imgTex);
      gl.uniform1i(this.locs.u_map, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
      gl.enableVertexAttribArray(this.locs.a_pos);
      gl.vertexAttribPointer(this.locs.a_pos, 3, gl.FLOAT, false, 0, 0);
      if(this.locs.a_plane >= 0){
        if(this._fx && this.planeBuf){
          gl.bindBuffer(gl.ARRAY_BUFFER, this.planeBuf);
          gl.enableVertexAttribArray(this.locs.a_plane);
          gl.vertexAttribPointer(this.locs.a_plane, 4, gl.FLOAT, false, 0, 0);
        } else {
          gl.disableVertexAttribArray(this.locs.a_plane);
          gl.vertexAttrib4f(this.locs.a_plane, 0, 0, 0, 0);
        }
      }
      if(this.locs.a_nrm >= 0){
        if(this._fx && this.nrmBuf){
          gl.bindBuffer(gl.ARRAY_BUFFER, this.nrmBuf);
          gl.enableVertexAttribArray(this.locs.a_nrm);
          gl.vertexAttribPointer(this.locs.a_nrm, 3, gl.FLOAT, false, 0, 0);
        } else {
          gl.disableVertexAttribArray(this.locs.a_nrm);
          gl.vertexAttrib3f(this.locs.a_nrm, 0, 0, 1);
        }
      }
      const thick = GL._fx3dHeightBind(this.prog, null, !!this._fx) && !(typeof Fx3d !== 'undefined' && Fx3d.shapeFrame);   // Code との共有プログラムは毎回明示的に OFF。厚みは Globe / Tunnel の形と一緒のときは付けない (高さを後で全頂点に足すので裏面も持ち上がる)
      gl.uniform1f(_glULoc(gl, this.prog, 'u_thick'), thick ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
      gl.enableVertexAttribArray(this.locs.a_uv);
      gl.vertexAttribPointer(this.locs.a_uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.seedBuf);
      gl.enableVertexAttribArray(this.locs.a_seed);
      gl.vertexAttribPointer(this.locs.a_seed, 1, gl.FLOAT, false, 0, 0);
      if(this.locs.a_ctr >= 0){
        gl.bindBuffer(gl.ARRAY_BUFFER, this.ctrBuf);
        gl.enableVertexAttribArray(this.locs.a_ctr);
        gl.vertexAttribPointer(this.locs.a_ctr, 3, gl.FLOAT, false, 0, 0);
      }
      // ポップ (3D FX のときだけ。Code の Slicer はプログラムを共有するので明示的に切る)
      if(this._fx && typeof Fx3d !== 'undefined') Fx3d.popUniforms(gl, this.prog, 'slicer'); else gl.uniform1f(this.locs.u_popM, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
      if(!nvOn) gl.drawElements(gl.TRIANGLES, thick ? this.numIdx : this.numIdxFront, gl.UNSIGNED_INT, 0);   // 裏面と側面は Build の高さがあるときだけ
      if(nvOn){
        if(sp){
          const U = (n)=>_glULoc(gl, sp, n);
          gl.useProgram(sp);
          gl.uniformMatrix4fv(U('u_proj'), false, proj);
          gl.uniformMatrix4fv(U('u_view'), false, view);
          gl.uniform1f(U('u_time'), this._t);
          gl.uniform1f(U('u_warpAmp'), this.P.warpAmp || 0);
          gl.uniform1f(U('u_warpFreq'), this.P.warpFreq || 2.0);
          gl.uniform1f(U('u_drift'), dz(this.P.drift) / 100);
          gl.uniform3fv(U('u_tint'), this.P.pieceTint);
          gl.uniform1f(U('u_sat'), dz(this.P.pieceSat) / 100);
          gl.uniform3f(U('u_eye'), ex, ey, ez);
          gl.uniform1i(U('u_map'), 0);
          Fx3d.fold(gl, sp, proj, 1 / Math.tan(fovRad * 0.5), view, 1);
          Fx3d.spikeUniforms(gl, sp);
          Fx3d.popUniforms(gl, sp, 'slicer');
          GL._fx3dHeightBind(sp);
          gl.bindVertexArray(this.spkVAO);
          gl.drawArrays(gl.TRIANGLES, 0, this.spkN);
          gl.bindVertexArray(null);
        }
      }
    }

    // ── pass2: ポストエフェクト (低解像度 postFbo へ書き込み) ──
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.postFbo);
    gl.viewport(0, 0, sw, sh);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.postProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTex);
    gl.uniform1i(this.pLocs.u_color, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthTex);
    gl.uniform1i(this.pLocs.u_depth, 1);
    gl.uniform2f(this.pLocs.u_invRes, 1/sw, 1/sh);
    gl.uniform1f(this.pLocs.u_strength, this.P.shadowStr);
    gl.uniform1f(this.pLocs.u_radius,   this.P.shadowRadius);
    gl.uniform1f(this.pLocs.u_bias,     this.P.shadowBias);
    gl.uniform1f(this.pLocs.u_enabled,  this.P.overlapShadow ? 1 : 0);
    gl.uniform1f(this.pLocs.u_seam,     this._fx ? this._fx.w : 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(this.pLocs.a_xy);
    gl.vertexAttribPointer(this.pLocs.a_xy, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    // 有効にした頂点属性は描き終えたら切る (既定の頂点配列に残すと、組み直しでバッファを消したあと
    //   ほかの描画 (Movie など) が「no buffer is bound to enabled attribute」で失敗して映らなくなる)
    for(const L of [this.locs, this.pLocs]) for(const k in L) if(k.startsWith('a_') && L[k] >= 0) gl.disableVertexAttribArray(L[k]);

    // ── pass3: postFbo を blit で目的 FBO へアップスケール (バイリニア) ──
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.postFbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
    gl.blitFramebuffer(0, 0, sw, sh, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    if(this._fx && typeof Fx3d !== 'undefined' && Fx3d.finishDepth){   // 3D 仕上げ段: シーンの深度を目的 FBO (T の深度テクスチャ) へ
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.sceneFbo);
      gl.blitFramebuffer(0, 0, sw, sh, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
  },
};

// パネルのホバー説明とグレー表示 (UI.bindEngineHints)
Slicer.PARAM_HELP = {
  imgBeats:'Random 時に画像を切り替える拍数 (0 でなし)',
  pieces:'断片の数 (多いほど重い)',
  sides:'断片の頂点数の下限',
  maxSides:'断片の頂点数の上限 (0 で Points 固定)',
  seed:'断片配置の乱数シード',
  explode:'断片が散らばる距離',
  bend:'断片の反りの強さ',
  curl:'断片のうねり (カール) の強さ',
  warpAmp:'空間全体を波打たせる振れ幅 (アニメ)',
  warpFreq:'空間の波打ちの細かさ',
  shardScale:'断片の大きさ (%)',
  smallShare:'小さい断片の割合',
  largeShare:'大きい断片の割合',
  scatterX:'断片を撒く幅 (画像幅比)',
  scatterY:'断片を撒く高さ',
  polyBoost:'多角形の断片へ置き換える割合',
  sliverBoost:'細い針の断片へ置き換える割合',
  alignPull:'断片の向きを揃える量',
  alignAngle:'揃える向き (度)',
  tiltAmt:'断片の傾き',
  depthAmt:'断片の奥行きの散らばり',
  curlFreqAmt:'Curl のうねりの細かさ',
  texZoom:'断片に写る画像の拡大',
  texRotate:'断片に写る画像の回転 (度)',
  drift:'断片の浮遊の振れ幅',
  autoMode:'パラメータとカメラを自動で変調',
  autoRebuildBeats:'Auto 時にシーンを組み直す周期',
  autoZoomAmp:'Auto のズームの呼吸の振れ幅',
  autoElAmp:'Auto の仰角のドリフトの振れ幅',
  autorot:'カメラの自動回転の速さ',
  reshuffle:'Auto: 組み直しで配置を変える割合',
  camEl:'カメラの仰角',
  fov:'カメラの画角 (度)',
  camRoll:'カメラの回転 (度)',
  camAz:'カメラの方位のずれ (度)',
  lookX:'注視点の横ずれ',
  lookY:'注視点の縦ずれ',
  overlapShadow:'断片の重なりに落ちる影を出す',
  shadowStr:'重なりの影の濃さ',
  shadowRadius:'重なりの影の長さ',
  shadowBias:'影の奥行きのバイアス (浮きを抑える)',
  pieceTint:'断片に掛ける色',
  pieceSat:'断片の彩度 (背景には掛けない)',
  depthShade:'奥の断片を暗くする',
  bgMode:'背景: 黒 / 白 / 画像の平均色 / 指定色',
  postScale:'描画解像度の比。低いほど軽い',
};
Slicer.PARAM_NEEDS = {alignAngle:'alignPull'};
Slicer.paramOn = function(key){
  const P = this.P;
  if(key === 'imgBeats' && P.imgMode !== 'random') return false;
  if(key === 'warpFreq' && !((P.warpAmp || 0) > 0.0001)) return false;   // warpAmp はデッドゾーンを通さない (シェーダは u_warpAmp > 0.0001 で効く)
  if((key === 'autoRebuildBeats' || key === 'autoZoomAmp' || key === 'autoElAmp' || key === 'reshuffle') && !P.autoMode) return false;
  if((key === 'shadowStr' || key === 'shadowRadius' || key === 'shadowBias') && !P.overlapShadow) return false;
  return true;
};
