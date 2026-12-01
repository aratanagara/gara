// =====================================================
// bg_kandinsky (Kandinsky — Composition)
//   点・線・面が生まれ、構成に組み上がり、運動しては消えていく。
//   バウハウス期のカンディンスキー (Composition VIII) を、ロシア構成主義の「構成」として組む。
//   ■ 骨格: 画面を斜めに貫く主軸と、それに交わる対軸。交点が焦点。
//       主軸の一端に光輪を重ねた大円、反対側から大円を指す大きな楔、2 本の軸線 (枠 0〜3 が主役)。
//       骨格は種で決まり、周期ごとに回る (uKdTurn = 積み重なる回転 / uKdSpin = ゆらぎ)。要素は骨格に乗ったまま一緒に回る。
//   ■ 配置: 残りの枠は軸の座標で置く (uKdOrder)。軸の上に乗る / 軸に接して座る / 軸に平行・直角に向く。
//       楔は焦点を指し、扇は軸の上の一点から開き、円弧は大円を囲む軌道になる。
//       大きさは少数の中くらいと多数の小さな要素 (階層)。軸から外れた所は余白として残る。
//   ■ 形: 面 = 光輪と輪郭の円 / 同心円 / 鋭い楔 (塗り・輪郭だけ) / 四角 / 傾いた格子・市松 / 半円 / 虹の弧
//         線 = 貫く直線 / 鋭角の折れ線 / 扇 / 平行線の束 / 円弧 / ふくらむ曲線 / 目盛りつきの線
//         点 = 点 / 輪つきの点 / 小さな輪 / 点線 / 点の群れ
//   ■ 色: 形と色の対応 (円=青・楔=黄・四角=赤, uKdAccord)。面は透ける絵具で、重なりは掛け合わせた別の色になる
//         (uKdOverlap)。地は紙の上に水色・黄・桃の淡いにじみ (uKdWash)。線はほぼ墨。
//   ■ 群れ (uKdFlock): 要素は鳥やイワシの群れのように軸を「向き」として共有する。
//       骨格は周期 (uKdLife 拍) ごとにいっせいに向きを変え、焦点から遠い要素ほど遅れてついてくる (列がしなる)。
//       軸に沿ってうねりが走り、要素は流れの向きに首を振る。密度は集まっては散る。構成に従わない要素がはぐれ者。
//   ■ 運動: 要素は群れの流れに沿って滑り込んで組み上がり、同じ向きへ抜けて消える (uKdMotion)。
//         線は一端から描かれ同じ向きに消える。動きは 1・2・4 拍の刻みで進む (uKdRhythm)。円は拍で脈打つ。
//   beat モードは拍頭で生まれ、拍ごとに押し出されて動く。drone は一定の速さ。
//   uKdScale で構成ごと拡大・縮小、uKdZoomMove で焦点へゆっくり寄っては引く。bgZoom・bgCamPx でズーム/パン。ヘルパは kd_ で名前空間化。
// =====================================================

// Style 以外の欄 (Layout〜Color) は全 Style で共通の値。最後の Per Style 欄だけ、Style ごとに値を控える (Original と Composition VIII だけが使う項目)
// @group Style
// @param uKdStyle   0..4     = 0.0 @options Original|Composition VIII|Several Circles|Transverse Line|Composition II @desc 作品の構成
// @group Layout
// @param uKdSeed    0..100   = 0.0 @desc 乱数の種。値を変えると別の構成になる
// @param uKdReseed  0..32    = 0.0 @desc N 拍ごとに乱数の種を引き直して別の構成へ切り替える。0 で切り替えなし
// @param uKdCount   6..80    = 30.0 @desc 要素の数 (枠の数)。多いほど賑やかで重くなる。先頭 4 枠は主役 (大円・大きな楔・軸線 2 本)
// @param uKdGreat   0..250   = 100.0 @desc 大円と大きな楔の大きさ (%)。0 で両方なし
// @param uKdAxis    0..300   = 100.0 @desc 主軸・対軸の線の太さ (%)。0 で軸線なし (配置の骨格は残る)
// @param uKdScale   20..500  = 100.0 @desc 構成の拡大率 (%)。画面中央を中心に線の太さごと拡大・縮小。引くと軸が伸びる
// @param uKdZoomMove 0..100  = 0.0 @desc 焦点へゆっくり寄っては引くズームの深さ (%)。32 拍で一往復
// @group Elements
// @param uKdRest    0..90    = 15.0 @desc 休む周期の割合 (%)。上げるほど画面に空きが増える。主役は休まない
// @param uKdSize    30..300  = 100.0 @desc 要素の大きさ (%)
// @param uKdThick   20..300  = 100.0 @desc 線の太さ (%)
// @param uKdAccord  0..100   = 70.0 @desc 形と色の対応 (%)。円は青・楔は黄・四角は赤になる割合
// @group Motion
// @param uKdLife    2..32    = 8.0 @desc 要素の寿命 (拍)。骨格が向きを変える周期も兼ねる。主役は 3 倍
// @param uKdDraw    0..100   = 40.0 @desc 寿命のうち組み上がる・消えるのにかける割合 (%)。0 で一瞬で出て一瞬で消える
// @param uKdPop     0..100   = 60.0 @desc 現れるときに行き過ぎて弾んで戻る量 (%)。0 でなめらかに膨らむだけ
// @param uKdMotion  0..300   = 100.0 @desc 流れに沿って滑り込む・抜けていく距離 (%)
// @param uKdSpin    0..300   = 100.0 @desc 構成全体の向きのゆらぎと、円弧・扇の回る速さ (%)
// @param uKdSizeVar 0..100   = 50.0 @desc 構成が替わるたびに大きさ・変形が変わる幅 (%)。0 で一定
// @param uKdSpeed   10..300  = 100.0 @desc 全体の動きの速さ (%)
// @param uKdKick    0..200   = 100.0 @desc 拍の効き (%)。拍頭の押し出しと円の脈動
// @group Surface
// @param uKdOverlap 0..100   = 75.0 @desc 面が重なったところの色の変わり方 (%)。0 で上の面がそのまま覆う
// @param uKdHalo    0..200   = 100.0 @desc 円のまわりの光輪の強さ (%)
// @param uKdWash    0..200   = 100.0 @desc 地の淡い色のにじみ (水色・黄・桃) の濃さ (%)
// @param uKdGrain   0..100   = 30.0 @desc 紙と絵具のムラ (%)
// @param uKdNoise   0..100   = 0.0 @desc 絵具の粒立ち (%)。細かな粒の明暗を面に掛ける
// @param uKdClear   0..100   = 0.0 @desc 地を透過する量 (%)。Slot B で下の絵に点・線・面だけを重ねる
// @group Color
// @param uKdPaper   color = #ece2cb @desc 地 (紙) の色
// @param uKdInk     color = #161412 @desc 墨の色。線・点・輪郭に使う
// @param uKdRed     color = #c5362b @desc 赤の絵具の色
// @param uKdBlue    color = #27468f @desc 青の絵具の色
// @param uKdYellow  color = #ecc132 @desc 黄の絵具の色
// @param uKdViolet  color = #64407f @desc 紫の絵具の色
// @param uKdPink    color = #dc93a0 @desc 桃の絵具の色。地のにじみにも使う
// @param uKdSky     color = #86b5cc @desc 水色の絵具の色。地のにじみにも使う
// @param uKdGreen   color = #4d8a66 @desc 緑の絵具の色
// @group Per Style
// @param uKdOrder   0..100   = 85.0 @desc 軸に従って並ぶ要素の割合 (%)。残りは軸と無関係に散る
// @param uKdPlanes  0..100   = 50.0 @desc 面 (円・楔・四角など) の出やすさの重み。線・点との比で決まる
// @param uKdLines   0..100   = 60.0 @desc 線 (直線・折れ線・扇など) の出やすさの重み。面・点との比で決まる
// @param uKdPoints  0..100   = 35.0 @desc 点 (点・輪つき・点線など) の出やすさの重み。面・線との比で決まる
// @param uKdJump    0..100   = 30.0 @desc 要素の大きさのジャンプ率 (%)。上げると大小の差が開く。主役は対象外
// @param uKdColor   0..100   = 25.0 @desc 線と点が色を持つ割合 (%)。残りは墨
// @param uKdTurn    0..180   = 60.0 @desc 骨格 (主軸・対軸) が周期ごとに回る角度の平均 (度)。0 で向きは種で固定
// @param uKdReverse 0..100   = 30.0 @desc 骨格の回転が逆向きに切り替わる頻度 (%)。0 で一方向に回り続ける
// @param uKdRhythm  0..100   = 60.0 @desc 動きの刻み (%)。0 でなめらか、上げると 1・2・4 拍ごとに進んで止まる
// @param uKdFlock   0..200   = 100.0 @desc 群れの振る舞い (%)。旋回で外側が遅れてついてくる・流れのうねり・密度の呼吸。0 で硬い構成
uniform float uKdStyle;
uniform float uKdCount;   // 要素の数 (枠の数)。枠 0〜3 は主役 (大円・大きな楔・主軸線・対軸線)。負荷はほぼこの数に比例する
uniform float uKdLife;    // 要素の寿命 (拍)。要素ごとに 0.6〜1.4 倍にばらつく。主役は 3 倍
uniform float uKdPlanes;  // 面の割合 (重み)
uniform float uKdLines;   // 線の割合 (重み)
uniform float uKdPoints;  // 点の割合 (重み)
uniform float uKdRest;    // 休む周期の割合 (%)。上げると画面に空きが増える (主役は休まない)
uniform float uKdGreat;   // 大円と大きな楔の大きさ (%)。0 でなし
uniform float uKdAxis;    // 主軸・対軸の線の太さ (%)。0 で軸線なし (配置の骨格は残る)
uniform float uKdOrder;   // 構成に従う要素の割合 (%)。残りは軸と無関係に散る
uniform float uKdJump;    // 要素の大きさのジャンプ率 (%)。上げると大きな要素と小さな要素の差が開く (100 で 1/3〜3 倍)。主役 (大円・大きな楔・軸線) は対象外
uniform float uKdSize;    // 要素の大きさ (%)
uniform float uKdThick;   // 線の太さ (%)
uniform float uKdAccord;  // 形と色の対応 (%)。円=青・楔=黄・四角=赤 になる割合
uniform float uKdPop;     // 現れるときのポップ (%)。大きさが行き過ぎて弾んで戻る / 消えるときは逆に少し膨らんでから縮む。0 でなめらかに膨らむだけ
uniform float uKdDraw;    // 寿命のうち 組み上がる / 消える のにかける割合 (%)。0 で一瞬で出て一瞬で消える
uniform float uKdMotion;  // 流れに沿って滑り込む / 抜けていく距離 (%)
uniform float uKdTurn;    // 骨格 (主軸・対軸) が周期ごとに回る角度の平均 (度)。回転は積み重なり、構成ごと向きを変え続ける。0 で向きは種で固定
uniform float uKdReverse; // 回転が逆向きに切り替わる頻度 (%)。0 で一方向に回り続ける / 上げるほど不規則なタイミングで行き来する
uniform float uKdSizeVar; // 要素と大円の大きさが周期ごとに変わる幅 (%)。0 で一定 / 100 で 0.5〜2 倍
uniform float uKdSpin;    // 構成全体が周期ごとに向きを変える量と、円弧・扇の回る速さ (%)
uniform float uKdRhythm;  // 動きの刻み (%)。0 でなめらか、上げると 1・2・4 拍ごとに進んで止まる
uniform float uKdFlock;   // 群れの振る舞い (%)。旋回で外側が遅れてついてくる・流れがうねる・密度が息をする。0 で硬い構成のまま
uniform float uKdOverlap; // 面が重なったところの色の変わり方 (%)。0 で上の面がそのまま覆う
uniform float uKdHalo;    // 円のまわりの光輪 (%)
uniform float uKdWash;    // 地の淡い色のにじみ (%)
uniform float uKdColor;   // 線と点が色を持つ割合 (%)。残りは墨
uniform float uKdSpeed;   // 全体の速さ (%)
uniform float uKdKick;    // 拍の効き (%)。拍頭の押し出しと円の脈動
uniform float uKdScale;   // 構成の拡大率 (%)。画面中央を中心に、線の太さごと拡大・縮小。引くと軸が伸び、要素はやや広い範囲に並ぶ
uniform float uKdZoomMove; // ゆっくり寄っては引くズームの深さ (%)。32 拍で一往復し、焦点へ寄っていく
uniform float uKdSeed;    // 乱数の種。値を変えると別の構成になる
uniform float uKdReseed;  // N 拍ごとに乱数の種をランダムに引き直して別の構成へ切り替える (0 = しない / 4 = 4 拍ごと)。Speed に関係なく実際の拍で数える
uniform float uKdGrain;   // 紙と絵具のムラ (%)
uniform float uKdNoise;   // 絵具の粒立ち (%)
uniform float uKdClear;   // 地を透過する量 (%)。Slot B で下の絵に点・線・面だけを重ねる
uniform vec3 uKdPaper;    // 地の色
uniform vec3 uKdInk;      // 墨
uniform vec3 uKdRed;      // 赤
uniform vec3 uKdBlue;     // 青
uniform vec3 uKdYellow;   // 黄
uniform vec3 uKdViolet;   // 紫
uniform vec3 uKdPink;     // 桃
uniform vec3 uKdSky;      // 水色
uniform vec3 uKdGreen;    // 緑

float kd_h(vec3 p){
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
vec4 kd_h4(vec3 p){
  vec4 v = fract(p.xyzx * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  v += dot(v, v.wzxy + 33.33);
  return fract((v.xxyz + v.yzzw) * v.zywx);
}
float kd_vn(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = kd_h(vec3(i, 7.0)), b = kd_h(vec3(i + vec2(1,0), 7.0));
  float c = kd_h(vec3(i + vec2(0,1), 7.0)), d = kd_h(vec3(i + vec2(1,1), 7.0));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
vec3 kd_pal(float h){
  if(h < 0.19) return uKdRed;
  if(h < 0.38) return uKdBlue;
  if(h < 0.58) return uKdYellow;
  if(h < 0.70) return uKdViolet;
  if(h < 0.80) return uKdPink;
  if(h < 0.91) return uKdSky;
  return uKdGreen;
}
// 形と色の対応: h が uKdAccord 未満なら形の色、そうでなければパレットから
vec3 kd_form(float h, vec3 base){
  float a = uKdAccord * 0.01;
  return h < a ? base : kd_pal(fract(h * 9.71 + 0.13));
}
float kd_box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float kd_seg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0));
}
float kd_tri(vec2 p, vec2 p0, vec2 p1, vec2 p2){   // 三角形の符号付き距離 (iq)
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
// 種類の表: [面 16][線 16][点 16]。値は種類の番号、個数が出やすさ
//   面 0 円 / 1 同心円 / 2 楔 / 3 四角 / 4 格子 / 5 半円 / 6 虹の弧
//   線 0 直線 / 1 折れ線 / 2 扇 / 3 束 / 4 円弧 / 5 曲線 / 6 目盛り
//   点 0 点 / 1 輪つき / 2 点線 / 3 小さな輪 / 4 群れ
const float KD_TY[48] = float[48](
  0.,0.,0.,0., 1.,1., 2.,2.,2.,2., 3.,3., 4.,4., 5., 6.,
  0.,0.,0., 1.,1.,1., 2.,2., 3.,3., 4.,4., 5.,5., 6.,6.,
  0.,0.,0.,0.,0., 1.,1.,1., 3.,3., 2.,2.,2., 4.,4.,4.);
// 種類ごとの (大きさの下限, 幅, 1 なら小さいものに偏らせる, 軸に乗る割合 [負は軸に接して座る割合])
const vec4 KD_TA[21] = vec4[21](
  vec4(0.026, 0.13, 1., 0.6), vec4(0.03, 0.07, 0., 0.6), vec4(0.10, 0.34, 1., 0.5), vec4(0.04, 0.10, 0., -0.75),
  vec4(0.06, 0.09, 0., -0.5), vec4(0.04, 0.09, 0., -1.0), vec4(0.05, 0.10, 0., -1.0),
  vec4(0.35, 0.90, 0., 0.0), vec4(0.12, 0.30, 0., 0.4), vec4(0.12, 0.26, 0., 1.0), vec4(0.15, 0.45, 0., 0.0),
  vec4(0.07, 0.22, 0., 0.5), vec4(0.20, 0.45, 0., 0.0), vec4(0.15, 0.35, 0., 0.0),
  vec4(0.005, 0.018, 1., 0.75), vec4(0.006, 0.016, 1., 0.75), vec4(0.12, 0.30, 0., 0.3), vec4(0.010, 0.022, 0., 0.6),
  vec4(0.025, 0.03, 0., 0.0), vec4(0.), vec4(0.));
// 種類ごとの届く範囲 (大きさに比例する xy, uKdSize に比例する xy)
const vec4 KD_TB[21] = vec4[21](
  vec4(2.4, 2.4, 0., 0.), vec4(1.2, 1.2, 0., 0.), vec4(0.55, 0.34, 0., 0.), vec4(1.3, 0.75, 0., 0.),
  vec4(1.05, 1.35, 0., 0.), vec4(1.45, 1.1, 0., 0.), vec4(1.05, 1.05, 0., 0.),
  vec4(0.5, 0., 0., 0.), vec4(0.52, 0.36, 0., 0.), vec4(1.02, 1.02, 0., 0.), vec4(0.5, 0., 0.08, 0.05),
  vec4(1.05, 1.05, 0., 0.), vec4(0.52, 0.17, 0., 0.), vec4(0.52, 0., 0., 0.03),
  vec4(1.2, 1.2, 0., 0.), vec4(2.4, 2.4, 0., 0.), vec4(0.55, 0., 0., 0.012), vec4(1.3, 1.3, 0., 0.),
  vec4(1.7, 1.7, 0., 0.), vec4(0.), vec4(0.));
// 種類ごとの 軸を横切る向きになる割合
const float KD_PERP[21] = float[21](0., 0., 0., 0., 0., 0., 0.,  0.28, 0.3, 0.3, 0.35, 0., 0., 0.35,  0., 0., 0.3, 0., 0., 0., 0.);
// 群れの旋回: 周期 per 拍ごとに、終わりの 4 割でいっせいに向きを変えて止まる (-1..1)
// 骨格の回転: 周期の終わり 4 割でいっせいに回り、角度は積み重なる (1 周期あたり平均 rad、大小のむらつき)
// 逆回転: 整数の段 k ごとに +1 / -1 (半周期 h で反転する矩形波) を積んだ量 = 三角波。段の途中は f (0..1) で進む
float kd_tri(float k, float f, float h){
  float m = floor(k / h), r = k - m * h;
  bool up = mod(m, 2.0) < 0.5;
  return (up ? r : h - r) + (up ? f : -f);
}
float kd_rot(float t, float per, float ph, float rad, float h1, float h2){
  float x = t / per;
  float k = floor(x), f = smoothstep(0.6, 1.0, fract(x));
  float st = k + f;
  // 半周期の違う 2 つの反転を重ねる → 逆回転のタイミングと速さが不規則になる (h が大きいと一方向)
  return rad * (0.65 * kd_tri(k, f, h1) + 0.35 * kd_tri(k, f, h2) + 0.45 * sin(st * 2.399 + ph));
}
// ease-out-back: 行き過ぎて戻る (k = 行き過ぎの強さ)
float kd_back(float x, float k){ float y = x - 1.0; return 1.0 + (k + 1.0) * y * y * y + k * y * y; }
float kd_turn(float t, float per, float ph){
  float x = t / per;
  float st = floor(x) + smoothstep(0.6, 1.0, fract(x));
  return 0.6 * sin(st * 2.399 + ph) + 0.4 * sin(st * 0.917 + ph * 1.7);
}
// 透ける絵具を塗る: 既に面が塗られた上 (pl) では下の色と掛け合わせた色になる
void kd_paint(inout vec3 col, inout float pl, vec3 c, float a){
  vec3 m = pow(clamp(col * c / max(uKdPaper, vec3(0.05)), 0.0, 1.0), vec3(0.62));
  m = mix(m, c, 0.35 * (1.0 - smoothstep(0.1, 0.45, dot(col, vec3(0.333)))));   // 暗い下地の上では絵具が勝つ
  col = mix(col, mix(c, m, uKdOverlap * 0.01 * pl), a);
  pl = max(pl, a);
}

// Style 0: 本体と既存ヘルパを変更しない。作品別の処理は末尾で分岐する。
vec3 kd_original(vec2 fc){
  float bt = getBeat();
  float spd = uKdSpeed * 0.01;
  float kk = uKdKick * 0.01;
  float kick = clamp(kk, 0.0, 1.0);
  bool fre = isFree();
  float B, bq;
  if(fre){
    B = time * spd * 2.0;
    bq = B;
  } else {
    bq = bt * spd;
    float fb = fract(bq);
    B = floor(bq) + mix(fb, 1.0 - pow(1.0 - fb, 3.0), kick);   // 拍頭で押し出して止まる
  }
  float seed = uKdSeed * 1.37;
  float nRs = floor(uKdReseed + 0.5);
  if(nRs > 0.5) seed += floor((fre ? time * 2.0 : bt) / nRs) * 17.31;   // N 拍ごとに別の種へ

  float zm = max(bgZoom, 0.001);
  vec2 q0 = ((fc - 0.5 * resolution) / zm + bgCamPx) / resolution.y;  // 画面の高さ = 1
  float asp = resolution.x / resolution.y;
  float sc = 100.0 / max(uKdScale, 1.0);
  float zs = 1.0 + 0.6 * max(sc - 1.0, 0.0);                           // 引いたときに構成が広がる倍率

  // ── 骨格: 主軸 e1 と対軸 e2 が焦点 F で交わる。大円 C0 は主軸の一端 ──
  vec4 sa = kd_h4(vec3(seed, 3.0, 7.0));
  vec4 sb = kd_h4(vec3(seed, 5.0, 9.0));
  float turn = uKdSpin * 0.01;
  float per = max(uKdLife, 2.0);
  float flk = uKdFlock * 0.01;
  float kA0 = (sa.x < 0.5 ? -1.0 : 1.0) * (0.36 + 0.42 * sa.y);
  float kB0 = 1.5708 + (sa.w - 0.5) * 0.9;
  float phA = sa.z * 6.2832, phB = sb.x * 6.2832;
  float rad = radians(uKdTurn) * (sb.x < 0.5 ? -1.0 : 1.0);           // 回る向きは種で決める
  float rv = uKdReverse * 0.01;
  float h1 = rv > 0.0 ? max(1.0, floor(mix(12.0, 1.0, rv) * (0.6 + 0.8 * sb.y) + 0.5)) : 1e5;   // 反転までの段数
  float h2 = rv > 0.0 ? max(1.0, floor(mix(9.0, 1.0, rv) * (0.6 + 0.8 * sb.z) + 0.5)) : 1e5;
  float rotA = kd_rot(B, per, phA, rad, h1, h2);
  float kA = kA0 + rotA + 0.20 * turn * kd_turn(B, per, phA);
  float kB = kA + kB0 + 0.12 * turn * kd_turn(B + per * 0.5, per, phB);
  // 群れの遅れ: 少し前の向きも求めておき、焦点から遠い要素ほど前の向きに寄せる (旋回の間だけ列がしなる)
  float tlg = B - flk * 2.8;
  float lgA = clamp(kA0 + kd_rot(tlg, per, phA, rad, h1, h2) + 0.20 * turn * kd_turn(tlg, per, phA) - kA, -0.35, 0.35);   // 大きく回る間も遅れは小角度に収める
  float lgB = lgA + 0.12 * turn * (kd_turn(tlg + per * 0.5, per, phB) - kd_turn(B + per * 0.5, per, phB));
  // 群れの密度: 集まっては散る
  float brA = 1.0 + 0.16 * flk * sin(B * 0.131), brB = 1.0 + 0.16 * flk * sin(B * 0.131 + 2.1);
  vec2 e1 = vec2(cos(kA), sin(kA)), n1 = vec2(-e1.y, e1.x);
  vec2 e2 = vec2(cos(kB), sin(kB)), n2 = vec2(-e2.y, e2.x);
  vec2 F = vec2((sb.y - 0.5) * 0.22 * asp, (sb.z - 0.5) * 0.14) + 0.02 * vec2(sin(B * 0.07), cos(B * 0.06));
  float cs = sb.w < 0.5 ? -1.0 : 1.0;
  float great = uKdGreat * 0.01;
  float dC = min(0.25 * asp, 0.27 / max(abs(e1.y), 0.2));
  vec2 C0 = F + e1 * cs * dC;
  // 大きさ: 周期ごとに全体の倍率を引き直し、骨格の旋回と同じ終わり 4 割で移り変わる
  float sv = uKdSizeVar * 0.01;
  float xs = B / per, ks = floor(xs), fs = smoothstep(0.6, 1.0, fract(xs));
  float gS = exp2(sv * mix(kd_h4(vec3(seed, ks, 41.0)).x * 2.0 - 1.0, kd_h4(vec3(seed, ks + 1.0, 41.0)).x * 2.0 - 1.0, fs));
  float gG = exp2(sv * 0.7 * mix(kd_h4(vec3(seed, ks, 43.0)).y * 2.0 - 1.0, kd_h4(vec3(seed, ks + 1.0, 43.0)).y * 2.0 - 1.0, fs));
  float rG = 0.165 * great * gG;

  // ズーム: uKdScale は画面中央が中心。uKdZoomMove は焦点へゆっくり寄っては戻る
  float zf = 1.0 + 1.5 * uKdZoomMove * 0.01 * (0.5 - 0.5 * cos(B * 0.19635));
  vec2 q = q0 * sc / zf + F * (1.0 - 1.0 / zf);
  float aa = sc / (zf * resolution.y * zm);

  // ── 地: 紙の上の淡いにじみ。大円の側は冷たく、反対側は暖かい ──
  vec3 col = uKdPaper;
  float wsh = uKdWash * 0.01;
  if(wsh > 0.0){
    vec2 w1 = q - C0, w2 = q - (F - e1 * cs * 0.42), w3 = q - (F + e2 * 0.36);
    float m1 = exp(-dot(w1, w1) / 0.20) + 0.55 * kd_vn(q * 1.9 + seed * 3.1) - 0.35;
    float m2 = exp(-dot(w2, w2) / 0.16) + 0.55 * kd_vn(q * 2.3 + 41.0 + seed) - 0.35;
    float m3 = exp(-dot(w3, w3) / 0.10) + 0.55 * kd_vn(q * 2.9 + 83.0 - seed) - 0.40;
    col = mix(col, mix(uKdPaper, uKdSky, 0.55), clamp(m1, 0.0, 1.0) * 0.55 * wsh);
    col = mix(col, mix(uKdPaper, uKdYellow, 0.50), clamp(m2, 0.0, 1.0) * 0.50 * wsh);
    col = mix(col, mix(uKdPaper, uKdPink, 0.55), clamp(m3, 0.0, 1.0) * 0.45 * wsh);
  }
  col *= 1.0 - 0.13 * dot(q0, q0);       // 縁へ少し沈む
  float pl = 0.0;        // 面が塗られた量 (重なりの判定)
  float pt = 0.0;        // 線・点・光輪が塗られた量 (透過に使う)

  float wP = uKdPlanes, wL = uKdLines, wD = uKdPoints;
  float wT = max(wP + wL + wD, 1e-3);
  int N = int(uKdCount + 0.5);
  float fN = max(float(N) - 4.0, 1.0);
  float sz = uKdSize * 0.01 * gS;
  float th0 = uKdThick * 0.01;
  float dr = uKdDraw * 0.01 * 0.45;
  float pop = uKdPop * 0.01;
  float popK = 1.2 + 1.8 * pop;                        // 行き過ぎの強さ (100% で約 2 割)
  float mo = uKdMotion * 0.01;
  float rh = uKdRhythm * 0.01;
  float ord = uKdOrder * 0.01;
  float zsq = sqrt(zs);

  float restp = uKdRest * 0.01;
  float idr = dr > 0.0 ? 1.0 / dr : 1e6;
  float ifN = 1.0 / fN, cP = wP / wT, cL = (wP + wL) / wT;
  float izs = 1.0 / zs;
  float beamK = mix(1.0, sz, 0.5) / sz;                // 貫く直線は大きさの影響を半分に
  float flwB = (sb.w < 0.5 ? 1.0 : -1.0) * (sa.w < 0.5 ? 1.0 : -1.0);   // 対軸の群れが流れる向き
  float axw = max(uKdAxis * 0.01, 1.0);
  vec2 qF = q - F;
  vec2 ab1 = vec2(dot(qF, e1), dot(qF, n1)), ab2 = vec2(dot(qF, e2), dot(qF, n2));   // 画素の軸座標 (主軸 / 対軸)

  // ※ 届かない要素を飛ばすまでの計算は、分岐を避けて選択 (三項) で書く。この GPU では分岐のほうが高くつく。
  for(int i = 0; i < N; i++){
    float fi = float(i);
    bool lead = i < 4;                                   // 主役の枠
    vec4 hA = fract(vec4(0.6180340, 0.7548777, 0.5698403, 0.8566749) * (fi + 1.0) + seed * vec4(0.731, 0.377, 0.913, 0.559));   // 枠ごとの定数 (安い乱数)
    // 寿命と世代
    float lm = lead ? 3.0 : 1.0;
    float Lb = max(2.0, floor(uKdLife * lm * (0.6 + 0.8 * hA.x) + 0.5));
    float iLb = 1.0 / Lb;
    float x = (B + floor(hA.y * Lb)) * iLb;
    float g = floor(x), f = fract(x);
    vec4 hB = kd_h4(vec3(fi, g, seed + 3.0));
    // この周期は休む / 使わない主役
    if(lead ? (i < 2 ? great <= 0.0 : uKdAxis <= 0.0) : hB.x < restp) continue;
    // 刻み: 1・2・4 拍ごとに進んで止まる
    float tm = f * Lb;
    float nst = hA.z < 0.4 ? 1.0 : (hA.z < 0.75 ? 2.0 : 4.0);
    float xs = tm * (hA.z < 0.4 ? 1.0 : (hA.z < 0.75 ? 0.5 : 0.25)), fs = fract(xs);
    float fs1 = (1.0 - fs) * (1.0 - fs);
    float tq = mix(tm, nst * (floor(xs) + 1.0 - fs1 * fs1), rh);
    float fq = tq * iLb;
    // 組み上がり ein / 消え eout (0..1)。割り算を避けるため、傾き idr をループの外で求めてある
    float idrr = lead ? (i == 0 ? idr * 6.0 : idr * 3.0) : idr;
    float einL = clamp(fq * idrr, 0.0, 1.0), eoutL = clamp((1.0 - fq) * idrr, 0.0, 1.0);
    float ein = einL * einL * (3.0 - 2.0 * einL);
    float eout = eoutL * eoutL * (3.0 - 2.0 * eoutL);
    // ポップ: 大きさだけ ease-out-back で行き過ぎて戻る。消えるときは同じ曲線の逆再生 (少し膨らんでから縮む)
    float pin = mix(ein, kd_back(einL, popK), pop), pout = mix(eout, kd_back(eoutL, popK), pop);
    float ie = 1.0 - ein, oe = 1.0 - eout;

    // 種類・位置・向き・届く範囲を求め、届かない要素はここで飛ばす
    vec4 hC = fract(hB.zwxy * 91.3458 + hB.yxwz * 47.853 + 0.37);   // 以降の乱数は hB から安く作る
    float u = (fi - 3.5) * ifN;
    float cat = u < cP ? 1.0 : (u < cL ? 2.0 : 3.0);   // 0 大円 / 1 面 / 2 線 / 3 点
    float ty = 0.0, r0, sl = 0.0, crp = 0.0;
    float hs = hB.z;
    vec2 ext, P, dv, flw;                              // flw = 群れの流れの向き
    if(lead){
      float sgn = hC.x < 0.5 ? -1.0 : 1.0;
      if(i == 0){
        cat = 0.0; r0 = rG; ext = vec2(r0 * 2.6);
        P = C0 + 0.012 * mo * vec2(sin(B * 0.21 + hA.w * 6.0), cos(B * 0.17)); dv = e1 * cs;
      } else if(i == 1){
        cat = 1.0; ty = 2.0; r0 = 0.50 * great * gG * (0.8 + 0.4 * hs); ext = vec2(r0 * 0.55, r0 * 0.2);
        dv = e1 * cs;                                  // 大円を指す
        P = F - dv * (0.07 + r0 * 0.5); sl = 0.35;
      } else {
        cat = 2.0; r0 = (i == 2 ? 2.2 : 1.25) * zs; ext = vec2(r0 * 0.5, 0.012 * th0 * axw);
        P = i == 2 ? F : F + e1 * (hC.y - 0.5) * 0.1; dv = (i == 2 ? e1 : e2) * sgn;
      }
      flw = dv;
    } else {
      // 種類は 16 分割の表で引く (確率は表の個数)。大きさ・届く範囲・軸への乗り方も表から
      int ci = int(cat - 1.0);
      ty = KD_TY[ci * 16 + int(min(hB.w * 16.0, 15.0))];
      int m = ci * 7 + int(ty);
      vec4 ta = KD_TA[m], tb = KD_TB[m];
      r0 = sz * (ta.x + ta.y * (ta.z > 0.5 ? hs * hs : hs)) * (m == 7 ? beamK : 1.0);
      r0 *= exp2(uKdJump * 0.0158 * (fract(hC.w * 3.71 + hs * 1.37) * 2.0 - 1.0));   // ジャンプ率: 要素ごとに倍率を振る
      ext = tb.xy * r0 + tb.zw * sz + (ci == 1 ? 0.012 * th0 : 0.0);
      // 軸の座標で置く: 主軸 / 対軸、uu = 軸に沿った位置、vv = 軸からの離れ
      bool mainAx = hC.z < 0.62;
      float uu = (hC.x - 0.5) * (mainAx ? 1.75 : 0.95) * zs;
      // 群れ: 焦点から遠い要素ほど旋回に遅れてついてくる (小さな角度なので正規化は省く)
      float lg = (mainAx ? lgA : lgB) * min(abs(uu) * izs * 1.143, 1.0);
      uu *= mainAx ? brA : brB;                                        // 密度が息をする
      bool orb = m == 11 && hC.w < 0.5 && great > 0.0;                 // 円弧の半分は大円を囲む軌道
      uu = orb ? cs * dC : uu;
      r0 = orb ? max(r0, rG * (1.25 + 1.3 * hs)) : r0;
      ext = orb ? vec2(r0 * 1.05 + 0.012 * th0) : ext;
      bool fr = hB.y >= ord;                                           // 構成に従わない要素 (はぐれ者)
      vec2 pf = vec2((hC.x - 0.5) * asp, hC.y - 0.5) * 0.98 * zs;
      sl = ci == 2 ? 0.18 : 0.26;
      crp = 0.0015 * (fq - 0.5) * Lb;
      // 粗い足切り: 軸の座標で見て明らかに届かない画素は、残りの計算をせずに飛ばす (負荷の大半はここで落ちる)
      float R = (ext.x + ext.y) * (1.0 + 0.3 * pop) + 1.3 * mo * (sl * abs(oe * oe - ie * ie) + abs(crp)) + 0.01;
      float lgm = abs(lg);
      vec2 dd = fr ? abs(q - pf) : abs((mainAx ? ab1 : ab2) - vec2(uu, 0.0));
      vec2 mg = fr ? vec2(R) : R + vec2(lgm * 0.4 * zsq, lgm * abs(uu) + 0.34 * zsq + 0.05 * flk);
      if(dd.x > mg.x || dd.y > mg.y) continue;
      vec2 e = mainAx ? e1 : e2;
      e += vec2(-e.y, e.x) * lg;
      vec2 n = vec2(-e.y, e.x);
      float v0 = (hC.y - 0.5) * 2.0;
      float hw4 = fract(hC.w * 7.13);
      bool onAx = hw4 < ta.w;                                          // 軸の上に乗る
      bool isSit = hw4 < -ta.w;                                        // 軸に接して座る (四角・格子・半円・虹の弧は軸線を底辺にする)
      float perp = hC.w < KD_PERP[m] ? 1.0 : 0.0;                      // 軸を横切る向き
      float vv = (m == 7 && perp < 0.5) ? v0 * 0.34 * zsq             // 軸に平行に走る線は離れて並ぶ
                                        : v0 * abs(v0) * (mainAx ? 0.26 : 0.20) * zsq;
      // 流れのうねり: 軸に沿って波が走り、要素は流れの向きに首を振る
      float wA = (onAx || isSit) ? 0.0 : 0.045 * flk * min(abs(uu) * 3.3, 1.0);
      float wk = 7.0 * uu * izs - B * 0.42 + phA + (mainAx ? 0.0 : 1.9);
      vv = onAx ? 0.0 : vv + wA * sin(wk);
      vec2 et = e + n * (wA * 7.0 * izs * cos(wk));
      vv = orb ? 0.0 : vv;
      float su = uu < 0.0 ? -1.0 : 1.0;
      float sg = hC.w < 0.5 ? 1.0 : -1.0;
      sg = m == 2 ? (fract(hC.w * 3.7) < 0.75 ? -su : su) : sg;       // 楔は焦点を指す
      sg = (m == 9 && perp < 0.5) ? su : sg;                           // 扇は外へ開く
      float sd = v0 < 0.0 ? -1.0 : 1.0;
      dv = isSit ? e * sd : (perp > 0.5 ? vec2(-et.y, et.x) : et) * sg;
      vv = isSit ? sd * r0 * (ty > 4.5 ? 0.0 : (ty > 3.5 ? 0.5 : 0.22) + 0.4 * hC.w) : vv;
      // はぐれ者は画面に散り、向きも自由
      vec2 fd = vec2(hC.z, hC.w) - 0.5 + 1e-4;
      P = fr ? pf : F + e * uu + n * vv;
      dv = fr ? fd * inversesqrt(dot(fd, fd)) : dv;
      flw = fr ? dv : et * (mainAx ? cs : flwB);
    }
    // 運動: 群れの流れに沿って滑り込み、同じ向きへ抜ける。組み上がっている間はわずかに進む
    P += flw * mo * (sl * (oe * oe - ie * ie) + crp);
    vec2 d0 = q - P;
    vec2 lp = vec2(dot(d0, dv), d0.y * dv.x - d0.x * dv.y);
    float far = max(abs(lp.x) - ext.x, abs(lp.y) - ext.y);
    bool isLn = cat > 1.5 && cat < 2.5;
    far = (isLn && ty > 3.5 && ty < 4.5) ? max(far, abs(length(lp) - r0) - 0.008 * th0) : far;              // 円弧は輪の近くだけ
    far = (isLn && ty > 1.5 && ty < 2.5) ? max(far, max(-lp.x, abs(lp.y) - lp.x * 1.35) - 0.01) : far;      // 扇は開く側だけ
    if(far > aa * 2.0) continue;

    vec4 hD = fract(hB.wzyx * 173.317 + hB.xwzy * 59.771 + 0.61);
    vec4 hE = fract(hB.yxwz * 137.031 + hB.zyxw * 71.93 + 0.19);
    // 円の脈動: beat は 1・2・4 拍ごとの頭で膨らむ。drone はゆっくり息をする
    float pul = 0.0;
    if(cat < 0.5 || cat > 2.5 || ty < 1.5)
      pul = fre ? 0.25 + 0.25 * sin(B * 0.785 + hA.w * 6.2832)
                : exp(-3.0 * fract((bq + floor(hA.w * 4.0)) / nst) * nst) * kk;

    if(cat < 0.5){
      // ── 大円: 外へにじむ光輪 → 色の輪 → 暗い円盤 → ずれた内円 ──
      float r = r0 * (0.35 + 0.65 * pin) * pout * (1.0 + 0.035 * pul);
      float rr = length(d0);
      float d = rr - r;
      float hl = uKdHalo * 0.01;
      vec3 cH = hD.x < 0.45 ? uKdPink : (hD.x < 0.75 ? uKdRed : uKdYellow);
      float gl = clamp(hl * 0.8 * exp(-max(d, 0.0) / (r * 0.42)), 0.0, 1.0) * ein * eout;
      col = mix(col, cH, gl * step(0.0, d));
      pt = max(pt, gl);
      float aR = smoothstep(aa, -aa, d - r * 0.13 * min(hl, 1.5));
      col = mix(col, mix(cH, uKdRed, 0.5), aR * 0.9 * min(hl, 1.0));
      vec3 cD = hD.y < 0.55 ? uKdInk : (hD.y < 0.8 ? mix(uKdInk, uKdViolet, 0.7) : mix(uKdInk, uKdBlue, 0.75));
      float a = smoothstep(aa, -aa, d);
      col = mix(col, cD, a);
      pl = max(pl, max(a, aR * min(hl, 1.0)));
      vec2 oc = d0 - r * 0.16 * vec2(cos(hD.z * 6.2832), sin(hD.z * 6.2832));
      vec3 cI = hD.w < 0.5 ? uKdViolet : (hD.w < 0.8 ? uKdBlue : uKdRed);
      float aI = smoothstep(aa, -aa, length(oc) - r * (0.50 + 0.03 * pul));
      col = mix(col, cI, aI * a);
    } else if(cat < 1.5){
      // ── 面 ──
      float s = (0.3 + 0.7 * pin) * pout;                                // 滑り込みながら膨らむ (ポップで弾む)
      float op = ein * eout > 0.0 ? smoothstep(0.0, 0.25, ein) * smoothstep(0.0, 0.25, eout) : 0.0;
      float r = r0 * s;
      float ow = 0.0016 * th0;
      if(ty < 0.5){
        // 光輪と輪郭の円 (青)
        r *= 1.0 + 0.07 * pul;
        float d = length(d0) - r;
        vec3 c = kd_form(hD.x, uKdBlue);
        if(hD.y < 0.6){
          vec3 cH = hD.y < 0.2 ? uKdInk : (hD.y < 0.4 ? uKdPink : uKdYellow);
          float gl = clamp(uKdHalo * 0.01 * 0.6 * exp(-max(d, 0.0) / (r * 0.4)), 0.0, 1.0) * step(0.0, d) * op;
          col = mix(col, cH, gl);
          pt = max(pt, gl);
        }
        kd_paint(col, pl, c, smoothstep(aa, -aa, d) * op);
        if(hD.z < 0.7){
          float ro = hD.z < 0.3 ? r * 1.22 : r;                          // 少し外を回る細い輪 / 縁取り
          float ao = smoothstep(ow + aa, ow - aa, abs(length(d0) - ro)) * op;
          col = mix(col, uKdInk, ao);
          pt = max(pt, ao);
        }
      } else if(ty < 1.5){
        // 同心円
        r *= 1.0 + 0.07 * pul;
        float rr = length(d0);
        float d = rr - r;
        float nr = 2.0 + floor(hD.y * 3.0);
        float band = floor(rr / r * nr);
        vec3 c = band < 0.5 ? kd_form(hD.x, uKdBlue) : kd_pal(fract(hD.x + band * 0.37));
        kd_paint(col, pl, c, smoothstep(aa, -aa, d) * op);
        float ao = smoothstep(ow + aa, ow - aa, abs(d)) * op;
        col = mix(col, uKdInk, ao);
      } else if(ty < 2.5){
        // 鋭い楔 (黄)。底辺から先端へ伸びる
        float hw = r0 * (lead ? 0.10 + 0.05 * hD.y : 0.05 + 0.13 * hD.y);
        float sk = lead ? 0.0 : (hD.z - 0.5) * hw * 1.6;
        float sc = max(eout, 1e-3);
        vec2 lq = lp / sc;
        float tipx = r0 * (ein - 0.5);
        float d = kd_tri(lq, vec2(tipx, 0.0), vec2(-0.5 * r0, sk + hw), vec2(-0.5 * r0, sk - hw)) * sc;
        if(lead || hD.w < 0.6){
          vec3 c = lead ? (hD.x < 0.45 ? uKdRed : (hD.x < 0.75 ? uKdInk : uKdYellow)) : kd_form(hD.x, uKdYellow);
          float gr = hE.x < 0.5 ? 1.0 : 0.3 + 0.7 * smoothstep(-0.5 * r0, 0.35 * r0, lq.x);   // 底辺へ向かって薄くなる塗り
          kd_paint(col, pl, c, smoothstep(aa, -aa, d) * gr * step(1e-3, ein * eout));
          if(hE.y < 0.4){ float ao = smoothstep(ow + aa, ow - aa, abs(d)); col = mix(col, uKdInk, ao); }
        } else {
          float ao = smoothstep(ow * 1.3 + aa, ow * 1.3 - aa, abs(d)) * step(1e-3, ein * eout);   // 輪郭だけの楔
          col = mix(col, uKdInk, ao);
          pt = max(pt, ao);
        }
      } else if(ty < 3.5){
        // 四角 (赤)
        float d = kd_box(lp, r * vec2(0.5 + 0.75 * hD.y, 0.22 + 0.4 * hC.w));
        vec3 c = kd_form(hD.x, uKdRed);
        float gr = hE.x < 0.6 ? 1.0 : 0.35 + 0.65 * smoothstep(-r, r, lp.x);
        kd_paint(col, pl, c, smoothstep(aa, -aa, d) * gr * op);
        if(hE.y < 0.35){ float ao = smoothstep(ow + aa, ow - aa, abs(d)) * op; col = mix(col, uKdInk, ao); }
      } else if(ty < 4.5){
        // 傾いた格子 / 市松 (片側へすぼまる)
        vec2 hb = vec2(r, r * (0.5 + 0.4 * hC.w));
        float tp = (hD.y - 0.5) * 0.7;
        float yy = lp.y / (1.0 + tp * lp.x / hb.x);
        float d = max(abs(lp.x) - hb.x, (abs(yy) - hb.y) * (1.0 - abs(tp)));
        vec2 nn = vec2(3.0 + floor(hD.z * 4.0), 2.0 + floor(hD.w * 3.0));
        vec2 cu = (vec2(lp.x / hb.x, yy / hb.y) * 0.5 + 0.5) * nn;
        vec2 cc = floor(cu);
        float a = smoothstep(aa, -aa, d) * op;
        if(hE.x < 0.45){
          float chk = mod(cc.x + cc.y, 2.0);
          vec3 ck = mix(uKdPaper, uKdInk, smoothstep(0.15, 0.35, dot(col, vec3(0.333))));   // 暗い下地の上では白黒が入れ替わる
          col = mix(col, ck, a * chk);
          pt = max(pt, a * chk);
        } else {
          float hc = kd_h(vec3(cc, fi + g * 7.0 + seed));
          if(hc > 0.35) kd_paint(col, pl, kd_pal(fract(hc * 5.3 + hD.x)), a);
          vec2 fu = abs(fract(cu) - 0.5);
          vec2 gw = (0.5 - fu) * 2.0 * hb / nn;                           // 升目の線までの距離
          float ao = smoothstep(ow + aa, ow - aa, min(min(gw.x, gw.y), abs(d))) * smoothstep(aa, -aa, d - ow) * op;
          col = mix(col, uKdInk, ao);
          pt = max(pt, ao);
        }
      } else if(ty < 5.5){
        // 半円。直径の線は外まで伸びる
        float d = max(length(lp) - r, -lp.y);
        kd_paint(col, pl, kd_form(hD.x, uKdBlue), smoothstep(aa, -aa, d) * op);
        float ao = smoothstep(ow + aa, ow - aa, max(abs(lp.y), abs(lp.x) - r * 1.4)) * op;
        col = mix(col, uKdInk, ao);
        pt = max(pt, ao);
      } else {
        // 虹の弧 (半分の輪を色の帯に分ける)
        float rr = length(lp), ri = r * 0.42;
        float d = max(max(rr - r, ri - rr), -lp.y);
        float band = floor(clamp((rr - ri) / (r - ri), 0.0, 0.999) * 3.0);
        kd_paint(col, pl, kd_pal(fract(hD.x + band * 0.37)), smoothstep(aa, -aa, d) * op);
      }
    } else if(cat < 2.5){
      // ── 線 ── 一端から描かれ (t1)、同じ向きに消える (t0)
      float L = r0;
      float t1 = ein, t0 = 1.0 - eout;
      float th = (0.0013 + 0.0045 * hD.x * hD.x) * th0;
      vec3 c = hD.y < uKdColor * 0.01 ? kd_pal(fract(hD.y * 7.31)) : uKdInk;
      float d;
      if(ty < 0.5){
        // 貫く直線。主役の 2 本は軸そのもの
        th = lead ? (i == 2 ? 0.0034 : 0.0016) * uKdAxis * 0.01 : (hD.x < 0.72 ? 0.0012 : 0.0036) * th0;
        if(lead) c = uKdInk;
        float s = lp.x + L * 0.5;
        d = max(abs(lp.y) - th, max(t0 * L - s, s - t1 * L));
      } else if(ty < 1.5){
        // 鋭角の折れ線 (一筆で折り返す)
        float w = L * (0.08 + 0.26 * hD.z);
        vec2 E1 = vec2(-0.5 * L, w), Ap = vec2(0.5 * L, 0.0), E2 = mix(Ap, vec2(-0.5 * L, -w * 0.6), 0.35 + 0.65 * hD.w);
        float a1 = clamp(t0 * 2.0, 0.0, 1.0), b1 = clamp(t1 * 2.0, 0.0, 1.0);
        float a2 = clamp(t0 * 2.0 - 1.0, 0.0, 1.0), b2 = clamp(t1 * 2.0 - 1.0, 0.0, 1.0);
        d = 1e3;
        if(b1 > a1) d = kd_seg(lp, mix(E1, Ap, a1), mix(E1, Ap, b1));
        if(b2 > a2) d = min(d, kd_seg(lp, mix(Ap, E2, a2), mix(Ap, E2, b2)));
        d -= th * 1.3;
      } else if(ty < 2.5){
        // 扇: 一点から開く線。振り子のように揺れる
        float sw = 0.22 * turn * sin(tq * 0.785 + hE.x * 6.2832);
        float cw = cos(sw), sn = sin(sw);
        vec2 lr = vec2(cw * lp.x + sn * lp.y, -sn * lp.x + cw * lp.y);
        float nr = 3.0 + floor(hD.z * 5.0);
        float sect = 0.2 + 0.45 * hD.w;
        float stp = 2.0 * sect / (nr - 1.0);
        float an = atan(lr.y, lr.x);
        float k = clamp(floor((an + sect) / stp + 0.5), 0.0, nr - 1.0);
        float da = an - (k * stp - sect);
        float rr = length(lr);
        float Lk = L * (0.55 + 0.45 * kd_h(vec3(k, fi, g + seed)));
        float sx = rr * cos(da);
        d = max(abs(rr * sin(da)) - 0.0012 * th0, max(t0 * Lk - sx, sx - t1 * Lk));
      } else if(ty < 3.5){
        // 細い平行線の束 (端は斜めにずれる)
        float m = 2.0 + floor(hD.z * 4.0);
        float sp = sz * (0.006 + 0.012 * hD.w);
        float k = clamp(floor(lp.y / sp + 0.5), -floor(m * 0.5), floor(m * 0.5));
        float s = lp.x + L * 0.5 + k * sp * 1.5;
        d = abs(lp.y - k * sp) - 0.0011 * th0;
        d = max(d, max(t0 * L - s, s - t1 * L));
      } else if(ty < 4.5){
        // 円弧。回りながら描かれる
        float ro = 0.3 * turn * (hE.x - 0.5) * tq;
        float ext2 = 1.2 + 3.2 * hD.z;
        float an = mod(atan(lp.y, lp.x) - ro + 3.14159, 6.2832);
        d = abs(length(lp) - L) - th;
        d = max(d, max((ext2 * t0 - an) * L, (an - ext2 * t1) * L));
      } else if(ty < 5.5){
        // ふくらむ曲線 (中ほどが太く、両端が細い)
        float s = lp.x + L * 0.5, uu2 = clamp(s / L, 0.0, 1.0);
        float A = L * (0.05 + 0.09 * hD.z);
        float fr = 6.2832 * (0.5 + 0.5 * floor(hD.w * 3.0)) / L;
        float ph = hE.x * 6.2832 + 0.25 * mo * tq;
        float yy = lp.y - A * sin(s * fr + ph);
        float sl2 = A * fr * cos(s * fr + ph);
        d = abs(yy) / sqrt(1.0 + sl2 * sl2) - th * (0.3 + 2.2 * sin(3.14159 * uu2));
        d = max(d, max(t0 * L - s, s - t1 * L));
      } else {
        // 目盛りつきの線
        float s = lp.x + L * 0.5;
        float sp = L / (6.0 + floor(hD.z * 8.0));
        float hl = sz * (0.007 + 0.016 * hD.w);
        float tk = max(abs(mod(s, sp) - sp * 0.5) - 0.0011 * th0, abs(lp.y) - hl);
        d = min(abs(lp.y) - 0.0012 * th0, tk);
        d = max(d, max(t0 * L - s, s - t1 * L));
      }
      float a = smoothstep(aa, -aa, d) * step(1e-3, t1 - t0);
      col = mix(col, c, a);
      pt = max(pt, a);
    } else {
      // ── 点 ── (弾んで現れ、膨らんでから縮んで消える)
      float s = pin * pout;
      vec3 c = hD.y < uKdColor * 0.01 + 0.25 ? kd_pal(fract(hD.y * 5.17)) : uKdInk;
      if(ty < 1.5){
        // 点 / 輪つきの点
        float r = r0 * s * (1.0 + 0.25 * pul);
        float a = smoothstep(aa, -aa, length(d0) - r);
        col = mix(col, c, a);
        pt = max(pt, a);
        if(ty > 0.5){
          float ow = max(r * 0.14, aa);
          float ao = smoothstep(ow + aa, ow - aa, abs(length(d0) - r * 1.9));
          col = mix(col, uKdInk, ao);
          pt = max(pt, ao);
        }
      } else if(ty < 2.5){
        // 点線 (一端から点が並んでいき、同じ向きに消える)
        float L = r0;
        float rd = sz * (0.003 + 0.005 * hD.z);
        float sp = rd * 3.6;
        float sx = lp.x + L * 0.5;
        float k = clamp(floor(sx / sp + 0.5), 0.0, floor(L / sp));
        float vis = step(k * sp, ein * L) * step((1.0 - eout) * L, k * sp);
        float a = smoothstep(aa, -aa, length(vec2(sx - k * sp, lp.y)) - rd) * vis;
        col = mix(col, c, a);
        pt = max(pt, a);
      } else if(ty < 3.5){
        // 小さな輪 (中に色が透ける)
        float r = r0 * s * (1.0 + 0.12 * pul);
        float d = length(d0) - r;
        if(hD.z < 0.5) kd_paint(col, pl, kd_pal(hD.w), smoothstep(aa, -aa, d) * 0.85);
        float ow = 0.0014 * th0;
        float ao = smoothstep(ow + aa, ow - aa, abs(d)) * step(1e-3, s);
        col = mix(col, uKdInk, ao);
        pt = max(pt, ao);
      } else {
        // 点の群れ
        for(int j = 0; j < 5; j++){
          vec4 hj = kd_h4(vec3(fi + float(j) * 13.7, g, seed + 31.0));
          vec2 pj = (hj.xy - 0.5) * 2.4 * r0;
          float rj = r0 * (0.10 + 0.22 * hj.z) * s;
          float a = smoothstep(aa, -aa, length(d0 - pj) - rj);
          col = mix(col, hj.w < 0.6 ? uKdInk : c, a);
          pt = max(pt, a);
        }
      }
    }
  }

  // 紙と絵具のムラ
  if(uKdGrain > 0.0){
    float nz = kd_vn(q0 * 70.0) * 0.5 + kd_vn(q0 * 600.0) * 0.3 + kd_vn(q0 * 6.0) * 0.2;
    col *= 1.0 + (nz - 0.5) * 0.14 * uKdGrain * 0.01;
  }

  float painted = max(pl, pt);
  vjDepth = clamp(max(pl * 0.45, pt * 0.95), 0.0, 1.0);   // 深度 (紙 0 / 面=中間 / 線・点・光輪=手前)
  float al = 1.0 - (1.0 - painted) * uKdClear * 0.01;
  bgAlpha = al;
  return col * al;
}

// ── 作品別の構成 ──
// 色 param は工場出荷色に対する倍率。どの Style でも全色を調整できる。
vec3 kd_styleColor(int st, int id){
  vec3 c;
  if(id == 0){
    c = vec3(239,232,211);
    return clamp(c / 255.0 * uKdPaper / (vec3(236,226,203) / 255.0), 0.0, 1.0);
  }
  if(id == 1) return uKdInk;
  if(id == 9) return vec3(0.43,0.29,0.20) * uKdRed / (vec3(197,54,43)/255.0);
  if(id == 2){
    c = vec3(201,58,44);
    return clamp(c / 255.0 * uKdRed / (vec3(197,54,43) / 255.0), 0.0, 1.0);
  }
  if(id == 3){
    c = vec3(54,106,153);
    return clamp(c / 255.0 * uKdBlue / (vec3(39,70,143) / 255.0), 0.0, 1.0);
  }
  if(id == 4) return clamp(vec3(235,190,45) / 255.0 * uKdYellow / (vec3(236,193,50) / 255.0), 0.0, 1.0);
  if(id == 5) return clamp(vec3(111,76,145) / 255.0 * uKdViolet / (vec3(100,64,127) / 255.0), 0.0, 1.0);
  if(id == 6) return uKdPink;
  if(id == 7) return uKdSky;
  return uKdGreen;
}
vec2 kd_srot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
float kd_cover(float d, float aa){ return 1.0 - smoothstep(-aa, aa, d); }
void kd_glaze(inout vec3 col, inout float pl, vec3 c, float a, vec3 paper, float overlap){
  vec3 lens = sqrt(clamp(col * c / max(paper, vec3(0.1)), 0.0, 1.0));
  col = mix(col, mix(c, lens, overlap * pl), a);
  pl = max(pl, a);
}

// 作品ごとの構成 (構成主義の法則で組む)。座標の表は持たず、要素はすべて骨格との関係で置く。
//   骨格: 主軸 (角 tA) と対軸 (角 tB、直角にしない = 緊張) が焦点 F で交わる。主役の形 C は主軸の一端、
//         対の重し M1 は焦点の反対側 (非対称の均衡)。種 0 は作品どおりの骨格、ほかの種は骨格を揺らし・左右を返す。
//   主役 4 枠: 主役の形 / 対の重し / 骨格の 2 本 (作品によって線・面・曲線)。骨格の線は最後に塗る。
//   後続: 面 → 線 → 点の順に塗る。置き方は 軸に乗る / 軸に座る (辺を軸に揃える) / 主役の形に接する・囲む /
//         焦点や主役を指す / 軸に平行・直角 / 軸の上の一点から放射。大きさは順位で等比に小さくなる (階層)。
//         軸に沿って焦点から離れるほど疎になり、骨格から外れた所は余白として残る。
//   形番号: 0 円 / 1 同心円 / 2 楔 / 3 四角 / 4 市松 / 5 半円 / 6 虹の弧 / 7 直線 / 8 円弧 / 9 平行線 /
//           10 点列 / 11 小円 / 12 曲線 / 13 有機面 / 14 先細り帯 / 15 放射線 / 16 格子
struct KdSk { vec2 F; float tA, tB; vec2 C; float R; vec2 M1, M2; float R1, R2; float ext, side; };
struct KdEl { vec2 P; float r, ang; int ty, col; float asp, var; };
vec2 kd_dir(float a){ return vec2(cos(a), sin(a)); }
// 形の出やすさ [面・線・点 3][8] と、色の候補 [8]
const float KD_STY[24] = float[24](
  11.,11., 1., 2., 2., 3., 4., 5.,   7., 7., 9., 9., 8.,15.,16., 6.,  11.,11.,11.,10.,10.,10.,11.,10.);
const float KD_SPAL[8] = float[8](
  2.,3.,4.,5.,6.,7.,1.,3.);
KdSk kd_skel(int st, float seed, float sz, float great){
  vec4 a = kd_h4(vec3(seed, 11.0, 13.0)), b = kd_h4(vec3(seed, 17.0, 19.0));
  float jv = seed == 0.0 ? 0.0 : 1.0;          // 種 0 = 作品どおり
  vec2 ja = (a.xy - 0.5) * jv, jb = (b.xy - 0.5) * jv;
  KdSk s;
  float L;
  s.tA = -0.42 + 0.40*ja.x; s.tB = s.tA + 1.30 + 0.30*ja.y; s.F = vec2(0.10,-0.06) + vec2(0.18,0.08)*jb; L = 0.80; s.R = 0.165; s.ext = 0.95; s.side = 1.0;
  if(jv > 0.0 && a.z < 0.5){ s.tA = 3.141593 - s.tA; s.tB = 3.141593 - s.tB; s.F.x = -s.F.x; s.side = -s.side; }   // 左右を返す
  s.R *= sz * great * (1.0 + 0.25*(a.w - 0.5)*jv);
  vec2 e = kd_dir(s.tA), n = vec2(-e.y, e.x), eb = kd_dir(s.tB);
  s.C = s.F - e * L;
  vec2 lim = vec2(0.82, 0.43);
  s.C = clamp(s.C, -lim + s.R*1.25, lim - s.R*1.25);   // 光輪と拍の脈動の分も余白を取る
  // 対の重しと第三の塊 (作品ごと)
  s.M1 = s.F + e*0.36 - n*0.05; s.R1 = 0.24*sz*great; s.M2 = s.F; s.R2 = 0.0;
  s.M1 = clamp(s.M1, -lim + s.R1, lim - s.R1);
  return s;
}
KdEl kd_lead(int st, int i, KdSk s){
  vec2 e = kd_dir(s.tA), n = vec2(-e.y, e.x);
  KdEl el; el.asp = 1.0; el.var = 0.0; el.ang = 0.0;
  if(i == 0){ el.P = s.C; el.r = s.R; el.ty = 0; el.col = 1; }
  else if(i == 1){ el.r = s.R*0.36; el.P = s.C + kd_dir(s.tA - 0.55)*(s.R + el.r*0.55); el.ty = 0; el.col = 2; }   // 大円の右下に掛かる赤い円
  else if(i == 2){ el.P = s.F + e*0.12; el.r = 1.05; el.ang = s.tA; el.ty = 7; el.col = 1; }
  else { el.P = s.F; el.r = 0.62; el.ang = s.tB; el.ty = 7; el.col = 1; }
  return el;
}
// 後続の要素。cat 0 面 / 1 線 / 2 点、rank = その分類の中の順位 (大きさの階層)
KdEl kd_detail(int st, int cat, int rank, vec4 h, vec4 j, KdSk s, float sz, float jump, float ord, float accord){
  KdEl el; el.asp = 1.0; el.var = 0.0;
  el.ty = int(KD_STY[cat*8 + int(min(h.w*8.0, 7.0))]);
  int ty = el.ty;
  bool mainAx = h.z < 0.66;
  float ax = mainAx ? s.tA : s.tB;
  vec2 e = kd_dir(ax), n = vec2(-e.y, e.x);
  float sgn = j.x < 0.5 ? -1.0 : 1.0;
  float side = j.z < 0.55 ? s.side : -s.side;   // 重い側に寄せる (Composition VIII は画面全体へ散らす)
  float u = sgn * s.ext * (mainAx ? 1.0 : 0.55) * pow(fract(j.y*3.17 + h.y*0.31), 1.0);   // 焦点の近くほど密
  vec2 A = s.F + e*u;                                            // 軸の上の足場
  float rk = float(rank), jr = 0.8 + 0.4*fract(j.w*5.3);
  float jmp = exp2(jump * (fract(j.w*11.7 + h.x) * 2.0 - 1.0));
  float role = fract(h.w*8.0);                                   // 形の中での置き方
  float pa = fract(j.w*2.9 + h.z);
  float palc = KD_SPAL[int(min(pa*8.0, 7.0))];
  float pr = s.R / max(sz, 1e-3);                                // 主役の大きさ (大きさ係数を除いた基準)
  float r;
  if(cat == 0){
    // 面の足場が主役の形の中なら、軸に沿って縁の外へ出す (主役を覆わない)
    vec2 dc = A - s.C;
    if(dot(dc, dc) < s.R*s.R*1.3) A += e*(dot(dc, e) < 0.0 ? -1.0 : 1.0)*s.R*1.15;
    r = sz * pr * 0.62 * pow(0.80, rk) * jr * jmp;
    r = max(r, sz * 0.018);
    el.ang = ax;
    if(ty == 0 || ty == 11 || ty == 1){
      r *= ty == 1 ? 0.75 : 0.85;
      float oa = j.w * 6.283185;
      vec2 od = kd_dir(oa);
      bool orb = role < 0.35;
      el.P = orb ? s.C + od*(s.R + r*(0.25 + 0.6*fract(h.x*7.0)))   // 主役の縁に接する・掛かる
           : role < 0.7 ? A : A + n*side*r;                       // 軸に乗る / 軸に接する
      el.col = h.y < accord ? 3 : int(palc);
    } else if(ty == 2){
      r *= 1.5; el.asp = 0.38 + 0.3*fract(h.x*5.0);
      vec2 T = role < 0.5 ? s.F : s.C;                           // 焦点 / 主役を指す
      float ba = ax + (sgn < 0.0 ? 3.141593 : 0.0) + (fract(j.w*4.1) - 0.5)*1.1;
      el.P = T + kd_dir(ba)*(r + 0.03 + 0.25*pow(fract(h.x*3.3), 1.3)*s.ext);
      el.ang = ba + 3.141593;
      el.col = h.y < accord ? 4 : int(palc);
    } else if(ty == 13){
      float oa = j.w * 6.283185;
      vec2 M = pa < 0.34 ? s.C : pa < 0.67 ? s.M1 : s.M2;
      float MR = pa < 0.34 ? s.R : pa < 0.67 ? s.R1 : s.R2;
      M = MR <= 0.0 ? s.C : M; MR = MR <= 0.0 ? s.R : MR;
      r *= 0.7; el.asp = 0.8 + 0.5*fract(h.x*3.0); el.var = floor(fract(h.x*9.1)*4.0);
      el.P = M + kd_dir(oa)*(MR*0.9 + r*0.55);   // 塊の縁に寄り添う
      el.ang = oa;
      el.col = int(palc);
    } else {
      // 四角・市松・半円: 辺を軸に揃えて座る
      el.asp = ty == 5 ? 1.0 : 0.55 + 0.6*fract(h.x*3.7);
      if(ty == 4) r *= 0.8;
      float hh = ty == 5 ? 0.0 : r*0.85;
      el.P = A + n*side*hh;
      el.ang = ax + (ty == 5 && side < 0.0 ? 3.141593 : 0.0) + (ty == 5 ? 0.0 : (fract(h.x*13.0) - 0.5)*0.12);
      el.col = ty == 3 && h.y < accord ? 2 : ty == 5 ? (h.y < accord ? 4 : int(palc)) : int(palc);
    }
  } else if(cat == 1){
    r = sz * (0.10 + 0.22*fract(j.w*7.7)) * pow(0.93, rk) * jmp;
    el.ang = ax;
    el.col = 1;
    if(ty == 7){
      if(role < 0.4){ r = sz*(0.60 + 0.55*fract(h.x*3.1)); el.P = s.F + e*u*0.5; el.ang = ax + sgn*(0.22 + 0.45*fract(j.w*3.3)); }   // 焦点の近くで軸を斜めに横切る
      else if(role < 0.75){ el.P = A + n*side*(0.025 + 0.16*fract(h.x*5.0)); }                                           // 軸に平行
      else { r *= 0.45; el.P = A; el.ang = ax + 1.570796 + (fract(h.x*5.0) - 0.5)*0.3; }                                // 軸に直角の刻み
    } else if(ty == 9){
      el.P = A + n*side*(0.03 + 0.10*fract(h.x*5.0)); el.var = fract(h.x*7.0) < 0.5 ? 1.0 : 0.0;
    } else if(ty == 8){
      el.P = s.C; r = s.R * (1.12 + 0.7*fract(h.x*3.9)); el.ang = j.w*6.283185;   // 主役を囲む軌道
    } else if(ty == 6){
      r = sz*(0.05 + 0.06*fract(h.x*3.0)); el.P = A; el.ang = ax + (side < 0.0 ? 3.141593 : 0.0);
    } else if(ty == 15){
      el.ang = ax + side*1.570796 + (fract(j.w*3.1) - 0.5)*0.5; r *= 0.75;
      el.P = A + kd_dir(el.ang)*r*0.7;                            // 軸の上の一点から放射
    } else if(ty == 16){
      r = sz*(0.05 + 0.06*fract(h.x*3.0)); el.asp = 0.8 + 0.6*fract(h.x*7.0);
      el.P = A + n*side*r*0.65;
    } else {   // 12 曲線: 軸に沿ってうねる
      el.P = A + n*side*(0.02 + 0.12*fract(h.x*5.0)); el.ang = ax + (fract(h.x*9.0) - 0.5)*0.4; el.var = fract(h.x*4.0)*6.0;
    }
  } else {
    el.col = int(palc);
    if(ty == 10){
      r = sz*(0.035 + 0.04*fract(h.x*3.0));
      el.ang = role < 0.5 ? ax + (sgn < 0.0 ? 3.141593 : 0.0) : atan(A.y - s.C.y, A.x - s.C.x);   // 軸に沿う / 主役から放射
      el.P = A + kd_dir(el.ang)*r;
      el.col = h.y < 0.6 ? 1 : el.col;
    } else {
      r = sz*(0.010 + 0.022*pow(fract(h.x*3.0), 2.0)) * jmp;
      float oa = j.w*6.283185;
      el.P = role < 0.35 ? s.C + kd_dir(oa)*(s.R*(1.15 + 0.5*fract(h.x*5.0)))    // 主役のまわりを回る
           : A + n*side*(r + 0.06*fract(h.x*5.0));
      el.ang = 0.0;
    }
  }
  el.r = r;
  if(h.y >= ord){   // はぐれ者: 骨格に従わずに散る
    el.P = vec2((fract(j.y*7.1) - 0.5)*1.5, (fract(j.z*5.3) - 0.5)*0.85);
    el.ang = j.x*6.283185;
  }
  if(cat != 1){ vec2 lim = vec2(0.82, 0.43) - min(r*(cat == 0 ? 0.9 : 1.0), cat == 0 ? 0.3 : 0.2); el.P = clamp(el.P, -lim, lim); }   // 面と点は画面の内に収める (はぐれ者も)
  return el;
}

// ── 固定構成の作品で共有する部品 ──
// 要素の配置は作品のとおりに固定し、種で左右を返して少し揺らす。主役以外は寿命ごとに描き込まれ・弾み・消える。
struct KdFx { vec2 q; float aa, B, bq, seed, jit, life, draw, pop, kick, th, sz, rest, hw, hh, fl; };
KdFx kd_fx(vec2 fc){
  KdFx f;
  bool fre = isFree();
  float bt = getBeat(), speed = uKdSpeed*0.01;
  f.kick = uKdKick*0.01;
  f.bq = (fre ? time*2.0 : bt)*speed;
  f.B = fre ? f.bq : floor(f.bq) + mix(fract(f.bq), 1.0 - pow(1.0 - fract(f.bq), 3.0), clamp(f.kick, 0.0, 1.0));
  f.seed = uKdSeed*1.37;
  float reseed = floor(uKdReseed + 0.5);
  if(reseed > 0.5) f.seed += floor((fre ? time*2.0 : bt)/reseed)*17.31;
  float zm = max(bgZoom, 0.001), sc = 100.0/max(uKdScale, 1.0);
  float zf = 1.0 + 1.5*uKdZoomMove*0.01*(0.5 - 0.5*cos(f.B*0.19635));
  vec2 q = ((fc - 0.5*resolution)/zm + bgCamPx)/resolution.y*sc/zf;
  q = kd_srot(q, 0.03*uKdSpin*0.01*sin(f.B*0.1));                 // 構成全体のゆるい揺れ
  vec4 hs = kd_h4(vec3(f.seed, 23.0, 29.0));
  f.fl = 1.0;
  if(f.seed != 0.0 && hs.x < 0.5){ q.x = -q.x; f.fl = -1.0; }      // 種で左右を返す (fl = 返したら -1。法則は画面で見た左右で効かせる)
  f.q = q;
  f.aa = sc/(resolution.y*zm*zf);
  f.jit = f.seed == 0.0 ? 0.0 : 0.035;
  f.life = max(uKdLife, 2.0);
  f.draw = max(uKdDraw*0.0045, 1e-6);
  f.pop = uKdPop*0.01;
  f.th = uKdThick*0.01;
  f.sz = uKdSize*0.01;
  f.rest = uKdRest*0.01;
  f.hw = 0.5*resolution.x/resolution.y; f.hh = 0.5;   // キャンバスの半幅・半高 (構成の座標)
  return f;
}
// 要素 id の見え方 (0..弾み)。lead は常に出ていて拍で呼吸するだけ
float kd_fxEnv(KdFx f, float id, bool lead){
  vec4 h = kd_h4(vec3(id, 7.0, f.seed + 3.0));
  if(lead) return 0.96 + 0.04*exp(-3.0*fract(f.bq + h.w))*f.kick;
  float life = max(2.0, floor(f.life*(0.6 + 0.8*h.x) + 0.5));
  float x = (f.B + floor(h.y*life))/life, g = floor(x), t = fract(x);
  if(kd_h(vec3(id, g, f.seed + 5.0)) < f.rest) return 0.0;
  float ei = clamp(t/f.draw, 0.0, 1.0), eo = clamp((1.0 - t)/f.draw, 0.0, 1.0);
  return mix(ei*ei*(3.0 - 2.0*ei), kd_back(ei, 1.2 + 1.8*f.pop), f.pop)*mix(eo*eo*(3.0 - 2.0*eo), kd_back(eo, 1.2 + 1.8*f.pop), f.pop);
}
vec2 kd_fxJ(KdFx f, vec2 P, float id){ return P + (kd_h4(vec3(id, 11.0, f.seed)).xy - 0.5)*f.jit; }
// 色: 作品の色を、対応する色 param の工場出荷色に対する倍率で調整する
vec3 kd_fxC(vec3 c, int id){
  vec3 u = id == 1 ? uKdRed/vec3(0.773,0.212,0.169) : id == 2 ? uKdBlue/vec3(0.153,0.275,0.561) : id == 3 ? uKdYellow/vec3(0.925,0.757,0.196)
         : id == 4 ? uKdViolet/vec3(0.392,0.251,0.498) : id == 5 ? uKdPink/vec3(0.863,0.576,0.627) : id == 6 ? uKdSky/vec3(0.525,0.710,0.800)
         : id == 7 ? uKdGreen/vec3(0.302,0.541,0.400) : id == 8 ? uKdPaper/vec3(0.925,0.886,0.796) : vec3(1.0);
  return clamp(c/255.0*u, 0.0, 1.0);
}
void kd_fxFill(inout vec3 col, inout float cov, float d, vec3 c, float a, float aa){ float m = kd_cover(d, aa)*a; col = mix(col, c, m); cov = max(cov, m); }
// 線分 a→b を進み具合 t まで描く
float kd_fxSeg(vec2 p, vec2 a, vec2 b, float t){ return kd_seg(p, a, mix(a, b, clamp(t, 1e-3, 1.0))) + (t <= 0.0 ? 1e3 : 0.0); }   // 長さ 0 の線分は 0 除算になるので下限を置き、未出現は遠くへ
// 円弧 (中心 c、半径 r、角 a0→a1 を t まで)
float kd_fxArc(vec2 p, vec2 c, float r, float a0, float a1, float t){
  vec2 v = p - c;
  float am = 0.5*(a0 + a1), hw = 0.5*abs(a1 - a0)*clamp(t, 0.0, 1.0);
  float a = atan(v.y, v.x) - am; a = mod(a + 3.141593, 6.283185) - 3.141593;
  float ca = clamp(a, -hw, hw);
  return length(v - r*vec2(cos(am + ca), sin(am + ca)));
}
// a→m→b の折れ線を先細りの筆で (中ほどが太い)。t = 描けた割合
float kd_fxTaper(vec2 p, vec2 a, vec2 m, vec2 b, float w, float t){
  float l1 = length(m - a), l2 = length(b - m), L = l1 + l2;
  vec2 pa = p - a, ba = m - a; float h1 = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0);
  vec2 pm = p - m, bm = b - m; float h2 = clamp(dot(pm, bm)/dot(bm, bm), 0.0, 1.0);
  float d1 = length(pa - ba*h1), d2 = length(pm - bm*h2);
  float u = d1 < d2 ? h1*l1/L : (l1 + h2*l2)/L;
  float d = min(d1, d2);
  return max(d - w*pow(max(sin(3.141593*u), 0.0), 0.7), (u - clamp(t, 0.0, 1.0))*L);
}
// 四辺形の符号付き距離 (iq の多角形)。三角形 2 枚の合成だと対角線に継ぎ目が出る
float kd_fxQuad(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d){
  vec2 v[4] = vec2[4](a, b, c, d);
  float dd = dot(p - a, p - a), s = 1.0;
  for(int i = 0, j = 3; i < 4; j = i, i++){
    vec2 e = v[j] - v[i], w = p - v[i];
    vec2 bq = w - e*clamp(dot(w, e)/max(dot(e, e), 1e-12), 0.0, 1.0);
    dd = min(dd, dot(bq, bq));
    bvec3 cnd = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x*w.y > e.y*w.x);
    if(all(cnd) || all(not(cnd))) s = -s;
  }
  return s*sqrt(dd);
}
// 市松: 中心 c、一辺 s、角 ang、n×n。bw = 白黒、それ以外は色
void kd_fxCheck(inout vec3 col, inout float cov, vec2 p, vec2 c, float s, float ang, float n, bool bw, float seed, float a, float aa){
  if(s <= 1e-5) return;   // 休んでいる (大きさ 0) ときは描かない (0 除算になる)
  vec2 lp = kd_srot(p - c, -ang)/s;
  float d = kd_box(lp, vec2(0.5))*s;
  float m = kd_cover(d, aa)*a;
  if(m <= 0.0) return;
  vec2 cell = floor((lp + 0.5)*n);
  vec3 cc;
  if(bw) cc = mod(cell.x + cell.y, 2.0) < 0.5 ? vec3(0.95) : uKdInk;
  else { float k = floor(kd_h(vec3(cell, seed + 77.0))*6.0); cc = k < 1.0 ? kd_fxC(vec3(200,50,45),1) : k < 2.0 ? kd_fxC(vec3(40,70,160),2) : k < 3.0 ? kd_fxC(vec3(240,205,50),3) : k < 4.0 ? kd_fxC(vec3(80,150,100),7) : k < 5.0 ? vec3(0.95) : kd_fxC(vec3(225,140,160),5); }
  float gl = kd_cover(min(abs(fract((lp.x + 0.5)*n) - 0.5), abs(fract((lp.y + 0.5)*n) - 0.5))*s/n - aa*0.6, aa);   // マスの境
  col = mix(col, mix(cc, uKdInk, gl*0.35), m); cov = max(cov, m);
}

// ── 原画の構成に基づく作品 (Style 2〜4) ──
// 主役の要素は原画の配置 (画面比 u: 左上 0,0 / 右下 1,1) に置き、細部は『点と線から面へ』(1926) の基礎平面の法則で散らす:
//   上は軽い (小さく疎に) / 下は重い (大きく密に)、左は遠く開いた所 / 右は抵抗と終止 (密に)、重い塊には対の重しを置く。
// 原画の画面比 u → 構成の座標 (画面の高さ = 0.96)。ax = 横の広げ方 (原画より画面が横長なので位置だけ広げ、形の大きさは保つ)
vec2 kd_u(vec2 u, float ax){ return vec2((u.x - 0.5)*ax, 0.5 - u.y)*0.96; }
// 縁を波打たせた円 (有機的な形)。r = 半径、w = 波の量、ph = 位相
float kd_blob(vec2 p, float r, float w, float ph){
  float a = atan(p.y, p.x);
  return length(p) - r*(1.0 + w*(0.55*sin(2.0*a + ph) + 0.30*sin(3.0*a - 1.7*ph) + 0.15*sin(5.0*a + 0.6*ph)));
}
// 扇 (中心 c、向き a、開き hw、半径 r)
float kd_fan(vec2 p, vec2 c, float a, float hw, float r){
  vec2 v = kd_srot(p - c, -a);
  float an = abs(atan(v.y, v.x));
  return max(length(v) - r, (an - hw)*length(v));
}


// ── 生成式の作品 (Style 2・4) で共有する部品 ──
// 構成は種ごとに決まり、要素は寿命で生まれ変わるたびに位置・形・色を引き直す (同じ画面は二度と出ない)。
// 変えないのは作品の調子: 色の組・形の語彙・大きさの階層・密度・重なり方。配置の範囲はキャンバスの縦横比から決める (f.hw × f.hh)。
// 要素 id の見え方と、いま何代目か (gen)。代が替わると要素は別の場所に別の形で現れる
float kd_fxEnvG(KdFx f, float id, out float gen){
  vec4 h = kd_h4(vec3(id, 7.0, f.seed + 3.0));
  float life = max(2.0, floor(f.life*(0.6 + 0.8*h.x) + 0.5));
  float x = (f.B + floor(h.y*life))/life, t = fract(x);
  gen = floor(x);
  if(kd_h(vec3(id, gen, f.seed + 5.0)) < f.rest) return 0.0;
  float ei = clamp(t/f.draw, 0.0, 1.0), eo = clamp((1.0 - t)/f.draw, 0.0, 1.0);
  return mix(ei*ei*(3.0 - 2.0*ei), kd_back(ei, 1.2 + 1.8*f.pop), f.pop)*mix(eo*eo*(3.0 - 2.0*eo), kd_back(eo, 1.2 + 1.8*f.pop), f.pop);
}
// 構成の引き直し: era = 何回目の構成か (寿命の 4 倍の拍ごとに進む)。戻り値 = 前の構成から今の構成へ移る進み具合 (0..1)。
// 周期の頭の「寿命の半分」の拍をかけて、行き過ぎて戻るイージングで移る (要素は切り替わらず、次の位置へ動く)
float kd_fxEra(KdFx f, out float era){
  float x = f.B/(f.life*4.0), t = clamp(fract(x)*8.0, 0.0, 1.0);
  era = floor(x);
  return mix(t*t*(3.0 - 2.0*t), kd_back(t, 1.2 + 1.8*f.pop), 0.6*f.pop);
}
// 構成を決める乱数: 前の構成の値から今の構成の値へ、進み具合 k で移る
vec4 kd_fxEraH(KdFx f, float era, float k, float salt){ return mix(kd_h4(vec3(f.seed, era - 1.0, salt)), kd_h4(vec3(f.seed, era, salt)), k); }
// 構成ごとの大きさの倍率: uKdSizeVar (%) の幅で、構成が替わるたびに引き直し、イージングで移る (100 で 0.57〜1.74 倍)
float kd_fxEraVar(KdFx f, float era, float k){ return exp2(uKdSizeVar*0.01*1.6*(kd_fxEraH(f, era, k, 87.0).x - 0.5)); }
// 乗算で重ねる: 下の色に色を掛ける (ov = 0 なら上書き)。重なるほど深い色になる
void kd_fxMul(inout vec3 col, inout float cov, float d, vec3 c, float ov, float aa){
  float m = kd_cover(d, aa);
  col = mix(col, mix(c, col*c, ov), m); cov = max(cov, m);
}
// 幾何形態 (r > 0 で呼ぶ): 0 円 / 1 三角 / 2 四角 / 3 半円 / 4 輪
float kd_fxShape(vec2 lp, int ty, float r, float asp){
  return ty == 0 ? length(lp) - r
       : ty == 1 ? kd_tri(lp, vec2(0.0, r), vec2(-r*asp*0.85, -r*0.7), vec2(r*asp*0.85, -r*0.7))
       : ty == 2 ? kd_box(lp, r*vec2(0.8*asp, 0.8))
       : ty == 3 ? max(length(lp) - r, -lp.y)
       : abs(length(lp) - r*0.8) - r*0.16;
}

// キャンバスの縦横比に合わせる: 横長はそのまま (半幅 f.hw に広げて置く)。縦長は構成を 90° 回して横長として組む。正方形に近いときは構成ごと少し縮める
void kd_fxFit(inout KdFx f){
  if(f.hw < f.hh){ float a = 2.0*f.hw; f.q = vec2(f.q.y, -f.q.x)/a; f.aa /= a; f.hw = 0.5/a; }
  float s = min(1.0, 2.0*f.hw/1.2); f.q /= s; f.aa /= s; f.hw /= s; f.hh /= s;
}
// 横の広げ方の倍率: 16:9 のとき 1 (固定の座標で組んだ作品を、キャンバスの幅に合わせて位置だけ広げる・狭める)
float kd_fxAx(KdFx f){ float a = f.hw/0.888889; return abs(a - 1.0) < 0.002 ? 1.0 : a; }

// ── 構成の法則 (tools/kandinsky/LAWS.md): 生成式の Style (2・4) で、乱数を引く所に掛ける共有の関数 ──
// L1 基礎平面の重さ: 上は軽く疎、下は重く密。右は密。p = 構成の座標。fl で種の左右反転を戻し、画面で見た下・右を 1 とする
float kd_lawDown(KdFx f, vec2 p){ return clamp(0.5 - 0.5*p.y/f.hh, 0.0, 1.0); }
float kd_lawRight(KdFx f, vec2 p){ return clamp(0.5 + 0.5*p.x*f.fl/f.hw, 0.0, 1.0); }
float kd_lawSize(KdFx f, vec2 p){ return mix(0.80, 1.20, kd_lawDown(f, p)); }
float kd_lawKeep(KdFx f, vec2 p, float hr){ return step(hr, mix(0.75, 1.25, kd_lawDown(f, p))*mix(0.85, 1.15, kd_lawRight(f, p))); }   // 出現率: 乱数 hr が位置の率以下なら 1
// L2 主軸は画面で左下→右上のキャンバスの対角 (±12°)、対軸は主軸から ±60〜75° (角度で返す)
float kd_lawAxis(KdFx f, float h){ return atan(f.hh, f.hw*f.fl) + (h - 0.5)*0.419; }
float kd_lawCounter(float ax, float h, float j){ return ax + (h < 0.5 ? 1.0 : -1.0)*(1.047 + 0.262*j); }
// L3 線と面の向きは、水平 / 垂直 / 主軸 / 対軸 から 15 : 15 : 40 : 30 で選び ±8° 揺らす
float kd_lawAngle(float ax, float cax, float h, float j){ return (h < 0.15 ? 0.0 : h < 0.30 ? 1.5708 : h < 0.70 ? ax : cax) + (j - 0.5)*0.28; }
// L4 形と色の対応 + L5 暖色は前 (塗る順は冷 → 赤 → 暖): 順位 rk (0..1) の類 0 冷 (円・半円) / 1 赤 (四角) / 2 暖 (三角)。対応は uKdAccord の割合、残りは自由
int kd_lawClass(float rk){ return rk < 0.40 ? 0 : rk < 0.65 ? 1 : 2; }
int kd_lawForm(int cls, float hf, float hs){ return hf*100.0 < uKdAccord ? (cls == 0 ? (hs < 0.75 ? 0 : 3) : cls == 1 ? 2 : 1) : int(hs*3.999); }
float kd_lawPulse(int cls, float pu){ return 1.0 + pu*(cls == 0 ? -0.03 : 0.04); }   // 拍の脈動: 暖色は外へ +4%、寒色は内へ −3%
// L6 大きさは 3 段 (大 : 中 : 小 = 1 : 0.5 : 0.25、段の中で ±20%)。pb = 大の割合
float kd_lawTier(float h, float j, float pb){ return (h < pb ? 1.0 : h < pb + 0.33 ? 0.5 : 0.25)*(0.8 + 0.4*j); }
// L8 反復: 束は 3〜5 本。k 本目の横ずれ (6 割は等間隔、4 割は 1.3 倍ずつ広げる)
int kd_lawBundleN(float h){ return 3 + int(h*2.999); }
float kd_lawRepeat(int k, float h, float sp){ float fk = float(k); return (h < 0.6 ? fk : (pow(1.3, fk) - 1.0)/0.3)*sp; }
// L9 辺は面と点を押し返す: 中心を辺から m 以内に置かない
vec2 kd_lawInset(KdFx f, vec2 p, float m){ vec2 l = max(vec2(f.hw, f.hh) - m, vec2(0.0)); return clamp(p, -l, l); }
// L10 点は線の端・交点・大きな形の縁の近くに (距離 0.02〜0.08 + 半径): hn < 0.6 のとき anchor のまわり、それ以外は p のまま
vec2 kd_lawNear(vec2 p, vec2 anchor, float ang, float d, float r, float hn){ return hn < 0.6 ? anchor + kd_dir(ang)*(0.02 + 0.06*d + r) : p; }
// L11 焦点: 35% は中心型 (中心のまわり)、65% は偏心型 (ang の向きへ短辺の 0.2〜0.35 ずらす)
vec2 kd_lawFocus(KdFx f, vec4 h, float ang){ return (h.xy - 0.5)*0.10 + (h.z < 0.35 ? vec2(0.0) : kd_dir(ang)*(0.20 + 0.15*h.w)*2.0*min(f.hw, f.hh)); }

// ── Style 2 Several Circles (1926) ──
// 暗い青灰の地に、形の集まる所ほど明るい同心の円盤の段 (ぼかさず段で刻む)。左上寄りに偏心した二重円 (青の円 + 左上へずれた黒の円 + 白と淡い青緑の光輪)。
// 大円の下縁から右へ透ける中円の房、左下にもう一つの房。右上に緑青の円、右下に大きな淡い紫の円 (大円と対角で釣り合う)、左に黒縁の円。
// 小円は周縁へ散る。大円の位置と房の向き・主役の色は種と周期で引き直し、前の構成からイージングで移る。中円は生まれ変わるたびに位置・大きさ・色を引き直す (房は大円に付いたまま回る)
// 透ける円: 塗った所 (cov) に重なると、下の色を掛けて深めた自分の色になる (黄が褐色に乗るとオリーブ。青の上でも自分の色を保つ)
void kd_scGlz(inout vec3 col, inout float cov, float d, vec3 c, float a, float ov, float aa){
  float m = kd_cover(d, aa)*a;
  if(m <= 0.0) return;
  vec3 mx = mix(c, clamp(c*(col*0.8 + 0.35), 0.0, 1.0), 0.75);
  col = mix(col, mix(c, mx, ov*cov), m); cov = max(cov, m);
}
// 円の色 (原画の絵具)。番号 → 色 param の倍率つき
vec3 kd_scCol(int k){
  return k == 1 ? kd_fxC(vec3(242,206,72),3) : k == 2 ? kd_fxC(vec3(214,164,58),3) : k == 3 ? kd_fxC(vec3(205,108,58),1)
       : k == 4 ? kd_fxC(vec3(208,38,62),1) : k == 5 ? kd_fxC(vec3(236,150,186),5) : k == 6 ? kd_fxC(vec3(108,190,226),6)
       : k == 7 ? kd_fxC(vec3(192,182,226),4) : k == 8 ? kd_fxC(vec3(182,216,150),7) : k == 9 ? kd_fxC(vec3(172,126,48),3)
       : k == 10 ? kd_fxC(vec3(186,150,228),4) : k == 11 ? kd_fxC(vec3(40,108,216),2) : k == 12 ? kd_fxC(vec3(242,156,40),1)
       : k == 13 ? kd_fxC(vec3(246,226,142),3) : kd_fxC(vec3(192,176,140),8);
}
// 地: 大円・房・対の重しを中心にした同心の円盤を 4 段に重ねる (円だけでできた幾何の地。近いほど明るく、外は暗い)。段の縁に細い明るい線
vec3 kd_scGround(vec2 q, vec2 C0, vec2 CL, vec2 CW, float R0, float wash){
  float v = max(max(1.0 - length(q - C0)/(R0*2.2 + 0.30), 0.80*(1.0 - length(q - CL)/(R0 + 0.22))), 0.62*(1.0 - length(q - CW)/(R0 + 0.24)));
  v = clamp(v, 0.0, 0.999)*4.0;
  float fw = max(fwidth(v), 1e-4);
  float lv = (floor(v) + smoothstep(1.0 - fw, 1.0, fract(v)))*clamp(wash, 0.0, 1.5);
  float edge = (1.0 - smoothstep(0.0, 1.6*fw, fract(v)))*step(0.5, floor(v));   // 段が上がった直後の細い線
  vec3 c = mix(kd_fxC(vec3(22,30,36),0), kd_fxC(vec3(74,92,98),0), clamp(lv/4.0, 0.0, 1.0));
  return mix(c, kd_fxC(vec3(96,118,122),0), edge*0.55*clamp(wash, 0.0, 1.0));
}
// 主役の色の引き直し (構成が替わるたびに作品の色の組から選び、フェードで移る)。h = 0..1 大円 / 2..3 対の重しの濃い円 / 4..5 淡い大きな円
vec3 kd_scLead(float h){
  return h < 0.50 ? kd_fxC(vec3(38,58,206),2) : h < 0.70 ? kd_fxC(vec3(96,60,190),4) : h < 0.86 ? kd_fxC(vec3(24,116,168),6) : h < 2.0 ? kd_fxC(vec3(186,44,84),1)
       : h < 2.50 ? kd_fxC(vec3(48,122,108),7) : h < 2.75 ? kd_fxC(vec3(172,126,48),3) : h < 4.0 ? kd_fxC(vec3(150,70,120),5)
       : h < 4.50 ? kd_fxC(vec3(222,220,240),4) : h < 4.75 ? kd_fxC(vec3(240,226,190),3) : kd_fxC(vec3(206,232,226),7);
}
vec3 kd_circles(vec2 fc){
  KdFx f = kd_fx(fc);
  kd_fxFit(f);
  vec2 q = f.q, lim = vec2(f.hw, f.hh);
  float aa = f.aa, sz = f.sz, ov = uKdOverlap*0.01, mv = uKdMotion*0.01, K = 0.96, gen;
  float pu = exp(-3.0*fract(f.bq))*f.kick, pr = 1.0 + 0.05*pu;
  float wash = clamp(uKdWash*0.01, 0.0, 1.5), halo = clamp(uKdHalo*0.01, 0.0, 2.0);
  // 骨格 (種と、寿命の 4 倍の周期で引き直す): 大円の位置と大きさ、房の付く向き、黒の円のずれる向き
  float era, ek = kd_fxEra(f, era);
  vec4 hA = kd_fxEraH(f, era, ek, 13.0), hB = kd_fxEraH(f, era, ek, 29.0);
  sz *= kd_fxEraVar(f, era, ek);   // 構成ごとに全体の大きさが変わる (uKdSizeVar)
  float fa = atan(1.0, -f.fl) + (hB.x - 0.5)*0.6;
  float R0 = (0.19 + 0.06*hA.z)*K*sz*uKdGreat*0.01;
  vec2 C0 = clamp(mix(kd_lawFocus(f, kd_h4(vec3(f.seed, era - 1.0, 61.0)), fa), kd_lawFocus(f, kd_h4(vec3(f.seed, era, 61.0)), fa), ek), -(lim - R0*1.2 - 0.02), lim - R0*1.2 - 0.02) + 0.010*mv*vec2(sin(f.B*0.031), cos(f.B*0.023));   // 中心型 35% / 偏心型 65% (左上寄り)
  float ca = hA.w*6.283;
  vec2 cwd = -C0 - kd_dir(ca)*0.12*(1.0 - smoothstep(0.06, 0.18, length(C0)));   // 対の重しは構成の中心をはさんだ反対側 (大円が中心にあるときは房の反対側)
  float cwa = atan(cwd.y, cwd.x);
  vec2 CL = clamp(C0 + kd_dir(ca + 0.8 + 0.8*hB.x)*(R0*1.25 + 0.10), -lim*0.85, lim*0.85);   // もう一つの房の中心
  vec3 col = kd_scGround(q, C0, CL, clamp(C0 + kd_dir(cwa)*(R0 + 0.36)*vec2(1.3, 1.0), -lim + 0.12, lim - 0.12), R0, wash);
  col *= uKdInk/vec3(0.086, 0.078, 0.071)*0.25 + 0.75;
  float cov = 0.0, s;
  float orb = 0.10*mv*sin(f.B*0.045);   // 房は大円のまわりをゆっくり往復して回る
  // 主役: 光輪 (外の淡い青緑 → 内の白、片側ほど厚い) → 青の円 → 黒の円 (中心からずれる)
  s = kd_fxEnv(f, 0.0, true);
  float R = R0*s*pr;
  if(R > 1e-5){
    float oa = hB.y*6.283 + 0.55*mv*sin(f.B*0.0625 + f.seed);
    vec2 hq = q - C0 + 0.06*R*kd_dir(oa);
    float ph = f.seed + 0.15*f.B*mv;
    if(halo > 0.0){
      kd_fxFill(col, cov, kd_blob(hq, R*(1.0 + 0.14*halo), 0.06, ph + 1.3), kd_fxC(vec3(120,170,172),7), 0.85, aa);
      kd_fxFill(col, cov, kd_blob(hq, R*(1.0 + 0.09*halo), 0.045, ph*1.3 + 0.4), kd_fxC(vec3(226,238,232),0), 1.0, aa);
    }
    kd_fxFill(col, cov, length(q - C0) - R, mix(kd_scLead(kd_h(vec3(f.seed, era - 1.0, 71.0))), kd_scLead(kd_h(vec3(f.seed, era, 71.0))), ek), 1.0, aa);
    kd_fxFill(col, cov, length(q - C0 - 0.30*R*kd_dir(oa)) - R*0.68, kd_fxC(vec3(6,6,9),0), 1.0, aa);
  }
  // 中円 (数 = 要素の数の 0.6 倍): 3 つに 1 つは大円の縁の房、1 つはもう一つの房、1 つは離れて散る。生まれ変わるたびに位置・大きさ・色を引き直す
  KdFx g = f; g.rest *= 0.3; g.life *= 1.6;
  int n = int(clamp(uKdCount*0.6, 6.0, 40.0));
  for(int i = 0; i < n; i++){
    float id = float(i);
    float e = kd_fxEnvG(g, 4.0 + id, gen);
    if(e <= 0.0) continue;
    vec4 h = kd_h4(vec3(id, gen, f.seed + 31.0)), h2 = kd_h4(vec3(id, gen, f.seed + 47.0));
    int grp = i - 3*(i/3);
    bool cold = i < (n*9)/20;   // 塗る順は冷 (青・紫・緑) → 暖 (赤・橙・黄)
    vec2 P;
    if(grp == 0) P = C0 + kd_dir(ca + (h.x - 0.5)*2.4 + orb)*R0*(0.70 + 0.55*h.y);
    else if(grp == 1) P = CL + kd_dir(h.x*6.283)*0.10*sqrt(h.y);
    else { P = (h.xy - 0.5)*1.84*lim; vec2 dv = P - C0 + 1e-4; P = kd_lawInset(f, C0 + normalize(dv)*max(length(dv), R0*1.25), 0.06); }
    float r = 0.085*kd_lawTier(h.z, h.w, grp == 2 ? 0.0 : 0.04)*kd_lawSize(f, P)*K*sz*e*kd_lawPulse(cold ? 0 : 2, pu)*kd_lawKeep(f, P, h2.w);
    P += 0.010*mv*vec2(sin(f.B*0.07 + id*2.3), cos(f.B*0.05 + id*1.7));
    if(r < 1e-5 || length(q - P) > r*1.4 + aa) continue;
    int cd[5] = int[5](6, 7, 8, 10, 11), wm[8] = int[8](1, 2, 3, 4, 5, 9, 12, 13);
    vec3 c = kd_scCol(cold ? cd[int(h2.x*4.99)] : wm[int(h2.x*7.99)]);
    if(r < 0.022*sz){   // 小さいものは不透明で、細い輪を持つものがある
      if(h2.y < 0.5) kd_fxFill(col, cov, abs(length(q - P) - r*1.22) - r*0.08, col*1.5 + 0.04, 1.0, aa);
      kd_fxFill(col, cov, length(q - P) - r, c, 1.0, aa);
    } else kd_scGlz(col, cov, length(q - P) - r, c, 0.92, ov, aa);
    if(h2.z > 0.85) kd_fxFill(col, cov, length(q - P - vec2(-0.45, -0.35)*r) - r*0.22, kd_fxC(vec3(6,6,9),0), 1.0, aa);
  }
  // 対の重し 3 つ (大円の房と反対の側に、互いに離して置く): 緑青の円・淡い紫の大きな円・黒縁の円
  // 緑青の円 (中ほどに淡い輪、芯は黒、そのまわりに青緑の明るい輪)
  s = kd_fxEnv(f, 1.0, true);
  vec2 P = clamp(C0 + kd_dir(cwa - 0.436 + 0.2*(hB.z - 0.5))*(R0 + 0.22 + 0.2*hB.w)*vec2(1.3, 1.0), -lim + 0.11, lim - 0.11) + 0.012*mv*vec2(cos(f.B*0.04), sin(f.B*0.03));
  float r = 0.078*K*sz*s*pr;
  if(r > 1e-5){
    kd_fxFill(col, cov, length(q - P) - r, mix(kd_scLead(kd_h(vec3(f.seed, era - 1.0, 73.0)) + 2.0), kd_scLead(kd_h(vec3(f.seed, era, 73.0)) + 2.0), ek), 1.0, aa);
    kd_fxFill(col, cov, length(q - P - vec2(-0.55, 0.0)*r) - r*0.42, kd_fxC(vec3(62,140,128),7), 0.6, aa);
    kd_fxFill(col, cov, length(q - P) - r*0.34, kd_fxC(vec3(60,175,180),6), 1.0, aa);
    kd_fxFill(col, cov, length(q - P) - r*0.21, kd_fxC(vec3(6,6,9),0), 1.0, aa);
  }
  // 大きな淡い紫の円 (大円と対角で釣り合う)。黄の縁の水色の小円、赤と黒の点
  s = kd_fxEnv(f, 2.0, true);
  P = clamp(C0 + kd_dir(cwa + 0.2*(hA.x - 0.5))*(R0 + 0.32 + 0.25*hB.x)*vec2(1.3, 1.0), -lim + 0.12, lim - 0.12) + 0.012*mv*vec2(sin(f.B*0.035), cos(f.B*0.027));
  r = 0.088*K*sz*s*pr;
  if(r > 1e-5){
    kd_fxFill(col, cov, length(q - P) - r*1.05, col*1.35 + 0.03, 1.0, aa);
    kd_fxFill(col, cov, length(q - P) - r, mix(kd_scLead(kd_h(vec3(f.seed, era - 1.0, 75.0)) + 4.0), kd_scLead(kd_h(vec3(f.seed, era, 75.0)) + 4.0), ek), 1.0, aa);
    kd_fxFill(col, cov, length(q - P - vec2(-0.55, 0.25)*r) - r*0.30, kd_fxC(vec3(230,212,120),3), 1.0, aa);
    kd_fxFill(col, cov, length(q - P - vec2(-0.55, 0.25)*r) - r*0.24, kd_fxC(vec3(140,220,228),6), 1.0, aa);
    kd_fxFill(col, cov, length(q - P - vec2(0.05, 0.80)*r) - r*0.10, kd_fxC(vec3(215,36,48),1), 1.0, aa);
    kd_fxFill(col, cov, length(q - P - vec2(0.30, 0.78)*r) - r*0.08, kd_fxC(vec3(6,6,9),0), 1.0, aa);
  }
  // 黒縁の淡い紫の円 (外に青緑の細い輪) と黒い点
  s = kd_fxEnv(f, 3.0, true);
  P = clamp(C0 + kd_dir(cwa + 0.436 + 0.2*(hA.y - 0.5))*(R0 + 0.18 + 0.2*hB.y)*vec2(1.3, 1.0), -lim + 0.08, lim - 0.08);
  r = 0.054*K*sz*s*pr;
  if(r > 1e-5){
    kd_fxFill(col, cov, length(q - P) - r*1.16, kd_fxC(vec3(80,150,170),6), 1.0, aa);
    kd_fxFill(col, cov, length(q - P) - r*1.08, kd_fxC(vec3(10,12,16),0), 1.0, aa);
    kd_fxFill(col, cov, length(q - P) - r, kd_fxC(vec3(222,214,236),4), 1.0, aa);
    kd_fxFill(col, cov, length(q - P - vec2(0.18, 0.36)*r) - r*0.30, kd_fxC(vec3(6,6,9),0), 1.0, aa);
  }
  // 小円: 升目に 1 つずつ (近くの 9 升だけ調べる)。数 = 要素の数。大円・房の上には置かない。上ほど小さい
  float cs = 0.17;
  vec2 gi = floor(q/cs);
  float occ = clamp(uKdCount/80.0, 0.0, 1.0)*0.75;
  for(int k = 0; k < 9 + int(min(uKdSpeed, 0.0)); k++){
    vec2 cell = gi + vec2(float(k - 3*(k/3)) - 1.0, float(k/3) - 1.0);
    vec4 h = kd_h4(vec3(cell, f.seed + 91.0));
    vec2 P2 = (cell + 0.2 + 0.6*h.yz)*cs + 0.012*mv*vec2(sin(f.B*0.06 + h.w*9.0), cos(f.B*0.045 + h.x*7.0));
    float d0 = length(P2 - C0) - R0*1.7 - 0.04, dL = length(P2 - CL) - 0.16;
    if(d0 < 0.0 || dL < 0.0 || abs(P2.y) > f.hh - 0.06 || abs(P2.x) > f.hw - 0.06) continue;
    if(h.x > occ*(0.55 + 1.6*exp(-min(d0, dL)/0.12))*mix(0.75, 1.25, kd_lawDown(f, P2))*mix(0.85, 1.15, kd_lawRight(f, P2))) continue;   // 密度: 下・右ほど濃く、大円と房の縁の近くに寄る
    float r2 = (0.008 + 0.016*h.w*h.w)*sz*kd_lawSize(f, P2)*kd_fxEnv(f, 100.0 + dot(cell, vec2(7.0, 31.0)), false);
    if(r2 < 1e-5 || length(q - P2) > r2*1.4 + aa) continue;
    float kc = fract(h.w*7.3 + h.y);
    int ci = kc < 0.18 ? 1 : kc < 0.32 ? 5 : kc < 0.46 ? 12 : kc < 0.58 ? 4 : kc < 0.72 ? 11 : kc < 0.86 ? 6 : 13;
    if(h.z > 0.6) kd_fxFill(col, cov, abs(length(q - P2) - r2*1.22) - r2*0.08, col*1.5 + 0.04, 1.0, aa);
    kd_fxFill(col, cov, length(q - P2) - r2, kd_scCol(ci), 1.0, aa);
    if(h.y > 0.85) kd_fxFill(col, cov, length(q - P2) - r2*0.4, kd_fxC(vec3(6,6,9),0), 1.0, aa);
  }
  if(uKdGrain > 0.0){ float nz = kd_vn(q*70.0)*0.5 + kd_vn(q*600.0)*0.3 + kd_vn(q*6.0)*0.2; col *= 1.0 + (nz - 0.5)*uKdGrain*0.0012; }
  vjDepth = clamp(cov*0.9, 0.0, 1.0);
  bgAlpha = 1.0 - (1.0 - cov)*uKdClear*0.01;
  return col*bgAlpha;
}

// Transverse Line の群れの元の位置 (原画の画面比 u): 大きな面 3 つ (淡黄の大三角・褐色の面・右の大きな円) と、小さな群れ 11 個
const vec2 KD_TRB[3] = vec2[3](vec2(0.57, 0.45), vec2(0.22, 0.66), vec2(0.80, 0.35));
const vec2 KD_TRS[11] = vec2[11](vec2(0.17, 0.28), vec2(0.26, 0.11), vec2(0.57, 0.16), vec2(0.37, 0.28), vec2(0.535, 0.42), vec2(0.47, 0.55),
  vec2(0.42, 0.78), vec2(0.62, 0.78), vec2(0.87, 0.05), vec2(0.94, 0.87), vec2(0.72, 0.74));
// 群れの置き直し: 構成が替わるたびに、群れどうしの位置を入れ替え (大は大どうし、小は小どうし)、回し、伸び縮みさせる。前の構成からイージングで移る。
// 戻り値 xy = その群れを描く座標、z = 縮尺 (aa を割る)。変形の量は uKdSizeVar
vec3 kd_trMove(KdFx f, vec2 q, float era, float ek, int grp, int i, float AX){
  float n = grp == 0 ? 3.0 : 11.0, fi = float(i), g7 = 7.0*float(grp);
  int ia = int(mod(fi + floor(kd_h(vec3(f.seed + g7, era - 1.0, 131.0))*n), n)), ib = int(mod(fi + floor(kd_h(vec3(f.seed + g7, era, 131.0))*n), n));
  vec2 a0 = kd_u(grp == 0 ? KD_TRB[i] : KD_TRS[i], AX);
  vec2 pa = kd_u(grp == 0 ? KD_TRB[ia] : KD_TRS[ia], AX), pb = kd_u(grp == 0 ? KD_TRB[ib] : KD_TRS[ib], AX);
  vec4 j = mix(kd_h4(vec3(fi + 20.0*float(grp), era - 1.0, f.seed + 137.0)), kd_h4(vec3(fi + 20.0*float(grp), era, f.seed + 137.0)), ek);
  float amt = uKdSizeVar*0.02;
  float sc = exp2((j.w - 0.5)*1.2*amt), st = exp2((j.x - 0.5)*0.7*amt);
  vec2 l = kd_srot(q - mix(pa, pb, ek) - (j.xy - 0.5)*0.10, -(j.z - 0.5)*(grp == 0 ? 0.5 : 1.6)*amt)/sc;
  l.x /= st;
  return vec3(a0 + l, sc*min(st, 1.0));
}

// ── Style 3 Transverse Line (1923) ──
// クリームの地。左下から右上へ上る黒い線が全体を貫く (最前面)。左は面 (淡黄の大三角・褐色の三角と、その中の小さな画面)、
// 右は大きな黒い円弧と線の束 (右ほど密 = 抵抗と終止)。上は軽い細線・格子・小円、下は重い黒の形
vec3 kd_trans(vec2 fc){
  KdFx f = kd_fx(fc);
  kd_fxFit(f);
  f.q = f.q/1.22 + vec2(0.02, -0.01); f.aa /= 1.22;   // 画面からはみ出す大きさに (主軸の両端・大三角・右の円が縁で切れる)
  vec2 q = f.q, q0 = f.q;
  float era, ek = kd_fxEra(f, era);
  vec3 tm;
  float aa = f.aa, th = f.th, sz = f.sz, AX = 1.70*kd_fxAx(f), K = 0.96;   // 横の広げ方はキャンバスの幅に合わせる
  float pr = 1.0 + 0.05*exp(-3.0*fract(f.bq))*f.kick;
  float sp = uKdSpin*0.01, mv = uKdMotion*0.01, Bt = f.B*2.2;   // 回転と滑りの量。要素ごとに周期と位相をずらして揺らす
  vec3 ink = uKdInk;
  vec3 col = kd_fxC(vec3(238,232,210), 8);
  float cov = 0.0, s, lw = 0.0016*th;
  vec3 red = kd_fxC(vec3(210,55,40),1), ora = kd_fxC(vec3(228,120,45),3), yel = kd_fxC(vec3(240,200,60),3), blu = kd_fxC(vec3(40,55,130),2);
  vec3 grn = kd_fxC(vec3(70,135,95),7), wht = kd_fxC(vec3(246,244,236),8);
  // 面: 淡黄の大三角、褐色の三角、その中の白い画面
  tm = kd_trMove(f, q0, era, ek, 0, 0, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 0.0, true);
  vec2 o = kd_fxJ(f, vec2(0.0), 0.0);
  vec2 yc = kd_u(vec2(0.56, 0.47), AX);
  vec2 qy = kd_srot(q - yc, 0.07*sp*sin(Bt*0.21)) + yc;
  kd_fxFill(col, cov, kd_tri(qy - o, kd_u(vec2(0.42, 0.02), AX), kd_u(vec2(0.75, 0.58), AX), mix(kd_u(vec2(0.75, 0.58), AX), kd_u(vec2(0.50, 0.80), AX), s)), kd_fxC(vec3(234,226,160),3), 1.0, aa);
  tm = kd_trMove(f, q0, era, ek, 0, 1, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 1.0, true);
  o = kd_fxJ(f, vec2(0.0), 1.0) + 0.012*mv*vec2(sin(Bt*0.16), cos(Bt*0.13));
  vec2 B0 = kd_u(vec2(0.03, 0.43), AX), B1 = kd_u(vec2(0.43, 0.37), AX), B2 = kd_u(vec2(0.37, 0.78), AX), B3 = kd_u(vec2(0.12, 0.98), AX);
  vec2 bc = 0.25*(B0 + B1 + B2 + B3);
  float bs = max(s, 0.02);
  kd_fxFill(col, cov, kd_fxQuad(q - o, mix(bc, B0, bs), mix(bc, B1, bs), mix(bc, B2, bs), mix(bc, B3, bs)), kd_fxC(vec3(150,128,88),9), 1.0, aa);
  vec2 W0 = kd_u(vec2(0.10, 0.51), AX), W1 = kd_u(vec2(0.33, 0.47), AX), W2 = kd_u(vec2(0.29, 0.76), AX), W3 = kd_u(vec2(0.15, 0.80), AX);
  vec2 wc = 0.25*(W0 + W1 + W2 + W3);
  kd_fxFill(col, cov, kd_fxQuad(q - o, mix(wc, W0, bs), mix(wc, W1, bs), mix(wc, W2, bs), mix(wc, W3, bs)), wht, 1.0, aa);
  // 白い画面の中: 緑の円・黒い点・赤い三角・小さな格子・交差する細線 (絵の中の絵)
  s = kd_fxEnv(f, 2.0, false);
  vec2 P = kd_u(vec2(0.20, 0.63), AX) + o;
  float r = 0.05*sz*s;
  if(r > 1e-5){
    kd_fxFill(col, cov, length(q - P) - r, grn, 1.0, aa);
    kd_fxFill(col, cov, length(q - kd_u(vec2(0.26, 0.56), AX) - o) - r*0.5, ink, 1.0, aa);
    kd_fxFill(col, cov, kd_tri(q - o, kd_u(vec2(0.13, 0.58), AX), kd_u(vec2(0.18, 0.53), AX), kd_u(vec2(0.18, 0.60), AX)), red, 1.0, aa);
    vec2 gp = (q - kd_u(vec2(0.21, 0.72), AX) - o)/(0.035*sz*s);
    float gd = max(min(abs(fract(gp.x*2.0) - 0.5), abs(fract(gp.y*2.0) - 0.5))*0.5*0.035*sz*s - lw*0.5, kd_box(gp, vec2(1.0))*0.035*sz*s);
    kd_fxFill(col, cov, gd, ink, 1.0, aa);
    float dl = kd_fxSeg(q - o, kd_u(vec2(0.12, 0.70), AX), kd_u(vec2(0.31, 0.52), AX), s);
    dl = min(dl, kd_fxSeg(q - o, kd_u(vec2(0.14, 0.55), AX), kd_u(vec2(0.29, 0.74), AX), s));
    dl = min(dl, kd_fxSeg(q - o, kd_u(vec2(0.11, 0.62), AX), kd_u(vec2(0.30, 0.66), AX), s));
    kd_fxFill(col, cov, dl - lw*0.6, ink, 1.0, aa);
  }
  // 右: 大きな円 (左上が黒い三日月、中は明るく、色の弧と白い歯の列)。外へ流れる細い弧
  tm = kd_trMove(f, q0, era, ek, 0, 2, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 3.0, true);
  vec2 C = kd_fxJ(f, kd_u(vec2(0.80, 0.35), AX), 3.0);
  float R = 0.165*1.43*K*sz*s*pr*uKdGreat*0.01;
  if(R > 1e-5){
    float dc = length(q - C) - R;
    kd_fxFill(col, cov, dc, kd_fxC(vec3(244,240,226),8), 1.0, aa);
    vec2 dir = normalize(q - C);
    float t = dot(dir, normalize(vec2(-0.7, 0.7)));
    kd_fxFill(col, cov, max(dc, -(length(q - C - vec2(0.14, -0.14)*R) - R*0.95)), mix(ink, kd_fxC(vec3(120,118,112),0), floor(clamp(0.5 - 0.5*t, 0.0, 1.0)*4.0)/4.0), 1.0, aa);
    vec2 Ci = C + vec2(0.10, -0.12)*R;
    for(int k = 0; k < 4 + int(min(uKdSpeed, 0.0)); k++){
      float fk = float(k);
      vec3 c = k == 0 ? ora : k == 1 ? grn : k == 2 ? kd_fxC(vec3(60,90,190),2) : red;
      float ro = 0.45*sp*sin(Bt*(0.18 + 0.05*fk) + fk*1.7)*(mod(fk, 2.0) < 1.0 ? 1.0 : -1.0);
      kd_fxFill(col, cov, kd_fxArc(q, Ci, R*(0.40 + 0.11*fk), 3.4 + 0.15*fk + ro, 5.9 - 0.2*fk + ro, s) - R*0.025, c, 1.0, aa);
    }
    vec2 tp = kd_srot(q - Ci, 0.35 + 0.30*sp*sin(Bt*0.23));
    float teeth = max(abs(tp.y - R*0.30 + abs(fract(tp.x/(R*0.11)) - 0.5)*R*0.14) - R*0.035, abs(tp.x + R*0.05) - R*0.42);
    kd_fxFill(col, cov, max(teeth, dc), wht, 1.0, aa);
    kd_fxFill(col, cov, max(abs(length(q - Ci - vec2(-0.45, 0.10)*R) - R*0.08) - R*0.025, dc), ink, 1.0, aa);
    kd_fxFill(col, cov, length(q - Ci - vec2(-0.45, 0.10)*R) - R*0.035, grn, 1.0, aa);
    float da = 1e3;
    for(int k = 0; k < 4 + int(min(uKdSpeed, 0.0)); k++){
      float fk = float(k);
      da = min(da, kd_fxArc(q, C + vec2(-0.25 + 0.12*fk, 0.15)*R, R*(1.05 + 0.10*fk), -1.6 + 0.1*fk + 0.35*sp*sin(Bt*0.27 + fk*0.9), 0.1 + 0.25*sp*sin(Bt*0.19 + fk*1.3), s));
    }
    kd_fxFill(col, cov, da - lw*0.7, ink, 1.0, aa);
  }
  // 左上: 紺の円盤 (色の点) と、それを抱える橙の弧
  tm = kd_trMove(f, q0, era, ek, 1, 0, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 4.0, false);
  P = kd_fxJ(f, kd_u(vec2(0.17, 0.28), AX), 4.0);
  r = 0.07*1.43*K*sz*s*pr;
  if(r > 1e-5){
    kd_fxFill(col, cov, length(q - P) - r, blu, 1.0, aa);
    float oa = Bt*0.35*sp;
    kd_fxFill(col, cov, length(q - P - kd_srot(vec2(0.3, 0.2), oa)*r) - r*0.10, yel, 1.0, aa);
    kd_fxFill(col, cov, length(q - P - kd_srot(vec2(-0.25, -0.35), oa)*r) - r*0.09, grn, 1.0, aa);
    kd_fxFill(col, cov, length(q - P - kd_srot(vec2(0.05, -0.05), -oa*2.0)*r) - r*0.07, red, 1.0, aa);
    float ob = 0.6*sp*sin(Bt*0.2);
    kd_fxFill(col, cov, kd_fxArc(q, P, r*1.22, 1.5 + ob, 3.3 + ob, s) - r*0.05, ora, 1.0, aa);
  }
  // 上: 斜めの網 (格子)、赤い三角とそこから開く細線、黒白の的
  tm = kd_trMove(f, q0, era, ek, 1, 1, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 5.0, false);
  vec2 G0 = kd_u(vec2(0.22, 0.03), AX), Gx = kd_u(vec2(0.31, 0.06), AX) - G0, Gy = kd_u(vec2(0.25, 0.20), AX) - G0;
  vec2 gq = q - G0;
  float det = Gx.x*Gy.y - Gx.y*Gy.x;
  vec2 gu = vec2(gq.x*Gy.y - gq.y*Gy.x, Gx.x*gq.y - Gx.y*gq.x)/det;
  if(s > 0.01){
    float gl = min(abs(fract(gu.x*6.0) - 0.5), abs(fract(gu.y*6.0) - 0.5))/6.0*min(length(Gx), length(Gy));
    gl = max(gl - lw*0.5, max(max(-gu.x, gu.x - 1.0), max(-gu.y, gu.y - s))*min(length(Gx), length(Gy)));
    kd_fxFill(col, cov, gl, ink, 1.0, aa);
  }
  tm = kd_trMove(f, q0, era, ek, 1, 2, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 6.0, false);
  vec2 T0 = kd_u(vec2(0.52, 0.18), AX), T1 = kd_u(vec2(0.61, 0.10), AX), T2 = kd_u(vec2(0.60, 0.20), AX);
  vec2 tc = (T0 + T1 + T2)/3.0;
  if(s > 1e-3){
    kd_fxFill(col, cov, kd_tri(q, mix(tc, T0, s), mix(tc, T1, s), mix(tc, T2, s)), red, 1.0, aa);
    float df = 1e3;
    for(int k = 0; k < 5 + int(min(uKdSpeed, 0.0)); k++) df = min(df, kd_fxArc(q, T0 + vec2(-0.05, -0.10), 0.20 + 0.012*float(k), 0.55 - 0.12*sp*sin(Bt*0.31), 1.15 + 0.10*sp*sin(Bt*0.31 + float(k)*0.4), s));
    kd_fxFill(col, cov, df - lw*0.6, ink, 1.0, aa);
  }
  tm = kd_trMove(f, q0, era, ek, 1, 3, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 7.0, false);
  P = kd_fxJ(f, kd_u(vec2(0.37, 0.28), AX), 7.0);
  r = 0.04*K*sz*s*pr;
  if(r > 1e-5){
    float ra = length(q - P), aD = atan(q.y - P.y, q.x - P.x) + Bt*0.5*sp;
    kd_fxFill(col, cov, length(vec2(ra - r*1.15, (fract(aD/6.283185*18.0) - 0.5)*ra*0.35)) - r*0.10, ink, 1.0, aa);
    kd_fxFill(col, cov, ra - r, wht, 1.0, aa);
    kd_fxFill(col, cov, abs(ra - r*0.62) - r*0.17, ink, 1.0, aa);
    kd_fxFill(col, cov, ra - r*0.18, ink, 1.0, aa);
  }
  // 中: 白黒の市松と、赤い三角を乗せた褐色の円
  tm = kd_trMove(f, q0, era, ek, 1, 4, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 8.0, false);
  kd_fxCheck(col, cov, q, kd_fxJ(f, kd_u(vec2(0.535, 0.42), AX), 8.0), 0.075*sz*s, -0.25 + 0.5*sp*sin(Bt*0.14), 5.0, true, f.seed, 1.0, aa);
  tm = kd_trMove(f, q0, era, ek, 1, 5, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 9.0, false);
  P = kd_fxJ(f, kd_u(vec2(0.47, 0.55), AX), 9.0);
  r = 0.05*K*sz*s;
  if(r > 1e-5){
    kd_fxFill(col, cov, length(q - P) - r, kd_fxC(vec3(165,80,50),9), 1.0, aa);
    kd_fxFill(col, cov, kd_tri(q - P, vec2(-0.6, -0.4)*r, vec2(0.7, -0.2)*r, vec2(0.0, 0.8)*r), red, 1.0, aa);
  }
  // 下 (重い): 紺の扇・緑の四辺形・黒い四角・左下の黒い平行四辺形の列・太い黒の弧
  tm = kd_trMove(f, q0, era, ek, 1, 6, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 10.0, false);
  o = kd_fxJ(f, vec2(0.0), 10.0);
  kd_fxFill(col, cov, kd_fan(q - o, kd_u(vec2(0.30, 0.70), AX), -2.1, 0.30, 0.13*sz*s), kd_fxC(vec3(60,50,120),4), 1.0, aa);
  kd_fxFill(col, cov, kd_fxQuad(q - o, kd_u(vec2(0.50, 0.71), AX), kd_u(vec2(0.57, 0.68), AX), kd_u(vec2(0.56, 0.80), AX), mix(kd_u(vec2(0.56, 0.80), AX), kd_u(vec2(0.48, 0.83), AX), s)), grn, 1.0, aa);
  kd_fxFill(col, cov, kd_box(kd_srot(q - o - kd_u(vec2(0.43, 0.88), AX), 0.2), vec2(0.028*sz*s)), ink, 1.0, aa);
  for(int k = 0; k < 4 + int(min(uKdSpeed, 0.0)); k++){
    vec2 pp = kd_srot(q - o - kd_u(vec2(0.04 + 0.025*float(k), 0.80 + 0.035*float(k)), AX), 0.5);
    kd_fxFill(col, cov, kd_box(pp + vec2(pp.y*0.6, 0.0), vec2(0.016, 0.008)*sz*s), ink, 1.0, aa);
  }
  tm = kd_trMove(f, q0, era, ek, 1, 7, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 11.0, false);
  kd_fxFill(col, cov, kd_fxTaper(q, kd_u(vec2(0.50, 0.95), AX), kd_u(vec2(0.62, 0.70), AX), kd_u(vec2(0.78, 0.72), AX), 0.010*th, s), ink, 1.0, aa);
  // 右上と右下の橙の円 (右上の円を細い黒線が貫く)
  tm = kd_trMove(f, q0, era, ek, 1, 8, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 12.0, false);
  P = kd_fxJ(f, kd_u(vec2(0.87, 0.05), AX), 12.0);
  kd_fxFill(col, cov, length(q - P) - 0.032*sz*s*pr, ora, 1.0, aa);
  kd_fxFill(col, cov, kd_fxSeg(q, P + vec2(-0.05, -0.06), P + vec2(0.06, 0.07), s) - lw*1.5, ink, 1.0, aa);
  tm = kd_trMove(f, q0, era, ek, 1, 9, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 13.0, false);
  P = kd_fxJ(f, kd_u(vec2(0.94, 0.87), AX), 13.0);
  kd_fxFill(col, cov, length(q - P) - 0.035*sz*s*pr, ora, 1.0, aa);
  // 右下の一点から開く細線の束
  tm = kd_trMove(f, q0, era, ek, 1, 10, AX); q = tm.xy; aa = f.aa/tm.z;
  s = kd_fxEnv(f, 14.0, false);
  vec2 F = kd_fxJ(f, kd_u(vec2(0.68, 0.74), AX), 14.0);
  float db = 1e3;
  for(int k = 0; k < 12 + int(min(uKdSpeed, 0.0)); k++){
    float fk = float(k), a = -0.55 + fk*0.13 + 0.18*sp*sin(Bt*0.33 - fk*0.45), L = (0.18 + 0.06*fract(fk*0.618))*sz*s*(1.0 + 0.15*mv*sin(Bt*0.4 + fk));
    db = min(db, kd_fxSeg(q, F, F + L*vec2(cos(a), sin(a)), s));
  }
  kd_fxFill(col, cov, db - lw*0.55, ink, 1.0, aa);
  q = q0; aa = f.aa;
  // 細線 (数 = 要素の数の半分): 対角からずらした鋭い角度で、右と下ほど多い (右 = 終止・密、下 = 重い)
  int n = int(clamp(uKdCount*0.5, 3.0, 40.0));
  float dn = 1e3;
  for(int i = 0; i < n; i++){
    float id = float(i);
    vec4 h = kd_h4(vec3(id, 51.0, f.seed + 3.0));
    float e = kd_fxEnv(f, 40.0 + id, false);
    vec2 u0 = vec2(pow(h.x, 0.65), pow(h.y, 0.75));
    float a = (h.z < 0.5 ? 0.40 : 2.45) + (h.w - 0.5)*0.55;
    vec2 S0 = kd_u(u0, AX) + 0.05*mv*sin(Bt*(0.15 + 0.15*h.x) + id*2.1)*vec2(cos(a), sin(a));
    dn = min(dn, kd_fxSeg(q, S0, S0 + (0.08 + 0.20*fract(h.w*5.3))*sz*vec2(cos(a), sin(a)), e));
  }
  kd_fxFill(col, cov, dn - lw*0.6, ink, 1.0, aa);
  // 上を横切る長い細線
  s = kd_fxEnv(f, 15.0, false);
  float dt = kd_fxSeg(q, kd_u(vec2(0.04, 0.17), AX), kd_u(vec2(0.62, 0.02), AX), s);
  dt = min(dt, kd_fxSeg(q, kd_u(vec2(0.55, 0.24), AX), kd_u(vec2(0.99, 0.05), AX), s));
  kd_fxFill(col, cov, dt - lw*0.6, ink, 1.0, aa);
  // 太い黒の鉤 (左上から下へ巻く)
  s = kd_fxEnv(f, 16.0, true);
  o = kd_fxJ(f, vec2(0.0), 16.0);
  kd_fxFill(col, cov, kd_fxTaper(q - o, kd_u(vec2(0.31, 0.10), AX), kd_u(vec2(0.37, 0.50), AX) + 0.05*mv*vec2(sin(Bt*0.24), 0.3*cos(Bt*0.24)), kd_u(vec2(0.47, 0.93), AX), 0.008*th, s), ink, 1.0, aa);
  // 横切る黒い線 (左下 → 右上へ上る主軸。右上の端は白黒の目盛り)。最前面
  s = kd_fxEnv(f, 17.0, true);
  vec2 A0 = kd_fxJ(f, kd_u(vec2(0.07, 0.96), AX), 17.0), A2 = kd_fxJ(f, kd_u(vec2(0.87, 0.02), AX), 17.5);
  vec2 Am = 0.5*(A0 + A2);
  float aw = 0.05*sp*sin(Bt*0.12);
  A0 = Am + kd_srot(A0 - Am, aw); A2 = Am + kd_srot(A2 - Am, aw);
  vec2 A1 = Am + vec2(-0.02, 0.03)*(1.0 + 1.2*mv*sin(Bt*0.29));
  float wA = 0.013*th*uKdAxis*0.01;
  kd_fxFill(col, cov, kd_fxTaper(q, A0, A1, A2, wA, s), ink, 1.0, aa);
  vec2 ad = normalize(A2 - A0), an = vec2(-ad.y, ad.x);
  float au = dot(q - A0, ad)/length(A2 - A0);
  float tick = max(abs(dot(q - mix(A0, A2, 0.86), an)) - wA*1.2, max(abs(au - 0.86) - 0.06, -(abs(fract(au*90.0 - Bt*0.5*mv) - 0.5) - 0.25)*length(A2 - A0)/90.0));
  if(s > 0.9) kd_fxFill(col, cov, tick, wht, 1.0, aa);
  if(uKdGrain > 0.0){ float nz = kd_vn(q*70.0)*0.5 + kd_vn(q*600.0)*0.3 + kd_vn(q*6.0)*0.2; col *= 1.0 + (nz - 0.5)*uKdGrain*0.0012; }
  vjDepth = clamp(cov*0.9, 0.0, 1.0);
  bgAlpha = 1.0 - (1.0 - cov)*uKdClear*0.01;
  return col*bgAlpha;
}

// ── Style 4 Composition II ──
// 白い紙。透ける褐色の大三角 (乗算) を軸に、黒い輪の的、朱の線、黒い長い楔が交わる。
// 三角の中と縁に 橙・黄・水色・青・白の円と四角と三角、黒の棒と半円、細い弧と波線、小さな点。色面は乗算で重なる。
// 小さな形と細い線の束は横いっぱいに散り、全体は画面からはみ出す大きさ
// 主役の色の引き直し (構成が替わるたびに作品の色の組から選び、フェードで移る)。h = 0..1 大三角 / 2..3 主軸の線 / 4..5 的の輪
vec3 kd_c2Lead(float h){
  return h < 0.45 ? kd_fxC(vec3(172,124,102),0) : h < 0.65 ? kd_fxC(vec3(196,164,104),3) : h < 0.82 ? kd_fxC(vec3(134,154,172),6) : h < 2.0 ? kd_fxC(vec3(190,134,136),5)
       : h < 2.60 ? kd_fxC(vec3(226,62,36),1) : h < 2.80 ? kd_fxC(vec3(30,100,200),2) : h < 4.0 ? kd_fxC(vec3(240,150,30),3)
       : h < 4.50 ? kd_fxC(vec3(30,100,200),2) : h < 4.75 ? kd_fxC(vec3(226,62,36),1) : kd_fxC(vec3(60,150,100),7);
}
vec3 kd_comp2b(vec2 fc){
  KdFx f = kd_fx(fc);
  kd_fxFit(f);
  f.q /= 1.25; f.aa /= 1.25;   // 画面からはみ出す大きさに (配置の範囲 f.hw × f.hh はそのまま = 縁で切れる)
  vec2 q = f.q;
  float aa = f.aa, th = f.th, sz = f.sz, mv = uKdMotion*0.01, ov = uKdOverlap*0.01;
  float pr = 1.0 + 0.05*exp(-3.0*fract(f.bq))*f.kick;
  vec3 ink = uKdInk, wht = kd_fxC(vec3(250,248,242),8);
  vec3 col = kd_fxC(vec3(246,243,236), 8);
  float cov = 0.0, lw = 0.0016*th, gen;
  // 骨格 (種と、寿命の 4 倍の周期で引き直し、前の構成からイージングで移る): 大三角の 3 頂点、的の位置、朱の線と黒い楔の向き、主役の色
  float era, ek = kd_fxEra(f, era);
  vec4 hA = kd_fxEraH(f, era, ek, 13.0), hB = kd_fxEraH(f, era, ek, 29.0), hC = kd_fxEraH(f, era, ek, 43.0);
  vec4 hP = kd_h4(vec3(f.seed, era - 1.0, 43.0)), hN = kd_h4(vec3(f.seed, era, 43.0));   // 前と今の構成 (向きの選び分けと色に使う)
  sz *= kd_fxEraVar(f, era, ek);   // 構成ごとに全体の大きさが変わる (uKdSizeVar)
  vec2 Tc = (hA.xy - 0.5)*vec2(f.hw*0.9, f.hh*0.4);
  float ta = hA.z*6.283 + 0.04*mv*sin(f.B*0.05);
  float TR = sz*uKdGreat*0.01;
  // 三角の形も構成ごとに変わる: 3 頂点の向きの間隔と中心からの距離を広く振る (鋭く長い・平たい・正三角に近い)。横に長くなりやすい
  vec4 hT = kd_fxEraH(f, era, ek, 97.0);
  vec2 tsp = vec2(1.0 + 0.5*hT.x, 1.0);
  vec2 T0 = Tc + kd_dir(ta)*(0.16 + 0.50*hB.x*hB.x)*TR*tsp, T1 = Tc + kd_dir(ta + 1.3 + 1.5*hB.y)*(0.16 + 0.46*hB.z)*TR*tsp, T2 = Tc + kd_dir(ta + 3.6 + 1.4*hB.w)*(0.16 + 0.46*hA.w)*TR*tsp;
  // 細い弧 (的のまわりの軌道) と波線。面の下
  vec2 Oc = Tc + kd_dir(hC.x*6.283)*0.18*sz;
  float e = kd_fxEnvG(f, 20.0, gen), da = 1e3;
  for(int k = 0; k < 4 + int(min(uKdSpeed, 0.0)); k++){
    float fk = float(k), a0 = hC.y*6.283 + 0.3*fk + 0.2*mv*sin(f.B*0.07 + fk);
    da = min(da, kd_fxArc(q, Oc, (0.20 + 0.04*fk)*sz, a0, a0 + 2.2, e));
  }
  kd_fxFill(col, cov, da - lw*0.6, ink, 0.8, aa);
  e = kd_fxEnvG(f, 21.0, gen);
  vec4 hw = kd_h4(vec3(21.0, gen, f.seed));
  for(int k = 0; k < 3 + int(min(uKdSpeed, 0.0)); k++){
    vec2 W0 = vec2((hw.x - 0.5)*f.hw*1.5 + 0.03*float(k), (hw.y - 0.5)*f.hh + 0.12);
    float wy = W0.y - q.y, wx = q.x - W0.x - 0.012*sin(wy*40.0 + float(k) + f.B*0.3*mv);
    kd_fxFill(col, cov, max(abs(wx) - lw*0.6, max(-wy, wy - 0.16*e)), ink, 0.8, aa);
  }
  // 大三角 (乗算。一色で平らに塗る)
  if(TR > 1e-3){
    kd_fxMul(col, cov, kd_tri(q, T0, T1, T2), mix(kd_c2Lead(hP.x), kd_c2Lead(hN.x), ek), ov, aa);
  }
  // 主軸 = 朱の線 (左下 → 右上)、対軸 = 黒い長い楔 (先は的を指し、隙間 0.01〜0.03)。二つは三角の重心の近くで交わる
  float la = kd_lawAxis(f, hC.x), wa = mix(kd_lawCounter(la, hP.y, hP.w), kd_lawCounter(la, hN.y, hN.w), ek);
  vec2 X = Tc + (hC.zw - 0.5)*0.12;
  float wEnv = kd_fxEnv(f, 13.0, true), rT = 0.13*sz, gap = 0.01 + 0.02*hB.x;
  vec2 wd = kd_dir(wa), ld = kd_dir(la)*0.36*sz;
  vec2 lT = max(vec2(f.hw, f.hh) - rT - 0.03, vec2(0.02));
  float wl = mix(1.0, 0.6, smoothstep(0.6, 1.0, abs(wd.y))), dd = 0.47*sz*wl + gap + rT;   // 縦に近い楔は短く (画面の高さに的が入るように)
  if(dot(max(abs(X - wd*dd) - lT, 0.0), vec2(1.0)) < dot(max(abs(X + wd*dd) - lT, 0.0), vec2(1.0))) wd = -wd;   // 的が画面に入る向きを選ぶ
  vec2 A0 = X - wd*0.48*sz*wl;
  // 黒い輪の的: 楔の先から隙間をあけて置く。拍で輪が脈打つ
  vec2 P = kd_lawInset(f, A0 + wd*(0.95*sz*wl*wEnv + gap + rT), rT + 0.02);
  float r = rT*kd_fxEnv(f, 1.0, true);
  if(r > 1e-5){
    float ra = length(q - P);
    kd_fxFill(col, cov, ra - r, wht, 1.0, aa);
    kd_fxFill(col, cov, abs(ra - r*0.95*pr) - r*0.05, ink, 1.0, aa);
    kd_fxFill(col, cov, abs(ra - r*0.72) - r*0.035, ink, 1.0, aa);
    kd_fxFill(col, cov, abs(ra - r*0.55*pr) - r*0.012, ink, 1.0, aa);
    kd_fxFill(col, cov, abs(ra - r*0.36) - r*0.045, mix(kd_c2Lead(hP.w + 4.0), kd_c2Lead(hN.w + 4.0), ek), 1.0, aa);
    kd_fxFill(col, cov, ra - r*0.20, kd_fxC(vec3(150,110,60),3), 1.0, aa);
  }
  // 色の形 (数 = 要素の数の 0.6 倍): 三角の中と縁に集まる。大 2 : 中 : 小 の 3 段。塗る順は冷 → 赤 → 暖 で、形と色は uKdAccord で対応。小さな形は線の端・三角の頂点・的の縁の近くへ。3 番目の円は朱の線に貫かれる。乗算で重なる
  vec2 an[6] = vec2[6](X - ld, X + ld*1.2, T0, T1, T2, P);
  int n = int(clamp(uKdCount*0.6, 4.0, 48.0));
  for(int i = 0; i < n; i++){
    float id = float(i);
    e = kd_fxEnvG(f, 30.0 + id, gen);
    if(e <= 0.0) continue;
    vec4 h = kd_h4(vec3(id, gen, f.seed + 31.0)), h2 = kd_h4(vec3(id, gen, f.seed + 47.0)), hp = kd_h4(vec3(id, gen, f.seed + 53.0));
    int cls = kd_lawClass(id/float(n));
    float tier = kd_lawTier(h.z, h.w, i < 2 ? 1.0 : 0.0);
    vec2 E = Tc + kd_dir(h.x*6.283)*sqrt(h.y)*(i < 6 ? vec2(f.hw*0.80, 0.30) : vec2(f.hw*1.20, 0.46)) + 0.012*mv*vec2(sin(f.B*0.07 + id*2.3), cos(f.B*0.05 + id*1.7));
    float rr = sz*0.10*tier*kd_lawSize(f, E)*e*kd_lawPulse(cls, 20.0*(pr - 1.0));
    if(rr < 1e-5) continue;
    if(tier < 0.3) E = kd_lawNear(E, an[int(hp.x*5.999)], hp.y*6.283, hp.z, rr, hp.w);   // 小さな形は線の端・頂点・的の縁の近く
    float k = h2.w;
    if(i == 2){ E = X + ld*(h.x - 0.5) + vec2(-ld.y, ld.x)/max(length(ld), 1e-4)*(0.3 + 0.4*h.y)*rr*(h.z < 0.5 ? -1.0 : 1.0); k = 0.5 + 0.4*h2.w; }   // 朱の線は円の中心から半径の 0.3〜0.7 を通る
    E = kd_lawInset(f, E, 0.06);
    if(length(q - E) > rr*1.5 + aa) continue;
    vec2 lp = kd_srot(q - E, kd_lawAngle(la, wa, h2.x, h2.y) + 0.08*mv*sin(f.B*0.11 + id));
    int ty = i == 2 ? 0 : kd_lawForm(cls, h2.y, h2.z);
    if(k < 0.16){   // 小さな的: 白い円・黒い輪・黄・橙の芯
      float ra = length(lp);
      kd_fxFill(col, cov, ra - rr, wht, 1.0, aa);
      kd_fxFill(col, cov, abs(ra - rr*0.96) - rr*0.05, ink, 1.0, aa);
      kd_fxFill(col, cov, ra - rr*0.70, kd_fxC(vec3(246,210,60),3), 1.0, aa);
      kd_fxFill(col, cov, ra - rr*0.32, kd_fxC(vec3(240,150,30),3), 1.0, aa);
    } else if(k < 0.30) kd_fxFill(col, cov, kd_fxShape(lp, ty == 1 ? 3 : ty == 3 ? 2 : ty, rr*0.6, 2.2), ink, 1.0, aa);   // 黒: 棒・半円・四角・点
    else if(k < 0.40) kd_fxFill(col, cov, length(lp) - rr, wht, 1.0, aa);                                              // 白い円 (三角に穴をあける)
    else {
      float kc = fract(k*7.31);
      vec3 c = cls == 0 ? (kc < 0.5 ? kd_fxC(vec3(30,100,200),2) : kd_fxC(vec3(60,160,225),6)) : cls == 1 ? kd_fxC(vec3(226,62,36),1)
             : (kc < 0.5 ? kd_fxC(vec3(240,150,30),3) : kd_fxC(vec3(246,210,60),3));
      kd_fxMul(col, cov, kd_fxShape(lp, ty == 3 ? 0 : ty, rr, ty == 1 ? 0.55 : 1.0), c, ov*0.8, aa);
    }
  }
  // 細い線 (三角を横切る): 3〜5 本の束 (等間隔か 1.3 倍ずつ広がる)。向きは基準の向きから。数 = 要素の数の 0.3 倍
  int nl = int(clamp(uKdCount*0.3, 6.0, 20.0));
  float dl = 1e3;
  for(int i = 0; i < nl; i++){
    int b = i/5, k = i - 5*b;
    float id = float(b);
    e = kd_fxEnvG(f, 70.0 + id, gen);
    vec4 h = kd_h4(vec3(id, gen, f.seed + 53.0));
    if(k >= kd_lawBundleN(h.x)) continue;
    float a = kd_lawAngle(la, wa, h.z, h.w), Ln = (0.15 + 0.3*h.w)*sz;
    vec2 S0 = Tc*0.5 + (h.xy - 0.5)*vec2(f.hw*1.9, 0.7) + vec2(-sin(a), cos(a))*kd_lawRepeat(k, h.y, 0.014*sz);
    dl = min(dl, kd_fxSeg(q, S0, S0 + kd_dir(a)*Ln, e));
  }
  kd_fxFill(col, cov, dl - lw*0.6, ink, 1.0, aa);
  // 朱の線 (主軸) と黒い長い楔 (対軸)。最前面
  float wA = th*uKdAxis*0.01;
  if(wEnv > 1e-3 && wA > 1e-4){
    kd_fxFill(col, cov, kd_fxSeg(q, X - ld, X + ld*(0.7 + 0.5*hA.x), wEnv) - 0.007*wA, mix(kd_c2Lead(hP.z + 2.0), kd_c2Lead(hN.z + 2.0), ek), 1.0, aa);
    vec2 wn = vec2(-wd.y, wd.x)*0.012*wA;
    kd_fxFill(col, cov, kd_tri(q, A0 + wn, A0 - wn, A0 + wd*0.95*sz*wl*wEnv), ink, 1.0, aa);
  }
  if(uKdGrain > 0.0){ float nz = kd_vn(q*70.0)*0.5 + kd_vn(q*600.0)*0.3 + kd_vn(q*6.0)*0.2; col *= 1.0 + (nz - 0.5)*uKdGrain*0.0012; }
  vjDepth = clamp(cov*0.9, 0.0, 1.0);
  bgAlpha = 1.0 - (1.0 - cov)*uKdClear*0.01;
  return col*bgAlpha;
}

vec3 kd_styled(vec2 fc, int st){
  bool fre = isFree();
  float bt = getBeat(), speed = uKdSpeed * 0.01, kk = uKdKick * 0.01;
  float bq = (fre ? time * 2.0 : bt) * speed;
  float B = fre ? bq : floor(bq) + mix(fract(bq), 1.0-pow(1.0-fract(bq),3.0), clamp(kk,0.0,1.0));
  float seed = uKdSeed * 1.37;
  float reseed = floor(uKdReseed + 0.5);
  if(reseed > 0.5) seed += floor((fre ? time*2.0 : bt) / reseed) * 17.31;
  vec4 sa = kd_h4(vec3(seed,3,7)), sb = kd_h4(vec3(seed,5,9));
  float per = max(uKdLife,2.0), rv = uKdReverse * 0.01;
  float h1 = rv > 0.0 ? max(1.0,floor(mix(12.0,1.0,rv)*(0.6+0.8*sb.y)+0.5)) : 1e5;
  float h2 = rv > 0.0 ? max(1.0,floor(mix(9.0,1.0,rv)*(0.6+0.8*sb.z)+0.5)) : 1e5;
  // 作品の骨格が読めるように運動を抑える。既存の運動量は上から倍率で掛かる。
  float motionGain = 0.22;
  float spin = uKdSpin * 0.01, flock = uKdFlock * 0.01;
  float rad = radians(uKdTurn) * (sb.x < 0.5 ? -1.0 : 1.0) * motionGain;
  float phase = sa.z * 6.283185;
  // 累積旋回を小さな往復へ写す。長時間でも作品の上下・左右を保つ。
  float rotation = 0.065*sin(kd_rot(B,per,phase,rad,h1,h2)) + 0.012*spin*kd_turn(B,per,phase);
  float lag = clamp(kd_rot(B-1.2*flock,per,phase,rad,h1,h2)-rotation,-0.2,0.2);
  float sv = uKdSizeVar * 0.01, xs = B/per;
  float sizeVar = exp2(sv * 0.12 * mix(kd_h(vec3(seed,floor(xs),41))*2.0-1.0,kd_h(vec3(seed,floor(xs)+1.0,41))*2.0-1.0,smoothstep(0.6,1.0,fract(xs))));
  float sz = uKdSize * 0.01 * sizeVar, great = uKdGreat * 0.01;
  KdSk sk = kd_skel(st, seed, sz, max(great, 0.001));
  // 骨格の横の広がりをキャンバスの幅に合わせる (16:9 のとき 1)。狭いキャンバスは下の fit で全体を縮める
  float skx = max(resolution.x/resolution.y, 1.55)/1.777778;
  if(abs(skx - 1.0) < 0.002) skx = 1.0;
  sk.F.x *= skx; sk.C.x *= skx; sk.M1.x *= skx; sk.M2.x *= skx; sk.ext *= skx;
  float axis = sk.tA;
  float thickGain = 0.72;
  float th = 0.0018 * uKdThick * 0.01 * thickGain;
  float mo = uKdMotion * 0.01 * motionGain;
  float halo = uKdHalo * 0.01 * 0.65;
  float wash = uKdWash * 0.01 * 0.38;
  float overlap = uKdOverlap * 0.01 * 0.85;
  vec3 weights = vec3(uKdPlanes/50.0,uKdLines/60.0,uKdPoints/35.0)
    * vec3(1.0,1.6,0.8);
  vec3 paper = kd_styleColor(st,0), ink = kd_styleColor(st,1);
  float zm = max(bgZoom,0.001), sc = 100.0/max(uKdScale,1.0);
  vec2 q0 = ((fc-0.5*resolution)/zm+bgCamPx)/resolution.y;
  float asp = resolution.x/resolution.y;
  // 正方形に近い作品は横長画面でも中央に収め、左右を余白にする。
  float fit = min(1.0,asp/1.55);
  vec2 focus = sk.F;
  float zf = 1.0+1.5*uKdZoomMove*0.01*(0.5-0.5*cos(B*0.19635));
  vec2 q = kd_srot(q0*sc/zf+focus*(1.0-1.0/zf),-rotation)/fit;
  float aa = sc/(zf*resolution.y*zm*fit);
  vec3 col = paper;
  float pb = 0.0;   // 地の塗り (透過の割合に入れる)
  float brush = 1.0;
  if(wash > 0.0){
    float cloud = kd_vn(q*3.1+seed);
    float warm = exp(-dot(q-vec2(-0.25,0.08),q-vec2(-0.25,0.08))*3.0);
    float cool = exp(-dot(q-vec2(0.33,-0.12),q-vec2(0.33,-0.12))*4.0);
    vec3 wc = kd_styleColor(st,4);
    vec3 cc = kd_styleColor(st,5);
    col = mix(col,wc,clamp(wash*(0.12+0.28*cloud)*warm,0.0,0.75));
    col = mix(col,cc,clamp(wash*(0.08+0.28*(1.0-cloud))*cool,0.0,0.70));
    float sky=(1.0-smoothstep(0.0,0.7,length(q-vec2(0.12,0.40))))*(0.6+0.4*cloud);
    float rose=1.0-smoothstep(0.0,0.65,length(q-vec2(-0.50,-0.30)));
    col=mix(col,kd_styleColor(st,7),clamp(sky*wash*0.24,0.0,0.4));
    col=mix(col,kd_styleColor(st,6),clamp(rose*wash*0.17,0.0,0.3));
  }
  float pl = 0.0, pt = 0.0;
  int N = int(clamp(floor(uKdCount+0.5),6.0,80.0)); // uniform 上限。要素の追加ループなし
  float total = dot(weights,vec3(1));
  float draw = uKdDraw*0.0045, pop = uKdPop*0.01;
  float cP = weights.x/max(total,1e-3), cL = (weights.x+weights.y)/max(total,1e-3), fN = float(max(N-4,1));
  float ord = uKdOrder*0.01, accord = uKdAccord*0.01, jump = uKdJump*0.0035;
  int nTop = 2;   // 骨格の線は色面の上に塗る
  for(int layer=0; layer<N; layer++){
    // 黒い骨格は色面の上。Count を変えても主役 4 枠は必ず残す。
    int i = layer < 4-nTop ? layer : layer < N-nTop ? layer+nTop : layer-(N-4);
    float fi = float(i);
    bool lead = i<4;
    vec4 hA = fract(vec4(0.618034,0.7548777,0.5698403,0.8566749)*(fi+1.0)+seed*vec4(0.731,0.377,0.913,0.559));
    float life = max(2.0,floor(per*(lead ? 3.0 : 1.0)*(0.6+0.8*hA.x)+0.5));
    float x = (B+floor(hA.y*life))/life, generation = floor(x);
    vec4 h = kd_h4(vec3(fi,generation,seed+3.0));
    if(!lead && (h.x<uKdRest*0.01 || total<=0.001)) continue;
    float tm = fract(x)*life, stepBeat = hA.z<0.4 ? 1.0 : hA.z<0.75 ? 2.0 : 4.0;
    float tf = tm/stepBeat;
    float tq = mix(tm,stepBeat*(floor(tf)+1.0-pow(1.0-fract(tf),4.0)),uKdRhythm*0.01);
    float f = tq/life, dr = max(draw*(lead ? 0.35 : 1.0),0.000001);
    float ei = clamp(f/dr,0.0,1.0), eo = clamp((1.0-f)/dr,0.0,1.0);
    float ein = ei*ei*(3.0-2.0*ei), eout = eo*eo*(3.0-2.0*eo);
    float s = mix(ein,kd_back(ei,1.2+1.8*pop),pop)*mix(eout,kd_back(eo,1.2+1.8*pop),pop);
    // 主役は消し切らず、出生・退出は小さな伸縮と濃淡で表す。後続は世代ごとに置き直すので、消えきってから移る。
    s = lead ? 0.90+0.10*s : s;
    vec4 j = fract(h.zwxy*91.3458+h.yxwz*47.853+0.37);
    KdEl el;
    int cat;
    if(lead){
      el = kd_lead(st, i, sk);
      cat = el.ty == 7 || el.ty == 12 || el.ty == 14 ? 1 : 0;
    } else {
      float uu = (float(i)-3.5)/fN;
      cat = uu < cP ? 0 : uu < cL ? 1 : 2;
      int rank = i - 4 - int(ceil((cat == 0 ? 0.0 : cat == 1 ? cP : cL)*fN - 1e-3));
      el = kd_detail(st, cat, max(rank,0), h, j, sk, sz, jump, ord, accord);
    }
    int ty = el.ty, colorId = el.col;
    float aspect = el.asp, variant = el.var;
    vec2 P = el.P;
    float angle = el.ang, r = el.r;
    float lineScale = 1.0;
    bool axisSlot = lead && i>=2;
    if(axisSlot && uKdAxis<=0.0) continue;
    if(lead && !axisSlot && great<=0.0) continue;
    if(axisSlot) lineScale=uKdAxis*0.01;
    if(!lead && cat>0 && colorId==1 && fract(j.y*7.3)<uKdColor*0.01) colorId=2+int(floor(j.z*7.0));
    P = kd_srot(P,lag*length(P)*flock);
    P *= 1.0+0.035*flock*sin(B*0.131);
    P += kd_srot(vec2(mo*(0.24*((1.0-eout)*(1.0-eout)-(1.0-ein)*(1.0-ein))+0.009*sin(B*0.21+j.x*6.28)),0.008*flock*sin(B*0.42+P.x*7.0)),axis);
    angle += 0.012*spin*sin(B*0.17+j.z*6.28);
    vec2 lp = kd_srot(q-P,-angle);
    float pulse = fre ? 0.25+0.25*sin(B*0.785+hA.w*6.28) : exp(-3.0*fract((bq+floor(hA.w*4.0))/stepBeat)*stepBeat)*kk;
    r *= s*(1.0+(ty<2 || ty==11 ? 0.035*pulse : 0.0));
    float pen = th*lineScale*(ty==7 ? 1.4 : 0.7);
    // 大円の光輪も含む保守的な境界。範囲外では色・距離を評価しない。
    float reach = r*(ty==0 ? 1.8 : 1.5)+pen*4.0+aa*2.0;
    if(max(abs(lp.x),abs(lp.y))>reach) continue;
    vec3 c = kd_styleColor(st,colorId);
    float d=1e3, a=0.0, op=lead ? 0.88+0.12*ein*eout : ein*eout;
    float edge=aa+r*0.006*uKdGrain*0.01;
    float rr=length(lp);
    if(ty==0 || ty==1 || ty==11){
      d=rr-r;
      if((ty==0 || ty==11) && (lead || ty==11 || h.y<0.35) && halo>0.0){
        float glow=(1.0-smoothstep(0.0,r*0.65,max(d,0.0)))*exp(-max(d,0.0)/max(r*0.16,aa))*step(0.0,d)*min(halo,2.0)*0.55*op;
        vec3 hc=kd_styleColor(st,lead ? 2 : colorId==4 ? 3 : colorId==3 ? 4 : colorId==2 ? 7 : 4);   // Composition VIII の小円は補色の光輪
        col=mix(col,hc,glow); pt=max(pt,glow);
      }
      if(ty==1){
        float band=floor(rr/max(r,aa)*3.0);
        c=band<1.0 ? ink : band<2.0 ? c : kd_styleColor(st,4);
      }
      if(lead && i==0){
        float inner=length(lp-vec2(-0.018,0.010));
        c=mix(ink,kd_styleColor(st,5)*0.68,kd_cover(inner-r*0.71,edge*2.0));
        c=mix(c,kd_styleColor(st,2),kd_cover(abs(inner-r*0.73)-r*0.018,edge)*0.48);
      }
      a=kd_cover(d,edge)*op;
      kd_glaze(col,pl,c,a,paper,overlap);
      float rim=kd_cover(abs(d)-pen,aa)*op;
      if(ty==1 || lead){ col=mix(col,ink,rim*0.65); pt=max(pt,rim); }
    } else if(ty==2 || ty==14){
      float halfWidth = ty==14 ? max(r*0.045*aspect*uKdThick*0.01*lineScale,aa*0.25) : r*0.42*aspect;
      d=kd_tri(lp,vec2(r,0),vec2(-r*0.65,halfWidth),vec2(-r*0.65,-halfWidth));
      a=kd_cover(d,aa)*op;
      if(variant>0.5) { a=kd_cover(abs(d)-pen,aa)*op; c=ink; }
      kd_glaze(col,pl,c,a,paper,colorId==1 ? 0.0 : overlap);
    } else if(ty==3 || ty==4 || ty==13){
      vec2 p=lp;
      vec2 boxSize=r*vec2(aspect,0.85);
      if(ty==13){
        // 各大面は葉・細胞・くびれた帯・雲として描き分ける。
        vec2 t=lp/max(r,aa);
        p.x += r*(0.18*sin(t.y*3.0+variant)+0.12*t.y*t.y);
        float lobes=variant==1.0 ? 5.0 : variant==3.0 ? 4.0 : 3.0;
        float contour=0.82+0.16*sin(atan(p.y,p.x)*lobes+variant);
        d=length(p/vec2(aspect,1.0))-r*contour;
      } else d=kd_box(p,boxSize);
      a=kd_cover(d,ty==13 ? edge*1.5 : edge)*op;
      if(ty==4){
        vec2 cell=floor((p/max(r,aa)+1.0)*3.0);
        float chk=mod(cell.x+cell.y,2.0);
        c=chk<0.5 ? paper : ink;
      }
      kd_glaze(col,pl,c,a,paper,overlap);
    } else if(ty==5){
      d=max(rr-r,-lp.y);
      a=kd_cover(d,edge)*op;
      kd_glaze(col,pl,c,a,paper,overlap);
      float rim=kd_cover(abs(rr-r)-pen,aa)*step(0.0,lp.y)*op;
      col=mix(col,ink,rim); pt=max(pt,rim);
    } else if(ty==6 || ty==8){
      float an=mod(atan(lp.y,lp.x)+6.283185,6.283185);
      float sweep=3.141593;
      float arc=ty==6 ? clamp(floor((rr/r-0.55)/0.16+0.5),0.0,3.0) : 0.0;
      float radius=ty==6 ? r*(0.55+arc*0.16) : r;
      float stroke=ty==6 ? max(pen,r*0.035*uKdThick*0.01*lineScale) : pen;
      d=abs(rr-radius)-stroke;
      d=max(d,max((1.0-eout)*sweep-an,an-ein*sweep)*r);
      a=kd_cover(d,aa)*op;
      if(ty==6) c=kd_styleColor(st,2+int(mod(float(colorId)+arc,7.0)));
      col=mix(col,c,a); pt=max(pt,a);
    } else if(ty==15){
      // 最寄りの放射線だけ距離評価。5 本の扇にループは不要。
      vec2 v=lp+vec2(r*0.7,0.0);
      float ray=clamp(floor(atan(v.y,v.x)/0.16+0.5),-2.0,2.0)*0.16;
      vec2 t=kd_srot(v,-ray);
      d=max(abs(t.y)-pen,max(-t.x,t.x-r*1.65*ein));
      a=kd_cover(d,aa)*op; col=mix(col,c,a); pt=max(pt,a);
    } else if(ty==16){
      vec2 cell=abs(mod(lp+r*0.10,r*0.20)-r*0.10);
      d=max(min(cell.x,cell.y)-pen,kd_box(lp,r*vec2(aspect,0.65)));
      a=kd_cover(d,aa)*op; col=mix(col,c,a); pt=max(pt,a);
    } else {
      float sx=lp.x+r, yy=lp.y;
      if(ty==9){
        float spacing=max(r*(variant>0.5 ? 0.035 : 0.075),aa*2.0);
        yy-=clamp(floor(yy/spacing+0.5),-2.0,2.0)*spacing;
      }
      if(ty==12) yy-=r*0.28*sin(lp.x/max(r,aa)*4.0+variant)+r*0.05*sin(lp.x/max(r,aa)*7.0);
      d=max(abs(yy)-pen,max(2.0*r*(1.0-eout)-sx,sx-2.0*r*ein));
      if(ty==10){
        float spacing=max(r*0.5,aa*3.0);
        float k=clamp(floor(sx/spacing+0.5),0.0,4.0);
        d=length(vec2(sx-k*spacing,lp.y))-r*0.13;
        d=max(d,max(2.0*r*(1.0-eout)-k*spacing,k*spacing-2.0*r*ein));
      }
      a=kd_cover(d,aa)*op; col=mix(col,c,a); pt=max(pt,a);
    }
  }
  col *= mix(1.0, 0.5 + 0.5*brush, pl);   // 要素も筆の筋で塗りむらを持つ
  if(uKdGrain>0.0){
    float grain=kd_vn(q0*70.0)*0.5+kd_vn(q0*600.0)*0.3+kd_vn(q0*6.0)*0.2;
    col *= 1.0+(grain-0.5)*uKdGrain*0.0014*0.8;
  }
  float painted=max(max(pl,pt),pb);
  vjDepth=clamp(max(max(pl*0.45,pb*0.2),pt*0.95),0.0,1.0);
  bgAlpha=1.0-(1.0-painted)*uKdClear*0.01;
  return col*bgAlpha;
}

// 絵具の粒立ち (全 Style の出口で 1 回)。1080p で 1.5px ほどの粒を 4 段の明暗に刻んで掛ける。塗った面 (vjDepth) に強く、地には 2 割。
// 色に掛けるだけなので面の縁はくっきりのまま。0 なら何もしない。盛り上がり (Impasto) は FX タブの Material 欄の Impasto を使う
vec3 kd_surface(vec3 col, vec2 fc){
  float grn = uKdNoise*0.01;
  if(grn <= 0.0) return col;
  vec2 p = ((fc - 0.5*resolution)/max(bgZoom, 0.001) + bgCamPx)/resolution.y;
  float n = floor(kd_h(vec3(floor(p*720.0), 3.0))*4.0)/3.0 - 0.5;
  return max(col*(1.0 + n*0.30*grn*mix(0.2, 1.0, clamp(vjDepth/0.9, 0.0, 1.0))), 0.0);
}

vec3 kd_work(vec2 fc){
  int style=int(clamp(floor(uKdStyle+0.5),0.0,4.0));
  if(style==0) return kd_original(fc);
  if(style==2) return kd_circles(fc);
  if(style==3) return kd_trans(fc);
  if(style==4) return kd_comp2b(fc);
  return kd_styled(fc,style);
}

vec3 bg_kandinsky(vec2 fc){ return kd_surface(kd_work(fc), fc); }
