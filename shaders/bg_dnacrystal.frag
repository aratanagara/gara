// =====================================================
// bg_dnacrystal — DNA Crystal
//   偏光顕微鏡で見た DNA の結晶 (Linden Gledhill の写真) を生成する。Pattern で 13 種の結晶を描き分け、
//   Random では成長の周期ごと (Grow = 0 のときは Seed ごと) に種類を引き直す。
//   ■ Spherulite: 核から針状の繊維が放射する球晶。黒いマルタ十字、縁は羽毛状。
//   ■ Fans: 扇形の束が面に割れて (ファセット) 画面を埋める。扇ごとに伸びる速さが違うので境界はぎざぎざ。
//       面の境に明暗の折り目、結晶の境に金色の縁。ところどころに薄い点 (ピット)。
//   ■ Fern: 平行な幹から丸い葉 (ローブ) が斜めに伸びる樹枝状結晶。マゼンタの地 (検板)。
//   ■ Droplets: 大小の液滴の中で球晶がモザイク状に育つ。縁はメニスカスで明るい。
//   ■ Cracked: 淡いクリームと灰の球晶 (灰色のブラシ)、ところどころ青い区域。細く長く曲がったひびが平行に走る。
//   ■ Banded: 斜めの帯ごとに違う細かい結晶 (網目の薄片・まだら)。
//   ■ Mosaic: 細かい扇の結晶が、曲がった境で 2 色の区域 (金とクリーム / 紫など) に分かれる。
//   ■ Blades: 細長い刃の結晶が画面を分け合う (軸の前へ速く伸びる異方性の分割)。速い核は長い葉になる。折れた片側が明るい。
//   ■ Schlieren: 液晶のなめらかな色面。壁の近くに虹の縁、欠陥から黒いブラシが伸びる。
//   ■ Needles: 縦に伸びた細い針の束 (橙の単色に近い)。
//   ■ Pleats: 大きな扇がプリーツのように折れて重なる。青い地にマゼンタの点、境に金の縁と黒い影。
//   ■ Shards: 大きな結晶が平らな色の面 (マゼンタ・橙・青緑・緑) に割れ、長い筋が通り、境に金の線。
//   ■ Feathers: 鎌形の鱗 (軸の曲がった刃の分割、隙間なし) が重なり、ところどころに縁がのこぎり歯の大きな葉が乗る。
//   ■ 成長: 核が時間差で生まれ同じ速さで育ち、いちばん早く届いた核の結晶になる (Johnson–Mehl 分割)。
//       核ごとに伸びる速さが違い、方向によっても伸び方が違う。大きくなるほど遅くなる。
//       Grow 拍の周期で速く育ってゆっくり止まり、周期の終わりに溶けて核へ戻り、次の周期は別の核 (Random なら別の種類) で育ち直す。
//   ■ Palette: 位相差を干渉色の代わりに写真から取った配色 (Blue / Ice / Amber / Acid / Silver) に置き換える。
//   ■ Light / Filter: 光源に色フィルタを掛けて干渉色を計算し直す (縞と十字はそのまま、色だけがその色域に寄る)。
//   ■ Analyzer: 検光子の角度。直交 (90°) から下げると地が明るくなり、補色側の干渉色が混ざる。
//   ■ 光学: 位相差 Γ (厚み × 複屈折) を 16 波長の sin²(πΓ/λ) と CIE 等色関数で色にする (ミシェル・レヴィの色)。
//       直交ニコルの消光 sin²(2(繊維の向き − 偏光子)) でマルタ十字。Plate (鋭敏色検板 530nm) を入れると
//       地がマゼンタ〜オレンジになり、結晶は向きで青 (加算) と黄 (減算) に分かれる。
//   検板なしの地は黒で返し bgAlpha = 結晶のカバレッジ。検板ありは地も色なので bgAlpha = 1。
//   bgZoom・bgCamPx でズーム/パン。ヘルパは dc_ で名前空間化。
// =====================================================

// @group Pattern
// @param uDcPattern 0..13    = 0.0   @options Random|Spherulite|Fans|Fern|Droplets|Cracked|Banded|Mosaic|Blades|Schlieren|Needles|Pleats|Shards|Feathers @desc 結晶の種類。Random は成長の周期ごと (Grow 0 のときは Seed ごと) に引き直す
// @param uDcSeed    0..100   = 0.0   @desc 乱数の種。値を変えると別の結晶になる
// @param uDcScale   25..400  = 100.0 @desc 結晶の大きさ (%)
// @param uDcGrow    0..64    = 16.0  @desc 育って溶けるまでの周期 (拍)。0 で育ちきった結晶のまま止まる
// @param uDcGap     0..100   = 45.0  @desc Spherulite の黒い隙間の量 (%)
// @group Texture
// @param uDcFibre   0..200   = 100.0 @desc 繊維の筋の強さ (%)
// @param uDcFibreN  10..400  = 100.0 @desc 繊維の本数・扇の割れの数 (%)
// @param uDcWarp    0..200   = 70.0  @desc 繊維の曲がり (%)。上げると羽毛・シダのようにうねる
// @param uDcTwist   0..100   = 30.0  @desc ねじれた層による同心の色の帯 (%)
// @param uDcCrack   0..100   = 50.0  @desc ひび割れと境界の線 (%)
// @param uDcRelief  0..200   = 100.0 @desc 縁の金色の光と折り目の明暗 (%)
// @group Polarize
// @param uDcOrder   20..400  = 100.0 @desc 干渉色の次数 (%)。上げるほど厚い結晶の高次の色
// @param uDcPalette 0..6     = 0.0   @options Interference|Blue|Ice|Amber|Acid|Silver|Random @desc 色。Interference = 干渉色 (虹色)。ほかは位相差を写真から取った配色に置き換える。Random は周期ごと (Grow 0 のときは Seed ごと) に引き直す
// @param uDcLight   420..680 = 560.0 @desc 光源フィルタの中心波長 (nm)。450 = 青、520 = 緑、580 = 黄、630 = 赤。Filter と組み合わせる
// @param uDcLightRand 0..1   = 0.0   @options Off|On @desc Light を周期ごと (Grow 0 のときは Seed ごと) に 440〜640nm からランダムに引く
// @param uDcFilter  0..100   = 0.0   @desc 光源フィルタの強さ (%)。上げるほど Light の波長だけが残り、干渉色がその色域に寄る (縞・十字はそのまま)
// @param uDcAnalyzer 0..90   = 90.0  @desc 検光子の角度 (度)。90 = 直交ニコル (地が黒)、下げると地が明るくなり補色側の干渉色が出る、0 = 平行ニコル
// @param uDcPlate   0..2     = 0.0   @options Auto|Off|On @desc 鋭敏色検板。Auto は種類ごとに選ぶ (Spherulite は周期ごとに有無を引く)
// @param uDcCross   0..100   = 85.0  @desc 直交ニコルの消光 (%)。100 で黒いマルタ十字がはっきり、0 で十字なし
// @param uDcPol     0..180   = 0.0   @desc 偏光子の角度 (度)
// @param uDcSpin    -200..200 = 20.0 @desc 偏光子の回る速さ (%)。十字と色が回る
// @param uDcDrift   0..200   = 50.0  @desc 厚みのゆらぎで色がゆっくり移ろう量 (%)
// @group Common
// @param uDcBright  0..300   = 100.0 @desc 明るさ (%)
// @param uDcSat     0..200   = 130.0 @desc 彩度 (%)
// @param uDcBeat    0..200   = 60.0  @desc 拍の効き (%)。拍頭で偏光子が跳ね、色が移る。音にも反応
uniform float uDcPattern;
uniform float uDcSeed;
uniform float uDcScale;
uniform float uDcGrow;
uniform float uDcGap;
uniform float uDcFibre;
uniform float uDcFibreN;
uniform float uDcWarp;
uniform float uDcTwist;
uniform float uDcCrack;
uniform float uDcRelief;
uniform float uDcOrder;
uniform float uDcPalette;
uniform float uDcLight;
uniform float uDcLightRand;
uniform float uDcFilter;
uniform float uDcAnalyzer;
uniform float uDcPlate;
uniform float uDcCross;
uniform float uDcPol;
uniform float uDcSpin;
uniform float uDcDrift;
uniform float uDcBright;
uniform float uDcSat;
uniform float uDcBeat;

const float DC_TAU = 6.2831853;
float dc_sat = 1.0;   // 種類ごとの彩度の倍率 (Cracked は淡い)
float dc_ink = 0.0;   // 焦げ茶の線 (Cracked のひび) の濃さ
float dc_spot = 0.0;   // マゼンタの点 (Pleats)
float dc_serr = 0.16;   // 扇の縁の細かいぎざぎざ
float dc_crossK = 1.0;   // 種類ごとの消光の効き (Pleats の青い地はほとんど暗くならない)
// パレット: 位相差 0〜1000nm を 8 点で写真の配色に置き換える (1000nm を超えると折り返す)
const float DC_GS[8] = float[8](0.0, 150.0, 300.0, 420.0, 540.0, 650.0, 800.0, 1000.0);
const vec3 DC_PAL[40] = vec3[40](
  // Blue (Pleats の写真: 紺・金・マゼンタ・青)
  vec3(0.01, 0.01, 0.03), vec3(0.05, 0.1, 0.35), vec3(0.75, 0.85, 0.95), vec3(1.0, 0.72, 0.22), vec3(0.92, 0.2, 0.68), vec3(0.1, 0.55, 0.95), vec3(0.45, 0.85, 1.0), vec3(1.0, 0.97, 0.9),
  // Ice (Cracked の写真: 灰・クリーム・青)
  vec3(0.02, 0.02, 0.02), vec3(0.3, 0.3, 0.32), vec3(0.8, 0.76, 0.7), vec3(0.95, 0.9, 0.82), vec3(0.62, 0.64, 0.68), vec3(0.15, 0.5, 0.92), vec3(0.55, 0.78, 0.98), vec3(0.97, 0.97, 0.97),
  // Amber (橙の針の写真)
  vec3(0.02, 0.01, 0.0), vec3(0.25, 0.1, 0.02), vec3(0.6, 0.3, 0.05), vec3(0.95, 0.55, 0.1), vec3(1.0, 0.7, 0.2), vec3(0.85, 0.42, 0.06), vec3(1.0, 0.85, 0.45), vec3(1.0, 0.97, 0.85),
  // Acid (紫・マゼンタ・緑)
  vec3(0.02, 0.0, 0.04), vec3(0.35, 0.1, 0.55), vec3(0.85, 0.2, 0.75), vec3(0.3, 0.85, 0.35), vec3(0.8, 0.95, 0.2), vec3(0.1, 0.7, 0.65), vec3(0.55, 0.3, 0.95), vec3(1.0, 0.6, 0.85),
  // Silver
  vec3(0.02), vec3(0.2), vec3(0.55), vec3(0.8), vec3(0.65), vec3(0.4), vec3(0.75), vec3(0.97));
const float DC_LAM[16] = float[16](400.0, 420.0, 440.0, 460.0, 480.0, 500.0, 520.0, 540.0, 560.0, 580.0, 600.0, 620.0, 640.0, 660.0, 680.0, 700.0);
// CIE 1931 (Wyman の近似) → 線形 sRGB。白 (全波長 1) が (1,1,1) になるよう正規化
const vec3 DC_W[16] = vec3[16](vec3(0.0008, -0.0012, 0.0134), vec3(0.0190, -0.0196, 0.1444), vec3(0.0417, -0.0473, 0.3836), vec3(-0.0013, -0.0194, 0.3674), vec3(-0.0453, 0.0388, 0.1730), vec3(-0.0980, 0.1229, 0.0457), vec3(-0.1399, 0.2487, -0.0104), vec3(-0.0868, 0.2990, -0.0326), vec3(0.0666, 0.2515, -0.0342), vec3(0.2549, 0.1468, -0.0262), vec3(0.3798, 0.0329, -0.0146), vec3(0.3403, -0.0248, -0.0060), vec3(0.1872, -0.0220, -0.0022), vec3(0.0651, -0.0065, -0.0009), vec3(0.0142, -0.0001, -0.0004), vec3(0.0018, 0.0005, -0.0001));

vec4 dc_h4(vec3 p){
  uvec3 v = uvec3(ivec3(floor(p)) + 65536);
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  uint w = v.x ^ (v.y >> 7u) ^ (v.z << 3u);
  w = w * 747796405u + 2891336453u;
  return vec4(vec3(v), float(w)) * (1.0 / 4294967295.0);
}
float dc_h1(vec2 p, float s){ return dc_h4(vec3(p, s)).x; }

// x 方向に周期 n (整数) を持つ値ノイズ。極座標の角度に使っても継ぎ目が出ない
float dc_pnoise(vec2 p, float n, float s){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float i0 = mod(i.x, n), i1 = mod(i.x + 1.0, n);
  float a = dc_h1(vec2(i0, i.y), s),       b = dc_h1(vec2(i1, i.y), s);
  float c = dc_h1(vec2(i0, i.y + 1.0), s), d = dc_h1(vec2(i1, i.y + 1.0), s);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float dc_noise(vec2 p, float s){ return dc_pnoise(p, 65536.0, s); }
float dc_fbm(vec2 p, float s){
  return 0.55 * dc_noise(p, s) + 0.3 * dc_noise(p * 2.03 + 17.1, s) + 0.15 * dc_noise(p * 4.1 - 9.3, s);
}

// 光源フィルタ: 波長ごとの透過率 (Light を中心にしたガウス。Filter = 0 で白色光)
float dc_light = 560.0;   // 使う中心波長 (Light Random は周期ごとに決める)
float dc_filt(float lam){
  float k = uDcFilter * 0.01;
  float w = mix(140.0, 28.0, k);
  return mix(1.0, exp(-0.5 * pow((lam - dc_light) / w, 2.0)), min(k * 1.5, 1.0));
}
// フィルタを通した光源そのものの色 (明るさを白色光にそろえる)
vec3 dc_white(){
  vec3 c = vec3(0.0);
  int n = 16 + int(min(uDcSeed, 0.0));
  for(int i = 0; i < n; i++) c += DC_W[i] * dc_filt(DC_LAM[i]);
  return c / max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
}
// 干渉色 (位相差 g nm、線形)。直交ニコルで透過する光 = 光源 × sin²(πΓ/λ)
vec3 dc_michel(float g){
  vec3 c = vec3(0.0), w = vec3(0.0);
  int n = 16 + int(min(uDcSeed, 0.0));
  for(int i = 0; i < n; i++){
    float s = sin(3.14159265 * g / DC_LAM[i]);
    float f = dc_filt(DC_LAM[i]);
    c += DC_W[i] * f * (s * s);
    w += DC_W[i] * f;
  }
  return c / max(dot(w, vec3(0.2126, 0.7152, 0.0722)), 1e-3);
}

vec3 dc_pal(float g, int base){
  float gm = mod(abs(g), 2000.0);
  if(gm > 1000.0) gm = 2000.0 - gm;
  vec3 c = DC_PAL[base + 7];
  int n = 7 + int(min(uDcSeed, 0.0));
  for(int i = 0; i < n; i++){
    if(gm <= DC_GS[i + 1]){
      float t = smoothstep(0.0, 1.0, (gm - DC_GS[i]) / (DC_GS[i + 1] - DC_GS[i]));
      c = mix(DC_PAL[base + i], DC_PAL[base + i + 1], t);
      break;
    }
  }
  return pow(c, vec3(2.2));
}
// 位相差 → 色 (Palette = 0 は干渉色)
float dc_palIdx = 0.0;   // 使うパレット (Random は周期ごとに決める)
vec3 dc_color(float g){
  float pi = dc_palIdx;
  return pi < 0.5 ? dc_michel(g) : dc_pal(g, int(pi - 1.0) * 8);
}

// 扇 (Fans) のくさびの数と番号
float dc_wedgeN(vec4 h, float mul){ return floor((5.0 + fract(h.y * 13.7) * 9.0) * clamp(uDcFibreN * 0.01, 0.3, 3.0) * mul); }
float dc_wedge(vec2 d, vec4 h, float mul){ return floor((atan(d.y, d.x) / DC_TAU + h.x) * dc_wedgeN(h, mul)); }

// Johnson–Mehl 分割: いちばん早く届く核 (a1) と 2 番目 (a2)。fans > 0 (くさびの数の倍率) でくさびごとに速さを変える
void dc_jm(vec2 p, float seed, float rbase, float drop, float fans,
           out float a1, out float a2, out float b1, out float rm1, out vec2 n1, out vec2 c1){
  a1 = 1e9; a2 = 1e9; b1 = 0.0; rm1 = 1.0; n1 = vec2(0.0); c1 = vec2(0.0);
  vec2 ip = floor(p);
  int R = 2 + int(min(uDcSeed, 0.0));
  for(int j = -R; j <= R; j++){
    for(int i = -R; i <= R; i++){
      vec2 c = ip + vec2(float(i), float(j));
      vec4 h = dc_h4(vec3(c, seed));
      if(h.w < drop) continue;                       // 核の欠け
      vec2 np = c + 0.5 + (h.xy - 0.5) * 0.85;
      vec2 dv = p - np;
      float d = length(dv);
      float rm = rbase * (0.55 + 0.6 * fract(h.w * 7.31));
      if(d > rm + 0.03) continue;                    // 成長の上限
      // 伸び方: 核ごとの速さ + 方向ごとの伸び (伸びる方向とそうでない方向)
      float a = atan(dv.y, dv.x);
      float v = 1.3 * (0.6 + 0.8 * fract(h.y * 5.17)) * (1.0 + 0.28 * sin(3.0 * a + h.x * 6.28) + 0.16 * sin(5.0 * a + h.w * 6.28));
      if(fans > 0.0){
        v *= 0.7 + 0.6 * dc_h1(vec2(dc_wedge(dv, h, fans), c.x * 31.0 + c.y * 17.0), seed + 41.0);
        v *= 1.0 - dc_serr * 0.5 + dc_serr * dc_h1(vec2(floor(a * 45.0), c.x * 7.0 + c.y * 13.0), seed + 44.0);   // 細い針ごとの差 = ぎざぎざの縁
      }
      // 生まれる時刻 (多くは早く、少しだけ遅れて) + 届くまでの時間 (大きくなるほど遅くなる)
      float born = h.z * h.z * 0.7;
      float arr = born + d / v * (1.0 + 0.35 * d * d);
      if(arr < a1){ a2 = a1; a1 = arr; n1 = np; c1 = c; b1 = born; rm1 = rm; }
      else if(arr < a2){ a2 = arr; }
    }
  }
}

// 各種類の出力: cov = 結晶の有無、phi = 繊維 (光軸) の向き、G = 位相差 (nm、Order 前。-1 = 結晶でない液)、
// shade = 明暗の倍率、rim = 金色の縁の強さ
// ---- Spherulite ----
void dc_spher(vec2 q, float seed, float tg, float pxq,
              out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float cs = 3.5 * 100.0 / max(uDcScale, 1.0);
  vec2 p = q * cs;
  float px = pxq * cs;
  float gap = uDcGap * 0.01;
  float a1, a2, b1, rm1; vec2 n1, c1;
  dc_jm(p, seed, mix(1.8, 0.3, gap), gap * 0.55, 0.0, a1, a2, b1, rm1, n1, c1);
  vec2 d = p - n1;
  float r = length(d);
  if(a1 > 1e8 || tg < a1) return;
  vec4 ch = dc_h4(vec3(c1, seed + 3.0));
  float cseed = ch.x * 977.0 + seed;

  float th = atan(d.y, d.x);
  float wk = uDcWarp * 0.01;
  float wn = dc_fbm(p * 1.3 + ch.yz * 40.0, cseed) - 0.5;
  float wn2 = dc_noise(vec2(th * 1.5, r * 2.0) + ch.zw * 30.0, cseed + 5.0) - 0.5;
  phi = th + wk * (wn * 1.0 + wn2 * 1.4 * smoothstep(0.0, 0.8, r)) * smoothstep(0.0, 0.25, r);

  // 繊維の筋: 角度方向に周期のある値ノイズ。外側ほど枝分かれして本数が増える
  float a01 = fract(phi / DC_TAU);
  float N = max(floor(70.0 * uDcFibreN * 0.01 * (0.6 + ch.y * 0.8)), 3.0);
  float f1 = dc_pnoise(vec2(a01 * N, r * 0.5 + ch.w * 50.0), N, cseed + 11.0);
  float f2 = dc_pnoise(vec2(a01 * N * 2.0, r * 0.9 + ch.x * 50.0), N * 2.0, cseed + 13.0);
  float f3 = dc_pnoise(vec2(a01 * N * 5.0, r * 1.6), N * 5.0, cseed + 17.0);
  float br = smoothstep(0.1, 1.0, r);
  float fs = clamp((f1 * 0.55 + f2 * 0.3 * (0.5 + br) + f3 * 0.3 * br) / (0.7 + 0.25 * br), 0.0, 1.0);
  float fk = uDcFibre * 0.01;
  float e = max((a1 - b1) / max(tg - b1, 1e-3), r / rm1);   // 1 = 成長の先端か上限
  cov = smoothstep(-0.04, 0.04, fs - (e - 0.55) / 0.45 * min(fk, 1.0));   // 縁は強い繊維だけが伸びる
  cov *= smoothstep(1.02, 0.97, e);
  float needle = mix(1.0, smoothstep(0.25, 0.75, fs) * 0.9 + 0.1, min(fk, 1.0));
  shade = mix(needle, needle * needle, clamp(fk - 1.0, 0.0, 1.0));
  shade *= smoothstep(0.0, 0.04, r) * 0.7 + 0.3;    // 核の芯

  float thick = (0.45 + 0.75 * ch.z) * (0.5 + 0.5 * smoothstep(0.0, 0.9, r)) * (0.85 + 0.3 * dc_noise(p * 0.8 + 5.0, cseed));
  float band = 1.0 - uDcTwist * 0.01 * 0.6 * (0.5 + 0.5 * cos(DC_TAU * r / (0.09 + 0.08 * ch.w) + ch.y * 6.0));
  G = 900.0 * thick * mix(1.0, 0.8 + 0.45 * fs, min(fk, 1.0)) * band;

  // 境界
  float ck = uDcCrack * 0.01;
  float edge = smoothstep(0.0, px * 2.0 + 0.012 * ck, (a2 - a1) * 1.15);
  shade *= mix(1.0, edge, min(ck * 1.5, 1.0));
}

// ---- Fans: 扇の束が面に割れて画面を埋める (Mosaic / Needles も大きさ・割れ数・色の幅を変えて使う) ----
// sc = 細かさ、nw = くさびの数の倍率、gr = 位相差 (下限, 幅)、pits = 薄い点、an = 縦の伸び (1 = なし)
void dc_fans(vec2 q, float seed, float tg, float pxq, float sc, float nw, vec2 gr, float pits, float an,
             out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float cs = sc * 100.0 / max(uDcScale, 1.0);
  vec2 p = vec2(q.x, q.y * an) * cs;
  float px = pxq * cs * mix(1.0, an, 0.5);
  float a1, a2, b1, rm1; vec2 n1, c1;
  dc_jm(p, seed, 4.0, 0.0, nw, a1, a2, b1, rm1, n1, c1);
  if(a1 > 1e8 || tg < a1) return;
  vec4 h = dc_h4(vec3(c1, seed));
  vec4 ch = dc_h4(vec3(c1, seed + 3.0));
  vec2 d = p - n1;
  float r = length(d);
  float th = atan(d.y, d.x);
  float Nw = dc_wedgeN(h, nw);
  float wf = ((th + 0.35 * (dc_noise(vec2(r * 1.6, h.z * 50.0), seed + 45.0) - 0.5)) / DC_TAU + h.x) * Nw;   // くさびの境は少し曲がる
  float k = floor(wf);
  float fw = fract(wf);
  vec4 hk = dc_h4(vec3(k, c1.x * 31.0 + c1.y * 17.0, seed + 43.0));
  cov = smoothstep(0.0, px * 1.5, tg - a1);

  // くさび = ほぼ平行な繊維の束。向きはくさびの中心 + ずれ、厚みはくさびごと + 外へ向かう勾配
  float thc = ((k + 0.5) / Nw - h.x) * DC_TAU;
  phi = thc + (hk.y - 0.5) * 0.7 + (fw - 0.5) * (DC_TAU / Nw) * 0.35;
  float grad = clamp(r / 1.4, 0.0, 1.0);
  G = (gr.x + gr.y * hk.z) * (0.7 + 0.6 * mix(grad, 1.0 - grad, step(0.5, hk.w)));
  // くさびの中の細い筋
  float fk = uDcFibre * 0.01;
  float N = max(floor(9.0 * uDcFibreN * 0.01), 2.0);
  float st = dc_noise(vec2(fw * N, r * 0.6 + hk.x * 40.0), seed + 47.0);
  G *= 1.0 + (st - 0.5) * 0.25 * fk;
  shade = 1.0 + (st - 0.5) * 0.35 * fk;
  // ねじれの帯
  G *= 1.0 - uDcTwist * 0.01 * 0.35 * (0.5 + 0.5 * cos(DC_TAU * r / (0.18 + 0.1 * ch.w) + hk.x * 6.0));

  // 折り目: くさびの境の片側を明るく、反対側を暗く
  float rl = uDcRelief * 0.01;
  float wpx = (DC_TAU / Nw) * r / max(px, 1e-5);   // くさびの幅 (px)
  float dlo = fw * wpx, dhi = (1.0 - fw) * wpx;
  shade *= 1.0 + rl * (0.35 * exp(-dlo / 3.0) - 0.55 * exp(-dhi / 5.0));
  shade *= mix(1.0, 0.82 + 0.36 * fw, min(rl * 0.6, 1.0));
  if(nw > 2.0) shade *= 1.0 - 0.7 * exp(-min(dlo, dhi) / 1.4);   // 針と針のあいだの暗い溝

  // 結晶の境: 金色の縁 + 内側の暗い線
  float bpx = (a2 - a1) * 1.15 * 0.5 / max(px, 1e-5);
  float ck = uDcCrack * 0.01;
  rim = rl * exp(-bpx / 1.6) * 0.9;
  shade *= 1.0 - min(ck * 1.4, 1.0) * 0.85 * exp(-max(bpx - 2.0, 0.0) / 2.0) * smoothstep(0.5, 2.5, bpx);

  // 薄い点 (ピット)
  vec2 dp = p * 9.0;
  vec2 dcl = floor(dp);
  vec4 hd = dc_h4(vec3(dcl, seed + 53.0));
  float dd = length(dp - dcl - 0.5 - (hd.xy - 0.5) * 0.7) - (0.08 + 0.12 * hd.z);
  float pw = px * 9.0;
  float pit = step(0.88, hd.w) * pits * smoothstep(pw, -pw, dd);
  G = mix(G, G * 0.42, pit);
  rim += step(0.88, hd.w) * pits * rl * 0.35 * exp(-abs(dd) / (pw * 1.2));
}

// ---- Fern: 平行な幹から丸い葉が斜めに伸びる樹枝状結晶 ----
void dc_fern(vec2 q, float seed, float tg, float pxq,
             out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  vec4 hs = dc_h4(vec3(7.0, 3.0, seed + 61.0));
  float A = (hs.x - 0.5) * 1.2;                     // 幹の傾き
  float cs = 1.7 * 100.0 / max(uDcScale, 1.0);
  float ca = cos(A), sa = sin(A);
  vec2 p = mat2(ca, sa, -sa, ca) * q * cs;
  float px = pxq * cs;
  float wk = uDcWarp * 0.01;
  // 幹: x 方向に並ぶ。少し揺らぐ
  float sid = floor(p.x + 0.5);
  vec4 hst = dc_h4(vec3(sid, 1.0, seed + 67.0));
  float xl = p.x - sid + (hst.x - 0.5) * 0.25 + wk * 0.1 * sin(p.y * 0.8 + hst.y * 6.0);
  float side = xl < 0.0 ? -1.0 : 1.0;
  float ax = abs(xl);
  // 枝: 幹から斜め上へ、一定の間隔で
  float kk = 0.55 + 0.4 * hst.z;
  float s2 = 0.11 + 0.05 * hst.w;
  float u = p.y - ax * kk + side * s2 * 0.25;
  float bi = floor(u / s2);
  vec4 hb = dc_h4(vec3(bi, sid * 2.0 + side, seed + 71.0));
  float L = 0.28 + 0.26 * hb.x;                      // 枝の長さ
  float cosk = inversesqrt(1.0 + kk * kk);
  float wob = wk * 0.012 * sin(ax * 30.0 + hb.y * 6.0) + wk * 0.005 * sin(ax * 75.0 + hb.z * 6.0);
  float fu = ((fract(u / s2) - 0.5) * s2 + wob) * cosk;
  float t = clamp(ax / L, 0.0, 1.0);
  float wb = s2 * (0.3 + 0.08 * hb.z) * sqrt(max(1.0 - t * t, 0.0)) * step(ax, L);
  float din_b = wb - abs(fu);
  float ws = 0.035 + 0.02 * hst.y;
  float din_s = ws - ax;
  float din = max(din_b, din_s);
  // 成長: 原点から遠い所ほど遅く届く。枝の先ほど遅い
  vec2 O = (hs.yz - 0.5) * vec2(1.6, 0.8);
  float arr = 0.08 + length(q - O) * 0.55 + ax * (0.9 + 0.8 * hb.y) + hst.x * 0.25 + hb.z * 0.15;   // 枝ごとに伸びる時刻と速さが違う
  if(din < -px * 1.5 || tg < arr) return;
  cov = smoothstep(-px, px, din) * smoothstep(0.0, 0.03, tg - arr);
  bool stem = din_s >= din_b;
  vec2 dir = stem ? vec2(0.0, 1.0) : normalize(vec2(side, kk));
  phi = atan(dir.y, dir.x) + A;
  float dep = clamp(din / max(stem ? ws : wb, 1e-3), 0.0, 1.0);   // 葉の中心ほど厚い
  G = 640.0 * (0.55 + 0.6 * (stem ? hst.z : hb.w)) * (0.45 + 0.8 * sqrt(dep));
  float fk = uDcFibre * 0.01;
  float st = dc_noise(vec2(ax * 60.0, fu * 4.0 / s2) + hb.xy * 30.0, seed + 73.0);
  G *= 1.0 + (st - 0.5) * 0.2 * fk;
  float rl = uDcRelief * 0.01;
  float epx = din / max(px, 1e-5);
  rim = rl * 0.7 * exp(-max(epx, 0.0) / 1.5) * cov;
  shade = 1.0 - rl * 0.35 * exp(-max(epx - 2.5, 0.0) / 2.5) * smoothstep(1.0, 3.0, epx);
  // 小さな気泡
  vec2 bp = p * 7.0;
  vec2 bc = floor(bp);
  vec4 hbb = dc_h4(vec3(bc, seed + 79.0));
  if(hbb.w > 0.93){
    float bd = length(bp - bc - 0.5 - (hbb.xy - 0.5) * 0.5) - 0.12 * hbb.z;
    shade *= 1.0 - exp(-abs(bd) / (px * 7.0 * 1.5)) * 0.6;
    G *= mix(1.0, 0.6, step(bd, 0.0));
  }
}

// 液滴を 1 層ぶん探す: いちばん大きい液滴 (中心・半径・セル)
void dc_dropFind(vec2 p, float seed, float dens, float r0, float r1, float px,
                 out float bestR, out float bd, out vec2 bctr, out vec2 bcell){
  bestR = 0.0; bd = 1e9; bctr = vec2(0.0); bcell = vec2(0.0);
  vec2 ip = floor(p);
  int R = 1 + int(min(uDcSeed, 0.0));
  for(int j = -R; j <= R; j++){
    for(int i = -R; i <= R; i++){
      vec2 c = ip + vec2(float(i), float(j));
      vec4 h = dc_h4(vec3(c, seed));
      if(h.w < dens) continue;
      float rr = r0 + r1 * h.z;
      vec2 ctr = c + 0.5 + (h.xy - 0.5) * max(1.0 - rr, 0.1);
      float d = length(p - ctr);
      if(d < rr + px * 3.0 && rr > bestR){ bestR = rr; bd = d; bctr = ctr; bcell = c; }
    }
  }
}

// ---- Droplets: 大小の液滴の中で球晶がモザイク状に育つ ----
void dc_drop(vec2 q, float seed, float tg, float pxq,
             out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float sk = 100.0 / max(uDcScale, 1.0);
  // 大きい液滴の層 → 無ければ小さい液滴の層
  float cs = 2.6 * sk;
  vec2 p = q * cs;
  float px = pxq * cs;
  float bestR, bd; vec2 bctr, bcell;
  dc_dropFind(p, seed + 83.0, 0.1, 0.17, 0.33, px, bestR, bd, bctr, bcell);
  float layer = 0.0;
  if(bestR <= 0.0){
    cs = 5.0 * sk;
    p = q * cs;
    px = pxq * cs;
    dc_dropFind(p, seed + 87.0, 0.2, 0.07, 0.36, px, bestR, bd, bctr, bcell);
    layer = 1.0;
    if(bestR <= 0.0) return;
  }
  float dpx = (bestR - bd) / max(px, 1e-5);         // 液滴の縁からの距離 (px、内側が正)
  G = -1.0;
  float rl = uDcRelief * 0.01;
  if(dpx < 0.0){ shade = 1.0 - 0.45 * exp(dpx / 1.5); rim = rl * 0.15 * exp(dpx / 2.0); return; }
  // メニスカス: 暗い線 + 明るい内輪 + 縁へ向かってわずかに暗く
  float rn = bd / bestR;
  shade = (1.0 - 0.6 * exp(-dpx / 1.4)) * (1.0 - 0.18 * smoothstep(0.6, 1.0, rn));
  rim = rl * 0.55 * exp(-abs(dpx - 3.5) / 1.8);
  // 中のモザイク: 液滴ごとに細かさと育ち具合が違う (数個の大きな球晶〜細かいモザイク)
  vec4 hc = dc_h4(vec3(bcell, seed + 89.0 + layer * 5.0));
  float ms = (1.6 + 5.0 * hc.x * hc.x) / max(bestR * 2.2, 0.35);
  vec2 m = (p - bctr) * ms + hc.zw * 50.0;
  float a1, a2, b1, rm1; vec2 n1, c1;
  float tgl = tg * (0.75 + 0.5 * hc.y) - 0.1 * hc.z;
  dc_jm(m, seed + bcell.x * 7.0 + bcell.y * 13.0 + layer * 3.0, 3.0, 0.2 * hc.w, 0.0, a1, a2, b1, rm1, n1, c1);
  if(a1 > 1e8) return;
  cov = smoothstep(0.0, px * ms * 1.5, tgl - a1);
  if(cov <= 0.0) return;
  vec2 d = m - n1;
  float r = length(d);
  vec4 ch = dc_h4(vec3(c1, seed + 97.0));
  phi = atan(d.y, d.x) + uDcWarp * 0.01 * 0.7 * (dc_noise(m * 1.2, seed + 99.0) - 0.5);
  G = 1100.0 * (0.5 + 0.8 * ch.z) * (0.55 + 0.45 * smoothstep(0.0, 0.7, r));
  float N = max(floor(34.0 * uDcFibreN * 0.01), 3.0);
  float fs = dc_pnoise(vec2(fract(phi / DC_TAU) * N, r * 0.8 + ch.w * 30.0), N, seed + 101.0);
  G *= 1.0 + (fs - 0.5) * 0.15 * uDcFibre * 0.01;
  shade *= 1.0 + (fs - 0.5) * 0.3 * uDcFibre * 0.01;
  shade *= smoothstep(0.0, 0.05, r) * 0.6 + 0.4;    // 核の芯
  float bpx = (a2 - a1) * 1.15 * 0.5 / max(px * ms, 1e-5);
  shade *= 1.0 - min(uDcCrack * 0.01 * 1.4, 1.0) * 0.6 * exp(-bpx / 1.2);
  rim += rl * 0.3 * exp(-bpx / 1.0) * cov;
}

// Voronoi のセルの縁までの距離と、セルの乱数
float dc_vor(vec2 p, float seed, out vec4 hv){
  vec2 ip = floor(p), fp = fract(p);
  vec2 mr = vec2(0.0), mg = vec2(0.0);
  float md = 8.0;
  int R = 1 + int(min(uDcSeed, 0.0));
  for(int j = -R; j <= R; j++){
    for(int i = -R; i <= R; i++){
      vec2 g = vec2(float(i), float(j));
      vec2 o = dc_h4(vec3(ip + g, seed)).xy * 0.9 + 0.05;
      vec2 r = g + o - fp;
      float d = dot(r, r);
      if(d < md){ md = d; mr = r; mg = g; }
    }
  }
  hv = dc_h4(vec3(ip + mg, seed + 1.0));
  md = 8.0;
  for(int j = -R; j <= R; j++){
    for(int i = -R; i <= R; i++){
      vec2 g = mg + vec2(float(i), float(j));
      vec2 o = dc_h4(vec3(ip + g, seed)).xy * 0.9 + 0.05;
      vec2 r = g + o - fp;
      if(dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
    }
  }
  return md;
}

// ---- Cracked: 淡いクリームと灰の球晶、ところどころ青い区域。細く長く曲がったひびが平行に走る ----
void dc_crack(vec2 q, float seed, float tg, float pxq,
              out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float sk = 100.0 / max(uDcScale, 1.0);
  float cs = 1.6 * sk;
  vec2 p = q * cs;
  float px = pxq * cs;
  float a1, a2, b1, rm1; vec2 n1, c1;
  vec2 pj = p + (vec2(dc_fbm(p * 3.0, seed + 115.0), dc_fbm(p * 3.0 + 9.0, seed + 115.0)) - 0.5) * 0.14;   // 境はぎざぎざ
  dc_jm(pj, seed, 4.0, 0.0, 0.0, a1, a2, b1, rm1, n1, c1);
  if(a1 > 1e8 || tg < a1) return;
  cov = smoothstep(0.0, px * 1.5, tg - a1);
  vec4 ch = dc_h4(vec3(c1, seed + 3.0));
  vec2 d = pj - n1;
  float r = length(d);
  float th = atan(d.y, d.x);
  float wk = uDcWarp * 0.01;
  phi = th + wk * 0.8 * (dc_fbm(p * 0.8 + ch.xy * 30.0, seed + 103.0) - 0.5) * smoothstep(0.0, 0.3, r);
  // 区域の色: 青 (2 次の青) / クリーム〜白 (1 次)
  float blue = step(ch.z, 0.32);
  G = mix(225.0 + 70.0 * ch.w, 640.0 + 40.0 * ch.w, blue) * (0.93 + 0.14 * dc_fbm(p * 0.6 + 3.0, seed + 107.0));
  float N = max(floor(60.0 * uDcFibreN * 0.01), 3.0);
  float fs = dc_pnoise(vec2(fract(phi / DC_TAU) * N, r * 0.4 + ch.w * 30.0), N, seed + 109.0);
  float fk = uDcFibre * 0.01;
  G *= 1.0 + (fs - 0.5) * 0.12 * fk;
  shade = 1.0 - 0.22 * fk * smoothstep(0.55, 0.85, fs);   // 細い放射の筋
  // 段: 平らな台地と、その縁の明るい段差
  float st = dc_fbm(p * 1.1 + 31.0, seed + 111.0) * 3.0;
  float stp = fract(st);
  float spx = min(stp, 1.0 - stp) / max(fwidth(st), 1e-5);
  float rl = uDcRelief * 0.01;
  shade *= 0.94 + 0.06 * floor(st) / 3.0;
  rim = rl * 0.18 * exp(-spx / 1.5) * step(0.5, stp);
  float bpx = (a2 - a1) * 0.575 / max(px, 1e-5);
  rim += rl * 0.35 * exp(-abs(bpx - 2.0) / 1.2);
  shade *= 1.0 - 0.5 * exp(-bpx / 0.9);
  dc_crossK = 0.78;                                  // ブラシは黒でなく灰

  // 細く長いひび: 2 つのなめらかな場の等高線 (平行に曲がる線の束)。ところどころ途切れる
  float ck = uDcCrack * 0.01;
  float F1 = dc_fbm(q * 0.9 + 11.0, seed + 113.0) * 10.0 + q.x * 7.0 * sk;
  float F2 = dc_fbm(q * 0.8 + 41.0, seed + 121.0) * 6.0 + q.y * 4.0 * sk;
  float l1 = min(fract(F1), 1.0 - fract(F1)) / max(fwidth(F1), 1e-5);
  float l2 = min(fract(F2), 1.0 - fract(F2)) / max(fwidth(F2), 1e-5);
  float k1 = smoothstep(0.25, 0.35, dc_noise(q * 2.0 * sk, seed + 127.0));
  float k2 = smoothstep(0.55, 0.65, dc_noise(q * 2.4 * sk + 5.0, seed + 131.0));
  float line = max(smoothstep(1.5, 0.4, l1) * k1, smoothstep(1.5, 0.4, l2) * k2);
  // 交点まわりの細かい割れ (ところどころ)
  float vs = 9.0 * sk;
  vec4 hv;
  float ve = dc_vor(q * vs + dc_noise(q * 14.0, seed + 117.0) * 0.3, seed + 119.0, hv) / (pxq * vs);
  float k3 = smoothstep(0.66, 0.74, dc_noise(q * 1.6 * sk + 3.0, seed + 129.0));
  line = max(line, smoothstep(1.4, 0.4, ve) * k3);
  dc_ink = min(ck * 1.8, 1.0) * 0.9 * line;
  rim += rl * 0.12 * min(ck * 1.8, 1.0) * (exp(-abs(l1 - 2.0) / 0.8) * k1 + exp(-abs(l2 - 2.0) / 0.8) * k2);
}

// ---- Pleats: 大きな扇がプリーツのように折れて重なる。青い地にマゼンタの点、境に金の縁と黒い影 ----
void dc_pleat(vec2 q, float seed, float tg, float pxq,
              out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float sk = 100.0 / max(uDcScale, 1.0);
  float cs = 1.15 * sk;
  vec2 p = q * cs;
  float px = pxq * cs;
  float a1, a2, b1, rm1; vec2 n1, c1;
  dc_serr = 0.05;
  dc_jm(p, seed, 4.0, 0.0, 1.3, a1, a2, b1, rm1, n1, c1);
  if(a1 > 1e8 || tg < a1) return;
  cov = smoothstep(0.0, px * 1.5, tg - a1);
  vec4 h = dc_h4(vec3(c1, seed));
  vec2 d = p - n1;
  float r = length(d);
  float th = atan(d.y, d.x);
  float Nw = dc_wedgeN(h, 1.3);
  float wf = ((th + 0.25 * (dc_noise(vec2(r * 1.4, h.z * 50.0), seed + 45.0) - 0.5)) / DC_TAU + h.x) * Nw;
  float k = floor(wf), fw = fract(wf);
  vec4 hk = dc_h4(vec3(k, c1.x * 31.0 + c1.y * 17.0, seed + 43.0));
  float thc = ((k + 0.5) / Nw - h.x) * DC_TAU;
  phi = thc + (hk.y - 0.5) * 0.5;
  float rl = uDcRelief * 0.01;
  float wpx = (DC_TAU / Nw) * r / max(px, 1e-5);
  // プリーツ: くさびの中を細い山折り・谷折りに分ける
  float Np = floor((4.0 + hk.x * 5.0) * clamp(uDcFibreN * 0.01, 0.3, 3.0));
  float a = fw * Np;
  float fa = fract(a);
  float tri = abs(fa - 0.5) * 2.0;
  float fk = uDcFibre * 0.01;
  shade = mix(1.0, 0.68 + 0.45 * tri, min(fk, 1.0));
  shade *= 1.0 - 0.45 * min(fk, 1.0) * exp(-min(fa, 1.0 - fa) * wpx / Np / 0.9);
  shade *= 1.0 + rl * (0.35 * exp(-fw * wpx / 3.0) - 0.85 * exp(-(1.0 - fw) * wpx / 10.0));
  G = 640.0 + 50.0 * (hk.z - 0.5) + 40.0 * (dc_noise(vec2(fw * 3.0, r * 2.0) + hk.xy * 20.0, seed + 49.0) - 0.5);
  // 境: 金の縁 (位相差が急に上がる) と、その内側の黒い影
  float bpx = (a2 - a1) * 0.575 / max(px, 1e-5);
  G += 220.0 * exp(-bpx / 4.0);
  rim = rl * 1.3 * exp(-bpx / 2.4);
  float ck = uDcCrack * 0.01;
  shade *= 1.0 - min(ck * 1.6, 1.0) * 0.92 * exp(-max(bpx - 4.0, 0.0) / 12.0) * smoothstep(2.0, 5.0, bpx) * step(0.5, fw);   // 影は片側
  // マゼンタの点: 繊維の向き (放射) に伸びた楕円
  float ssc = 24.0 * sk;
  vec2 sp = q * ssc;
  vec2 sc = floor(sp);
  vec4 hs = dc_h4(vec3(sc, seed + 181.0 + c1.x * 3.0 + c1.y * 5.0));
  vec2 sd = sp - sc - 0.5 - (hs.xy - 0.5) * 0.45;
  vec2 dr = d / max(r, 1e-4);
  float srad = 0.12 + 0.13 * hs.z;
  float se = length(vec2(dot(sd, dr) * 0.6, dot(sd, vec2(-dr.y, dr.x)))) / srad;
  float spw = 1.5 * pxq * ssc / srad;
  dc_spot = step(0.45, hs.w) * smoothstep(1.0, 1.0 - min(spw, 0.8), se) * smoothstep(0.05, 0.15, r) * cov;
  dc_crossK = 0.3;                                   // 青い地は向きでほとんど暗くならない
}

// ---- Banded: 斜めの帯ごとに違う細かい結晶 (薄片・まだら) ----
void dc_band(vec2 q, float seed, float tg, float pxq,
             out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  vec4 hs = dc_h4(vec3(5.0, 9.0, seed + 131.0));
  float A = -0.45 + (hs.x - 0.5) * 0.7;
  float ca = cos(A), sa = sin(A);
  vec2 rq = mat2(ca, -sa, sa, ca) * q;
  float cs = 3.6 * 100.0 / max(uDcScale, 1.0);
  float v = rq.y * cs + (dc_fbm(q * 1.0, seed + 133.0) - 0.5) * 0.7 * (0.5 + uDcWarp * 0.01)
          + (dc_noise(q * 26.0, seed + 135.0) - 0.5) * 0.22;
  float bi = floor(v), fv = fract(v);
  vec4 hb = dc_h4(vec3(bi, 0.0, seed + 137.0));
  vec2 tp = vec2(rq.x * cs * 1.4, v * 9.0);         // 帯の向きに伸びた薄片
  float n = dc_fbm(tp + hb.xy * 50.0, seed + 139.0);
  float n2 = dc_noise(tp * vec2(2.2, 3.5) + 7.0, seed + 141.0);
  float arr = 0.1 + (rq.x * 0.5 + 0.9) * 0.6 + 0.3 * n;
  if(tg < arr) return;
  cov = smoothstep(0.0, 0.05, tg - arr);
  // 帯の種類: 0 = クリームの薄片 / 1 = 青と紫のまだら / 2 = 橙と青緑のまだら / 3 = クリームと青緑
  float kind = floor(hb.z * 4.0);
  // 薄片: 帯の向きに伸びた小さなセル。セルごとに色と向きが変わり、縁が細い線になる
  float fsc = 24.0 * clamp(uDcFibreN * 0.01, 0.4, 3.0);
  vec2 fp = vec2(rq.x * cs * fsc * 0.45, v * fsc);
  vec4 hv;
  float fe = dc_vor(fp, seed + 143.0 + bi, hv) / (pxq * cs * fsc);
  float mt = step(0.5, 0.25 * hv.x + 0.75 * n + (n2 - 0.5) * 0.35);   // まだら (セル単位)
  vec2 gp = kind < 0.5 ? vec2(260.0, 320.0) : kind < 1.5 ? vec2(560.0, 660.0) : kind < 2.5 ? vec2(440.0, 790.0) : vec2(300.0, 760.0);
  G = mix(gp.x, gp.y, mt) * (0.88 + 0.24 * hv.y);
  float fk = uDcFibre * 0.01;
  phi = A + (hv.z - 0.5) * 1.8 * min(fk, 1.5) + (n - 0.5);
  float ck = uDcCrack * 0.01;
  float rl = uDcRelief * 0.01;
  float edge = exp(-max(fe, 0.0) / 0.9);
  shade = 1.0 - min(ck * 1.6, 1.0) * 0.6 * edge * (kind < 0.5 || kind > 2.5 ? 1.0 : 0.45);
  shade *= 0.85 + 0.3 * hv.w;
  shade *= 0.55 + 0.45 * smoothstep(0.0, 0.06, min(fv, 1.0 - fv));   // 帯の境
  rim = rl * 0.3 * exp(-abs(fe - 1.6) / 0.8) * step(0.5, hv.w);
}

// 刃の分割の核: 異方性の Johnson–Mehl。核から軸の前へ速く、横へ遅く伸び、ぶつかった所が境界になる。
// bend > 0 で軸が曲がり鎌形になる。戻り値 = 到達時刻 1・2 番目、刃の中の位置 (bt = 軸方向、bv = 横)、横の幅、向き、乱数
void dc_bladeCore(vec2 p, float seed, float tilt, float bend, vec2 wa,
                  out float a1, out float a2, out float bt, out float bv, out float bw, out float ba, out vec4 bh){
  a1 = 1e9; a2 = 1e9; bt = 0.0; bv = 0.0; bw = 1.0; ba = 0.0; bh = vec4(0.0);
  vec2 ip = floor(p);
  int R = 1 + int(min(uDcSeed, 0.0));
  int Ri = R + int(bend > 0.0);                      // 曲げると横にはみ出すので横も広く
  for(int j = -R - 2; j <= R + 2; j++){               // 刃は縦に傾いているので縦に広く探す
    for(int i = -Ri; i <= Ri; i++){
      vec2 c = ip + vec2(float(i), float(j));
      vec4 h = dc_h4(vec3(c, seed));
      vec2 ctr = c + 0.5 + (h.xy - 0.5) * 0.8;
      float a = tilt + (h.z - 0.5) * 0.45;
      vec2 dir = vec2(cos(a), sin(a));
      vec2 dv = p - ctr;
      float uu = dot(dv, dir), vv = dot(dv, vec2(-dir.y, dir.x));
      float La = 0.8 + 1.4 * pow(fract(h.w * 9.1), 2.0);   // 軸の前へ伸びる速さ (速い核は長い葉)
      float Wa = wa.x + wa.y * fract(h.z * 5.3);           // 横へ伸びる速さ
      vv -= bend * max(uu, 0.0) * max(uu, 0.0) / La;       // 軸の曲がり (鎌形)
      float t = uu / (uu > 0.0 ? La : La * 0.35);         // 後ろへはほとんど伸びない
      vec2 tv = abs(vec2(t, vv / Wa));
      float m = pow(pow(tv.x, 1.3) + pow(tv.y, 1.3), 1.0 / 1.3);   // 先の尖った刃
      float born = h.w * h.w * 0.6;
      float arr = born + m * 0.8 * (1.0 + 0.25 * m * m);
      if(arr < a1){ a2 = a1; a1 = arr; bt = t; bv = vv; bw = Wa; ba = a; bh = h; }
      else if(arr < a2) a2 = arr;
    }
  }
}

// ---- Blades: 細長い刃の結晶が画面を分け合う (隙間も重なりもない。速い核は長い葉になる) ----
void dc_blades(vec2 q, float seed, float tg, float pxq,
               out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float sk = 100.0 / max(uDcScale, 1.0);
  vec4 hs = dc_h4(vec3(3.0, 11.0, seed + 143.0));
  float tilt = 1.0 + (hs.x - 0.5) * 0.5;
  float cs = 7.0 * sk;
  float px = pxq * cs;
  float a1, a2, bt, bv, bw, ba; vec4 bh;
  dc_bladeCore(q * cs, seed + 147.0, tilt, 0.0, vec2(0.13, 0.09), a1, a2, bt, bv, bw, ba, bh);
  if(a1 > 1e8 || tg < a1) return;
  cov = smoothstep(0.0, 0.03, tg - a1);
  phi = ba + clamp(bv / bw, -1.0, 1.0) * 0.35;
  float u = clamp(bt, -1.0, 1.0);
  G = (450.0 + 700.0 * bh.z) * (0.85 + 0.3 * (u * 0.5 + 0.5));
  float fk = uDcFibre * 0.01;
  float st = dc_noise(vec2(bt * 6.0, bv / bw * 3.0) + bh.xy * 40.0, seed + 149.0);
  G *= 1.0 + (st - 0.5) * 0.1 * fk;
  float rl = uDcRelief * 0.01;
  // 境までの距離 (px): 到達時刻の差を横の伸びの速さで長さに直す
  float bpx = (a2 - a1) / 0.8 * bw * 0.5 / max(px, 1e-5);
  float side = clamp(bv / bw, -1.0, 1.0) * 0.5 + 0.5;
  shade = mix(1.0, 0.72 + 0.5 * side, min(rl, 1.0));   // 折れた片側が明るい
  shade *= 1.0 - min(uDcCrack * 0.01 * 1.6, 1.0) * 0.75 * exp(-max(bpx - 1.2, 0.0) / 1.6) * smoothstep(0.3, 1.5, bpx);
  rim = rl * 0.6 * exp(-bpx / 1.1);
}

// ---- Schlieren: 液晶のなめらかな色面、壁の虹の縁、欠陥から伸びる黒いブラシ ----
void dc_schl(vec2 q, float seed, float tg, float pxq,
             out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float cs = 1.2 * 100.0 / max(uDcScale, 1.0);
  vec2 p = q * cs;
  float px = pxq * cs;
  float a1, a2, b1, rm1; vec2 n1, c1;
  dc_jm(p + (dc_fbm(p * 2.0, seed + 151.0) - 0.5) * 0.25, seed, 4.0, 0.0, 0.0, a1, a2, b1, rm1, n1, c1);
  if(a1 > 1e8 || tg < a1) return;
  vec4 ch = dc_h4(vec3(c1, seed + 3.0));
  cov = smoothstep(0.0, px * 1.5, tg - a1) * step(0.12, ch.w);   // 等方な所は黒
  float bd = (a2 - a1) * 0.575;
  G = 720.0 + 450.0 * ch.z + 200.0 * (dc_fbm(p * 0.7 + 5.0, seed + 153.0) - 0.5);
  G += 900.0 * exp(-bd / 0.06) * (0.6 + 0.8 * ch.y);    // 壁の近くは急に厚く = 虹の縁
  // 向きの場: 半整数の欠陥 3 つ + ゆらぎ
  phi = (dc_fbm(q * 0.9, seed + 157.0) - 0.5) * 2.0 * uDcWarp * 0.01;
  for(int k = 0; k < 3; k++){
    vec4 hd = dc_h4(vec3(float(k), 2.0, seed + 159.0));
    vec2 dq = q - (hd.xy - 0.5) * vec2(1.6, 0.9);
    phi += (hd.z < 0.5 ? 0.5 : -0.5) * atan(dq.y, dq.x);
  }
  float bpx = bd / max(px, 1e-5);
  shade = 1.0 - min(uDcCrack * 0.01 * 1.4, 1.0) * 0.55 * exp(-bpx / 1.0);
  rim = uDcRelief * 0.01 * 0.2 * exp(-bpx / 2.0);
}

// ---- Shards: 大きな結晶が平らな色の面に割れる。面の中に長い平行な筋、面の境と結晶の境に金の線 ----
void dc_shard(vec2 q, float seed, float tg, float pxq,
              out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float sk = 100.0 / max(uDcScale, 1.0);
  float cs = 0.85 * sk;
  vec2 p = q * cs;
  float px = pxq * cs;
  float a1, a2, b1, rm1; vec2 n1, c1;
  dc_serr = 0.05;
  dc_jm(p, seed, 4.0, 0.0, 0.8, a1, a2, b1, rm1, n1, c1);
  if(a1 > 1e8 || tg < a1) return;
  cov = smoothstep(0.0, px * 1.5, tg - a1);
  vec4 h = dc_h4(vec3(c1, seed));
  vec2 d = p - n1;
  float r = length(d);
  float th = atan(d.y, d.x);
  float Nw = dc_wedgeN(h, 0.8);
  float wf = (th / DC_TAU + h.x) * Nw;
  float k = floor(wf), fw = fract(wf);
  // くさびを軸に平行な細長い帯 (小面) に割る。帯の幅は不揃い
  vec4 hk = dc_h4(vec3(k, c1.x * 31.0 + c1.y * 17.0, seed + 223.0));
  float thc = ((k + 0.5) / Nw - h.x) * DC_TAU;
  float lat = dot(d, vec2(-sin(thc), cos(thc)));
  float cut = lat * (5.0 + 5.0 * hk.x) + (dc_noise(vec2(lat * 3.0, r * 0.7) + hk.zw * 20.0, seed + 225.0) - 0.5) * 1.2 + hk.y * 9.0;
  float ci = floor(cut);
  vec4 hf = dc_h4(vec3(k * 7.0 + ci, c1.x * 13.0 + c1.y * 5.0, seed + 227.0));
  phi = thc + (hf.y - 0.5) * 0.6;
  // 面の色: 面ごとに平ら + ゆるい勾配
  G = 470.0 + 680.0 * hf.z;
  G *= 0.92 + 0.16 * fw;
  // 長い平行な筋 (面の向きに沿う細い線)
  vec2 dn = vec2(cos(phi + 1.5708), sin(phi + 1.5708));
  float sx = dot(p, dn) * 70.0 * clamp(uDcFibreN * 0.01, 0.3, 3.0);
  float sn = dc_noise(vec2(sx, dot(p, vec2(-dn.y, dn.x)) * 0.8 + hf.x * 30.0), seed + 229.0);
  float fk = uDcFibre * 0.01;
  shade = 1.0 + (sn - 0.5) * 0.35 * fk;
  G *= 1.0 + (sn - 0.5) * 0.06 * fk;
  float rl = uDcRelief * 0.01;
  float ck = uDcCrack * 0.01;
  // 面の境 (くさびの境と切り口): 細い明るい線
  float wpx = (DC_TAU / Nw) * r / max(px, 1e-5);
  float ew = min(fw, 1.0 - fw) * wpx;
  float cpx = min(fract(cut), 1.0 - fract(cut)) / max(fwidth(cut), 1e-5);
  float fe = min(ew, cpx);
  rim = rl * 0.45 * exp(-fe / 1.0);
  shade *= 1.0 - 0.25 * min(ck * 1.6, 1.0) * exp(-max(fe - 1.5, 0.0) / 1.5) * smoothstep(0.8, 2.0, fe);
  // 結晶の境: 金の太い線と外側の暗い線
  float bpx = (a2 - a1) * 0.575 / max(px, 1e-5);
  rim += rl * 1.2 * exp(-bpx / 2.2);
  shade *= 1.0 - min(ck * 1.6, 1.0) * 0.7 * exp(-max(bpx - 3.0, 0.0) / 2.0) * smoothstep(2.0, 4.0, bpx);
  dc_crossK = 0.3;                                   // 面は向きでほとんど暗くならない
}

// ---- Feathers: 鎌形の鱗が列になって重なり、ところどころに大きな葉が乗る ----
void dc_feath(vec2 q, float seed, float tg, float pxq,
              out float cov, out float phi, out float G, out float shade, out float rim){
  cov = 0.0; phi = 0.0; G = 0.0; shade = 1.0; rim = 0.0;
  float sk = 100.0 / max(uDcScale, 1.0);
  vec4 hs = dc_h4(vec3(13.0, 5.0, seed + 191.0));
  float A = -0.35 + (hs.x - 0.5) * 0.5;               // 列の向き
  float ca = cos(A), sa = sin(A);
  vec2 rq = mat2(ca, -sa, sa, ca) * q;
  float rl = uDcRelief * 0.01;
  float fk = uDcFibre * 0.01;
  float wk = uDcWarp * 0.01;
  // 色の区域 (緑・紫などがまとまる)
  float zone = dc_fbm(q * 0.8, seed + 193.0);

  // 大きな葉: 粗い格子に少しだけ。縁はのこぎり歯、中央に葉脈
  float lcs = 1.3 * sk;
  vec2 lp = q * lcs;
  vec2 lip = floor(lp);
  float lpx = 1.0 / max(pxq * lcs, 1e-5);
  int R = 1 + int(min(uDcSeed, 0.0));
  for(int j = -R; j <= R; j++){
    for(int i = -R; i <= R; i++){
      vec2 lc = lip + vec2(float(i), float(j));
      vec4 hl = dc_h4(vec3(lc, seed + 197.0));
      if(hl.w < 0.62) continue;
      vec2 ctr = lc + 0.5 + (hl.xy - 0.5) * 0.4;
      float a = A + 0.5 + (hl.z - 0.5) * 0.8;
      vec2 dir = vec2(cos(a), sin(a));
      vec2 dv = lp - ctr;
      float uu = dot(dv, dir), vv = dot(dv, vec2(-dir.y, dir.x));
      float t = uu / (0.45 + 0.15 * hl.x);
      if(abs(t) >= 1.0) continue;
      float wl = 0.13 * (1.0 - t * t) * (1.0 + 0.5 * t) * (vv > 0.0 ? 1.25 : 0.75);   // 片側が広い
      wl *= 0.82 + 0.18 * fract(t * 9.0 + (vv > 0.0 ? 0.0 : 0.5));                  // のこぎり歯の縁
      float dd = wl - abs(vv);
      float gfL = clamp((tg - 0.9 - hl.y * 0.4) / 0.6, 0.0, 1.0);
      gfL = 1.0 - pow(1.0 - gfL, 3.0);
      if(dd <= 0.0 || t * 0.5 + 0.5 >= gfL) continue;
      cov = smoothstep(0.0, 1.5 / lpx, dd);
      phi = a + vv / max(wl, 1e-4) * 0.4;
      G = 860.0 + 160.0 * hl.z + 120.0 * (t * 0.5 + 0.5);   // 黄〜橙
      shade = 0.75 + 0.45 * (vv / max(wl, 1e-4) * 0.5 + 0.5);
      shade *= 1.0 - 0.5 * exp(-abs(vv) * lpx / 1.2);      // 葉脈
      rim = rl * 0.5 * exp(-dd * lpx / 1.3);
      return;
    }
  }

  // 鱗: 曲がった刃 (鎌形) の分割。片側に深い影、反対側に明るい縁。色は区域でまとまる
  float cs = 8.0 * sk;
  float px = pxq * cs;
  float a1, a2, bt, bv, bw, ba; vec4 bh;
  dc_bladeCore(q * cs, seed + 213.0, A + 1.35, 0.9 + 0.6 * hs.y, vec2(0.11, 0.07), a1, a2, bt, bv, bw, ba, bh);
  if(a1 > 1e8 || tg < a1) return;
  cov = smoothstep(0.0, 0.03, tg - a1);
  float side = clamp(bv / bw, -1.0, 1.0) * 0.5 + 0.5;
  phi = ba + (side - 0.5) * 0.6;
  G = mix(495.0 + 35.0 * bh.z, 790.0 + 40.0 * bh.z, smoothstep(0.38, 0.48, zone + (bh.x - 0.5) * 0.3));   // 紫 / 緑
  G = mix(G, 950.0 + 50.0 * bh.w, step(0.88, bh.x));   // ときどき橙・桃
  G *= 1.0 + (side - 0.5) * 0.12 * fk;
  float bpx = (a2 - a1) / 0.8 * bw * 0.5 / max(px, 1e-5);
  shade = 0.5 + 0.65 * side;                         // 影の側から明るい側へ
  shade *= 1.0 - min(uDcCrack * 0.01 * 1.6, 1.0) * 0.85 * exp(-max(bpx - 1.0, 0.0) / 2.5) * smoothstep(0.3, 1.5, bpx) * step(side, 0.5);
  rim = rl * 0.55 * exp(-bpx / 1.2) * step(0.5, side);
}

vec3 bg_dnacrystal(vec2 fc){
  float beat = getBeat();
  float zm = max(bgZoom, 0.001);
  vec2 q = ((fc - 0.5 * resolution) / zm + bgCamPx) / resolution.y;
  float pxq = 1.0 / (resolution.y * zm);

  // 周期: 育つ → 保つ → 溶けて核へ戻る。周期ごとに核 (と Random の種類) を引き直す
  float L = uDcGrow;
  float cyc = 0.0, tg = 99.0;
  if(L > 0.0){
    float ph = max(beat, 0.0) / L;
    cyc = floor(ph);
    ph = fract(ph);
    // ゆっくり始まり、中盤で伸び、最後にゆっくり止まる (S 字) → 保つ → 溶けて核へ戻る (溶けは加速)
    float gx = pow(clamp(ph / 0.74, 0.0, 1.0), 1.5);
    float my = clamp((ph - 0.86) / 0.14, 0.0, 1.0);
    tg = (1.0 - (1.0 - gx) * (1.0 - gx)) * (1.0 - my * my) * 2.6;
  }
  float seed = floor(uDcSeed) * 131.0 + cyc * 7.0;
  vec4 hc = dc_h4(vec3(cyc, floor(uDcSeed), 977.0));
  float pat = floor(uDcPattern + 0.5);
  if(pat < 0.5) pat = 1.0 + min(floor(hc.x * 13.0), 12.0);
  dc_palIdx = floor(uDcPalette + 0.5);
  dc_light = uDcLightRand > 0.5 ? 440.0 + 200.0 * fract(hc.w * 3.71 + hc.z) : uDcLight;
  if(dc_palIdx > 5.5) dc_palIdx = min(floor(fract(hc.w * 7.13) * 6.0), 5.0);
  dc_sat = 1.0;
  dc_ink = 0.0;
  dc_crossK = 1.0;
  dc_spot = 0.0;
  dc_serr = 0.16;

  float cov, phi, G, shade, rim;
  if(pat < 1.5)       dc_spher(q, seed, tg, pxq, cov, phi, G, shade, rim);
  else if(pat < 2.5)  dc_fans(q, seed, tg, pxq, 1.2, 1.0, vec2(420.0, 720.0), 1.0, 1.0, cov, phi, G, shade, rim);
  else if(pat < 3.5)  dc_fern(q, seed, tg * 1.1, pxq, cov, phi, G, shade, rim);
  else if(pat < 4.5)  dc_drop(q, seed, tg, pxq, cov, phi, G, shade, rim);
  else if(pat < 5.5)  dc_crack(q, seed, tg, pxq, cov, phi, G, shade, rim);
  else if(pat < 6.5)  dc_band(q, seed, tg, pxq, cov, phi, G, shade, rim);
  else if(pat < 7.5){ // Mosaic: 細かい扇の結晶が、曲がった境で 2 色の区域に分かれる
    dc_fans(q, seed, tg, pxq, 7.5, 0.8, vec2(300.0, 500.0), 0.0, 1.0, cov, phi, G, shade, rim);
    vec4 hz = dc_h4(vec3(1.0, 1.0, seed + 173.0));
    float zone = smoothstep(-0.03, 0.03, dc_fbm(q * 1.1, seed + 171.0) - 0.42 - 0.16 * hz.z);
    G = G * 0.1 + mix(200.0 + 120.0 * hz.x, 420.0 + 40.0 * hz.y, zone);
  }
  else if(pat < 8.5)  dc_blades(q, seed, tg, pxq, cov, phi, G, shade, rim);
  else if(pat < 9.5)  dc_schl(q, seed, tg, pxq, cov, phi, G, shade, rim);
  else if(pat < 10.5) dc_fans(q, seed, tg, pxq, 2.4, 3.5, vec2(360.0, 160.0), 0.0, 0.4, cov, phi, G, shade, rim);
  else if(pat < 11.5) dc_pleat(q, seed, tg, pxq, cov, phi, G, shade, rim);
  else if(pat < 12.5) dc_shard(q, seed, tg, pxq, cov, phi, G, shade, rim);
  else                dc_feath(q, seed, tg, pxq, cov, phi, G, shade, rim);

  // 検板: Auto は種類ごと (Spherulite は周期ごとに有無を引く)
  float pm = floor(uDcPlate + 0.5);
  float plate = pm > 1.5 ? 1.0 : pm > 0.5 ? 0.0 :
                (pat < 1.5 ? step(0.55, hc.y) : pat > 2.5 && pat < 4.5 ? 1.0 : 0.0);

  float pulse = 1.0 - fract(max(beat, 0.0));
  pulse = pulse * pulse * pulse;
  float kick = uDcBeat * 0.01 * (pulse + clamp(iAudio, 0.0, 1.0) * 0.5);
  float drift = 1.0 + uDcDrift * 0.01 * 0.25 * sin(time * 0.23 + dc_noise(q * 1.5, seed) * 6.0);
  float Gc = max(G, 0.0) * uDcOrder * 0.01 * drift + kick * 140.0 * step(0.0, G);
  float pol = radians(uDcPol) + time * uDcSpin * 0.01 * 0.25 + kick * 0.3;
  float s2 = sin(2.0 * (phi - pol));

  // 検板なし: 偏光子と検光子 (角度 β) のあいだの結晶。I(λ) = cos²β − sin2θ·sin2(θ−β)·sin²(πΓ/λ)、θ = 結晶の軸 − 偏光子
  // β = 90° (直交ニコル) で I = sin²2θ·sin²(πΓ/λ) = 黒い地とマルタ十字。Cross は向きによる消光の効き
  float be = radians(uDcAnalyzer);
  float th2 = phi - pol;
  float cr = uDcCross * 0.01 * dc_crossK;
  float kA = cos(be) * cos(be);
  float kB = mix(sin(be) * sin(be), -sin(2.0 * th2) * sin(2.0 * (th2 - be)), cr);
  vec3 c0 = kA * dc_white() + kB * dc_color(Gc) * cov;
  // 検板あり: 地は 530nm 前後 (マゼンタ〜オレンジのゆるい勾配)、結晶は向きで加算・減算
  float gb = 530.0 + 140.0 * (dc_fbm(q * 0.7 + 3.0, floor(uDcSeed)) - 0.5) + (hc.z - 0.5) * 60.0 + step(G, -0.5) * 20.0;
  vec3 c1 = dc_color(gb + cov * Gc * 0.45 * s2);
  vec3 lin = mix(c0, c1, plate) * shade + vec3(1.0, 0.82, 0.48) * rim * 0.9;
  lin = mix(lin, vec3(0.83, 0.04, 0.42) * shade, dc_spot);
  lin = mix(lin, vec3(0.035, 0.022, 0.012), dc_ink * cov);

  vec3 col = pow(clamp(lin * 1.05 * uDcBright * 0.01, 0.0, 4.0), vec3(1.0 / 1.8));
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = max(mix(vec3(lum), col, uDcSat * 0.01 * dc_sat), 0.0);
  col = col / (1.0 + max(col - 1.0, 0.0));           // 1 を超えた所を柔らかく

  bgAlpha = mix(max(cov, kA), 1.0, plate);
  return col;
}
