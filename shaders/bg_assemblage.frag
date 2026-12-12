// =====================================================
// bg_assemblage — Assemblage
//   synomare のコラージュ (2026-12-07 に添付のグラフィック) を手がかりにした、紙の上に貼り重ねた矩形の組み物。
//   トレースではなく、構図の原理を規則にしたもの:
//   ■ 版面: 白い紙の地 (= uBgColor、@bgdefault) の中央に版面。版面の縁から 1 升ずつ段違いにはみ出す / 欠ける
//     矩形が重なり、外形が階段状になる。矩形はすべて格子 (縦 14 升) に吸着する。
//   ■ 矩形: 大きな土台 2 枚 + 中 5 枚 + 小さな切れ端と細い帯 (上ほど小さい)。上から順に当たりを取り、上位 2 枚だけ
//     材質を評価する (bg_photo_shards の書き方)。上の矩形は下に薄い影を落とす。
//     材質 = 液体の銀 (bg_greyliquid の領域歪曲 fbm を軽くしたもの) / コピー機のざらつき / 錆の染みの薄いミントの紙 /
//     灰褐色の粗い石 / 白い溝で割ったタイル / 深緑の装飾モザイク (同心円の紋と金の渦) / 金のモザイク。
//   ■ 主役 (bg_kandinsky の「少数の大 + 多数の小」「軸から外れた所は余白」): 三分割の焦点の一つに破風と円盤の
//     メダイヨン、その下から伸びる木目の T 字の梁 (縦の脚は版面の外の紙まで突き抜ける)。反対側に輪郭線と細い描線の
//     入った有機的な切り抜き 2 枚 (片方に嘴のような尖り)、中央に紺のステンシル (十字・環・鉤)。
//   ■ 作図線: 黒と赤の細い線を格子の線の上に引き、版面の外の紙まで伸ばして途中で切る。端に短い刻み。
//     世代の頭に伸びて描かれる (bg_composition の描き込み)。版面の角をずらした細い矩形の枠も添える。
//   ■ 動き: Regen 拍ごとに配置を引き直す。切り替えは矩形が 1 枚ずつ拭き取るように貼り替わる (古い矩形は同じ向きへ
//     剥がれる)。世代の間は拍ごとに一部の矩形が 1 升ずれ (パズルのスライド)、材質がゆっくり流れ、円盤の縁が拍で光る。
//   ■ グリッチ: 縦に流れるピクセルのスメア帯 (材質の読み取りだけを縦に引き伸ばす) と白・黒の小さな穴は常に少し。
//     拍頭と音 (iAudio) で、行の帯が横へ升単位で裂ける。
//   背景は黒で返し bgAlpha = 版面と線のカバレッジ。深度 vjDepth は重なりの上ほど 1 (3D FX の素材になる)。
//   bgZoom / bgCamPx でズームとパン。ヘルパは as_、uniform は uAs で名前空間化。
// =====================================================

// @bgdefault #efeee9
// @group Layout
// @param uAsSeed    0..100   = 0.0   @desc 乱数の種。値を変えると別の配置になる
// @param uAsRegen   0..64    = 16.0  @desc 配置を引き直す間隔 (拍。Drone では秒の半分)。0 で引き直さない
// @param uAsMargin  0..100   = 50.0  @desc 版面のまわりの紙の余白 (%)
// @param uAsCount   4..24    = 22.0  @desc 重ねる矩形の数
// @param uAsTiles   0..100   = 35.0  @desc 白い溝で割ったタイルの矩形の割合 (%)
// @param uAsHero    0..100   = 100.0 @desc 主役 (メダイヨン・T 字の梁・切り抜き・紺のステンシル) の量 (%)。0 で矩形だけ

// @group Motion
// @param uAsSpeed   0..300   = 100.0 @desc 材質が流れる速さ (%)
// @param uAsSlide   0..100   = 35.0  @desc 拍ごとに 1 升ずれる矩形の割合 (%)
// @param uAsGlitch  0..200   = 100.0 @desc スメア帯・穴・拍での裂けの量 (%)
// @param uAsLines   0..200   = 100.0 @desc 作図線の量 (%)
// @param uAsKick    0..200   = 100.0 @desc 拍と音で円盤が光り、帯が裂ける強さ (%)

// @group Surface
// @param uAsOrnament 0..100  = 45.0  @desc 装飾モザイク・金のモザイクの矩形の割合 (%)
// @param uAsRust    0..200   = 100.0 @desc 紙の錆の染みの量 (%)
// @param uAsContrast 50..200 = 100.0 @desc 材質のコントラスト (%)
// @param uAsShadow  0..100   = 45.0  @desc 上の矩形が落とす影の濃さ (%)
// @param uAsGrain   0..200   = 100.0 @desc 刷りのざらつき (%)
// @param uAsInk     color = #0b1446 @desc ステンシルの紺
// @param uAsRed     color = #c0362c @desc 赤の作図線
// @param uAsWood    color = #a4542f @desc 梁の木と錆の色
uniform float uAsSeed;
uniform float uAsRegen;
uniform float uAsMargin;
uniform float uAsCount;
uniform float uAsTiles;
uniform float uAsHero;
uniform float uAsSpeed;
uniform float uAsSlide;
uniform float uAsGlitch;
uniform float uAsLines;
uniform float uAsKick;
uniform float uAsOrnament;
uniform float uAsRust;
uniform float uAsContrast;
uniform float uAsShadow;
uniform float uAsGrain;
uniform vec3  uAsInk;
uniform vec3  uAsRed;
uniform vec3  uAsWood;

#define AS_N 24

// ---- 版面の共有値 (bg_assemblage の頭で決める) ----
float as_fx, as_fy, as_gc, as_nx, as_ny, as_seed, as_px, as_tm;
// 0 だがコンパイラには定数に見えない値。ループの上限に足して、Windows (ANGLE / D3D) の展開でコンパイルが数十秒かかるのを防ぐ
int as_zero;

vec4 as_h4(vec2 p){
  vec4 p4 = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p4 += dot(p4, p4.wzxy + 33.33);
  return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}
float as_h1(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float as_vn(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(as_h1(i), as_h1(i + vec2(1.0, 0.0)), u.x),
             mix(as_h1(i + vec2(0.0, 1.0)), as_h1(i + vec2(1.0, 1.0)), u.x), u.y);
}
float as_fbm(vec2 p, int oct){
  float s = 0.0, a = 0.5, n = 0.0;
  const mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for(int i = as_zero; i < oct; i++){
    s += a * as_vn(p); n += a;
    p = m * p + vec2(3.1, 1.7);
    a *= 0.5;
  }
  return s / n;
}
float as_box(vec2 p, vec2 b){
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float as_smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float as_ucap(vec2 p, vec2 pa, vec2 pb, float ra, float rb){
  vec2 ba = pb - pa;
  float h = clamp(dot(p - pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(p - pa - ba * h) - mix(ra, rb, h);
}
float as_cov(float d){ return clamp(0.5 - d / as_px, 0.0, 1.0); }
float as_ease(float x){ x = clamp(x, 0.0, 1.0); return 1.0 - pow(1.0 - x, 3.0); }
// 前の層 (乗算済み) に、色 c・被覆 a の層を重ねる
void as_over(inout vec3 col, inout float al, vec3 c, float a){
  col = c * a + col * (1.0 - a);
  al = a + al * (1.0 - a);
}

// ================= 材質 =================
// すべての材質は共通の場 (歪めた fbm 3 本 + 値ノイズ数個) を一度だけ作り、その読み替えで塗り分ける。
// 材質ごとに fbm を持たせると、Windows (ANGLE / D3D) でのコンパイルが十数秒かかったため。
//   0 液体の銀 (bg_greyliquid の領域歪曲を軽くし、帯の折れ目と揉んだ箔の稜線で光らせる) / 1 コピー機のざらつき /
//   2 錆の染みの薄いミントの紙 / 3 灰褐色の粗い石 / 5 深緑の装飾モザイク (同心円の紋と金の渦) / 6 金のモザイク
vec3 as_mat(float id, vec2 p, float s){
  // 材質ごとの場の縮尺
  float fsc = id < 0.5 ? 1.0 : (id < 1.5 ? 3.0 : (id < 2.5 ? 0.8 : (id < 3.5 ? 2.4 : 1.0)));
  vec2 pf = p * fsc;
  float t = as_tm * (id < 0.5 ? 1.0 : 0.3);
  vec2 w = vec2(as_fbm(pf * 1.7 + vec2(s, t), 3), as_fbm(pf * 1.7 + vec2(5.2 - t, s + 1.3), 3));
  float h = as_fbm(pf * 2.3 + 2.9 * w, 4);
  float fine = as_vn(p * 420.0 + s * 3.0);
  float mid = as_vn(p * 22.0 + s + w * 2.0);
  float speck = as_h1(floor(p * 260.0) + s);
  vec3 c;
  if(id < 0.5){
    float b = sin(h * 26.0 + w.x * 6.0);
    float crease = pow(1.0 - abs(b), 10.0);
    float body = 0.5 + 0.5 * sin(h * 13.0 - w.y * 5.0 + 1.0);
    float r = 1.0 - abs(as_vn(p * 9.0 + w * 3.0 + s) * 2.0 - 1.0);   // 揉んだ箔の稜線
    float streak = as_vn(vec2(p.x * 2.0, p.y * 60.0) + w * 2.0);       // 刷毛目の細い筋
    c = mix(vec3(0.04, 0.04, 0.05), vec3(0.78, 0.78, 0.80), smoothstep(0.12, 0.98, body));
    c += crease * vec3(0.5) + pow(r, 7.0) * 0.45 * smoothstep(0.2, 0.7, body);
    c *= 0.9 + 0.18 * streak;
    c *= mix(vec3(1.0), vec3(0.97, 0.93, 0.96), smoothstep(0.4, 0.7, w.y));
  }else if(id < 1.5){
    float v = smoothstep(0.40, 0.60, h + (fine - 0.5) * 0.32 + (mid - 0.5) * 0.15);
    c = mix(vec3(0.06, 0.06, 0.07), vec3(0.92, 0.91, 0.89), v) * (0.88 + 0.24 * fine);
  }else if(id < 2.5){
    c = vec3(0.71, 0.77, 0.74);
    float st = smoothstep(0.55, 0.80, h) * uAsRust * 0.01;
    vec3 rust = mix(vec3(0.66, 0.40, 0.26), vec3(0.40, 0.19, 0.11), mid);
    c = mix(c, rust, clamp(st * 0.9, 0.0, 1.0));
    float drip = smoothstep(0.72, 0.95, as_vn(vec2(p.x * 9.0, p.y * 1.2) + s)) * uAsRust * 0.01;   // 縦に垂れた染み
    c = mix(c, vec3(0.52, 0.30, 0.20), clamp(drip * 0.5, 0.0, 1.0));
    c *= 0.93 + 0.11 * fine;
    c = mix(c, vec3(0.22, 0.15, 0.12), step(0.986, speck) * 0.75);
  }else if(id < 3.5){
    c = mix(vec3(0.27, 0.25, 0.23), vec3(0.74, 0.70, 0.64), clamp(h * 0.85 + (fine - 0.5) * 0.55 + (mid - 0.5) * 0.2, 0.0, 1.0));
    c = mix(c, vec3(0.08), step(0.975, speck) * 0.8);
  }else if(id < 5.5){
    vec2 tp = p * 58.0;
    vec2 ti = floor(tp), tf = fract(tp);
    vec4 th = as_h4(ti + s * 17.0);
    c = mix(vec3(0.06, 0.19, 0.11), vec3(0.17, 0.35, 0.21), th.x);
    c = mix(c, vec3(0.62, 0.46, 0.18), step(0.92, th.y));
    c = mix(c, vec3(0.80, 0.77, 0.66), step(0.975, th.z));
    float gap = smoothstep(0.0, 0.14, min(min(tf.x, tf.y), min(1.0 - tf.x, 1.0 - tf.y)));
    c *= mix(0.5, 1.0, gap);
    float band = abs(fract(w.x * 4.0 + h * 2.0 + as_tm * 0.08) - 0.5);   // 金の渦の帯
    c = mix(c, vec3(0.84, 0.64, 0.30) * (0.8 + 0.4 * th.w), smoothstep(0.07, 0.035, band));
    vec2 cp = p * 6.5;
    vec4 ch = as_h4(floor(cp) + s * 3.0);
    vec2 cf = fract(cp) - 0.5 - (ch.xy - 0.5) * 0.25;
    float rr = length(cf) / mix(0.2, 0.36, ch.w);
    if(ch.z < 0.62 && rr < 1.0){   // 同心円の紋
      float ring = fract(rr * 3.5);
      vec3 rc = ring < 0.5 ? vec3(0.60, 0.72, 0.80) : vec3(0.08, 0.20, 0.23);
      if(ch.w > 0.7) rc = ring < 0.5 ? vec3(0.86, 0.70, 0.36) : vec3(0.30, 0.12, 0.08);
      if(rr < 0.22) rc = vec3(0.92, 0.88, 0.72);
      c = mix(c, rc * mix(0.85, 1.0, gap), smoothstep(1.0, 0.93, rr));
    }
  }else{
    vec2 tp = p * 26.0;
    vec2 ti = floor(tp);
    vec4 th = as_h4(ti + s * 5.0);
    vec2 sub = fract(tp) * (th.x < 0.5 ? 2.0 : 1.0);
    vec2 sf = fract(sub);
    vec4 sh = as_h4(ti * 2.0 + floor(sub) + s);
    c = mix(vec3(0.70, 0.48, 0.14), vec3(0.95, 0.78, 0.42), sh.x);
    c = mix(c, vec3(0.45, 0.22, 0.10), step(0.88, sh.y));
    c *= mix(0.35, 1.0, smoothstep(0.0, 0.12, min(min(sf.x, sf.y), min(1.0 - sf.x, 1.0 - sf.y))));
    float r = length(fract(tp) - 0.5);
    if(th.z > 0.94){
      c = mix(c, vec3(0.14, 0.35, 0.62), smoothstep(0.32, 0.28, r));
      c = mix(c, vec3(0.85, 0.85, 0.80), smoothstep(0.12, 0.08, r));
    }
  }
  return clamp(c, 0.0, 1.0);
}

// ================= 矩形 =================
// 材質の割り当て (0 銀 / 1 コピー / 2 紙 / 3 石 / 4 タイル / 5 装飾 / 6 金)
float as_pickMat(float r, int i){
  float orn = uAsOrnament * 0.01 * 0.26;
  float til = uAsTiles * 0.01 * 0.28;
  if(i < 2){   // 土台は落ち着いた材質だけ
    if(r < 0.42) return 0.0;
    if(r < 0.70) return 1.0;
    if(r < 0.85) return 3.0;
    return 2.0;
  }
  if(r < orn * 0.7) return 5.0;
  if(r < orn) return 6.0;
  r = (r - orn) / max(1.0 - orn, 1e-3);
  if(r < til) return 4.0;
  r = (r - til) / max(1.0 - til, 1e-3);
  if(r < 0.34) return 0.0;
  if(r < 0.58) return 1.0;
  if(r < 0.80) return 2.0;
  return 3.0;
}
// 矩形 i の格子上の範囲 (x0, y0, x1, y1。升)。h は種 (属性の引き直しに使う)
vec4 as_rect(int i, float g, out vec4 h){
  h = as_h4(vec2(float(i) * 7.31 + 0.5, g * 13.7 + as_seed));
  vec2 N = vec2(as_nx, as_ny);
  vec2 sz, lo;
  if(i == 0){
    sz = floor(N * vec2(mix(0.55, 0.78, h.x), mix(0.62, 0.92, h.y)));
    lo = vec2(floor(h.z * 3.0) - 1.0, N.y - sz.y + floor(h.w * 3.0) - 1.0);
  }else if(i == 1){
    sz = floor(N * vec2(mix(0.50, 0.75, h.x), mix(0.55, 0.85, h.y)));
    lo = vec2(N.x - sz.x - floor(h.z * 3.0) + 1.0, floor(h.w * 3.0) - 1.0);
  }else if(i < 7){
    sz = floor(mix(vec2(4.0, 3.0), N * vec2(0.42, 0.55), h.xy));
    lo = floor(h.zw * (N - sz + 3.0)) - 1.0;
  }else{
    float k = fract(h.x * 31.7 + h.w * 3.1);
    sz = floor(mix(vec2(1.0), vec2(5.0, 4.0), h.xy * h.xy));
    if(k < 0.22) sz = vec2(floor(mix(5.0, 12.0, h.x)), 1.0);    // 細い横の帯
    else if(k < 0.32) sz = vec2(1.0, floor(mix(4.0, 9.0, h.y)));  // 細い縦の帯
    lo = floor(h.zw * (N - sz + 2.0)) - 1.0;
  }
  return vec4(lo, lo + sz);
}
// 属性 (材質, 種, 出る向き, 縁の太さ)
vec4 as_attr(int i, float g){
  vec4 h2 = as_h4(vec2(float(i) * 2.17 + 40.0, g * 5.3 + as_seed + 9.0));
  return vec4(as_pickMat(h2.x, i), h2.y * 97.0 + g * 3.1, floor(h2.z * 4.0), h2.w);
}

// 上から 1 枚目と 2 枚目に当たる矩形を探す (材質はまだ塗らない)。戻り = 当たった数
//   HB = 範囲 (lo, hi)、HA = 属性、HI = 番号と被覆と縁までの距離
vec4 as_HB[2], as_HA[2], as_HI[2];
float as_sh;
int as_find(vec2 q, float g, float gt, float bt, bool old){
  int n = int(clamp(uAsCount, 4.0, float(AS_N)) + 0.5);
  float slide = uAsSlide * 0.01;
  float bi = floor(bt), fb = fract(bt);
  as_sh = 0.0;
  int nh = 0;
  vec2 shOff = vec2(0.0045, -0.007);
  for(int i = n - 1 + as_zero; i >= 0; i--){
    vec4 hr;
    vec4 rc = as_rect(i, g, hr);
    // 先に粗く外す (スライドの 1 升と影の分だけ広げた箱)
    vec2 l0 = vec2(-as_fx, -as_fy) + (rc.xy - 1.0) * as_gc - 0.02;
    vec2 h0 = vec2(-as_fx, -as_fy) + (rc.zw + 1.0) * as_gc + 0.02;
    if(q.x < l0.x || q.y < l0.y || q.x > h0.x || q.y > h0.y) continue;
    vec4 at = as_attr(i, g);
    // 世代の頭の貼り替え: 新しい矩形は at.z の向きから拭き取るように現れ、古い矩形は同じ向きへ剥がれる
    float ri = 0.15 + float(i) * 0.07;
    float f = as_ease((gt - ri) / 0.45);
    if(old) f = 1.0 - f;
    if(f <= 0.001) continue;
    // 拍ごとのスライド (土台以外。1 升ずれて戻る)
    if(i >= 2 && slide > 0.0 && !old){
      vec4 a0 = as_h4(vec2(float(i) * 3.3, bi + as_seed * 1.7));
      vec4 a1 = as_h4(vec2(float(i) * 3.3, bi - 1.0 + as_seed * 1.7));
      vec2 o0 = a0.x < slide ? (a0.y < 0.5 ? vec2(sign(a0.z - 0.5), 0.0) : vec2(0.0, sign(a0.w - 0.5))) : vec2(0.0);
      vec2 o1 = a1.x < slide ? (a1.y < 0.5 ? vec2(sign(a1.z - 0.5), 0.0) : vec2(0.0, sign(a1.w - 0.5))) : vec2(0.0);
      vec2 o = mix(o1, o0, as_ease(fb / 0.3));
      rc += o.xyxy;
    }
    vec2 lo = vec2(-as_fx, -as_fy) + rc.xy * as_gc;
    vec2 hi = vec2(-as_fx, -as_fy) + rc.zw * as_gc;
    float dir = at.z;
    bool fromLo = (dir < 1.5) != old;   // 古い矩形は反対の端から削れていく = 同じ向きへ剥がれる
    if(dir < 0.5 || (dir > 1.5 && dir < 2.5)){
      if(fromLo == (dir < 0.5)) hi.x = mix(lo.x, hi.x, f); else lo.x = mix(hi.x, lo.x, f);
    }else{
      if(fromLo == (dir < 1.5)) hi.y = mix(lo.y, hi.y, f); else lo.y = mix(hi.y, lo.y, f);
    }
    vec2 c = 0.5 * (lo + hi), hs = 0.5 * (hi - lo);
    float d = as_box(q - c, hs);
    float a = as_cov(d);
    if(a <= 0.0){
      if(nh == 0) as_sh = max(as_sh, smoothstep(0.012, -0.004, as_box(q - shOff - c, hs)));
      continue;
    }
    if(nh == 0){ as_HB[0] = vec4(lo, hi); as_HA[0] = at; as_HI[0] = vec4(float(i), a, d, 0.0); }
    else       { as_HB[1] = vec4(lo, hi); as_HA[1] = at; as_HI[1] = vec4(float(i), a, d, 0.0); }
    nh++;
    if(nh >= 2 || a > 0.995) break;
  }
  return nh;
}
// 当たった矩形 1 枚の材質 (呼ぶ所は 1 か所だけ = コンパイルを軽くする)
vec3 as_shadeRect(vec2 qs, vec4 bx, vec4 at, vec4 hi){
  vec2 lo = bx.xy;
  vec2 c = 0.5 * (bx.xy + bx.zw), hs = 0.5 * (bx.zw - bx.xy);
  int i = int(hi.x + 0.5);
  float d = hi.z;
  // 一部の矩形は下の方が縦に流れる (ピクセルの垂れ)
  vec2 qq = qs;
  if(at.w > 0.82 && uAsGlitch > 0.0){
    float yd = c.y - hs.y * mix(-0.2, 0.6, fract(at.y * 0.71));
    if(qq.y < yd) qq.y = yd + (qq.y - yd) * 0.02;
  }
  vec2 lp = qq - c;
  float sc = mix(1.6, 3.4, fract(at.y * 0.37));
  vec2 mp = lp * sc + vec2(at.y, at.y * 0.61);
  // 大きな矩形の中に、別の材質の窓 (内側の矩形) と内枠の細い線
  float win = 0.0, frameLn = 0.0;
  float mid = at.x;
  if(i < 7 && hs.x > as_gc * 2.5 && hs.y > as_gc * 2.0){
    vec4 hw = as_h4(vec2(at.y, 77.0));
    if(hw.x < 0.6){
      vec2 wc = c + (hw.yz - 0.5) * hs * 0.9;
      vec2 wh = hs * mix(vec2(0.2), vec2(0.5), hw.zw);
      wc = floor(wc / as_gc + 0.5) * as_gc; wh = max(floor(wh / as_gc + 0.5), 1.0) * as_gc * 0.5 + as_gc * 0.25;
      float dw = as_box(qq - wc, wh);
      win = as_cov(dw);
      frameLn = smoothstep(1.4 * as_px, 0.3 * as_px, abs(dw + 3.0 * as_px)) * step(0.3, hw.w);
      if(win > 0.5) mid = mod(at.x + 1.0 + floor(hw.w * 3.0), 4.0);
    }
    if(fract(at.y * 0.53) < 0.35) frameLn = max(frameLn, smoothstep(1.2 * as_px, 0.2 * as_px, abs(d + as_gc * 0.18)));
  }
  // タイル: 白い溝で割り、升ごとに材質を替える (材質の読み取りは下の 1 回にまとめる)
  float tile = 0.0, tileGap = 1.0;
  vec3 tileFlat = vec3(-1.0);
  float seed = at.y + win * 11.0;
  if(mid > 3.5 && mid < 4.5){
    tile = 1.0;
    vec2 tsz = vec2(as_gc) * (fract(at.y * 0.13) < 0.5 ? 1.0 : 0.5);
    vec2 tp = (qq - lo) / tsz;
    vec2 ti = floor(tp), tf = fract(tp);
    vec4 th = as_h4(ti + at.y);
    float gapW = 1.6 * as_px / tsz.x;
    float gap = min(min(tf.x, tf.y), min(1.0 - tf.x, 1.0 - tf.y));
    mid = th.x < 0.40 ? 1.0 : (th.x < 0.70 ? 0.0 : 3.0);
    mp *= 0.6 + th.y;
    seed = at.y + th.z * 13.0;
    if(th.w > 0.90) tileFlat = vec3(0.94, 0.93, 0.90);
    else if(th.w > 0.85) tileFlat = vec3(0.04);
    tileGap = smoothstep(gapW, gapW + 0.02, gap);
  }else if(win > 0.5){
    mp = mp * 1.7 + 3.0;
  }
  vec3 m = tileFlat.x >= 0.0 ? tileFlat : as_mat(mid, mp, seed);
  if(tile > 0.5) m = mix(vec3(0.95, 0.94, 0.91), m, tileGap);
  m = mix(m, vec3(0.06), frameLn * 0.8);
  // 写真のような面の光の傾き
  m *= 0.9 + 0.2 * dot(lp / max(hs, vec2(1e-3)), normalize(vec2(-0.6, 0.8))) * 0.5 + 0.05;
  m = mix(vec3(0.5), m, uAsContrast * 0.01);
  // 切った縁: 細い暗い線
  float edge = smoothstep(-2.2 * as_px, -0.6 * as_px, d);
  m = mix(m, m * 0.45, edge * (at.w > 0.5 ? 0.9 : 0.35));
  return m;
}

// ================= 主役 =================
// 有機的な切り抜き (円の滑らかな和 + 尖り + ノイズの縁)
float as_blobSd(vec2 p, vec2 c, float R, float s){
  float d = 1e3;
  for(int k = as_zero; k < 3; k++){
    vec4 h = as_h4(vec2(float(k) * 5.1 + 3.0, s));
    vec2 ck = c + (h.xy - 0.5) * R * 1.1;
    d = as_smin(d, length(p - ck) - R * mix(0.38, 0.66, h.z), R * 0.3);
  }
  vec4 hb = as_h4(vec2(17.0, s));
  float ang = hb.x * 6.2832;
  vec2 tip = c + vec2(cos(ang), sin(ang)) * R * mix(1.3, 1.9, hb.y);
  d = as_smin(d, as_ucap(p, c, tip, R * 0.42, R * 0.02), R * 0.12);
  return d;
}
void as_blob(vec2 q, vec2 qs, vec2 c, float R, float s, float id, float vis, inout vec3 col, inout float al, inout float dep){
  // 早い return を使わない (ループの中に展開されると Windows のコンパイルが極端に遅くなる)
  float d = 1.0;
  if(vis > 0.0 && as_box(q - c, vec2(R * 2.2)) < 0.0) d = as_blobSd(q, c, R * mix(0.2, 1.0, vis), s);
  if(d < 0.012){
  d += (as_vn(q * 9.0 + s) * 0.65 + as_vn(q * 23.0 + s) * 0.35 - 0.5) * R * 0.14;     // 破れた縁
  float a = as_cov(d);
  // 外側の白い切り抜きの縁
  float halo = as_cov(d - 2.5 * as_px) * (1.0 - a);
  as_over(col, al, vec3(0.95, 0.94, 0.91), halo * 0.9);
  if(a > 0.0){
  vec2 lp = (qs - c) / R;
  // 中身: 描線と同じ場 f から塗る (as_mat を呼ばない = コンパイルを軽くする)。0 = 銀 / 1 = コピー / 2 = 錆の紙
  float f = as_fbm(lp * 1.6 + s + as_tm * 0.15, 4);
  float fine = as_vn(lp * 160.0 + s);
  vec3 m;
  if(id < 0.5){
    float body = 0.5 + 0.5 * sin(f * 22.0 + lp.x * 3.0);
    m = mix(vec3(0.05), vec3(0.82, 0.82, 0.85), smoothstep(0.1, 0.95, body)) + pow(1.0 - abs(sin(f * 47.0)), 12.0) * 0.5;
  }else if(id < 1.5){
    m = mix(vec3(0.06), vec3(0.92, 0.91, 0.89), smoothstep(0.42, 0.58, f + (fine - 0.5) * 0.35)) * (0.88 + 0.24 * fine);
  }else{
    m = mix(vec3(0.71, 0.77, 0.74), vec3(0.58, 0.32, 0.20), smoothstep(0.6, 0.85, fract(f * 2.3 + 0.2)) * 0.8 * uAsRust * 0.01);
    m *= 0.93 + 0.11 * fine;
    m = mix(m, vec3(0.2, 0.15, 0.12), step(0.986, as_h1(floor(lp * 300.0) + s)) * 0.7);
  }
  m = clamp(m, 0.0, 1.0);
  // 内側の細い描線: 歪めた場の等値線 (解剖図のような線) と、髪のような平行な筋
  float iso = abs(fract(f * 14.0) - 0.5);
  float ln = smoothstep(0.07, 0.025, iso) * smoothstep(0.25, 0.5, as_vn(lp * 3.0 + s));
  float hair = abs(sin((lp.y + 0.35 * f) * 85.0 + lp.x * 6.0));
  ln = max(ln, smoothstep(0.1, 0.0, hair) * smoothstep(0.4, 0.65, as_vn(lp * 2.0 + s + 4.0)) * 0.85);
  m = mix(m, vec3(0.08, 0.08, 0.09), ln * 0.85);
  // 輪郭線
  float ol = smoothstep(2.0 * as_px, 0.5 * as_px, abs(d + 1.2 * as_px));
  m = mix(m, vec3(0.05), ol);
  m = mix(vec3(0.5), m, uAsContrast * 0.01);
  as_over(col, al, m, a);
  dep = mix(dep, 0.78, a);
  }
  }
}
// 破風と円盤のメダイヨン
vec3 as_medallion(vec2 p, vec2 hs, float s, float glow){
  vec3 base = vec3(0.79, 0.81, 0.78) * (0.92 + 0.1 * as_vn(p * 18.0 + s));
  float rustN = as_vn(p * 4.0 + s + 2.0) * 0.6 + as_vn(p * 11.0 + s) * 0.4;
  base = mix(base, vec3(0.62, 0.38, 0.26), smoothstep(0.62, 0.85, rustN) * 0.6 * uAsRust * 0.01);
  // 上の繰形 (平行な線の帯)
  float topY = hs.y - p.y;
  if(topY < hs.y * 0.16){
    float k = topY / (hs.y * 0.16);
    float prof = fract(k * 5.0);
    base *= mix(0.72, 1.06, smoothstep(0.0, 0.3, prof));
    base = mix(base, vec3(0.70, 0.45, 0.32), 0.25);
  }
  // 右の柱 (縦の溝)
  float colX = hs.x - p.x;
  if(colX > hs.x * 0.06 && colX < hs.x * 0.26 && topY > hs.y * 0.16){
    float fl = abs(fract(colX / (hs.x * 0.025)) - 0.5);
    base *= mix(0.78, 1.04, smoothstep(0.0, 0.25, fl));
  }
  // 円盤
  vec2 dc = vec2(-hs.x * 0.12, -hs.y * 0.06);
  float R = min(hs.x, hs.y) * 0.80;
  vec2 v = p - dc;
  float r = length(v);
  if(r < R){
    float t = r / R;
    if(t > 0.84){
      // 縁の環: 浮き彫り (左上から光)
      float rings = fract((t - 0.84) / 0.16 * 4.0);
      float lit = dot(normalize(v), normalize(vec2(-0.7, 0.7)));
      float rel = (rings < 0.5 ? 1.0 : -1.0) * lit;
      base = vec3(0.80, 0.82, 0.79) * (0.95 + 0.18 * rel);
      base = mix(base, vec3(0.55, 0.36, 0.22), smoothstep(0.06, 0.0, abs(rings - 0.5)) * 0.4);
    }else{
      float u = t / 0.84;
      vec2 sv = mat2(cos(as_tm * 0.4), sin(as_tm * 0.4), -sin(as_tm * 0.4), cos(as_tm * 0.4)) * v;
      float gr = as_vn(sv * 60.0 + s) * 0.6 + as_vn(sv * 150.0 + s) * 0.4;
      vec3 cen = vec3(0.34, 0.20, 0.08), rim = vec3(0.82, 0.64, 0.40);
      base = mix(cen, rim, pow(u, 1.4) + (gr - 0.5) * 0.25);
      base *= 0.9 + 0.2 * as_vn(sv * 220.0 + s);
      float rimL = smoothstep(0.9, 0.99, u);
      base = mix(base, vec3(0.30, 0.18, 0.08), rimL * 0.7);
      base += vec3(1.0, 0.75, 0.45) * glow * smoothstep(0.75, 0.98, u) * 0.35;
    }
  }
  return base;
}
// 木目の梁 (s = 長手方向、t = 幅方向 -1..1)
vec3 as_wood(float s, float t, float seed){
  float n = as_vn(vec2(s * 3.0, t * 0.6) + seed);
  float grain = sin(t * 26.0 + n * 9.0 + s * 0.8);
  vec3 c = uAsWood * (0.72 + 0.22 * grain);
  float streak = as_vn(vec2(s * 1.2, t * 9.0) + seed + 5.0);
  c = mix(c, uAsWood * 0.45, smoothstep(0.55, 0.8, streak) * 0.6);
  c = mix(c, vec3(0.78, 0.66, 0.55), smoothstep(0.985, 1.0, as_vn(vec2(s * 40.0, t * 3.0) + seed)) * 0.6);
  c *= 1.0 - 0.35 * pow(abs(t), 6.0);   // 角の丸み
  return c;
}

void as_heroes(vec2 q, vec2 qs, float g, float gt, float bt, bool old, float glow, inout vec3 col, inout float al, inout float dep){
  float hero = uAsHero * 0.01;
  if(hero > 0.0){
  vec4 hm = as_h4(vec2(91.0, g * 7.7 + as_seed));
  vec4 hm2 = as_h4(vec2(23.0, g * 3.9 + as_seed + 4.0));
  float sx = hm.x < 0.5 ? -1.0 : 1.0;
  float sy = hm.y < 0.62 ? 1.0 : -1.0;
  float hsc = mix(0.6, 1.0, hero);
  // 出入り: 新しい主役は 0.6〜1.6 拍で現れ、古い主役は同じ時刻に消える
  float vB = as_ease((gt - 0.5) / 0.6);
  float vM = as_ease((gt - 0.8) / 0.5);
  float vN = as_ease((gt - 1.1) / 0.4);
  float vT = as_ease((gt - 1.3) / 0.7);
  if(old){ vB = 1.0 - vB; vM = 1.0 - vM; vN = 1.0 - vN; vT = 1.0 - vT; }

  // --- 切り抜き 2 枚 (メダイヨンの反対側) ---
  float R1 = mix(0.14, 0.21, hm2.x) * hsc, R2 = mix(0.10, 0.16, hm2.y) * hsc;
  vec2 c1 = vec2(-sx * as_fx * mix(0.45, 0.62, hm2.z), sy * as_fy * mix(0.2, 0.45, hm2.w));
  vec2 c2 = vec2(-sx * as_fx * mix(0.05, 0.3, hm2.w), -sy * as_fy * mix(0.35, 0.6, hm2.z));
  for(int k = as_zero; k < 2; k++){
    bool k0 = k == 0;
    as_blob(q, qs, k0 ? c2 : c1, k0 ? R2 : R1, k0 ? g * 1.3 + 11.0 : g * 2.1 + 5.0, k0 ? (hm2.x < 0.5 ? 1.0 : 0.0) : 2.0, vB, col, al, dep);
  }

  // --- メダイヨン ---
  vec2 hs = vec2(0.24, 0.205) * hsc;
  vec2 mc = vec2(sx * (as_fx - hs.x - as_gc * mix(0.0, 2.0, hm.z)), sy * (as_fy - hs.y - as_gc * mix(-0.6, 1.5, hm.w)));
  mc = floor(mc / as_gc * 2.0 + 0.5) * as_gc * 0.5;
  if(vM > 0.0){
    vec2 hsv = vec2(hs.x, hs.y * vM);
    vec2 cv = vec2(mc.x, mc.y + sy * hs.y * (1.0 - vM));   // 外側の辺から降りてくる
    float dm = as_box(q - cv, hsv);
    dm = min(dm, as_box(q - cv - vec2(0.0, (hsv.y - hs.y * 0.08) ), vec2(hs.x * 1.06, hs.y * 0.08 * vM)));   // 張り出した軒
    // 影
    float shd = smoothstep(0.016, -0.004, as_box(q - vec2(0.006, -0.01) - cv, hsv)) * (1.0 - as_cov(dm));
    col *= 1.0 - shd * uAsShadow * 0.01 * 0.55;
    float a = as_cov(dm);
    if(a > 0.0){
      vec3 m = as_medallion(q - mc, hs, g + 3.0, glow);
      float edge = smoothstep(-2.0 * as_px, -0.5 * as_px, dm);
      m = mix(m, m * 0.6, edge * 0.6);
      as_over(col, al, m, a);
      dep = mix(dep, 0.84, a);
    }
  }

  // --- 紺のステンシル: 縦の溝に、丸い節と噛み跡を持つ切り抜き。節の穴から銀がのぞく ---
  if(vN > 0.0){
    vec2 nc = vec2(-sx * as_fx * mix(0.0, 0.18, hm.z), -sy * as_fy * mix(0.0, 0.25, hm.w));
    nc = floor(nc / as_gc + 0.5) * as_gc;
    vec2 p = q - nc;
    p += (vec2(as_vn(q * 7.0 + g), as_vn(q * 7.0 + g + 3.0)) - 0.5) * 0.008;   // 手で切った揺れ
    float L = 0.27 * hsc;
    float w = 0.016 * hsc;
    vec4 hn = as_h4(vec2(61.0, g + as_seed));
    float top = L * mix(0.35, 0.6, hn.x);
    float bot = -L * mix(0.8, 1.2, hn.y) * vN;
    vec2 jn = vec2(0.0, top - L * 0.25);
    float d = as_box(p - vec2(0.0, 0.5 * (top + bot)), vec2(w, 0.5 * (top - bot)));
    d = as_smin(d, length(p - jn) - w * 2.6, w * 1.2);                               // 節
    d = as_smin(d, as_ucap(p, jn, jn + vec2(sx * L * 0.45, L * 0.18) * vN, w * 1.1, w * 0.5), w);   // 片側へ伸びる枝
    d = as_smin(d, as_ucap(p, vec2(0.0, bot + L * 0.3), vec2(-sx * L * 0.3, bot + L * 0.05), w * 1.4, w * 2.2), w * 1.5);   // 下のふくらみ
    d = max(d, -(length(p - vec2(-sx * w * 2.2, top - L * 0.6)) - w * 1.3));         // 噛み跡
    d = max(d, -(length(p - vec2(sx * w * 2.0, bot + L * 0.55)) - w * 1.1));
    float hole = length(p - jn) - w * 1.35;
    d = max(d, -hole);
    float a = as_cov(d);
    float chrome = as_cov(hole) * vN;
    if(a > 0.0){
      vec3 m = uAsInk * (0.82 + 0.3 * as_vn(p * 140.0 + g));
      m = mix(m, m * 1.8 + 0.05, smoothstep(-3.0 * as_px, 0.0, d) * 0.5);   // 縁のわずかな光り
      as_over(col, al, m, a);
      dep = mix(dep, 0.88, a);
    }
    if(chrome > 0.0){
      // 穴からのぞく銀 (同心の筋と斜めの光り。as_metal は呼ばない = コンパイルを軽くする)
      vec2 hp = p - jn;
      float ring = 0.5 + 0.5 * sin(length(hp) / w * 9.0 + as_vn(hp * 300.0) * 2.0);
      vec3 m = vec3(0.25 + 0.6 * ring * smoothstep(-0.8, 0.8, dot(normalize(hp + 1e-5), normalize(vec2(-0.6, 0.8)))));
      as_over(col, al, mix(m, vec3(0.03), smoothstep(-3.0 * as_px, 0.0, hole)), chrome);
    }
  }

  // --- T 字の梁 (メダイヨンの下から伸び、縦の脚は版面の外へ) ---
  if(vT > 0.0){
    float tw = 0.022 * hsc;
    float dv = -sy;   // 脚の向き (メダイヨンから離れる向き)
    float by = mc.y + dv * (hs.y + tw * 1.4);
    float jx = mc.x - sx * hs.x * mix(0.2, 0.55, hm2.z);
    float xin = jx - sx * mix(0.18, 0.42, hm.z);           // 内側の端
    float xout = mc.x + sx * (hs.x + mix(-0.02, 0.06, hm2.w));   // 外側の端
    float g1 = as_ease(vT / 0.6), g2 = as_ease((vT - 0.25) / 0.75);
    // 横の棒: 交点から両側へ伸びる
    float hx0 = mix(jx, xin, g1), hx1 = mix(jx, xout, g1);
    vec2 hcen = vec2(0.5 * (hx0 + hx1), by);
    float dh = as_box(q - hcen, vec2(0.5 * abs(hx1 - hx0) + tw * 0.2, tw));
    // 縦の脚
    float yEnd = dv * (as_fy + (0.5 - as_fy) * 0.7);
    float ly = mix(by, yEnd, g2);
    float dvL = as_box(q - vec2(jx, 0.5 * (by + ly)), vec2(tw * 1.12, 0.5 * abs(ly - by) + tw));
    float d = min(dh, dvL);
    float shd = smoothstep(0.014, -0.004, min(as_box(q - vec2(0.007, -0.009) - hcen, vec2(0.5 * abs(hx1 - hx0), tw)),
                                              as_box(q - vec2(0.007, -0.009) - vec2(jx, 0.5 * (by + ly)), vec2(tw * 1.12, 0.5 * abs(ly - by)))));
    col *= 1.0 - shd * (1.0 - as_cov(d)) * uAsShadow * 0.01 * 0.6 * al;
    float a = as_cov(d);
    if(a > 0.0){
      bool leg = dvL < dh;
      vec3 m = as_wood(leg ? q.y * 2.0 : q.x * 2.0, leg ? (q.x - jx) / (tw * 1.12) : (q.y - by) / tw, g + (leg ? 1.0 : 2.0));
      // 交点の継ぎ目
      m *= 1.0 - 0.35 * smoothstep(1.5 * as_px, 0.0, abs(abs(q.x - jx) - tw * 1.12)) * step(abs(q.y - by), tw);
      as_over(col, al, m, a);
      dep = mix(dep, 0.95, a);
    }
  }
  }
}

// ================= 作図線 =================
void as_lines(vec2 q, float g, float gt, inout vec3 col, inout float al){
  float amt = uAsLines * 0.01;
  float grow = as_ease((gt - 0.2) / 1.4);
  float outX = as_fx + (0.5 * resolution.x / resolution.y - as_fx) * 0.85;
  float outY = as_fy + (0.5 - as_fy) * 0.85;
  int nl = int(clamp(amt * 9.0, 0.0, 14.0) + 0.5);
  float fr = step(0.001, amt);   // 0 で枠も描かない
  for(int i = as_zero; i < nl; i++){
    vec4 h = as_h4(vec2(float(i) * 4.7 + 200.0, g * 2.3 + as_seed));
    bool hor = h.x < 0.55;
    float pos = hor ? (-as_fy + floor(h.y * (as_ny + 1.0)) * as_gc) : (-as_fx + floor(h.y * (as_nx + 1.0)) * as_gc);
    if(abs((hor ? q.y : q.x) - pos) > 0.012) continue;
    vec4 h2 = as_h4(vec2(float(i) * 1.9 + 300.0, g * 6.1 + as_seed));
    float lim = hor ? outX : outY;
    float a0 = -lim * mix(0.3, 1.0, h.z);
    float a1 = lim * mix(0.2, 1.0, h.w);
    if(h2.x < 0.5){ float tmp = a0; a0 = -a1; a1 = -tmp; }
    float a1g = mix(a0, a1, grow);
    float u = hor ? q.x : q.y, v = hor ? q.y : q.x;
    float wpx = mix(0.7, 1.5, h2.y);
    float d = abs(v - pos) - wpx * 0.5 * as_px;
    float seg = max(a0 - u, u - a1g);
    // 刻み: 端と途中に短い直交の線
    float tick = max(abs(u - a0) - 0.6 * as_px, abs(v - pos) - 0.008);
    float dd = min(max(d, seg), tick);
    if(h2.z < 0.3){ // 破線
      float dash = abs(fract(u / 0.02) - 0.5) - 0.3;
      dd = max(dd, dash * 0.02);
    }
    float a = as_cov(dd);
    if(a <= 0.0) continue;
    vec3 lc = h2.w < 0.28 ? uAsRed : vec3(0.04);
    as_over(col, al, lc, a * 0.95);
  }
  // 版面の角をずらした細い矩形の枠 2 つ
  for(int k = as_zero; k < 4; k++){
    vec4 h = as_h4(vec2(float(k) * 9.3 + 500.0, g * 1.7 + as_seed));
    vec2 cc = vec2((h.x < 0.5 ? -1.0 : 1.0) * as_fx, (h.y < 0.5 ? -1.0 : 1.0) * as_fy);
    if(k >= 2) cc = vec2(-as_fx, -as_fy) + floor(h.yx * vec2(as_nx, as_ny)) * as_gc;
    vec2 hs = vec2(as_gc * mix(2.0, 6.0, h.z), as_gc * mix(1.5, 4.0, h.w));
    vec2 c = cc + vec2(-sign(cc.x), -sign(cc.y)) * hs * 0.4;
    float d = abs(as_box(q - c, hs * vec2(1.0, grow))) - 0.5 * as_px;
    float a = as_cov(d);
    a *= fr;
    if(a > 0.0) as_over(col, al, k != 1 ? vec3(0.05) : mix(vec3(0.05), uAsRed, step(0.5, h.x)), a * 0.9);
  }
}

vec3 bg_assemblage(vec2 fc){
  float aspect = resolution.x / resolution.y;
  float zm = max(bgZoom, 0.001);
  vec2 q = ((fc - 0.5 * resolution) / zm + bgCamPx) / resolution.y;
  as_px = 1.0 / (resolution.y * zm);
  as_zero = int(step(1e30, abs(time)));
  as_seed = uAsSeed * 1.37;
  as_tm = time * 0.05 * uAsSpeed * 0.01;

  // 版面と格子
  float m = mix(0.025, 0.12, uAsMargin * 0.01);
  as_ny = 14.0;
  as_gc = (1.0 - 2.0 * m) / as_ny;
  as_fy = 0.5 * as_ny * as_gc;
  as_nx = floor((aspect - 2.0 * m * 1.25) / as_gc);
  as_fx = 0.5 * as_nx * as_gc;

  // 時計: 拍 (Drone では秒の半分)
  float bt = isFree() ? time * 0.5 : getBeat();
  float regen = floor(uAsRegen + 0.5);
  float g = 0.0, gt = 1e3;
  if(regen > 0.0){ g = floor(bt / regen); gt = bt - g * regen; }
  float kick = uAsKick * 0.01;
  float kb = isFree() ? 0.0 : exp(-fract(max(bt, 0.0)) * 5.0);
  float aud = clamp(iAudio, 0.0, 1.0);
  float glitch = uAsGlitch * 0.01;

  // グリッチ 1: 拍頭と音で行の帯が横へ升単位で裂ける (境界ごと)
  float bi = floor(bt);
  for(int k = as_zero; k < 3; k++){
    vec4 h = as_h4(vec2(float(k) * 11.0 + 700.0, bi + as_seed));
    float amt = glitch * kick * max(kb * step(h.w, 0.55), aud * 0.8);
    if(amt <= 0.02) continue;
    float y0 = -as_fy + floor(h.x * as_ny) * as_gc;
    float hh = as_gc * mix(0.25, 1.5, h.y);
    if(q.y > y0 && q.y < y0 + hh) q.x += (h.z - 0.5) * 6.0 * as_gc * amt;
  }
  // グリッチ 2: 材質の読み取りだけを縦 (ときどき横) に引き伸ばすスメア帯
  vec2 qs = q;
  int ns = int(glitch * 5.0 + 0.5);
  for(int k = as_zero; k < ns; k++){
    vec4 h = as_h4(vec2(float(k) * 3.7 + 800.0, g * 4.1 + as_seed));
    vec4 h2 = as_h4(vec2(float(k) * 5.3 + 900.0, g * 2.9 + as_seed));
    if(h2.w < 0.75){
      float x0 = -as_fx + h.x * 2.0 * as_fx, w = mix(0.004, 0.09, h.y * h.y);
      float y0 = -as_fy + h.z * as_fy * 1.6, y1 = y0 + mix(0.08, 0.5, h.w);
      if(q.x > x0 && q.x < x0 + w && q.y > y0 && q.y < y1) qs.y = y1 + (q.y - y1) * 0.015;
    }else{
      float y0 = -as_fy + h.x * 2.0 * as_fy, hh = mix(0.004, 0.03, h.y);
      float x0 = -as_fx + h.z * as_fx, x1 = x0 + mix(0.1, 0.5, h.w);
      if(q.y > y0 && q.y < y0 + hh && q.x > x0 && q.x < x1) qs.x = x0 + (q.x - x0) * 0.02;
    }
  }

  vec3 col = vec3(0.0);
  float al = 0.0, dep = 0.0;
  bool trans = gt < 2.2 && regen > 0.0;
  float glow = kick * (kb + aud * 0.6);

  // 矩形の境をまたいで続く描線 (版面全体の輪郭の線画)。fwidth を使うので分岐とループの外で計算し、あとで重ねる
  float cf = as_fbm(q * 1.3 + as_seed + vec2(0.0, as_tm * 0.5) + g * 1.7, 3) * 7.0;
  float ciso = abs(fract(cf) - 0.5) / max(fwidth(cf), 1e-4);
  float cln = (1.0 - smoothstep(0.4, 1.3, ciso)) * smoothstep(0.5, 0.72, as_vn(q * 2.2 + as_seed + g * 3.1)) * min(uAsLines * 0.01, 1.5);

  // 世代ごとに下から: 貼り替えの間は古い世代 (矩形 + 主役) を敷き、その上にいまの世代の矩形が貼られていく。
  //   ループを 2 本に分ける (矩形 → 主役)。1 本にまとめると Windows (ANGLE / D3D) のコンパイルが数倍遅くなる
  int kStart = (trans ? 0 : 1) + as_zero;
  vec4 stk[2];
  float sdp[2];
  stk[0] = vec4(0.0); stk[1] = vec4(0.0); sdp[0] = 0.0; sdp[1] = 0.0;
  for(int k = kStart; k < 2; k++){
    bool old = k == 0;
    int nh = as_find(q, g - (old ? 1.0 : 0.0), gt, bt, old);
    vec3 sc = vec3(0.0); float sa = 0.0; float sd = 0.0;
    for(int j = as_zero; j < nh; j++){
      vec4 bx = j == 0 ? as_HB[0] : as_HB[1];
      vec4 at = j == 0 ? as_HA[0] : as_HA[1];
      vec4 hi = j == 0 ? as_HI[0] : as_HI[1];
      vec3 m = as_shadeRect(qs, bx, at, hi);
      if(j == 0){ m *= 1.0 - as_sh * uAsShadow * 0.01 * 0.6; sd = 0.25 + 0.5 * hi.x / float(AS_N); }
      sc += m * hi.y * (1.0 - sa);
      sa += hi.y * (1.0 - sa);
    }
    if(old){ stk[0] = vec4(sc, sa); sdp[0] = sd; } else { stk[1] = vec4(sc, sa); sdp[1] = sd; }
  }
  for(int k = kStart; k < 2; k++){
    bool old = k == 0;
    vec4 st = old ? stk[0] : stk[1];
    col = st.rgb + col * (1.0 - st.a);
    dep = mix(dep, old ? sdp[0] : sdp[1], st.a);
    al = st.a + al * (1.0 - st.a);
    if(!old){
      // 穴 (白と黒の小さな四角)
      for(int h7 = as_zero; h7 < 7; h7++){
        vec4 h = as_h4(vec2(float(h7) * 2.9 + 600.0, g * 3.3 + as_seed));
        if(h.w > glitch * 0.8) continue;
        vec2 c = vec2(-as_fx, -as_fy) + floor(h.xy * vec2(as_nx, as_ny)) * as_gc + as_gc * 0.5;
        if(abs(q.x - c.x) > as_gc || abs(q.y - c.y) > as_gc) continue;
        vec2 hs = as_gc * vec2(mix(0.15, 0.9, h.z), mix(0.12, 0.6, fract(h.z * 7.0)));
        float a = as_cov(as_box(q - c, hs)) * step(0.4, gt);
        if(fract(h.w * 13.0) < 0.7){ col *= 1.0 - a; al *= 1.0 - a; }   // 紙が見える穴
        else as_over(col, al, vec3(0.02), a);
      }
      col = mix(col, vec3(0.05) * al, clamp(cln * 0.8, 0.0, 1.0) * step(0.001, al));
    }
    // 主役
    as_heroes(q, qs, g - (old ? 1.0 : 0.0), gt, bt, old, old ? 0.0 : glow, col, al, dep);
  }
  // 作図線
  as_lines(q, g, gt, col, al);

  // 刷りのざらつき・むら (乗算済みのまま)
  float gr = uAsGrain * 0.01;
  if(gr > 0.0 && al > 0.0){
    float n = as_h1(fc + fract(time * 3.0) * 37.0) - 0.5;
    float mura = as_fbm(q * 3.0 + as_seed, 2) - 0.5;
    col *= 1.0 + mura * 0.12 * gr;
    col += n * 0.05 * gr * al;
  }
  col = clamp(col, 0.0, 1.0);
  bgAlpha = clamp(al, 0.0, 1.0);
  vjDepth = dep * bgAlpha;
  return col;
}
