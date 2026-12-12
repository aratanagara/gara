'use strict';
/* PhotoPlane engine — vj/ の追加レンダリングモード (kind:'photoplane')。
   images/photo/ の写真をランダムな長方形にトリミングして 3D 空間のプレーンにし、
   回転 / 曲げ(bend) / ワープ(warp) で動かす。layer.js を下敷きにした叩き台。
   - 既存の vj WebGL2 コンテキストを共有 / 指定 FBO に描画 → 通常の合成・Post FX に合流
   - Drone/Beat モード対応 (拍で回転・ワープをパルス)
   IF: init(gl) / update() / render({fbo,w,h,slot,beat,clock}) / P(params)
*/

/* Object.create(PhotoPlane) で派生インスタンス (3D FX 等) を作るとき、own プロパティにしなければならないもの:
     P, cam             (P は deep copy。cam は render が in-place 更新する)
     textures, texAspects   (FX 側は textures=[srcTex]; texAspects=[w/h])
     planes             (generateLayout が代入)
     depthRBO, depthW, depthH   (_ensureDepth が作り直す。opts.keepDepth を渡せば不要)
     _lastT, _lastCamT, _lastBeatC, _lastBeatInt, _retargetT, _layoutSalt   (render が代入するので自然に own。初期値は未定義のまま)
     texFlipY           (true にすると generateLayout の crop の v を反転。FBO テクスチャ用。既定 undefined)
   プロトタイプ共有でよいもの: gl, prog, vao, vbo, ibo, idxCount, loc, defaultTex, ok, initialized, m4, startTime。
   _fx                (own プロパティ {w:0..1}。3D FX が設定すると「画面空間の配置 (w=0: 各プレーンが crop の元の位置・大きさで平ら・真正面カメラ) → 通常の 3D 配置 (w=1)」へ
                       render 内で補間する。未設定なら従来どおり。w=0 では環境光 1 / 拍パルス 0)
                       curl / curlAxis / flutter / corner は FX 側で正規化した紙の調整値。spinT / spinClock は自転の積算時計
   FX 用: render(opts) に clock (数値) / keepDepth:true (呼び出し側 FBO の深度を使い、RBO の付け外しをしない)。
          P.softFocus は 0 にする (texture(uTex,uv,bias) はミップ前提。FBO テクスチャはミップ無し)。 */
const PhotoPlane = {
  overscan: true,   // 3D Overscan に対応 (描画の投影を GL.osProj に通す)
  gl:null, initialized:false,
  prog:null, vao:null, vbo:null, ibo:null, idxCount:0, idxCountFront:0, vertexCountFront:0,
  depthRBO:null, depthW:0, depthH:0,
  defaultTex:null,
  textures:[], texAspects:[],
  planes:[],
  startTime:0,
  cam:{az:0, el:0.28, dist:14},

  // ── パラメータ (UI から操作) ──
  P:{
    count:24,          // プレーン枚数
    size:1.3, sizeVar:0.7,   // 大きさ / ばらつき
    spread:9.0,        // 空間の広がり
    cropMin:0.25, cropMax:0.7,  // トリミング矩形の長辺の最小/最大 (元画像比)
    stretch:0.4,       // 長細さ (0=正方形寄り / 1=極端に長細い矩形が増える)
    spin:0.25,         // 各プレーンの自転速度
    autorot:0.35,      // カメラ自動公転
    bend:0.6,          // 曲げ強度
    warpAmp:0.18, warpFreq:6.0,  // ワープ 振幅 / 周波数
    fov:70, dist:14.0, camEl:0.28,
    ambient:0.82,      // 環境光 (0=陰影強 / 1=写真そのまま・フラット)
    beatPulse:0.35,    // 拍での回転/ワープの弱いキック
    seed:7,
    bg:[0.05,0.05,0.06],
    // ── 第 2 弾 (既定値 = 従来の見た目) ──
    cornerRound:0, frameW:0, aspectSq:100, twist:0, fold:0, cropZoom:100,
    clX:100, clY:100, clZ:100, hollow:0, lookY:0, camRoll:0, roamEl:100, roamDist:100,
    spinVar:0, axisLock:0, swirl:0, floatAmp:0, warpYRatio:80,
    lightAz:0, lightEl:0, spec:0, specShine:32, rim:0, fog:0, fogStart:8,
    hueVar:0, brightVar:0, softFocus:0, fringe:0, mosaic:0, edgeFade:0,
    tint:[1,1,1], frameColor:[1,1,1], rimColor:[1,1,1],
  },
  // 第 2 弾 param の UI 定義 [label,key,min,max,step,fmt,relayout]。refreshPhotoParams が既存行の後ろに並べる
  SPECS:[
    ['Corner Round','cornerRound',0,100,0.01,v=>ParamValues.pct(v),false],
    ['Frame Width','frameW',0,60,0.01,v=>ParamValues.pct(v),false],
    ['Aspect Squash','aspectSq',0,200,0.01,v=>ParamValues.pct(v),false],
    ['Twist','twist',-60,60,0.01,v=>ParamValues.deg(v),false],
    ['Fold','fold',-0.8,0.8,0.05,v=>v.toFixed(2),false],
    ['Crop Zoom','cropZoom',60,300,0.01,v=>ParamValues.pct(v),false],
    ['Cluster X','clX',30,150,0.01,v=>ParamValues.pct(v),false],
    ['Cluster Y','clY',30,150,0.01,v=>ParamValues.pct(v),false],
    ['Cluster Z','clZ',30,150,0.01,v=>ParamValues.pct(v),false],
    ['Hollow','hollow',0,100,0.01,v=>ParamValues.pct(v),false],
    ['Look Height','lookY',-5,5,0.01,v=>v.toFixed(2),false],
    ['Cam Roll','camRoll',-90,90,0.01,v=>ParamValues.deg(v),false],
    ['Roam Elev Range','roamEl',50,200,0.01,v=>ParamValues.pct(v),false],
    ['Roam Dist Range','roamDist',0,200,0.01,v=>ParamValues.pct(v),false],
    ['Spin Var','spinVar',0,200,0.01,v=>ParamValues.pct(v),false],
    ['Axis Lock','axisLock',0,100,0.01,v=>ParamValues.pct(v),false],
    ['Swirl','swirl',-1,1,0.05,v=>v.toFixed(2),false],
    ['Float','floatAmp',0,1.2,0.1,v=>v.toFixed(2),false],
    ['Warp Y Ratio','warpYRatio',20,300,0.01,v=>ParamValues.pct(v),false],
    ['Light Azimuth','lightAz',-180,180,0.01,v=>ParamValues.deg(v),false],
    ['Light Elev','lightEl',-60,60,0.01,v=>ParamValues.deg(v),false],
    ['Specular','spec',0,100,0.01,v=>ParamValues.pct(v),false],
    ['Spec Shine','specShine',2,128,2,v=>v.toFixed(0),false],
    ['Rim','rim',0,100,0.01,v=>ParamValues.pct(v),false],
    ['Fog','fog',0,100,0.01,v=>ParamValues.pct(v),false],
    ['Fog Start','fogStart',0,30,0.5,v=>v.toFixed(2),false],
    ['Hue Var','hueVar',0,180,0.01,v=>ParamValues.deg(v),false],
    ['Bright Var','brightVar',0,100,0.01,v=>ParamValues.pct(v),false],
    ['Soft Focus','softFocus',0,6,0.1,v=>v.toFixed(2),false],
    ['Fringe','fringe',0,100,0.01,v=>ParamValues.pct(v),false],
    ['Mosaic','mosaic',0,30,0.01,v=>ParamValues.pct(v),false],
    ['Edge Fade','edgeFade',0,100,0.01,v=>ParamValues.pct(v),false],
  ],
  // 色 param の UI 定義 [label,key]
  COLORS:[['Tint','tint'],['Frame Color','frameColor'],['Rim Color','rimColor']],

  // ===== math =====
  m4:{
    id(){ return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); },
    mul(a,b){ const o=new Float32Array(16); for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;} return o; },
    persp(fov,asp,n,f){ const t=1/Math.tan(fov*0.5), nf=1/(n-f); return new Float32Array([t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0]); },
    lookAt(e,c,u){ const z=PhotoPlane._norm([e[0]-c[0],e[1]-c[1],e[2]-c[2]]); const x=PhotoPlane._norm(PhotoPlane._cross(u,z)); const y=PhotoPlane._cross(z,x);
      return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -PhotoPlane._dot(x,e),-PhotoPlane._dot(y,e),-PhotoPlane._dot(z,e),1]); },
    trans(x,y,z){ const m=PhotoPlane.m4.id(); m[12]=x;m[13]=y;m[14]=z; return m; },
    // 任意軸回転
    rotAxis(ax,ang){ const [x,y,z]=PhotoPlane._norm(ax); const c=Math.cos(ang),s=Math.sin(ang),t=1-c;
      return new Float32Array([ t*x*x+c, t*x*y+s*z, t*x*z-s*y, 0,  t*x*y-s*z, t*y*y+c, t*y*z+s*x, 0,  t*x*z+s*y, t*y*z-s*x, t*z*z+c, 0,  0,0,0,1 ]); },
  },
  _cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; },
  _dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; },
  _norm(a){ const l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l,a[1]/l,a[2]/l]; },
  _rng(seed){ let s=seed>>>0||1; return ()=>{ s^=s<<13; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296; }; },
  // カメラ: ランダムな新ターゲット位置を選ぶ (snap=即移動)
  _newCamTarget(snap){
    const el0 = (this.P.camEl==null?0.28:this.P.camEl);
    const dz=(v)=>(typeof App!=='undefined' && App.deadParam) ? App.deadParam(v) : v;
    const rEl = this.P.roamEl==null ? 1 : dz(this.P.roamEl)/100, rDist = this.P.roamDist==null ? 1 : dz(this.P.roamDist)/100;
    this.cam.tAz = Math.random()*Math.PI*2;
    this.cam.tEl = Math.max(-1.2, Math.min(1.3, el0 + (Math.random()-0.5)*1.5*rEl));
    let dm = 0.72 + Math.random()*0.55;
    if(rDist !== 1) dm = 1 + (dm-1)*rDist;
    this.cam.tDist = this.P.dist * dm;
    if(snap){ this.cam.az=this.cam.tAz; this.cam.el=this.cam.tEl; this.cam.dist=this.cam.tDist; }
  },
  _angLerp(a,b,k){ let d=b-a; while(d>Math.PI)d-=Math.PI*2; while(d<-Math.PI)d+=Math.PI*2; return a+d*k; },

  // ===== init =====
  init(gl){
    if(this.initialized) return;
    this.gl = gl;
    const vs = `#version 300 es
precision highp float;
uniform float u_thick;
uniform int uFrontVerts;
in vec2 aPos;   // -0.5..0.5
in vec2 aUV;    // 0..1
uniform mat4 uMVP, uModel, uView;
uniform float uHeightScale;
uniform float uTime, uAspect, uScale, uSeed, uBendMul, uWarpAmp, uWarpFreq, uWarpYR, uFold, uTwist, uPaper;
uniform vec2 uBend;      // 端の反り x,y
uniform vec2 uPaperDir;  // FX の紙を曲げる方向 (板ごとに固定)
uniform vec3 uPaperCurve; // 本体の曲率 / 片端の曲率 / 片端の巻き始め
uniform vec4 uCrop;      // u0,v0,u1,v1
uniform float uNvOn, uNvSub;   // 3D FX の Needle: 板を GL.needleCellGLSL の針の面で覆う (aPos / aUV の代わりに gl_VertexID から作る)
uniform vec2 uNvGrid, uNvSalt;
uniform float uNvCell;          // 画面基準の針の間隔 (板の座標。小さな板でも針の大きさを揃える)
out vec2 vUv; out vec3 vN; out vec3 vWorld; out vec2 vL; out vec2 vQ; out vec3 v_vp;
// 弧長 s の円弧と接線 (x,z,cos,sin)。曲率 0 でも連続し、小角の桁落ちを避ける
vec4 paperArc(float s, float k){
  float a = s * k, c = cos(a), sn = sin(a);
  if(abs(a) < 0.01){
    float a2 = a * a;
    return vec4(s * (1.0 - a2 / 6.0), s * a * (0.5 - a2 / 24.0), c, sn);
  }
  return vec4(sn / k, (1.0 - c) / k, c, sn);
}
vec3 paperDisplace(vec2 q, out vec3 normal){
  vec2 p = q * vec2(uAspect, 1.0), d = uPaperDir;
  float u = dot(p, d), edge = uPaperCurve.z;
  vec4 arc = paperArc(min(u, edge), uPaperCurve.x);
  if(u > edge){
    // 同じ軸の円弧を接線でつなぐ。斜めの軸では片隅だけが巻かれ、面は伸縮しない
    vec4 tip = paperArc(u - edge, uPaperCurve.y);
    mat2 turn = mat2(arc.z, arc.w, -arc.w, arc.z);
    arc = vec4(arc.xy + turn * tip.xy, turn * tip.zw);
  }
  normal = vec3(-d * arc.w, arc.z);
  return vec3(p + d * (arc.x - u), arc.y);
}
vec3 displace(vec2 q){
  vec2 p = q; p.x *= uAspect;
  float z = 0.0;
  z += uBend.x*uBendMul * (p.x*p.x - 0.0833);
  z += uBend.y*uBendMul * (p.y*p.y - 0.0833);
  float f = uWarpFreq;
  z += uWarpAmp * sin(p.x*f + uTime*1.3 + uSeed) * cos(p.y*f*uWarpYR - uTime*0.9 + uSeed*1.7);
  if(uFold != 0.0) z += uFold*abs(p.x);
  if(uTwist != 0.0){ float th = uTwist*p.x, c = cos(th), s = sin(th); vec2 yz = vec2(p.y, z); p.y = yz.x*c - yz.y*s; z = yz.x*s + yz.y*c; }
  return vec3(p, z);
}
void main(){
  vec2 qp = aPos, uvp = aUV;
  float nw = 0.0; vec2 nkey = vec2(0.0);
  if(uNvOn > 0.5){ vec2 ab; fx3dNeedleVert(gl_VertexID, uNvGrid, uNvSub, uNvSalt, ab, nw, nkey); qp = ab - 0.5; uvp = vec2(ab.x, 1.0 - ab.y); }
  vec3 pc, n;
  if(uPaper > 0.5) pc = paperDisplace(qp, n);  // FX は円弧の接線から法線を求め、差分用の再計算を省く
  else {
    pc = displace(qp);
    float e = 0.02;
    n = normalize(cross(displace(qp+vec2(e,0.0))-pc, displace(qp+vec2(0.0,e))-pc));
  }
  if(uNvOn > 0.5) pc += n * (nw * fx3dNeedleH(nkey, uvp * vec2(uAspect, 1.0) * 3.2) * min(0.5 * (uAspect / uNvGrid.x + 1.0 / uNvGrid.y), uNvCell));
  vec2 sourceUv = mix(uCrop.xy, uCrop.zw, uvp);
  pc += n * (fx3dHeight(sourceUv) * uHeightScale / max(abs(uScale), 1e-5));
  vec4 wp = uModel * vec4(pc*uScale, 1.0);
  vWorld = wp.xyz;
  vN = mat3(uModel) * n;
  vUv = mix(uCrop.xy, uCrop.zw, uvp);
  vL = uvp; vQ = qp;
  gl_Position = fx3dApply(fx3dShape(uMVP * wp, sourceUv));
  v_vp = vec3(0.0);
  if(u_thick > 0.5){
    if(uFx3dOn > 0.5) v_vp = (uFx3dView * vec4(vFx3dP, 1.0)).xyz;
    else if(uFx3dShapeOn > 0.5) v_vp = (uFx3dShapeView * vec4(vFx3dShapeP, 1.0)).xyz;
    else v_vp = (uView * wp).xyz;
  }
}`;
    const fs = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vN; in vec3 vWorld; in vec2 vL; in vec2 vQ; in vec3 v_vp;
uniform float u_thick;
uniform sampler2D uTex;
uniform vec3 uCam;
uniform float uAmbient, uAspect, uRound, uFrameW, uEdgeFade, uZoom, uBlur, uFringe, uMosaic, uHue, uBright, uSpec, uShine, uRim, uFog, uFogStart;
uniform vec3 uLight, uTint, uFrameCol, uRimCol, uFogCol;
uniform vec4 uCrop;
uniform float uCut;   // 3D FX の Photo: 前の段 / 紙抜きで抜けた背景 (alpha < 0.5) は描かない
out vec4 frag;
void main(){
  vec2 uv = vUv;
  if(uMosaic > 0.0){ float cells = 100.0/uMosaic; uv = mix(uCrop.xy, uCrop.zw, (floor(vL*cells)+0.5)/cells); }
  if(uZoom != 1.0){ vec2 cc = (uCrop.xy+uCrop.zw)*0.5; uv = cc + (uv-cc)/uZoom; }
  vec3 tex;
  if(uFringe > 0.0){ vec2 o = vec2(uFringe*0.012, 0.0); tex = vec3(texture(uTex, uv+o, uBlur).r, texture(uTex, uv, uBlur).g, texture(uTex, uv-o, uBlur).b); }
  else tex = texture(uTex, uv, uBlur).rgb;
  if(uCut > 0.5 && texture(uTex, uv, uBlur).a < 0.5) discard;
  if(uHue != 0.0){ float c = cos(uHue), s = sin(uHue); vec3 k = vec3(0.57735027); tex = tex*c + cross(k, tex)*s + k*dot(k, tex)*(1.0-c); }
  tex *= uBright;
  if(uRound > 0.0 || uFrameW > 0.0 || uEdgeFade > 0.0){
    vec2 h = vec2(0.5*uAspect, 0.5);
    vec2 p = vQ*vec2(uAspect, 1.0);
    float m = min(h.x, h.y);
    float r = clamp(uRound, 0.0, 1.0)*m;
    vec2 dq = abs(p) - (h - r);
    float d = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - r;
    if(d > 0.0) discard;
    if(uEdgeFade > 0.0) tex *= mix(1.0-uEdgeFade, 1.0, smoothstep(0.0, m*0.8, -d));
    if(uFrameW > 0.0 && d > -uFrameW*m) tex = uFrameCol;
  }
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vWorld);
  if(dot(N,V) < 0.0) N = -N;                 // 両面
  vec3 L = normalize(uLight);
  float diff = max(dot(N,L), 0.0);
  vec3 col = tex * (uAmbient + (1.0-uAmbient)*diff);
  col *= uTint;
  if(uSpec > 0.0){ vec3 H = normalize(L+V); col += uSpec*pow(max(dot(N,H), 0.0), uShine); }
  if(uRim > 0.0) col += uRimCol*(uRim*pow(1.0 - max(dot(N,V), 0.0), 3.0));
  if(uFog > 0.0){ float f = 1.0 - exp(-uFog*max(length(uCam - vWorld) - uFogStart, 0.0)); col = mix(col, uFogCol, f); }
  col = fx3dFoldShade(fx3dShapeShade(col, tex * uTint));
  if(u_thick > 0.5) col *= 0.45 + 0.55 * abs(normalize(cross(dFdx(v_vp), dFdy(v_vp))).z);
  frag = vec4(col, 1.0);
}`;
    const heightGLSL = GL.reliefGLSL().replace('vec2 fx3dHeightHC(vec2 uv){', 'vec2 fx3dHeightHC(vec2 uv){ if(u_thick > 0.5 && gl_VertexID >= uFrontVerts) return vec2(0.0);');
    this.prog = this._link(vs.replace('uniform int uFrontVerts;\n', 'uniform int uFrontVerts;\n' + heightGLSL + GL.fx3dShapeGLSL() + GL.fx3dHookGLSL() + GL.needleCellGLSL()), fs.replace('precision highp float;\n', 'precision highp float;\n' + GL.fx3dShapeShadeGLSL() + GL.fx3dShadeGLSL()));
    if(!this.prog){ this.initialized=true; this.ok=false; return; }
    this._buildGeo(28);
    // デフォルトのプレースホルダ (画像未ロード時): グレー市松
    this.defaultTex = this._checkerTex();
    this.startTime = performance.now()/1000;
    this.generateLayout();
    this.initialized = true; this.ok = true;
    // 画像を非同期ロード (images/photo/)
    this.autoLoadFromFolder('images/photo');
  },

  _compile(type, src){ const gl=this.gl, sh=gl.createShader(type); gl.shaderSource(sh,src); gl.compileShader(sh);
    if(!__glReady(gl, sh, false)){ console.error('[PhotoPlane]', gl.getShaderInfoLog(sh)); return null; } return sh; },
  _link(vs,fs){ const gl=this.gl; const v=this._compile(gl.VERTEX_SHADER,vs), f=this._compile(gl.FRAGMENT_SHADER,fs); if(!v||!f) return null;
    const p=gl.createProgram(); gl.attachShader(p,v); gl.attachShader(p,f); gl.bindAttribLocation(p,0,'aPos'); gl.bindAttribLocation(p,1,'aUV'); gl.linkProgram(p);
    if(!__glReady(gl, p, true)){ console.error('[PhotoPlane link]', gl.getProgramInfoLog(p)); return null; }
    this.loc={}; ['uMVP','uModel','uView','u_thick','uFrontVerts','uTime','uAspect','uScale','uSeed','uBend','uBendMul','uWarpAmp','uWarpFreq','uCrop','uTex','uCam','uAmbient','uWarpYR','uFold','uTwist','uPaper','uPaperDir','uPaperCurve','uCut','uNvOn','uNvSub','uNvGrid','uNvSalt','uNvCell','uRound','uFrameW','uEdgeFade','uZoom','uBlur','uFringe','uMosaic','uHue','uBright','uSpec','uShine','uRim','uFog','uFogStart','uLight','uTint','uFrameCol','uRimCol','uFogCol'].forEach(n=>this.loc[n]=gl.getUniformLocation(p,n)); return p; },

  // 細分プレーン (N×N グリッド) — bend/warp をなめらかに
  _buildGeo(N){
    const gl=this.gl; const pos=[], uv=[], idx=[];
    for(let j=0;j<=N;j++) for(let i=0;i<=N;i++){ const u=i/N, v=j/N; pos.push(u-0.5, v-0.5); uv.push(u, 1.0-v); }
    const w=N+1;
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const a=j*w+i,b=a+1,c=a+w,d=c+1; idx.push(a,b,c, b,d,c); }
    this.idxCountFront=idx.length;
    const base=this.vertexCountFront=pos.length/2;
    for(let k=0;k<this.idxCountFront;k+=3) idx.push(idx[k]+base,idx[k+2]+base,idx[k+1]+base);
    const side=(a,b)=>idx.push(a,a+base,b, b,a+base,b+base);
    for(let i=0;i<N;i++){ side(i,i+1); side(i*w+N,(i+1)*w+N); side(N*w+i+1,N*w+i); side((i+1)*w,i*w); }
    this.idxCount=idx.length;
    const inter=[]; for(let k=0;k<pos.length/2;k++){ inter.push(pos[k*2],pos[k*2+1], uv[k*2],uv[k*2+1]); }
    this.vao=gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.vbo=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(inter.concat(inter)),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,16,0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,16,8);
    this.ibo=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  },

  _checkerTex(){ const gl=this.gl; const s=8, d=new Uint8Array(s*s*4); for(let y=0;y<s;y++)for(let x=0;x<s;x++){ const c=((x^y)&1)?150:90; const o=(y*s+x)*4; d[o]=c;d[o+1]=c;d[o+2]=c;d[o+3]=255; }
    const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,s,s,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; },

  // ===== 画像ロード =====
  async autoLoadFromFolder(dir='images/photo'){
    let files=[];
    try{ const r=await fetch(dir+'/manifest.json',{cache:'no-cache'}); if(r.ok){ const d=await r.json(); files=Array.isArray(d)?d:(d.files||[]); } }catch(e){}
    if(!files.length){
      try{ const r=await fetch(dir+'/',{cache:'no-cache'}); if(r.ok){ const t=await r.text();
        const re=/href="([^"]+\.(?:png|jpe?g|webp|gif|bmp))"/gi; const set=new Set(); let m;
        while((m=re.exec(t))){ const fn=m[1].split('?')[0].split('#')[0].split('/').pop(); if(fn) set.add(fn); }
        files=[...set].sort(); } }catch(e){}
    }
    if(!files.length) return 0;
    return this.loadFromUrls(files.map(f=>dir+'/'+f));
  },
  async loadFromUrls(urls){
    const gl=this.gl;
    this.textures.forEach(t=>{ if(t!==this.defaultTex) gl.deleteTexture(t); });
    this.textures=[]; this.texAspects=[];
    const jobs=urls.map(url=>new Promise(res=>{ const img=new Image(); img.crossOrigin='anonymous';
      img.onload=()=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        res({t, a:img.naturalWidth/Math.max(1,img.naturalHeight)}); };
      img.onerror=()=>res(null); img.src=url; }));
    const results=(await Promise.all(jobs)).filter(Boolean);
    this.textures=results.map(r=>r.t); this.texAspects=results.map(r=>r.a);
    this.generateLayout();
    return this.textures.length;
  },
  rescan(){ return this.autoLoadFromFolder('images/photo'); },

  // ===== レイアウト生成 (枚数 / crop / 配置) =====
  generateLayout(){
    const P=this.P; const n=Math.max(1, Math.min(400, P.count|0));
    const rng=this._rng((P.seed|0) + (this._layoutSalt|0)*7919);   // beat rescan は salt で配置を引き直す
    const nTex=this.textures.length;
    this.planes=Array.from({length:n},(_,i)=>{
      const theta=rng()*2*Math.PI, phi=Math.acos(2*rng()-1), r=Math.cbrt(rng())*P.spread;
      // ランダム長方形トリミング (u0,v0,u1,v1)。長辺 long / 短辺 short を stretch で長細く。
      const long = P.cropMin + (P.cropMax-P.cropMin)*rng();          // 長辺(元画像比)
      const s = Math.max(0, Math.min(1, P.stretch==null?0.4:P.stretch));
      const thinMin = 1.0 - s;                                       // s 大 → 短辺が細くなりうる
      const thin = Math.max(0.04, thinMin + (1.0-thinMin)*(rng()*rng()));  // 細い側へ偏らせる
      const shortS = Math.max(0.02, long*thin);
      let cw, ch;
      if(rng() < 0.5){ cw=Math.min(1,long);   ch=Math.min(1,shortS); }  // 横長
      else           { cw=Math.min(1,shortS); ch=Math.min(1,long);   }  // 縦長
      const u0=rng()*(1-cw), v0=rng()*(1-ch);
      const tIdx = nTex>0 ? (i%nTex) : -1;
      const imgAsp = tIdx>=0 ? (this.texAspects[tIdx]||1) : 1;
      // プレーンのアスペクト = crop の実寸比 (画像アスペクト × crop幅/高さ比)
      const aspect = imgAsp * (cw/ch);
      return {
        pos:[r*Math.sin(phi)*Math.cos(theta), r*Math.sin(phi)*Math.sin(theta), r*Math.cos(phi)],
        axis:this._norm([rng()-.5, rng()-.5, rng()-.5]),
        phase:rng()*Math.PI*2, spinSign:rng()>.5?1:-1,
        scale: P.size*Math.pow(2.4,(rng()-.5)*2*P.sizeVar),
        aspect,
        bend:[(rng()-.5)*2, (rng()-.5)*2],
        seed:rng()*10,
        crop:this.texFlipY ? [u0, 1-v0, u0+cw, 1-(v0+ch)] : [u0, v0, u0+cw, v0+ch],
        texIdx:tIdx,
      };
    });
  },

  update(){ /* 時刻は render 内で参照 */ },

  _ensureDepth(w,h){ const gl=this.gl; if(this.depthRBO && this.depthW===w && this.depthH===h) return;
    if(this.depthRBO) gl.deleteRenderbuffer(this.depthRBO);
    this.depthRBO=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,this.depthRBO);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h); this.depthW=w; this.depthH=h; },

  render(opts){
    if(!this.ok) return;
    const gl=this.gl, { fbo, w, h } = opts;
    const P=this.P;
    const t = (typeof opts.clock==='number') ? opts.clock : (performance.now()/1000 - this.startTime);

    // 拍パルス (beat モード時のみ)
    let pulse=0;
    if(typeof App!=='undefined' && App.beatMode==='beat' && typeof BPM!=='undefined'){
      const bc=(typeof opts.beat==='number')?opts.beat:BPM.beatCount();
      pulse=Math.pow(1-(bc-Math.floor(bc)),2.0)*P.beatPulse;
      if(this._fx) pulse*=this._fx.w;
    }

    // ── カメラ: ランダムな位置へ roaming。drone=なめらかに巡回 / beat=拍ごとに新位置へスナップ(リセット) ──
    let dt = (this._lastT!=null) ? (t - this._lastT) : 0;
    if(dt < 0 || dt > 1.0) dt = 0;                 // 時刻巻き戻し(リセット)・長ギャップは 0
    this._lastT = t;
    const beatMode = (typeof App!=='undefined' && App.beatMode==='beat');
    const beatC = (typeof opts.beat==='number') ? opts.beat : (typeof BPM!=='undefined' ? BPM.beatCount() : 0);
    const speed = Math.max(0.05, P.autorot);
    if(this.cam.tAz==null) this._newCamTarget(true);
    // リセット検出: C(clock→0) / R(beat 巻き戻し) で新位置へスナップ
    if((t < 0.05 && (this._lastCamT||0) > 0.5) || (this._lastBeatC!=null && beatC < this._lastBeatC - 0.4)){
      this._newCamTarget(true);
    }
    this._lastCamT = t; this._lastBeatC = beatC;
    if(beatMode){
      const bi = Math.floor(beatC);
      if(this._lastBeatInt==null) this._lastBeatInt = bi;
      if(bi !== this._lastBeatInt){ this._lastBeatInt = bi; this._newCamTarget(true); this._layoutSalt=(this._layoutSalt||0)+1; this.generateLayout(); }   // 拍ごとにカメラスナップ + 配置を Rescan(引き直し)
    } else {
      this._retargetT = (this._retargetT!=null ? this._retargetT : 0) - dt*speed;
      if(this._retargetT <= 0){ this._newCamTarget(false); this._retargetT = 1.6 + Math.random()*2.4; }
      const kk = Math.min(1, dt*(0.4 + speed*0.8));
      this.cam.az = this._angLerp(this.cam.az, this.cam.tAz, kk);
      this.cam.el += (this.cam.tEl - this.cam.el)*kk;
      this.cam.dist += (this.cam.tDist - this.cam.dist)*kk;
    }
    const az=this.cam.az, el=this.cam.el, dist=this.cam.dist;
    const eye=[dist*Math.cos(el)*Math.sin(az), dist*Math.sin(el), dist*Math.cos(el)*Math.cos(az)];
    const fxw = this._fx ? this._fx.w : 1;
    // 3D FX: w=0 のカメラは z=0 平面が画面にぴったり収まる真正面 (位置は有界なので補間しても時刻で跳ねない)
    const fxD = P.dist, fxH = 2*fxD*Math.tan(P.fov*Math.PI/360);   // z=0 平面で画面に映る高さ
    if(this._fx){ eye[0]*=fxw; eye[1]*=fxw; eye[2]=fxD+(eye[2]-fxD)*fxw; }
    const proj=(typeof GL !== 'undefined' && GL.osProj) ? GL.osProj(this.m4.persp(P.fov*Math.PI/180, w/h, 0.05, 200.0)) : this.m4.persp(P.fov*Math.PI/180, w/h, 0.05, 200.0);   // 3D Overscan: スロットに余白があれば画角を広げる
    const dz=(v)=>(typeof App!=='undefined' && App.deadParam) ? App.deadParam(v) : v;
    const nv=(k,d)=>P[k]==null ? d : dz(P[k]);
    const lookY=nv('lookY',0), roll=nv('camRoll',0)*Math.PI/180;
    const look=[0,lookY,0];
    let up=[0,1,0];
    if(roll!==0){
      const f=this._norm([look[0]-eye[0],look[1]-eye[1],look[2]-eye[2]]), c=Math.cos(roll), sn=Math.sin(roll), fu=f[1], fx=this._cross(f,up);
      up=[up[0]*c+fx[0]*sn+f[0]*fu*(1-c), up[1]*c+fx[1]*sn+f[1]*fu*(1-c), up[2]*c+fx[2]*sn+f[2]*fu*(1-c)];
    }
    let view=this.m4.lookAt(eye,look,up);
    if(this._fx && typeof GL !== 'undefined' && GL._stretchView) view=GL._stretchView(view);   // 3D FX のときだけ 3D Stretch X / Y / Z
    const vp=this.m4.mul(proj,view);

    const keepDepth = opts.keepDepth || (typeof GL !== 'undefined' && GL.kindKeepsDepth && GL.kindKeepsDepth(fbo));   // GL が共通の深度を付けている (Code の 3D 深度)
    this.depthInfo = { near:0.05, far:200.0, cam:dist*0.875, R:dist*0.725 };   // 手前 = カメラから dist*0.15 〜 奥 = dist*1.6
    if(!keepDepth) this._ensureDepth(w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    if(!keepDepth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.depthRBO);
    gl.viewport(0,0,w,h);
    const isB = (opts.slot === 'B');
    if(opts.opaque === false) gl.clearColor(0,0,0,0);   // 3D FX の紙抜き: 背景を塗らず透過 (背景色は 3D 段の最後に敷かれる)
    else { const bg = App.bgOf(P.bg); gl.clearColor(bg[0],bg[1],bg[2], isB ? 0.0 : 1.0); }   // Slot B は背景透過(下の Slot A が透ける)
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    const heightOn = GL._fx3dHeightBind(this.prog, [1 / 28, 1 / 28], !!this._fx);
    gl.uniform1f(gl.getUniformLocation(this.prog, 'uHeightScale'), fxH * 0.5);
    if(this._fx && typeof Fx3d !== 'undefined'){ Fx3d.fold(gl, this.prog, proj, fxD, view); Fx3d.noteProj(proj, fxD); }
    else { GL.fx3dShapeUniforms(this.prog, null, 0, null); GL.fx3dUniforms(this.prog, null, 0, null); }
    gl.uniformMatrix4fv(this.loc.uMVP,false,vp);
    gl.uniformMatrix4fv(this.loc.uView,false,view);
    gl.uniform1i(this.loc.uFrontVerts,this.vertexCountFront);
    gl.uniform1f(this.loc.uTime,t);
    gl.uniform3f(this.loc.uCam,eye[0],eye[1],eye[2]);
    gl.uniform1f(this.loc.uAmbient,this._fx ? 1+(P.ambient-1)*fxw : P.ambient);
    gl.uniform1f(this.loc.uWarpYR,nv('warpYRatio',80)/100);
    gl.uniform1f(this.loc.uFold,nv('fold',0));
    gl.uniform1f(this.loc.uTwist,nv('twist',0)*Math.PI/180);
    gl.uniform1f(this.loc.uRound,nv('cornerRound',0)/100);
    gl.uniform1f(this.loc.uFrameW,nv('frameW',0)/100);
    gl.uniform1f(this.loc.uEdgeFade,nv('edgeFade',0)/100);
    gl.uniform1f(this.loc.uZoom,nv('cropZoom',100)/100);
    gl.uniform1f(this.loc.uBlur,nv('softFocus',0));
    gl.uniform1f(this.loc.uFringe,nv('fringe',0)/100);
    const mosaic=nv('mosaic',0);
    gl.uniform1f(this.loc.uMosaic,mosaic);
    gl.uniform1f(this.loc.uSpec,nv('spec',0)/100);
    gl.uniform1f(this.loc.uShine,nv('specShine',32));
    gl.uniform1f(this.loc.uRim,nv('rim',0)/100);
    gl.uniform1f(this.loc.uFog,nv('fog',0)/100*0.4);
    gl.uniform1f(this.loc.uFogStart,nv('fogStart',8));
    { let lx=0.35, ly=0.85, lz=0.55;
      const laz=nv('lightAz',0), lel=nv('lightEl',0);
      if(laz!==0 || lel!==0){
        const l0=Math.hypot(lx,ly,lz);
        const az=Math.atan2(lx,lz)+laz*Math.PI/180;
        const el=Math.max(-1.4, Math.min(1.4, Math.asin(ly/l0)+lel*Math.PI/180));
        lx=Math.cos(el)*Math.sin(az); ly=Math.sin(el); lz=Math.cos(el)*Math.cos(az);
      }
      gl.uniform3f(this.loc.uLight,lx,ly,lz); }
    const tc=P.tint||[1,1,1], fc=P.frameColor||[1,1,1], rc=P.rimColor||[1,1,1];
    gl.uniform3f(this.loc.uTint,tc[0],tc[1],tc[2]);
    gl.uniform3f(this.loc.uFrameCol,fc[0],fc[1],fc[2]);
    gl.uniform3f(this.loc.uRimCol,rc[0],rc[1],rc[2]);
    { const bg = App.bgOf(P.bg); gl.uniform3f(this.loc.uFogCol,bg[0],bg[1],bg[2]); }
    const aspSq=nv('aspectSq',100)/100, hueVar=nv('hueVar',0), brightVar=nv('brightVar',0);
    const clX=nv('clX',100)/100, clY=nv('clY',100)/100, clZ=nv('clZ',100)/100;
    const hollow=nv('hollow',0)/100, swirl=nv('swirl',0), floatAmp=nv('floatAmp',0);
    const spinVar=nv('spinVar',0)/100, axisLock=nv('axisLock',0)/100;
    const hv=(i,k)=>{ const x=Math.sin((i+1)*12.9898 + k*78.233 + (P.seed|0)*0.37)*43758.5453; return x-Math.floor(x); };
    gl.uniform1f(this.loc.uWarpAmp,P.warpAmp*(1.0+pulse*0.5));
    gl.uniform1f(this.loc.uWarpFreq,P.warpFreq);
    gl.uniform1f(this.loc.uBendMul,P.bend);
    gl.uniform1f(this.loc.uPaper,this._fx ? 1 : 0);
    gl.uniform1f(this.loc.uCut,this._fx ? 1 : 0);
    // Needle (3D FX の最後の段): 板ごとに針の面で描く。Code の PhotoPlane とプログラムを共有するので毎回明示的に切り替える
    const nvOn = !!(this._fx && typeof Fx3d!=='undefined' && Fx3d.spikeFrame);
    const thick = heightOn && !nvOn;
    gl.uniform1f(this.loc.u_thick, thick ? 1 : 0);
    gl.uniform1f(this.loc.uNvOn, nvOn ? 1 : 0);
    if(nvOn){ gl.uniform1f(this.loc.uNvSub, 1); Fx3d.spikeUniforms(gl, this.prog); gl.bindVertexArray(GL._emptyVAO || (GL._emptyVAO = gl.createVertexArray())); }
    const nvK = nvOn ? (Fx3d.spikeFrame.thick || 1) : 1, nvCell = fxH / 14 * nvK;   // Needle の太さ = 針の面の大きさの倍率
    gl.uniform1i(this.loc.uTex,0);
    gl.activeTexture(gl.TEXTURE0);

    let spinT = t * P.spin;
    if(this._fx){
      // スライダーで速度を変えても向きが跳ばないよう積算。フリーズ・逆再生は元の時計に従う
      const fx = this._fx;
      if(fx.spinT == null || (t >= 0 && t < 0.05 && fx.spinClock > 0.5)) fx.spinT = spinT;
      else fx.spinT += (t - fx.spinClock) * P.spin;
      fx.spinClock = t;
      spinT = fx.spinT;
    }
    for(let pi=0; pi<this.planes.length; pi++){
      const pl=this.planes[pi];
      const spinMul = spinVar!==0 ? 1 + spinVar*(hv(pi,1)*2-1) : 1;
      const ang = pl.phase + spinT*pl.spinSign*spinMul + pulse*0.5*pl.spinSign;   // 拍で少し余分に回す(加算kick, ジャンプしない)
      let px=pl.pos[0], py=pl.pos[1], pz=pl.pos[2];
      if(hollow!==0){ const r=Math.hypot(px,py,pz); if(r>1e-6){ const k=(hollow*P.spread + (1-hollow)*r)/r; px*=k; py*=k; pz*=k; } }
      if(swirl!==0){ const a=swirl*t/(1+0.15*Math.hypot(px,pz)), c=Math.cos(a), sn=Math.sin(a); const nx=px*c+pz*sn; pz=-px*sn+pz*c; px=nx; }
      px*=clX; py*=clY; pz*=clZ;
      if(floatAmp!==0) py += floatAmp*Math.sin(t*1.1 + pl.phase);
      let axis=pl.axis;
      if(axisLock!==0){ const ty=pl.axis[1]<0?-1:1; axis=this._norm([pl.axis[0]*(1-axisLock), pl.axis[1]*(1-axisLock)+ty*axisLock, pl.axis[2]*(1-axisLock)]); }
      let rotM = this.m4.rotAxis(axis,ang), plScale = pl.scale;
      if(this._fx){
        // crop が元の画面で占めていた位置・大きさ (z=0 平面)。回転は行列で補間 (角度は時刻で無限に増えるので角度補間はしない)
        const asp = this.texAspects[Math.max(0,pl.texIdx)] || 1;
        const hx = ((pl.crop[0]+pl.crop[2])*0.5 - 0.5)*fxH*asp;
        const hy = (this.texFlipY ? (pl.crop[1]+pl.crop[3])*0.5 - 0.5 : 0.5 - (pl.crop[1]+pl.crop[3])*0.5)*fxH;
        const hs = Math.abs(pl.crop[3]-pl.crop[1])*fxH;
        px = hx+(px-hx)*fxw; py = hy+(py-hy)*fxw; pz *= fxw;
        plScale = hs+(plScale-hs)*fxw;
        plScale *= Fx3d.popAt('photo', pi);   // ポップ: 現れる / 消えるときの弾み (板の中心から)
        const id = this.m4.id();
        for(let q=0;q<16;q++) rotM[q] = id[q]+(rotM[q]-id[q])*fxw;
      }
      const model = this.m4.mul(this.m4.trans(px,py,pz), rotM);
      gl.uniformMatrix4fv(this.loc.uModel,false,model);
      gl.uniform1f(this.loc.uScale,plScale);
      gl.uniform1f(this.loc.uAspect,aspSq===1 ? pl.aspect : Math.pow(pl.aspect,aspSq));
      gl.uniform1f(this.loc.uHue, hueVar!==0 ? hueVar*(hv(pi,2)*2-1)*Math.PI/180 : 0);
      gl.uniform1f(this.loc.uBright, brightVar!==0 ? 1 + brightVar/100*(hv(pi,3)-0.5)*1.6 : 1);
      gl.uniform1f(this.loc.uSeed,pl.seed);
      gl.uniform2f(this.loc.uBend,pl.bend[0],pl.bend[1]);
      if(this._fx){
        // 板ごとの定数と遅い揺れは CPU で一度だけ計算。頂点数・レイアウト・Code 側の乱数列は変えない
        const fx = this._fx, pa = aspSq===1 ? pl.aspect : Math.pow(pl.aspect,aspSq);
        const a = Math.atan2(pl.bend[1], pl.bend[0]) * fx.curlAxis;
        const dx = Math.cos(a), dy = Math.sin(a);
        const span = Math.max(1e-4, Math.abs(dx) * pa + Math.abs(dy));
        const wave = 0.75 * Math.sin(t * (0.38 + 0.06 * pl.seed) + pl.phase) + 0.25 * Math.sin(t * 0.23 + pl.seed * 2.1);
        const curl = pl.spinSign * fxw * (2.8 * fx.curl * (0.7 + 0.03 * pl.seed) + 0.9 * fx.flutter * wave) / span;
        const edge = span * 0.28, tipLen = span * 0.22;
        const corner = pl.spinSign * fxw * 1.6 * fx.corner * (1 + 0.2 * fx.flutter * wave) / tipLen;
        gl.uniform2f(this.loc.uPaperDir, dx, dy);
        gl.uniform3f(this.loc.uPaperCurve, curl, curl + corner, edge);
      }
      gl.uniform4f(this.loc.uCrop,pl.crop[0],pl.crop[1],pl.crop[2],pl.crop[3]);
      const tex=(pl.texIdx>=0 && this.textures[pl.texIdx])?this.textures[pl.texIdx]:this.defaultTex;
      gl.bindTexture(gl.TEXTURE_2D,tex);
      if(nvOn){
        const pa = aspSq===1 ? pl.aspect : Math.pow(pl.aspect,aspSq);
        // 格子: 画面基準の間隔 (大きな板) / 短辺方向は最低 6 (小さな板でも針が板に見合った大きさ)
        const sh = Math.min(plScale*pa, plScale), cpl = Math.min(nvCell, sh / 6 * nvK);
        const gx = Math.max(1, Math.min(64, Math.round(plScale*pa/cpl))), gy = Math.max(1, Math.min(64, Math.round(plScale/cpl)));
        gl.uniform2f(this.loc.uNvGrid, gx, gy);
        gl.uniform2f(this.loc.uNvSalt, pi*3.7+0.3, 4.9);
        gl.uniform1f(this.loc.uNvCell, nvCell / Math.max(1e-5, plScale));
        if(plScale > 1e-5) gl.drawArrays(gl.TRIANGLES, 0, GL.needleCellVerts(gx, gy, 1));
      } else gl.drawElements(gl.TRIANGLES,thick ? this.idxCount : this.idxCountFront,gl.UNSIGNED_SHORT,0);
    }

    gl.bindVertexArray(null);
    if(!keepDepth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  },
};

if(typeof window!=='undefined') window.PhotoPlane = PhotoPlane;

// パネルのホバー説明とグレー表示 (UI.bindEngineHints)
PhotoPlane.PARAM_HELP = {
  count:'写真のプレーンの枚数',
  size:'プレーンの大きさ',
  sizeVar:'プレーンの大きさのばらつき',
  spread:'プレーンが散らばる空間の広がり',
  cropMin:'トリミング矩形の長辺の最小値 (元画像比)',
  cropMax:'トリミング矩形の長辺の最大値 (元画像比)',
  stretch:'矩形の長細さ。1 に近いほど極端に長い矩形が増える',
  spin:'各プレーンの自転の速さ',
  autorot:'カメラが次の位置へ移る速さ',
  bend:'プレーンの端の反りの強さ',
  warpAmp:'プレーン面のうねりの振れ幅',
  warpFreq:'プレーン面のうねりの細かさ',
  fov:'カメラの画角',
  dist:'カメラの距離',
  camEl:'カメラの仰角の基準',
  ambient:'環境光。上げるほど陰影が消えて写真そのままになる',
  beatPulse:'拍での回転とうねりの弱いキック',
  seed:'配置とトリミングの乱数シード',
  bg:'背景色。Slot B では透過になる',
  cornerRound:'写真の角の丸み',
  frameW:'写真の縁取りの太さ',
  aspectSq:'写真の縦横比のつぶれ。100 で元のまま',
  twist:'プレーンのねじれ角',
  fold:'プレーンを中央で V 字に折る量。負で逆向き',
  cropZoom:'トリミング範囲の拡大。上げると写真の一部が大きく出る',
  clX:'プレーン群の横方向の広がり',
  clY:'プレーン群の縦方向の広がり',
  clZ:'プレーン群の奥行きの広がり',
  hollow:'プレーンを中心から外の球殻へ寄せる量',
  lookY:'カメラの注視点の高さ',
  camRoll:'画面の傾き',
  roamEl:'カメラが移る先の仰角の振れ幅',
  roamDist:'カメラが移る先の距離の振れ幅',
  spinVar:'自転の速さのプレーンごとのばらつき',
  axisLock:'自転の軸を縦にそろえる量',
  swirl:'プレーン群が中心まわりを渦巻く速さ。負で逆回り',
  floatAmp:'プレーンが上下にふわふわ漂う幅',
  warpYRatio:'うねりの縦方向の細かさの比',
  lightAz:'光の向きの水平方向の回し',
  lightEl:'光の向きの高さの回し',
  spec:'鏡面ハイライトの強さ',
  specShine:'鏡面ハイライトの鋭さ',
  rim:'縁が光るリムライトの強さ',
  fog:'奥が霧で沈む濃さ',
  fogStart:'霧が始まる距離',
  hueVar:'プレーンごとの色相のばらつき',
  brightVar:'プレーンごとの明るさのばらつき',
  softFocus:'写真をぼかす量',
  fringe:'色収差のにじみ',
  mosaic:'モザイクの粗さ',
  edgeFade:'写真の縁を透明にぼかす量',
  tint:'写真全体にかける色',
  frameColor:'縁取りの色',
  rimColor:'リムライトの色',
};

// Params パネルの欄分け (UI.bindEngineHints → UI.engineBlocks)。ここに無い行は元のブロックに残る
PhotoPlane.PARAM_GROUPS = [
  ['Layout', ['count','size','sizeVar','spread','seed','clX','clY','clZ','hollow']],
  ['Crop', ['cropMin','cropMax','stretch','cropZoom','aspectSq']],
  ['Frame', ['cornerRound','frameW','edgeFade','frameColor']],
  ['Motion', ['spin','autorot','beatPulse','spinVar','axisLock','swirl','floatAmp']],
  ['Deform', ['bend','warpAmp','warpFreq','twist','fold','warpYRatio']],
  ['Camera', ['fov','dist','camEl','lookY','camRoll','roamEl','roamDist']],
  ['Light', ['ambient','lightAz','lightEl','spec','specShine','rim','rimColor']],
  ['Color', ['bg','tint','hueVar','brightVar','fog','fogStart']],
  ['Lens', ['softFocus','fringe','mosaic']],
];
PhotoPlane.PARAM_NEEDS = {specShine:'spec', rimColor:'rim', frameColor:'frameW', fogStart:'fog'};
