'use strict';
/* 3D FX: extrude (表示名 Extrude) — 画面の絵を形に沿って厚みのある立体に押し出し、カメラを少し傾けて見せる (Fx3d.EXTRA.extrude)。
   契約は fx3d.js の EXTRA のコメント参照。前面 = 画面 (z = 0)、厚みの分だけ奥 (-z) へ押し出す。
   形: 紙抜き (3D Target = Object で深度を出す Visual・@matte) や前の 3D 段の出力のように背景が透過のフレームは alpha、
   それ以外は画面の縁の色 (地の色) との差。地の部分は押し出しの奥 (z = -厚み) に床として残る。
   描き方: 全画面 1 パスのレイキャスト。前面に当たればそのまま元の絵、外れたら厚みの中を進んで最初に形へ入った所が側面
   (色 = 縁の色を少し内側から拾い、形の勾配の法線で陰影 × Shade)。k = 0 では厚み 0・正面カメラ = 元画面と画素一致。
   回転: カメラが傾きの角度のまま左右に振れる (beat = 拍ごとに Ease Out で進む / drone = 時計で流れる)。
   ひねり (Twist): 奥へ行くほど断面を画面の中心まわりに回す (らせん状の押し出し)。
   Mode = Depth: 一律の厚みでなく、表示中のシェーダ / Code の深度 (3D Depth と同じもの) に応じて押し出す (高さの地形)。
   深度が無いフレームは形の濃さ (alpha / 地との差) で代用。
   Round (角丸): 前面と側面の境 (形の縁) を丸める。縁までの距離を輪を広げて探し、縁を 4 分円に落とす (Flat のときだけ)。
   Depth・Round のときは前面の近道を使わず、全部をレイの判定で描く。
   Mode = Rock: 縦軸まわりに回るカメラで、表と裏のある塊を見せる。表示中のシェーダで 3 通りに分かれる。
   (A) SDF を持つシェーダ (S035 Flowing Metal) = RockMesh がその形をポリゴンに / 帯の関数を持つシェーダ (S091) = BandMesh の板。
   (B) それ以外 = 映っている形を輪郭の法線方向に膨らませた塊 (_rock)。1) 形を 1/4 解像度に焼く。
   2) Jump Flooding で輪郭までの距離場を作る (画面の端も輪郭)。3) 前と後ろの 2 枚の格子を、輪郭からの距離に対する 4 分円の高さで
   前後へ押し出す (半径 = Depth。半径より内側は平ら。2 枚は輪郭で厚み 0 になって閉じる)。前後で違うゆがみと尾根で不規則な面に、面ごとの法線で角を出し、横向きの面は輪郭の少し内側の色で塗る。
   背景は画面に固定した元の絵で、形の部分だけ量に応じて地 (透過のフレームは透明) へ溶かす = k = 0 で元画面と一致。画面外の形は 3D Overscan の余白の分だけ拾う (自動では広げない: 余白 20% はスロットの描画が約 2 倍になり、重いシェーダで +10ms)。 */
(function(){
const VS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform highp int uSamples;   // 8。ANGLE が色比較ループを巨大展開しないよう uniform 上限
out vec2 vNdc;
flat out vec3 vBg;
void main(){
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vNdc = p;
  gl_Position = vec4(p, 0.0, 1.0);
  // 地の色: 画面の縁 8 点のうち、ほかの点との色の差の合計が最小の点 (縁に字がかかっても地を拾う)
  vec2 pts[8] = vec2[8](vec2(0.02, 0.02), vec2(0.5, 0.02), vec2(0.98, 0.02), vec2(0.02, 0.5),
                        vec2(0.98, 0.5), vec2(0.02, 0.98), vec2(0.5, 0.98), vec2(0.98, 0.98));
  vec3 c[8];
  for(int i = 0; i < uSamples; i++) c[i] = texture(uTex, fx3dSrc(pts[i])).rgb;
  float best = 1e9; vBg = c[0];
  for(int i = 0; i < uSamples; i++){
    float s = 0.0;
    for(int j = 0; j < uSamples; j++) s += length(c[i] - c[j]);
    if(s < best){ best = s; vBg = c[i]; }
  }
}`;
// レイ描画と高さ出力は maskV / hgtD / roundP を同じソースから使う。
const SHAPE = `#version 300 es
precision highp float;
in vec2 vNdc;
flat in vec3 vBg;
uniform sampler2D uTex;
uniform highp int uSamples;
uniform vec3 uEyeU, uXc, uYc, uZc;
vec3 uEye;          // 光線の始点 (main で uEyeU から作る。後ろ (板の裏側) から見るときは板を前後に裏返した位置)
float uZs = 1.0;    // 裏返したとき -1 (光線の z を逆にする)
uniform vec2 uRes;
uniform float uAsp, uT, uShade, uUseAlpha, uSteps, uStepPx, uTwist, uMode, uRound, uRz;
//RELIEF
out vec4 frag;
bool inB(vec2 uv){ return all(greaterThanEqual(uv, -uOvM)) && all(lessThanEqual(uv, 1.0 + uOvM)); }   // 余白の外は形なし (ミラーを押し出さない)
vec4 src(vec2 uv){ return texture(uTex, fx3dSrc(uv)); }
float maskV(vec2 uv){
  if(!inB(uv)) return 0.0;
  vec4 c = src(uv);
  return uUseAlpha > 0.5 ? c.a : clamp((length(c.rgb - vBg) - 0.12) / 0.16, 0.0, 1.0);
}
vec2 uvAt(vec3 d, float t){ return (uEye.xy + d.xy * t) / (2.0 * vec2(uAsp, 1.0)) + 0.5; }
// ひねり: 奥行きの割合 fz に比例して断面を画面の中心まわりに回す (前面 z = 0 は回らない)
float twA(vec3 d, float t){ return uTwist * clamp(-(uEye.z + d.z * t) / max(uT, 1e-5), 0.0, 1.0); }
vec2 rot(vec2 q, float a){ float c = cos(a), s = sin(a); return vec2(c * q.x - s * q.y, s * q.x + c * q.y); }
vec2 tuv(vec3 d, float t){ return rot(uEye.xy + d.xy * t, -twA(d, t)) / (2.0 * vec2(uAsp, 1.0)) + 0.5; }   // 厚みの中の点 → 断面 (元の絵) の uv
// 厚みの中を進む歩数: この画素のレイが前面から奥まで断面上を横に動く長さ (px) を uStepPx ごとに。上限 uSteps
//   (カメラの傾きだけで決めると、傾き 0 でも遠近で見えている画面の端の側面が数枚の層に割れていた)。中点を挟んで、ひねりの弧も拾う
int stepsFor(vec3 d, float t0, float t1){ float tm = 0.5 * (t0 + t1); vec2 a = tuv(d, t0), m = tuv(d, tm), b = tuv(d, t1); float L = length((m - a) * uRes) + length((b - m) * uRes); return int(clamp(ceil(L / uStepPx), 4.0, uSteps)); }
// Depth: 0..1 の高さ (形の外は -1)。シェーダの深度を量 (3D Depth × 表示の割合) で割って 0..1 に戻す。深度が無ければ形の濃さ
float hgtD(vec2 uv){
  float m = maskV(uv);
  if(m < 0.35) return -1.0;
  float sc = uReliefMax > 0.5 ? max(uRelief.x, uRelief.y) : uRelief.x + uRelief.y;
  if(sc <= 0.0) return m;
  // 1 点で読む (vjRelief の 5 点の均しはレイの歩数ぶん重なると重い。地形の細かさは歩幅で決まる)
  float a = uRelief.x > 0.0 ? uRelief.x * texture(uDepthA, vjDepthUv(uv, uDepthOs.xy)).r : 0.0;
  float b = uRelief.y > 0.0 ? uRelief.y * texture(uDepthB, vjDepthUv(uv, uDepthOs.zw)).r : 0.0;
  return clamp((uReliefMax > 0.5 ? max(a, b) : a + b) / sc, 0.0, 1.0);
}
// Round: 縁までの距離 (0 = 縁 → 1 = 角丸の半径より内側) を 4 分円の高さに。
//   半径の 1/4 ずつ輪を広げ、輪の 8 点のどれかが形の外に出た所で止める (外に出た点の割合で輪の間を補う)。細い線は低い丸い尾根になる
const vec2 RDIR[8] = vec2[8](vec2(1.0, 0.0), vec2(0.7071, 0.7071), vec2(0.0, 1.0), vec2(-0.7071, 0.7071),
                             vec2(-1.0, 0.0), vec2(-0.7071, -0.7071), vec2(0.0, -1.0), vec2(0.7071, -0.7071));
float roundP(vec2 uv){
  if(maskV(uv) < 0.35) return 0.0;
  float dd = 1.0;
  for(int i = 1; i <= 4; i++){
    float rr = float(i) * 0.25, o = 0.0;
    vec2 r = rr * uRound / uRes;
    for(int j = 0; j < uSamples; j++) if(maskV(uv + r * RDIR[j]) < 0.35) o += 1.0;
    if(o > 0.0){ dd = rr - 0.25 * o / 8.0; break; }
  }
  float s = clamp(dd, 0.0, 1.0);
  return sqrt(1.0 - (1.0 - s) * (1.0 - s));
}
`;
const HEIGHT_FS = SHAPE + `
void main(){
  vec2 uv = fx3dAB(vNdc * 0.5 + 0.5);
  float C = maskV(uv), H = uT * C;
  if(uMode > 0.5) H = uT * max(hgtD(uv), 0.0);
  else if(uRz > 0.0) H = C >= 0.35 ? uT - uRz * (1.0 - roundP(uv)) : 0.0;
  // 最大厚み 0.5 を既存 relief の最大 0.3 に合わせる。k / Depth / Pop は uT に含む。
  frag = vec4(0.6 * H, C, 0.0, 1.0);
}`;
// Rock (B): 形を焼くパス (絵の範囲 = 余白込みの各点が形の中か。深度があれば高さも少し効かせる)
const BAKE_FS = SHAPE + `
void main(){
  float h = hgtD(fx3dAB(vNdc * 0.5 + 0.5));
  frag = vec4(h >= 0.0 ? 0.75 + 0.25 * h : 0.0, 0.0, 0.0, 1.0);
}`;
// Rock (B): 背景 = 画面に固定した元の絵。形の部分は uFade で地 (透過のフレームは透明) へ溶かす
const ROCKBG_FS = SHAPE + `
uniform float uFade;
void main(){
  vec2 uv = vNdc * 0.5 + 0.5;
  vec4 s = src(uv);
  float g = uFade * smoothstep(0.2, 0.5, maskV(uv));
  frag = uUseAlpha > 0.5 ? s * (1.0 - g) : vec4(mix(s.rgb, vBg, g), 1.0);
}`;
// Rock (B): 焼いた形から、輪郭までの距離場を Jump Flooding で作る (1/4 解像度)。
//   種 = 形の内側で外に接する画素 (その画素の座標)。歩幅を半分ずつにしながら近傍 9 点の種のうち最も近いものを取る。
//   最後に符号付きの距離 (画素。内側 +、外側 -) にする。画面の端は形の外とみなす (画面いっぱいの絵も縁から膨らむ)
const JFA_VS = `#version 300 es
void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;
const JFA_IN = `#version 300 es
precision highp float;
out vec4 frag;
bool outOf(ivec2 q, ivec2 n){ return any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, n)); }
bool inside(sampler2D m, ivec2 q, ivec2 n){ return !outOf(q, n) && texelFetch(m, q, 0).r > 0.5; }
`;
const JFA_SEED_FS = JFA_IN + `
uniform sampler2D uMask;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), n = textureSize(uMask, 0);
  bool b = inside(uMask, p, n) && !(inside(uMask, p + ivec2(1, 0), n) && inside(uMask, p - ivec2(1, 0), n)
                                  && inside(uMask, p + ivec2(0, 1), n) && inside(uMask, p - ivec2(0, 1), n));
  frag = b ? vec4(vec2(p), 0.0, 1.0) : vec4(-1.0);
}`;
const JFA_STEP_FS = JFA_IN + `
uniform sampler2D uSeed;
uniform int uStep;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), n = textureSize(uSeed, 0);
  vec2 best = vec2(-1.0); float bd = 1e20;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    ivec2 q = p + ivec2(i, j) * uStep;
    if(outOf(q, n)) continue;
    vec2 s = texelFetch(uSeed, q, 0).xy;
    if(s.x < 0.0) continue;
    vec2 d = s - vec2(p); float dd = dot(d, d);
    if(dd < bd){ bd = dd; best = s; }
  }
  frag = vec4(best, 0.0, 1.0);
}`;
const JFA_DIST_FS = JFA_IN + `
uniform sampler2D uSeed, uMask;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy), n = textureSize(uSeed, 0);
  vec2 s = texelFetch(uSeed, p, 0).xy;
  float d = s.x < 0.0 ? 1e3 : length(s - vec2(p));
  frag = vec4(inside(uMask, p, n) ? d + 0.5 : -(d + 0.5), 0.0, 0.0, 1.0);
}`;
// Solid (B) の膨らみの半径 (画面の高さ = 2)。輪郭からこの距離までが 4 分円で丸く、その内側は平ら
const solidR = dep=>0.08 + 0.9 * dep;
// Solid (B) を Build で後段へ渡す高さ: 距離場の 4 分円 (前の面だけ。半径で割って 0..1 にし、Flat / Depth と同じ最大の高さに合わせる)
const SOLIDH_FS = SHAPE + `
uniform sampler2D uDist;
uniform float uR, uWpt, uHs;
void main(){
  vec2 tc = vNdc * 0.5 + 0.5;
  float C = maskV(fx3dAB(tc));
  float d = clamp(texture(uDist, tc).r * uWpt, 0.0, uR);
  frag = vec4(uHs * sqrt(max(d * (2.0 * uR - d), 0.0)) / uR, C, 0.0, 1.0);
}`;
// Rock (B) の岩のメッシュ: 前 (side = +1) と後ろ (-1) の 2 枚の格子 (GX × GY マス)。頂点は gl_VertexID から作る
const GX = 160, GY = 90, PER_SHEET = GX * GY * 6;
const ROCK_VS = `#version 300 es
precision highp float;
uniform sampler2D uDist;
uniform mat4 uView, uProj;
uniform float uAsp, uT, uR, uWpt;
out vec2 vUv;
out vec3 vW;
out float vIn;
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  int id = gl_VertexID, sheet = id / ${PER_SHEET}, r = id - sheet * ${PER_SHEET};
  int quad = r / 6, c = r - quad * 6;
  int iy = quad / ${GX}, ix = quad - iy * ${GX};
  vec2 ab = (c == 0 || c == 3) ? vec2(0.0) : (c == 1) ? vec2(1.0, 0.0) : (c == 2 || c == 4) ? vec2(1.0, 1.0) : vec2(0.0, 1.0);
  if(sheet == 1) ab = (c == 1) ? vec2(1.0, 1.0) : (c == 2) ? vec2(1.0, 0.0) : (c == 4) ? vec2(0.0, 1.0) : (c == 5) ? vec2(1.0, 1.0) : ab;   // 後ろの面は巻き順を逆に
  vec2 tc = (vec2(float(ix), float(iy)) + ab) / vec2(${GX}.0, ${GY}.0);   // 焼いた画像の座標 (余白込みの範囲 0..1)
  float side = sheet == 0 ? 1.0 : -1.0;
  // 輪郭の法線方向に膨らませる: 輪郭からの距離 d に対して半径 uR の 4 分円 (d >= uR は平ら)。輪郭で厚み 0、壁は垂直に立つ
  vIn = texture(uDist, tc).r;                                                // 輪郭までの符号付きの距離 (焼いた画像の画素)
  float d = vIn * uWpt, dd = min(d, uR);
  float h = d > 0.0 ? sqrt(max(dd * (2.0 * uR - dd), 0.0)) : d * 4.0;     // 外側の頂点は負の厚み = マスの補間でも輪郭でちょうど 0 になって前後の 2 枚が閉じる
  float g = vn(tc * 4.0 + side * 3.1);                                       // 前と後ろで違うゆがみ (左右非対称な塊)
  float ridge = 1.0 - abs(vn(tc * 11.0 + side * 7.3) - 0.5) * 2.0;           // 尾根 (ごつごつした面と角)
  float th = h * (0.85 + 0.3 * g) * (0.95 + 0.1 * ridge);
  vUv = fx3dAB(tc);                                                          // 画面の座標 (余白込み)
  vec3 P = vec3((vUv * 2.0 - 1.0) * vec2(uAsp, 1.0), side * uT * th);
  vW = P;
  gl_Position = uProj * uView * vec4(P, 1.0);
}`;
const ROCK_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vW;
in float vIn;
uniform sampler2D uTex, uThick;
uniform vec3 uEye;
uniform float uAsp, uShade, uUseAlpha;
uniform vec2 uRes;
out vec4 frag;
vec3 colAt(vec2 uv){ vec4 c = texture(uTex, fx3dSrc(clamp(uv, -uOvM, 1.0 + uOvM))); return uUseAlpha > 0.5 ? c.rgb / max(c.a, 1e-3) : c.rgb; }
float shapeAt(vec2 uv){ return texture(uThick, (uv + uOvM) / (1.0 + 2.0 * uOvM)).r; }
// 横向きの面の色: 面の外向き (画面上) と逆へ、輪郭から 6〜18px 内側を 3 点平均 (奥行きで色が流れる縞と、輪郭の暗い縁取りを拾わない)
vec3 sideCol(vec3 n){
  vec2 d = vec2(n.x / uAsp, n.y);
  if(dot(d, d) < 1e-8) return colAt(vUv);
  d = normalize(d) / uRes;
  vec3 c = vec3(0.0); float w = 0.0;
  for(int i = 0; i < 3; i++){ vec2 q = vUv - d * (6.0 + 6.0 * float(i)); float m = step(0.35, shapeAt(q)); c += colAt(q) * m; w += m; }
  return w > 0.0 ? c / w : colAt(vUv);
}
void main(){
  if(vIn < -0.3) discard;   // 形の外は描かない。輪郭 (0) より少し外まで描き、前後の 2 枚を交差させて継ぎ目の隙間を埋める
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));                            // 面ごとの法線 (角ばった面)
  vec3 V = normalize(uEye - vW);
  if(dot(n, V) < 0.0) n = -n;
  // 正面向きの面は元の絵、横向きの面は奥行きを絵の横 / 縦に読み替える (トライプラナー)
  vec3 a = abs(n); a = a * a * a * a; a /= a.x + a.y + a.z + 1e-5;
  vec3 col = a.z > 0.999 ? colAt(vUv) : colAt(vUv) * a.z + sideCol(n) * (a.x + a.y);
  vec3 L = normalize(vec3(-0.45, 0.8, vW.z >= 0.0 ? 0.45 : -0.45));          // 裏側は反対側から照らす (真っ黒にならない)
  float lit = clamp(0.35 + 0.85 * max(dot(n, L), 0.0), 0.25, 1.3);
  float spec = pow(max(dot(reflect(-L, n), V), 0.0), 20.0) * 0.3;
  frag = vec4(mix(col, col * lit + spec, uShade), 1.0);
}`;
const FS = SHAPE + `
float gT = -1.0;   // 物体に当たった所の視点からの距離 (-1 = 当たらない)。仕上げ段の深度 (VJ_FDEPTH) だけが使う
#ifdef VJ_FDEPTH
uniform vec2 uProjCD;
#endif
// 前面からの奥行き z の所で、断面 uv が中身か (Depth / Round 用)
float zIn(vec3 d, float t){ return -(uEye.z + d.z * t); }
bool solidAt(vec3 d, float t){
  vec2 uv = tuv(d, t); float z = zIn(d, t);
  if(uMode > 0.5){ float h = hgtD(uv); return h >= 0.0 && z >= uT * (1.0 - h) - 1e-6; }
  if(maskV(uv) < 0.35) return false;
  return z >= uRz || z >= uRz * (1.0 - roundP(uv)) - 1e-6;
}
// 面の奥行き (前面からの深さ)。Depth = 高さの地形 / Round = 縁の丸み
float surfH(vec2 uv){ return uMode > 0.5 ? uT * (1.0 - max(hgtD(uv), 0.0)) : uRz * (1.0 - roundP(uv)); }
// 側面の色と向き: 輪郭のにじみ (地の色・縁取り) を拾うと、その色が奥へ伸びて縞 = 紙を重ねた層に見える。
//   輪郭から 3〜7px 内側を 3 点平均で拾い、向きも広めの幅の勾配で取る (厚み 0 付近は従来どおりその場の色 = 元画面と一致)
vec2 sideN(vec2 uvH){
  vec2 e = 3.0 / uRes;
  vec2 g = vec2(maskV(uvH + vec2(e.x, 0.0)) - maskV(uvH - vec2(e.x, 0.0)), maskV(uvH + vec2(0.0, e.y)) - maskV(uvH - vec2(0.0, e.y)));
  return dot(g, g) > 1e-8 ? -normalize(g) : vec2(0.0);
}
vec4 sideCol(vec2 uvH, vec2 n2){
  vec2 st = n2 / uRes * min(1.0, uT / 0.02);
  vec4 c = vec4(0.0); float w = 0.0;
  for(int i = 0; i < 3; i++){                 // 細い線では内側の点が反対側の地へ抜けるので、形の中の点だけを使う
    vec2 q = uvH - st * (3.0 + 2.0 * float(i));
    float m = step(0.5, maskV(q));
    c += src(q) * m; w += m;
  }
  return w > 0.0 ? c / w : src(uvH - st);
}
// Depth / Round: 前面も含めてレイで判定する
vec4 shapedMain(vec3 d, float t0, float t1, vec2 uv0){
  int N = stepsFor(d, t0, t1);
  float dt = (t1 - t0) / float(N), ta = t0, tb = -1.0;
  if(solidAt(d, t0)) tb = t0;
  else for(int i = 1; i <= N; i++){
    float t = t0 + dt * float(i);
    if(solidAt(d, t)){ tb = t; break; }
    ta = t;
  }
  if(tb < 0.0){
    if(uUseAlpha < 0.5){ vec2 uv1 = uvAt(d, t1); return inB(uv1) ? vec4(src(uv1).rgb, 1.0) : vec4(0.0); }
    if(inB(uv0) && src(uv0).a > 0.5) gT = t0;   // 仕上げ段の深度: 厚み 0 付近は前面 (z = 0) が物体
    return (inB(uv0) ? src(uv0) : vec4(0.0)) * (1.0 - smoothstep(0.0, 0.02, uT));   // 厚み 0 付近は形の縁のにじみも元のまま
  }
  if(tb > t0) for(int j = 0; j < 5; j++){ float tm = 0.5 * (ta + tb); if(solidAt(d, tm)) tb = tm; else ta = tm; }
  gT = tb;
  vec2 uvH = tuv(d, tb), e = 1.5 / uRes;
  float z = zIn(d, tb), sh = uShade * min(1.0, uT / 0.02);
  vec4 c; vec3 nW;
  if(uMode < 0.5 && z >= uRz - 1e-5 && uRz < uT){
    // 角丸より奥 = 側面 (Flat と同じ: 縁の色を少し内側から拾い、形の勾配の法線)
    vec2 n2 = sideN(uvH);
    c = sideCol(uvH, n2);
    nW = vec3(rot(normalize(vec2(n2.x / uAsp, n2.y) + 1e-6), twA(d, tb)), 1e-3);
  } else {
    // 面 (前面・角丸・深度の地形): 色は縁の近くなら少し内側から拾う (輪郭のにじみに地の色が混ざるため)、法線は面の奥行きの勾配
    vec2 gm = vec2(maskV(uvH + vec2(e.x, 0.0)) - maskV(uvH - vec2(e.x, 0.0)), maskV(uvH + vec2(0.0, e.y)) - maskV(uvH - vec2(0.0, e.y)));
    c = src(uvH + (dot(gm, gm) > 1e-8 ? normalize(gm) : vec2(0.0)) * e * 1.5 * min(1.0, uT / 0.02));
    vec2 g = vec2(surfH(uvH + vec2(e.x, 0.0)) - surfH(uvH - vec2(e.x, 0.0)), surfH(uvH + vec2(0.0, e.y)) - surfH(uvH - vec2(0.0, e.y)));
    g /= 2.0 * e * 2.0 * vec2(uAsp, 1.0);                                        // uv → 画面の座標 (高さ 2)
    nW = vec3(rot(g, twA(d, tb)), 1.0);
  }
  vec3 col = uUseAlpha > 0.5 ? c.rgb / max(c.a, 1e-3) : c.rgb;
  vec3 L = normalize(vec3(-0.45, 0.8, 0.4));
  float lit = clamp(dot(normalize(nW), L) / L.z, 0.25, 1.35);                    // 正面向きの面 = 1 (厚み 0 で元の色)
  return vec4(col * mix(1.0, lit, sh), 1.0);
}
void mainRay(){
  vec3 d = normalize(uXc * (vNdc.x * uAsp / 1.35) + uYc * (vNdc.y / 1.35) - uZc);
  d.z *= uZs;
  float t0 = -uEye.z / min(d.z, -1e-4), t1 = (-uT - uEye.z) / min(d.z, -1e-4);
  vec2 uv0 = uvAt(d, t0);
  if(uMode > 0.5 || uRz > 0.0){ frag = shapedMain(d, t0, t1, uv0); return; }
  vec4 s0 = inB(uv0) ? src(uv0) : vec4(0.0);
  float m0 = maskV(uv0);
  float w = 0.5 * fwidth(m0) + 1e-4;
  // 前面: 透過のフレームは元の絵 (前乗算) そのもの、地との差で取るフレームは形の被覆
  vec4 F; float cov;
  if(uUseAlpha > 0.5){ F = s0; cov = s0.a; }
  else { cov = smoothstep(0.5 - 2.0 * w, 0.5, m0); F = vec4(s0.rgb, 1.0) * cov; }   // 0.5 以上は全部前面 (側面の判定 >= 0.5 と揃え、厚み 0 で元画面と一致)
  if(cov > 0.5) gT = t0;
  vec4 B = vec4(0.0);
  if(cov < 0.999){
    // 厚みの中を奥へ進み、最初に形へ入った所 = 側面
    int N = stepsFor(d, t0, t1);
    float dt = (t1 - t0) / float(N), ta = t0, tb = -1.0;
    for(int i = 1; i <= N; i++){
      float t = t0 + dt * float(i);
      if(maskV(tuv(d, t)) >= 0.35){ tb = t; break; }   // 0.5 より低め: 1px の細い線も途切れずに壁になる
      ta = t;
    }
    if(tb > 0.0){
      for(int j = 0; j < 5; j++){ float tm = 0.5 * (ta + tb); if(maskV(tuv(d, tm)) >= 0.35) tb = tm; else ta = tm; }
      if(cov <= 0.5) gT = tb;
      vec2 uvH = tuv(d, tb), e = 1.5 / uRes;
      vec2 n2 = sideN(uvH);                                                      // 形の外向き
      vec4 c = sideCol(uvH, n2);                                                 // 縁の色を内側から拾う (厚み 0 付近はその場の色 = 元画面と一致)
      vec3 col = uUseAlpha > 0.5 ? c.rgb / max(c.a, 1e-3) : c.rgb;
      vec3 N = normalize(vec3(rot(normalize(vec2(n2.x / uAsp, n2.y) + 1e-6), twA(d, tb)), 1e-3));   // 断面の法線をひねりの分だけ回す
      float lit = max(dot(N, normalize(vec3(-0.45, 0.8, 0.4))), 0.0);
      float fz = clamp(-(uEye.z + d.z * tb) / max(uT, 1e-5), 0.0, 1.0);          // 奥行きの割合 (奥ほど暗く)
      B = vec4(col * mix(1.0, 0.25 + 0.6 * lit * (1.0 - 0.35 * fz), uShade * min(1.0, uT / 0.02)), 1.0);   // 厚み 0 付近は陰影なし (縁の画素が元の色のまま)
    } else if(uUseAlpha < 0.5){
      vec2 uv1 = uvAt(d, t1);                                                    // 地は奥に床として残る
      if(inB(uv1)) B = vec4(src(uv1).rgb, 1.0);
    }
  }
  frag = F + B * (1.0 - cov);
}
void main(){
#ifdef VJ_FDEPTH
  gl_FragDepth = 1.0;
#endif
  // Camera Orbit で板の裏側へ回ったら、板 (z = 0〜-T) を前後に裏返して手前から見る形で解く (当たるまでの距離 t は変わらない)
  uEye = uEyeU;
  if(uEye.z < -0.5 * uT){ uEye.z = -uT - uEye.z; uZs = -1.0; }
  mainRay();
#ifdef VJ_FDEPTH
  if(gT >= 0.0){   // 3D 仕上げ段: 物体に当たった所の深度 (視点からの距離 → 投影の深度)
    vec3 dv = normalize(uXc * (vNdc.x * uAsp / 1.35) + uYc * (vNdc.y / 1.35) - uZc);
    float zv = max(-gT * dot(dv, uZc), 1e-4);
    gl_FragDepth = clamp(0.5 * (-uProjCD.x + uProjCD.y / zv) + 0.5, 0.0, 1.0);
  }
#endif
}`;
const U = {};
function uloc(gl, p, n){ const m = U[n] || (U[n] = new WeakMap()); let l = m.get(p); if(l === undefined){ l = gl.getUniformLocation(p, n); m.set(p, l); } return l; }
const num = (v, d)=>{ v = +v; return isFinite(v) ? v : d; };

Fx3d.EXTRA.extrude = {
  ov: true,
  programs(gl, o = {}){
    let fd = !o.heightOnly && (o.finishDepth ?? Fx3d.finishDepth);   // 3D 仕上げ段が深度を使うフレームだけ、物体の深度も gl_FragDepth で T の深度へ書く別プログラム
    const normal = ()=>Fx3d.prog(gl, 'extrude', VS, this._fs || (this._fs = FS.replace('//RELIEF', GL.reliefGLSL())));   // 深度 (vjRelief) は FS で読む
    let pr;
    if(o.heightOnly && o.post && o.post.fx3dExtrudeMode === 'rock' && !this._rockPick(o.post)) return this._solidHeightPrograms(gl);
    if(o.heightOnly) pr = Fx3d.prog(gl, 'extrudeHeight', VS, this._hfs || (this._hfs = HEIGHT_FS.replace('//RELIEF', GL.reliefGLSL())));
    else {
      if(fd) pr = Fx3d.prog(gl, 'extrudeDepth', VS, this._fsd || (this._fsd = FS.replace('#version 300 es', '#version 300 es\n#define VJ_FDEPTH 1').replace('//RELIEF', GL.reliefGLSL())));
      if(!pr){ fd = false; pr = normal(); }   // 深度版がリンクできなくても物体は消さない (仕上げだけ Extrude の分が掛からない)
    }
    const p = { pr, fd };
    if(pr && !o.heightOnly && o.post && o.post.fx3dExtrudeMode === 'rock'){
      // ホバー中は本番スロットの専用メッシュキャッシュを入れ替えない。
      if(o.preview) return p;
      const pk = this._rockPick(o.post);
      if(!pk) Object.assign(p, this._rockPrograms(gl));
      else {
        if(!pk.bands) p.gp = this._bgProgram(gl);
        const mesh = (pk.bands ? BandMesh : RockMesh)._progs(gl, pk.sl);
        if(!mesh.links.ready()) p.mesh = Fx3d.PENDING;
      }
    }
    return p;
  },
  render(gl, o){
    const programs = this.programs(gl, o), { pr, fd } = programs;
    if(Object.values(programs).includes(Fx3d.PENDING)) return Fx3d.PENDING;
    if(programs.hp) return this._solidHeight(gl, o, programs);
    if(!pr) return false;
    const H = o.heightOnly ? GL._fx3dHeightTarget(o.w, o.h) : null;
    if(H){ H.valid = false; if(!H.ready) return false; }
    const post = o.post || {}, asp = o.asp, k = o.k, t = o.clock || 0;
    const dep = o.dz(num(post.fx3dExtrudeDepth, 0.5)), tilt = o.dz(num(post.fx3dExtrudeTilt, 0.5));
    const spin = o.dz(num(post.fx3dExtrudeSpin, 0.3)), shade = o.dz(num(post.fx3dExtrudeShade, 0.5));
    const tw = k * o.dz(num(post.fx3dExtrudeTwist, 0)) * Math.PI / 2;   // ひねり (厚み全体で最大 ±90°)
    if(!o.heightOnly && post.fx3dExtrudeMode === 'rock'){
      // Rock: SDF を持つシェーダ (S035) はその形をポリゴンに、帯の関数を持つシェーダ (S091) は帯を厚みのある板に。どちらでもなければ映っている形から岩を組む (B)
      const pk = this._rockPick(post);
      const rock = pk ? this._rockMesh(gl, o, post, k, t, pk.sl, pk.bands) : this._rock(gl, o, post, k, t);
      if(rock === Fx3d.PENDING) return rock;
      if(rock) return true;
    }
    const T = k * (0.03 + 0.47 * dep) * Fx3d.popAt('extrude', 0);   // 厚み (画面の高さ = 2)。3D Pop で弾んで出る
    const mode = (post.fx3dExtrudeMode === 'depth' || post.fx3dExtrudeMode === 'rock') ? 1 : 0;
    const rPx = mode ? 0 : o.dz(num(post.fx3dExtrudeRound, 0)) * 24 * (o.h / 1080);   // 角丸の半径 (px。1080p で最大 24px)
    const Rz = Math.min(T, rPx / (o.h / 2));                                          // 角丸の深さ (画面の座標。厚みを超えない)
    let ph;
    if(o.beatMode){ const b = o.beat || 0, f = b - Math.floor(b), y = 1 - f; ph = (Math.floor(b) + 1 - y * y * y) * spin * Math.PI / 2; }
    else ph = t * spin * 1.2;
    const tl = k * tilt * 0.75;   // 傾き (全開で約 43°)
    const az = tl * Math.sin(ph + 0.8), el = tl * (0.45 + 0.25 * Math.cos(ph * 0.7));
    const cam = o.heightOnly ? null : Fx3d.camera(asp, az, el, 1.35 + 0.3 * k * tilt);
    // 厚みの中を進む歩数は画素ごとにシェーダで決める (stepsFor)。ここは歩幅と上限だけ。Depth は地形がなめらかなので歩幅 2px (+ 二分探索)
    const stepPx = mode ? 2 : 1, steps = mode ? 160 : 256;
    gl.bindFramebuffer(gl.FRAMEBUFFER, H ? H.fbo : o.fbo);
    gl.viewport(0, 0, o.w, o.h);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if(fd){ gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.clearDepth(1); }   // gl_FragDepth を T の深度へ書くだけ (描画順の判定には使わない)
    else gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(fd ? gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT);
    gl.useProgram(pr);
    if(!GL._emptyVAO) GL._emptyVAO = gl.createVertexArray();
    gl.bindVertexArray(GL._emptyVAO);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, o.srcTex);
    gl.uniform1i(uloc(gl, pr, 'uTex'), 0);
    gl.uniform1i(uloc(gl, pr, 'uSamples'), 8);
    if(cam){
      const v = cam.view;
      gl.uniform3fv(uloc(gl, pr, 'uEyeU'), cam.eye);
      gl.uniform3f(uloc(gl, pr, 'uXc'), v[0], v[4], v[8]);
      gl.uniform3f(uloc(gl, pr, 'uYc'), v[1], v[5], v[9]);
      gl.uniform3f(uloc(gl, pr, 'uZc'), v[2], v[6], v[10]);
      if(fd) gl.uniform2f(uloc(gl, pr, 'uProjCD'), cam.proj[10], cam.proj[14]);
    }
    gl.uniform2f(uloc(gl, pr, 'uRes'), o.w, o.h);
    gl.uniform1f(uloc(gl, pr, 'uAsp'), asp);
    gl.uniform1f(uloc(gl, pr, 'uT'), T);
    gl.uniform1f(uloc(gl, pr, 'uShade'), shade);
    gl.uniform1f(uloc(gl, pr, 'uTwist'), tw);
    gl.uniform1f(uloc(gl, pr, 'uMode'), mode);
    gl.uniform1f(uloc(gl, pr, 'uRound'), rPx);
    gl.uniform1f(uloc(gl, pr, 'uRz'), Rz);
    // 背景が透過で来るフレーム (紙抜き / 前の 3D 段が描いた) は alpha で形を取る
    gl.uniform1f(uloc(gl, pr, 'uUseAlpha'), (GL._matte || GL._fx3dBgNeed) ? 1 : 0);
    gl.uniform1f(uloc(gl, pr, 'uSteps'), steps);
    gl.uniform1f(uloc(gl, pr, 'uStepPx'), stepPx);
    Fx3d.ovUniforms(gl, pr, o);
    Fx3d.reliefUniforms(gl, pr);   // 表示中のシェーダの深度 (Depth で使う)
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if(fd) gl.depthFunc(gl.LESS);   // ALWAYS を後の描画 (Slicer など既定の LESS に頼るエンジン) へ持ち越さない
    gl.bindVertexArray(null);
    if(H){
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // メッシュのセル幅に応じて読む mip を作る。素材の unit 0 は元のままに戻す。
      gl.activeTexture(gl.TEXTURE0 + 11);
      gl.bindTexture(gl.TEXTURE_2D, H.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE0);
      H.os = (o.ovM || [0, 0]).map(v=>2 * v);
      H.frame = GL.frame;
      H.valid = true;
    }
    return true;
  },
  // Rock で使うスロット: 見えているスロットを優先し (A → B。3D Slot で指定があればそのスロットだけ)、見えていないスロットのシェーダは使わない。
  //   SDF (RockMesh) か帯 (BandMesh) を持つスロットがあれば { sl, bands }、無ければ null (= 形から岩を組む)
  _rockPick(post){
    if(typeof RockMesh === 'undefined' || !GL.slots) return null;
    const keys = post.fx3dSlot === 'A' ? ['A'] : post.fx3dSlot === 'B' ? ['B'] : ['A', 'B'];
    const cf = Math.max(0, Math.min(1, App.crossfade != null ? +App.crossfade : 0));
    const bNone = !GL.slots.B || GL.slots.B.kind === 'none' || App.slotVisibleAmount('B') <= 0;   // B が無ければ Crossfade = 1 (既定) でも A が見えている
    const seen = k=> App.slotVisibleAmount(k) > 0 && (keys.length === 1 || (k === 'A' ? (cf < 0.999 || bNone) : cf > 0.001));
    for(const sk of keys.filter(seen).sort((a, b)=> (a === 'B' ? cf : 1 - cf) > (b === 'B' ? cf : 1 - cf) ? -1 : 1)){
      const sl = GL.slots[sk];
      if(RockMesh.supports(sl)) return { sl, bands:false };
      if(typeof BandMesh !== 'undefined' && BandMesh.supports(sl)) return { sl, bands:true };
    }
    return null;
  },
  _rockPrograms(gl){
    const rel = s=>s.replace('//RELIEF', GL.reliefGLSL());
    const bp = Fx3d.prog(gl, 'extrudeRockBake', VS, this._bfs || (this._bfs = rel(BAKE_FS)));
    const gp = this._bgProgram(gl);
    const rp = Fx3d.prog(gl, 'extrudeRock', ROCK_VS, ROCK_FS);
    const js = Fx3d.prog(gl, 'extrudeRockJfaSeed', JFA_VS, JFA_SEED_FS);
    const jt = Fx3d.prog(gl, 'extrudeRockJfaStep', JFA_VS, JFA_STEP_FS);
    const jd = Fx3d.prog(gl, 'extrudeRockJfaDist', JFA_VS, JFA_DIST_FS);
    return { bp, gp, rp, js, jt, jd };
  },
  _solidHeightPrograms(gl){
    const { bp, js, jt, jd } = this._rockPrograms(gl);
    const hp = Fx3d.prog(gl, 'extrudeSolidHeight', VS, this._sfs || (this._sfs = SOLIDH_FS.replace('//RELIEF', GL.reliefGLSL())));
    return { pr: hp, hp, bp, js, jt, jd };
  },
  // Solid (B) の Build: 輪郭の法線方向の膨らみを高さ (H) として後段の 3D FX へ渡す (色は元のまま)
  _solidHeight(gl, o, progs){
    if(Object.values(progs).some(p=>!p)) return false;
    const H = GL._fx3dHeightTarget(o.w, o.h);
    H.valid = false;
    if(!H.ready) return false;
    const post = o.post || {}, useA = (GL._matte || GL._fx3dBgNeed) ? 1 : 0;
    const dep = o.dz(num(post.fx3dExtrudeDepth, 0.5));
    const { jf, wpt } = this._solidField(gl, o, progs, useA);
    gl.bindFramebuffer(gl.FRAMEBUFFER, H.fbo);
    gl.viewport(0, 0, o.w, o.h);
    this._shapeUni(gl, progs.hp, o, useA);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, jf.d.tex);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.srcTex);
    gl.uniform1i(uloc(gl, progs.hp, 'uDist'), 2);
    gl.uniform1f(uloc(gl, progs.hp, 'uR'), solidR(dep));
    gl.uniform1f(uloc(gl, progs.hp, 'uWpt'), wpt);
    gl.uniform1f(uloc(gl, progs.hp, 'uHs'), 0.6 * o.k * (0.03 + 0.47 * dep) * Fx3d.popAt('extrude', 0));   // Flat / Depth の高さと同じ最大 (0.6 × 厚み)
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0 + 11);
    gl.bindTexture(gl.TEXTURE_2D, H.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    H.os = (o.ovM || [0, 0]).map(v=>2 * v);
    H.frame = GL.frame;
    H.valid = true;
    return true;
  },
  _bgProgram(gl){ return Fx3d.prog(gl, 'extrudeRockBg', VS, this._gfs || (this._gfs = ROCKBG_FS.replace('//RELIEF', GL.reliefGLSL()))); },
  // Rock (B): 形を焼いてミップを作り、前後 2 枚の格子を塊の幅に比例した厚みで押し出した岩のメッシュを描く
  // 焼き・距離場・Solid の高さで共通の形のパスの uniform
  _shapeUni(gl, pr, o, useA){
    gl.useProgram(pr);
    gl.uniform1i(uloc(gl, pr, 'uTex'), 0);
    gl.uniform1i(uloc(gl, pr, 'uSamples'), 8);
    gl.uniform2f(uloc(gl, pr, 'uRes'), o.w, o.h);
    gl.uniform1f(uloc(gl, pr, 'uAsp'), o.asp);
    gl.uniform1f(uloc(gl, pr, 'uMode'), 1);
    gl.uniform1f(uloc(gl, pr, 'uUseAlpha'), useA);
    Fx3d.ovUniforms(gl, pr, o);
    Fx3d.reliefUniforms(gl, pr);
  },
  // Solid (B): 形を 1/4 解像度に焼き、輪郭までの距離場を作る。単体の描画 (_rock) と Build の高さ (_solidHeight) が共有
  _solidField(gl, o, progs, useA){
    const { bp, js, jt, jd } = progs;
    if(!GL._emptyVAO) GL._emptyVAO = gl.createVertexArray();
    const shapeUni = pr=>this._shapeUni(gl, pr, o, useA);
    // 1) 形を 1/4 解像度に焼く (余白込み) → ミップ
    const tw = Math.max(16, Math.ceil(o.w / 4)), th = Math.max(16, Math.ceil(o.h / 4));
    let tk = this._thick;
    if(!tk || tk.w !== tw || tk.h !== th){
      if(tk){ gl.deleteTexture(tk.tex); gl.deleteFramebuffer(tk.fbo); }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(tw, th))) + 1, gl.RGBA8, tw, th);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      tk = this._thick = { tex, fbo, w:tw, h:th };
    }
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(GL._emptyVAO);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.srcTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tk.fbo);
    gl.viewport(0, 0, tw, th);
    shapeUni(bp);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, tk.tex); gl.generateMipmap(gl.TEXTURE_2D);
    // 1b) 輪郭までの距離場 (Jump Flooding)。RGBA16F は 2048 までの整数の座標を正確に持てる
    let jf = this._jfa;
    if(!jf || jf.w !== tw || jf.h !== th){
      if(jf) for(const f of [jf.a, jf.b, jf.d]){ gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fbo); }
      jf = this._jfa = { a:GL._mkFBO(tw, th), b:GL._mkFBO(tw, th), d:GL._mkFBO(tw, th), w:tw, h:th };
    }
    const pass = (pr, dst, src)=>{
      gl.useProgram(pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, src ? src.tex : null);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tk.tex);
      gl.uniform1i(uloc(gl, pr, 'uMask'), 0);
      gl.uniform1i(uloc(gl, pr, 'uSeed'), 1);
    };
    pass(js, jf.a, null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    let cur = jf.a, nxt = jf.b;
    for(let s = 1 << Math.floor(Math.log2(Math.max(tw, th))); s >= 1; s >>= 1){
      pass(jt, nxt, cur);
      gl.uniform1i(uloc(gl, jt, 'uStep'), s);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [cur, nxt] = [nxt, cur];
    }
    pass(jd, jf.d, cur);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.srcTex);
    const wpt = 2 * (1 + 2 * ((o.ovM && o.ovM[1]) || 0)) / th;   // 焼いた画像の 1 画素 = 画面の座標でいくつ
    return { tk, jf, wpt };
  },
  _rock(gl, o, post, k, t){
    const progs = this._rockPrograms(gl), { gp, rp } = progs;
    if(Object.values(progs).includes(Fx3d.PENDING)) return Fx3d.PENDING;
    if(Object.values(progs).some(p=>!p)) return false;
    const asp = o.asp, useA = (GL._matte || GL._fx3dBgNeed) ? 1 : 0;
    const dep = o.dz(num(post.fx3dExtrudeDepth, 0.5)), tilt = o.dz(num(post.fx3dExtrudeTilt, 0.5));
    const spin = o.dz(num(post.fx3dExtrudeSpin, 0.3)), shade = o.dz(num(post.fx3dExtrudeShade, 0.5));
    const T = k * Fx3d.popAt('extrude', 0);   // 膨らみの倍率。3D Pop で弾んで出る
    const R = solidR(dep);                    // 膨らみの半径 (両面で最大 2R の厚み)
    const { tk, jf, wpt } = this._solidField(gl, o, progs, useA);
    const shapeUni = pr=>this._shapeUni(gl, pr, o, useA);
    // 2) 背景 (深度は書かない = 仕上げ段の物体に入らない) → 3) 岩のメッシュ (MSAA + 深度)
    let ph;
    if(o.beatMode){ const b = o.beat || 0, f = b - Math.floor(b), y = 1 - f; ph = (Math.floor(b) + 1 - y * y * y) * spin * Math.PI / 2; }
    else ph = t * spin * 1.2;
    const az = k * (ph + 0.8), el = k * tilt * 0.75 * (0.45 + 0.25 * Math.cos(ph * 0.7));   // 縦軸まわりに回り続けて裏側も見せる
    // 岩の中に入らない距離: 正面寄りは厚み (前へ最大 0.6T)、横向きは絵の幅の分だけ離れる (足りているときは通常の距離のまま)
    const cam = Fx3d.camera(asp, az, el, Math.max(1.35 + 0.3 * k * tilt, 1.2 * T * R * Math.abs(Math.cos(az)) + asp * Math.abs(Math.sin(az)) + 0.5));
    const M = Fx3d.msaa(gl, o.w, o.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, M.fbo);
    gl.viewport(0, 0, o.w, o.h);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    shapeUni(gp);
    gl.uniform1f(uloc(gl, gp, 'uFade'), Math.min(1, k / 0.25));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.useProgram(rp);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tk.tex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, jf.d.tex);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(uloc(gl, rp, 'uTex'), 0);
    gl.uniform1i(uloc(gl, rp, 'uThick'), 1);
    gl.uniform1i(uloc(gl, rp, 'uDist'), 2);
    gl.uniform1f(uloc(gl, rp, 'uR'), R);
    gl.uniform1f(uloc(gl, rp, 'uWpt'), wpt);
    gl.uniformMatrix4fv(uloc(gl, rp, 'uView'), false, cam.view);
    gl.uniformMatrix4fv(uloc(gl, rp, 'uProj'), false, cam.proj);
    gl.uniform3fv(uloc(gl, rp, 'uEye'), cam.eye);
    gl.uniform1f(uloc(gl, rp, 'uAsp'), asp);
    gl.uniform2f(uloc(gl, rp, 'uRes'), o.w, o.h);
    gl.uniform1f(uloc(gl, rp, 'uT'), T);
    gl.uniform1f(uloc(gl, rp, 'uShade'), shade * Math.min(1, k / 0.35));
    gl.uniform1f(uloc(gl, rp, 'uUseAlpha'), useA);
    Fx3d.ovUniforms(gl, rp, o);
    gl.drawArrays(gl.TRIANGLES, 0, 2 * PER_SHEET);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
    Fx3d.resolve(gl, o.fbo, o.w, o.h);
    return true;
  },
  // 元の絵 (素材) を o.fbo の上に不透明度 a で重ねる (深度は書かない)
  _srcOver(gl, o, a){
    const pr = this._bgProgram(gl);
    if(pr === Fx3d.PENDING) return Fx3d.PENDING;
    if(!pr) return;
    if(!GL._emptyVAO) GL._emptyVAO = gl.createVertexArray();
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fbo);
    gl.viewport(0, 0, o.w, o.h);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, a);
    gl.useProgram(pr);
    gl.bindVertexArray(GL._emptyVAO);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.srcTex);
    gl.uniform1i(uloc(gl, pr, 'uTex'), 0);
    gl.uniform1i(uloc(gl, pr, 'uSamples'), 8);
    gl.uniform2f(uloc(gl, pr, 'uRes'), o.w, o.h);
    gl.uniform1f(uloc(gl, pr, 'uAsp'), o.asp);
    gl.uniform1f(uloc(gl, pr, 'uUseAlpha'), (GL._matte || GL._fx3dBgNeed) ? 1 : 0);
    gl.uniform1f(uloc(gl, pr, 'uFade'), 0);
    Fx3d.ovUniforms(gl, pr, o);
    Fx3d.reliefUniforms(gl, pr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindVertexArray(null);
  },
  // Rock (SDF のポリゴン): RockMesh で形を作り直し、縦軸まわりに回るカメラで描く (横・裏も本物の形)
  _rockMesh(gl, o, post, k, t, slot, bands){
    if(!bands && this._bgProgram(gl) === Fx3d.PENDING) return Fx3d.PENDING;
    // 岩 (S035): 球の中心から C より内は球で切り抜いた岩、外は画面に沿った格子。量 0〜0.3 で C = 0 → 球の半径 R (中心から順に置き換わる)、
    //   0.3〜0.7 で C → 遠く (外の格子が外へ剥がれ、球の岩だけが残る)
    let C = 0;
    if(!bands){
      C = RockMesh.ballR * Math.min(1, k / 0.3) + 48 * Math.pow(Math.max(0, Math.min(1, (k - 0.3) / 0.4)), 2);
      const grids = [];
      if(C < RockMesh.FAR + 8) grids.push('view');
      if(C > 0) grids.push('ball');
      const relatch = !(GL.frame - (this._rockFrame || -9) <= 2);   // Rock を入れ直したら (前のフレームで描いていなければ) 球の中心を取り直す
      this._rockFrame = GL.frame;
      if(!RockMesh.update(gl, slot, false, grids, relatch)) return false;
    }
    const asp = o.asp, tilt = o.dz(num(post.fx3dExtrudeTilt, 0.5)), spin = o.dz(num(post.fx3dExtrudeSpin, 0.3));
    let ph;
    if(o.beatMode){ const b = o.beat || 0, f = b - Math.floor(b), y = 1 - f; ph = (Math.floor(b) + 1 - y * y * y) * spin * Math.PI / 2; }
    else ph = t * spin * 1.2;
    const az = k * ph, el = k * tilt * 0.75 * (0.45 + 0.25 * Math.cos(ph * 0.7));
    const cam = bands ? Fx3d.camera(asp, az, el, 1.35 + k * (1.2 + 0.8 * tilt)) : null;   // 回すぶん離れて、板の中に入らない
    let srcA = 0;
    const M = Fx3d.msaa(gl, o.w, o.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, M.fbo);
    gl.viewport(0, 0, o.w, o.h);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if(bands){
      const dep = o.dz(num(post.fx3dExtrudeDepth, 0.5)), shade = o.dz(num(post.fx3dExtrudeShade, 0.5));
      BandMesh.draw(gl, slot, M.fbo, o.w, o.h, cam.view, cam.proj, k, asp, 0.05 + 0.5 * dep, shade * Math.min(1, k / 0.35));   // 板の厚み = Depth
    } else {
      // 岩はワールドの形のまま、シェーダのカメラを注視点のまわりに回して引く (量 1 で球の岩全体が画面に収まる距離)。縦は Tilt の分だけ
      const dolly = k * (4.0 + 2.0 * tilt) * RockMesh.ballR / 5;
      RockMesh.draw(gl, slot, M.fbo, o.w, o.h, [az, el, dolly], C);
      srcA = 1 - Math.min(1, k / 0.15);   // 量 0.10〜0.25 (k 0〜0.15) で元の絵 (レイマーチ) からポリゴンの絵へ溶かす (段差なく出る)
      // 仕上げ段の投影: シェーダの画角 (uFov、45° × uFov / 100) から
      const fp = slot.params && slot.params.find(q=>q.name === 'uFov');
      const py = 1 / Math.tan(Math.PI / 8 * (fp && +fp.value ? +fp.value / 100 : 1)), n = RockMesh.NEAR * 0.5, f = RockMesh.FAR + dolly + 4;
      Fx3d.noteProj([py / asp, 0, 0, 0, 0, py, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0], RockMesh.ballD + dolly);
    }
    Fx3d.resolve(gl, o.fbo, o.w, o.h);
    if(srcA > 0.001) this._srcOver(gl, o, srcA);
    return true;
  },
};
})();
