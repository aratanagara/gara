// =====================================================
// bg_reliquary — Reliquary (聖遺物の機械)
//   synomare の shader_kit/obj_reliquary (2026-11-29、stills/rq10) を vj のフォルダシェーダへ移したもの。
//   左右対称 (または渦) の一つの構図: 背後のオルガンのパイプ壁、光輪の弧、垂れるケーブルと蛇腹のホース、
//   髪のように流れる銀の筋の束、背骨の環、中心の小さな発光核 (唯一の色 = Accent)。
//   材質はクロム / 黒漆 / 銀白の筋 / 黒く光る床。暗い部屋の細い帯状ライトを映し、反射は 1 回だけ同じ場面を辿る。
//   ■ 原作との差: 原作は静止画用 (1 画素 4〜16 サンプル + 仕上げパスの bloom / sharpen / grain、1 コマ数十秒)。
//     ここは 1 パス・1 サンプルで、Quality の Steps / Bounce / Shadow で重さを調える。bloom などは vj の FX に任せる。
//   ■ 動き: Cycle 拍の周期で、左右対称の機械 (rq10 の 1・2 枚目) が渦 (3・4 枚目) へ巻き、回り (Spin)、寄って (Push)、
//     色が青紫へ寄り (Shift)、またほどけて対称に戻る (Morph)。拍頭ごとにねじれ・ロール・寄りが跳ね (Kick、音にも反応)、
//     Reseed 拍ごとに配置そのものが引き直される。Orbit / Speed はカメラのゆっくりした左右の振れ。核は拍と音で光る。
//   ■ rq10 の 4 枚: 1 = 既定 / 2 = Seed 9・Lacquer 0.6・Accent #ff2f7a / 3 = Seed 17・Dist 2.6・Swirl 0.5・Twist 0.3 /
//     4 = Seed 5・Dist 2.6・Swirl 0.35・Twist -0.4・Accent #6b5bff
//   ヘルパと uniform は rq_ / uRq で名前空間化。深度 vjDepth (手前 = 1、背景 = 0) を書くので 3D FX の素材になる。
// =====================================================

// @material

// @group Shape
// @param uRqSeed    0..40     = 3.0   @desc 乱数の種。弧・ケーブル・筋・パイプの配置が変わる
// @param uRqSym     0..1      = 1.0   @desc 左右対称の度合い。1 で完全な左右対称
// @param uRqSwirl   0..3      = 0.0   @desc 渦。中心のまわりに場面をねじる (rq10 の 3・4 枚目)
// @param uRqTwist   -3..3     = 0.0   @desc 渦の奥行き方向のねじれ
// @param uRqArcN    0..8      = 8.0   @desc 光輪の弧の数
// @param uRqArcR    0.3..4    = 2.6   @desc 弧の大きさ
// @param uRqArcY    -1..2     = 0.55  @desc 弧と核の高さ
// @param uRqArcTh   0.005..0.15 = 0.045 @desc 弧の太さ
// @param uRqRib     0..2      = 1.0   @desc 弧の節 (リブ) の強さ
// @param uRqCabN    0..24     = 22.0  @desc ケーブルの本数 (多いほど重い)
// @param uRqCabR    0.004..0.08 = 0.03 @desc ケーブルの太さ
// @param uRqSag     0..2      = 0.6   @desc ケーブルと筋の垂れ
// @param uRqXe      0.5..6    = 5.0   @desc ケーブルが横へ伸びる長さ
// @param uRqHose    0..1      = 0.5   @desc 蛇腹のホースになるケーブルの割合
// @param uRqMlac    0..1      = 0.35  @desc 黒漆になる部品の割合 (残りはクロム)
// @param uRqStrN    0..4      = 4.0   @desc 銀の筋の束の数
// @param uRqStrR    0.001..0.02 = 0.006 @desc 筋の太さ
// @param uRqSpine   bool      = true  @desc 中心の背骨 (環と箱の列)
// @param uRqCore    0..0.6    = 0.07  @desc 発光核の大きさ
// @param uRqFloorY  -3..0     = -1.25 @desc 床の高さ
// @param uRqWall    bool      = true  @desc 背後のオルガンのパイプ壁
// @param uRqWallZ   -6..0     = -2.8  @when uRqWall > 0.5 @desc パイプ壁の奥行き
// @param uRqPipeW   0.03..0.6 = 0.42  @when uRqWall > 0.5 @desc パイプの間隔
// @group Camera
// @param uRqYaw     -1.5..1.5 = 0.0   @desc 左右の向き
// @param uRqPitch   -0.8..0.8 = 0.05  @desc 上下の向き
// @param uRqDist    1..9      = 3.0   @desc カメラの距離
// @param uRqFocal   0.4..3    = 1.15  @desc 焦点距離 (大きいほど望遠)
// @param uRqBarrel  0..0.4    = 0.04  @desc 樽型の歪み
// @param uRqTx      -3..3     = 0.0   @desc 注視点の左右
// @param uRqTy      -2..2     = 0.35  @desc 注視点の高さ
// @group Motion
// @param uRqOrbit   0..100    = 20.0  @desc カメラが左右に振れる幅 (%)
// @param uRqSpeed   0..200    = 30.0  @desc 動きの速さ (%)
// @param uRqMorph   0..100    = 80.0  @desc 対称 ⇄ 渦の変形 (%)。Cycle 拍の周期で、左右対称の機械 (rq10 の 1・2 枚目) から渦 (3・4 枚目) へ巻いてほどける
// @param uRqCycle   2..64     = 16.0  @desc 変形の周期 (拍)
// @param uRqSpin    -200..200 = 60.0  @desc 渦の回転 (%)。渦の間、中心のまわりに場面を回す
// @param uRqKick    0..300    = 100.0 @desc 拍ごとのねじれの衝撃 (%)。拍頭で渦が跳ね、カメラが寄る。音にも反応
// @param uRqPush    0..100    = 40.0  @desc 渦になるほどカメラが寄る量 (%)
// @param uRqReseed  0..64     = 8.0   @desc 何拍ごとに配置 (Seed) を引き直すか。0 で固定
// @param uRqShift   0..100    = 60.0  @desc 渦になるほど色を青紫 (rq10 の 4 枚目) へ寄せる (%)
// @param uRqPulse   0..200    = 100.0 @desc 核が拍と音で光る強さ (%)
// @group Light
// @param uRqRed     color     = #ff1e2d @desc 唯一の色 (核・帯状ライトの半分・床の輪)
// @param uRqAccl    0..2      = 1.0   @desc 色の効き
// @param uRqEnvB    0..3      = 1.3   @desc 部屋の帯状ライトの明るさ
// @param uRqFront   0..3      = 1.4   @desc カメラ背後のライト壁 (正面のクロムに映る)
// @param uRqHaze    0..4      = 0.6   @desc 背景の霞
// @param uRqFog     0..1      = 0.22  @desc 奥の霧
// @param uRqRings   1..40     = 9.0   @desc 床の同心の輪の細かさ
// @param uRqFilm    0..1      = 0.25  @desc クロムの薄膜の虹色
// @param uRqExpo    0..5      = 2.1   @desc 露出
// @param uRqTone    0..1      = 1.0   @options Exp|ACES @desc トーンマップ
// @param uRqPunch   0..1      = 0.25  @desc コントラストの S 字
// @param uRqVig     0..1      = 0.35  @desc 周辺減光
// @group Quality
// @param uRqSteps   32..320   = 72.0  @desc レイマーチのステップ数。下げると軽いが細部が溶ける
// @param uRqRefl    bool      = true  @desc 反射に場面そのものを映す (1 回の跳ね返り)。OFF で部屋の光だけ = 軽い
// @param uRqBounce  16..90    = 28.0 @when uRqRefl > 0.5 @desc 反射のステップ数
// @param uRqShadow  0..1      = 0.0   @desc 影の濃さ。0 で影を計算しない (軽い。原作は 0.6)
// @param uRqHitK    0.1..2    = 0.8  @desc 当たり判定の甘さ (画素の幅に対する割合)。上げると軽く、遠景が粗くなる
// @param uRqFudge   0.3..1    = 0.75  @desc 歩幅の安全率。上げると速いが、ねじった形で穴が出る
uniform float uRqSeed;
uniform float uRqSym;
uniform float uRqSwirl;
uniform float uRqTwist;
uniform float uRqArcN;
uniform float uRqArcR;
uniform float uRqArcY;
uniform float uRqArcTh;
uniform float uRqRib;
uniform float uRqCabN;
uniform float uRqCabR;
uniform float uRqSag;
uniform float uRqXe;
uniform float uRqHose;
uniform float uRqMlac;
uniform float uRqStrN;
uniform float uRqStrR;
uniform float uRqSpine;
uniform float uRqCore;
uniform float uRqFloorY;
uniform float uRqWall;
uniform float uRqWallZ;
uniform float uRqPipeW;
uniform float uRqYaw;
uniform float uRqPitch;
uniform float uRqDist;
uniform float uRqFocal;
uniform float uRqBarrel;
uniform float uRqTx;
uniform float uRqTy;
uniform float uRqOrbit;
uniform float uRqSpeed;
uniform float uRqMorph;
uniform float uRqCycle;
uniform float uRqSpin;
uniform float uRqKick;
uniform float uRqPush;
uniform float uRqReseed;
uniform float uRqShift;
uniform float uRqPulse;
uniform vec3  uRqRed;
uniform float uRqAccl;
uniform float uRqEnvB;
uniform float uRqFront;
uniform float uRqHaze;
uniform float uRqFog;
uniform float uRqRings;
uniform float uRqFilm;
uniform float uRqExpo;
uniform float uRqTone;
uniform float uRqPunch;
uniform float uRqVig;
uniform float uRqSteps;
uniform float uRqRefl;
uniform float uRqBounce;
uniform float uRqShadow;
uniform float uRqHitK;
uniform float uRqFudge;

// ZERO: コンパイラが定数と見なせない 0。呼び出しの多いループを展開させず、map() の複製を防ぐ (kit の lib/common.glsl と同じ)
#define RQ_ZERO (min(int(uRqSteps), 0))
#define RQ_PI 3.14159265
#define RQ_TAU 6.28318531

float rq_ID;
// フレームごとに 1 回求める動きの値
float rq_swirlNow, rq_twistNow, rq_spinNow;
float rq_seed;
vec3  rq_red;

mat2 rq_rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float rq_h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float rq_box(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float rq_fbm3(vec3 p){ float s = 0.0, a = 0.5;
  for(int i = RQ_ZERO; i < 4; i++){ s += a * (0.5 + 0.5 * sin(p.x + 1.7 * sin(p.y * 1.3 + p.z)) * sin(p.y * 1.1 + 1.3 * sin(p.z * 0.9 + p.x))); p = p * 2.03 + 1.7; a *= 0.5; }
  return s; }
// 二光束の薄膜干渉 (光路差 2·n2·d·cosθt を R / G / B の 3 波長で)
vec3 rq_thinFilm(float cosI, float dnm, float n2){ float s2 = 1.0 - cosI * cosI; float ct = sqrt(max(1.0 - s2 / (n2 * n2), 0.0)); float opd = 2.0 * n2 * dnm * ct;
  return 0.5 - 0.5 * cos(RQ_TAU * opd / vec3(650.0, 532.0, 450.0)); }

// ---- 部品 ----
float rq_arcs(vec3 q, out float m){ float d = 1e3; m = 1.0;
  vec2 c = vec2(0.0, uRqArcY);
  // 外接の殻 (半径 0.42〜1.66 × ArcR、奥行き 0〜-2.15) の外なら、弧を 1 本ずつ測らずに殻までの距離を返す
  { float pad = uRqArcTh * 2.2 + 0.05; float r0 = length(q.xy - c);
    float bnd = max(max(r0 - uRqArcR * 1.66 - pad, uRqArcR * 0.42 - pad - r0), max(q.z - 0.05 - pad, -2.15 - pad - q.z));
    if(bnd > 0.05 || uRqArcN < 0.5) return max(bnd, 0.01); }
  for(int i = 0; i < 8; i++){ float fi = float(i); if(fi >= uRqArcN) break;
    float R = uRqArcR * (0.42 + 0.17 * fi + 0.05 * rq_h1(fi + rq_seed)); float zi = -0.25 * fi - 0.1 * rq_h1(fi * 3.0 + rq_seed); float am = mix(1.2, 2.9, rq_h1(fi * 7.0 + rq_seed));
    vec2 q2 = q.xy - c; float r = length(q2); float a = atan(q2.x, q2.y);
    float th = uRqArcTh * mix(0.5, 1.6, rq_h1(fi * 5.0 + rq_seed)) * (1.0 + uRqRib * 0.3 * smoothstep(0.2, 0.8, abs(sin(a * R * mix(6.0, 16.0, rq_h1(fi * 11.0))))));
    float di; if(a < am) di = length(vec2(r - R, q.z - zi)) - th;
    else { vec2 e = c + R * vec2(sin(am), cos(am)); di = length(vec3(q.xy - e, q.z - zi)) - th; }
    if(di < d){ d = di; m = rq_h1(fi * 13.0 + rq_seed) < uRqMlac ? 2.0 : 1.0; } }
  return d; }
float rq_cables(vec3 q, out float m){ float d = 1e3; m = 1.0;
  if(uRqCabN < 0.5) return 1e3;
  // ケーブル全体を包む箱の外なら箱までの距離 (1 本ずつは測らない)
  { float rM = uRqCabR * 1.6 * 1.18 + 0.02;
    vec3 lo = vec3(-rM, min(uRqArcY - 0.6, uRqFloorY + 0.1) - uRqSag * 1.2 - 0.05 - rM, -1.85 - rM);
    vec3 hi = vec3(uRqXe + rM, max(uRqArcY + 0.9, uRqFloorY + 1.3) + rM, 0.85 + rM);
    vec3 cen = (lo + hi) * 0.5, hb = (hi - lo) * 0.5;
    float bnd = rq_box(q - cen, hb); if(bnd > 0.05) return bnd; }
  for(int j = 0; j < 24; j++){ float fj = float(j); if(fj >= uRqCabN) break;
    float y0 = uRqArcY + mix(-0.6, 0.9, rq_h1(fj * 2.1 + rq_seed)), y1 = uRqFloorY + mix(0.1, 1.3, rq_h1(fj * 4.3 + rq_seed)); float xe = uRqXe * mix(0.55, 1.0, rq_h1(fj * 6.1 + rq_seed));
    float z0 = mix(-1.6, 0.6, rq_h1(fj * 8.7 + rq_seed)); float f = mix(1.0, 3.5, rq_h1(fj * 9.9)), ph = rq_h1(fj * 12.1) * 6.28; float sag = uRqSag * mix(0.3, 1.2, rq_h1(fj * 3.3));
    float x = clamp(q.x, 0.0, xe); float u = x / xe;
    float Y = mix(y0, y1, u) - sag * sin(RQ_PI * u), dY = (y1 - y0) / xe - sag * RQ_PI / xe * cos(RQ_PI * u);
    float Z = z0 + 0.25 * sin(x * f + ph), dZ = 0.25 * f * cos(x * f + ph);
    float r = uRqCabR * mix(0.45, 1.6, rq_h1(fj * 15.3 + rq_seed));
    if(rq_h1(fj * 17.0 + rq_seed) < uRqHose) r *= 1.0 + 0.18 * smoothstep(0.25, 0.75, abs(sin(x * mix(70.0, 140.0, rq_h1(fj)))));   // 蛇腹
    float dj = length(vec3(q.x - x, (q.y - Y) / sqrt(1.0 + dY * dY), (q.z - Z) / sqrt(1.0 + dZ * dZ))) - r;
    if(dj < d){ d = dj; m = rq_h1(fj * 19.0 + rq_seed) < uRqMlac ? 2.0 : 1.0; } }
  return d; }
float rq_spine(vec3 q){ if(q.x > 0.5) return q.x - 0.45;
  float cell = 0.16; float yy = q.y - cell * clamp(floor(q.y / cell + 0.5), floor(uRqFloorY / cell), floor((uRqArcY + uRqArcR * 1.3) / cell));
  float k = rq_h1(floor(q.y / cell + 0.5) + rq_seed * 3.0);
  float ring = length(vec2(length(q.xz) - mix(0.12, 0.3, k), yy)) - mix(0.012, 0.035, rq_h1(k * 9.0));
  float core = length(q.xz) - 0.06;
  float bx = rq_box(vec3(q.x, yy, q.z), vec3(mix(0.08, 0.18, rq_h1(k * 3.0)), 0.02, mix(0.08, 0.18, rq_h1(k * 5.0))));
  return min(min(ring, core), k < 0.4 ? bx : 1e3) * 0.9; }
float rq_strands(vec3 q){ float d = 1e3;
  if(uRqStrN < 0.5) return 1e3;
  { vec3 lo = vec3(0.0, uRqArcY + 0.6 - (1.6 + uRqSag) * 1.2 - 0.25, -1.35), hi = vec3(uRqXe + 0.1, uRqArcY + 1.4 + 0.25, 0.95);
    float bnd = rq_box(q - (lo + hi) * 0.5, (hi - lo) * 0.5); if(bnd > 0.05) return bnd; }
  for(int b = 0; b < 4; b++){ float fb = float(b); if(fb >= uRqStrN) break;
    float x0 = mix(0.15, 0.6, rq_h1(fb * 2.0 + rq_seed)), x1 = uRqXe * mix(0.6, 1.0, rq_h1(fb * 3.0 + rq_seed)); float x = clamp(q.x, x0, x1); float u = (x - x0) / (x1 - x0);
    float Y = uRqArcY + mix(0.6, 1.4, rq_h1(fb * 5.0 + rq_seed)) - (1.6 + uRqSag) * pow(u, 1.5) * mix(0.7, 1.2, rq_h1(fb * 7.0)), dY = -(1.6 + uRqSag) * 1.5 * sqrt(u) / (x1 - x0);
    float Z = mix(-0.9, 0.5, rq_h1(fb * 9.0 + rq_seed)) + 0.2 * sin(u * 5.0 + fb);
    float w = mix(0.05, 0.16, rq_h1(fb * 11.0)) * (1.0 - 0.6 * u);          // 束の半幅。先へ行くほど細る
    float vy = (q.y - Y) / sqrt(1.0 + dY * dY), vz = q.z - Z;
    float bnd = length(vec2(vy, vz * 1.6)) - w; if(bnd > 0.06){ d = min(d, bnd); continue; }
    float sp = uRqStrR * 3.2; float iv = clamp(floor(vy / sp + 0.5), -floor(w / sp), floor(w / sp)), iz = clamp(floor(vz / sp + 0.5), -1.0, 1.0);
    float wob = 0.012 * sin(u * 30.0 + iv * 1.7 + iz * 2.3);
    float df = length(vec3(q.x - x, vy - iv * sp - wob, vz - iz * sp)) - uRqStrR;
    d = min(d, max(df, bnd - 0.004)); }
  return d; }
float rq_organ(vec3 q, out float m){ m = 1.0; float zb = uRqWallZ; if(q.z > zb + 0.6) return q.z - zb - 0.5;
  float cw = uRqPipeW; float ix = floor(q.x / cw + 0.5); float lx = q.x - ix * cw; float k = rq_h1(ix * 1.3 + rq_seed);
  float top = uRqArcY + mix(0.6, 2.6, pow(rq_h1(ix * 2.1 + rq_seed), 0.7)) + 0.6 * cos(ix * cw * 0.35);   // 中心から段々に下がるパイプの頭
  float rp = cw * mix(0.18, 0.42, k); float zz = q.z - zb - 0.25 * rq_h1(ix * 3.7);
  float pipe = max(length(vec2(lx, zz)) - rp, q.y - top);
  pipe = min(pipe, length(vec3(lx, max(q.y - top, 0.0), zz)) - rp * 1.15);                         // 丸い頭
  float bands = length(vec2(lx, zz)) - rp * 1.2; float yb = q.y - 0.7 * floor(q.y / 0.7 + 0.5); pipe = min(pipe, max(bands, abs(yb) - 0.025));
  if(k < uRqMlac * 0.6) m = 2.0;
  return pipe * 0.8; }
float rq_map(vec3 p){
  vec3 q = p;
  if(abs(rq_swirlNow) + abs(rq_twistNow) + abs(rq_spinNow) > 1e-4){ float a = rq_swirlNow * length(q.xy - vec2(0.0, uRqArcY)) + rq_twistNow * q.z + rq_spinNow; q.xy = rq_rot(a) * (q.xy - vec2(0.0, uRqArcY)) + vec2(0.0, uRqArcY); }
  q.x = mix(q.x, abs(q.x), uRqSym);
  float m1, m2; float d = rq_arcs(q, m1); rq_ID = m1;
  float c = rq_cables(q, m2); if(c < d){ d = c; rq_ID = m2; }
  if(uRqSpine > 0.5){ float s = rq_spine(q); if(s < d){ d = s; rq_ID = 1.0; } }
  float st = rq_strands(q); if(st < d){ d = st; rq_ID = 3.0; }
  float core = length(q - vec3(0.0, uRqArcY, 0.15)) - uRqCore; if(core < d){ d = core; rq_ID = 4.0; }
  if(uRqWall > 0.5){ float mo; float og = rq_organ(q, mo); if(og < d){ d = og; rq_ID = mo; } }
  float fl = p.y - uRqFloorY; if(fl < d){ d = fl; rq_ID = 5.0; }
  return d; }

// Material coordinates follow the assembly warp; the floor stays in world space.
vec3 rq_materialPos(vec3 p, float id){
  if(id == 5.0) return p;
  vec3 q = p;
  if(abs(rq_swirlNow) + abs(rq_twistNow) + abs(rq_spinNow) > 1e-4){
    float a = rq_swirlNow * length(q.xy - vec2(0.0, uRqArcY)) + rq_twistNow * q.z + rq_spinNow;
    q.xy = rq_rot(a) * (q.xy - vec2(0.0, uRqArcY)) + vec2(0.0, uRqArcY);
  }
  return q;
}

// ---- 追跡 ----
// 画素の円錐で当たりを判定 (遠い面は画素の幅で止める)。歩き切ったら最も面に近かった点を採る (穴の代わり)
float rq_march(vec3 ro, vec3 rd, float tmin, float tmax, float pix, out bool hit){
  float t = tmin, cand = tmin, cerr = 1e20; float eps = pix * uRqHitK; hit = false;
  int n = int(uRqSteps);
  for(int i = RQ_ZERO; i < 320; i++){ if(i >= n) break;
    float d = rq_map(ro + rd * t) * uRqFudge; float err = abs(d) / max(t, 1e-3);
    if(err < cerr){ cand = t; cerr = err; }
    if(err < eps){ hit = true; break; }
    if(t > tmax) break;
    t += d; }
  if(!hit && cerr < eps * 4.0 && cand < tmax) hit = true;
  return cand; }
// 四面体の法線 (map 4 回)。h は距離に応じて広げる = 遠くの細部のちらつきを抑える
vec3 rq_nrm(vec3 p, float t, float pix){ float h = max(1e-4, t * pix * 0.5); vec3 n = vec3(0.0);
  for(int i = RQ_ZERO; i < 4; i++){
    vec3 e = i == 0 ? vec3(1.0, -1.0, -1.0) : i == 1 ? vec3(-1.0, -1.0, 1.0) : i == 2 ? vec3(-1.0, 1.0, -1.0) : vec3(1.0);
    n += e * rq_map(p + e * 0.5773 * h); }
  return normalize(n); }
float rq_softSh(vec3 ro, vec3 rd, float mint, float maxt){ float res = 1.0, ph = 1e20, t = mint;
  for(int i = RQ_ZERO; i < 32; i++){ float h = rq_map(ro + rd * t) * uRqFudge; if(h < 1e-4) return 0.0;
    float y = h * h / (2.0 * ph); float d = sqrt(max(h * h - y * y, 0.0)); res = min(res, d / (0.125 * max(1e-4, t - y))); ph = h; t += clamp(h, 0.008, 0.3); if(t > maxt || res < 0.005) break; }
  res = clamp(res, 0.0, 1.0); return res * res * (3.0 - 2.0 * res); }
float rq_ao(vec3 p, vec3 n, float sp){ float o = 0.0, w = 1.0;
  for(int i = RQ_ZERO; i < 3; i++){ float h = sp * float(i * 2 + 1); o += (h - rq_map(p + n * h)) * w; w *= 0.6; }
  return clamp(1.0 - o * 2.2, 0.0, 1.0); }

// 暗い部屋: 細い帯状ライト 4 本 (うち半分が色)、天井の光、カメラ背後のライト壁
vec3 rq_env(vec3 r){
  vec3 c = vec3(0.02) + vec3(0.45, 0.45, 0.47) * pow(smoothstep(-0.4, 1.0, r.y), 1.5) * uRqEnvB + vec3(0.06) * smoothstep(0.1, -0.7, r.y) * uRqEnvB;
  for(int i = 0; i < 4; i++){ float fi = float(i); vec3 a = normalize(vec3(cos(fi * 2.4 + 0.3), 0.35 * sin(fi * 1.7) + 0.2, sin(fi * 2.4 + 0.3)));
    vec3 nn = normalize(cross(a, vec3(0.2, 1.0, 0.1) + 0.3 * vec3(sin(fi), 0.0, cos(fi))));
    float w = mix(0.08, 0.2, rq_h1(fi + 3.0)); float along = dot(r, a);
    c += (mod(fi, 2.0) < 0.5 ? vec3(1.0) : rq_red * uRqAccl * 1.6) * mix(1.2, 2.6, rq_h1(fi)) * uRqEnvB * smoothstep(w, 0.0, abs(dot(r, nn))) * smoothstep(0.75, 0.2, abs(along)); }
  c += vec3(4.0) * smoothstep(0.22, 0.12, length(r.xz - vec2(-0.3, 0.1))) * smoothstep(0.4, 0.8, r.y) * uRqEnvB;
  float bar = smoothstep(0.05, 0.0, abs(fract(r.x * 1.6 + 0.2) - 0.5) - 0.17) * smoothstep(-0.5, 0.1, r.y) * smoothstep(0.85, 0.3, r.y);
  c += vec3(2.2) * bar * smoothstep(0.1, 0.6, r.z) * uRqEnvB * uRqFront;
  return c; }
// 1 回の跳ね返り: 反射の光線を同じ場面に当て、当たった所を軽く塗る
vec3 rq_bounce(vec3 ro, vec3 rd, float pix){ float t = 0.02; bool hit = false; int n = int(uRqBounce);
  for(int i = RQ_ZERO; i < 90; i++){ if(i >= n) break; float d = rq_map(ro + rd * t); if(d < 0.002 * t + 0.0008){ hit = true; break; } t += d; if(t > 7.0) break; }
  if(!hit) return rq_env(rd);
  float id = rq_ID; vec3 x = ro + rd * t; vec3 nn = rq_nrm(x, t, 0.004); vec3 r = reflect(rd, nn); float ndv = max(dot(nn, -rd), 0.0);
  vec3 c; if(id == 4.0) c = rq_red * 3.0;
  else if(id == 3.0) c = vec3(0.75) * (0.25 + 0.75 * max(dot(nn, normalize(vec3(-0.5, 0.8, 0.4))), 0.0)) + rq_env(r) * 0.2;
  else if(id == 2.0 || id == 5.0) c = rq_env(r) * (0.04 + 0.96 * pow(1.0 - ndv, 5.0)) * 0.8;
  else c = rq_env(r) * 0.85;
  return c * exp(-t * 0.18); }
vec3 rq_aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

vec3 bg_reliquary(vec2 fc){
  float bt = getBeat();
  float tm = time * uRqSpeed * 0.01;
  bool fre = isFree();
  // 変形の周期: env = 0 (左右対称) → 1 (渦) → 0。Drone では拍の代わりに時間で回る (getBeat)
  // 周期の中: 0〜0.2 対称のまま → 0.2〜0.42 で一気に巻く → 0.42〜0.7 渦 → 0.7〜0.92 でほどける → 対称
  float cu = fract(bt / max(uRqCycle, 1.0));
  float ph = cu * RQ_TAU;
  float env = smoothstep(0.2, 0.42, cu) * (1.0 - smoothstep(0.7, 0.92, cu));
  // 拍頭の衝撃 (速く立ち上がって減衰) + 音。Drone では拍頭が無いので音だけ
  float kick = (fre ? 0.0 : exp(-fract(bt) * 5.0)) + clamp(iAudio, 0.0, 1.0) * 0.7;
  float kk = uRqKick * 0.01 * kick;
  float m = uRqMorph * 0.01;
  rq_swirlNow = uRqSwirl + m * 0.5 * env + kk * 0.2 * (0.3 + env);
  rq_twistNow = uRqTwist + m * 0.45 * env * sin(ph * 0.5 + 0.8) + kk * 0.15 * sin(floor(bt) * 2.3);
  rq_spinNow  = uRqSpin * 0.01 * env * (1.4 * sin(ph * 0.5) + 0.35 * sin(bt * 0.37));
  // 配置の引き直し: Reseed 拍ごと (拍頭) に切り替わる
  rq_seed = uRqSeed + (uRqReseed > 0.5 ? floor(bt / uRqReseed) * 7.0 : 0.0);
  rq_red = mix(uRqRed, vec3(0.42, 0.36, 1.0) * max(max(uRqRed.r, uRqRed.g), uRqRed.b), uRqShift * 0.01 * env);

  // カメラ: 左右に振れる周回 + 渦で寄る + 拍で跳ねる + 樽型の歪み。bgZoom / パン (bgCamPx) に従う
  vec2 g = fc - bgCamPx;
  float asp = resolution.x / resolution.y;
  vec2 uv = (g / resolution * 2.0 - 1.0) * vec2(asp, 1.0) / max(bgZoom, 0.05);
  uv = rq_rot(kk * 0.05 * sin(floor(bt) * 1.7) + uRqSpin * 0.01 * env * 0.12 * sin(ph * 0.5)) * uv;   // 拍でロールが跳ねる
  uv *= 1.0 + uRqBarrel * (1.0 + kk * 1.5) * dot(uv, uv);
  float yaw = uRqYaw + uRqOrbit * 0.01 * 0.45 * sin(tm), pitch = uRqPitch + uRqOrbit * 0.01 * 0.08 * sin(tm * 0.61 + 1.3);
  vec3 fw = normalize(vec3(-sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch)));
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0))), up = cross(rt, fw);
  float dist = uRqDist * (1.0 - uRqPush * 0.01 * 0.3 * env) * (1.0 - 0.06 * kk);
  vec3 ro = vec3(uRqTx, uRqTy, 0.0) - fw * dist;
  vec3 rd = normalize(fw * uRqFocal + rt * uv.x + up * uv.y);
  float pix = 2.0 / (resolution.y * uRqFocal) / max(bgZoom, 0.05);

  float tmax = dist + 9.0; bool hit; float t = rq_march(ro, rd, 0.05, tmax, pix, hit);
  vec3 bgc = vec3(0.02) + (vec3(0.08) + rq_red * 0.14 * uRqAccl) * smoothstep(-0.4, 0.9, rd.y) * uRqHaze;
  vec3 col, em = vec3(0.0);
  if(!hit){ col = bgc; vjDepth = 0.0; }
  else {
    vec3 p = ro + rd * t; rq_map(p); float id = rq_ID; vec3 n = rq_nrm(p, t, pix);
    vec3 L = normalize(vec3(-0.5, 0.8, 0.4)); float dif = max(dot(n, L), 0.0);
    if(uRqShadow > 0.0 && dif > 0.0) dif *= mix(1.0, rq_softSh(p + n * 0.01, L, 0.02, 6.0), uRqShadow);
    float ao = rq_ao(p, n, 0.03); float ndv = max(dot(n, -rd), 0.0); float fr = 0.04 + 0.96 * pow(1.0 - ndv, 5.0); vec3 r = reflect(rd, n);
    vec3 rc = uRqRefl > 0.5 ? rq_bounce(p + n * 0.004, r, pix) : rq_env(r);
    float sp = pow(max(dot(r, L), 0.0), 120.0);
    // 核: 拍頭で跳ねて減衰 + 音
    float pulse = kick;
    float glow = 1.0 + uRqPulse * 0.01 * 1.5 * pulse;
    if(id == 1.0){ col = rc * vec3(0.96, 0.97, 1.0) * 0.92 * ao + sp * 3.0;
      col = mix(col, col * rq_thinFilm(ndv, 380.0 + 260.0 * rq_fbm3(p * 3.0), 1.33) * 1.6, uRqFilm * smoothstep(0.3, 0.95, 1.0 - ndv)); }
    else if(id == 2.0){ col = vec3(0.012) * (0.3 + dif) * ao + rc * fr * ao + sp * 2.0; }
    else if(id == 3.0){ vec3 tg = normalize(vec3(1.0, -0.5, 0.0)); float an = pow(1.0 - abs(dot(normalize(L - rd), tg)), 40.0);   // 筋に沿う異方性の艶
      col = vec3(0.82, 0.82, 0.84) * (0.12 + 0.88 * dif) * ao + vec3(1.0) * an * 1.6 * ao + rc * 0.15; }
    else if(id == 4.0){ col = rq_red * 2.2 * glow + rc * fr; em = rq_red * 2.5 * glow; }
    else { float rr = length(p.xz - vec2(0.0, 0.1)); float ring = smoothstep(0.006, 0.0, abs(fract(rr * uRqRings) - 0.5) / uRqRings * 4.0) * smoothstep(3.0, 0.3, rr);
      col = vec3(0.015) + rc * (0.3 + 0.7 * fr) * 0.9 + vec3(0.5) * ring * 0.4 + rq_red * ring * 0.6 * smoothstep(1.0, 0.2, rr) * uRqAccl; }
    if(uMat > 0.0 && uMatAmt > 0.0){
      vec3 lp = rq_materialPos(p, id);
      vec3 e = vec3(0.001, 0.0, 0.0);
      mat3 nm = transpose(mat3(rq_materialPos(p + e.xyy, id) - rq_materialPos(p - e.xyy, id),
                               rq_materialPos(p + e.yxy, id) - rq_materialPos(p - e.yxy, id),
                               rq_materialPos(p + e.yyx, id) - rq_materialPos(p - e.yyx, id))) / 0.002;
      col = vjMaterial(col, lp, n, -rd, normalize(inverse(nm) * n), nm);
    }
    col = mix(col, bgc, 1.0 - exp(-max(t - dist + 1.0, 0.0) * uRqFog));
    vjDepth = clamp(exp(-max(t - dist + 1.5, 0.0) * 0.35), 0.0, 1.0);
  }
  // 仕上げ (kit の comp.glsl から 1 パスで済む分だけ): 発光の足し込み → 露出 → トーンマップ → S 字 → 周辺減光
  col += em * 0.25;
  col = max(col, 0.0) * uRqExpo;
  col = uRqTone > 0.5 ? rq_aces(col) : 1.0 - exp(-col);
  if(uRqPunch > 0.0) col = mix(col, col * col * (3.0 - 2.0 * col), uRqPunch);
  if(uRqVig > 0.0){ vec2 dv = (fc / resolution - 0.5) * vec2(asp, 1.0); col *= 1.0 - uRqVig * smoothstep(0.4, 1.2, length(dv)); }
  return col;
}
