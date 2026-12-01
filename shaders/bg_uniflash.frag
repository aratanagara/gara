// =====================================================
// bg_uniflash — 漫画の吹き出しがポンポン出ては消える (手描き風)
//   形: 丸 / 四角 / ふくらみ多角形 / もこもこ雲 / ギザギザ叫び (細かい・粗い) / ゆるい不定形 / 爆発 / ウニフラ。
//   丸い輪郭は滑らかな閉曲線、雲・多角形・トゲは 2 次ベジェで描き、縦横比を変えても形を保つ。
//   叫びは直線の鋸歯と内側へ反る弧で描き分け、爆発形は大小の尖りに線の強弱を付ける。
//   しっぽ (話者を指す三角) は付けない。各吹き出しはスケールのオーバーシュートで
//   ポップ出現し、少し膨らんでから縮んで消える。
//   手描きらしさ: 土台のいびつさ (完全な楕円にしない)、トゲ・もこもこの間隔と長さの不揃い、
//   筆圧の強弱と入り抜き、折り返しの内側に残るインクのたまりと淡いにじみ。
//   拍子頭には画面全体に集中線 (または平行線) がパッと入って消える。時計は拍
//   (beat モード = 入力の拍、drone モード = uBPM から作る拍)。
//   背景は黒 (vec3(0))、bgAlpha は線と吹き出しの実カバレッジ。中の塗りは背景色、線は uInk。
//   uPaper=100 で白地に黒インクの原稿モード (uInk は無視)。
// =====================================================

// @param uPerMin  0..12   = 1.0   @desc 1 拍あたりの個数の最小。拍ごとに最小〜最大の範囲でランダムな数を続けて出す (整数に丸める)
// @param uPerMax  0..12   = 5.0   @desc 1 拍あたりの個数の最大。両方 0 で吹き出しを出さない (整数に丸める)
// @param uRush    0..100  = 20.0  @desc 連打の確率。拍ごとに抽選し、当たった拍は個数を連打の最大まで増やして、間隔を半分に詰めて一気に出す。0 で連打しない
// @param uRushMax 0..16   = 10.0  @desc 連打する拍の個数の最大 (1 拍あたりの最大〜この数でランダム。整数に丸める)
// @param uLag     0..100  = 14.0  @desc タイミングのずらし幅。同じ拍で続けて出すとき、1 個ごとに遅らせる長さ (0〜0.5 拍)。小さいほどスポポポンと立て続けに出る。0 で拍頭に同時に出る
// @param uLagVar  0..100  = 60.0  @desc タイミングのばらつき。ずらし幅を 1 個ごとに乱数で伸び縮みさせ、1 個目も拍頭から少しずらす。0 で等間隔
// @param uHold    0..100  = 30.0  @desc 寿命。1 つの吹き出しが出ている長さ (0.5〜8 拍)
// @param uPopMin  10..300 = 110.0 @desc 出現 / 消失の速さの最小。吹き出しごとに最小〜最大の範囲でランダム。大きいほどポンと速く出て速く消える
// @param uPopMax  10..300 = 220.0 @desc 出現 / 消失の速さの最大
// @param uJumpMin 0..100  = 20.0  @desc ジャンプ率の最小。ポップ出現で大きさが行き過ぎて跳ねる量 (消えるときの膨らみも同じ)。吹き出しごとに最小〜最大の範囲でランダム。0 で跳ねずに滑らかに出る
// @param uJumpMax 0..100  = 80.0  @desc ジャンプ率の最大
// @param uSizeLo  4..60   = 8.0  @desc 大きさの最小 (画面高に対する %)
// @param uSizeHi  6..80   = 19.0  @desc 大きさの最大 (画面高に対する %)
// @param uAspLo   20..500 = 40.0  @desc 縦横比の最小 (横 / 縦 × 100。100 = 正円、小さいほど縦長)
// @param uAspHi   20..500 = 220.0 @desc 縦横比の最大 (横 / 縦 × 100。大きいほど横長)
// @param uSpread  20..200 = 115.0 @desc 吹き出しの出る範囲の広さ (画面に対する %)。100 で中心が画面いっぱい、100 を超えると画面の外にはみ出す吹き出しが増える
// @param uTiltVar 0..45   = 0.0   @desc 傾きのばらつき (度)。吹き出しごとに ±この角度までランダムに傾ける。0 で傾けない (既定)
// @param uWEllipse 0..100 = 50.0  @desc 楕円や肩の丸い会話枠の出やすさ (形ごとの比率。全部 0 なら丸だけ)
// @param uWBox    0..100  = 30.0  @desc 四角い吹き出し (ナレーション枠のような正確な長方形) の出やすさ。傾けない。角にたまりが付く
// @param uWPoly   0..100  = 50.0  @desc ふくらみ多角形の出やすさ。楕円に沿った 3〜8 本の辺 (三角形も出る。全体は傾けない) を、全部すぼませた吹き出しと全部膨らませた吹き出し (半々。角にたまりが付く)
// @param uWCloud  0..100  = 50.0  @desc もこもこ雲形の出やすさ
// @param uWShoutF 0..100  = 50.0  @desc ギザギザ叫び (直線で結ぶ細かいトゲ) の出やすさ
// @param uWShoutC 0..100  = 40.0  @desc 弧が内側へ反る叫び (粗いトゲ) の出やすさ
// @param uWWavy   0..100  = 40.0  @desc ゆるく波打つ不定形の出やすさ
// @param uWBoom   0..100  = 40.0  @desc 爆発形 (反った辺と筆の入り抜き、四隅が張った形も含む) の出やすさ
// @param uWUni    0..100  = 50.0  @desc ウニフラ (芯の楕円のまわりに細い放射線を並べる) の出やすさ
// @param uThick   4..100  = 30.0  @desc 線幅 (1080p で ×0.1 px)。爆発形は太さに強弱を付け、ウニフラは細く引く
// @param uSpikeN  4..80   = 18.0  @desc ギザギザ叫びのトゲの数 (細かい叫びの本数。粗い叫びは 0.45 倍)
// @param uSpikeVar 0..100 = 40.0  @desc トゲの数のばらつき (%)。吹き出しごとに ±この割合でトゲの数を変える。0 で全部同じ数
// @param uSpikes  6..64   = 26.0  @desc ウニフラの放射線の密度。楕円の周囲に、この値の約 2 倍の線を並べる
// @param uSharp   0..100  = 60.0  @desc トゲの鋭さ。大きいほど直線のトゲと放射線が長くなり、反りのある叫び・爆発形は谷が深くなる
// @param uBumps   5..24   = 8.0   @desc もこもこ数。雲形のふくらみの数の目安 (整数に丸める)
// @param uPeakMin 30..200 = 70.0  @desc 山谷の数の最小 (トゲ数・もこもこ数の目安に対する %)。吹き出しごとに最小〜最大の範囲で数を変える (雲・叫び・波打ち・爆発・ウニフラ)
// @param uPeakMax 30..200 = 150.0 @desc 山谷の数の最大 (トゲ数・もこもこ数の目安に対する %)
// @param uPosVar  0..100  = 65.0  @desc 山谷の位置のばらつき。間隔を不揃いにし、片側に寄せて偏らせる。0 で等間隔
// @param uDepthVar 0..100 = 60.0  @desc 山谷の深さ・大きさのばらつき。トゲの長さ、もこもこの大きさ、爆発の角の深さを 1 つずつ変える。0 で揃う
// @param uWobble  0..100  = 40.0  @desc いびつさ。輪郭の土台を卵形・片側がつぶれた形に崩す量と、線のわずかな揺らぎ。0 で正確な楕円
// @param uWeight  0..100  = 49.0  @desc 筆圧。線を押す太さと抜く細さ、放射線ごとの筆づかい。0 で筆圧は一定
// @param uPool    0..100  = 60.0  @desc 折り返しのにじみ。角や谷の内側に残るインクの濃さと広がり。0 でにじみなし
// @param uUniSolid 0..100 = 0.0   @desc ウニフラの芯を線の色で塗る量。0 = 芯は塗り (背景色) で、輪郭線を引かずまわりに放射線が並ぶ、100 = 芯もベタ塗り
// @param uFill    0..100  = 100.0 @desc 吹き出しの中の塗り (背景色)。0 で中が透けて線だけ
// @param uFx      0..100  = 100.0  @desc 拍子頭の集中線の濃さ。0 で出さない
// @param uFxEvery 1..8    = 1.0   @desc 集中線を入れる間隔 (何拍ごと。整数に丸める)
// @param uFxLife  5..100  = 45.0  @desc 集中線の寿命 (間隔に対する %)。パッと入って、この長さで消える
// @param uFxMix   0..100  = 25.0  @desc 平行線 (スピード線) の割合。片側の画面端から中央へ走って抜け、反対側には描かない。拍ごとに集中線か平行線かを抽選する。100 で平行線だけ
// @param uFxVert  0..100  = 15.0  @desc 縦線ドンの割合。画面の上から下まで途切れない縦線がドン！と入る拍の確率 (集中線・平行線より先に抽選)
// @param uFxDensity 10..100 = 55.0 @desc 集中線・平行線の本数
// @param uFxWeight 20..300 = 100.0 @desc 集中線・平行線の太さ (%)
// @param uFxHole  0..100  = 45.0  @desc 中心の空白の大きさ (縁はいびつに崩れる)
// @param uFxCX    -100..100 = 0.0 @desc 集中線の中心の横位置 (画面幅に対する %、0 = 中央)
// @param uFxCY    -100..100 = 0.0 @desc 集中線の中心の縦位置 (画面高に対する %、0 = 中央)
// @param uFxJitter 0..100 = 30.0  @desc 中心位置を拍ごとにずらす量
// @param uFxAngle -90..90 = 0.0   @desc 平行線の向き (度。0 = 水平)
// @param uDropRate 1..16  = 4.0   @desc ステージを左ドラッグしている間、カーソル位置へ吹き出しを連射する細かさ (1 拍あたりの数。C002 MANGA のマシンガンと同じ)
// @param uDropLife 0..100 = 25.0  @desc ドラッグで出した吹き出しの寿命 (1〜16 拍)。0 で消えない (同時に残るのは最大 32 個、古いものから消える)。C で全部消す
// @param uSeed    0..999  = 1.0   @desc 乱数シード
// @param uPaper   0..100  = 0.0   @desc 原稿モード。白地に黒インク (%)
// @param uInk     color   = #ffffff @desc 線とウニフラ・集中線の色 (原稿モードでは黒)
uniform float uPerMin;
uniform float uPerMax;
uniform float uRush;
uniform float uRushMax;
uniform float uLag;
uniform float uLagVar;
uniform float uHold;
uniform float uPopMin;
uniform float uPopMax;
uniform float uJumpMin;
uniform float uJumpMax;
uniform float uSizeLo;
uniform float uSizeHi;
uniform float uAspLo;
uniform float uAspHi;
uniform float uSpread;
uniform float uTiltVar;
uniform float uWEllipse;
uniform float uWPoly;
uniform float uWBox;
uniform float uWCloud;
uniform float uWShoutF;
uniform float uWShoutC;
uniform float uWWavy;
uniform float uWBoom;
uniform float uWUni;
uniform float uThick;
uniform float uSpikeN;
uniform float uSpikeVar;
uniform float uSpikes;
uniform float uSharp;
uniform float uBumps;
uniform float uPeakMin;
uniform float uPeakMax;
uniform float uPosVar;
uniform float uDepthVar;
uniform float uWobble;
uniform float uWeight;
uniform float uPool;
uniform float uUniSolid;
uniform float uFill;
uniform float uFx;
uniform float uFxEvery;
uniform float uFxLife;
uniform float uFxMix;
uniform float uFxVert;
uniform float uFxDensity;
uniform float uFxWeight;
uniform float uFxHole;
uniform float uFxCX;
uniform float uFxCY;
uniform float uFxJitter;
uniform float uFxAngle;
uniform float uDropRate;
uniform float uDropLife;
uniform float uSeed;
uniform vec4  uPlaced[32];    // ドラッグで出した吹き出し: 中心 (画面 px), 半径 (画面 px、0 なら大きさの範囲からランダム) (vj が渡す)
uniform vec4  uPlacedB[32];   // 生まれた time, 生まれた beat, 通し番号, 予備
uniform int   uPlacedN;
uniform float uPaper;
uniform vec3  uInk;

float uf_h(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// c1 = 0 で行き過ぎなし (3 次の ease-out)、大きいほど大きく跳ねる
float uf_easeOutBack(float t, float c1){
  float c3 = c1 + 1.0;
  float u = t - 1.0;
  return 1.0 + c3 * u * u * u + c1 * u * u;
}

// 拍の時計。beat モードは入力の拍 (getBeat())、drone モードは uBPM から作る (1 拍 = 60/BPM 秒。
// freeBeat() は 1 拍あたり 3 倍速いので使わない)
float uf_beats(){
  if(isFree()) return time * max(bpm, 1.0) / 60.0;
  return getBeat();
}

// 不揃いなセル分割。x を n 個に割るが、各境界を ±j/2 セルずつ乱数でずらす (j<1 で順序は保たれる)。
// per > 0 なら per 個で一周する (±π の継ぎ目で番号が回り込む)。戻り値 = (セル番号, セル内位置 -0.5..0.5, セル幅)
float uf_bnd(float i, float j, float per, float sd){
  float id = per > 0.0 ? mod(i, per) : i;
  return i + (uf_h(vec2(id * 1.37 + 0.5, sd)) - 0.5) * j;
}
vec3 uf_cell(float x, float j, float per, float sd){
  float i = floor(x);
  float b0 = uf_bnd(i, j, per, sd);
  float b1 = uf_bnd(i + 1.0, j, per, sd);
  if(x < b0){ i -= 1.0; b1 = b0; b0 = uf_bnd(i, j, per, sd); }
  else if(x >= b1){ i += 1.0; b0 = b1; b1 = uf_bnd(i + 1.0, j, per, sd); }
  float id = per > 0.0 ? mod(i, per) : i;
  return vec3(id, (x - b0) / max(b1 - b0, 1e-4) - 0.5, b1 - b0);
}

float uf_cross(vec2 a, vec2 b){ return a.x * b.y - a.y * b.x; }

// 2 次ベジェ A-C-D までの最短距離と、その点のパラメータ t。
// 距離の微分 = 0 の 3 次方程式を解く (カルダノ / 三角関数解)
vec2 uf_bez(vec2 p, vec2 A, vec2 C, vec2 D){
  vec2 a = C - A;
  vec2 b = A - 2.0 * C + D;
  vec2 d = A - p;
  float bb = dot(b, b);
  vec2 chord = D - A;
  if(bb < 0.0625 * dot(chord, chord)){
    // 浅い弧は直線への射影から補正する。直線に近づくと 3 次方程式の解は桁落ちする。
    float t = clamp(dot(p - A, chord) / max(dot(chord, chord), 1e-12), 0.0, 1.0);
    for(int k = 0; k < 2; k++){
      vec2 offset = d + (2.0 * a + b * t) * t;
      vec2 tangent = 2.0 * (a + b * t);
      t = clamp(t - dot(offset, tangent) / max(dot(tangent, tangent), 1e-12), 0.0, 1.0);
    }
    return vec2(length(d + (2.0 * a + b * t) * t), t);
  }
  float kk = 1.0 / bb;
  float kx = kk * dot(a, b);
  float ky = kk * (2.0 * dot(a, a) + dot(d, b)) / 3.0;
  float kz = kk * dot(d, a);
  float p3 = ky - kx * kx;
  float q3 = kx * (2.0 * kx * kx - 3.0 * ky) + kz;
  float h = q3 * q3 + 4.0 * p3 * p3 * p3;
  vec2 c2 = a * 2.0;
  if(h >= 0.0){
    h = sqrt(h);
    vec2 x = (vec2(h, -h) - q3) * 0.5;
    vec2 uv = sign(x) * pow(abs(x), vec2(1.0 / 3.0));
    float t = clamp(uv.x + uv.y - kx, 0.0, 1.0);
    vec2 q = d + (c2 + b * t) * t;
    return vec2(length(q), t);
  }
  float z = sqrt(-p3);
  float v = acos(clamp(q3 / (p3 * z * 2.0), -1.0, 1.0)) / 3.0;
  float m = cos(v);
  float n = sin(v) * 1.7320508;
  float t1 = clamp((m + m) * z - kx, 0.0, 1.0);
  float t2 = clamp((-n - m) * z - kx, 0.0, 1.0);
  vec2 q1 = d + (c2 + b * t1) * t1;
  vec2 q2 = d + (c2 + b * t2) * t2;
  float d1 = dot(q1, q1), d2 = dot(q2, q2);
  return d1 < d2 ? vec2(sqrt(d1), t1) : vec2(sqrt(d2), t2);
}

// 各曲線は中心から見た角度が単調。半直線を挟む端点だけを拾い、交点をベジェ上で求める。
float uf_bezCross(vec2 q, vec2 r, vec2 A, vec2 C, vec2 D){
  float a = uf_cross(r, A), c = uf_cross(r, D);
  if((a > 0.0) == (c > 0.0)) return 0.0;
  float side = a > 0.0 || c < 0.0 ? 1.0 : -1.0;
  float b = uf_cross(r, C) * side;
  a *= side;
  c *= side;
  float root = sqrt(max(b * b - a * c, 0.0));
  // t/(1-t) の正の根。分母の差が小さくなる側では等価なもう一方の式を使う。
  vec2 ratio = b >= 0.0 ? vec2(root + b, -c) : vec2(a, root - b);
  float t = ratio.x / max(ratio.x + ratio.y, 1e-12);
  vec2 hit = mix(mix(A, C, t), mix(C, D, t), t);
  return dot(hit - q, r) > 0.0 ? 1.0 : 0.0;
}

// 輪郭は単位円上で設計してから rad で伸縮する。A は楕円の離心角。
struct UfBase { vec2 rad; float wob; float q1; float q2; float q3; float cw; float pw; float rot; float arcBias; float n; float pj; float sd; float mode; };

// 卵形の半径と角度微分。上下か左右の片側だけをわずかにふくらませる。
vec2 uf_profile(UfBase U, vec2 dir){
  vec2 egg = U.q3 < PI ? vec2(dir.y, dir.x) : vec2(dir.x, -dir.y);
  float c2 = dir.x * dir.x - dir.y * dir.y, s2 = 2.0 * dir.x * dir.y;
  return vec2(1.0, 0.0) + U.wob * (0.055 * (U.q1 / PI - 1.0) * egg
       + 0.035 * (U.q2 / PI - 1.0) * vec2(c2, -2.0 * s2)
       + 0.012 * (U.q3 / PI - 1.0) * vec2(2.0 * c2 * c2 - 1.0, -8.0 * s2 * c2));
}
vec2 uf_E(UfBase U, float A){
  vec2 dir = vec2(cos(A), sin(A));
  return dir * uf_profile(U, dir).x * U.rad;
}
// i 番目の節 (山谷の境目) の角度。境目を乱数でずらし (位置のばらつき)、1 周期のゆがみで片側へ寄せる
float uf_nodeA(UfBase U, float i){
  float y = uf_bnd(i, U.pj, U.n, U.sd) / U.n * TAU;
  float a = y + U.cw * sin(y + U.pw) + U.rot;
  return a - 0.5 * U.arcBias * sin(2.0 * a);
}
// 点 q が何番目のセル (節 i と i+1 の間, 0..n-1) にいるか。ゆがみの逆写像はニュートン法で
float uf_cellOf(UfBase U, float angle){
  float a = angle;
  if(U.arcBias != 0.0){
    for(int k = 0; k < 3; k++) a -= (a - 0.5 * U.arcBias * sin(2.0 * a) - angle) / (1.0 - U.arcBias * cos(2.0 * a));
  }
  float x = a - U.rot;
  float y = x;
  for(int k = 0; k < 4; k++) y = y - (y + U.cw * sin(y + U.pw) - x) / (1.0 + U.cw * cos(y + U.pw));
  return uf_cell(fract(y / TAU) * U.n, U.pj, U.n, U.sd).x;
}

// フラッシュの二つの尖りを結ぶ弧。長い辺ほど深く反らせ、中央の余白を保つ。
vec2 uf_flashControl(vec2 a, vec2 b, vec2 rad, float bend){
  vec2 mid = (a + b) * 0.5 / rad;
  float dip = min(length((b - a) / rad) * bend, length(mid) * 0.69);
  return rad * (mid - normalize(mid) * dip);
}

// 最近接の折り返しからの位置と、そこから書き進める方向を組にして持つ。
void uf_fold(inout vec4 nearest, vec2 delta, vec2 outgoing){
  if(dot(delta, delta) < dot(nearest.xy, nearest.xy)) nearest = vec4(delta, outgoing);
}

// 符号付き距離 (外が正)、輪郭上の位置 (ペン圧)、角への近さ (たまり)。
// shape: 0=丸 1=雲 2=叫び細 3=叫び粗 4=不定形 5=爆発 6=ウニフラの芯 7=ふくらみ多角形 8=四角
vec3 uf_shapeSD(int shape, UfBase U, vec2 q, float reach, float bend0, float dv, float pv, out vec4 fold){
  fold = vec4(1e5, 1e5, 1.0, 0.0);
  vec2 local = q / U.rad;
  float rho = length(local);
  vec2 dir = rho > 0.0 ? local / rho : vec2(1.0, 0.0);
  float angle = atan(dir.y, dir.x);
  float phase = fract(angle / TAU);
  if(shape == 8){
    vec2 edge = abs(q) - U.rad;
    float dist = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0);
    vec2 quadrant = 2.0 * step(vec2(0.0), q) - 1.0;
    vec2 outgoing = quadrant.x == quadrant.y ? vec2(-quadrant.x, 0.0) : vec2(0.0, quadrant.x);
    fold = vec4(q - quadrant * U.rad, outgoing);
    float corner = 1.0 - smoothstep(0.0, 0.12 * min(U.rad.x, U.rad.y), length(edge));
    return vec3(dist, phase, corner);
  }
  if(shape == 0 || shape == 4 || shape == 6){
    vec2 profile = uf_profile(U, dir);
    if(shape != 6){
      // 六次の超楕円を混ぜ、会話枠にまっすぐな胴と丸い肩を持たせる。
      vec2 d2 = dir * dir, d4 = d2 * d2;
      float sum6 = dot(d4, d2);
      float boxR = pow(sum6, -1.0 / 6.0);
      float shoulder = U.wob * (shape == 4 ? 0.95 : (U.mode > 0.0 ? 0.12 : 1.85));
      profile += min(shoulder, 0.96) * vec2(boxR - 1.0,
                 boxR * dir.x * dir.y * (d4.x - d4.y) / sum6);
    }
    if(shape == 4){
      // 長い辺がわずかにうねる。肩の丸みを残して小さな揺れを重ねる。
      float a = angle + U.cw * sin(angle + U.pw);
      float da = 1.0 + U.cw * cos(angle + U.pw);
      float f = U.n * a + U.q1, g = (U.n + 2.0) * a + U.q2;
      profile += mix(0.045, 0.095, dv) * vec2(0.65 * cos(f) + 0.35 * cos(g),
                -da * (0.65 * U.n * sin(f) + 0.35 * (U.n + 2.0) * sin(g)));
    }
    vec2 normal = dir - vec2(-dir.y, dir.x) * (profile.y / profile.x);
    return vec3((rho - profile.x) / length(normal / U.rad), phase, 0.0);
  }
  float id = uf_cellOf(U, angle);
  float dmin = 1e9;
  float tb = 0.5;
  float cr = 0.0;
  vec2 rb;
  vec2 rdir = normalize(dir * U.rad);
  if(shape == 7){
    // ふくらみ多角形: 角と角を、少し膨らむ / すぼむ曲線でつなぐ (角は折り返しになり、たまりが付く)
    for(int k = -1; k <= 1; k++){
      float i = id + float(k);
      float A0 = uf_nodeA(U, i);
      float A1 = uf_nodeA(U, i + 1.0);
      vec2 P0 = uf_E(U, A0);
      vec2 P1 = uf_E(U, A1);
      if(U.n == 8.0){
        // 八角形は角を落とした会話枠。長い辺と短い面取りを作る。
        P0 = U.rad * sign(P0) * sqrt(abs(P0 / U.rad));
        P1 = U.rad * sign(P1) * sqrt(abs(P1 / U.rad));
      }
      float hi = mod(i, U.n);
      float h1 = uf_h(vec2(hi, U.sd + 8.0));
      vec2 mid = 0.5 * (P0 + P1);
      // 弦と楕円の弧の間隔を基準に反りを決める。三角形でも辺が張り出しすぎない。
      float bow = (U.n == 8.0 ? 0.02 : (U.mode > 0.0 ? -0.18 : 0.50)) * mix(1.0, mix(0.85, 1.15, h1), dv);
      vec2 C = mid + (uf_E(U, 0.5 * (A0 + A1)) - mid) * bow;
      uf_fold(fold, q - P0, C - P0);
      rb = uf_bez(q, P0, C, P1); if(rb.x < dmin){ dmin = rb.x; tb = rb.y; }
      cr += uf_bezCross(q, rdir, P0, C, P1);
    }
  } else if(shape == 1){
    // 雲: 節と節のあいだを丸いふくらみ (四分円に近い 2 本の曲線) でつなぎ、節は鋭い谷になる
    for(int k = -1; k <= 1; k++){
      float i = id + float(k);
      float A0 = uf_nodeA(U, i);
      float A1 = uf_nodeA(U, i + 1.0);
      vec2 P0 = uf_E(U, A0);
      vec2 P1 = uf_E(U, A1);
      float hi = mod(i, U.n);
      float h1 = uf_h(vec2(hi, U.sd + 1.0));
      vec2 chord = P1 - P0;
      vec2 lift = vec2(chord.y, -chord.x) * (0.44 + 0.25 * (h1 - 0.5) * dv);
      // 実際の房の幅で高さを決める。細長い楕円では制御点を房の扇形内に収める。
      float wedge = max(uf_cross(P0, P1), 1e-12);
      float lean0 = -uf_cross(P0, lift) / wedge;
      float lean1 = uf_cross(P1, lift) / wedge;
      float scale = 1.0 / max(1.0, max(lean0, lean1) / 0.33);
      lift *= scale;
      vec2 Ap = 0.5 * (P0 + P1) + lift;
      vec2 C0 = mix(P0, P1, 0.025 + max(0.0, lean0 * scale)) + lift;
      vec2 C1 = mix(P1, P0, 0.025 + max(0.0, lean1 * scale)) + lift;
      uf_fold(fold, q - P0, C0 - P0);
      rb = uf_bez(q, P0, C0, Ap); if(rb.x < dmin){ dmin = rb.x; tb = rb.y * 0.5; }
      rb = uf_bez(q, Ap, C1, P1); if(rb.x < dmin){ dmin = rb.x; tb = 0.5 + rb.y * 0.5; }
      cr += uf_bezCross(q, rdir, P0, C0, Ap) + uf_bezCross(q, rdir, Ap, C1, P1);
    }
  } else {
    for(int k = -1; k <= 1; k++){
      float i = id + float(k);
      float A0 = uf_nodeA(U, i);
      float A1 = uf_nodeA(U, i + 1.0);
      float hi = mod(i, U.n);
      float h0 = uf_h(vec2(hi, U.sd + 6.0));
      vec2 P0 = uf_E(U, A0), P1 = uf_E(U, A1);
      if(shape == 2){
        // 鋸歯は谷と山を直線で結ぶ。隣り合う先端の長さと傾きだけを変える。
        float skew = uf_h(vec2(hi, U.sd + 5.0)) - 0.5;
        vec2 tip = uf_E(U, mix(A0, A1, 0.5 + 0.48 * pv * skew))
                 * (1.0 + reach * (1.0 + 0.82 * dv * (h0 - 0.5)));
        uf_fold(fold, q - P0, tip - P0);
        uf_fold(fold, q - tip, P1 - tip);
        for(int j = 0; j < 2; j++){
          vec2 A = j == 0 ? P0 : tip, D = j == 0 ? tip : P1;
          vec2 edge = D - A;
          float t = clamp(dot(q - A, edge) / dot(edge, edge), 0.0, 1.0);
          float dist = length(q - (A + t * edge));
          if(dist < dmin){ dmin = dist; tb = t; }
          if(uf_cross(A, rdir) >= 0.0 && uf_cross(D, rdir) < 0.0 && uf_cross(edge, q - A) > 0.0) cr += 1.0;
        }
      } else {
        // フラッシュは尖りから次の尖りまでを一筆の弧にする。谷には角を作らない。
        float h1 = uf_h(vec2(mod(i + 1.0, U.n), U.sd + 6.0));
        float r0 = 1.0 + reach * (0.72 + 0.77 * dv * (h0 - 0.5));
        float r1 = 1.0 + reach * (0.72 + 0.77 * dv * (h1 - 0.5));
        vec2 T0 = P0 * r0, T1 = P1 * r1;
        // 爆発形の一部の辺には短い返しを一つ入れる。四隅だけの形は広い弧を保つ。
        float accent = uf_h(vec2(hi, U.sd + 8.0));
        if(shape == 5 && U.n > 4.0 && accent < 0.57 * pv){
          float t = h0 < 0.5 ? 0.32 : 0.68;
          float shorter = min(0.17, 0.14 * (A1 - A0)) * dv;
          vec2 tip = uf_E(U, mix(A0, A1, t)) * (mix(r0, r1, t) - shorter);
          vec2 left = uf_flashControl(T0, tip, U.rad, bend0 * 0.84);
          vec2 right = uf_flashControl(tip, T1, U.rad, bend0 * 0.84);
          uf_fold(fold, q - T0, left - T0);
          uf_fold(fold, q - tip, right - tip);
          rb = uf_bez(q, T0, left, tip);
          if(rb.x < dmin){ dmin = rb.x; tb = rb.y; }
          rb = uf_bez(q, tip, right, T1);
          if(rb.x < dmin){ dmin = rb.x; tb = rb.y; }
          cr += uf_bezCross(q, rdir, T0, left, tip) + uf_bezCross(q, rdir, tip, right, T1);
        } else {
          vec2 control = uf_flashControl(T0, T1, U.rad, bend0);
          uf_fold(fold, q - T0, control - T0);
          rb = uf_bez(q, T0, control, T1);
          if(rb.x < dmin){ dmin = rb.x; tb = rb.y; }
          cr += uf_bezCross(q, rdir, T0, control, T1);
        }
      }
    }
  }
  float sgn = mod(cr, 2.0) > 0.5 ? -1.0 : 1.0;
  float corner = 1.0 - smoothstep(0.0, 0.2, min(tb, 1.0 - tb));
  return vec3(dmin * sgn, phase, corner);
}

// 楕円の弧長に近い角度とその微分。長辺と短辺で放射線の間隔を揃える。
vec2 uf_arcAngle(float a, float e){
  return vec2(a + 0.5 * e * sin(2.0 * a) - e * e / 16.0 * sin(4.0 * a),
              1.0 + e * cos(2.0 * a) - 0.25 * e * e * cos(4.0 * a));
}

// 楕円の法線に沿った一列の抜き線。内端と外端を線ごとに決め、間に紙の白を残す。
float uf_uniRay(UfBase U, vec2 p, float sz, float count, float sharp, float pv, float dv, float wt, float hw0, float px){
  vec2 rad = U.rad;
  vec2 pos = abs(p);
  float angle = atan(pos.y / rad.y, pos.x / rad.x);
  for(int k = 0; k < 3; k++){
    vec2 dir = vec2(cos(angle), sin(angle));
    vec2 base = rad * dir;
    vec2 tangent = rad * vec2(-dir.y, dir.x);
    float correction = dot(pos - base, tangent) / max(dot(tangent, tangent) + dot(pos - base, base), 1e-10);
    angle = clamp(angle + clamp(correction, -0.5, 0.5), 0.0, PI * 0.5);
  }
  if(p.x < 0.0) angle = PI - angle;
  if(p.y < 0.0) angle = -angle;
  float ecc = (rad.y - rad.x) / (rad.x + rad.y);
  float arc = uf_arcAngle(angle, ecc).x;
  vec3 cell = uf_cell((arc / TAU + U.rot / TAU) * count, 0.46 * pv, count, U.sd);
  float target = arc - cell.y * cell.z * TAU / count;
  for(int k = 0; k < 2; k++){
    vec2 at = uf_arcAngle(angle, ecc);
    angle -= (at.x - target) / at.y;
  }
  vec2 dir = vec2(cos(angle), sin(angle));
  vec2 normal = normalize(dir / rad);
  vec2 base = rad * dir;
  float variation = uf_h(vec2(cell.x, U.sd + 1.0)) - 0.5;
  float inset = uf_h(vec2(cell.x, U.sd + 2.0));
  float offsets = (uf_profile(U, dir).x - 1.0) * dot(base, normal) + sz * dv * inset * 0.07;
  vec2 delta = (p - base) * px;
  float along = dot(delta, normal) - offsets * px;
  float span = sz * px * mix(0.22, 0.54, sharp) * (1.0 + 0.57 * dv * variation);
  float across = abs(uf_cross(normal, delta));
  float pitch = length(rad * vec2(-dir.y, dir.x)) * px * cell.z * TAU / (count * uf_arcAngle(angle, ecc).y);
  float load = uf_h(vec2(cell.x, U.sd + 3.0));
  float width = min(pitch * 0.23, hw0 * 0.76 * (1.0 + wt * 0.92 * (load - 0.5)));
  float t = clamp(along / max(span, 1e-5), 0.0, 1.0);
  float halfWidth = width * (1.0 - t) * (1.0 + wt * 1.4 * t);
  float stroke = clamp(halfWidth - across + 0.5, 0.0, 1.0) - clamp(-halfWidth - across + 0.5, 0.0, 1.0);
  return stroke * clamp(along + 0.5, 0.0, 1.0);
}

// 輪郭を一周する筆圧のゆらぎ。両端で同じ値に戻り、ポップ中も紙目が泳がない。
float uf_penNoise(float phase, float count, float seed){
  float x = fract(phase) * count;
  float i = floor(x);
  float a = uf_h(vec2(i, seed)), b = uf_h(vec2(mod(i + 1.0, count), seed));
  return 2.0 * mix(a, b, smoothstep(0.0, 1.0, fract(x))) - 1.0;
}

// 折り返しの内側へ引いた濃い穂先と、そのすぐ外にだけ広がる薄いインク。
float uf_foldInk(vec2 delta, vec2 inward, vec2 outgoing, float radius, float skew){
  vec2 flow = normalize(normalize(outgoing) + 0.42 * inward);
  vec2 offset = delta / radius - 0.43 * inward;
  float along = dot(offset, flow);
  float across = uf_cross(flow, offset);
  across -= skew * 0.27 * along;
  float body = length(vec2((along - 0.62) / 1.54, across));
  float edge = (body - 1.0) * radius;
  float core = clamp(0.5 - edge, 0.0, 1.0);
  float fiber = 0.14 * sin(4.7 * along + 3.3 * across + skew) + 0.10 * sin(2.9 * along - 4.1 * across);
  float fringe = 0.44 * (1.0 - smoothstep(-0.4, 0.45 + 0.90 * radius, edge - fiber * radius));
  return max(core, fringe) * min(2.0 * radius, 1.0);
}

// 拍子頭の集中線 / 平行線。戻り値はインクのカバレッジ 0..1
float uf_speedFx(vec2 p, float B, float aspect, float zoomPx, float seed){
  float strength = clamp(uFx, 0.0, 100.0) * 0.01;
  if(strength <= 0.0) return 0.0;
  float every = clamp(floor(uFxEvery + 0.5), 1.0, 8.0);
  float ph = max(B, 0.0) / every;
  float bi = floor(ph);
  float age = (ph - bi) * every;
  float life = mix(0.05, 1.0, clamp(uFxLife, 0.0, 100.0) * 0.01) * every;
  if(age >= life) return 0.0;
  float fade = 1.0 - smoothstep(life * 0.35, life, age);
  float grow = age / life;

  vec2 kb = vec2(bi * 1.618, seed + 17.0);
  float g1 = uf_h(kb + 0.11);
  float g2 = uf_h(kb + 0.23);
  float g3 = uf_h(kb + 0.37);
  float g4 = uf_h(kb + 0.49);
  float g5 = uf_h(kb + 0.61);
  float dens = clamp(uFxDensity, 10.0, 100.0) * 0.01;
  float wMul = clamp(uFxWeight, 20.0, 300.0) * 0.01 * zoomPx / 1080.0;
  float jitC = clamp(uFxJitter, 0.0, 100.0) * 0.01;
  vec2 c = vec2(clamp(uFxCX, -100.0, 100.0) * 0.01 * aspect * 0.5, clamp(uFxCY, -100.0, 100.0) * 0.01 * 0.5);
  c += (vec2(g1, g2) - 0.5) * vec2(aspect, 1.0) * 0.35 * jitC;

  // 中心の空白: 横長でいびつな卵形。寿命のあいだに少し広がる
  vec2 q = p - c;
  float th = atan(q.y, q.x);
  float pp = g3 * TAU;
  float holeR = mix(0.08, 0.62, clamp(uFxHole, 0.0, 100.0) * 0.01)
              * (1.0 + 0.16 * sin(th * 2.0 + pp) + 0.11 * sin(th * 3.0 + pp * 2.3) + 0.07 * sin(th * 5.0 + pp * 3.7))
              * (1.0 + 0.18 * grow);
  float rr = length(q * vec2(0.8, 1.0));

  float cov = 0.0;
  // 拍ごとに種類を抽選: 縦線ドン / 平行線 / 集中線
  float pV = clamp(uFxVert, 0.0, 100.0) * 0.01;
  float pS = clamp(uFxMix, 0.0, 100.0) * 0.01;
  int kind = g4 < pV ? 2 : (g4 < pV + (1.0 - pV) * pS ? 1 : 0);
  if(kind == 0){
    // 集中線: 外側が太く、中心へ向かって針のように抜ける。束と隙間、始点 (内側の端) は不揃い
    float a = fract(th / TAU + 0.5 + g5);
    for(int L = 0; L < 2; L++){
      float fl = float(L);
      float n = floor(mix(70.0, 300.0, dens) * (fl > 0.5 ? 1.9 : 1.0));
      float sd = seed + bi * 3.1 + fl * 41.0;
      vec3 cl = uf_cell(a * n, 0.85, n, sd);
      float h1 = uf_h(vec2(cl.x, sd + 1.0));
      float h2 = uf_h(vec2(cl.x, sd + 2.0));
      float h3 = uf_h(vec2(cl.x, sd + 3.0));
      float h4 = uf_h(vec2(cl.x, sd + 4.0));
      // 束: 低周波で線を間引き、2〜4 本のまとまりと隙間を作る
      float clump = 0.5 + 0.5 * sin(a * TAU * 9.0 + g5 * 20.0 + fl) * sin(a * TAU * 4.0 + g3 * 11.0);
      if(h4 < (fl > 0.5 ? 0.55 : 0.25) + 0.35 * clump - 0.25 * dens) continue;
      float kc = (h1 - 0.5) * 0.5;
      float wpx = mix(0.7, fl > 0.5 ? 2.0 : 5.0, h2 * h2) * wMul;
      float rs = holeR * mix(0.82, fl > 0.5 ? 2.4 : 1.9, h3) * (1.0 + 0.12 * sin(a * TAU * 13.0 + h1 * 6.0));
      float t = clamp((rr - rs) / 0.5, 0.0, 1.0);
      float hw = wpx * pow(t, 0.75);
      float perp = abs(cl.y - kc) * cl.z * TAU * length(q) / n * zoomPx;
      cov = max(cov, clamp(hw - perp + 0.5, 0.0, 1.0) * step(rs, rr));
    }
  } else if(kind == 1){
    // 平行線: 片側の画面端から中央へ向かって走り、先が細く抜けて消える。反対側には描かない。
    // 長さ (どこで抜けるか)・太さ・間隔はばらばら
    float ang = radians(clamp(uFxAngle, -90.0, 90.0));
    float cs = cos(ang), sn = sin(ang);
    vec2 uv = vec2(cs * p.x + sn * p.y, -sn * p.x + cs * p.y);
    float side = g1 < 0.5 ? -1.0 : 1.0;
    float rows = mix(40.0, 170.0, dens);
    float sd = seed + bi * 5.3;
    vec3 cl = uf_cell(uv.y * rows + 500.0, 0.85, 0.0, sd);
    float h1 = uf_h(vec2(cl.x, sd + 1.0));
    float h2 = uf_h(vec2(cl.x, sd + 2.0));
    float h3 = uf_h(vec2(cl.x, sd + 3.0));
    float h4 = uf_h(vec2(cl.x, sd + 4.0));
    float clump = 0.5 + 0.5 * sin(uv.y * 23.0 + g3 * 9.0) * sin(uv.y * 9.0 + g2 * 7.0);
    if(h4 >= 0.2 + 0.35 * clump - 0.2 * dens){
      float edge = aspect * 0.62;                                   // 画面端 (少し外から)
      float stop = mix(-0.08, 0.45, h1 * h1 * 0.6 + h2 * 0.4) * aspect * 0.5;   // 抜ける位置 (中央付近〜端寄り)
      if(h2 > 0.86) stop = -aspect * 0.62;                           // 一部は反対側の端まで届く
      float x = side * uv.x;                                         // 端の側が +
      float t = (edge - x) / max(edge - stop, 1e-3);                // 0 = 端、1 = 抜ける先
      float wpx = mix(0.6, 3.8, h3 * h3) * wMul * pow(clamp(1.0 - t, 0.0, 1.0), 0.7);
      float perp = abs(cl.y) * cl.z / rows * zoomPx;
      cov = clamp(wpx - perp + 0.5, 0.0, 1.0) * step(0.0, t) * step(t, 1.0);
    }
  } else {
    // 縦線ドン: 画面の上から下まで途切れない縦線。太さと間隔はばらばら、束と隙間がある
    float cols = mix(30.0, 130.0, dens);
    float sd = seed + bi * 7.7;
    vec3 cl = uf_cell(p.x * cols + 500.0, 0.85, 0.0, sd);
    float h1 = uf_h(vec2(cl.x, sd + 1.0));
    float h3 = uf_h(vec2(cl.x, sd + 3.0));
    float h4 = uf_h(vec2(cl.x, sd + 4.0));
    float clump = 0.5 + 0.5 * sin(p.x * 17.0 + g3 * 9.0) * sin(p.x * 6.0 + g2 * 5.0);
    if(h4 >= 0.15 + 0.3 * clump - 0.15 * dens){
      float kc = (h1 - 0.5) * 0.4;
      float wpx = mix(0.7, 6.0, h3 * h3) * wMul;
      float perp = abs(cl.y - kc) * cl.z / cols * zoomPx;
      cov = clamp(wpx - perp + 0.5, 0.0, 1.0);
    }
  }
  return cov * fade * strength;
}

// 吹き出し 1 個を描く (拍のポップとドラッグで置いた吹き出しの共通部)。
// c = 中心、rad = 半径 (局所の縦横)、sz = 大きさの基準、sc = ポップの拡縮、alpha = 消えるときの透明度、key = 乱数の鍵
int uf_pickShape(float h){
  float w0 = max(uWEllipse, 0.0);
  float w1 = max(uWCloud, 0.0);
  float w2 = max(uWShoutF, 0.0);
  float w3 = max(uWShoutC, 0.0);
  float w4 = max(uWWavy, 0.0);
  float w5 = max(uWBoom, 0.0);
  float w6 = max(uWUni, 0.0);
  float w7 = max(uWPoly, 0.0);
  float w8 = max(uWBox, 0.0);
  float wSum = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8;
  int shape = 0;
  if(wSum > 0.0){
    float pick = h * wSum;
    float acc = w0;
    if(pick >= acc){ shape = 1; acc += w1; }
    if(pick >= acc){ shape = 2; acc += w2; }
    if(pick >= acc){ shape = 3; acc += w3; }
    if(pick >= acc){ shape = 4; acc += w4; }
    if(pick >= acc){ shape = 5; acc += w5; }
    if(pick >= acc){ shape = 6; acc += w6; }
    if(pick >= acc){ shape = 7; acc += w7; }
    if(pick >= acc){ shape = 8; }
  }
  return shape;
}

void uf_balloon(inout vec3 rgb, inout float a, vec2 p, vec2 c, vec2 rad, float sz, float tilt, int shape,
                float sc, float alpha, vec2 key, float h5, float h6, vec3 inkCol, vec3 fillCol, float zoomPx){
  float sharp = clamp(uSharp, 0.0, 100.0) * 0.01;
  float nSpk = floor(clamp(uSpikes, 6.0, 64.0) + 0.5);
  float nBump = floor(clamp(uBumps, 5.0, 24.0) + 0.5);
  float pv = clamp(uPosVar, 0.0, 100.0) * 0.01;
  float dv = clamp(uDepthVar, 0.0, 100.0) * 0.01;
  float cmLo = clamp(min(uPeakMin, uPeakMax), 30.0, 200.0) * 0.01;
  float cmHi = clamp(max(uPeakMin, uPeakMax), 30.0, 200.0) * 0.01;
  float wobA = clamp(uWobble, 0.0, 100.0) * 0.01;
  float wt = clamp(uWeight, 0.0, 100.0) * 0.01;
  wt *= 1.50 - 0.50 * wt;
  float hw0 = 0.5 * max(uThick, 0.0) * 0.1 * zoomPx / 1080.0;
  float fillAmt = clamp(uFill, 0.0, 100.0) * 0.01;
  // 多角形は水平・垂直の軸に頂点か辺を揃え、ナレーション枠は水平に置く。
  if(shape == 7 || shape == 8) tilt = 0.0;
  float cs = cos(tilt), sn = sin(tilt);
  vec2 d = (p - c) / sc;
  d = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y);

  float s = h5 * 0.917 + h6 * 0.31;
  float cm = mix(cmLo, cmHi, uf_h(key + 1.45));
  float hn = uf_h(key + 1.57);
  // 叫びのトゲの数: uSpikeN を吹き出しごとに ±uSpikeVar % で変える
  float nShout = clamp(uSpikeN, 4.0, 80.0) * (1.0 + (uf_h(key + 2.29) - 0.5) * 2.0 * clamp(uSpikeVar, 0.0, 100.0) * 0.01);
  // 形ごとの山谷の数・トゲの長さ・反り
  float n = 7.0;
  float reach = 0.0;  // 谷の半径に対するトゲの長さ
  float bend0 = mix(0.32, 0.92, sharp);
  if(shape == 7){ n = min(8.0, floor(mix(3.0, 10.0, hn))); }
  else if(shape == 8){ rad *= 0.85; }
  else if(shape == 1){ n = max(5.0, floor(nBump * cm + 0.5)); }
  else if(shape == 2){ n = max(4.0, floor(nShout + 0.5)); reach = mix(0.19, 0.45, sharp); }
  else if(shape == 3){ n = max(4.0, floor(nShout * 0.45 + 0.5)); reach = mix(0.16, 0.50, sharp); }
  else if(shape == 4){ n = clamp(floor(mix(4.0, 6.0, hn) * cm + 0.5), 4.0, 8.0); }
  else if(shape == 5){ n = clamp(floor(mix(4.0, 11.0, hn) * cm + 0.5), 4.0, 15.0); reach = mix(0.34, 0.8, sharp); bend0 *= 1.28; rad *= 0.92; }
  reach *= 1.0 + dv * 0.42 * (uf_h(key + 2.41) - 0.5);
  bend0 *= 1.0 + dv * 0.48 * (uf_h(key + 2.53) - 0.5);
  reach = min(reach, 1.3 * TAU / n);
  float extent = shape == 4 || shape == 0 ? 1.47 : 1.11 * (1.0 + reach * 1.42);
  vec2 bounds = rad * extent;
  // 房は画面上の弦に垂直にふくらむ。縦横の半径を交差させてその張り出しも含める。
  if(shape == 1) bounds += rad.yx * 1.26;
  float pad = (hw0 * 10.0 * max(sc, 0.3) + 1.0) / (sc * zoomPx);
  if(shape == 6) pad += sz * 0.78;
  if(any(greaterThan(abs(d), bounds + vec2(pad)))) return;

  // 手描きの癖 (吹き出しごと): いびつさの位相、ペン圧の向き、描き始め / 終わりの位置
  UfBase U;
  U.rad = rad;
  U.wob = wobA;
  U.q1 = uf_h(key + 0.85) * TAU;
  U.q2 = uf_h(key + 0.97) * TAU;
  U.q3 = uf_h(key + 1.09) * TAU;
  U.cw = pv * 0.18;
  U.pw = floor(uf_h(key + 1.69) * 3.999) * 0.5 * PI;   // 山谷を寄せる向きは上下左右のどれか
  U.rot = s * TAU;
  // 雲の房は楕円の周長に沿って配る。長い辺ほど多くの房が並ぶ。
  U.arcBias = shape == 1 ? 0.85 * (rad.y - rad.x) / (rad.x + rad.y) : 0.0;
  U.n = n;
  U.pj = pv * (shape == 5 ? 0.69 : 0.49);
  U.sd = s * 97.0 + 13.0;
  U.mode = uf_h(key + 2.05) < 0.5 ? 1.0 : -1.0;
  if(shape == 7){
    // ふくらみ多角形は傾いて見えないよう、角を等間隔にして頂点か辺が真上に来る向きに固定
    U.pj = pv * 0.15;
    U.cw = 0.0;
    U.rot = 0.5 * PI + (n == 8.0 || uf_h(key + 2.17) >= 0.5 ? PI / n : 0.0);
  } else if(shape == 5 && n == 4.0){
    U.rot = PI * 0.25;
    U.cw *= 0.4;
  }
  float thP = uf_h(key + 1.21);
  float thS = uf_h(key + 1.33);

  vec4 fold;
  vec3 sd = uf_shapeSD(shape, U, d, reach, bend0, dv, pv, fold);
  float dpx = sd.x * sc * zoomPx;
  float inside = clamp(0.5 - dpx, 0.0, 1.0);

  if(shape == 6){
    float ray = 0.0;
    if(inside < 1.0){
      float count = max(6.0, floor(2.0 * nSpk * cm + 0.5));
      ray = uf_uniRay(U, d, sz, count, sharp, pv, dv, wt, hw0 * sc, sc * zoomPx);
    }
    float solid = clamp(uUniSolid, 0.0, 100.0) * 0.01;
    float covC = inside * alpha;
    rgb = mix(rgb, mix(fillCol, inkCol, solid), covC * mix(fillAmt, 1.0, solid));
    a = mix(a, 1.0, covC * mix(fillAmt, 1.0, solid));
    float covR = ray * alpha * (1.0 - inside);
    rgb = mix(rgb, inkCol, covR);
    a = mix(a, 1.0, covR);
  } else {
    float baseWidth = hw0 * max(sc, 0.3);
    // インクが届かない画素は塗りだけで確定する。
    float inkRange = 10.0 * baseWidth + 1.0;
    if(abs(dpx) > inkRange){
      if(dpx < 0.0){
        rgb = mix(rgb, fillCol, alpha * fillAmt);
        a = mix(a, 1.0, alpha * fillAmt);
      }
      return;
    }
    float pool = clamp(uPool * 0.01, 0.0, 1.0);
    float u = sd.y;
    float sweep = sin(TAU * (u + thP)) + 0.40 * sin(TAU * (2.0 * u - thS));
    float localLoad = uf_penNoise(u + thS, 8.0, U.sd + 17.0);
    float tooth = uf_penNoise(u + thP, 29.0, U.sd + 23.0);
    float press = clamp(1.06 + 0.54 * sweep + 0.57 * localLoad + 0.12 * tooth, 0.28, 2.05);
    float seam = abs(fract(u - thS + 0.5) - 0.5);
    float taper = mix(0.24, 1.0, smoothstep(0.0, 0.07, seam));
    float wMod = mix(1.0, press * taper, wt);
    float nib = shape == 5 ? mix(1.45, 0.60, sd.z) : (shape == 3 ? mix(1.0, 0.62, sd.z) : 1.0);
    float hw = baseWidth * mix(1.0, nib, wt) * wMod;
    // 線の中心も筆幅の一部だけ揺らし、塗りと同じ境界を使う。
    dpx -= baseWidth * wt * wobA * (0.47 * tooth + 0.21 * localLoad);
    float stroke = clamp(hw - abs(dpx) + 0.5, 0.0, 1.0);
    vec2 delta = fold.xy * (sc * zoomPx);
    if(pool > 0.0 && dot(delta, delta) < inkRange * inkRange){
      vec2 anchor = d - fold.xy;
      vec2 axis = shape == 8 ? sign(anchor) : anchor / (rad * rad);
      vec2 inward = -normalize(axis);
      float foldPhase = atan(inward.y, inward.x) / TAU;
      float load = uf_penNoise(foldPhase + thP, 13.0, U.sd + 33.0);
      float pitch = TAU * min(rad.x, rad.y) * sc * zoomPx / n;
      float radius = min(baseWidth * pool * (1.84 + 0.68 * load), 0.24 * pitch);
      if(radius > 0.0) stroke = max(stroke, uf_foldInk(delta, inward, fold.zw, radius, load));
    }
    float covLine = stroke * alpha;
    float inner = clamp(0.5 - (dpx + hw), 0.0, 1.0);
    float covFill = inner * alpha * fillAmt;
    rgb = mix(rgb, fillCol, covFill);
    a = mix(a, 1.0, covFill);
    rgb = mix(rgb, inkCol, covLine);
    a = mix(a, 1.0, covLine);
  }
}

// 出現のポップ (オーバーシュートで出て、少し膨らんで縮んで消える)。x = (拡縮, 透明度)
vec2 uf_pop(float age, float L, vec2 key){
  float jLo = clamp(min(uJumpMin, uJumpMax), 0.0, 100.0) * 0.01;
  float jHi = clamp(max(uJumpMin, uJumpMax), 0.0, 100.0) * 0.01;
  float pLo = clamp(min(uPopMin, uPopMax), 1.0, 300.0) * 0.01;
  float pHi = clamp(max(uPopMin, uPopMax), 1.0, 300.0) * 0.01;
  // ジャンプ率と出現の速さは吹き出しごとに範囲内でランダム
  float c1 = 4.5 * mix(jLo, jHi, uf_h(key + 1.81));
  float spd = mix(pLo, pHi, uf_h(key + 1.93));
  float inD = min(0.4 / spd, L * 0.45);
  float outD = min(0.32 / spd, L * 0.45);
  float sIn = uf_easeOutBack(clamp(age / inD, 0.0, 1.0), c1);
  float xOut = clamp((L - age) / outD, 0.0, 1.0);
  return vec2(sIn * uf_easeOutBack(xOut, c1 * 0.6), smoothstep(0.0, 0.45, xOut));
}

vec3 bg_uniflash(vec2 fc){
  float paper = clamp(uPaper, 0.0, 100.0) * 0.01;
  vec3 fillCol = vec3(paper);
  vec3 inkCol = mix(uInk, vec3(0.0), paper);
  // 原稿モードの白い紙は Slot A のときだけ敷く。Slot B では吹き出しの外を透かし、下の Slot A を見せる
  //   (吹き出しの中の塗り fillCol と線は Slot B でも不透明のまま)
  vec3 rgb = fillCol * uSlotIsA;
  float a = paper * uSlotIsA;

  vec2 I = (fc - resolution * 0.5) / max(bgZoom, 0.001) + resolution * 0.5 + bgCamPx;
  vec2 p = (I - 0.5 * resolution) / resolution.y;
  float zoomPx = resolution.y * max(bgZoom, 0.001);
  float aspect = resolution.x / max(resolution.y, 1.0);
  float B = uf_beats();
  float seed = floor(uSeed + 0.5);
  float lo = min(uSizeLo, uSizeHi) * 0.01;
  float hi = max(uSizeLo, uSizeHi) * 0.01;
  float aLo = log(max(min(uAspLo, uAspHi), 1.0) * 0.01);
  float aHi = log(max(max(uAspLo, uAspHi), 1.0) * 0.01);

  // 集中線は吹き出しの下 (吹き出しの塗りで隠れる)
  float fx = uf_speedFx(p, B, aspect, zoomPx, seed);
  rgb = mix(rgb, inkCol, fx);
  a = mix(a, 1.0, fx);

  float nMin = clamp(floor(min(uPerMin, uPerMax) + 0.5), 0.0, 12.0);
  float nMax = clamp(floor(max(uPerMin, uPerMax) + 0.5), 0.0, 12.0);
  if(nMax > 0.0){
    float L = mix(0.5, 8.0, pow(clamp(uHold, 0.0, 100.0) * 0.01, 1.5));
    float lag = mix(0.0, 0.5, clamp(uLag, 0.0, 100.0) * 0.01);
    float lagV = clamp(uLagVar, 0.0, 100.0) * 0.01;
    float rushP = clamp(uRush, 0.0, 100.0) * 0.01;
    float rushN = max(nMax, clamp(floor(uRushMax + 0.5), 0.0, 16.0));
    float nTop = rushP > 0.0 ? rushN : nMax;
    float maxOff = nTop * lag * (1.0 + 0.8 * lagV) + 0.5 * lag * lagV;
    int nBack = int(ceil(L + maxOff)) + 1;
    int iMax = int(nTop);
    float b0 = floor(B);

    // 古い拍から順に描く (新しい吹き出しが上に重なる)
    for(int bk = 0; bk < nBack; bk++){
     float bb = b0 - float(nBack - 1 - bk);
     float nb = floor(mix(nMin, nMax + 0.999, uf_h(vec2(bb * 0.731 + 9.0, seed + 2.0))));
     // 連打の拍: 個数を増やし、間隔を半分に詰める
     bool rush = uf_h(vec2(bb * 0.577 + 3.0, seed + 8.0)) < rushP;
     if(rush) nb = floor(mix(nMax, rushN + 0.999, uf_h(vec2(bb * 0.311 + 5.0, seed + 9.0))));
     float lagB = rush ? lag * 0.5 : lag;
     float off = lagV * uf_h(vec2(bb * 0.917 + 1.0, seed + 4.0)) * lagB * 0.5;
     for(int j = 0; j < iMax; j++){
      float fj = float(j);
      if(fj >= nb) break;
      if(j > 0) off += lagB * (1.0 + (uf_h(vec2(bb * 1.3 + fj, seed + 6.0)) - 0.5) * 1.6 * lagV);
      float age = B - (bb + off);
      if(age < 0.0 || age >= L) continue;

      vec2 key = vec2(bb * 1.618 + fj * 11.0, seed);
      vec2 pop = uf_pop(age, L, key);
      if(pop.x < 0.03 || pop.y <= 0.0) continue;
      float h1 = uf_h(key + 0.11);
      float h2 = uf_h(key + 0.23);
      float h3 = uf_h(key + 0.37);
      float h4 = uf_h(key + 0.49);
      float h5 = uf_h(key + 0.61);
      float h6 = uf_h(key + 0.73);
      int shape = uf_pickShape(h6);
      float sz = mix(lo, hi, h3) * (shape == 6 ? 1.2 : 1.0);
      float asp = exp(mix(aLo, aHi, h4));
      vec2 rad = sz * vec2(sqrt(asp), 1.0 / sqrt(asp));
      vec2 c = (vec2(h1, h2) - 0.5) * vec2(aspect, 1.0) * clamp(uSpread, 20.0, 200.0) * 0.01;
      float tilt = (h5 - 0.5) * 2.0 * radians(clamp(uTiltVar, 0.0, 45.0));
      uf_balloon(rgb, a, p, c, rad, sz, tilt, shape, pop.x, pop.y, key, h5, h6, inkCol, fillCol, zoomPx);
     }
    }
  }

  // ドラッグで連射した吹き出し (vj が uPlaced に渡す)。拍のポップより上に重ねる
  float dropL = uDropLife > 0.0 ? mix(1.0, 16.0, clamp(uDropLife, 0.0, 100.0) * 0.01) : 1e6;
  for(int i = 0; i < 32; i++){
    if(i >= uPlacedN) break;
    vec4 P = uPlaced[i];
    vec4 Q = uPlacedB[i];
    vec2 key = vec2(Q.z * 7.31 + 101.0, seed + 31.0);
    float h3 = uf_h(key + 0.37);
    float h4 = uf_h(key + 0.49);
    float h5 = uf_h(key + 0.61);
    float h6 = uf_h(key + 0.73);
    int shape = uf_pickShape(h6);
    // 中心と半径は画面の px で届く → この画面の座標へ (ズーム / パンも同じ式で)
    vec2 Ic = (P.xy - resolution * 0.5) / max(bgZoom, 0.001) + resolution * 0.5 + bgCamPx;
    vec2 c = (Ic - 0.5 * resolution) / resolution.y;
    vec2 rad = P.zw / (resolution.y * max(bgZoom, 0.001));
    float sz = sqrt(max(rad.x * rad.y, 1e-8));
    if(min(P.z, P.w) < 4.0){
      // 大きさと縦横比は範囲からランダム (拍のポップと同じ)
      sz = mix(lo, hi, h3) * (shape == 6 ? 1.2 : 1.0);
      float asp = exp(mix(aLo, aHi, h4));
      rad = sz * vec2(sqrt(asp), 1.0 / sqrt(asp));
    }
    float birth = isFree() ? Q.x * max(bpm, 1.0) / 60.0 : Q.y;
    vec2 pop = uf_pop(max(B - birth, 0.0), dropL, key);
    if(pop.x < 0.03 || pop.y <= 0.0) continue;
    float tilt = (h5 - 0.5) * 2.0 * radians(clamp(uTiltVar, 0.0, 45.0));
    uf_balloon(rgb, a, p, c, rad, sz, tilt, shape, pop.x, pop.y, key, h5, h6, inkCol, fillCol, zoomPx);
  }

  bgAlpha = a;
  vjDepth = a;   // 深度 (線と吹き出し=手前 1 / 背景 0)
  return rgb;
}
