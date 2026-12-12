// =====================================================
// bg_notation — Notation (記譜・図面・計器の記号のコラージュ)
//   生成りの紙の上に、小さなノーテーションのタイルを高い密度で貼り重ねる。
//   区画は 3 層の再帰分割 (中くらいの層 / 細かい層 / 大きな形の層)。層ごとに別の種で割り、インクを重ねる。
//   大きな形の層は Burst / Gate / Fiber / Rings だけを、紙で隠さずに半透明で上へ重ねる。
//   タイル 11 種: Stripe (縞・バーコード) / Dots (点線の格子) / Burst (放射状の束、灰色でぼける) /
//     Bubble (円の中の点の連なり) / Gate (階段状の入れ子の門形) / Glyph (刻印のような記号の列) /
//     Fiber (細い有機的な線の束) / Rings (同心円と軸と目盛り) / Staff (五線と符頭) / Mesh (細かい格子と詰まった升) /
//     Cell (1 次元のセル・オートマトン。Rule 30 / 90 / 110 などを引き、拍で 1 世代ずつ上から下へ積む)
//   色は灰色のインクが中心で、ときどき青灰・くすんだ桃のタイルが混ざる。
//   動き: Relayout 拍ごとに区画ごと引き直し、Swap 拍ごとにタイルが位相をずらして種類を差し替える (拍頭で描き込まれる)。
//     タイルの中は拍で流れる・回る・脈打つ (Motion)。拍頭の押し出しと音でインクが濃くなる (Kick)。
//   座標は画面の高さ基準の無限の格子なので、横長・縦長・正方形のどれでも同じ密度で埋まる。
//   3D FX: 3D FX / 折りが効いているあいだは app が uFx3dMatte = 1 にし、紙を透過で出す (紙の色は 3D 段の最後に敷かれる)。
// @matte uNtPaper
// =====================================================

// @group Layout
// @param uNtSeed     0..100   = 0.0   @desc 乱数の種。値を変えると別の区画とタイルになる
// @param uNtDensity  1..16    = 3.0   @desc 区画の細かさ (画面の高さあたりの根の升の数)
// @param uNtDepth    0..6     = 4.0   @desc 升を割る深さ (回数)。上げるほど小さなタイルが増える
// @param uNtSplit    0..100   = 72.0  @desc 升を割る確率 (%)。下げると大きなタイルが残る
// @param uNtVar      0..100   = 60.0  @desc 割る位置のばらつき (%)。0 で真ん中で割る
// @param uNtLayers   1..3     = 3.0   @desc 重ねる層の数。1 = 中くらいの層だけ / 2 = + 大きな形の層 (放射・束・門形・同心円を上に重ねる) / 3 = + 細かい層
// @param uNtEmpty    0..100   = 8.0   @desc 何も描かない (紙のままの) タイルの割合 (%)
// @param uNtMargin   0..100   = 0.0   @desc 余白率 (%)。全部の層で、タイルを貼らずに紙 (Clear で透過) のまま残す区画の割合。0 で従来の密度、100 の近くでは数枚だけ残る
// @param uNtMarginCluster 0..100 = 0.0 @desc 余白の散らばり方 (%)。0 = 区画ごとにバラバラに空く / 100 = 空く区画が大きな塊にまとまる (全部の層で同じ所が空く)。空く割合は余白率のまま
// @param uNtGap      0..100   = 12.0  @desc タイルどうしの隙間 (%)
// @param uNtCover    0..100   = 45.0  @desc 下の層を紙で隠すタイルの割合 (%)。上げるとタイルの矩形がはっきりする
// @param uNtFrame    0..100   = 25.0  @desc 細い枠で囲むタイルの割合 (%)
// @param uNtScale    30..300  = 100.0 @desc 全体の大きさ (%)
// @param uNtTilt     -180..180 = 0.0  @desc 全体の回転 (度)

// @group Tiles
// @param uNtWStripe  0..100   = 70.0  @desc 縞・バーコードの出やすさ
// @param uNtWDots    0..100   = 55.0  @desc 点線の格子の出やすさ
// @param uNtWBurst   0..100   = 35.0  @desc 放射状の束 (灰色でぼける) の出やすさ。大きいタイルに出やすい
// @param uNtWBubble  0..100   = 45.0  @desc 円の中の点の連なりの出やすさ
// @param uNtWGate    0..100   = 40.0  @desc 階段状の入れ子の門形の出やすさ
// @param uNtWGlyph   0..100   = 60.0  @desc 刻印のような記号の列の出やすさ
// @param uNtWFiber   0..100   = 35.0  @desc 細い有機的な線の束の出やすさ。大きいタイルに出やすい
// @param uNtWRings   0..100   = 35.0  @desc 同心円と軸の出やすさ
// @param uNtWStaff   0..100   = 30.0  @desc 五線と符頭の出やすさ
// @param uNtWMesh    0..100   = 50.0  @desc 細かい格子と詰まった升の出やすさ
// @param uNtWCell    0..100   = 45.0  @desc セル・オートマトンの格子の出やすさ
// @param uNtCaSteps  1..8     = 1.0   @desc セル・オートマトンが 1 拍に進む世代の数
// @param uNtCaCell   3..40    = 9.0   @desc セル・オートマトンの升の大きさ (画素)

// @group Motion
// @param uNtRelayout 0..32    = 8.0   @desc N 拍ごとに区画を丸ごと引き直す。0 で引き直さない
// @param uNtSwap     0..16    = 2.0   @desc N 拍ごとにタイルの種類を差し替える機会。タイルごとに拍をずらす。0 で差し替えない
// @param uNtSwapRate 0..100   = 40.0  @desc 差し替えの機会に実際に替わるタイルの割合 (%)
// @param uNtDrawIn   0..100   = 35.0  @desc 替わったタイルが描き込まれる時間 (1 拍に対する %)。0 で一瞬で出る
// @param uNtMotion   0..100   = 50.0  @desc タイルの中の動き (流れる・回る・脈打つ) の量 (%)
// @param uNtSpeed    10..300  = 100.0 @desc 全体の速さ (%)
// @param uNtKick     0..200   = 100.0 @desc 拍・音の効き (%)。拍頭と音でインクが濃くなり、タイルが跳ねる

// @group Look
// @param uNtLine     20..400  = 100.0 @desc 線の太さ (%)
// @param uNtTone     0..100   = 82.0  @desc インクの濃さ (%)
// @param uNtToneVar  0..100   = 55.0  @desc タイルごとの濃さのばらつき (%)
// @param uNtBlur     0..100   = 55.0  @desc 放射状の束と大きな模様のぼけ (%)
// @param uNtTint     0..100   = 16.0  @desc 青灰・桃のタイルになる割合 (%)
// @param uNtGrain    0..100   = 30.0  @desc 紙とインクのざらつき (%)
// @param uNtClear    0..100   = 0.0   @desc 紙を透過する量 (%)。Slot B で下の絵に記号だけを重ねる
// @param uNtPaper    color = #ebe5d3 @desc 紙の色
// @param uNtInk      color = #3a3a3c @desc インクの色
// @param uNtBlue     color = #6a8494 @desc 青灰のタイルの色
// @param uNtPink     color = #b38a8c @desc 桃のタイルの色
uniform float uNtSeed;
uniform float uNtDensity;
uniform float uNtDepth;
uniform float uNtSplit;
uniform float uNtVar;
uniform float uNtLayers;
uniform float uNtEmpty;
uniform float uNtMargin;
uniform float uNtMarginCluster;
uniform float uNtGap;
uniform float uNtCover;
uniform float uNtFrame;
uniform float uNtScale;
uniform float uNtTilt;
uniform float uNtWStripe;
uniform float uNtWDots;
uniform float uNtWBurst;
uniform float uNtWBubble;
uniform float uNtWGate;
uniform float uNtWGlyph;
uniform float uNtWFiber;
uniform float uNtWRings;
uniform float uNtWStaff;
uniform float uNtWMesh;
uniform float uNtWCell;
uniform float uNtCaSteps;
uniform float uNtCaCell;
uniform float uNtRelayout;
uniform float uNtSwap;
uniform float uNtSwapRate;
uniform float uNtDrawIn;
uniform float uNtMotion;
uniform float uNtSpeed;
uniform float uNtKick;
uniform float uNtLine;
uniform float uNtTone;
uniform float uNtToneVar;
uniform float uNtBlur;
uniform float uNtTint;
uniform float uNtGrain;
uniform float uNtClear;
uniform vec3 uNtPaper;
uniform vec3 uNtInk;
uniform vec3 uNtBlue;
uniform vec3 uNtPink;
uniform float uFx3dMatte; // app が設定: 1 = 3D FX 中 (紙を透過で出す)

// ---- 乱数 ----
float nt_h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float nt_h1f(float x){ return fract(sin(x * 91.3458 + 1.73) * 47453.5453); }
vec4 nt_h4(vec2 p){
  return vec4(nt_h1(p), nt_h1(p + 17.31), nt_h1(p + 41.77), nt_h1(p + 73.13));
}
float nt_noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(nt_h1(i), nt_h1(i + vec2(1, 0)), f.x), mix(nt_h1(i + vec2(0, 1)), nt_h1(i + vec2(1, 1)), f.x), f.y);
}
float nt_fbm(vec2 p){ return 0.55 * nt_noise(p) + 0.3 * nt_noise(p * 2.03 + 7.1) + 0.15 * nt_noise(p * 4.07 + 3.3); }

// ---- 線の描き方 ----
float nt_aa;   // タイルの局所座標 (0..1) での 1 画素
float nt_lw;   // 線の太さの倍率
// d = 線からの距離 (局所座標)。w = 太さ (画素)
float nt_line(float d, float w){ float hw = 0.5 * w * nt_lw * nt_aa; return 1.0 - smoothstep(hw, hw + nt_aa, abs(d)); }
float nt_fill(float d){ return 1.0 - smoothstep(-0.5 * nt_aa, 0.5 * nt_aa, d); }   // d < 0 が中
float nt_box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }

// ---- 余白 ----
float nt_cell0;   // 根の升の大きさ (中くらいの層、高さ基準)
// 重み wa・wb (和 1) で混ぜた 2 つの一様乱数 v = wa*a + wb*b の分布関数 = 一様に直す (台形分布の CDF)
float nt_mixCdf(float v, float wa, float wb){
  float lo = min(wa, wb), hi = max(wa, wb);
  if(lo < 1e-4) return v;
  if(v < lo) return v * v / (2.0 * lo * hi);
  if(v < hi) return (v - 0.5 * lo) / hi;
  return 1.0 - (1.0 - v) * (1.0 - v) / (2.0 * lo * hi);
}

// ---- 拍 ----
float nt_beat;  // 拍 (Speed を掛けた値)
float nt_kick;  // 拍頭の押し出し 0..1
float nt_mot;   // Motion 0..1

// ===================== タイル =====================
// u = タイルの局所座標 (0..1)、asp = タイルの縦横比 (幅/高さ)、r = タイルの乱数、soft = ぼけ (0..1)
// 戻り値 = インクの被覆 0..1

// 0 Stripe: 縞・バーコード。帯が縦か横に並び、帯ごとに幅と濃さが違う。一部は細い縦棒の列
float nt_stripe(vec2 u, float asp, vec4 r){
  bool vert = r.x < 0.5;
  vec2 v = vert ? u : u.yx;
  float n = floor(mix(10.0, 46.0, r.y));
  float scroll = nt_mot * (r.z < 0.5 ? 1.0 : -1.0) * floor(nt_beat) * (1.0 / n) * floor(1.0 + r.w * 3.0);
  float x = v.x * n + scroll * n;
  float id = floor(x);
  float f = fract(x);
  float hb = nt_h1(vec2(id, r.y * 31.0));
  float w = mix(0.15, 0.85, nt_h1(vec2(id, r.z * 17.0)));
  float on = step(0.32, hb);
  float bar = on * (1.0 - smoothstep(w - nt_aa * n, w, f));
  // 帯を横に区切る (バーコードの段)
  float rows = floor(mix(1.0, 6.0, r.w));
  float yy = fract(v.y * rows);
  float cut = smoothstep(0.0, nt_aa * rows * 1.5, yy) * smoothstep(0.0, nt_aa * rows * 1.5, 1.0 - yy - 0.12);
  if(rows < 1.5) cut = 1.0;
  float tone = mix(0.45, 1.0, nt_h1(vec2(id, 9.1)));
  return bar * cut * tone;
}

// 1 Dots: 点線の格子。点が升目に並び、ときどき太い点・点線の罫が入る
float nt_dots(vec2 u, float asp, vec4 r){
  float hpx = 1.0 / nt_aa;   // タイルの高さ (画素)
  float n = clamp(floor(mix(8.0, 26.0, r.x)), floor(hpx / 34.0), max(floor(hpx / 7.0), 1.0));
  vec2 g = vec2(u.x * asp, u.y) * n;
  float shift = nt_mot * floor(nt_beat) * (r.y < 0.5 ? 1.0 : 0.0);
  g.x += shift;
  vec2 id = floor(g), f = fract(g) - 0.5;
  float big = step(0.86, nt_h1(id + r.z * 13.0));
  float rad = mix(0.1, 0.32, big) * (1.0 + 0.4 * nt_kick * big);
  float pa = nt_aa * n;
  float dt0 = 1.0 - smoothstep(rad - pa, rad + pa, length(f));
  // 点線の罫 (行・列のいくつかに細かい点の線)
  float rowLine = step(0.75, nt_h1(vec2(id.y, r.w * 7.0)));
  float dash = step(0.5, fract(g.x * 4.0)) * (1.0 - smoothstep(0.0, pa * 0.8, abs(f.y)));
  return max(dt0 * mix(0.7, 1.0, big), dash * rowLine * 0.75);
}

// 2 Burst: 放射状の束。中心から長さの違う光線が密に出る。灰色でぼける (Blur)
float nt_rays(float ang, float rad, float n, float seed, float soft, float rmax){
  float a = ang * n;
  float id = floor(a);
  float ray = nt_h1(vec2(id, seed));
  float w = mix(0.1, 0.8, ray);
  float rf = abs(fract(a) - 0.5) * 2.0;
  float px = nt_aa / max(rad * 6.2831853 / n, 1e-4);    // 光線 1 本の幅に対する 1 画素
  float sharp = 1.0 - smoothstep(w - px, w + px, rf);
  float blurV = (1.0 - rf) * mix(0.4, 1.0, ray);
  float line = mix(sharp, blurV, soft) * mix(0.35, 1.0, ray);
  float len = rmax * mix(0.3, 1.0, nt_h1(vec2(id, seed + 5.0))) * (1.0 + 0.2 * nt_kick);
  return line * smoothstep(len, len * 0.15, rad);
}
float nt_burst(vec2 u, float asp, vec4 r, float soft){
  vec2 c = vec2(mix(0.3, 0.7, r.x), mix(0.3, 0.7, r.y));
  vec2 p = (u - c) * vec2(asp, 1.0);
  float rad = length(p);
  float rmax = max(max(c.x, 1.0 - c.x) * asp, max(c.y, 1.0 - c.y)) * 1.1;
  float ang = atan(p.y, p.x) / 6.2831853 + 0.5;
  float rot = nt_mot * 0.02 * nt_beat * (r.w < 0.5 ? 1.0 : -1.0);
  float n = floor(mix(70.0, 160.0, r.z));
  float v = 0.65 * nt_rays(ang + rot, rad, n, r.w * 11.0, soft, rmax)
          + 0.55 * nt_rays(ang - rot * 0.6 + 0.13, rad, floor(n * 2.37), r.w * 7.0 + 3.0, soft, rmax * 0.8);
  // ぼけた灰色の雲と、中心の明るい核・それを囲む暗い輪
  float cloud = exp(-rad / (rmax * 0.22)) * 0.55 * soft;
  float ringD = smoothstep(0.035, 0.06, rad) * smoothstep(0.16, 0.06, rad) * 0.5;
  float core = smoothstep(0.045, 0.0, rad);
  return clamp(v + cloud + ringD - core, 0.0, 1.0);
}

// 3 Bubble: 円の中の点。円が少し重なりながら連なり、それぞれの中に黒い点
float nt_bubble(vec2 u, float asp, vec4 r){
  float n = floor(mix(3.0, 8.0, r.x));
  vec2 g = vec2(u.x * asp, u.y) * n;
  float cov = 0.0;
  for(int k = 0; k < 4; k++){
    vec2 o = vec2(float(k & 1), float(k >> 1)) * 0.5;
    vec2 gg = g + o;
    vec2 id = floor(gg), f = fract(gg) - 0.5;
    vec4 h = nt_h4(id + r.yz * 19.0 + float(k) * 3.1);
    if(h.x < 0.45) continue;
    vec2 c = (h.yz - 0.5) * 0.25;
    float R = mix(0.28, 0.46, h.w);
    float pa = nt_aa * n;
    float d = length(f - c);
    float ring = 1.0 - smoothstep(0.0, pa * 1.2 * nt_lw, abs(d - R));
    float ring2 = 1.0 - smoothstep(0.0, pa * 1.0 * nt_lw, abs(d - R * 0.82));
    float ph = nt_h1(id + 3.3) * 6.2831853 + nt_mot * floor(nt_beat + h.x * 4.0) * 1.7;
    vec2 dc = c + vec2(cos(ph), sin(ph)) * R * 0.45;
    float dr = R * mix(0.12, 0.22, h.y) * (1.0 + 0.5 * nt_kick);
    float dt = 1.0 - smoothstep(dr - pa, dr + pa, length(f - dc));
    cov = max(cov, max(max(ring * 0.75, ring2 * 0.4 * step(0.6, h.y)), dt));
  }
  return cov;
}

// 4 Gate: 階段状の入れ子の門形 (∩ を何重にも、下が開く)。外側ほど段が下がる
float nt_gate(vec2 u, float asp, vec4 r){
  vec2 p = vec2((u.x - 0.5) * asp, u.y);
  bool up = r.x < 0.7;
  if(!up) p.y = 1.0 - p.y;
  float n = floor(mix(5.0, 14.0, r.y));
  float halfW = 0.5 * asp * 0.92;
  float top = 0.06;
  // 門形までの距離: 上辺 (y = top + s) と左右の柱 (|x| = halfW - s)。s を段で刻む
  float sx = halfW - abs(p.x);
  float sy = p.y - top;
  float s = min(sx * 1.0, sy);
  if(s < 0.0) return 0.0;
  float step_ = (min(halfW, 1.0 - top)) / n;
  float pulse = nt_mot * fract(nt_beat) * step_ * (1.0 - fract(nt_beat));
  float k = (s + pulse) / step_;
  float f = fract(k);
  float id = floor(k);
  // 内側ほど薄い / 段ごとに太さが替わる
  float w = mix(0.18, 0.55, nt_h1(vec2(id, r.z * 9.0)));
  float px = nt_aa / step_;
  float band = 1.0 - smoothstep(w - px, w + px, f);
  // 段の内側の開口部 (下は開く): 柱の下端を段ごとに上げる = 階段状
  float stairs = step(p.y, 1.0 - id * step_ * mix(0.2, 0.8, r.w));
  float tone = mix(0.55, 1.0, id / n);
  // 細かい横の縞を重ねる (網のような質感)
  float hatch = step(0.45, fract(p.y * mix(60.0, 140.0, r.z)));
  return band * stairs * tone * mix(1.0, hatch, 0.4);
}

// 5 Glyph: 刻印のような記号の列。3×5 のビットのグリフを行に並べる。拍ごとに一部が打ち替わる
float nt_glyph(vec2 u, float asp, vec4 r){
  float hpx = 1.0 / nt_aa;
  float rows = clamp(floor(mix(2.0, 9.0, r.x)), floor(hpx / 46.0), max(floor(hpx / 9.0), 1.0));
  float cw = 0.62;
  vec2 g = vec2(u.x * asp * rows / cw, u.y * rows);
  vec2 id = floor(g);
  vec2 f = fract(g);
  // 字の枠の中の 3×5 の升
  vec2 q = (f - vec2(0.15, 0.12)) / vec2(0.7, 0.76);
  if(q.x < 0.0 || q.x >= 1.0 || q.y < 0.0 || q.y >= 1.0) return 0.0;
  float blank = step(nt_h1(id + r.yz * 23.0), 0.12);
  float ep = floor(nt_beat + nt_h1(id + 5.5) * 4.0);
  float ch = nt_h1(id + r.w * 37.0 + (nt_h1(id + 1.7) < nt_mot * 0.6 ? ep : 0.0) * 1.31);
  vec2 b = floor(q * vec2(3.0, 5.0));
  float bitId = b.y * 3.0 + b.x;
  // 左右対称にして記号らしくする
  float bx = min(b.x, 2.0 - b.x);
  float bit = step(0.48, nt_h1(vec2(bx * 7.0 + b.y * 3.0, ch * 101.0)));
  // 升の中を少し縮める (刻印の角を立てる)
  vec2 cf = fract(q * vec2(3.0, 5.0)) - 0.5;
  float pa = nt_aa * rows * 5.0;
  float sq = 1.0 - smoothstep(0.42 - pa, 0.42 + pa, max(abs(cf.x), abs(cf.y)));
  return bit * sq * (1.0 - blank) * mix(0.75, 1.0, nt_h1(vec2(id.y, 4.4)));
}

// 6 Fiber: 細い有機的な線の束。歪めた場の等値線を細く引く (植物や毛の束)
float nt_fiber(vec2 u, float asp, vec4 r, float soft){
  float fa = r.y * 3.14159;
  vec2 pp = mat2(cos(fa), -sin(fa), sin(fa), cos(fa)) * vec2((u.x - 0.5) * asp, u.y - 0.5);
  vec2 p = pp * vec2(mix(0.5, 0.9, r.x), mix(2.4, 4.2, r.x)) + r.yz * 40.0;   // 片方向に伸ばす = 毛の流れ
  float t = nt_mot * nt_beat * 0.08;
  vec2 w = vec2(nt_fbm(p * 0.9 + vec2(t, 0.0)), nt_fbm(p * 0.9 + vec2(5.2, -t)));
  float n = nt_fbm(p + 2.4 * w);
  float k = mix(9.0, 20.0, r.w);
  float v = n * k;
  float f = abs(fract(v) - 0.5);
  // 等値線の 1 画素 = |∇v| × 画素。fwidth で近似
  float fw = max(fwidth(v), 1e-4);
  float line = 1.0 - smoothstep(0.0, fw * 1.2 * nt_lw, f);
  // 束の形: やわらかい塊で切る
  vec2 c = u - 0.5;
  float blob = smoothstep(0.62, 0.15, length(c * vec2(1.0, 1.0)) + 0.35 * (nt_fbm(p * 0.7) - 0.5));
  return line * blob * mix(1.0, 0.75, soft);
}

// 7 Rings: 同心円と軸。十字の軸に目盛り、外側の輪に刻み
float nt_rings(vec2 u, float asp, vec4 r){
  vec2 p = (u - 0.5) * vec2(asp, 1.0);
  float R = 0.5 * min(asp, 1.0) * 0.92;
  float d = length(p);
  float n = floor(mix(3.0, 9.0, r.x));
  float k = d / R * n - nt_mot * fract(nt_beat) * (r.y < 0.5 ? 1.0 : 0.0);
  float px = nt_aa * n / R;
  float ring = (1.0 - smoothstep(0.0, px * 0.7 * nt_lw, abs(fract(k + 0.5) - 0.5))) * step(d, R * 1.01);
  float axis = max(nt_line(p.x, 1.0), nt_line(p.y, 1.0)) * step(d, R * 1.15);
  // 外周の刻み
  float ang = atan(p.y, p.x) / 6.2831853;
  float tn = floor(mix(24.0, 72.0, r.z));
  float rot = nt_mot * floor(nt_beat) / tn * 2.0;
  float tick = (1.0 - smoothstep(0.0, nt_aa / (R * 6.2831853 / tn) * nt_lw, abs(fract((ang + rot) * tn) - 0.5) - 0.42))
             * step(R - max(nt_aa * 7.0 * nt_lw, R * 0.012), d) * step(d, R);
  // 中心の点と、ずれた小さな円 (計器の針の先)
  float cd = 1.0 - smoothstep(0.02, 0.02 + nt_aa, d);
  float ph = nt_beat * nt_mot * 0.5 + r.w * 6.28;
  vec2 sp = vec2(cos(ph), sin(ph)) * R * 0.6;
  float needle = nt_line(dot(p, vec2(-sp.y, sp.x)) / max(length(sp), 1e-4), 1.0) * step(0.0, dot(p, sp)) * step(d, R * 0.6);
  return max(max(ring * 0.8, axis * 0.7), max(max(tick, cd), needle * 0.9));
}

// 8 Staff: 五線と符頭。線の上に黒丸・白丸と棒、ときどき縦の小節線
float nt_staff(vec2 u, float asp, vec4 r){
  float sys = floor(mix(1.0, 4.0, r.x));
  float y = u.y * sys;
  float sid = floor(y);
  float fy = fract(y);
  // 1 段の中の五線 (0.25..0.75)
  float sp = 0.1;
  float ly = (fy - 0.3) / sp;
  float lid = floor(ly + 0.5);
  float lines = (lid >= 0.0 && lid <= 4.0) ? 1.0 - smoothstep(0.0, nt_aa * sys * nt_lw * 0.7, abs(ly - lid) * sp) : 0.0;
  float W = asp * sys;
  float x = u.x * W / (sp * 2.2) + nt_mot * floor(nt_beat) * 2.0;
  float nid = floor(x);
  float fx = fract(x) - 0.5;
  vec4 h = nt_h4(vec2(nid, sid + r.y * 17.0));
  float note = 0.0;
  if(h.x > 0.35){
    float pos = floor(h.y * 11.0) - 1.0;   // 線と線のあいだも使う
    float ny = 0.3 + pos * sp * 0.5;
    vec2 q = vec2(fx * sp * 2.2, fy - ny);
    q = mat2(0.87, -0.5, 0.5, 0.87) * q;
    float e = length(q / vec2(sp * 0.62, sp * 0.45)) - 1.0;
    float pa = nt_aa * sys / (sp * 0.5);
    float head = 1.0 - smoothstep(-pa, pa, e);
    float open = step(0.75, h.z);
    if(open > 0.5) head *= smoothstep(-0.55 - pa, -0.55 + pa, e);
    float stemX = fx * sp * 2.2 - sp * 0.55;
    float stem = (1.0 - smoothstep(0.0, nt_aa * sys * nt_lw * 0.8, abs(stemX))) * step(fy, ny) * step(ny - sp * 3.2, fy);
    note = max(head, stem * step(0.2, h.w)) * (1.0 + 0.0 * nt_kick);
  }
  float bar = (h.w > 0.88) ? (1.0 - smoothstep(0.0, nt_aa * W / (sp * 2.2) * nt_lw, abs(fx + 0.5))) * step(0.3, fy) * step(fy, 0.7) : 0.0;
  return max(max(lines * 0.7, note), bar);
}

// 9 Mesh: 細かい格子と、ところどころ詰まった升 (基板・升目の帳面のような密な面)
float nt_mesh(vec2 u, float asp, vec4 r){
  float n = floor(mix(16.0, 60.0, r.x));
  vec2 g = vec2(u.x * asp, u.y) * n;
  vec2 id = floor(g), f = fract(g);
  float pa = nt_aa * n;
  float grid = max(1.0 - smoothstep(0.0, pa * nt_lw * 0.6, min(f.x, 1.0 - f.x)), 1.0 - smoothstep(0.0, pa * nt_lw * 0.6, min(f.y, 1.0 - f.y)));
  // 詰まった升: 大きめの塊 (4×4 升ごと) で決め、拍で一部が点滅
  vec2 bid = floor(id / 4.0);
  float ep = floor(nt_beat * (nt_mot > 0.01 ? 1.0 : 0.0) + nt_h1(bid + 2.0) * 8.0);
  float blk = step(0.72, nt_h1(bid + r.y * 11.0 + floor(ep / 4.0) * 0.37 * nt_mot));
  float cell = blk * step(0.3, nt_h1(id + r.z * 3.0)) * (1.0 - smoothstep(0.38 - pa, 0.38 + pa, max(abs(f.x - 0.5), abs(f.y - 0.5))));
  return max(grid * 0.55, cell * 0.95);
}

// 10 Cell: 1 次元のセル・オートマトン。行 = 世代 (上から下へ積む)、升目の点の上に生きた升を塗る。
//   1 行は W 升 (≦ 32、端は輪につなぐ) で、32 ビットの整数 1 つに詰めて 1 世代を数回のビット演算で進める。
//   種の行 (乱数か中央の 1 升) から拍で世代を進め、行が埋まったら新しい種と規則で描き直す。
uint nt_caStep(uint c, uint rule, uint mask, int W){
  uint wm = uint(W - 1);
  uint L = ((c << 1u) | (c >> wm)) & mask;   // 左隣 (i-1) を i へ
  uint R = ((c >> 1u) | (c << wm)) & mask;   // 右隣 (i+1) を i へ
  uint nL = ~L & mask, nC = ~c & mask, nR = ~R & mask;
  uint o = 0u;
  o |= (nL & nC & nR) & (0u - ((rule >> 0u) & 1u));
  o |= (nL & nC &  R) & (0u - ((rule >> 1u) & 1u));
  o |= (nL &  c & nR) & (0u - ((rule >> 2u) & 1u));
  o |= (nL &  c &  R) & (0u - ((rule >> 3u) & 1u));
  o |= ( L & nC & nR) & (0u - ((rule >> 4u) & 1u));
  o |= ( L & nC &  R) & (0u - ((rule >> 5u) & 1u));
  o |= ( L &  c & nR) & (0u - ((rule >> 6u) & 1u));
  o |= ( L &  c &  R) & (0u - ((rule >> 7u) & 1u));
  return o;
}
float nt_cell(vec2 u, float asp, vec4 r){
  float hpx = 1.0 / nt_aa;            // タイルの高さ (画素)
  float wpx = hpx * asp;
  float cpx = max(uNtCaCell, 2.0) * mix(0.8, 1.5, r.x);
  int W = int(clamp(floor(wpx / cpx), 6.0, 32.0));
  float cs = wpx / float(W);          // 升の大きさ (画素)
  int H = int(clamp(floor(hpx / cs), 3.0, 32.0));
  vec2 g = vec2(u.x * float(W), u.y * hpx / cs);
  int cx = int(floor(g.x)), cy = int(floor(g.y));
  if(cy >= H || cx >= W) return 0.0;
  // 世代: 拍 × Steps。H 世代で 1 周 (周ごとに種と規則を引き直す)
  float gen = floor(nt_beat * max(floor(uNtCaSteps + 0.5), 1.0) + floor(r.y * 7.0));
  float cyc = floor(gen / float(H));
  int shown = int(gen - cyc * float(H));   // いま描いている行 (0..H-1)
  vec4 h = nt_h4(vec2(cyc * 1.37 + r.z * 91.0, r.w * 53.0));
  const uint RULES[8] = uint[8](30u, 90u, 110u, 150u, 184u, 45u, 73u, 54u);
  uint rule = RULES[int(h.x * 7.999)];
  uint mask = W >= 32 ? 0xffffffffu : ((1u << uint(W)) - 1u);
  uint c;
  if(h.y < 0.35){
    c = 1u << uint(W / 2);            // 中央の 1 升 (Rule 90 なら三角の入れ子)
  } else {
    c = uint(nt_h1(vec2(cyc, r.x * 17.0)) * 65535.0) | (uint(nt_h1(vec2(cyc + 3.1, r.y * 13.0)) * 65535.0) << 16u);
    c &= mask;
  }
  // cy 行目まで進める (上限 32 回 = H の上限。uniform 依存で抜ける)
  int n = min(cy, H);
  for(int i = 0; i < 32; i++){
    if(i >= n) break;
    c = nt_caStep(c, rule, mask, W);
  }
  bool alive = ((c >> uint(cx)) & 1u) == 1u;
  bool drawn = cy <= shown || nt_mot < 0.01;
  vec2 f = fract(g) - 0.5;
  float pa = nt_aa * hpx / cs;        // 升の局所座標での 1 画素
  float sq = 1.0 - smoothstep(0.42 - pa, 0.42 + pa, max(abs(f.x), abs(f.y)));
  float dt0 = 1.0 - smoothstep(0.07 * nt_lw, 0.07 * nt_lw + pa, length(f));
  // 最新の行は拍頭で濃く
  float lv = (cy == shown) ? mix(0.75, 1.0, clamp(nt_kick, 0.0, 1.0)) : 0.85;
  return max(dt0 * 0.55, (alive && drawn) ? sq * lv : 0.0);
}

// ===================== 区画 =====================
// 層 L の、q (画面の高さ基準) を含むタイル。戻り値: タイルの局所座標 u、大きさ sz (高さ基準)、タイルの id
struct NtTile { vec2 u; vec2 sz; vec2 id; float depth; };

NtTile nt_tile(vec2 q, float cell, vec2 seed){
  NtTile t;
  vec2 g = q / cell;
  vec2 root = floor(g);
  vec2 lo = vec2(0.0), hi = vec2(1.0);
  vec2 lp = fract(g);
  vec2 path = root * 1.618 + seed;
  float split = uNtSplit * 0.01;
  float var = uNtVar * 0.01;
  int maxD = int(clamp(floor(uNtDepth + 0.5), 0.0, 6.0));
  float d = 0.0;
  for(int i = 0; i < 6; i++){
    if(i >= maxD) break;
    vec4 h = nt_h4(path);
    // 浅い段ほど割りやすい
    float pr = split * (1.0 - 0.12 * float(i));
    if(h.x > pr) break;
    vec2 ext = (hi - lo) * vec2(1.0, 1.0);
    bool sx = ext.x > ext.y * 1.15 ? true : (ext.y > ext.x * 1.15 ? false : h.y < 0.5);
    float at = 0.5 + (h.z - 0.5) * 0.7 * var;
    if(sx){
      float m = mix(lo.x, hi.x, at);
      if(lp.x < m){ hi.x = m; path = path * 1.31 + vec2(3.1, 0.7); } else { lo.x = m; path = path * 1.31 + vec2(5.3, 1.9); }
    } else {
      float m = mix(lo.y, hi.y, at);
      if(lp.y < m){ hi.y = m; path = path * 1.31 + vec2(0.9, 4.7); } else { lo.y = m; path = path * 1.31 + vec2(2.3, 6.1); }
    }
    path = fract(path * 0.0137) * 977.0;
    d += 1.0;
  }
  t.u = (lp - lo) / (hi - lo);
  t.sz = (hi - lo) * cell;
  t.id = path;
  t.depth = d;
  return t;
}

// 種類の重み (層ごとの寄せ: big = 大きい層ほど Burst / Fiber / Rings / Gate)
float nt_pick(float x, float big, float small, float over){
  float no = 1.0 - over;   // 重ねる層 (over) は大きな形 (Burst / Gate / Fiber / Rings) だけ
  float w0 = uNtWStripe * (1.0 + small) * no;
  float w1 = uNtWDots * (1.0 + small * 0.6) * no;
  float w2 = uNtWBurst * (0.15 + big * 2.2 + over * 2.5);
  float w3 = uNtWBubble * no;
  float w4 = uNtWGate * (0.4 + big * 1.2);
  float w5 = uNtWGlyph * (1.0 + small) * no;
  float w6 = uNtWFiber * (0.15 + big * 2.0 + over * 1.5);
  float w7 = uNtWRings * (0.5 + big);
  float w8 = uNtWStaff * no;
  float w9 = uNtWMesh * (1.0 + small * 0.5) * no;
  float w10 = uNtWCell * no;
  float tot = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;
  if(tot <= 0.0) return -1.0;
  float a = x * tot;
  if(a < w0) return 0.0; a -= w0;
  if(a < w1) return 1.0; a -= w1;
  if(a < w2) return 2.0; a -= w2;
  if(a < w3) return 3.0; a -= w3;
  if(a < w4) return 4.0; a -= w4;
  if(a < w5) return 5.0; a -= w5;
  if(a < w6) return 6.0; a -= w6;
  if(a < w7) return 7.0; a -= w7;
  if(a < w8) return 8.0; a -= w8;
  if(a < w9) return 9.0;
  return 10.0;
}

float nt_eval(float type, vec2 u, float asp, vec4 r, float soft){
  if(type < 0.5) return nt_stripe(u, asp, r);
  if(type < 1.5) return nt_dots(u, asp, r);
  if(type < 2.5) return nt_burst(u, asp, r, soft);
  if(type < 3.5) return nt_bubble(u, asp, r);
  if(type < 4.5) return nt_gate(u, asp, r);
  if(type < 5.5) return nt_glyph(u, asp, r);
  if(type < 6.5) return nt_fiber(u, asp, r, soft);
  if(type < 7.5) return nt_rings(u, asp, r);
  if(type < 8.5) return nt_staff(u, asp, r);
  if(type < 9.5) return nt_mesh(u, asp, r);
  return nt_cell(u, asp, r);
}

// 1 層ぶん: col にインクを重ね、被覆を返す
float nt_layer(vec2 q, float cell, float L, float px, float epoch, float paperTone, inout vec3 col, inout float keep){
  vec2 seed = vec2(uNtSeed * 7.13 + L * 31.7 + epoch * 13.37, uNtSeed * 3.71 + L * 17.3 + epoch * 5.91);
  // 層ごとに格子をずらす (タイルの境目が揃わない)
  vec2 off = vec2(nt_h1f(L * 3.7 + uNtSeed), nt_h1f(L * 5.3 + uNtSeed + 1.0)) * cell;
  NtTile t = nt_tile(q + off, cell, seed);
  vec4 r0 = nt_h4(t.id);

  // 差し替え: タイルごとに位相をずらした Swap 拍の区切り
  float sw = floor(uNtSwap + 0.5);
  float slot = 0.0, since = 99.0;
  if(sw > 0.0){
    float ph = floor(r0.x * sw);
    float b = nt_beat + ph;
    float k = floor(b / sw);
    // 直近で実際に替わった区切りまで遡る (最大 24 回。上限は uniform 依存 = ANGLE の定数ループ展開を避ける)。
    //   見つからなければ周期で動かない基準の絵 (slot = -1) のまま = Swap Rate 0 では一切替わらない
    float rate = uNtSwapRate * 0.01;
    int back = rate > 0.0 ? int(24.0 + 0.0 * uNtSwap) : 0;
    slot = -1.0;
    for(int i = 0; i < 24; i++){
      if(i >= back) break;
      float kk = k - float(i);
      if(nt_h1(t.id + kk * 0.731) < rate){ slot = kk; since = b - kk * sw; break; }
    }
  }
  vec4 r = nt_h4(t.id + slot * 1.917 + 0.5);
  // 大きい層と細かい層は間引いて、中くらいの層のタイルを主役にする
  float extraE = L < 0.5 ? 0.4 : (L > 1.5 ? 0.45 : 0.0);
  float empty = step(nt_h1(t.id + slot * 0.37 + 9.0), 1.0 - (1.0 - uNtEmpty * 0.01) * (1.0 - extraE));
  float sizeH = min(t.sz.x, t.sz.y);
  float big = smoothstep(0.08, 0.45, sizeH);
  float small = 1.0 - smoothstep(0.03, 0.12, sizeH);
  float type = nt_pick(r.x, big, small, L < 0.5 ? 1.0 : 0.0);
  // 余白率: 区画ごとの乱数と比べて貼らずに残す (引き直し・差し替えでも同じ割合)
  //   Margin Cluster: 区画ごとの乱数と、タイルの中心が入る粗い升 (根の升の 3 倍、全部の層で共通) の乱数を混ぜる。
  //   混ぜた値を分布関数で一様に戻してから比べるので、どの散らばり方でも空く割合は余白率のまま
  float mr = uNtMargin * 0.01;
  if(mr > 0.0){
    float mc = clamp(uNtMarginCluster * 0.01, 0.0, 1.0);
    float ha = nt_h1(t.id + slot * 0.53 + 21.7);
    vec2 ctr = (q + off) - (t.u - 0.5) * t.sz - off;   // タイルの中心 (層に共通の座標)
    float hb = nt_h1(floor(ctr / (nt_cell0 * 3.0)) + vec2(uNtSeed * 1.37 + epoch * 7.77, 31.9));
    float hv = nt_mixCdf(mix(ha, hb, mc), 1.0 - mc, mc);
    empty = max(empty, step(hv, mr));
  }
  if(type < 0.0) empty = 1.0;

  // 描き込み: 替わった直後は、拍頭から DrawIn の時間で端からぬぐうように出る
  float din = uNtDrawIn * 0.01;
  float reveal = 1.0;
  if(din > 0.0 && since < 1.0 + din){
    float prog = clamp(since / din, 0.0, 1.0);
    float dirSel = r.w;
    float edge = dirSel < 0.25 ? t.u.x : (dirSel < 0.5 ? 1.0 - t.u.x : (dirSel < 0.75 ? t.u.y : 1.0 - t.u.y));
    reveal = step(edge, prog * 1.02);
  }

  // 隙間: タイルの縁から内側へ
  float gap = uNtGap * 0.01 * 0.12 * min(sizeH, cell) ;
  vec2 dEdge = min(t.u, 1.0 - t.u) * t.sz;   // 縁までの距離 (高さ基準)
  float inside = smoothstep(gap, gap + px, min(dEdge.x, dEdge.y));
  vec2 innerSz = max(t.sz - 2.0 * gap, vec2(px));
  vec2 u = (t.u * t.sz - gap) / innerSz;
  float asp = innerSz.x / innerSz.y;
  nt_aa = px / innerSz.y;

  float soft = uNtBlur * 0.01 * (type > 1.5 && type < 2.5 ? 1.0 : 0.6);
  float cov = 0.0;
  if(empty < 0.5 && inside > 0.0){
    cov = nt_eval(type, clamp(u, 0.0, 1.0), asp, r.yzwx, soft);
  }
  // 枠
  if(empty < 0.5 && nt_h1(t.id + slot + 2.2) < uNtFrame * 0.01){
    float fd = min(dEdge.x, dEdge.y) - gap;
    float fr = 1.0 - smoothstep(0.0, px * nt_lw * 0.8, abs(fd - px));
    cov = max(cov, fr * 0.85 * step(-px, fd));
  }
  cov *= inside * reveal;

  // 濃さ: タイルごとのばらつき、拍頭の押し出し、Burst / Fiber はやや淡い (灰色)
  float tone = uNtTone * 0.01 * mix(1.0, mix(0.35, 1.0, r.z), uNtToneVar * 0.01);
  if(type > 1.5 && type < 2.5) tone *= 0.75;
  if(type > 5.5 && type < 6.5) tone *= 0.9;
  tone *= 1.0 + 0.35 * nt_kick * step(nt_h1(t.id + 4.4), 0.5);
  tone = clamp(tone, 0.0, 1.0);

  // 色: ふつうは灰色のインク、ときどき青灰 / 桃
  float tp = nt_h1(t.id + slot * 0.61 + 6.6);
  vec3 ink = uNtInk;
  float tint = uNtTint * 0.01;
  if(tp < tint * 0.55) ink = uNtBlue; else if(tp < tint) ink = uNtPink;
  // 大きなタイルのぼけた模様は灰色寄り
  ink = mix(ink, mix(uNtInk, uNtPaper, 0.35), soft * step(1.5, type) * step(type, 2.5) * 0.5);

  // 紙で隠す: このタイルの下 (下の層) を紙に戻してから描く
  float hide = (L > 0.5 && empty < 0.5 && nt_h1(t.id + slot * 0.29 + 8.1) < uNtCover * 0.01) ? inside * reveal : 0.0;
  col = mix(col, uNtPaper * paperTone, hide);
  float a = clamp(cov * tone, 0.0, 1.0);
  col = mix(col, ink, a);
  keep = mix(keep, 1.0, hide) * (1.0 - a);
  return a;
}

vec3 bg_notation(vec2 fc){
  float speed = uNtSpeed * 0.01;
  float bt = getBeat() * speed;
  if(isFree()) bt = time * (bpm / 60.0) * speed;   // drone: 秒で数える (拍の換算)
  nt_beat = bt;
  float kickAmt = clamp(uNtKick * 0.01, 0.0, 2.0);
  float audio = clamp(iAudio, 0.0, 1.0);
  nt_kick = clamp((exp(-fract(bt) * 6.0) * 0.8 + audio * 0.7) * kickAmt, 0.0, 1.5);
  nt_mot = uNtMotion * 0.01;
  nt_lw = uNtLine * 0.01;

  float zm = max(bgZoom, 0.001);
  float ta = radians(uNtTilt);
  mat2 tilt = mat2(cos(ta), -sin(ta), sin(ta), cos(ta));
  float sc = 100.0 / uNtScale;
  vec2 q = ((fc - 0.5 * resolution) / zm + bgCamPx) / resolution.y;
  q = tilt * q * sc;
  float px = sc / (resolution.y * zm);   // 1 画素 (高さ基準)

  float rl = floor(uNtRelayout + 0.5);
  float epoch = rl > 0.0 ? floor(bt / rl) : 0.0;

  vec3 col = uNtPaper;
  // 紙のむら
  float gr = uNtGrain * 0.01;
  col *= 1.0 - gr * 0.06 * (nt_fbm(q * 9.0) - 0.5) - gr * 0.05 * (nt_h1(fc) - 0.5);

  float cell = 1.0 / max(uNtDensity, 0.5);
  nt_cell0 = cell;
  float nL = floor(uNtLayers + 0.5);
  float keep = 1.0;   // 紙が見えている割合
  float pt = col.r / max(uNtPaper.r, 1e-3);   // 紙のむら (隠すタイルの紙にも同じむら)
  // 中くらいの層 → 細かい層 → 大きい層 (大きな形を半透明で上に重ねる)
  nt_layer(q, cell, 1.0, px, epoch, pt, col, keep);
  if(nL >= 3.0) nt_layer(q, cell * 0.55, 2.0, px, epoch, pt, col, keep);
  if(nL >= 2.0) nt_layer(q, cell * 2.3, 0.0, px, epoch, pt, col, keep);

  // インクのざらつき (かすれ)
  col = mix(col, uNtPaper, (1.0 - keep) * gr * 0.25 * nt_noise(fc * 0.7));

  float isPaper = clamp(keep, 0.0, 1.0);
  float a = 1.0 - isPaper * (uFx3dMatte > 0.5 ? 100.0 : uNtClear) * 0.01;
  bgAlpha = a;
  return col * a;
}
