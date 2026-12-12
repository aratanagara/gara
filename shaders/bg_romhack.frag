// =====================================================
// bg_romhack  (H54)  — CD スタック(本物の 3D レイマーチ)
//   半径違いの CD(円柱)を「外周が小さいものほど高い段」に積んだ ziggurat を
//   実際に SDF レイマーチ → 段差・厚み・遮蔽が本物の立体として出る(山状)。
//   中心は1つの穴。各段の縁内側に白リング(枚数分)+ シルバー地金 + 異方性回折の虹。
//   枚数は 1〜32 枚。8 枚までは従来どおり、9 枚以上は外周の間隔と段の厚みを詰めて山の大きさを保つ。
//   裏面にも 0〜32 枚を同じ決まりで重ねられる (0 = 従来どおり平らな鏡面)。
//   Size Order OFF = 大きさに関係なく番号順に積む (上の CD が下より大きくなることもある)。
//   カメラは横スピン+縦タンブルで回転。iTime,iResolution → time,resolution。
//   cosGrad 対応 / Slot B はミス(背景)透過。helpers は rh_ で名前空間化。
// =====================================================
// @material

vec4 rh_hash4(float n){
  vec4 p = fract(vec4(n)*vec4(0.1031, 0.1030, 0.0973, 0.1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw)*p.zywx);
}
float rh_hash1(float n){ return fract(sin(n*91.345 + 7.13)*43758.5453); }

vec3 rh_hue(float t){ float h = t * 6.2831; return 0.5 + 0.5*cos(h + vec3(0.0, 0.50, 1.0)); }

// Zucconi spectral palette (Shadertoy csXSzS / alanzucconi)。物理的な虹のグラデ。
vec3 rh_bump3y(vec3 x, vec3 yoffset){ vec3 y = 1.0 - x*x; return clamp(y - yoffset, vec3(0.0), vec3(1.0)); }
vec3 rh_spectral(float x){
  x = fract(x);
  const vec3 c1 = vec3(3.54585104, 2.93225262, 2.41593945);
  const vec3 x1 = vec3(0.69549072, 0.49228336, 0.27699880);
  const vec3 y1 = vec3(0.02312639, 0.15225084, 0.52607955);
  const vec3 c2 = vec3(3.90307140, 3.21182957, 3.96587128);
  const vec3 x2 = vec3(0.11748627, 0.86755042, 0.66077860);
  const vec3 y2 = vec3(0.84897130, 0.88445281, 0.73949448);
  return rh_bump3y(c1*(x - x1), y1) + rh_bump3y(c2*(x - x2), y2);
}

// 異方性回折スペクトル
vec3 rh_diffract(float d){
  vec3 c1 = 0.5 + 0.5*cos(6.2831*(fract(d)         + vec3(0.0, 0.33, 0.67)));
  vec3 c2 = 0.5 + 0.5*cos(6.2831*(fract(d*2.0+0.2) + vec3(0.0, 0.33, 0.67)));
  return c1 + 0.35*c2;
}

const int   RH_RINGS = 32;         // CD の最大枚数(配列の容量。実際の枚数は uCdCount)
const float RH_BASE_N = 8.0;       // 外周の間隔・段の厚みの基準枚数(これ以下は従来の配置、超えると詰める)
const float RH_HUB   = 2.0/3.0;    // 白域スケール
const float RH_HOLE  = 0.087;      // スピンドル穴
#define RH_T (0.015 * (uStep / 100.0))      // 1枚の厚み(段の高さ=CD くらい薄く)
const float RH_RDISC = 0.95;       // 円盤半径(ワールド)
float rh_maxR = 1.0;               // いちばん大きい CD の外周 (正規化 0..1、フレーム毎に算出)
float rh_R[RH_RINGS];              // 各 CD の外周(ワールド半径, フレーム毎に算出)
float rh_H[RH_RINGS];              // 各 CD のスタック上面 z (= rank * RH_T)
float rh_Rb[RH_RINGS];             // 裏面の CD の外周
float rh_Hb[RH_RINGS];             // 裏面の CD の下面の深さ (z = -rh_Hb)

// @param uStep    30..300 = 100.0 @desc 段の高さ。CD 1 枚の厚み
// @param uMotion  0..300 = 100.0 @when uSizeLock < 0.5 @desc 各段の外周が伸び縮みする振幅。0 で動かず、いちばん広がった大きさで止まる
// @param uThick   20..300 = 100.0 @desc 段の縁の黒い線の太さ
// @param uScale 50..150 = 100.0 @when uSizeLock < 0.5 @desc 物体全体の大きさ
// @param uAngle -180..180 = 0.0 @desc 横回転の向き (度)
// @param uTilt -90..90 = 0.0 @desc 縦の傾き・仰角 (度)
// @param uSteps 30..64 = 64.0 @desc レイマーチのステップ数。下げると軽いが遠景や細部が欠ける
// @param uCdCount 1..32 = 8 @desc 積む CD の枚数 (整数に丸める)
// @param uBackCount 0..32 = 0 @desc 裏面に重ねる CD の枚数。0 で平らな鏡面
// @param uSizeOrder bool = true @desc ON で小さい CD ほど上に積む。OFF で乱数の順に積み、上が大きくなることもある
// @param uSizeLock bool = false @desc ON で大きさを固定する。外周の伸び縮みを止めていちばん広がった大きさにし (Motion 0 と同じ)、全体の大きさを既定 (100) にする。音や Drive で Scale / Motion が動いても大きさは変わらない
// @param uProfile 30..300 = 100 @desc 山の断面の曲がり。100 で直線、小さいと下が急で上が平ら、大きいと逆
// @param uSeed 0..99 = 0 @desc 各段の伸び縮みの乱数の種。変えると動きの組み合わせが変わる (整数に丸める)
// @param uHoleSize 40..500 = 100 @desc 中心のスピンドル穴の大きさ
// @param uTaper 30..120 = 100 @desc 外周の段差の付き方。小さいと段が詰まる
// @param uClearSize 0..200 = 100 @desc 中央の透明なガラス領域の大きさ
// @param uOval 70..140 = 100 @desc 円盤の縦横比。大きいと縦長
// @param uFanCount 1..12 = 4 @desc 裏面の回折の扇状の筋の本数 (整数に丸める)
// @param uRainbowCycles 1..8 = 3 @desc 裏面の虹が円周を巡る回数 (整数に丸める)
// @param uRainbowAmt 0..300 = 100 @desc 裏面の虹の鮮やかさ
// @param uBandCount 1..8 = 3 @desc 裏面のシルバーと虹の帯の本数 (整数に丸める)
// @param uCamDist 80..130 = 100 @desc カメラの距離。小さいと寄る
// @param uFocal 60..160 = 100 @desc レンズの焦点距離。小さいと広角
// @param uEase 0..300 = 100 @desc 回転の緩急の振れ幅。0 で一定速度
// @param uLightSpin -180..180 = 0 @desc 移動する光源位置の回転 (度)。虹の掃引と反射の向きが変わる
// @param uHorizonGlow 0..200 = 100 @desc 環境の地平線のグローの強さ
// @param uBackReflect 20..110 = 100 @desc 裏面の鏡の映り込みの強さ。下げると下地の虹が見える
// @param uBandBlend 0..200 = 100 @desc 鏡像に乗るシルバーと虹の帯の濃さ
// @param uRainbowTwist -300..300 = 0 @desc 虹が中心から外へ巡る量。渦巻きになる
// @param uBandPhase -180..180 = 0 @desc シルバーと虹の帯の位相のずれ (度)
// @param uDiffract 0..300 = 100 @desc 裏面の回折の虹の強さ
// @param uVignette 0..150 = 0 @desc 画面の周辺を暗くする量
// @param uTopTint color = #ffffff @desc CD 天面の白に掛ける色
// @param uBackTint color = #ffffff @desc 裏面のシルバーと虹の帯に掛ける色
// @param uHighlightTint color = #ffffff @desc 鏡面ハイライトに掛ける色
// @param uGlassTint color = #ffffff @desc 中央のガラスの色に掛ける色
uniform float uStep; // 段の高さ (CD 1 枚の厚み) (%)
uniform float uMotion; // 各段の伸び縮みの振幅 (%)
uniform float uThick; // 段の縁の黒線の太さ (%)
uniform float uScale; // 物体全体の大きさ (%)
uniform float uAngle; // 向き (度。固定角でずらす)
uniform float uTilt; // 縦の傾き・仰角 (度。固定角でずらす)
uniform float uSteps; // レイマーチのステップ数 (下げると軽く、遠景や細部が欠ける)
uniform float uCdCount; // 積む CD の枚数 (8 枚までは外周の大きいものから消える。9 枚以上は間隔と厚みを詰めて山の大きさを保つ)
uniform float uBackCount; // 裏面に重ねる CD の枚数 (0 = 平らな鏡面。表と同じく 9 枚以上は間隔と厚みを詰める)
uniform float uSizeLock; // ON = 大きさ固定 (伸び縮みなし・Scale は既定 100)
uniform float uSizeOrder; // ON = 小さい CD ほど上 (上が下より大きくならない) / OFF = 番号順に積む (上が下より大きくなることもある)
uniform float uProfile; // 山の断面の曲がり (%)。100 で直線、小さいと下が急で上が平ら、大きいと下が平らで上が急
uniform float uSeed; // 各段の伸び縮みの乱数の種。値を変えると動きの組み合わせが変わる
uniform float uHoleSize; // 中心のスピンドル穴の大きさ (%)
uniform float uTaper; // 外周の大きさの段差の付き方 (%)。小さいと段が詰まる
uniform float uClearSize; // 中央の透明なガラス領域の大きさ (%)
uniform float uOval; // 円盤の縦横比 (%)。1 より大きいと縦長
uniform float uFanCount; // 回折の扇状の筋の本数
uniform float uRainbowCycles; // 裏面の虹が円周を巡る回数
uniform float uRainbowAmt; // 裏面の虹の鮮やかさ (%)
uniform float uBandCount; // 裏面のシルバーと虹の帯の本数
uniform float uCamDist; // カメラの距離 (%)。小さいと寄る
uniform float uFocal; // レンズの焦点距離 (%)。小さいと広角
uniform float uEase; // 回転の緩急の振れ幅 (%)。0 で一定速度
uniform float uLightSpin; // 移動する光源の位置の回転 (度)。虹の掃引と反射の向きが変わる
uniform float uHorizonGlow; // 環境の地平線のグローの強さ (%)
uniform float uBackReflect; // 裏面の鏡の映り込みの強さ (%)。下げると下地の虹が見える
uniform float uBandBlend; // 鏡像に乗るシルバーと虹の帯の濃さ (%)
uniform float uRainbowTwist; // 虹が中心から外へ巡る量 (%)。渦巻きになる
uniform float uBandPhase; // シルバーと虹の帯の位相のずれ (度)
uniform float uDiffract; // 裏面の回折の虹の強さ (%)
uniform float uVignette; // 画面の周辺を暗くする量 (%)
uniform vec3 uTopTint; // CD 天面の白にかけるティント。既定は白で変化なし
uniform vec3 uBackTint; // 裏面のシルバーと虹の帯にかけるティント。既定は白で変化なし
uniform vec3 uHighlightTint; // 鏡面ハイライトにかけるティント。既定は白で変化なし
uniform vec3 uGlassTint; // 中央のガラスの色にかけるティント。既定は白で変化なし

float rh_scale(){ return uSizeLock > 0.5 ? 1.0 : uScale / 100.0; }   // 物体全体の大きさ (サイズ固定中は既定)
// 穴と透明部 (穴 + 中央のガラスの帯) の半径 (正規化)。いちばん大きい CD を覆い切らないように上限を設ける
//   (Hole Size を大きくし、CD が少ない・伸び縮みを止めた (Motion 0 / Size Lock) ときに、円盤が丸ごと透明になって何も見えなくなっていた)
float rh_holeN(){ return min(RH_HOLE * RH_HUB * (uHoleSize / 100.0), 0.55 * rh_maxR); }
float rh_dataN(){ return min(rh_holeN() + (0.34 - RH_HOLE) * RH_HUB * (uClearSize / 100.0), 0.8 * rh_maxR); }
int rh_count(){ return int(clamp(uCdCount + 0.5, 1.0, float(RH_RINGS))); }
int rh_countB(){ return int(clamp(uBackCount + 0.5, 0.0, float(RH_RINGS))); }

// CD k の外周(正規化 0..1)。時間で伸縮 → 段の大きさが動く。n = その面の枚数 / so = 乱数のずらし (裏面は別の動き)
float rh_outer(int k, int n, float so){
  float fk = float(k);
  vec4 h = rh_hash4(fk + 5.0 + floor(uSeed + 0.5)*37.0 + so);
  float span    = 1.0 - 0.34*RH_HUB;
  float baseOut = 0.34*RH_HUB + span * (0.20 + 0.80*(uTaper / 100.0)*(fk + 0.5)/max(float(n), RH_BASE_N));
  // Motion 0 (とサイズ固定) は、Motion 100 で動いたときに届く最大の大きさで止める。0〜100 は止まる位置から伸び縮みへ連続でつなぎ、100 以上は従来どおり
  float m       = uSizeLock > 0.5 ? 0.0 : uMotion / 100.0;
  float amp1    = (0.10 + 0.24*h.x) * span;                    // Motion 100 の振幅
  float amp     = amp1 * m;
  float center  = baseOut + 1.5*amp1*max(0.0, 1.0 - m);        // 2 つの sin の和の最大 = 1.5 × 振幅
  float rate    = 0.15 + 0.75*h.y;
  float phase   = h.z * 6.2831;
  float rOut = center + amp*sin(time*rate + phase) + 0.5*amp*sin(time*rate*0.43 + phase*1.7);
  return clamp(rOut, 0.30, 1.0);
}

// Size Order OFF のときの積む順の鍵 (CD ごとの乱数。番号が同じでも裏面は別の並び)
float rh_ord(int k, float so){ return rh_hash1(float(k) * 7.31 + floor(uSeed + 0.5) * 13.7 + so) + float(k) * 1e-4; }

// capped cylinder SDF (軸=z, z∈[0,Hc], 半径 R)
float rh_cyl(vec3 p, float R, float Hc){
  vec2 d = vec2(length(p.xy) - R, abs(p.z - Hc*0.5) - Hc*0.5);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}
// ziggurat SDF: 半径違いの円柱(CD)を rank 高さで積む + 中心穴をくり抜く
float rh_zig(vec3 p){
  float sc = rh_scale();
  p /= sc;
  float ky = uOval / 100.0;
  if(ky != 1.0){ p.y *= ky; }
  float d = 1e9;
  int ncd = rh_count();            // ループ上限を uniform 依存にして ANGLE の強制展開 (TDR) を避ける
  for(int i = 0; i < ncd; i++) d = min(d, rh_cyl(p, rh_R[i], rh_H[i]));
  int nb = rh_countB();            // 裏面の段: 表を z = 0 で裏返した向きに積む
  vec3 pb = vec3(p.xy, -p.z);
  for(int i = 0; i < nb; i++) d = min(d, rh_cyl(pb, rh_Rb[i], rh_Hb[i]));
  float hole = length(p.xy) - rh_holeN() * RH_RDISC;   // 無限縦シリンダ
  if(ky > 1.0){ return max(d, -hole) * sc / ky; }
  return max(d, -hole) * sc;                                   // 穴をくり抜く
}
vec3 rh_zigN(vec3 p){
  vec2 e = vec2(0.0016, 0.0);
  return normalize(vec3(
    rh_zig(p+e.xyy) - rh_zig(p-e.xyy),
    rh_zig(p+e.yxy) - rh_zig(p-e.yxy),
    rh_zig(p+e.yyx) - rh_zig(p-e.yyx)));
}

// 疑似環境(クローム反射用)
vec3 rh_env(vec3 rd){
  float hgt = rd.y;
  vec3 sky    = vec3(1.05, 1.12, 1.28);                  // 明るい空(鏡像を強烈に)
  vec3 ground = vec3(0.08, 0.07, 0.11);                  // 暗い地面(高コントラスト=鏡らしさ)
  vec3 env = mix(ground, sky, smoothstep(-0.30, 0.30, hgt));
  env += vec3(0.35) * (uHorizonGlow / 100.0) * exp(-12.0*hgt*hgt);                // 地平線グロー
  vec3 L1 = normalize(vec3(cos(time*0.13), 0.55, sin(time*0.13)));
  float s1 = max(dot(rd, L1), 0.0);
  env += vec3(2.4, 2.2, 1.9) * pow(s1, 40.0);            // 強い太陽グレア
  env += vec3(0.6) * pow(s1, 6.0);
  env += vec3(3.2) * pow(s1, 280.0);                     // 鋭いホットコア(鏡面のギラり)
  vec3 L2 = normalize(vec3(cos(time*0.21+2.1), -0.30, sin(time*0.21+2.1)));
  float s2 = max(dot(rd, L2), 0.0);
  env += vec3(0.5, 0.7, 1.1) * pow(s2, 18.0);
  env += vec3(2.0) * pow(s2, 220.0);                     // もう一つの鏡面グリント
  return env;
}

vec3 bg_romhack(vec2 fc){
  vec2 I  = (fc - resolution*0.5) / max(bgZoom, 0.001) + resolution*0.5 + bgCamPx;
  vec2 sc = (2.0*I - resolution.xy) / resolution.y;

  // カメラ回転(横スピン + 縦タンブル)
  // 回転: 2倍速 + イージングで緩急(時間を sin で歪め、角速度を速→遅に変動)
  float baseY = time*0.8;                              // 横回転(2倍速)
  float baseX = time*0.46;                             // 縦回転(2倍速)
  float aY = baseY + 0.9*(uEase / 100.0)*sin(baseY*0.5) + radians(uAngle);               // 緩急(イージング)
  float aX = baseX + 0.6*(uEase / 100.0)*sin(baseX*0.6 + 1.3) + radians(uTilt);
  vec3 cro = vec3(0.0, 0.0, 5.0 * (uCamDist / 100.0));
  vec3 crd = normalize(vec3(sc, -5.0 * (uFocal / 100.0)));
  float rcx = cos(aX), rsx = sin(aX);
  cro = vec3(cro.x, rcx*cro.y - rsx*cro.z, rsx*cro.y + rcx*cro.z);
  crd = vec3(crd.x, rcx*crd.y - rsx*crd.z, rsx*crd.y + rcx*crd.z);
  float rcy = cos(aY), rsy = sin(aY);
  cro = vec3(rcy*cro.x + rsy*cro.z, cro.y, -rsy*cro.x + rcy*cro.z);
  crd = vec3(rcy*crd.x + rsy*crd.z, crd.y, -rsy*crd.x + rcy*crd.z);

  // 各 CD の外周(ワールド)と rank 高さ → ziggurat を組む(外周が小=高い段)
  int ncd = rh_count();
  float ncf = float(ncd);
  float tz = RH_T * RH_BASE_N / max(ncf, RH_BASE_N);   // 9 枚以上は 1 枚の厚みを詰めて山の高さを保つ
  for(int i = 0; i < ncd; i++) rh_R[i] = rh_outer(i, ncd, 0.0) * RH_RDISC;
  for(int i = 0; i < ncd; i++){
    float rank = 1.0;                // ON = 大きいものほど下 / OFF = 乱数の順 (大きさと無関係に積む。uSeed で並びが変わる)
    for(int j = 0; j < ncd; j++){ if(uSizeOrder > 0.5 ? rh_R[j] > rh_R[i] : rh_ord(j, 0.0) > rh_ord(i, 0.0)) rank += 1.0; }
    rh_H[i] = (uProfile != 100.0) ? ncf * tz * pow(rank / ncf, uProfile / 100.0) : rank * tz;
  }
  int nb = rh_countB();
  float nbf = float(nb);
  float tzb = RH_T * RH_BASE_N / max(nbf, RH_BASE_N);
  for(int i = 0; i < nb; i++) rh_Rb[i] = rh_outer(i, nb, 101.0) * RH_RDISC;
  rh_maxR = 0.0;
  for(int i = 0; i < ncd; i++) rh_maxR = max(rh_maxR, rh_R[i] / RH_RDISC);
  for(int i = 0; i < nb; i++) rh_maxR = max(rh_maxR, rh_Rb[i] / RH_RDISC);
  for(int i = 0; i < nb; i++){
    float rank = 1.0;
    for(int j = 0; j < nb; j++){ if(uSizeOrder > 0.5 ? rh_Rb[j] > rh_Rb[i] : rh_ord(j, 101.0) > rh_ord(i, 101.0)) rank += 1.0; }
    rh_Hb[i] = (uProfile != 100.0) ? nbf * tzb * pow(rank / nbf, uProfile / 100.0) : rank * tzb;
  }

  // レイマーチ
  float t = 0.0; bool hit = false; vec3 p = cro;
  for(int s = 0; s < 64; s++){
    if(s >= int(uSteps + 0.5)) break;
    p = cro + crd*t;
    float d = rh_zig(p);
    if(d < 0.0009){ hit = true; break; }
    t += d;
    if(t > 12.0) break;
  }
  if(!hit){ bgAlpha = 0.0; return vec3(0.0); }

  { float rhR = rh_scale(); vjDepth = clamp(1.0 - (t - (length(cro) - rhR)) / (2.0 * rhR), 0.0, 1.0); }   // 深度 (円盤の手前 1 → 奥 0)。折り系・3D FX が紙をこれで持ち上げる
  vec3 nor = rh_zigN(p);
  vec2  po  = p.xy / rh_scale();
  if(uOval != 100.0){ po.y *= uOval / 100.0; }
  float r   = length(po);
  float rn  = r / RH_RDISC;
  float ang = atan(po.y, po.x);
  vec2  rdir = (r > 1e-4) ? po/r : vec2(1.0, 0.0);
  float rData = rh_dataN();   // 透明部は穴の外側の帯 (穴を大きくしても残る。既定の穴では従来と同じ)

  float topFace  = smoothstep(0.25, 0.75, nor.z);          // 上面(段の天面)
  float sideFace = smoothstep(0.5, 0.15, nor.z);           // 側面(段の厚み=縦壁)
  float backSide = step(nor.z, -0.25);                     // 下面=ラベル

  // ── 移動するライト(ハイライト + グラデの掃引に使う) ──
  float lt = time*0.35;
  float lseg = floor(lt);
  float lf = smoothstep(0.0, 1.0, fract(lt));
  vec2 lp = mix(rh_hash4(lseg+1.0).xy, rh_hash4(lseg+2.0).xy, lf)*2.0 - 1.0;  // -1..1 を補間
  if(uLightSpin != 0.0){ float lsa = radians(uLightSpin); lp = mat2(cos(lsa), -sin(lsa), sin(lsa), cos(lsa)) * lp; }
  vec3 Lw = normalize(vec3(lp*1.3, 0.9));
  float lAng = atan(Lw.y, Lw.x);                            // 光源の角度

  // ── シルバー地金(バックの虹グラデのベース) ──
  vec3 silver = vec3(0.80);                                // 明るい金属シルバー

  // 放射状: シルバー帯3 + 虹帯3 を sin で滑らかに繋ぐ。光源に連動して掃引・回転する。
  vec3 bandCol = silver;
  {
    float a   = ang/6.2831853 + 0.5;                        // 0..1 周回
    float lit = 0.5 + 0.5*dot(rdir, Lw.xy);                 // 光源を向く側で虹が強く出る
    float hue = a*floor(uRainbowCycles + 0.5) + lAng*0.6 - time*0.05 + rn*uRainbowTwist/100.0;               // 光源角で虹を掃引(継ぎ目なし)
    vec3 rainbow = rh_spectral(hue);
    rainbow = mix(rainbow, vec3(1.0), 0.08);
    vec3 gradCol = silver + (rainbow - 0.5) * (0.35 + 0.40*lit) * (uRainbowAmt / 100.0);  // シルバーに虹を加減算(明るさ維持・光源側ほど鮮やか)
    float blend = 0.5 + 0.5*sin(a*6.2831853*floor(uBandCount + 0.5) + lAng*1.2 - time*0.3 + radians(uBandPhase));  // 帯も光源で回転
    bandCol = mix(silver, gradCol, blend) * uBackTint;                  // シルバー⇄虹 を滑らかに繋ぐ
  }
  // ── フロント(山側)= CD-R のような白 / バック(平らな面)= 高品質の放射状虹グラデ ──
  vec3 frontAlbedo = (vec3(0.88) + 0.04*pow(abs(rdir.y), 3.0)) * uTopTint;  // CD-R の白い天面
  vec3 albedo = mix(frontAlbedo, bandCol, backSide);          // 裏=シルバー/虹の滑らかなグラデ

  // 各段の縁の黒ボンディング線(フロントの段の区切り)
  float bond = 0.0;
  for(int i = 0; i < ncd; i++){
    float edge = rh_R[i] / RH_RDISC;
    bond = max(bond, smoothstep(0.009 * (uThick / 100.0), 0.0, abs(rn - (edge - 0.010))));
  }
  albedo = mix(albedo, vec3(0.08), bond * topFace * (1.0 - backSide));

  // ── ライティング(本物の法線) ──
  vec3 V = normalize(cro - p);
  float dif = 0.45 + 0.60*max(dot(nor, Lw), 0.0);             // 明るめ
  vec3 Rfl = reflect(-V, nor);
  vec3 env = rh_env(Rfl);
  float fres = pow(1.0 - max(dot(nor, V), 0.0), 3.0);
  vec3 Hh = normalize(Lw + V);
  float spec = pow(max(dot(nor, Hh), 0.0), 44.0);

  // ── 異方性回折の虹(裏の虹面に重ねる) ──
  float rd = clamp((rn - rData)/max(1.0 - rData, 1e-4), 0.0, 1.0);
  vec2 tang = vec2(-rdir.y, rdir.x);
  vec2 Lxy = normalize(Lw.xy + 1e-4);
  float grooveDensity = 24.0 + 70.0*rd;
  vec3 spectrum = rh_diffract(ang*0.5 + dot(Lxy, tang)*2.5 + rd*grooveDensity*0.16);
  spectrum = mix(spectrum, vec3(1.0), 0.25);
  float aniso = pow(abs(dot(tang, vec2(-Lxy.y, Lxy.x))), 1.5);
  float fan = smoothstep(0.45, 1.0, 0.5 + 0.5*sin(ang*floor(uFanCount + 0.5) + rn*8.0));
  float NdotH = max(dot(nor, Hh), 0.0);
  float diffAmt = aniso * fan * smoothstep(0.0, 0.1, rn) * (0.4 + 0.9*pow(NdotH, 4.0)) * backSide;

  vec3 color = albedo * dif;
  vec3 envSilver = env * vec3(0.97, 0.98, 1.0);                // 反射環境を僅かにシルバー寄りに
  // 裏面は CD の鏡面: 環境をほぼ完全反射(やりすぎなくらい)。グラデは反射像に薄く乗せる。
  float reflAmt = mix(0.34 + 0.42*fres, 0.94 + 0.06*fres, backSide);
  if(uBackReflect != 100.0){ reflAmt = mix(0.34 + 0.42*fres, 0.94 * (uBackReflect / 100.0) + 0.06*fres, backSide); }   // 裏=ほぼ完全な鏡
  vec3 reflCol  = envSilver * mix(vec3(1.0), bandCol*1.45, 0.45*(uBandBlend / 100.0)*backSide);  // 鏡像に虹/シルバーを乗せる
  color = mix(color, reflCol, reflAmt);
  color += spectrum * diffAmt * 0.16 * (uDiffract / 100.0);                           // 裏の異方性虹
  color += vec3(0.9, 0.93, 1.0) * uHighlightTint * spec * mix(1.5, 2.2, backSide); // 裏は強いハイライト(クロームのギラつき)
  // ── CD 的な強烈な反射の筋(円周溝に直交する異方性ハイライト=放射状に走る鏡面筋) ──
  vec3 Tn = normalize(vec3(tang, 0.0001));
  float aniH = dot(Tn, Hh);
  float streak = pow(clamp(1.0 - aniH*aniH, 0.0, 1.0), 70.0);   // 鋭い放射状の筋
  float streakLobe = pow(max(dot(nor, Hh), 0.0), 2.5);          // ライト側に限定
  color += vec3(1.0, 1.0, 1.05) * streak * streakLobe * 5.0 * backSide;  // 強烈に反射する筋
  color *= mix(1.0, 0.6, sideFace);                            // 段の側面(厚み)を暗く=立体
  color = clamp(color * 1.12, 0.0, 1.0);                       // 全体を明るく

  if(abs(uCosGrad) > 0.0001){
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    vec3 graded = cosGradColor(lum) * (0.2 + 1.2*lum);
    graded += vec3(0.7) * spec * 0.6;
    graded = mix(graded, vec3(1.0), spec*0.4);
    color = mix(color, clamp(graded, 0.0, 1.0), abs(uCosGrad));
  }

  // ── 中央のクリア領域 = 透明なポリカーボネート: 下が透け、プラスチックの反射だけが乗る ──
  //   フレネル (正面は 4%、斜めほど強く映る) + 鋭い白いハイライト + 成形の同心円
  //   (スタッキングリング・データ面の縁の銀・細かな波紋)。不透明度は反射の強さに合わせる。
  float clearMask = clamp(smoothstep(rData+0.02, rData-0.02, rn), 0.0, 1.0);
  {
    float NdV = max(dot(nor, V), 0.0);
    float Fp = 0.06 + 0.94 * pow(1.0 - NdV, 5.0);                        // ポリカーボネートのフレネル (正面でも少し映る)
    float NdH = max(dot(nor, Hh), 0.0);
    float sp = pow(NdH, 220.0) * 3.0 + pow(NdH, 30.0) * 0.45 + pow(NdH, 6.0) * 0.12;   // 鋭いハイライト + 柔らかい艶 + 広い照り
    float hole = rh_holeN();
    float lit  = 0.35 + 0.65 * max(dot(rdir, normalize(Lw.xy + 1e-4)), 0.0);   // 光源側ほど縁が光る
    float aa   = 0.004 + 0.5 * fwidth(rn);
    float stackR = mix(hole, rData, 0.62);                               // スタッキングリング (盛り上がった細い輪)
    float ridge  = smoothstep(aa * 2.0, 0.0, abs(rn - stackR)) + 0.5 * smoothstep(aa * 2.0, 0.0, abs(rn - stackR - 0.012));
    float rim    = smoothstep(aa * 1.5, 0.0, abs(rn - rData));            // データ面 (銀) の縁
    float holeEdge = smoothstep(aa * 2.0, 0.0, abs(rn - hole - 0.006));   // 穴の縁の面取り
    float ripple = (0.5 + 0.5 * sin(rn * 900.0)) * 0.06;                 // 成形の細かな同心円
    vec3 tint = uGlassTint * vec3(0.92, 0.96, 1.0);
    vec3 refl = envSilver * Fp * tint;
    vec3 plastic = vec3(0.02, 0.025, 0.035) * tint                      // 透過の地 (ほぼ黒 = 背景が透ける)
                 + refl
                 + vec3(1.0) * uHighlightTint * sp
                 + vec3(0.85, 0.9, 1.0) * (ridge * 0.55 + holeEdge * 0.4) * lit * (0.35 + Fp)
                 + vec3(0.9) * rim * (0.5 + 0.5 * lit)
                 + envSilver * ripple * Fp;
    plastic = clamp(plastic, 0.0, 1.0);
    color = mix(color, plastic, clearMask);
    float op = clamp(0.12 + dot(plastic, vec3(0.299, 0.587, 0.114)) * 1.1, 0.0, 1.0);   // 反射の明るい所だけ不透明に
    bgAlpha = mix(1.0, op, clearMask);
  }
  // Material-only begin
  if(uMat > 0.0 && uMatAmt > 0.0){
    // The camera orbits the stationary stack; undo only the SDF scale/oval.
    float ms = rh_scale(), ky = uOval / 100.0;
    vec3 mp = vec3(po, p.z / ms);
    mat3 nm = mat3(1.0 / ms, 0.0, 0.0, 0.0, ky / ms, 0.0, 0.0, 0.0, 1.0 / ms);
    vec3 ln = normalize(nor * vec3(ms, ms / ky, ms));
    color = vjMaterial(color, mp, nor, V, ln, nm);
  }
  // Material-only end
  if(uVignette != 0.0){ vec2 vq = (fc - 0.5 * resolution.xy) / resolution.y; color *= 1.0 - clamp(uVignette / 100.0, 0.0, 1.5) * smoothstep(0.25, 0.95, length(vq)); }
  return color;
}
