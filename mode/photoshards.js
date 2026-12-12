'use strict';
/* PHOTO SHARDS engine — vj の Code (kind:'photoshards')。
   写真を多角形 (三角・歪んだ四角・細長い刃) に切り取った、厚みのある破片が 3D 空間を回りながら舞う。
   S134 Photo Shards (フラグメントだけの版) の 3D 版。破片は 1 つのメッシュ (表・裏・側面の格子) をインスタンスで描き、
   形・位置・回転・反り・ねじれはすべて頂点シェーダが破片の番号 (gl_InstanceID) の乱数から決める (CPU 側の配置は持たない)。
   - 形: 単位円に内接する三角 / 四角の 4 隅を格子 (u, v) で双一次補間。細長い刃は短辺を縮める。
   - 反り (Bend) = 長手方向に弓なりに曲げる / ねじれ (Twist) = 長手方向に沿ってひねる。格子を細かく割ってあるので曲面になる。
   - 厚み (Thick) = 表と裏の間隔 (表側だけが盛り上がり、裏は平ら)。Puff = 縁で厚み 0・中心へ向かって膨らむ枕形 (縁は刃のように鋭い。0 で一様な厚みの板)。
     法線は頂点シェーダが面の式の差分から求める (曲面がなめらかに光る)。縁の近くと側面には縁の色を塗る。
   - 流れ: 箱の中を Wind の向きへ流れ、端で巻き戻す (端では縮めて出入りを隠す)。拍ごとに回転が一段進み、音で少しふくらむ。
   - 絵: images/ のフォルダ (Photo Folder。ImageMode のフォルダ一覧、既定 images/photo) の写真 (最大 8 枚) から破片ごとに 1 枚を選び、ランダムな位置を切り抜く。
     Photo Pick で選んだ画像だけを使う (空ならフォルダ全体から Seed で 8 枚)。
     裏面には別の所が写る。写真が無い配信では白・黒・青の反射の絵を手続きで作る。金属の写り込みとヘアライン、白い光り。
   IF: init(gl) / update() / render({fbo,w,h,slot,beat,clock,opaque,under}) / P / PDefaults / SPECS */

// Keep the original 0..1 Metal/Gloss independent from material percentages.
const PS_MATERIAL = Material.register('photoshards', {off:true, keys:{metal:'matMetal', gloss:'matGloss'}, midiPrefix:'photoshards~Material'});
const PhotoShards = {
  MATERIAL:PS_MATERIAL,
  MATERIAL_DEFAULTS:Material.restoreDefaults(PS_MATERIAL),
  setMat(i){ Material.apply(this.P, i, this.MATERIAL); },
  overscan: true,
  gl:null, initialized:false, ok:false,
  prog:null, vao:null, vbo:null, ibo:null, nIdx:0, msaa:null, loc:null,
  GRID_U:16, GRID_V:10, MAX_TEX:8,
  texs:[], texAsp:[], _texKey:null, _loadKey:null,

  P:{
    ...Material.initial(PS_MATERIAL),
    count:200,       // 破片の数
    size:0.5,        // 大きさ
    sizeVar:0.6,     // 大きさのばらつき
    sliver:0.6,      // 細長い刃の割合と細さ
    thick:0.3,       // 厚み
    thickVar:0,      // 厚みのばらつき
    puff:0.7,        // 中心の膨らみ (縁は厚み 0)
    puffVar:0,       // 膨らみのばらつき
    bend:0.5,        // 反り
    bendVar:1,       // 反りのばらつき
    twist:0.25,      // ねじれ
    twistVar:1,      // ねじれのばらつき
    seed:0,
    speed:0.4,       // 流れる速さ
    speedVar:1,      // 速さのばらつき
    wind:25,         // 流れる向き (度)
    windDrift:0,     // 流れる向きが次第に変わる量 (0 = 固定)
    driftSpeed:0.5,  // 向きが変わる速さ
    tumble:0.4,      // 回転の速さ
    tumbleVar:1,     // 回転の速さのばらつき
    kick:0.5,        // 拍で回転が進む量・音でふくらむ量
    spread:0.6,      // 上下左右の広がり
    depth:0.6,       // 奥行きの広がり
    photoFolder:'images/photo',   // 写真のフォルダ (ImageMode.folders の dir)
    photoPick:[],    // 使う画像のファイル名 (最大 8。空 = フォルダ全体から Seed で 8 枚)
    photo:1,         // 写真の量 (0 = 手続きの絵)
    crop:0.5,        // 破片に写る写真の範囲
    metal:0.6,       // 金属の質感
    gloss:0.6,       // 面の向きによる明暗と光り
    edge:0.5,        // 縁の色の線
    accent:0.25,     // 平塗りの差し色の破片の割合
    tiltX:0, tiltY:0,
    camSpin:0.2,     // カメラが縦軸まわりに回る速さ
    zoom:1,
    persp:0.6,       // 遠近感
    bgColor:[1, 1, 1],
    accentColor:[1, 0.078, 0.094],
    edgeColor:[0.05, 0.32, 0.56],
  },
  // [ラベル, キー, 最小, 最大, 種類 (unit = 0〜1 / sbi = -1〜1 / int / deg / mul), 欄]
  SPECS:[
    ['Count',       'count',   10, 400, 'int',  'Shards'],
    ['Size',        'size',    0, 1,    'unit', 'Shards'],
    ['Size Var',    'sizeVar', 0, 1,    'unit', 'Shards'],
    ['Sliver',      'sliver',  0, 1,    'unit', 'Shards'],
    ['Thick',       'thick',   0, 1,    'unit', 'Shards'],
    ['Thick Var', 'thickVar', 0, 1, 'unit', 'Shards'],
    ['Puff',        'puff',    0, 1,    'unit', 'Shards'],
    ['Puff Var', 'puffVar', 0, 1, 'unit', 'Shards'],
    ['Bend',        'bend',    0, 1,    'unit', 'Shards'],
    ['Bend Var', 'bendVar', 0, 1, 'unit', 'Shards'],
    ['Twist',       'twist',   0, 1,    'unit', 'Shards'],
    ['Twist Var', 'twistVar', 0, 1, 'unit', 'Shards'],
    ['Seed',        'seed',    0, 99,   'int',  'Shards'],
    ['Speed',       'speed',   0, 1,    'unit', 'Flight'],
    ['Speed Var', 'speedVar', 0, 1, 'unit', 'Flight'],
    ['Wind',        'wind',    -180, 180,'deg', 'Flight'],
    ['Wind Drift',  'windDrift', 0, 1,  'unit', 'Flight'],
    ['Drift Speed', 'driftSpeed', 0, 1, 'unit', 'Flight'],
    ['Tumble',      'tumble',  0, 1,    'unit', 'Flight'],
    ['Tumble Var', 'tumbleVar', 0, 1, 'unit', 'Flight'],
    ['Kick',        'kick',    0, 1,    'unit', 'Flight'],
    ['Spread',      'spread',  0, 1,    'unit', 'Flight'],
    ['Depth',       'depth',   0, 1,    'unit', 'Flight'],
    ['Photo',       'photo',   0, 1,    'unit', 'Surface'],
    ['Crop',        'crop',    0, 1,    'unit', 'Surface'],
    ['Metal',       'metal',   0, 1,    'unit', 'Surface'],
    ['Gloss',       'gloss',   0, 1,    'unit', 'Surface'],
    ['Edge',        'edge',    0, 1,    'unit', 'Surface'],
    ['Accent',      'accent',  0, 1,    'unit', 'Surface'],
    ['Tilt X',      'tiltX',   -90, 90, 'deg',  'View'],
    ['Tilt Y',      'tiltY',   -90, 90, 'deg',  'View'],
    ['Cam Spin',    'camSpin', -1, 1,   'sbi',  'View'],
    ['Zoom',        'zoom',    0.25, 4, 'mul',  'View'],
    ['Perspective', 'persp',   0, 1,    'unit', 'View'],
  ],
  COLORS:[['Background','bgColor'], ['Accent Color','accentColor'], ['Edge Color','edgeColor']],
  PARAM_HELP:{
    ...Object.fromEntries(Object.entries(Material.HELP).map(([k,v])=>[PS_MATERIAL.keys[k] || k,v])),
    count:'破片の数',
    size:'破片の大きさ', sizeVar:'大きさのばらつき。0 で全部同じ大きさ',
    sliver:'細長い刃の破片の割合と細さ。0 で三角と四角だけ',
    thick:'破片の厚み。0 で紙のように薄い',
    puff:'中心の膨らみ。上げると縁が鋭く、中心へ向かってぷっくり膨らむ。0 で一様な厚みの板',
    bend:'反り。長手方向に弓なりに曲がる。0 で平ら',
    twist:'ねじれ。長手方向に沿ってひねる',
    thickVar:'厚みの破片ごとのばらつき。0 で全部同じ厚み',
    puffVar:'膨らみの破片ごとのばらつき。0 で全部同じ膨らみ',
    bendVar:'反りの破片ごとのばらつき。0 で全部同じ強さ (向きは破片ごと)',
    twistVar:'ねじれの破片ごとのばらつき。0 で全部同じ強さ (向きは破片ごと)',
    speedVar:'流れる速さの破片ごとのばらつき。0 で全部同じ速さ',
    tumbleVar:'回転の速さの破片ごとのばらつき。0 で全部同じ速さ',
    seed:'乱数の種。値を変えると別の配置と形になる',
    speed:'破片が流れる速さ。0 で流れが止まる',
    wind:'流れる向き (度)',
    windDrift:'流れる向きが次第に変わる量。上げるほど Wind を中心に大きくうねる (1 で ±180°)。0 で Wind に固定',
    driftSpeed:'Wind Drift で向きが変わる速さ。0.5 でひと巡り十数秒〜50 秒ほど、1 でその 4 倍速',
    tumble:'破片の回転の速さ。0 で向きが止まる',
    kick:'拍で回転が一段進む量と、音で破片がふくらむ量',
    spread:'上下左右の広がり', depth:'奥行きの広がり',
    photo:'写真の量。0 で手続きの反射の絵だけ',
    photoFolder:'写真のフォルダ (images/ の中。Visual タブで取り込んだ画像も選べる)',
    photoPick:'破片に使う画像 (押して選ぶ / 外す。最大 8 枚)。未選択ならフォルダ全体から Seed で 8 枚',
    crop:'破片に写る写真の範囲。上げると広く写る',
    metal:'金属の質感。周りの写り込みとヘアラインの筋が乗る',
    gloss:'面の向きによる明暗と白い光り',
    edge:'縁と側面に出る色の濃さ',
    accent:'平塗りの差し色になる破片の割合',
    tiltX:'前後の傾き (度)', tiltY:'左右の傾き (度)',
    camSpin:'カメラが縦軸まわりに回る速さ (マイナスで逆回り)',
    zoom:'寄り',
    persp:'遠近感。0 で望遠の平らな見え方',
  },
  PARAM_NEEDS:{ sizeVar:'size', puff:'thick', thickVar:'thick', puffVar:'puff', bendVar:'bend', twistVar:'twist', speedVar:'speed', tumbleVar:'tumble', driftSpeed:'windDrift', ...Material.NEEDS },
  paramOn(key){
    if(key === 'metal' || key === 'gloss') return !(this.P.mat >= 0);
    return Material.paramOn(this.P, key, this.MATERIAL);
  },

  VS:`#version 300 es
precision highp float;
layout(location=0) in vec4 aUV;   // u, v, 面の種類 (0 = 表 / 1 = 側面の表側 / 2 = 側面の裏側 / 3 = 裏), 未使用
uniform mat4 uVP;
uniform mat3 uView;
uniform vec3 uBox;        // 箱の半分の大きさ
uniform vec2 uFlow;       // 流れの位相 (向き × 時間)
uniform float uTum, uSwell, uSeed, uSize, uSizeVar, uSliver, uThick, uPuff, uBend, uTwist;
uniform float uThickVar, uPuffVar, uBendVar, uTwistVar, uSpeedVar, uTumVar;
out vec3 vW;
out vec3 vN;
out vec3 vLP;
flat out mat3 vMatRot;
out float vE;
out vec2 vL;
out float vK;
flat out vec4 vH;
flat out float vSz;
vec4 h4(float n, float s){
  vec4 q = fract(vec4(n) * vec4(0.1031, 0.1030, 0.0973, 0.1099) + s * 0.1373 + 0.71);
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}
vec2 gC0, gC1, gC2, gC3;
float gAy, gSz, gBd, gTw, gTh, gPf;
vec2 plane(vec2 uv){
  vec2 p = mix(mix(gC0, gC1, uv.x), mix(gC3, gC2, uv.x), uv.y);
  p.y *= gAy;
  return p;
}
// 破片の面 (回転の前)。zs = +0.5 表 / -0.5 裏。表は縁で厚み 0、中心へ向かって膨らむ (Puff)。裏は膨らまない平らな面
vec3 surf(vec2 uv, float zs){
  vec2 p = plane(uv);
  float bl = pow(max(16.0 * uv.x * (1.0 - uv.x) * uv.y * (1.0 - uv.y), 0.0), 0.45);
  vec3 q = vec3(p * gSz, zs > 0.0 ? gTh * mix(1.0, bl * 2.6, gPf) : 0.0);   // 裏は平ら (厚み・膨らみは表側だけ)
  q.z += gBd * gSz * (p.x * p.x - 0.35) * 0.9;
  float tw = gTw * p.x;
  float ct = cos(tw), st = sin(tw);
  q.yz = vec2(q.y * ct - q.z * st, q.y * st + q.z * ct);
  return q;
}
void main(){
  float id = float(gl_InstanceID) + 1.0;
  vec4 h = h4(id, uSeed), h2 = h4(id, uSeed + 3.0), h3 = h4(id, uSeed + 7.0), h5 = h4(id, uSeed + 11.0), h6 = h4(id, uSeed + 13.0);
  // 形: 単位円に内接する三角 / 四角
  float tri = step(h2.y, 0.55);
  float n = tri > 0.5 ? 3.0 : 4.0;
  vec4 a = (vec4(0.0, 1.0, 2.0, 3.0) + (h3 - 0.5) * 0.8) / n * 6.2831853;
  vec2 c0 = vec2(cos(a.x), sin(a.x)), c1 = vec2(cos(a.y), sin(a.y)), c2 = vec2(cos(a.z), sin(a.z));
  vec2 c3 = tri > 0.5 ? c2 : vec2(cos(a.w), sin(a.w));
  float isSl = step(fract(h2.w * 7.31), uSliver * 0.75);
  float sz = uSize * mix(1.0, 0.3 + 1.4 * h.w * h.w, uSizeVar) * uSwell;
  gC0 = c0; gC1 = c1; gC2 = c2; gC3 = c3;
  gAy = mix(1.0, mix(0.5, 0.12, uSliver), isSl);
  gSz = sz;
  // 反り (弓なり) とねじれ: 向きは破片ごと、強さは Var 0 で一様 (平均の強さ)・1 で破片ごと
  gBd = uBend * (h.z < 0.5 ? -1.0 : 1.0) * mix(0.5, abs(h.z - 0.5) * 2.0, uBendVar);
  gTw = uTwist * (h5.x < 0.5 ? -1.0 : 1.0) * mix(0.75, abs(h5.x - 0.5) * 3.0, uTwistVar);
  gTh = uThick * mix(1.0, 0.2 + 1.8 * h6.x, uThickVar);
  gPf = clamp(uPuff * mix(1.0, 2.0 * h6.y, uPuffVar), 0.0, 1.0);
  vL = plane(aUV.xy);
  vE = min(min(aUV.x, 1.0 - aUV.x), min(aUV.y, 1.0 - aUV.y));
  float k = aUV.z;
  float zs = (k < 1.5) ? 0.5 : -0.5;
  vec3 q = surf(aUV.xy, zs);
  vLP = vec3(vL, zs*gTh/max(sz, 0.001));   // 模様は流れ・回転・反りの前の破片に貼る
  // 法線: 面の式の差分 (三角の先端のように潰れた所は面の向き)
  vec2 ua = clamp(aUV.xy, 0.03, 0.97);
  vec3 du = surf(ua + vec2(0.03, 0.0), zs) - surf(ua - vec2(0.03, 0.0), zs);
  vec3 dv = surf(ua + vec2(0.0, 0.03), zs) - surf(ua - vec2(0.0, 0.03), zs);
  vec3 nq = cross(du, dv);
  nq = dot(nq, nq) > 1e-12 ? normalize(nq) : vec3(0.0, 0.0, 1.0);
  // 回転 (破片ごとの軸まわり)
  vec3 ax = normalize(h5.yzw * 2.0 - 1.0 + vec3(0.001));
  float ang = h2.x * 6.2831853 + uTum * mix(0.8, 0.35 + h2.z * 0.9, uTumVar);
  float ca = cos(ang), sa = sin(ang);
  mat3 rot = mat3(1.0)*ca + mat3(0, ax.z, -ax.y, -ax.z, 0, ax.x, ax.y, -ax.x, 0)*sa
             + outerProduct(ax, ax)*(1.0 - ca);
  vMatRot = uView*rot;
  q = q * ca + cross(ax, q) * sa + ax * dot(ax, q) * (1.0 - ca);
  nq = nq * ca + cross(ax, nq) * sa + ax * dot(ax, nq) * (1.0 - ca);
  // 位置: 箱の中を流れ、端で巻き戻す (端では縮める)
  vec2 f = fract(h.xy + uFlow * mix(1.0, 0.5 + h2.w, uSpeedVar));
  vec2 e = min(f, 1.0 - f);
  float fade = smoothstep(0.0, 0.06, min(e.x, e.y));
  vec3 ctr = vec3((f * 2.0 - 1.0) * uBox.xy, (h3.x * 2.0 - 1.0) * uBox.z);
  vec3 w = uView * (ctr + q * fade);
  vW = w;
  vN = uView * nq;
  vK = k;
  vH = vec4(h.x, h3.y, h5.x, h2.y);
  vSz = sz;
  gl_Position = uVP * vec4(w, 1.0);
}`,
  FS:`#version 300 es
precision highp float;
in vec3 vW;
in vec3 vN;
in vec3 vLP;
flat in mat3 vMatRot;
in float vE;
in vec2 vL;
in float vK;
flat in vec4 vH;
flat in float vSz;
uniform sampler2D uTex0, uTex1, uTex2, uTex3, uTex4, uTex5, uTex6, uTex7;
uniform float uTexA[8];
uniform int uTexN;
uniform vec3 uCam, uAccentCol, uEdgeCol;
uniform float uPhoto, uCrop, uLegacyMetal, uLegacyGloss, uEdge, uAccent;
uniform int uMaterial;
uniform float uT;
${Material.GLSL}
out vec4 o;
vec3 proc(vec2 uv, float s){
  float a = sin(uv.x * 4.0 + 2.0 * sin(uv.y * 3.0 + s * 6.2831853));
  float b = sin(uv.y * 5.0 - 1.5 * sin(uv.x * 2.0 + s * 9.0));
  float l = smoothstep(-0.6, 0.6, a * b + 0.3 * a);
  vec3 c = mix(vec3(0.02, 0.03, 0.08), vec3(0.95, 0.97, 1.0), l);
  c = mix(c, vec3(0.10, 0.25, 0.70), smoothstep(0.3, 0.9, b) * 0.35 * (1.0 - l));
  float st = smoothstep(0.90, 1.0, sin(uv.x * 17.0 + s * 30.0) * 0.5 + 0.5) * step(0.7, s);
  return mix(c, vec3(1.0, 0.10, 0.50), st * 0.8);
}
vec3 photo(int k, vec2 uv){
  uv = abs(fract(uv * 0.5) * 2.0 - 1.0);
  if(k == 1) return texture(uTex1, uv).rgb;
  if(k == 2) return texture(uTex2, uv).rgb;
  if(k == 3) return texture(uTex3, uv).rgb;
  if(k == 4) return texture(uTex4, uv).rgb;
  if(k == 5) return texture(uTex5, uv).rgb;
  if(k == 6) return texture(uTex6, uv).rgb;
  if(k == 7) return texture(uTex7, uv).rgb;
  return texture(uTex0, uv).rgb;
}
void main(){
  vec3 V = normalize(uCam - vW);
  bool wall = vK > 0.5 && vK < 2.5;
  vec3 N = wall ? normalize(cross(dFdx(vW), dFdy(vW))) : normalize(vN);
  if(dot(N, V) < 0.0) N = -N;
  float back = step(2.5, vK);
  vec3 col;
  float flat_ = 0.0;
  float kd = vH.x;
  if(kd < uAccent){ col = uAccentCol; flat_ = 1.0; }
  else if(kd < uAccent + (1.0 - uAccent) * 0.10) col = vec3(0.02, 0.02, 0.04);
  else if(kd < uAccent + (1.0 - uAccent) * 0.17) col = vec3(0.96);
  else {
    vec2 base = vec2(vH.y, vH.z) + back * 0.37;
    vec2 d = vL * vSz * uCrop;
    vec3 pr = proc(base * 3.0 + d * 4.0, vH.w);
    if(uTexN > 0 && uPhoto > 0.0){
      int k = int(vH.w * float(uTexN));
      if(k >= uTexN) k = uTexN - 1;
      vec2 uv = base + d * vec2(1.0 / max(uTexA[k], 0.01), 1.0);
      col = mix(pr, photo(k, uv), uPhoto);
    } else col = pr;
  }
  if(wall) col = mix(col * 0.55, uEdgeCol, clamp(uEdge, 0.0, 1.0));
  else col = mix(col, uEdgeCol, clamp(uEdge, 0.0, 1.0) * 0.8 * smoothstep(0.05, 0.0, vE));
  if(uMaterial == 1){
    vec3 nL = transpose(vMatRot)*N;
    col = mat_shade(N, V, vLP, length(fwidth(vLP)), nL, vMatRot, col*uTint,
                    0.0, 1.0, 1.0, 1.0, 0.0);
    col = mat_grain(col, gl_FragCoord.xy, uT);
  } else {
    vec3 L = normalize(vec3(0.35, 0.55, 0.76));
    float dif = max(dot(N, L), 0.0);
    float mt = uLegacyMetal * (1.0 - 0.7 * flat_);
    if(mt > 0.0){
      vec3 rf = reflect(-V, N);
      vec3 env = proc(rf.xy * 1.6 + vec2(vH.y, vH.z) * 4.0, vH.z * 0.6);
      float hl = 0.5 + 0.5 * sin(vL.y * 180.0 + 3.0 * sin(vL.y * 31.0 + vH.w * 9.0));
      env *= 0.86 + 0.28 * (wall ? 0.5 : hl);
      col = mix(col, col * (0.5 + 0.8 * env) + env * 0.14, mt);
    }
    col *= mix(1.0, 0.45 + 0.75 * dif, uLegacyGloss * (1.0 - 0.5 * flat_));
    col += uLegacyGloss * pow(max(dot(N, normalize(L + V)), 0.0), 40.0) * 0.9 * (1.0 - 0.6 * flat_);
  }
  // MSAA supplies geometric coverage; only the surface opacity comes from Material.
  o = vec4(clamp(col, 0.0, 1.0), uMaterial == 1 ? uOpacity : 1.0);
}`,

  init(gl){
    const p = GL.photoShardsProg;
    if(!p) return;
    this.gl = gl;
    this.initialized = true;
    this.prog = p;
    this.loc = {};
    const nU = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for(let i=0;i<nU;i++){ const a = gl.getActiveUniform(p,i); this.loc[a.name] = gl.getUniformLocation(p,a.name); }
    gl.useProgram(p);
    for(let i = 0; i < this.MAX_TEX; i++) gl.uniform1i(gl.getUniformLocation(p, 'uTex' + i), i);
    this._buildGeo();
    this.ok = true;
    if(typeof ImageMode !== 'undefined' && !(ImageMode.folders || []).length && ImageMode.loadFolderIndex) ImageMode.loadFolderIndex();
  },

  // 写真のフォルダ (ImageMode のフォルダ一覧) から使う画像の URL (最大 8)
  folder(){
    const dir = this.P.photoFolder;
    return (dir && typeof ImageMode !== 'undefined') ? (ImageMode.folders || []).find(f=>f && f.dir === dir) || null : null;
  },
  imageUrl(f, name){
    const i = (f.images || []).indexOf(name);
    return f._urls ? (f._urls[i] || '') : ImageMode.imageURL(f, name);
  },
  _photoUrls(){
    const f = this.folder(); if(!f) return [];
    const names = f.images || [];
    const pick = (Array.isArray(this.P.photoPick) ? this.P.photoPick : []).filter(n=>names.includes(n)).slice(0, this.MAX_TEX);
    let use = pick;
    if(!use.length && names.length){
      const off = Math.round(this.P.seed || 0) % names.length;
      use = [];
      for(let i = 0; i < Math.min(this.MAX_TEX, names.length); i++) use.push(names[(off + i) % names.length]);
    }
    return use.map(n=>this.imageUrl(f, n)).filter(Boolean);
  },
  // 使う画像が替わったら読み直す (読み終わるまで前の写真のまま)
  _syncPhotos(){
    const urls = this._photoUrls(), key = urls.join('|');
    if(key === this._texKey || key === this._loadKey) return;
    this._loadKey = key;
    const gl = this.gl;
    Promise.all(urls.map(url=>new Promise(res=>{
      const img = new Image(); img.crossOrigin = 'anonymous';
      img.onload = ()=>res(img); img.onerror = ()=>res(null); img.src = url;
    }))).then(imgs=>{
      if(this._loadKey !== key) return;
      if(Object.prototype.hasOwnProperty.call(this, 'texs')) this.texs.forEach(t=>gl.deleteTexture(t));   // 分身 (Object.create) は本体の写真を消さない
      this.texs = []; this.texAsp = [];
      for(const img of imgs){
        if(!img) continue;
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindTexture(gl.TEXTURE_2D, null);
        this.texs.push(t); this.texAsp.push(img.naturalWidth/Math.max(1, img.naturalHeight));
      }
      this._texKey = key; this._loadKey = null;
    });
  },

  // 表・裏の格子と、4 辺の側面
  _buildGeo(){
    const gl = this.gl, NU = this.GRID_U, NV = this.GRID_V, V = [], I = [];
    const face = (k)=>{
      const b = V.length/4;
      for(let j = 0; j <= NV; j++) for(let i = 0; i <= NU; i++) V.push(i/NU, j/NV, k, 0);
      for(let j = 0; j < NV; j++) for(let i = 0; i < NU; i++){
        const a = b + j*(NU + 1) + i, c = a + NU + 1;
        I.push(a, a + 1, c, a + 1, c + 1, c);
      }
    };
    face(0); face(3);
    const wall = (n, at)=>{
      const b = V.length/4;
      for(let i = 0; i <= n; i++){ const [u, v] = at(i/n); V.push(u, v, 1, 0, u, v, 2, 0); }
      for(let i = 0; i < n; i++){ const a = b + i*2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    };
    wall(NU, t=>[t, 0]); wall(NU, t=>[t, 1]); wall(NV, t=>[0, t]); wall(NV, t=>[1, t]);
    this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); this.ibo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    this.nIdx = I.length;
  },

  update(){},

  _ensureMSAA(w, h){
    const gl = this.gl;
    GL._touch('PhotoShards.msaa');
    if(this.msaa && this.msaa.w === w && this.msaa.h === h) return this.msaa;
    if(this.msaa){ gl.deleteFramebuffer(this.msaa.fbo); gl.deleteRenderbuffer(this.msaa.col); gl.deleteRenderbuffer(this.msaa.dep); }
    const sup = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
    const samples = sup && sup.length ? Math.min(4, Math.max(...sup)) : 0;
    const fbo = gl.createFramebuffer(), col = gl.createRenderbuffer(), dep = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, col); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, dep); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, col);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dep);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.msaa = { fbo, col, dep, w, h };
    return this.msaa;
  },

  render(opts){
    const gl = this.gl;
    if(!this.initialized || !this.ok || !opts.fbo) return;
    const P = this.P, D = this.PDefaults, w = opts.w, h = opts.h, L = this.loc;
    const dz = (v)=>(typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v;
    const u01 = (v)=>Math.max(0, Math.min(1, dz(v)));
    const col = (k)=>Array.isArray(P[k]) ? P[k] : D[k];
    const opaque = opts.opaque !== false;
    const M = this._ensureMSAA(w, h);
    const bc = col('bgColor');
    gl.bindFramebuffer(gl.FRAMEBUFFER, M.fbo);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true); gl.clearDepth(1);
    gl.clearColor(opaque ? bc[0] : 0, opaque ? bc[1] : 0, opaque ? bc[2] : 0, opaque ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const beatMode = (typeof App !== 'undefined' && App.beatMode === 'beat') && opts.beat != null;
    const clock = (opts.clock != null) ? opts.clock : performance.now()/1000;
    const kick = u01(P.kick);
    let tum = clock*u01(P.tumble)*2.0;
    if(beatMode && kick > 0){
      const b = Math.max(0, opts.beat), fb = b - Math.floor(b), ez = 1 - Math.pow(1 - fb, 4);
      tum += kick*(Math.floor(b) + ez)*0.8;
    }
    const react = (typeof Audio !== 'undefined' && Audio.react) ? Math.max(0, Math.min(1, Audio.react)) : 0;
    const D2R = Math.PI/180, aspect = w/h;
    const persK = 2.0 - 1.6*u01(P.persp);
    const F = 1.6*persK, near = 0.05, far = 80, zoom = Math.max(0.1, P.zoom);
    const camZ = 2.2*persK/zoom;
    const proj = [F/aspect,0,0,0, 0,F,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0];
    const VP = new Float32Array(proj);
    VP[14] += proj[10]*(-camZ); VP[15] += proj[11]*(-camZ);
    const boxZ = 0.25 + 1.6*u01(P.depth), sp = 0.5 + 1.6*u01(P.spread);
    this.depthInfo = { near, far, cam:camZ, R:Math.max(1.0, boxZ + 0.6) };
    const ax = dz(P.tiltX)*D2R, ay = dz(P.tiltY)*D2R + clock*dz(P.camSpin)*0.5;
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
    const R = new Float32Array([cy, sx*sy, -cx*sy,  0, cx, sx,  sy, -sx*cy, cx*cy]);   // Rx(ax)*Ry(ay) (列優先)
    // 流れ: 向き × 速さを時間で積んだ位相 (向き・速さが変わっても位置は飛ばない)。
    // Wind Drift = 向きを Wind を中心にゆっくりうねらせる
    const dt = (this._flowClock == null) ? 0 : Math.max(-0.25, Math.min(0.25, clock - this._flowClock));
    this._flowClock = clock;
    // うねりの位相も時間で積む (Drift Speed を変えても向きが飛ばない)。0.5 = 0.35、0〜1 で 1/4〜4 倍
    const t = this._driftT = (this._driftT || 0) + dt*0.35*Math.pow(4, 2*u01(P.driftSpeed) - 1);
    const wn = (Math.sin(t*0.37) + 0.6*Math.sin(t*0.61 + 1.3) + 0.3*Math.sin(t*1.03 + 2.1))/1.9;
    const wa = (P.wind + 180*u01(P.windDrift)*wn)*D2R;
    const fv = dt*u01(P.speed)*0.25, fx = (this._flowX || 0) + Math.cos(wa)*fv/Math.max(aspect, 0.1), fy = (this._flowY || 0) + Math.sin(wa)*fv;
    this._flowX = fx; this._flowY = fy;

    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(L.uVP, false, (typeof GL !== 'undefined' && GL.osProj) ? GL.osProj(VP) : VP);
    gl.uniformMatrix3fv(L.uView, false, R);
    gl.uniform3f(L.uBox, sp*aspect, sp, boxZ);
    gl.uniform2f(L.uFlow, this._flowX, this._flowY);
    gl.uniform1f(L.uTum, tum);
    gl.uniform1f(L.uSwell, 1 + 0.2*kick*react);
    gl.uniform1f(L.uSeed, Math.round(P.seed || 0)*7.31);
    gl.uniform1f(L.uSize, 0.08 + 0.75*u01(P.size));
    gl.uniform1f(L.uSizeVar, u01(P.sizeVar));
    gl.uniform1f(L.uSliver, u01(P.sliver));
    gl.uniform1f(L.uThick, u01(P.thick)*0.12);
    gl.uniform1f(L.uPuff, u01(P.puff));
    gl.uniform1f(L.uThickVar, u01(P.thickVar));
    gl.uniform1f(L.uPuffVar, u01(P.puffVar));
    gl.uniform1f(L.uBendVar, u01(P.bendVar));
    gl.uniform1f(L.uTwistVar, u01(P.twistVar));
    gl.uniform1f(L.uSpeedVar, u01(P.speedVar));
    gl.uniform1f(L.uTumVar, u01(P.tumbleVar));
    gl.uniform1f(L.uBend, u01(P.bend));
    gl.uniform1f(L.uTwist, u01(P.twist));
    gl.uniform3f(L.uCam, 0, 0, camZ);
    gl.uniform3fv(L.uAccentCol, col('accentColor'));
    gl.uniform3fv(L.uEdgeCol, col('edgeColor'));
    gl.uniform1f(L.uPhoto, u01(P.photo));
    gl.uniform1f(L.uCrop, 0.1 + 1.2*u01(P.crop));
    gl.uniform1f(L.uLegacyMetal, u01(P.metal));
    gl.uniform1f(L.uLegacyGloss, u01(P.gloss));
    gl.uniform1f(L.uEdge, u01(P.edge));
    gl.uniform1f(L.uAccent, u01(P.accent)*0.5);
    // 写真: Photo Folder / Photo Pick の最大 8 枚
    this._syncPhotos();
    const texs = this.texs, nT = Math.min(this.MAX_TEX, texs.length), asp = new Float32Array(8).fill(1);
    for(let i = 0; i < this.MAX_TEX; i++){
      gl.activeTexture(gl.TEXTURE0 + i);
      if(i < nT){ gl.bindTexture(gl.TEXTURE_2D, texs[i]); asp[i] = this.texAsp[i] || 1; }
      else gl.bindTexture(gl.TEXTURE_2D, nT ? texs[0] : null);
    }
    gl.uniform1fv(L['uTexA[0]'], asp);
    gl.uniform1i(L.uTexN, nT);
    gl.uniform1i(L.uMaterial, P.mat >= 0 ? 1 : 0);
    gl.uniform1f(L.uT, clock);
    Material.bind(gl, L, P, {keys:this.MATERIAL.keys, under:opts.under, underUnit:8, w, h, dz});

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.bindVertexArray(this.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.nIdx, gl.UNSIGNED_SHORT, 0, Math.max(1, Math.min(400, Math.round(P.count))));
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0 + 8); gl.bindTexture(gl.TEXTURE_2D, null);
    for(let i = this.MAX_TEX - 1; i >= 0; i--){ gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    const kd = (typeof GL !== 'undefined' && GL.kindKeepsDepth) ? GL.kindKeepsDepth(opts.fbo) : false;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, M.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, opts.fbo);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | (kd ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
};
PhotoShards.PDefaults = JSON.parse(JSON.stringify(PhotoShards.P));
// Params の欄 (ブロック) = SPECS の欄 + 色。欄ごとに Save / Reset / Random
PhotoShards.PARAM_GROUPS = (()=>{
  const g = [];
  for(const s of PhotoShards.SPECS){ let e = g.find(x=>x[0] === s[5]); if(!e) g.push(e = [s[5], []]); e[1].push(s[1]); }
  g.push(['Material', Material.keys(PhotoShards.MATERIAL)]);
  g.push(['Color', PhotoShards.COLORS.map(c=>c[1])]);
  g.unshift(['Photos', ['photoFolder', 'photoPick']]);
  return g;
})();
