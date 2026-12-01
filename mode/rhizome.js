'use strict';
/* Rhizome engine — vj/ の追加レンダリングモード (kind:'rhizome')。
   リゾーム的なダイアグラム (黄緑の楕円のノード・緑の細い線・茶色の四角と線・矢印付きの青い弧) の要素が、
   次々とポップアップして現れては消えていく。
   - ノードは nodes 個の枠がそれぞれ自分の周期 (Life のまわりでばらつく) で生まれ直し、周期ごとに種類と位置を引き直す。
     生まれるときは、生きている親の近くに出て親から線が伸び、届いた所でふくらんで (少し弾んで) 現れる。
     親がいなければ画面のどこかに単独で出る。現れたあと、近くにいる他のノードへも線を伸ばす。
     消えるときは先に線が縮み、続いてノードがしぼむ。親が先に消えても子は残る。
     親子の深さは周期ごとの段 (0〜3) で決め、段の浅いノードにだけつながる (再帰が必ず止まる)。
   - 種類: 黄緑の楕円 (大半) / 線の端の点 (巻きひげ) / 茶色の四角 (茶色の線でつながる) / ベージュの水彩の菱形 (灰茶の線でつながる)
   - 青い弧: 別の枠で、弧が伸びて矢印が付き、しばらくして尾が先端へ追いついて消える。
   - 平らと立ち上がり (Rise / Cycle): 網はすべて地面に置いてあり、Cycle ごとに「平らに見下ろす」と「斜めから見る」を
     繰り返す。斜めのときは地面が奥へ倒れ (Tilt)、回り (Yaw)、四角は菱形に、楕円は潰れた楕円に見える。
     横長の面 (どれも平行に奥へ向く) が蝶番のように 90° 立ち上がり (面ごとに少しずつずれる)、面には人の外側の輪郭が下辺から切り抜かれている
     (腕と股から内側の線は無く、下辺は体の幅だけ切れる。頭が上辺から出る人は上辺も首の幅だけ切れる)。流れる青い矢印は宙に浮き、うねる赤線と
     (Band を上げると) 手前の色鉛筆の緑の帯が現れる。立ち上がると楕円の半分が菱形に変わり、そこをつなぐ線も灰茶になる (図 1 → 図 2)。
     Rise 0 で平らのまま (以前と同じ見た目)。
   - Style: 網 (図 1) は平らなときに縦の面・矢印・赤線・帯が出ず、立ち上がるときだけ現れる。
     面と流れ (図 2) / 両方 は菱形が主になり、それらが常に出る (平らなときの面は地面に寝ている)。
   - 別の mode: 扇 (rzfan) / 群れの輪 (rzpacks) / 筒と網 (rztube) は網を使わない別の図 (_fan / _packs / _tube)。積層 (rzstack) は楕円だけの網に柱を立てる (_stack)。
     同じエンジンの別の実体 (Rhizome._variant) で、パラメータと GL の資源を実体ごとに持つ。地面の倒れ (Rise / Cycle) と手描きの描き方は共通。
   - 手描き: 線は全体でわずかにたわみ (伸びる途中でも形が変わらないよう、線の全体の両端で測る)、ペン先を置いた両端にインクがたまる。
     楕円は透けるマーカーの塗り (下の線が透ける) で、筆の帯の重なりと片側の影があり、縁のペン線は描き始めと終わりが食い違う。
     四角と菱形は水彩 (縁にたまって濃く、中はむら) で、ペンの縁は角で少し突き抜け、角にインクがたまる。破線は線と隙間の長さがばらつく。
     手前の帯は色鉛筆の斜めの線。手描きのばらつきは要素ごとの種 (地面の位置などから決める) で決まり、地面が倒れても揺れない。
     Boil で一定のコマごとに描き直す (手描きアニメの線の震え)。
   - 時刻だけから決まる (状態を持たない)。逆再生や拍の飛びでもそのまま。C キーでスロットの時計が 0 に戻ると最初から。
     beat モードは拍が時間の単位で、生まれる時刻が半拍にそろい、拍頭でノードがふくらむ (Kick)。drone は秒が単位。
   - Relayout (2026-12-01〜): N 拍 (drone は秒。Speed は掛けない) ごとの区切りの番号でシードをずらし、図全体を引き直す。
     Relayout Angle で区切りごとに図全体を回し (平らなときも)、立ち上がりの倒れも揺らす。区切りも時刻だけで決まる。
   - 3D は CPU で点を画面へ投影し、1 要素 = 1 インスタンスの四角形を頂点シェーダで置く。形 (線分・楕円・点・四角形) は
     フラグメントで距離から描く。色鉛筆のかすれ (Pencil) と楕円の塗りの筆致もフラグメント。塗りは奥から手前へ重ねる。
   - Slot A は紙 (paper) を敷く。Slot B は背景を透過する (前乗算アルファ)。
   参照したのは Marc Ngui による『千のプラトー』のためのドローイングの雰囲気。配置は乱数から生成していて、トレースではない。
   IF: init(gl) / update() / render({fbo,w,h,slot,beat,clock,opaque}) / P / PDefaults / SPECS
       RhizomeKinds = { kind: エンジン } (rhizome / rzfan / rzpacks / rzstack / rztube)
*/

const Rhizome = {
  gl:null, initialized:false, ok:false,
  prog:null, vao:null, cornerVBO:null, instVBO:null, instCap:0, U:null,
  _memo:null, _sig:'', _cfg:null, _salt:0,
  draw:null,      // 別の図の描き方 (_fan / _packs / _stack / _tube)。null は網 (Style で図 1 / 図 2 / 両方)
  useNet:true,    // 網 (ノードと線) を描く

  // ── パラメータ (UI から操作)。数値は使う直前に App.deadParam を通す ──
  P:{
    style:0,        // 0 = 網 (図 1) / 1 = 面と流れ (図 2) / 2 = 両方
    speed:100,      // 時間の速さ (%)
    life:6,         // ノードの寿命の目安 (秒。beat では拍)
    nodes:180,      // ノードの枠の数 (同時に見えるのはおよそ 6〜7 割)
    links:100,      // 近くのノードへ伸ばす線の量 (%)
    size:100,       // 楕円・四角・菱形の大きさ (%)
    tendrils:100,   // 端に点のある線 (巻きひげ) の量 (%)
    squares:40,     // 茶色の四角の量 (%)
    arcs:100,       // 青い弧 (図 1) と流れる矢印 (図 2) の量 (%)
    planes:100,     // 縦に立つ面の量 (%)
    figures:100,    // 面に人の輪郭が切り抜かれている割合 (%)
    meander:100,    // うねる赤い線の量 (%)
    band:0,         // 手前の色鉛筆の緑の帯の濃さ (%)。既定は 0 (出さない)
    diamonds:8,     // 菱形の割合 (%。図 2 では菱形が主になる)
    spread:100,     // 子が親から離れて生まれる距離 (%)
    line:100,       // 線の太さ (%)
    pencil:100,     // 色鉛筆のかすれと塗りむら (%)
    hand:100,       // 手描きの揺れ (%)。線がたわみ、縁が揺れ、線の太さにむらが出て、ペン先にインクがたまる
    boil:0,         // 描き直しの速さ (%)。100 で毎秒 8 コマ (beat では 1 拍 2 コマ) ごとに手描きのばらつきを引き直す。0 で止まったまま
    pop:100,       // ポップの弾み (%)
    kick:60,        // 拍でノードがふくらむ量 (%)
    drift:40,       // 画面がゆっくり流れる量 (%)
    rise:100,       // 立ち上がる量 (%)。0 で平らのまま
    cycle:16,       // 平ら → 立ち上がり → 平ら の周期 (秒。beat では拍)
    tilt:60,        // 立ち上がったときの地面の倒れ (deg)
    yaw:45,         // 立ち上がったときの地面の回りの振れ幅 (deg)。周期ごとに -Yaw〜+Yaw の間でゆるやかに変わる
    markerFill:74,  // 楕円の塗りの濃さ (%)。下げると透けて縁の線が主になる
    rim:100,        // 楕円の縁のペン線の太さ (%。Line とは別)
    markerHue:0,    // 楕円 (黄緑のマーカー・円盤) の色相の回し (deg)
    lineHue:0,      // 緑・灰茶の線とノードの点・帯の色相の回し (deg)
    arrowHue:0,     // 青い弧・矢印・扇の線の色相の回し (deg)
    arrowhead:100,  // 矢印の頭の大きさ (%)
    markerFlat:100, // 楕円のつぶれ (%。100 で元の形、下げると細く、上げると丸く)
    inkPool:100,    // ペン先を置いた両端と四角の角にたまるインクの大きさ (%)
    paperGrain:100, // 紙の目の濃さ (%。Slot A)
    shade:100,      // 楕円の片側の影の濃さ (%)
    camDist:100,    // 立ち上がったときの遠近の強さ (%。下げるほど強い遠近)
    lean:100,       // 楕円・菱形の傾きのばらつき (%。0 で全部が横向き)
    sizeMix:100,    // 楕円の大小の差 (%。0 でそろう)
    linkRange:100,  // 近くのノードへ線を伸ばす範囲 (%)
    dotSize:100,    // 巻きひげの端の点の大きさ (%)
    squareSize:100, // 茶色の四角の大きさ (%)
    diamondFlat:100,// 菱形のつぶれ (%)
    planeSize:100,  // 縦に立つ面の大きさ (%)
    meanderWave:100,// うねる赤い線の波の振れ (%)
    relayout:0,     // 図全体を引き直す間隔 (拍。beat 以外では秒)。0 で引き直さない
    relayoutAngle:45, // 引き直すたびに見る角度を変える幅 (deg)。図全体を -値〜+値 回し、立ち上がりの倒れも揺らす
    seed:0,         // 乱数のシード
    paper:[0.965, 0.958, 0.935],   // 紙の色 (Slot A)。Slot B は透過
  },

  SPECS:[
    {sel:true, label:'Style', key:'style', opts:['網 (図 1)', '面と流れ (図 2)', '両方']},
    ['Speed',    'speed',    0,   300, 0.01,   'pct'],
    ['Life',     'life',     1,   32,  0.5, 'f2'],
    ['Nodes',    'nodes',    10,  400, 1,   'int'],
    ['Links',    'links',    0,   300, 0.01,   'pct'],
    ['Size',     'size',     10,  300, 0.01,   'pct'],
    ['Tendrils', 'tendrils', 0,   300, 0.01,   'pct'],
    ['Squares',  'squares',  0,   300, 0.01,   'pct'],
    ['Arcs',     'arcs',     0,   300, 0.01,   'pct'],
    ['Planes',   'planes',   0,   300, 0.01,   'pct'],
    ['Figures',  'figures',  0,   100, 0.01,   'pct'],
    ['Meander',  'meander',  0,   300, 0.01,   'pct'],
    ['Band',     'band',     0,   200, 0.01,   'pct'],
    ['Plane Size', 'planeSize', 40, 200, 0.01,  'pct'],
    ['Meander Wave', 'meanderWave', 0, 300, 0.01, 'pct'],
    ['Square Size', 'squareSize', 30, 300, 0.01, 'pct'],
    ['Diamonds', 'diamonds', 0,   100, 0.01,   'pct'],
    ['Diamond Flat', 'diamondFlat', 40, 200, 0.01, 'pct'],
    ['Spread',   'spread',   10,  300, 0.01,   'pct'],
    ['Link Range', 'linkRange', 40, 250, 0.01,  'pct'],
    ['Lean',     'lean',     0,   300, 0.01,   'pct'],
    ['Size Mix', 'sizeMix',  0,   150, 0.01,   'pct'],
    ['Dot Size', 'dotSize',  30,  400, 0.01,   'pct'],
    ['Line',     'line',     20,  400, 0.01,   'pct'],
    ['Marker Fill', 'markerFill', 20, 100, 0.01, 'pct'],
    ['Rim',      'rim',      20,  400, 0.01,   'pct'],
    ['Marker Flat', 'markerFlat', 50, 200, 0.01, 'pct'],
    ['Shade',    'shade',    0,   400, 0.01,   'pct'],
    ['Marker Hue', 'markerHue', -180, 180, 0.01, 'deg'],
    ['Line Hue', 'lineHue',  -180, 180, 0.01,  'deg'],
    ['Arrow Hue', 'arrowHue', -180, 180, 0.01, 'deg'],
    ['Arrowhead', 'arrowhead', 20, 300, 0.01,  'pct'],
    ['Ink Pool', 'inkPool',  0,   300, 0.01,   'pct'],
    ['Paper Grain', 'paperGrain', 0, 600, 0.01, 'pct'],
    ['Pencil',   'pencil',   0,   200, 0.01,   'pct'],
    ['Hand',     'hand',     0,   300, 0.01,   'pct'],
    ['Boil',     'boil',     0,   300, 0.01,   'pct'],
    ['Pop',      'pop',      0,   300, 0.01,   'pct'],
    ['Kick',     'kick',     0,   200, 0.01,   'pct'],
    ['Drift',    'drift',    0,   300, 0.01,   'pct'],
    ['Rise',     'rise',     0,   100, 0.01,   'pct'],
    ['Cycle',    'cycle',    4,   64,  1,   'int'],
    ['Tilt',     'tilt',     20,  70,  0.01,   'deg'],
    ['Yaw',      'yaw',      -90, 90,  0.01,   'deg'],
    ['Perspective', 'camDist', 70, 300, 0.01,  'pct'],
    ['Relayout', 'relayout', 0,   32,  1,   'int'],
    ['Relayout Angle', 'relayoutAngle', 0, 180, 0.01, 'deg'],
    ['Seed',     'seed',     0,   99,  1,   'int'],
  ],

  // lime は透けるマーカーの色 (塗りの不透明度 0.74 で紙に重ねたとき、およそ [0.73, 0.94, 0.17] に見える)
  COL:{
    lime:[0.65, 0.93, 0.02], limeRim:[0.33, 0.58, 0.18], green:[0.40, 0.73, 0.38], dot:[0.30, 0.58, 0.28],
    taupe:[0.55, 0.47, 0.44], brown:[0.50, 0.28, 0.23], sqLine:[0.58, 0.38, 0.34], sqFill:[0.93, 0.85, 0.80],
    blue:[0.24, 0.54, 0.88], ink:[0.20, 0.19, 0.19], red:[0.85, 0.22, 0.18], band:[0.30, 0.62, 0.27],
    hub:[0.18, 0.50, 0.16],
    mint:[0.40, 0.85, 0.20], relay:[0.74, 0.95, 0.12],   // 筒と網の円盤 (緑のマーカー) と中ほどの黄色い楕円 (どちらも透ける色)
  },

  // 立っている人の外側の輪郭 (足元の中央が原点、背の高さ 1)。右の足元 → 頭 → 左の足元。
  // 股から内側の線は持たず、下は閉じない (面の下辺を体の幅だけ切って、切り抜きにする)
  FIG:null,
  FIG_FOOT:0.10,   // 足元の半幅 (下辺を切る幅)
  FIG_HALF:0.11,   // 輪郭のいちばん外 (肩) の半幅
  _figure(){
    if(this.FIG) return this.FIG;
    // 腕は無く、肩から足元までほぼまっすぐ下りる
    const R = [[this.FIG_FOOT,0],[0.10,0.20],[0.105,0.45],[0.11,0.62],[0.105,0.71],[0.085,0.765],[0.05,0.79],[0.03,0.82]];
    const pts = R.slice();
    const hc = 0.895, hr = 0.068;
    for(let k = 0; k <= 12; k++){
      const a = -0.95 + (Math.PI + 1.9) * k / 12;   // 首の右から頭の上をまわって首の左へ
      pts.push([hr * Math.cos(a), hc + hr * Math.sin(a)]);
    }
    for(let k = R.length - 1; k >= 0; k--) pts.push([-R[k][0], R[k][1]]);
    this.FIG = pts;
    return pts;
  },
  // 輪郭の高さ y (背の高さ 1) での半幅 (いちばん外側の交点。上辺を切る幅に使う)
  _figHalfAt(y){
    const F = this._figure();
    let hx = 0;
    for(let m = 0; m + 1 < F.length; m++){
      const a = F[m], b = F[m + 1];
      if((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue;
      const k = (y - a[1]) / (b[1] - a[1]);
      hx = Math.max(hx, Math.abs(a[0] + (b[0] - a[0]) * k));
    }
    return hx;
  },

  VS:`#version 300 es
precision highp float;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 iA;   // 線・色鉛筆の帯: 両端 / 楕円・点: 中心 xy と半径 zw / 四角形: 1・2 番目の角
layout(location=2) in vec4 iB;   // 種類, 回転 (線: 全体の両端あり / 四角形: 塗りの濃さ / 帯: 帯に沿った位置), 線の半幅, 不透明度
layout(location=3) in vec4 iC;   // 色, 手描きのばらつきの種 (0..1。帯は区間の地面での長さ px)
layout(location=5) in float iZ;   // 奥行き (視点からの距離 / 4D。3D FX 用の深度。紙は 1)
layout(location=4) in vec4 iD;   // 線: 全体の両端 / 楕円: 縁の色と地面の x 軸の画面での向き / 四角形: 3・4 番目の角 / 帯: 両端の継ぎ目の向き
uniform vec2 uCam;               // 画面の中心
uniform vec2 uHalf;              // 画面の半幅・半高
uniform float uPx;               // 1px の長さ
uniform float uHand;             // 手描きの揺れ (線のたわみは最大で約 5px × uHand)
out vec2 vW;
flat out vec4 vA;
flat out vec4 vB;
flat out vec4 vC;
flat out vec4 vD;
void main(){
  vA = iA; vB = iB; vC = iC; vD = iD;
  float type = iB.x;
  float pad = type > 4.5 ? iB.z * 1.3 + 3.0 * uPx : iB.z * 2.0 + (3.0 + 7.0 * uHand) * uPx;
  vec2 w;
  if(type < 0.5 || type > 4.5){                     // 線分・色鉛筆の帯
    vec2 a = iA.xy, b = iA.zw;
    vec2 d = b - a;
    float L = length(d);
    vec2 t = L > 1e-7 ? d / L : vec2(1.0, 0.0);
    vec2 n = vec2(-t.y, t.x);
    w = a + t * (aCorner.x * (L + 2.0 * pad) - pad) + n * ((aCorner.y * 2.0 - 1.0) * pad);
  } else if(type > 2.5 && type < 3.5){              // 四角形
    vec2 mn = min(min(iA.xy, iA.zw), min(iD.xy, iD.zw)) - pad;
    vec2 mx = max(max(iA.xy, iA.zw), max(iD.xy, iD.zw)) + pad;
    w = mix(mn, mx, aCorner);
  } else if(type > 3.5){                            // 紙
    w = uCam + (aCorner * 2.0 - 1.0) * uHalf;
  } else {                                          // 楕円・点
    float R = max(iA.z, iA.w) + pad;
    w = iA.xy + (aCorner * 2.0 - 1.0) * R;
  }
  vW = w;
  gl_Position = vec4((w - uCam) / uHalf, iZ * 2.0 - 1.0, 1.0);
}`,

  FS:`#version 300 es
precision highp float;
in vec2 vW;
flat in vec4 vA;
flat in vec4 vB;
flat in vec4 vC;
flat in vec4 vD;
uniform float uPx;
uniform float uPencil;
uniform float uHand;
uniform float uBoil;             // 描き直しのコマごとの種のずれ (0..1。0 = 描き直さない)
uniform vec3 uSqFill;
uniform float uFill;             // 楕円の塗りの濃さ (既定 0.74)
uniform float uShade;            // 楕円の片側の影 (既定 1)
uniform float uBlot;             // インクだまりの大きさ (既定 1)
uniform float uGrainP;           // 紙の目 (既定 1)
uniform float uDepthPass;        // 1 = 深度だけ書く (ほぼ透明の画素は捨てる)
out vec4 o;
float h2(vec2 p){
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vn(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float seg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-12), 0.0, 1.0);
  return length(pa - ba * h);
}
float cr(vec2 a, vec2 b){ return a.x * b.y - a.y * b.x; }
// 手で引いた線 a→b までの距離 (x) と、線に沿った位置 (y, px)。S→E はその線の全体 (伸びる途中でも形が変わらないよう全体で測る)。
// bowK = 1 で全体がわずかにたわみ、細かくうねる。0 でまっすぐ (折れ線で描く曲線は区間ごとに測ると継ぎ目で折れるので 0)
vec2 stroke(vec2 w, vec2 a, vec2 b, vec2 S, vec2 E, float sd, float bowK){
  vec2 dE = E - S;
  float Lf = max(length(dE), 1e-7);
  vec2 tf = dE / Lf, nf = vec2(-tf.y, tf.x);
  float hf = clamp(dot(w - S, tf) / Lf, 0.0, 1.0);
  float sp = hf * Lf / uPx;
  float bow = (sd - 0.5) * 2.0 * min(0.012 * Lf, 5.0 * uPx) * 4.0 * hf * (1.0 - hf);
  float wig = (vn(vec2(sp / 34.0 + sd * 91.0, sd * 7.0)) - 0.5) * 1.5 * uPx;
  return vec2(seg(w - nf * (bow + wig) * uHand * bowK, a, b), sp);
}
void main0(){
  float type = vB.x;
  float px = uPx;
  vec2 w = vW;
  float sd = fract((type > 4.5 ? 0.37 : vC.w) + uBoil);
  float hk = min(uHand, 1.0);
  // 紙の目 (紙に付くので画面の画素で測る) と色鉛筆のかすれ
  float tooth = vn(gl_FragCoord.xy * 0.83) * 0.65 + vn(gl_FragCoord.xy * 0.21 + 7.0) * 0.35;
  float grain = 1.0 - uPencil * 0.42 * smoothstep(0.30, 0.90, tooth);
  vec3 col = vC.rgb;
  float a = 0.0;
  if(type < 0.5){                                   // 線分
    bool full = vB.y > 0.5;
    vec2 st = stroke(w, vA.xy, vA.zw, full ? vD.xy : vA.xy, full ? vD.zw : vA.zw, sd, full ? 1.0 : 0.0);
    // 筆圧のむらとインクの出のむら (まっすぐな線は線に沿って、折れ線の曲線は場所で測る)
    vec2 sq = full ? vec2(st.y, sd * 37.0) : w / px;
    float press = 1.0 + 0.45 * uHand * (vn(vec2(sq.x / 70.0, sq.y / 70.0 + 3.0)) - 0.5);
    float ink = 1.0 - 0.26 * uPencil * vn(vec2(sq.x / 16.0, sq.y / 16.0 + 9.0));
    float hw = vB.z * clamp(press, 0.6, 1.4);
    a = (1.0 - smoothstep(hw - 0.5 * px, hw + px, st.x)) * grain * ink;
    // 折れ線の曲線は区間の両端を丸めず平らに切る (継ぎ目で両隣が重なって濃い粒にならない)
    vec2 sab = vA.zw - vA.xy;
    float hs = dot(w - vA.xy, sab) / max(dot(sab, sab), 1e-12);
    if(!full && (hs < 0.0 || hs >= 1.0)) a = 0.0;
    if(full){   // ペン先を置いた所と離した所のインクだまり
      float rb = max(hw * 1.45, 1.0 * px) * (0.85 + 0.3 * h2(vec2(sd, 3.0))) * uBlot;
      float db = min(length(w - vA.xy), length(w - vA.zw)) - rb;
      a = max(a, (1.0 - smoothstep(-0.5 * px, px, db)) * 0.95 * hk);
    }
  } else if(type < 1.5){                            // 楕円 (透けるマーカーの塗り + ペンの縁)
    // 形は主軸の向き (vB.y, ab) で測る。手描きのばらつきは楕円自身の地面の x 軸の向き (vD.w) で測る
    // (主軸は真円をまたぐと 90° 入れ替わるので、ばらつきをそれで測ると地面が倒れる途中で跳ねる)
    vec2 ab = vA.zw;
    vec2 dw = w - vA.xy;
    vec2 q = rot(-vB.y) * dw;
    vec2 g = rot(-vD.w) * dw;
    mat2 g2q = rot(vD.w - vB.y);
    float rq = length(q / ab);
    float de = (rq - 1.0) * rq / max(length(q / (ab * ab)), 1e-6);   // 縁までの距離 (細長くても縁の太さがそろう)
    // 塗りは縁から少しずれ、はみ出したり足りなかったりする (uHand。0 で縁と同じ形)
    // (ずれは大きさに比例させず、大きい楕円でも数 px まで)
    vec2 fo = (vec2(h2(vec2(sd, 1.3)), h2(vec2(sd, 7.9))) - 0.5) * min(0.24 * min(ab.x, ab.y), 5.0 * px) * uHand;
    vec2 fab = ab + min(0.07 * min(ab.x, ab.y), 3.0 * px) * uHand * (h2(vec2(sd, 4.1)) - 0.6);
    vec2 qf = q - g2q * fo, gf = g - fo;
    float rf = length(qf / fab);
    float dfl = (rf - 1.0) * rf / max(length(qf / (fab * fab)), 1e-6);
    float fil = 1.0 - smoothstep(-px, px, dfl);
    // マーカーの筆致: 太いペン先で一方向に塗った帯。帯の重なりが濃く、帯の中もむらになる。縁にインクがたまる
    float sa = -0.6 + 1.0 * h2(vec2(sd, 9.2));
    vec2 sdir = vec2(cos(sa), sin(sa));
    float v = dot(gf, vec2(-sdir.y, sdir.x)) / (9.0 * px) + sd * 5.0 + 0.7 * vn(vec2(dot(gf, sdir) / (55.0 * px), sd * 3.0));
    float fv = fract(v);
    float lap = smoothstep(0.80, 0.95, fv) * (1.0 - smoothstep(0.95, 1.0, fv)) * (0.4 + 0.6 * h2(vec2(floor(v), sd * 13.0)));
    float streak = vn(vec2(dot(gf, sdir) / (40.0 * px), floor(v) * 3.7 + sd * 11.0));
    float pool = smoothstep(-3.0 * px, -0.5 * px, dfl);
    // 片側の影 (縁に近く、楕円ごとに決まった側が濃い)
    float la = 6.2831853 * h2(vec2(sd, 3.3));
    float shade = smoothstep(0.45, 1.0, rf) * smoothstep(-0.3, 0.9, dot(qf / fab / max(rf, 1e-4), g2q * vec2(cos(la), sin(la))));
    float dark = uPencil * (0.08 * lap + 0.06 * streak + 0.06 * pool) + hk * 0.13 * shade * uShade;
    vec3 fc = vC.rgb * (1.0 - dark);
    float fa = fil * uFill;
    // ペンの縁: 一周でわずかに内外へずれて描き始めと終わりが食い違い、描き終わりは少し重なる
    float u = fract((atan(g.y, g.x) - 6.2831853 * h2(vec2(sd, 5.5))) / 6.2831853);
    float drift = (h2(vec2(sd, 6.6)) - 0.5) * 2.6 * px * uHand;
    float wobR = (vn(vec2(u * 6.0 + sd * 17.0, 2.0)) - 0.5) * 1.3 * px * uHand;
    float d1 = abs(de - drift * (u - 0.5) - wobR);
    float d2 = u < 0.10 ? abs(de - drift * (u + 0.5) - wobR) : 1e9;
    float rhw = vB.z * (1.0 + 0.35 * uHand * (vn(vec2(u * 9.0, sd * 23.0)) - 0.5));
    float rim = (1.0 - smoothstep(rhw - 0.5 * px, rhw + px, min(d1, d2))) * grain;
    float A = rim + fa * (1.0 - rim);
    o = vec4((vD.rgb * rim + fc * fa * (1.0 - rim)) * vB.w, A * vB.w);
    return;
  } else if(type < 2.5){                            // 点
    float d = length(w - vA.xy) - vA.z * (0.85 + 0.3 * h2(vec2(sd, 2.0)));
    a = 1.0 - smoothstep(-0.5 * px, px, d);
  } else if(type < 3.5){                            // 四角形 (水彩の塗り vB.y + ペンの縁)
    vec2 P0 = vA.xy, P1 = vA.zw, P2 = vD.xy, P3 = vD.zw;
    // ペンの縁: 辺ごとに少したわみ、角で少し突き抜ける
    float ov = 2.4 * px * uHand;
    float d = 1e9;
    for(int k = 0; k < 4; k++){
      vec2 pa = k == 0 ? P0 : (k == 1 ? P1 : (k == 2 ? P2 : P3));
      vec2 pb = k == 0 ? P1 : (k == 1 ? P2 : (k == 2 ? P3 : P0));
      float sk = h2(vec2(sd * 7.0, float(k)));
      vec2 td = normalize(pb - pa + 1e-9);
      vec2 a2 = pa - td * ov * (0.2 + 0.8 * sk), b2 = pb + td * ov * (1.0 - 0.8 * sk);
      d = min(d, stroke(w, a2, b2, a2, b2, fract(sd + 0.37 * float(k)), 0.6).x);
    }
    // 水彩: 縁から少しずれ、縁にたまって濃く、中はむら
    vec2 ww = w - (vec2(h2(vec2(sd, 2.1)), h2(vec2(sd, 8.4))) - 0.5) * 3.0 * px * uHand;
    float di = min(min(seg(ww, P0, P1), seg(ww, P1, P2)), min(seg(ww, P2, P3), seg(ww, P3, P0)));
    float c0 = cr(P1 - P0, ww - P0), c1 = cr(P2 - P1, ww - P1), c2 = cr(P3 - P2, ww - P2), c3 = cr(P0 - P3, ww - P3);
    bool inside = (c0 >= 0.0 && c1 >= 0.0 && c2 >= 0.0 && c3 >= 0.0) || (c0 <= 0.0 && c1 <= 0.0 && c2 <= 0.0 && c3 <= 0.0);
    float sdist = inside ? -di : di;
    vec2 e1 = P1 - P0, e3 = P3 - P0;
    float det = cr(e1, e3);
    vec2 st2 = abs(det) > 1e-12 ? vec2(cr(ww - P0, e3), cr(e1, ww - P0)) / det : vec2(0.0);   // 四角の中の位置 (0..1)
    float blot = vn(st2 * 3.0 + sd * 20.0);
    float edge = smoothstep(-2.6 * px, -0.3 * px, sdist);
    float fa = (1.0 - smoothstep(-px, px, sdist)) * vB.y * (0.80 + uPencil * (0.32 * (blot - 0.5) + 0.40 * edge)) * (1.0 - uPencil * 0.18 * tooth);
    float hw = vB.z * 1.2;
    float oa = (1.0 - smoothstep(hw - 0.5 * px, hw + px, d)) * 0.92 * grain;
    // 角のインクだまり
    float dc = min(min(length(w - P0), length(w - P1)), min(length(w - P2), length(w - P3))) - max(hw * 1.5, 1.0 * px) * uBlot;
    oa = max(oa, (1.0 - smoothstep(-0.5 * px, px, dc)) * 0.9 * hk);
    fa = clamp(fa, 0.0, 1.0);
    float A = (oa + fa * (1.0 - oa)) * vB.w;
    o = vec4((vC.rgb * oa + uSqFill * fa * (1.0 - oa)) * vB.w, A);
    return;
  } else if(type < 4.5){                            // 紙
    col = vC.rgb * (0.99 + uGrainP * 0.016 * vn(gl_FragCoord.xy * 0.35) + uGrainP * 0.01 * vn(gl_FragCoord.xy * 0.04) + (1.0 - uGrainP) * 0.013);
    a = 1.0;
  } else {                                          // 色鉛筆の帯 (折れ線の 1 区間。継ぎ目は両隣と同じ向きで切って重ならない)
    vec2 pa = vA.xy, pb = vA.zw;
    vec2 tt = normalize(pb - pa + 1e-9), nn = vec2(-tt.y, tt.x);
    if(dot(w - pa, vD.xy) < 0.0 || dot(w - pb, vD.zw) >= 0.0){ o = vec4(0.0); return; }
    float hw = vB.z;
    float x = dot(w - pa, nn) / hw;                 // 帯の幅の向き (-1..1。正が上側)
    float s = vB.y + vC.w * dot(w - pa, tt) / max(length(pb - pa), 1e-7);   // 帯に沿った位置 (地面で測った px。倒れても筆致が滑らない)
    vec2 p = vec2(s, x * 92.0) / (1080.0 * px);     // 帯に付いた座標 (いまの解像度の px)
    // 縁はくっきり (少しぎざぎざ)。縁そのものを色鉛筆でなぞってあり、ぼかしで薄れない
    float ax = abs(x) + 0.030 * (vn(vec2(p.x / 16.0, sign(x) * 5.0 + sd * 9.0)) - 0.5) + 0.018 * (vn(vec2(p.x / 3.5, sign(x) * 2.0)) - 0.5);
    float pw = px / max(hw, 1e-7);                  // 1px を帯の幅の単位で
    float inside = 1.0 - smoothstep(1.0 - pw, 1.0 + pw, ax);
    if(inside <= 0.0){ o = vec4(0.0); return; }
    // 濃さ: 下側の縁寄りがいちばん濃く、上側の縁沿いも濃い。中ほどは淡い。帯に沿ってゆっくりむらになる
    float dens = 0.30 + 0.50 * smoothstep(0.15, 1.0, -x) + 0.30 * smoothstep(0.55, 1.0, x) + 0.16 * (vn(vec2(p.x / 170.0, sd * 5.0 + x * 1.5)) - 0.5);
    // 縁のなぞり線 (ところどころかすれて途切れる)
    float rim = smoothstep(1.0 - 3.5 * pw, 1.0 - 1.0 * pw, ax) * smoothstep(0.25, 0.6, vn(vec2(p.x / 9.0, sign(x) * 7.0 + sd * 3.0)));
    dens = max(dens, 0.95 * rim);
    // 筆致: 帯に対して 25° と -10° の 2 方向に伸びた粒の流れを重ねる (線の並びは不揃い)
    float s1 = vn(vec2(dot(p, vec2(0.906, 0.423)) / 8.0, dot(p, vec2(-0.423, 0.906)) / 1.3 + sd * 21.0));
    float s2 = vn(vec2(dot(p, vec2(0.985, -0.174)) / 11.0, dot(p, vec2(0.174, 0.985)) / 1.5 + 9.0));
    float strokes = smoothstep(0.35, 0.85, max(s1, 0.9 * s2));
    float D = clamp(dens * (0.70 + 0.55 * strokes), 0.0, 1.0);
    // 粉っぽさ: 顔料の粒が紙の目の山に引っかかる。粒は柔らかく、濃い所でも白く抜ける
    float nP = vn(p * 0.75 + sd * 13.0) * 0.55 + vn(p * 1.6 + 41.0) * 0.30 + tooth * 0.15;
    float c = smoothstep(1.0 - 1.1 * D - 0.12, 1.0 - 1.1 * D + 0.12, nP);
    c *= 1.0 - 0.45 * smoothstep(0.62, 0.86, vn(p * 1.9 + 77.0));   // 濃い所にも残る紙の白い点
    // 粒ごとに色が違う (明るい黄緑〜濃い緑)。重なって濃い所ほど暗い粒が増える
    float tone = clamp(0.15 + 0.70 * D + 0.80 * (vn(p * 0.8 + 57.0) - 0.5), 0.0, 1.0);
    col = mix(min(vC.rgb * vec3(1.75, 1.45, 1.6) + vec3(0.05, 0.03, 0.0), vec3(1.0)), vC.rgb * 0.72, tone);
    a = c * (0.68 + 0.24 * D) * inside;
  }
  a *= vB.w;
  o = vec4(col * a, a);
}
void main(){
  main0();
  if(uDepthPass > 0.5 && o.a < 0.12) discard;
}`,


  _compile(type, src){
    const gl = this.gl;
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('Rhizome shader:', gl.getShaderInfoLog(s));
    return s;
  },
  _link(vs, fs){
    const gl = this.gl;
    const p = gl.createProgram();
    gl.attachShader(p, this._compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, this._compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)){ console.error('Rhizome link:', gl.getProgramInfoLog(p)); return null; }
    return p;
  },

  init(gl){
    this.gl = gl;
    this._drift0 = Math.random() * 1000;   // 画面の流れの始めの向きを起動ごとに変える
    this.prog = this._link(this.VS, this.FS);
    this.ok = !!this.prog;
    if(this.ok){
      const U = (n)=>gl.getUniformLocation(this.prog, n);
      this.U = { cam:U('uCam'), half:U('uHalf'), px:U('uPx'), pencil:U('uPencil'), hand:U('uHand'), boil:U('uBoil'), sqFill:U('uSqFill'), fill:U('uFill'), shade:U('uShade'), blot:U('uBlot'), grainP:U('uGrainP'), depthPass:U('uDepthPass') };
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      this.cornerVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerVBO);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,0, 1,0, 0,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.instVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instVBO);
      for(let k = 0; k < 4; k++){
        gl.enableVertexAttribArray(1 + k);
        gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, 68, k * 16);
        gl.vertexAttribDivisor(1 + k, 1);
      }
      gl.enableVertexAttribArray(5);
      gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 68, 64);
      gl.vertexAttribDivisor(5, 1);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
    this._memo = new Map();
    this.initialized = true;
  },
  update(){},

  // 色相の回し (deg)。0 のときは元の色 (COL) をそのまま返す。マーカー = 黄緑の楕円と円盤 / 線 = 緑・灰茶の線と点・帯 / 矢印 = 青
  _palette(mk, ln, ar){
    if(!mk && !ln && !ar) return this.COL;
    const rot = (c, deg)=>{
      if(!deg) return c;
      const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), k = (1 - cs) / 3, w = Math.sqrt(1 / 3) * sn;
      const r = c[0], g = c[1], b = c[2];
      return [
        Math.max(0, Math.min(1, r * (cs + k) + g * (k - w) + b * (k + w))),
        Math.max(0, Math.min(1, r * (k + w) + g * (cs + k) + b * (k - w))),
        Math.max(0, Math.min(1, r * (k - w) + g * (k + w) + b * (cs + k))),
      ];
    };
    const C = Object.assign({}, this.COL);
    for(const k of ['lime', 'limeRim', 'hub', 'mint', 'relay']) C[k] = rot(C[k], mk);
    for(const k of ['green', 'dot', 'taupe', 'band']) C[k] = rot(C[k], ln);
    C.blue = rot(C.blue, ar);
    return C;
  },

  // ── 乱数 (整数 3 つ + シードから 0..1) ──
  _hash(a, b, c){
    let x = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x2f6b2f8b) ^ this._salt;
    x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
    x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
    x ^= x >>> 15;
    return (x >>> 0) / 4294967296;
  },

  // 画面のゆっくりした流れ (時間の単位ごと)
  // 周期の違う正弦波の和で、向きがゆるやかに変わりながらさまよう (一方向へ流れ続けない)。
  // 始めの向きは起動ごとにランダム (init で決める _drift0) と Seed で決まる (位相は cfg.camPh)
  _camW:[[1.2, 0.021], [0.8, 0.034], [0.5, 0.055]],   // [振れ幅, 角速度]
  _cam(t){
    const c = this._cfg, ph = c.camPh;
    let x = 0, y = 0;
    for(let k = 0; k < 3; k++){ const a = this._camW[k][0], w = this._camW[k][1]; x += a * Math.sin(w * t + ph[k]); y += a * Math.sin(1.13 * w * t + ph[k + 3]); }
    return [c.drift * x, c.drift * y];
  },
  _camV(t){
    const c = this._cfg, ph = c.camPh;
    let x = 0, y = 0;
    for(let k = 0; k < 3; k++){ const a = this._camW[k][0], w = this._camW[k][1]; x += a * w * Math.cos(w * t + ph[k]); y += 1.13 * a * w * Math.cos(1.13 * w * t + ph[k + 3]); }
    return [c.drift * x, c.drift * y];
  },
  // 時刻 s に生まれ、およそ T 続く要素の置き場所の基準: そのときのカメラから、進む向きへ T の半分ぶん先
  // (生まれてから画面の中ほどを通り過ぎるので、カメラの進む先が空かない)
  _camAt(s, T){
    const p = this._cam(s), v = this._camV(s);
    return [p[0] + v[0] * T * 0.5, p[1] + v[1] * T * 0.5];
  },

  // 立ち上がるときの地面の回り (rad)。周期ごとにゆるやかに変わる (Yaw が振れ幅。始まりは起動ごとにランダム)。
  // 周期の切り替わりは平らな間 (周期の 15%) に置くので、回りが変わっても絵は跳ねない
  _yawAt(t){
    const c = this._cfg;
    return c.yawM * Math.sin(0.8 * Math.floor(t / c.cyc + 0.85) + c.yawPh);
  },
  // Relayout の区切りごとの乱数 (0..1)。_salt を使わず、区切りを含めたシードと c だけで決まる
  _relHash(seed, c){
    let x = Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(c | 0, 0x85ebca77);
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  },
  // 時刻 s の周期で立ち上がりきったときの向き (yaw) の座標 (qx = 画面の横, qy = 奥) から地面へ。
  // Relayout Angle の図全体の回り (cfg.psi0) も足す (立ち上がった画面 = psi0 + yaw)
  _fromYaw(qx, qy, tx, ty, s){
    const a = this._cfg.psi0 + this._yawAt(s), cp = Math.cos(a), sp = Math.sin(a);
    return [tx + qx * cp + qy * sp, ty - qx * sp + qy * cp];
  },
  // 地面の点 (中心からのずれ) が、立ち上がりきったときの画面に入るか
  _inRisen(dx, dy, s){
    const c = this._cfg;
    const a = c.psi0 + this._yawAt(s), cp = Math.cos(a), sp = Math.sin(a);
    const qx = dx * cp - dy * sp, qy = dx * sp + dy * cp;
    const depth = qy * c.sphM + c.D;
    if(depth < 0.3) return false;
    const k = c.D / depth;
    return Math.abs(qx * k) < c.aspect * 0.55 && Math.abs(qy * c.cphM * k) < 0.55;
  },

  // 枠 id の要素の、時刻 t を含む周期 (寿命 = Life × lifeMul のまわりでばらつく)。x は周期内の位置 0..1
  _pool(id, t, lifeMul){
    const c = this._cfg;
    let T = c.life * lifeMul * (0.7 + 0.6 * this._hash(id, 0, 1));
    if(c.beat) T = Math.max(1, Math.round(T * 2) / 2);
    let o = this._hash(id, 0, 2) * T;
    if(c.beat) o = Math.floor(o * 2) / 2;
    const n = Math.floor((t + o) / T), s = n * T - o;
    return { n, s, T, x:(t - s) / T };
  },
  // ノード i の周期と位相のずれ。beat では半拍にそろえる
  _period(i){
    const c = this._cfg;
    let T = c.life * (0.6 + 0.9 * this._hash(i, 0, 1));
    if(c.beat) T = Math.max(1, Math.round(T * 2) / 2);
    return T;
  },
  _cycAt(i, t){
    const T = this._period(i);
    let o = this._hash(i, 0, 2) * T;
    if(this._cfg.beat) o = Math.floor(o * 2) / 2;
    return this._cyc(i, Math.floor((t + o) / T), T, o);
  },
  // ノード i の n 回目の周期 (種類・段・寿命)。位置は _place で決める
  _cyc(i, n, T, o){
    const key = i + ':' + n;
    let r = this._memo.get(key);
    if(r) return r;
    const c = this._cfg;
    const s = n * T - o;
    const hk = this._hash(i, n, 4);
    let kind = 'e';                                       // e = 楕円 / d = 端点 / s = 四角 / m = 菱形
    if(hk < c.pSquare) kind = 's';
    else if(hk < c.pSquare + c.pDiamond) kind = 'm';
    else if(hk < c.pSquare + c.pDiamond + c.pTendril) kind = 'd';
    const pin = Math.min(0.5, Math.max(0.12, 0.1 * T));
    r = {
      i, n, s, T, pin, kind,
      present: this._hash(i, n, 3) < 0.86,
      tier: Math.floor(this._hash(i, n, 5) * 3.999),
      h: this._hash(i, n, 9),
      x:0, y:0, parent:null, placed:false, links:null,
      tPop:s, tDie:s + 0.8 * T,
    };
    this._memo.set(key, r);
    return r;
  },
  // 位置: 段が浅く、生まれる時点で生きている親がいればその近く。いなければ画面のどこか
  // (立ち上がりがあるときは、平らな画面と立ち上がった画面のどちらかに入る所)
  _place(r){
    if(r.placed) return r;
    r.placed = true;
    const c = this._cfg;
    // 親の候補を 4 つまで当たる
    for(let tr = 0; tr < 4 && r.tier > 0 && c.N > 1 && !r.parent; tr++){
      let j = Math.floor(this._hash(r.i, r.n, 20 + tr) * c.N);
      if(j === r.i) j = (j + 1) % c.N;
      const p = this._cycAt(j, r.s);
      if(!p.present || p.tier >= r.tier || p.kind === 'd') continue;
      this._place(p);
      if(r.s < p.tPop + p.pin || r.s >= p.tDie - p.pin) continue;
      const a = this._hash(r.i, r.n, 7) * Math.PI * 2;
      const dist = c.spread * (0.07 + 0.16 * this._hash(r.i, r.n, 8)) * (r.kind === 'd' ? 2.2 : 1.0);
      r.x = p.x + Math.cos(a) * dist;
      r.y = p.y + Math.sin(a) * dist * 0.8;
      r.parent = p;
    }
    if(!r.parent){
      const [tx, ty] = this._camAt(r.s, r.T);
      // 平らな画面の中の位置 (ox, oy) を、Relayout Angle の回り (psi0) を戻して地面へ (psi0 = 0 なら同じ値)
      const ox = (this._hash(r.i, r.n, 10) - 0.5) * c.aspect * 1.04, oy = (this._hash(r.i, r.n, 11) - 0.5) * 1.0;
      r.x = tx + (ox * c.cp0 + oy * c.sp0);
      r.y = ty + (oy * c.cp0 - ox * c.sp0);
      for(let k = 0; k < 6 && c.riseK > 0; k++){
        const dx = (this._hash(r.i, r.n, 30 + 2 * k) - 0.5) * 3.2, dy = (this._hash(r.i, r.n, 31 + 2 * k) - 0.5) * 3.2;
        const sx0 = dx * c.cp0 - dy * c.sp0, sy0 = dx * c.sp0 + dy * c.cp0;   // 平らな画面での位置
        if((Math.abs(sx0) < c.aspect * 0.52 && Math.abs(sy0) < 0.5) || this._inRisen(dx, dy, r.s)){ r.x = tx + dx; r.y = ty + dy; break; }
      }
    }
    // 親がいれば線が伸びて届いた所でポップ
    if(r.parent){
      const d = Math.hypot(r.x - r.parent.x, r.y - r.parent.y);
      r.tPop = r.s + Math.min(1.2, Math.max(0.15, d / 0.35));
    }
    if(r.tPop + r.pin > r.tDie) r.tPop = Math.max(r.s, r.tDie - r.pin);
    return r;
  },
  // 現れたとき近くで生きているノード (親を除く) へ伸ばす線の相手
  _linksOf(r){
    if(r.links) return r.links;
    r.links = [];
    const c = this._cfg;
    if(r.kind === 'd' || c.links <= 0) return r.links;
    const want = Math.round(c.links * (1.5 + 3.0 * this._hash(r.i, r.n, 12)));
    if(want <= 0) return r.links;
    // 近くのノード (R 以内) / 網をまたぐ遠くのノード (R〜2.6R、長い線) / 四角どうしはさらに遠くまで (茶色の長い線)
    const R = 0.40 * c.spread * c.linkRange, RL = 2.6 * R, RS = 0.9 * c.spread, t0 = r.tPop;
    const cand = [], far = [], sq = [];
    for(let j = 0; j < c.N; j++){
      if(j === r.i) continue;
      const q = this._cycAt(j, t0);
      if(!q.present || q.kind === 'd' || q === r.parent) continue;
      this._place(q);
      if(t0 < q.tPop + q.pin || t0 > q.tDie - 0.5 * q.pin) continue;
      const dx = q.x - r.x, dy = q.y - r.y, d2 = dx * dx + dy * dy;
      if(d2 < R * R) cand.push([d2, q]);
      else if(d2 < RL * RL) far.push([this._hash(r.i * 977 + j, r.n, 13), q]);   // 遠くは距離でなく乱数で選ぶ
      if(r.kind === 's' && q.kind === 's' && d2 >= R * R && d2 < RS * RS) sq.push([d2, q]);
    }
    cand.sort((a, b)=>a[0] - b[0]);
    for(let k = 0; k < Math.min(want, cand.length); k++) r.links.push(cand[k][1]);
    far.sort((a, b)=>a[0] - b[0]);
    const nFar = Math.floor(c.links * 1.2 * this._hash(r.i, r.n, 14) + 0.5);
    for(let k = 0; k < Math.min(nFar, far.length); k++) r.links.push(far[k][1]);
    sq.sort((a, b)=>a[0] - b[0]);
    for(let k = 0; k < Math.min(2, sq.length); k++) if(!r.links.includes(sq[k][1])) r.links.push(sq[k][1]);
    return r.links;
  },

  _ease(x, k){ const c1 = 1.7 * k, c3 = c1 + 1, y = x - 1; return 1 + c3 * y * y * y + c1 * y * y; },
  // ノードの大きさ: tPop でふくらんで (弾んで) 現れ、tDie からしぼむ
  _scale(r, t){
    const c = this._cfg;
    if(t < r.tPop) return 0;
    const pout = 0.8 * r.pin;
    if(t > r.tDie + pout) return 0;
    const g = this._ease(Math.min(1, (t - r.tPop) / r.pin), c.pop);
    const y = Math.max(0, Math.min(1, (t - r.tDie) / pout));
    const k = (1 - y * y * (3 - 2 * y)) * (1 + 0.25 * c.pop * Math.sin(y * Math.PI));
    return Math.max(0, g * k);
  },

  // 周期の中の位置 x で、xPop にふくらんで (弾んで) 現れ、xDie からしぼむ大きさ。pin = ふくらむ・しぼむ長さ
  _popAt(x, xPop, xDie, pin, pop){
    if(x < xPop || x > xDie + pin) return 0;
    const g = this._ease(Math.min(1, (x - xPop) / pin), pop);
    const y = Math.max(0, Math.min(1, (x - xDie) / pin));
    return Math.max(0, g * (1 - y * y * (3 - 2 * y)));
  },
  _clamp01(v){ return v < 0 ? 0 : (v > 1 ? 1 : v); },

  // 扇 (逃走線): 小さなバネから青い線が同じ向きに巻きながら扇形に伸び、届いた先で黄緑の円盤がふくらむ。
  // 円盤は流れに向き合い、遠いほど大きい。いくつかは黒い種。緑の線が円盤を抜けて先へ伸びる (Links)。
  // 最後は尾が先へ追いついて消える (intro-08 / 08b / 08c の雰囲気)
  _fan(K){
    const {t, H, C} = K;
    const nC = Math.round(14 * K.pct('curves')), nF = K.num('fans', 1, 10), openK = K.pct('open'), swK = K.pct('swirl'), seedK = K.pct('seeds');
    const coilK = K.pv('coil', 1), discK = K.pv('discSize', 1), seedSzK = K.pv('seedSize', 1), aimK = K.pv('aim', 1), stagK = K.pv('stagger', 1), lenMixK = K.pv('lenMix', 1), scatK = K.pv('scatter', 1);
    const greenP = K.pv('greenShare', 0.22), dashP = K.pv('dashed', 0.18);
    if(nC <= 0) return;
    const c01 = this._clamp01;
    for(let g = 0; g < nF; g++){
      const id = 600000 + g, cy2 = this._pool(id, t, 2.6), n = cy2.n, s = cy2.s, x = cy2.x;
      if(H(id, n, 3) > 0.85 || x > 0.95) continue;
      const [tx, ty] = this._camAt(s, cy2.T);
      const sx = tx + (H(id, n, 4) - 0.5) * K.aspect * 0.8, sy = ty + (H(id, n, 5) - 0.5) * 0.7;
      const dir = Math.atan2(ty - sy, tx - sx + 1e-6) + (H(id, n, 6) - 0.5) * 1.2 * aimK;   // おおむね画面の中ほどへ向く
      const open = (0.8 + 0.9 * H(id, n, 7)) * openK;
      const len = (0.55 + 0.4 * H(id, n, 8)) * K.spread;
      const sw = (H(id, n, 9) < 0.5 ? -1 : 1) * (0.5 + 0.6 * H(id, n, 10)) * swK;
      const al = 0.9 * c01(x / 0.03) * (1 - c01((x - 0.88) / 0.07));
      // 源のバネ: 線の根元の後ろに小さく巻く
      const ca = Math.cos(dir), sa = Math.sin(dir), cL = 0.07 * K.sizeK * coilK, cr = 0.012 * K.sizeK * coilK;
      const coil = (v)=>{
        const k = v * 10 * Math.PI, along = -cL * (1 - v) + cr * 0.6 * Math.cos(k), side = cr * Math.sin(k);
        return [sx + ca * along - sa * side, sy + sa * along + ca * side, 0];
      };
      K.pushPoly(K.arcs, coil, 90, 0, c01(x / 0.06), K.hwB, C.ink, al, false, H(id, n, 11));
      for(let j = 0; j < nC; j++){
        const hj = (c)=>H(id * 64 + j, n, c);
        const th = dir + open * ((nC > 1 ? j / (nC - 1) : 0.5) - 0.5) + (hj(1) - 0.5) * 0.08 * scatK;
        const Lj = len * (lenMixK === 1 ? 0.75 + 0.45 * hj(2) : Math.max(0.3, 0.975 + 0.45 * (hj(2) - 0.5) * lenMixK));
        const ex = sx + Math.cos(th) * Lj, ey = sy + Math.sin(th) * Lj;
        // 3 次の曲線: 出だしは巻く向きへ振れ、先は流れに沿って入る
        const a1 = th + sw * 0.9, a2 = th - sw * 0.4;
        const c1x = sx + Math.cos(a1) * Lj * 0.5, c1y = sy + Math.sin(a1) * Lj * 0.5;
        const c2x = ex - Math.cos(a2) * Lj * 0.35, c2y = ey - Math.sin(a2) * Lj * 0.35;
        const f = (v)=>{
          const w0 = (1 - v) * (1 - v) * (1 - v), w1 = 3 * (1 - v) * (1 - v) * v, w2 = 3 * (1 - v) * v * v, w3 = v * v * v;
          return [w0 * sx + w1 * c1x + w2 * c2x + w3 * ex, w0 * sy + w1 * c1y + w2 * c2y + w3 * ey, 0];
        };
        const st = (0.04 + 0.22 * hj(3)) * stagK, xe = 0.80 - st * 0.4;
        const lf = K.life2(x - st, 0.20, 0.62 - st * 0.5, xe - st);
        if(!lf) continue;
        const colL = hj(4) < greenP ? C.green : C.blue, dashed = hj(5) < dashP;
        K.pushPoly(K.arcs, f, dashed ? 34 : 26, lf[0], lf[1], K.hwL, colL, al, dashed, hj(6));
        if(lf[1] >= 1 && lf[0] <= 0 && !dashed) K.pushArrow(K.arcs, f(1), f(0.97), K.hwL, colL, al, hj(7));
        // 先の円盤 (4 分の 1 は黒い種): 線が 0.86 まで届いたらふくらむ
        const xp = st + 0.20 * 0.86;
        const sc = this._popAt(x, xp, xe - 0.06, 0.05, K.pop) * (1 + 0.15 * K.kick);
        if(sc <= 0.001) continue;
        const pc = f(0.86), pn = f(0.88), tang = Math.atan2(pn[1] - pc[1], pn[0] - pc[0]);
        if(hj(8) < seedK){
          K.pushEllipse(pc[0], pc[1], 0.008 * K.sizeK * seedSzK * sc, 0.005 * K.sizeK * seedSzK * sc, tang + Math.PI / 2, C.ink, C.ink, hj(9));
        } else {
          const r = 0.115 * (0.10 + 0.18 * hj(10)) * K.sizeK * discK * (0.6 + 0.6 * Lj / len) * sc;
          K.pushEllipse(pc[0], pc[1], r, r * (0.38 + 0.15 * hj(11)), tang + Math.PI / 2, C.lime, C.limeRim, hj(9));
        }
        if(hj(12) < 0.5 * K.links){
          const q0 = f(0.8), q1 = [pc[0] + Math.cos(tang) * 0.12 * K.spread, pc[1] + Math.sin(tang) * 0.12 * K.spread, 0];
          const g2 = Math.min(c01((x - xp) / 0.08), 1 - c01((x - xe + 0.06) / 0.05));
          K.line3(K.lines, q0, q1, K.hwG, al * 0.9, C.green, hj(13), g2);
          if(g2 >= 1) K.pushArrow(K.lines, q1, [q0[0] + (q1[0] - q0[0]) * 0.9, q0[1] + (q1[1] - q0[1]) * 0.9, 0], K.hwG, C.green, al * 0.9, hj(14));
        }
      }
    }
  },

  // 群れの輪: 黄緑の楕円が輪をまわって順にふくらみ、輪の上の宙の一点 (濃い緑) から全員へ線が伸びる。
  // 輪はゆっくり回り、隣どうしが短い線でつながり、ときどき一つが輪を離れて外へ逃げる (Links)。別の輪とも線でつながる。
  // 平らなときは真上から見るので一点から放射状に、地面が倒れると円錐に見える (1914-08 / 11 / 12a の雰囲気)
  _packs(K){
    const {t, H, C} = K;
    const c01 = this._clamp01, al = 0.88, rings = [];
    const nR = K.num('rings', 1, 12), memK = Math.max(0.05, K.pct('members')), hubK = K.pct('hub'), floatK = K.pct('float');
    const ringK = Math.max(0.05, K.pv('ringSize', 1)), chainP = K.pv('chain', 0.8), runP = K.pv('runaway', 0.12), crossK = K.pv('cross', 0.6), hubSzK = Math.max(0.05, K.pv('hubSize', 1)), memMixK = K.pv('memberMix', 1), jitK = K.pv('ringJitter', 1);
    for(let g = 0; g < nR; g++){
      const id = 700000 + g, cy2 = this._pool(id, t, 3.2), n = cy2.n, s = cy2.s, x = cy2.x;
      if(H(id, n, 3) > 0.85 || x > 0.97) continue;
      const [tx, ty] = this._camAt(s, cy2.T);
      const ox = tx + (H(id, n, 4) - 0.5) * K.aspect * 0.8, oy = ty + (H(id, n, 5) - 0.5) * 0.7;
      const R = (0.09 + 0.12 * H(id, n, 6)) * K.spread * ringK;
      const m = Math.max(5, Math.min(40, Math.round((9 + 12 * H(id, n, 7)) * memK)));
      const z = H(id, n, 8) < floatK ? 0.10 + 0.20 * H(id, n, 9) : 0;          // 宙に浮く輪
      const hub = [ox + (H(id, n, 10) - 0.5) * R * 0.4, oy + (H(id, n, 11) - 0.5) * R * 0.4, z + (0.22 + 0.25 * H(id, n, 12)) * hubK];
      const a0 = H(id, n, 13) * Math.PI * 2 + (H(id, n, 14) - 0.5) * 0.5 * (t - s);
      const sh = this._popAt(x, 0.02, 0.86, 0.04, K.pop);
      if(sh > 0.001) K.pushEllipse(hub[0], hub[1], 0.016 * K.sizeK * hubSzK * sh, 0.010 * K.sizeK * hubSzK * sh, H(id, n, 15) * 3, C.hub, C.limeRim, H(id, n, 16), hub[2]);
      const pos = [];
      for(let j = 0; j < m; j++){
        const hj = (c)=>H(id * 64 + j, n, c);
        const aj = a0 + Math.PI * 2 * (j + (hj(1) - 0.5) * 0.35 * jitK) / m;
        const esc = hj(3) < runP * K.links ? c01((x - 0.5 - 0.15 * hj(4)) / 0.3) : 0;   // 輪を離れて逃げる
        const rr = R * (0.92 + 0.16 * hj(2)) * (1 + 1.6 * esc * esc);
        const p = [ox + Math.cos(aj) * rr, oy + Math.sin(aj) * rr, z];
        pos.push(p);
        const xp = 0.06 + 0.28 * j / m, xd = 0.78 + 0.10 * j / m;
        const sc = this._popAt(x, xp, xd, 0.05, K.pop) * (1 + 0.15 * K.kick);
        const rx = Math.min(R * Math.PI / m * 0.8, 0.05) * (memMixK === 1 ? 0.8 + 0.4 * hj(5) : Math.max(0.2, 1 + 0.4 * (hj(5) - 0.5) * memMixK)) * K.sizeK * sc;
        if(sc > 0.001) K.pushEllipse(p[0], p[1], rx, rx * (0.5 + 0.15 * hj(6)), aj + Math.PI / 2, C.lime, C.limeRim, hj(7), z);
        // 宙の一点から伸びる線 (現れたあと点の側から伸び、消える前に点へ縮む)
        const gl = Math.min(c01((x - xp - 0.04) / 0.10), 1 - c01((x - xd + 0.06) / 0.06));
        if(gl > 0) K.line3(K.lines, hub, p, K.hwG * 0.85, al, C.green, hj(8), gl);
        if(esc > 0.05 && sc > 0.001){
          const ux = Math.cos(aj), uy = Math.sin(aj), L0 = rx * 1.2, L1 = rx * 1.2 + 0.05 * K.spread * esc;
          const q0 = [p[0] + ux * L0, p[1] + uy * L0, z], q1 = [p[0] + ux * L1, p[1] + uy * L1, z];
          K.line3(K.lines, q0, q1, K.hwG, al, C.green, hj(9));
          K.pushArrow(K.lines, q1, q0, K.hwG, C.green, al, hj(10));
        }
      }
      // 隣どうしを短い線で (鎖)
      for(let j = 0; j < m; j++){
        if(H(id * 64 + j, n, 11) > chainP) continue;
        const k = (j + 1) % m, st = 0.06 + 0.28 * Math.max(j, k) / m + 0.04;
        const gc = Math.min(c01((x - st) / 0.05), 1 - c01((x - 0.76 - 0.10 * Math.min(j, k) / m) / 0.05));
        if(gc > 0) K.line3(K.lines, pos[j], pos[k], K.hwG, al, C.green, H(id * 64 + j, n, 12), gc);
      }
      rings.push({id, n, x, pos});
    }
    // 別の輪どうしも長い線でつながる (どちらも輪がそろっている間)
    for(let a = 0; a < rings.length; a++){
      for(let b = a + 1; b < rings.length; b++){
        const A = rings[a], B = rings[b];
        for(let e = 0; e < 2; e++){
          if(H(A.id * 31 + B.id, A.n * 7 + B.n, 40 + e) > crossK * K.links) continue;
          const pa = A.pos[Math.floor(H(A.id, A.n, 50 + e) * A.pos.length)], pb = B.pos[Math.floor(H(B.id, B.n, 50 + e) * B.pos.length)];
          const st = 0.4 + 0.1 * H(A.id + B.id, A.n + B.n, 60 + e);
          const gx = Math.min(c01((Math.min(A.x, B.x) - st) / 0.12), 1 - c01((Math.max(A.x, B.x) - 0.74) / 0.05));
          if(gx > 0) K.line3(K.lines, pa, pb, K.hwG, al * 0.8, C.green, H(A.id + B.id, A.n + B.n, 70 + e), gx);
        }
      }
    }
  },

  // 積層: 網 (黄緑の楕円と緑の線。楕円から矢印の付いた線が伸び、いくつかの楕円を青い縦の両矢印が貫く) の上に、楕円が縦に積み重なる柱が立つ。
  // 柱は 1 つの楕円 (矢印が放射) → 青い軸が伸びる → 上・中・下に楕円が現れて赤い筒に囲まれる → 楕円が詰まって積み重なる
  // → 筒が消え、柱が傾いてうねりながらほどけ、線を伸ばして散る (intro-23 の雰囲気)。
  // 柱と青い縦の軸は、平らなときは地面に寝ていて画面の上へ向かい (つぶれた楕円が縦に重なる、絵と同じ見え方)、
  // 地面が倒れるにつれて根元を蝶番に 90° 立ち上がる (楕円は地面と平行な円になる)。Rise 0 で寝たまま
  _stack(K){
    const {t, H, C} = K;
    const c01 = this._clamp01, al = 0.88;
    const sm = (v)=>{ v = c01(v); return v * v * (3 - 2 * v); };
    const lerp3 = (a, b, k)=>[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    // 画面で見える長さがあるときだけ矢印を付ける (真上から見た縦の線は点になる)
    const arrow = (arr, tip, from, hw, col, a, sd)=>{
      const p0 = K.P3(tip[0], tip[1], tip[2]), p1 = K.P3(from[0], from[1], from[2]);
      if(p0 && p1 && Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) > 0.004) K.pushArrow(arr, tip, from, hw, col, a, sd);
    };
    const nCol = K.num('columns', 0, 8), nLay = K.num('layers', 3, 40), hK = K.pct('height'), axK = K.pct('axes'), arK = K.pct('arrows');
    const colWK = Math.max(0.05, K.pv('colWidth', 1)), unK = K.pv('unravel', 1), csK = K.pv('colSpread', 1), tubeK = Math.max(0.05, K.pv('tubeWidth', 1)), burstN = Math.round(4 * K.pv('burst', 1));
    // 立ち上がりの角度 (要素ごとに少しずれ、少し弾んで立つ) と、そのときの「上」の向き (寝ていると地面の +y = 画面の上)
    const thOf = (lag)=> (Math.PI / 2) * K.riseK * this._ease(c01((K.rn - 0.3 * lag) / 0.7), 0.5 * K.pop);
    const upOf = (th)=> [0, Math.cos(th), Math.sin(th)];
    // ── 網の楕円: 矢印の付いた線と、青い縦の両矢印 ──
    for(const nd of K.netNodes){
      const r = nd.r, hh = (c)=>H(r.i, r.n, c);
      const g = Math.min(c01((t - r.tPop - 0.3 * r.pin) / 0.6), c01((r.tDie - t) / Math.max(0.5 * r.pin, 1e-3)));
      if(g <= 0) continue;
      const nA = Math.min(3, Math.floor(arK * (0.2 + 1.4 * hh(60))));
      for(let k = 0; k < nA; k++){
        const a = hh(61 + k) * Math.PI * 2, L = (0.07 + 0.12 * hh(64 + k)) * K.spread;
        const p0 = [r.x, r.y, 0], p1 = [r.x + Math.cos(a) * L, r.y + Math.sin(a) * L, 0];
        K.line3(K.lines, p0, p1, K.hwG, al, C.green, hh(67 + k), g);
        if(g >= 1) arrow(K.lines, p1, lerp3(p0, p1, 0.9), K.hwG, C.green, al, hh(70 + k));
      }
      if(hh(73) < axK){
        const hA = (0.05 + 0.05 * hh(74)) * hK * Math.min(1, nd.sc), u = upOf(thOf(hh(78)));
        const along = (h)=>[r.x + u[0] * h, r.y + u[1] * h, u[2] * h];
        const top = along(hA), bot = along(-hA);
        K.line3(K.arcs, bot, top, K.hwL, al, C.blue, hh(75));
        arrow(K.arcs, top, along(hA * 0.8), K.hwL, C.blue, al, hh(76));
        arrow(K.arcs, bot, along(-hA * 0.8), K.hwL, C.blue, al, hh(77));
      }
    }
    // ── 柱 ──
    const sx = K.sx;   // 画面の横に見える地面の向き (筒の左右の縁の位置)
    for(let g = 0; g < nCol; g++){
      const id = 900000 + g, cy2 = this._pool(id, t, 3.0), n = cy2.n, s = cy2.s, x = cy2.x;
      if(H(id, n, 3) > 0.9 || x > 0.96) continue;
      const [tx, ty] = this._camAt(s, cy2.T);
      const R = (0.035 + 0.02 * H(id, n, 6)) * K.sizeK * colWK, Hc = (0.30 + 0.20 * H(id, n, 7)) * hK, M = nLay;
      // 根元は、寝ているとき柱の中ほどが画面の高さの中ほどに来る所 (上が画面からはみ出さない)
      const ox = tx + ((g + 0.5) / nCol - 0.5) * 0.85 * csK * K.aspect + (H(id, n, 4) - 0.5) * 0.2, oy = ty - Hc * 0.5 + (H(id, n, 5) - 0.5) * 0.2;
      // 段階 (周期の中の位置 x): 0.02 一つの楕円 / 0.10 青い軸 / 0.22 上・中・下の楕円と赤い筒 / 0.30〜0.55 楕円が詰まる / 0.60〜 ほどけて散る / 0.86〜 消える
      const fade = 1 - sm((x - 0.86) / 0.08);
      const un = sm((x - 0.60) / 0.24);
      const lean = (H(id, n, 8) - 0.5) * 2.0 * R * 4 * unK;           // ほどけると傾く (上ほど横へずれる)
      const ph = H(id, n, 9) * 6.28;
      const th = thOf(H(id, n, 11)), u = upOf(th);
      // 柱の根元から、横 (画面の横に見える地面の向き) に w、上 (柱の向き) に h の点
      const pt = (w, h)=>[ox + sx[0] * w + u[0] * h, oy + sx[1] * w + u[1] * h, u[2] * h];
      // 段 k の楕円の位置 (ほどけると傾き、うねり、いくつかは外へ離れて降りる)
      const at = (k)=>{
        const zk = Hc * k / (M - 1), hk2 = H(id * 64 + k, n, 1);
        const wav = un * (lean * zk / Hc + (R * 1.3 * Math.sin(k * 0.9 + ph) + R * 0.9 * (hk2 - 0.5)) * unK);
        const away = hk2 < 0.22 ? un * un * unK * (0.10 + 0.10 * H(id * 64 + k, n, 2)) * K.spread : 0;
        const aa = H(id * 64 + k, n, 3) * 6.28;
        const q = pt(wav, zk * (1 - 0.5 * (away > 0 ? un : 0)));
        return [q[0] + Math.cos(aa) * away, q[1] + Math.sin(aa) * away, q[2]];
      };
      // 現れる順: 下 → 上と中 → 残りを下から
      const mid = Math.floor((M - 1) / 2);
      const popAt = (k)=> k === 0 ? 0.02 : ((k === M - 1 || k === mid) ? 0.22 : 0.30 + 0.25 * k / (M - 1));
      const pos = [];
      for(let k = 0; k < M; k++){
        const p = at(k);
        pos.push(p);
        const sc = this._popAt(x, popAt(k), 0.86, 0.04, K.pop) * (1 + 0.15 * K.kick);
        // 寝ているときは柱の向きにつぶれた楕円 (横から見た円)、立つと地面と平行な円
        const flat = 0.42 + 0.58 * Math.sin(th);
        if(sc > 0.001) K.pushEllipse(p[0], p[1], R * sc, R * sc * flat * (0.92 + 0.16 * H(id * 64 + k, n, 4)), (H(id * 64 + k, n, 5) - 0.5) * 0.25 * (1 - Math.sin(th)), C.lime, C.limeRim, H(id * 64 + k, n, 6), p[2]);
      }
      const p0 = [ox, oy, 0];
      // 1 つ目の楕円から地面に放射する矢印 (軸が伸びると縮む)
      const gr = Math.min(sm((x - 0.03) / 0.05), 1 - sm((x - 0.14) / 0.05));
      for(let k = 0; k < burstN && gr > 0; k++){
        const a = (k + 0.3 * H(id, n, 10 + k)) * Math.PI * 2 / burstN + H(id, n, 14) * 6.28, L = (0.07 + 0.05 * H(id, n, 15 + k)) * K.spread;
        const q1 = [ox + Math.cos(a) * L, oy + Math.sin(a) * L, 0];
        K.line3(K.lines, p0, q1, K.hwG, al, C.green, H(id, n, 20 + k), gr);
        if(gr >= 1) arrow(K.lines, q1, lerp3(p0, q1, 0.9), K.hwG, C.green, al, H(id, n, 24 + k));
      }
      // 青い軸 (下から上へ伸び、両端に矢印。ほどけると傾いた柱に沿い、やがて消える)
      const ax = sm((x - 0.10) / 0.10), axA = al * (1 - sm((x - 0.66) / 0.10)) * fade;
      if(ax > 0 && axA > 0.002){
        const lt = lean * un * 1.12;
        const b0 = pt(0, -0.08 * Hc), b1 = pt(lt, Hc * 1.14);
        K.line3(K.arcs, b0, b1, K.hwL, axA, C.blue, H(id, n, 30), ax);
        if(ax >= 1){
          arrow(K.arcs, b1, lerp3(b0, b1, 0.94), K.hwL, C.blue, axA, H(id, n, 31));
          arrow(K.arcs, b0, lerp3(b0, b1, 0.05), K.hwL, C.blue, axA, H(id, n, 32));
        }
      }
      // 赤い筒 (柱の左右の縁。下から上へ伸び、端は外へ小さく折れる。ほどけ始めると消える)
      const tg = sm((x - 0.22) / 0.08), tA = al * (1 - sm((x - 0.58) / 0.06)) * fade;
      if(tg > 0 && tA > 0.002){
        for(const sg of [-1, 1]){
          const o = R * 1.18 * tubeK * sg;
          const e0 = pt(o, -0.05 * Hc), e1 = pt(o, Hc * 1.06);
          K.line3(K.arcs, e0, e1, K.hwL, tA, C.red, H(id, n, 40 + sg), tg);
          if(tg >= 1){
            const hk3 = R * 0.30 * tubeK * sg;
            K.line3(K.arcs, e0, [e0[0] + sx[0] * hk3, e0[1] + sx[1] * hk3, e0[2]], K.hwL, tA, C.red, H(id, n, 43 + sg));
            K.line3(K.arcs, e1, [e1[0] + sx[0] * hk3, e1[1] + sx[1] * hk3, e1[2]], K.hwL, tA, C.red, H(id, n, 46 + sg));
          }
        }
      }
      // ほどけると: 隣の段を細い緑の線でつなぎ、傾いた筒の縁を細い緑の線で、上と下の楕円から矢印の付いた線が外へ
      if(un > 0.02){
        const ga = al * Math.min(1, un * 2) * fade;
        for(let k = 0; k + 1 < M; k++) if(H(id * 64 + k, n, 7) < 0.5) K.line3(K.lines, pos[k], pos[k + 1], K.hwG * 0.8, ga, C.green, H(id * 64 + k, n, 8), Math.min(1, un * 1.5));
        for(const sg of [-1, 1]){
          const o = R * 1.4 * tubeK * sg, lt = lean * un;
          K.line3(K.lines, pt(o, 0), pt(o + lt, Hc), K.hwG * 0.8, ga * 0.8, C.green, H(id, n, 50 + sg), Math.min(1, un * 1.5));
        }
        for(const [k, c] of [[0, 60], [M - 1, 61], [1, 62], [M - 2, 63]]){
          const a = H(id, n, c) * 6.28, L = (0.10 + 0.10 * H(id, n, c + 10)) * K.spread * un;
          const q0 = pos[k], q1 = [q0[0] + Math.cos(a) * L, q0[1] + Math.sin(a) * L, q0[2] * (k < 2 ? 0.5 : 1.15)];   // 立っていれば下の線は下へ、上の線は上へ
          K.line3(K.lines, q0, q1, K.hwG, ga, C.green, H(id, n, c + 20));
          if(un > 0.6) arrow(K.lines, q1, lerp3(q0, q1, 0.9), K.hwG, C.green, ga, H(id, n, c + 30));
        }
      }
    }
  },

  // 筒と網: 左に黄緑の楕円の網 (黒い線でつながり、外へ黒い矢印、緑の線の先が Y に開く)。網の前の端の楕円が筒の口になり、
  // 後ろに輪の重なる筒が伸びる (曲がって上へ抜ける筒と、まっすぐ後ろの薄い筒)。口の中のバネから青い線の束が出て、
  // 中ほどの黄色い楕円 (まわりに震えの短い線) を通り、扇形に広がって遠くの円盤へ届く。円盤は遠いほど大きく、流れに向き合い、
  // いくつかは緑の尾を引いて飛ぶ。最後は線の尾が先へ追いつき、網がしぼんで消える (intro-08c と intro-09 を合わせた図)
  _tube(K){
    const {t, H, C} = K;
    const c01 = this._clamp01, al = 0.88;
    const sm = (v)=>{ v = c01(v); return v * v * (3 - 2 * v); };
    const lerp3 = (a, b, k)=>[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const rot = (d, a)=>[d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a)];
    const nL = K.num('launches', 1, 4), nN = K.num('cluster', 4, 20), cK = K.pct('curves'), dK = K.pct('discs'), nRing = K.num('rings', 0, 20), trK = K.pct('trails');
    const sp = K.spread, sz = K.sizeK, hwI = K.hwB * 0.9;
    const netK = Math.max(0.05, K.pv('netSize', 1)), tubeWK = Math.max(0.05, K.pv('tubeWidth', 1)), fanAK = Math.max(0.05, K.pv('fanAngle', 1)), fanLK = Math.max(0.05, K.pv('fanLen', 1)), discK = Math.max(0.05, K.pv('discSize', 1)), tailK = Math.max(0.05, K.pv('tailLen', 1)), bendK = K.pv('tubeBend', 1), openK = Math.max(0.05, K.pv('ringOpen', 1));
    // 地面の楕円の輪郭だけ (筒の輪)。c = 中心、u = 長い軸の向き (単位)、R / r = 長い・短い半径
    const ring = (c, u, R, r, col, a, sd)=> K.pushPoly(K.lines, (v)=>{
      const q = v * Math.PI * 2;
      return [c[0] + u[0] * R * Math.cos(q) - u[1] * r * Math.sin(q), c[1] + u[1] * R * Math.cos(q) + u[0] * r * Math.sin(q), 0];
    }, 28, 0, 1, K.hwG, col, a, false, sd);
    for(let g = 0; g < nL; g++){
      const id = 1000000 + g, cy2 = this._pool(id, t, 3.5), n = cy2.n, s = cy2.s, x = cy2.x;
      if(H(id, n, 3) > 0.9 || x > 0.95) continue;
      const [tx, ty] = this._camAt(s, cy2.T);
      const fade = 1 - sm((x - 0.86) / 0.08);
      // 扇の向きは発射ごとに全方位から選ぶ (枠ごとに受け持ちの向きを分け、同時に出る流れは別の向きになる)。
      // 網はその反対側の画面の端寄りに置き、流れが画面の中ほどを横切る
      const dir = (g + H(id, n, 4)) / nL * Math.PI * 2, cd = [Math.cos(dir), Math.sin(dir)], cn = [-cd[1], cd[0]];
      const edge = Math.min(K.aspect * 0.5 / Math.max(Math.abs(cd[0]), 1e-3), 0.5 / Math.max(Math.abs(cd[1]), 1e-3));
      const back = edge * (0.55 + 0.10 * H(id, n, 5)), side = (H(id, n, 6) - 0.5) * 0.3;
      const ccx = tx - cd[0] * back + cn[0] * side, ccy = ty - cd[1] * back + cn[1] * side;
      // ── 網の楕円 (ひまわりの並びで散らす) ──
      const nodes = [];
      for(let k = 0; k < nN; k++){
        const r = Math.sqrt((k + 0.5) / nN), th = k * 2.39996 + H(id, n, 7) * 6.28;
        nodes.push({
          x:ccx + Math.cos(th) * r * 0.15 * sp * netK + (H(id * 64 + k, n, 1) - 0.5) * 0.03,
          y:ccy + Math.sin(th) * r * 0.27 * sp * netK + (H(id * 64 + k, n, 2) - 0.5) * 0.03,
          pop:0.02 + 0.16 * k / nN, rx:(0.028 + 0.022 * H(id * 64 + k, n, 3)) * sz,
        });
      }
      let si = 0;   // 口 = 扇の向きにいちばん前の楕円
      for(let k = 1; k < nN; k++) if((nodes[k].x - ccx) * cd[0] + (nodes[k].y - ccy) * cd[1] > (nodes[si].x - ccx) * cd[0] + (nodes[si].y - ccy) * cd[1]) si = k;
      const S = nodes[si], Sp = [S.x, S.y, 0];
      const nodeSc = (nd)=> this._popAt(x, nd.pop, 0.80, 0.04, K.pop) * (1 + 0.15 * K.kick);
      // 黒い線: それぞれ近い 2 つへ (同じ組は 1 本)
      const done = new Set();
      for(let i = 0; i < nN; i++){
        const ds = nodes.map((b, j)=>[j === i ? 1e9 : Math.hypot(b.x - nodes[i].x, b.y - nodes[i].y), j]).sort((a, b)=>a[0] - b[0]);
        for(let e = 0; e < Math.min(2 + (H(id * 64 + i, n, 4) < 0.4 * K.links ? 1 : 0), nN - 1); e++){
          const j = ds[e][1], key = Math.min(i, j) * 64 + Math.max(i, j);
          if(done.has(key)) continue;
          done.add(key);
          const gl = Math.min(c01((x - Math.max(nodes[i].pop, nodes[j].pop) - 0.03) / 0.06), 1 - c01((x - 0.78) / 0.05));
          if(gl > 0) K.line3(K.lines, [nodes[i].x, nodes[i].y, 0], [nodes[j].x, nodes[j].y, 0], hwI, al, C.ink, H(id * 64 + i, n, 5 + e), gl);
        }
      }
      for(let k = 0; k < nN; k++){
        const nd = nodes[k], hk = (c)=>H(id * 64 + k, n, c);
        const ox = nd.x - ccx, oy = nd.y - ccy, od = Math.hypot(ox, oy) || 1;
        const ga = Math.min(c01((x - nd.pop - 0.05) / 0.08), 1 - c01((x - 0.76) / 0.06));
        // 外側の楕円から外へ黒い矢印
        if(k !== si && od > 0.08 * sp && hk(10) < 0.75 && ga > 0){
          const a = Math.atan2(oy, ox) + (hk(11) - 0.5) * 0.6, L = (0.07 + 0.06 * hk(12)) * sp;
          const p0 = [nd.x, nd.y, 0], p1 = [nd.x + Math.cos(a) * L, nd.y + Math.sin(a) * L, 0];
          K.line3(K.lines, p0, p1, hwI, al, C.ink, hk(13), ga);
          if(ga >= 1) K.pushArrow(K.lines, p1, lerp3(p0, p1, 0.9), hwI, C.ink, al, hk(14));
        }
        // 緑の線 (後ろ上へうねって伸び、先が Y に開く)
        if(hk(15) < 0.8 && ga > 0){
          const a = Math.PI + dir + 0.5 + (hk(16) - 0.5) * 0.9, L = (0.10 + 0.08 * hk(17)) * sp, bend = (hk(18) - 0.5) * 0.5;
          const e0 = [nd.x + (hk(19) - 0.5) * nd.rx, nd.y + (hk(20) - 0.5) * nd.rx];
          const e1 = [e0[0] + Math.cos(a) * L, e0[1] + Math.sin(a) * L];
          const c1 = [(e0[0] + e1[0]) / 2 - Math.sin(a) * L * bend, (e0[1] + e1[1]) / 2 + Math.cos(a) * L * bend];
          const f = (v)=>[(1 - v) * (1 - v) * e0[0] + 2 * (1 - v) * v * c1[0] + v * v * e1[0], (1 - v) * (1 - v) * e0[1] + 2 * (1 - v) * v * c1[1] + v * v * e1[1], 0];
          K.pushPoly(K.lines, f, 16, 0, ga, K.hwG, C.green, al, false, hk(21));
          if(ga >= 1){
            const tip = f(1), pv = f(0.95), td = Math.atan2(tip[1] - pv[1], tip[0] - pv[0]), Ly = 0.014 * sz;
            for(const sg of [-1, 1]) K.line3(K.lines, tip, [tip[0] + Math.cos(td + sg * 0.5) * Ly, tip[1] + Math.sin(td + sg * 0.5) * Ly, 0], K.hwG, al, C.green, hk(22 + sg));
          }
        }
        if(k === si) continue;
        const sc = nodeSc(nd);
        if(sc > 0.001) K.pushEllipse(nd.x, nd.y, nd.rx * sc, nd.rx * sc * (0.62 + 0.16 * hk(25)), 1.1 + (hk(26) - 0.5) * 0.5, C.mint, C.ink, hk(27));
      }
      // ── 筒 (口から後ろへ。曲がって上へ抜ける筒と、まっすぐ後ろの薄い筒) ──
      const Rr = 0.052 * sz * (0.9 + 0.2 * H(id, n, 8)) * tubeWK, bk = [-cd[0], -cd[1]];
      const up = H(id, n, 9) < 0.5 ? 1 : -1;
      const P0 = [S.x, S.y], P1 = [S.x + bk[0] * 0.12 * sp, S.y + bk[1] * 0.12 * sp];
      const P2 = [S.x + bk[0] * 0.06 * sp + cn[0] * up * 0.26 * sp * bendK, S.y + bk[1] * 0.06 * sp + cn[1] * up * 0.26 * sp * bendK];
      const axis = (v)=>[(1 - v) * (1 - v) * P0[0] + 2 * (1 - v) * v * P1[0] + v * v * P2[0], (1 - v) * (1 - v) * P0[1] + 2 * (1 - v) * v * P1[1] + v * v * P2[1]];
      const nrm = (v)=>{ const a = axis(Math.max(0, v - 0.01)), b = axis(Math.min(1, v + 0.01)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
      const tubeA = al * fade;
      for(let k = 1; k <= nRing; k++){   // 輪は遠い端から口へ順に現れる
        const v = k / (nRing + 0.5), sc = this._popAt(x, 0.12 + 0.14 * (1 - v), 0.80, 0.04, K.pop);
        if(sc > 0.001) ring([...axis(v), 0], nrm(v), Rr * sc, Rr * 0.34 * openK * sc, C.ink, tubeA, H(id * 64 + 40 + k, n, 1));
      }
      const gs = Math.min(sm((x - 0.12) / 0.14), 1 - sm((x - 0.80) / 0.06));
      if(gs > 0){
        for(const sg of [-1, 1]){   // 曲がる筒の両側の緑の線。先に緑の矢印
          const f = (v)=>{ const a = axis(v), nv = nrm(v); return [a[0] + nv[0] * Rr * sg, a[1] + nv[1] * Rr * sg, 0]; };
          K.pushPoly(K.lines, f, 20, 0, gs * 1.06 > 1 ? 1 : gs * 1.06, K.hwG, C.green, tubeA, false, H(id, n, 10 + sg));
          if(gs >= 1){
            const tip = [...axis(1.06), 0].map((c, i)=> i < 2 ? c + nrm(1)[i] * Rr * sg : 0);
            K.line3(K.lines, f(1), tip, K.hwG, tubeA, C.green, H(id, n, 13 + sg));
            K.pushArrow(K.lines, tip, f(1), K.hwG, C.green, tubeA, H(id, n, 16 + sg));
          }
        }
        // まっすぐ後ろの薄い筒 (灰色の輪と縁)
        const gh = [0.62, 0.62, 0.62], ghA = tubeA * 0.55;
        for(let k = 1; k <= 4; k++){
          const c = [S.x + bk[0] * 0.045 * k * sp, S.y + bk[1] * 0.045 * k * sp, 0];
          if(gs * 4 >= k) ring(c, cn, Rr, Rr * 0.34 * openK, gh, ghA, H(id * 64 + 50 + k, n, 1));
        }
        for(const sg of [-1, 1]){
          const a0 = [S.x + cn[0] * Rr * sg, S.y + cn[1] * Rr * sg, 0], a1 = [a0[0] + bk[0] * 0.20 * sp, a0[1] + bk[1] * 0.20 * sp, 0];
          K.line3(K.lines, a0, a1, K.hwG, ghA, gh, H(id, n, 19 + sg), gs);
        }
      }
      // 口 (網の前の端の楕円。流れに向き合い、扇が出るときに脈打つ) と中のバネ
      const pulse = 1 + 0.25 * Math.sin(Math.PI * c01((x - 0.27) / 0.08));
      const sS = nodeSc(S) * pulse;
      if(sS > 0.001) K.pushEllipse(S.x, S.y, Rr * 1.15 * sS, Rr * 0.48 * sS, dir + Math.PI / 2, C.mint, C.ink, H(id, n, 21));
      const gc = Math.min(sm((x - 0.24) / 0.05), 1 - sm((x - 0.80) / 0.05));
      if(gc > 0){
        const cL = Rr * 0.9, cr = Rr * 0.22;
        K.pushPoly(K.arcs, (v)=>{ const q = v * 9 * Math.PI, along = -cL * (1 - v) + cr * 0.6 * Math.cos(q), side = cr * Math.sin(q);
          return [S.x + cd[0] * along + cn[0] * side, S.y + cd[1] * along + cn[1] * side, 0]; }, 60, 0, gc, K.hwG, C.blue, al, false, H(id, n, 22));
      }
      // ── 中ほどの黄色い楕円 (まわりに震えの短い線) ──
      const Rp = [S.x + cd[0] * 0.30 * sp + cn[0] * (H(id, n, 23) - 0.5) * 0.06, S.y + cd[1] * 0.30 * sp + cn[1] * (H(id, n, 23) - 0.5) * 0.06, 0];
      const rA = 0.075 * sz, rB = 0.045 * sz;
      const sR = this._popAt(x, 0.38, 0.80, 0.04, K.pop) * (1 + 0.15 * K.kick);
      if(sR > 0.001){
        K.pushEllipse(Rp[0], Rp[1], rA * sR, rB * sR, dir + Math.PI / 2, C.relay, C.ink, H(id, n, 24));
        for(let k = 0; k < 9; k++){   // 震え: ときどき消える短い放射の線
          if(H(id * 64 + 60 + k, n + Math.floor(t * 3), 1) < 0.35) continue;
          const a = k / 9 * Math.PI * 2 + H(id, n, 25), ux = Math.cos(a), uy = Math.sin(a);
          const e = (m)=>{ const qa = rA * m * sR, qb = rB * m * sR, w2 = rot([ux * qa, uy * qb], dir + Math.PI / 2); return [Rp[0] + w2[0], Rp[1] + w2[1], 0]; };
          K.line3(K.lines, e(1.18), e(1.42 + 0.15 * H(id * 64 + 60 + k, n, 2)), K.hwG * 0.9, al, C.ink, H(id * 64 + 60 + k, n, 3));
        }
      }
      // 口から黄色い楕円への青い線の束
      for(let k = 0; k < 6; k++){
        const u = (k + 0.5) / 6 - 0.5, b = [Rp[0] + cn[0] * u * rA * 1.4, Rp[1] + cn[1] * u * rA * 1.4];
        const c1 = [(S.x + b[0]) / 2 + cn[0] * u * 0.04, (S.y + b[1]) / 2 + cn[1] * u * 0.04];
        const f = (v)=>[(1 - v) * (1 - v) * S.x + 2 * (1 - v) * v * c1[0] + v * v * b[0], (1 - v) * (1 - v) * S.y + 2 * (1 - v) * v * c1[1] + v * v * b[1], 0];
        const lf = K.life2(x - 0.29 - 0.01 * k, 0.09, 0.66 - 0.29, 0.86 - 0.29);
        if(lf) K.pushPoly(K.arcs, f, 16, lf[0], lf[1], K.hwL, C.blue, al, false, H(id * 64 + 70 + k, n, 1));
      }
      // ── 扇 (黄色い楕円から遠くの円盤へ) ──
      const nF = Math.round(32 * cK);
      for(let j = 0; j < nF; j++){
        const hj = (c)=>H(id * 256 + j, n, c);
        const ph = ((nF > 1 ? j / (nF - 1) : 0.5) - 0.5) * 1.5 * fanAK + (hj(1) - 0.5) * 0.08;
        const dj = rot(cd, ph), Lj = (0.45 + 0.35 * hj(2)) * sp * fanLK, dm = rot(cd, ph * 0.55);
        const e0 = [Rp[0], Rp[1]], e1 = [Rp[0] + dj[0] * Lj, Rp[1] + dj[1] * Lj], c1 = [Rp[0] + dm[0] * Lj * 0.5, Rp[1] + dm[1] * Lj * 0.5];
        const f = (v)=>[(1 - v) * (1 - v) * e0[0] + 2 * (1 - v) * v * c1[0] + v * v * e1[0], (1 - v) * (1 - v) * e0[1] + 2 * (1 - v) * v * c1[1] + v * v * e1[1], 0];
        const st = 0.42 + 0.12 * hj(3);
        const lf = K.life2(x - st, 0.14, 0.80 - st, 0.93 - st);
        if(!lf) continue;
        K.pushPoly(K.arcs, f, 22, lf[0], lf[1], K.hwL, C.blue, al, false, hj(4));
        if(lf[1] >= 1 && lf[0] <= 0) K.pushArrow(K.arcs, f(1), f(0.97), K.hwL, C.blue, al, hj(5));
        if(hj(6) >= dK) continue;
        // 円盤: 線が vj まで届いたらふくらみ、流れに沿って少しずつ先へ飛ぶ。遠いほど大きい
        const vj = 0.55 + 0.40 * hj(7), xp = st + 0.14 * vj;
        const sc = this._popAt(x, xp, 0.84, 0.04, K.pop) * (1 + 0.15 * K.kick);
        if(sc <= 0.001) continue;
        const fly = 0.06 * sp * sm((x - xp) / 0.35);
        const q0 = f(vj), q1 = f(Math.min(1, vj + 0.02)), tl = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1, tg = [(q1[0] - q0[0]) / tl, (q1[1] - q0[1]) / tl];
        const pc = [q0[0] + tg[0] * fly, q0[1] + tg[1] * fly, 0];
        const rD = (0.012 + 0.06 * Math.pow(vj, 1.6)) * sz * discK * (0.6 + 0.8 * hj(8)), ta = Math.atan2(tg[1], tg[0]);
        K.pushEllipse(pc[0], pc[1], rD * sc, rD * 0.42 * sc, ta + Math.PI / 2, C.mint, C.ink, hj(9));
        // 緑の尾 (円盤の上下の縁から先へ伸び、下へ曲がって矢印)
        if(hj(10) < trK){
          const gt = Math.min(c01((x - xp - 0.04) / 0.12), 1 - c01((x - 0.84) / 0.05));
          for(const sg of [-1, 1]){
            const nv = [-tg[1] * sg, tg[0] * sg], b0 = [pc[0] + nv[0] * rD * 0.9 * sc, pc[1] + nv[1] * rD * 0.9 * sc];
            const L = 0.10 * sp * tailK, bend = rot(tg, -0.7);
            const b1 = [b0[0] + tg[0] * L * 0.6, b0[1] + tg[1] * L * 0.6], b2 = [b1[0] + bend[0] * L * 0.6, b1[1] + bend[1] * L * 0.6];
            const ft = (v)=>[(1 - v) * (1 - v) * b0[0] + 2 * (1 - v) * v * b1[0] + v * v * b2[0], (1 - v) * (1 - v) * b0[1] + 2 * (1 - v) * v * b1[1] + v * v * b2[1], 0];
            if(gt > 0) K.pushPoly(K.lines, ft, 14, 0, gt, K.hwG, C.green, al, false, hj(11 + sg));
            if(gt >= 1) K.pushArrow(K.lines, ft(1), ft(0.94), K.hwG, C.green, al, hj(14 + sg));
          }
        }
      }
    }
  },

  render(opts){
    const gl = this.gl;
    if(!this.initialized || !this.ok || !opts.fbo) return;
    const P = this.P;
    const dz = (v)=> (typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v;
    const w = opts.w, h = opts.h, aspect = w / Math.max(1, h);
    const clock = (opts.clock != null) ? opts.clock : performance.now() / 1000;
    const beatMode = (typeof App !== 'undefined' && App.beatMode === 'beat') && opts.beat != null;
    const spd = Math.max(0, dz(P.speed)) * 0.01;
    const t = (beatMode ? opts.beat : clock) * spd;

    // 設定と記憶 (設定が変わったら引き直す)
    // Relayout: N 拍 (beat 以外は秒) ごとの区切りの番号 epoch でシードをずらし、図全体を引き直す。
    // 時刻は Speed を掛けない拍 / 秒で数え、時刻だけで決まる (逆再生・拍の飛びでも同じ区切りなら同じ図)
    const relN = Math.max(0, Math.round(dz(P.relayout) || 0));
    const epoch = relN > 0 ? Math.floor((beatMode ? opts.beat : clock) / relN) : 0;
    const seed = Math.round(dz(P.seed) || 0) + epoch * 1000003;
    const net = this.useNet;                             // 網 (ノードと線) を描く
    const style = this.draw ? -1 : Math.max(0, Math.min(2, Math.round(P.style) || 0));   // 0 = 図 1 / 1 = 図 2 / 2 = 両方 / -1 = 別の図
    const pk = (k)=> P[k] != null ? Math.max(0, dz(P[k]) * 0.01) : 0;   // その図が持たないパラメータは 0 (%)
    const pv = (k, d)=> P[k] != null ? Math.max(0, dz(P[k]) * 0.01) : d;   // その図が持たないパラメータは既定 d
    const sqK = pk('squares'), diaK = pk('diamonds'), tenK = pk('tendrils');
    const riseK = Math.max(0, Math.min(1, dz(P.rise) * 0.01));
    const deg = Math.PI / 180;
    // Relayout Angle: 区切りごとに図全体をカメラの中心のまわりに -角〜+角 回し (psi0)、立ち上がりの倒れを 0.6〜1.4 倍に揺らす
    // (揺れ幅は角 45° で最大)。Relayout = 0 では psi0 = 0・倒れはそのまま
    const relA = relN > 0 ? Math.max(0, Math.min(180, dz(P.relayoutAngle) || 0)) : 0;
    const psi0 = relA > 0 ? (2 * this._relHash(seed, 1) - 1) * relA * deg : 0;
    const tiltF = relA > 0 ? 1 + 0.4 * Math.min(1, relA / 45) * (2 * this._relHash(seed, 2) - 1) : 1;
    const tiltM = riseK * Math.max(0, Math.min(70, dz(P.tilt) * tiltF)) * deg, yawM = riseK * Math.max(-90, Math.min(90, dz(P.yaw))) * deg;
    const cfg = {
      // 立ち上がりがあると見える地面が広がるので、枠を増やして平らなときの密度をそろえる
      N: net ? Math.max(1, Math.min(900, Math.round(dz(P.nodes) * (riseK > 0 ? 2.2 : 1)))) : 0,
      life: Math.max(0.5, dz(P.life)),
      beat: beatMode,
      spread: Math.max(0.05, dz(P.spread) * 0.01),
      links: Math.max(0, dz(P.links) * 0.01),
      // 種類の割合: 図 1 は楕円が主、図 2 は菱形が主 (四角なし)、両方はその間
      pSquare: Math.min(0.4, sqK * (style === 0 ? 0.12 : (style === 2 ? 0.06 : 0))),
      pDiamond: Math.min(0.8, style === 1 ? 0.5 + 0.5 * diaK : (style === 2 ? 0.25 + 0.5 * diaK : diaK)),
      pTendril: Math.min(0.6, tenK * (style === 1 ? 0.20 : 0.30)),
      drift: Math.max(0, dz(P.drift) * 0.01) * 0.4,
      pop: Math.max(0, dz(P.pop) * 0.01),
      aspect, riseK, D:2.2 * Math.max(0.3, pv('camDist', 1)), linkRange:Math.max(0.1, pv('linkRange', 1)),
      cphM: Math.cos(tiltM), sphM: Math.sin(tiltM), yawM, cyc: Math.max(2, dz(P.cycle)),
      psi0, cp0: Math.cos(psi0), sp0: Math.sin(psi0),
    };
    const sig = [cfg.N, cfg.life, cfg.beat, cfg.spread, cfg.links, cfg.pSquare, cfg.pDiamond, cfg.pTendril, cfg.drift, aspect.toFixed(3), seed, tiltM.toFixed(4), yawM.toFixed(4), cfg.cyc, cfg.D, cfg.linkRange, psi0.toFixed(4)].join('|');
    if(sig !== this._sig || this._memo.size > 60000){ this._memo.clear(); this._sig = sig; }
    this._cfg = cfg;
    this._salt = Math.imul(seed + 1, 0x6a09e667) | 0;
    cfg.camPh = [0, 1, 2, 3, 4, 5].map((k)=> 6.2831853 * this._hash(k, 77, 0) + (this._drift0 || 0) * (k + 1));
    cfg.yawPh = 6.2831853 * this._hash(6, 77, 0) + (this._drift0 || 0) * 7;

    // 平ら ↔ 立ち上がり: 周期の 0〜30% 平ら / 30〜50% 立ち上がる / 50〜80% 立った / 80〜100% 倒れる
    const sm = (x)=> x * x * (3 - 2 * x);
    const cyc = cfg.cyc;
    let ph = (t / cyc) % 1;
    if(ph < 0) ph += 1;
    const rn = riseK <= 0 ? 0 : (ph < 0.3 ? 0 : ph < 0.5 ? sm((ph - 0.3) / 0.2) : ph < 0.8 ? 1 : 1 - sm((ph - 0.8) / 0.2));
    const v2 = style === 0 ? rn : (style > 0 ? 1 : 0);   // 図 2 の要素 (面・流れ・赤線・帯) の出方
    const v1 = (style === 0 || style === 2) ? 1 : 0;     // 図 1 の要素 (青い弧)
    const phi = rn * tiltM, psi = psi0 + rn * this._yawAt(t);   // psi0 = Relayout Angle の図全体の回り (平らなときも回る)
    const cph = Math.cos(phi), sph = Math.sin(phi), cps = Math.cos(psi), sps = Math.sin(psi), D = cfg.D;
    const [cx, cy] = this._cam(t);
    // 地面 (x, y) と高さ z を画面へ。[x, y, 奥行き]。平らなとき (phi = psi = 0) は x, y そのまま
    const P3 = (x, y, z)=>{
      const qx0 = x - cx, qy0 = y - cy;
      const qx = qx0 * cps - qy0 * sps, qy = qx0 * sps + qy0 * cps;
      const depth = qy * sph - z * cph + D;
      if(depth < 0.25) return null;
      const k = D / depth;
      return [cx + qx * k, cy + (qy * cph + z * sph) * k, depth];
    };

    const C = this._palette(dz(P.markerHue) || 0, dz(P.lineHue) || 0, dz(P.arrowHue) || 0);
    const sizeK = Math.max(0, dz(P.size) * 0.01);
    const lineK = Math.max(0.05, dz(P.line) * 0.01);
    const kick = Math.max(0, dz(P.kick) * 0.01) * (beatMode ? Math.pow(1 - (opts.beat - Math.floor(opts.beat)), 2) : 0);
    const u = 1 / 1080;                        // 1080p の 1px (線幅の単位)
    const hwG = 0.60 * u * lineK, hwB = 0.72 * u * lineK, hwL = 0.90 * u * lineK, rDot = 1.8 * u * lineK * Math.max(0.05, pv('dotSize', 1)), hwE = 0.62 * u * lineK * Math.max(0.05, pv('rim', 1));
    const mx = aspect * 0.5 + 0.1, my = 0.6;
    const onScreen = (p)=> p && Math.abs(p[0] - cx) < mx + 0.2 && Math.abs(p[1] - cy) < my + 0.2;
    // 手描きのばらつきの種 (0..1)。地面の位置や要素の番号から決めるので、地面が倒れて画面での位置が変わっても同じ
    const sd2 = (x, y)=>{ const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    const fr = (v)=> v - Math.floor(v);

    const zN = (d)=> Math.max(0.001, Math.min(0.99, d / (4 * D)));   // 深度 (視点からの距離) → 0..1。紙だけ 1 (= 外れ)
    const inst = (arr, a0, a1, a2, a3, b0, b1, b2, b3, col, d0, d1, d2, d3, sd, z)=>{
      arr.push(a0, a1, a2, a3, b0, b1, b2, b3, col[0], col[1], col[2], sd || 0, d0, d1, d2, d3, z == null ? 1 : z);
    };
    const lines = [], arcs = [], figs = [], back = [], fills = [];   // fills: [奥行き, 層, インスタンス 16 個] (奥から重ねる。同じ奥行きは四角 → 楕円・菱形)
    const fill = (depth, a0, a1, a2, a3, b0, b1, b2, b3, col, d0, d1, d2, d3, sd)=>{
      fills.push([depth, (b0 === 3 && b1 > 0) ? 0 : 1, [a0, a1, a2, a3, b0, b1, b2, b3, col[0], col[1], col[2], sd || 0, d0, d1, d2, d3, zN(depth)]]);
    };
    // 地面/空中の線分 (3D の両端) を画面へ。full = その線の全体の両端 (3D の 6 数)。あれば手描きのたわみとインクだまりを全体で測る
    const seg3 = (arr, ax, ay, az, bx, by, bz, hw, al, col, sd, full)=>{
      const pa = P3(ax, ay, az), pb = P3(bx, by, bz);
      if(!pa || !pb || al <= 0.002) return;
      if(!onScreen(pa) && !onScreen(pb) && Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 0.3) return;
      const fa = full ? P3(full[0], full[1], full[2]) : null, fb = full ? P3(full[3], full[4], full[5]) : null;
      if(fa && fb) inst(arr, pa[0], pa[1], pb[0], pb[1], 0, 1, hw, al, col, fa[0], fa[1], fb[0], fb[1], sd, zN(0.5 * (pa[2] + pb[2])));
      else inst(arr, pa[0], pa[1], pb[0], pb[1], 0, 0, hw, al, col, 0, 0, 0, 0, sd, zN(0.5 * (pa[2] + pb[2])));
    };
    // 3D の点 a→b の 1 本の手描きの線のうち [0, g] (伸びる途中も、たわみは全体で測る)
    const line3 = (arr, a, b, hw, al, col, sd, g)=>{
      g = g == null ? 1 : g;
      if(g <= 1e-4) return;
      seg3(arr, a[0], a[1], a[2], a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g, a[2] + (b[2] - a[2]) * g, hw, al, col, sd, [a[0], a[1], a[2], b[0], b[1], b[2]]);
    };
    // 地面の線分 S→E のうち [u0, u1]
    const pushLine = (sx, sy, ex, ey, u0, u1, hw, col)=>{
      if(u1 <= u0 + 1e-4) return;
      seg3(lines, sx + (ex - sx) * u0, sy + (ey - sy) * u0, 0, sx + (ex - sx) * u1, sy + (ey - sy) * u1, 0, hw, 0.88, col,
        sd2(sx + 1.7 * ex, sy + 2.3 * ey), [sx, sy, 0, ex, ey, 0]);
    };
    // 曲線 f(u) = [x, y, z] (u = 0..1) のうち [u0, u1] を M 分割の折れ線で描く。
    // dashed は手で引いた破線: 線と隙間の長さがばらつき、線 1 本ずつがペンの 1 画 (両端にインクがたまる)
    const pushPoly = (arr, f, M, u0, u1, hw, col, al, dashed, sd)=>{
      if(u1 <= u0 || al <= 0.002) return;
      sd = sd || 0;
      if(!dashed){
        for(let k = Math.floor(u0 * M); k < Math.ceil(u1 * M); k++){
          const a = Math.max(u0, k / M), b = Math.min(u1, (k + 1) / M);
          if(b <= a) continue;
          const pa = f(a), pb = f(b);
          seg3(arr, pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], hw, al, col, sd, null);
        }
        return;
      }
      const hs = Math.floor(sd * 1e6), base = 1.6 / M;
      for(let v = 0, k = 0; v < u1 && k < 4 * M; k++){
        const dash = base * (0.5 + 1.1 * this._hash(hs, k, 50)), gap = base * (0.45 + 0.5 * this._hash(hs, k, 51));
        const a = Math.max(u0, v), b = Math.min(u1, v + dash);
        if(b > a){
          const pa = f(a), pb = f(b), fa = f(v), fb = f(Math.min(1, v + dash));
          seg3(arr, pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], hw, al, col, fr(sd + k * 0.137), [fa[0], fa[1], fa[2], fb[0], fb[1], fb[2]]);
        }
        v += dash + gap;
      }
    };
    // 矢印の頭: 画面上の最後の向きで描く。左右の羽の長さと開きは少しずつ違う
    const pushArrow = (arr, tip3, prev3, hw, col, al, sd)=>{
      const pt = P3(tip3[0], tip3[1], tip3[2]), pp = P3(prev3[0], prev3[1], prev3[2]);
      if(!pt || !pp || al <= 0.002) return;
      const dx = pt[0] - pp[0], dy = pt[1] - pp[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux, L = 0.015 * lineK * Math.max(0.05, pv('arrowhead', 1));
      const hs = Math.floor((sd || 0) * 1e6);
      for(const sg of [1, -1]){
        const Lk = L * (0.8 + 0.4 * this._hash(hs, sg, 52)), ok = 0.55 * (0.75 + 0.5 * this._hash(hs, sg, 53));
        const bx = pt[0] - ux * Lk + sg * nx * Lk * ok, by = pt[1] - uy * Lk + sg * ny * Lk * ok;
        inst(arr, pt[0], pt[1], bx, by, 0, 1, hw, al, col, pt[0], pt[1], bx, by, fr((sd || 0) + 0.3 * sg), zN(pt[2]));
      }
    };
    // 地面 (高さ z) の楕円 (中心・半径・向き) を画面の楕円へ (共役半径から主軸を求める)
    const flatK = Math.max(0.05, pv('markerFlat', 1));
    const pushEllipse = (x, y, rx, ry, ang, col, col2, sd, z)=>{
      z = z || 0;
      ry = ry * flatK;
      const c0 = P3(x, y, z);
      if(!c0 || !onScreen(c0)) return;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const pa = P3(x + rx * ca, y + rx * sa, z), pb = P3(x - ry * sa, y + ry * ca, z);
      if(!pa || !pb) return;
      const ax = pa[0] - c0[0], ay = pa[1] - c0[1], bx = pb[0] - c0[0], by = pb[1] - c0[1];
      const p = ax * ax + bx * bx, q = ay * ay + by * by, rr = ax * ay + bx * by;
      const df = Math.sqrt((p - q) * (p - q) + 4 * rr * rr);
      const l1 = (p + q + df) / 2, l2 = Math.max(1e-12, (p + q - df) / 2);
      fill(c0[2], c0[0], c0[1], Math.sqrt(l1), Math.sqrt(l2), 1, 0.5 * Math.atan2(2 * rr, p - q), hwE, 1, col, col2[0], col2[1], col2[2], Math.atan2(ay, ax), sd);
    };
    // 地面の四角形 (4 隅) を画面の四角形へ。fa = 塗りの濃さ
    const pushQuad = (cs4, fa, hw, col, sd)=>{
      const pp = cs4.map(([x, y])=>P3(x, y, 0));
      if(pp.some(p=>!p) || !pp.some(onScreen)) return;
      const dep = (pp[0][2] + pp[1][2] + pp[2][2] + pp[3][2]) / 4;
      fill(dep, pp[0][0], pp[0][1], pp[1][0], pp[1][1], 3, fa, hw, 1, col, pp[2][0], pp[2][1], pp[3][0], pp[3][1], sd);
    };
    const dots = [];
    const pushDot = (x, y, r0, col, sc, sd)=>{
      const p = P3(x, y, 0);
      if(!p || !onScreen(p)) return;
      inst(dots, p[0], p[1], r0 * Math.min(sc, 1.3), 0, 2, 0, 0, 1, col, 0, 0, 0, 0, sd, zN(p[2]));
    };
    // 線の出方: start から dur で伸び、end の rd 前から縮む。縮む向きは先に消える側へ
    const span = (start, dur, end, rd, shrinkToStart)=>{
      if(t < start || t > end) return null;
      const g = Math.min(1, (t - start) / Math.max(dur, 1e-3));
      const k = Math.max(0, Math.min(1, (t - (end - rd)) / Math.max(rd, 1e-3)));
      return shrinkToStart ? [0, Math.min(g, 1 - k)] : [k, g];
    };
    // 立ち上がると楕円の半分が菱形に変わる (図 1 → 図 2。ノードごとに少しずつずれる)。0 = 楕円 / 1 = 菱形
    const morphOf = (r)=>{
      if(r.kind === 'm') return 1;
      if(r.kind !== 'e' || (style !== 0 && style !== 2) || this._hash(r.i, r.n, 40) >= 0.5) return 0;
      return sm(Math.max(0, Math.min(1, (rn - 0.4 * this._hash(r.i, r.n, 41)) / 0.6)));
    };
    const mixC = (a, b, k)=>[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    // 線の色: 四角がらみは茶色、菱形どうしは灰茶 (変わる途中は混ぜる)、ほかは緑
    const lineCol = (a, b)=> (a.kind === 's' || b.kind === 's') ? [C.brown, hwB] : [mixC(C.green, C.taupe, Math.min(morphOf(a), morphOf(b))), hwG];

    // ── ノードと線 (すべて地面) ──
    const sqSizeK = Math.max(0.05, pv('squareSize', 1)), diaFlatK = Math.max(0.05, pv('diamondFlat', 1)), leanK = pv('lean', 1), mixK = pv('sizeMix', 1);
    const reach = 1.9;   // 立ち上がると見える地面が広がるので、中心からこの範囲までは描く
    const netNodes = [];
    for(let i = 0; net && i < cfg.N; i++){
      const r = this._cycAt(i, t);
      if(!r.present) continue;
      this._place(r);
      if(r.kind === 'd' && !r.parent) continue;   // 端点は親から伸びる線の先にだけ出す
      if(t > r.tDie + 0.8 * r.pin) continue;
      if(Math.abs(r.x - cx) > reach || Math.abs(r.y - cy) > reach) continue;
      // 親からの線 (伸びて届いた所でポップ)
      if(r.parent){
        const p = r.parent;
        const end = Math.min(r.tDie, p.tDie);
        const sp = span(r.s, r.tPop - r.s, end, 0.7 * r.pin, r.tDie <= p.tDie);
        if(sp){ const [lc, hw] = lineCol(r, p); pushLine(p.x, p.y, r.x, r.y, sp[0], sp[1], hw, lc); }
      }
      // 現れたあと近くのノードへ伸ばす線
      if(t >= r.tPop){
        for(const q of this._linksOf(r)){
          const d = Math.hypot(q.x - r.x, q.y - r.y);
          const end = Math.min(r.tDie, q.tDie);
          const sp = span(r.tPop + 0.5 * r.pin, Math.min(1.4, Math.max(0.2, d / 0.4)), end, 0.7 * r.pin, r.tDie <= q.tDie);
          if(sp){ const [lc, hw] = lineCol(r, q); pushLine(r.x, r.y, q.x, q.y, sp[0], sp[1], hw, lc); }
        }
      }
      // ノード
      const sc = this._scale(r, t) * (1 + 0.15 * kick);
      if(sc <= 0.001) continue;
      if(this.draw && r.kind === 'e') netNodes.push({r, sc});   // 別の図が網の楕円に描き足す
      const hh = r.h;
      if(r.kind === 'd'){
        pushDot(r.x, r.y, rDot, C.dot, sc, sd2(r.x, r.y));
      } else if(r.kind === 's'){
        // 茶色の四角 (地面に置いた正方形。斜めから見ると菱形)
        const hs = 0.115 * (0.30 + 0.12 * hh) * sizeK * sqSizeK * sc, a = ((hh * 7.7) % 1 - 0.5) * 0.16, ca = Math.cos(a), sa = Math.sin(a);
        const cs4 = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([ux, uy])=>[r.x + (ux * ca - uy * sa) * hs, r.y + (ux * sa + uy * ca) * hs]);
        pushQuad(cs4, 0.5, hwB, C.sqLine, sd2(r.x, r.y));
      } else {
        const mo = morphOf(r);
        if(mo > 0.001){
          // ベージュの水彩の菱形 (灰茶の縁)
          const rx = 0.115 * (0.12 + 0.20 * hh) * sizeK * sc * mo, ry = rx * 0.62 * diaFlatK, a = ((hh * 5.7) % 1 - 0.5) * 0.5 * leanK, ca = Math.cos(a), sa = Math.sin(a);
          const cs4 = [[rx, 0], [0, ry], [-rx, 0], [0, -ry]].map(([ux, uy])=>[r.x + ux * ca - uy * sa, r.y + ux * sa + uy * ca]);
          pushQuad(cs4, 0.42, hwG, C.taupe, sd2(r.x + 0.5, r.y));
        }
        if(mo < 0.999){
          const sv = 0.10 + 0.30 * Math.pow(hh, 1.5);
          const rx = 0.115 * (mixK === 1 ? sv : Math.max(0.03, 0.22 + (sv - 0.22) * mixK)) * sizeK * sc * (1 - mo);
          const ry = rx * (0.58 + 0.24 * ((hh * 7.3) % 1));
          pushEllipse(r.x, r.y, rx, ry, ((hh * 13.1) % 1 - 0.5) * 0.7 * leanK, C.lime, C.limeRim, sd2(r.x, r.y));
        }
      }
    }

    const life2 = (x, grow, out, end)=>{
      if(x > end) return null;
      const g = Math.min(1, x / grow), k = Math.max(0, Math.min(1, (x - out) / (end - out)));
      return g > k ? [k, g] : null;
    };
    const H = (id, n, c)=>this._hash(id, n, c);
    const arcsK = pk('arcs');

    // ── 扇 / 群れの輪 / 積層 / 筒と網 (描く道具と、その図のパラメータを渡す) ──
    if(this.draw){
      const K = {
        t, aspect, sizeK, kick, C, H, P3, line3, pushPoly, pushArrow, pushEllipse, life2, mixC, lines, arcs, netNodes, rn, riseK,
        sx:[cps, -sps],
        hwG, hwB, hwL, pop:cfg.pop, spread:cfg.spread, links:cfg.links,
        pct:(k)=>Math.max(0, dz(P[k]) * 0.01), pv, num:(k, lo, hi)=>Math.max(lo, Math.min(hi, Math.round(dz(P[k])))),
        paper:Array.isArray(P.paper) ? P.paper : this.PDefaults.paper,
      };
      this[this.draw](K);
    }

    // ── 図 1: 青い弧と矢印 (地面の円弧) ──
    const nArc = v1 > 0 ? Math.round(8 * arcsK) : 0;
    for(let k = 0; k < nArc; k++){
      const id = 100000 + k, cy2 = this._pool(id, t, 1.4), n = cy2.n, s = cy2.s;
      if(H(id, n, 3) > 0.75) continue;
      const lf = life2(cy2.x, 0.25, 0.70, 0.82);
      if(!lf) continue;
      const [ax0, ay0] = this._camAt(s, cy2.T);
      const ccx = ax0 + (H(id, n, 4) - 0.5) * aspect * 0.95;
      const ccy = ay0 + (H(id, n, 5) - 0.5) * 0.9;
      const rr = (0.06 + 0.10 * H(id, n, 6)) * cfg.spread;
      const a0 = H(id, n, 7) * Math.PI * 2;
      const sw = (0.9 + 1.1 * H(id, n, 8)) * (H(id, n, 9) < 0.5 ? -1 : 1);
      const f = (v)=>[ccx + rr * Math.cos(a0 + sw * v), ccy + rr * Math.sin(a0 + sw * v), 0];
      pushPoly(arcs, f, 24, lf[0], lf[1], hwL, C.blue, 0.9 * v1, false, H(id, n, 20));
      if(lf[1] >= 1 && lf[0] <= 0) pushArrow(arcs, f(1), f(0.97), hwL, C.blue, 0.9 * v1, H(id, n, 21));
    }

    // ── 図 2: 流れる矢印・縦の面と切り抜かれた人・うねる赤線・波の帯 ──
    if(v2 > 0.002){
      // 流れる青い矢印 (右上へ向かう二次曲線。立ち上がると宙に浮く。3 割は破線)
      const nFlow = Math.round(18 * arcsK);
      for(let k = 0; k < nFlow; k++){
        const id = 400000 + k, cy2 = this._pool(id, t, 1.2), n = cy2.n, s = cy2.s;
        if(H(id, n, 3) > 0.8) continue;
        const lf = life2(cy2.x, 0.30, 0.65, 0.80);
        if(!lf) continue;
        const [tx, ty] = this._camAt(s, cy2.T);
        const [x0, y0] = this._fromYaw((H(id, n, 4) - 0.62) * aspect * 1.2, (H(id, n, 5) - 0.45) * 1.4, tx, ty, s);
        const th = 0.12 + (H(id, n, 6) - 0.5) * 0.9, L = (0.35 + 0.55 * H(id, n, 7)) * cfg.spread;
        const [dxw, dyw] = this._fromYaw(Math.cos(th) * L, Math.sin(th) * L, 0, 0, s);
        const x1 = x0 + dxw, y1 = y0 + dyw;
        const bend = (H(id, n, 8) - 0.5) * 0.45, xc = (x0 + x1) / 2 - dyw * bend, yc = (y0 + y1) / 2 + dxw * bend;
        const z0 = rn * (0.05 + 0.30 * H(id, n, 10)), z1 = rn * (0.05 + 0.30 * H(id, n, 11));
        const f = (v)=>{ const a = (1 - v) * (1 - v), b = 2 * (1 - v) * v, c2 = v * v; return [a * x0 + b * xc + c2 * x1, a * y0 + b * yc + c2 * y1, z0 + (z1 - z0) * v]; };
        const dashed = H(id, n, 9) < 0.3;
        pushPoly(arcs, f, dashed ? 30 : 20, lf[0], lf[1], hwL, C.blue, 0.85 * v2, dashed, H(id, n, 20));
        if(lf[1] >= 1 && lf[0] <= 0 && !dashed) pushArrow(arcs, f(1), f(0.96), hwL, C.blue, 0.85 * v2, H(id, n, 21));
      }
      // 縦の面 (下辺を蝶番に、寝た状態から 90° 立ち上がる。面ごとに少しずつずれる) と切り抜かれた人
      const nPlane = Math.round(5 * Math.max(0, dz(P.planes) * 0.01));
      const planeK = Math.max(0.05, pv('planeSize', 1)), waveK = pv('meanderWave', 1);
      const figK = Math.max(0, Math.min(1, dz(P.figures) * 0.01));
      const FIG = this._figure();
      for(let k = 0; k < nPlane; k++){
        const id = 200000 + k, cy2 = this._pool(id, t, 2.2), n = cy2.n, s = cy2.s;
        if(H(id, n, 3) > 0.8) continue;
        const x = cy2.x;
        if(x > 0.88) continue;
        const g = this._ease(Math.min(1, x / 0.08), cfg.pop);
        const yo = Math.max(0, Math.min(1, (x - 0.82) / 0.06));
        const sc = Math.max(0, g * (1 - yo * yo * (3 - 2 * yo)));
        if(sc <= 0.001) continue;
        const [tx, ty] = this._camAt(s, cy2.T);
        // 人の面は横長 (幅は高さの 1.3〜1.7 倍)。どれも平行に奥へ約 60° 向けて置くので、斜めから細く見える (図 2)。
        // 面ごとに横の持ち場を決め、画面での横の広がり (幅 × cos) がその中に収まる位置にする (隣の面と重ならない)
        const slot = aspect * 1.15 / nPlane;
        const ja = 1.05 + (H(id, n, 8) - 0.5) * 0.16;          // 下辺の向き (画面の横から奥へ)
        const Hb = (0.42 + 0.22 * H(id, n, 6)) * sizeK * planeK;
        const W = Math.min(Hb * (1.3 + 0.4 * H(id, n, 7)), slot * 0.9 / Math.cos(ja)), Hh = Hb * sc;
        const [bx, by] = this._fromYaw(-aspect * 0.575 + k * slot + Math.max(0, slot - W * Math.cos(ja)) * H(id, n, 4), (H(id, n, 5) - 0.75) * 0.7, tx, ty, s);
        const [ex, ey] = this._fromYaw(Math.cos(ja), Math.sin(ja), 0, 0, s);   // 下辺の向き (地面)
        const nx0 = -ey, ny0 = ex;                             // 地面で下辺に直交
        // 立ち上がりは面ごとにずれ、少し弾んで (90° を少し越えてから) 立つ
        const th = (Math.PI / 2) * riseK * this._ease(Math.max(0, Math.min(1, (rn - 0.3 * H(id, n, 12)) / 0.7)), 0.5 * cfg.pop);
        const ux = nx0 * Math.cos(th), uy = ny0 * Math.cos(th), uz = Math.sin(th);   // 面の上向き
        const al = 0.85 * v2;
        const at = (sa, ua)=>[bx + ex * sa * W + ux * ua, by + ey * sa * W + uy * ua, uz * ua];
        // 人の輪郭 (面の下辺に立つ切り抜き。下辺は体の幅だけ切れる。4 分の 1 は頭が上辺から出て、上辺も首の幅だけ切れる)
        let gapTop = null, gapBot = null;
        if(H(id, n, 13) < figK){
          // 人の半幅 (肩まで FIG_HALF × 背の高さ) と両端の余白が面に収まるようにする。収まらなければ人を小さくする
          const pad = 0.015 * sizeK;
          const hf = Math.min(Hh * (H(id, n, 14) < 0.25 ? 1.10 + 0.05 * H(id, n, 15) : 0.50 + 0.20 * H(id, n, 15)), Math.max(0, W * 0.5 - pad) / this.FIG_HALF);
          const tall = hf * 0.96 > Hh;                         // 頭が上辺から出る
          const m = (this.FIG_HALF * hf + pad) / Math.max(W, 1e-6);   // 立てる位置の端からの余白 (0..1)
          const s0 = m + Math.max(0, 1 - 2 * m) * H(id, n, 16), iw = hf / Math.max(W, 1e-6);
          const fp = (q)=>at(s0 + q[0] * iw, q[1] * hf);
          for(let m = 0; m + 1 < FIG.length; m++){
            const a3 = fp(FIG[m]), b3 = fp(FIG[m + 1]);
            seg3(figs, a3[0], a3[1], a3[2], b3[0], b3[1], b3[2], hwB, al, C.ink, H(id, n, 17), null);
          }
          gapBot = [s0 - this.FIG_FOOT * iw, s0 + this.FIG_FOOT * iw];
          if(tall){ const hx = this._figHalfAt(Hh / Math.max(hf, 1e-6)) * iw; gapTop = [s0 - hx, s0 + hx]; }
        }
        // 辺 (a→b) を、切れ目 gap (0..1 の区間) を除いて描く (たわみは辺の全体で測る)
        const edge = (ya, sa0, sa1, gp)=>{
          const e0 = at(sa0, ya), e1 = at(sa1, ya), full = [e0[0], e0[1], e0[2], e1[0], e1[1], e1[2]];
          const parts = gp ? [[sa0, Math.max(sa0, gp[0])], [Math.min(sa1, gp[1]), sa1]] : [[sa0, sa1]];
          for(const [u0, u1] of parts){
            if(u1 - u0 < 1e-4) continue;
            const a3 = at(u0, ya), b3 = at(u1, ya);
            seg3(figs, a3[0], a3[1], a3[2], b3[0], b3[1], b3[2], hwB, al, C.ink, H(id, n, ya > 0 ? 23 : 18), full);
          }
        };
        const p0 = at(0, 0), p1 = at(1, 0), p2 = at(1, Hh), p3 = at(0, Hh);
        edge(0, 0, 1, gapBot);
        edge(Hh, 0, 1, gapTop);
        line3(figs, p1, p2, hwB, al, C.ink, H(id, n, 19));
        line3(figs, p3, p0, hwB, al, C.ink, H(id, n, 22));
      }
      // うねる赤い線 (奥から手前の右へ。途中で輪をつくる)
      const nM = Math.round(1.5 * Math.max(0, dz(P.meander) * 0.01));
      for(let k = 0; k < nM; k++){
        const id = 500000 + k, cy2 = this._pool(id, t, 3.0), n = cy2.n, s = cy2.s;
        if(H(id, n, 3) > 0.85) continue;
        const lf = life2(cy2.x, 0.40, 0.78, 0.92);
        if(!lf) continue;
        const [tx, ty] = this._camAt(s, cy2.T);
        const qx0 = (H(id, n, 4) - 0.6) * aspect * 0.6, qx1 = qx0 + 0.35 + 0.35 * H(id, n, 5);
        const ph2 = H(id, n, 6) * 6.28, lp = 0.45 + 0.25 * H(id, n, 7), lr = 0.025 + 0.02 * H(id, n, 8);
        const dqx = qx1 - qx0, dqy = -1.12, dl = Math.hypot(dqx, dqy), nqx = -dqy / dl, nqy = dqx / dl;
        const f = (v)=>{
          const wv = (0.035 * Math.sin(v * 14 + ph2) + 0.02 * Math.sin(v * 31 + ph2 * 1.7)) * waveK;
          const lv = Math.max(0, Math.min(1, (v - lp) / 0.08));
          const la = lv * Math.PI * 2, lx = lv > 0 && lv < 1 ? lr * Math.sin(la) : 0, ly = lv > 0 && lv < 1 ? lr * (1 - Math.cos(la)) : 0;
          const [wx, wy] = this._fromYaw(qx0 + dqx * v + nqx * wv + lx, 0.56 + dqy * v + nqy * wv + ly, tx, ty, s);
          return [wx, wy, 0];
        };
        pushPoly(arcs, f, 90, lf[0], lf[1], hwL, C.red, 0.85 * v2, false, H(id, n, 20));
      }
      // 手前の色鉛筆の緑の帯 (地面。いまの向きで画面の下端に横いっぱい。太さが波打つ。中に青い線が 2 本)
      const bandK = Math.max(0, dz(P.band) * 0.01);
      if(bandK > 0){
        const toW = (qx, qy)=>[cx + qx * cps + qy * sps, cy - qx * sps + qy * cps];
        const M = 56, ctr = [], bhw = [];
        for(let j = 0; j <= M; j++){
          const qx = (j / M - 0.5) * (aspect + 1.2);
          const qy = -0.42 - 0.25 * rn + 0.079 + 0.03 * Math.sin(qx * 5 + 2.6 + t * 0.15) + 0.012 * Math.sin(qx * 13 + 7.5);
          const hwq = 0.085 * (1 + 0.22 * Math.sin(qx * 3.1 + 1.3 + t * 0.1));
          const c0 = toW(qx, qy), c1 = toW(qx, qy + hwq);
          const p0 = P3(c0[0], c0[1], 0), p1 = P3(c1[0], c1[1], 0);
          ctr.push(p0); bhw.push(p0 && p1 ? Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) : 0);
        }
        // 区間ごとの帯。継ぎ目は両隣の向きの中間で切る (隣と重ならず、隙間も出ない)
        const dirOf = (a, b)=>{ const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
        const bis = (d0, d1)=>{ const x = d0[0] + d1[0], y = d0[1] + d1[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
        const alB = Math.min(1, 0.95 * bandK) * v2, dS = (aspect + 1.2) / M * 1080;   // 区間の地面での長さ (1080p の px)
        for(let j = 0; j < M && alB > 0.002; j++){
          const a = ctr[j], b = ctr[j + 1];
          if(!a || !b) continue;
          const d = dirOf(a, b);
          const mA = (j > 0 && ctr[j - 1]) ? bis(dirOf(ctr[j - 1], a), d) : d;
          const mB = (j + 2 <= M && ctr[j + 2]) ? bis(d, dirOf(b, ctr[j + 2])) : d;
          inst(back, a[0], a[1], b[0], b[1], 5, j * dS, 0.5 * (bhw[j] + bhw[j + 1]), alB, C.band, mA[0], mA[1], mB[0], mB[1], dS, zN(0.5 * (a[2] + b[2])));
        }
        for(const k of [4, 11]){
          const f = (v)=>{
            const qx = (v - 0.5) * (aspect + 1.2);
            const qy = -0.42 - 0.25 * rn + k * 0.0105 + 0.03 * Math.sin(qx * 5 + k * 0.35 + t * 0.15) + 0.012 * Math.sin(qx * 13 + k);
            const wv = toW(qx, qy);
            return [wv[0], wv[1], 0];
          };
          pushPoly(back, f, 64, 0, 1, hwL, C.blue, Math.min(1, 0.7 * bandK) * v2, false, k * 0.05);
        }
      }
    }

    // ── 描く: 紙 → 色鉛筆の帯 → 線 → 弧・流れ・赤線 → 面と人 → 点 → 四角と楕円と菱形 (奥から手前) ──
    const opaque = opts.opaque !== false;
    const paper = Array.isArray(P.paper) ? P.paper : this.PDefaults.paper;
    const bg = [];
    if(opaque) inst(bg, cx, cy, 0, 0, 4, 0, 0, 1, paper, 0, 0, 0, 0);
    fills.sort((a, b)=>(b[0] - a[0]) || (a[1] - b[1]));
    const fl = [];
    for(const f of fills) for(const v of f[2]) fl.push(v);
    const all = bg.concat(back, lines, arcs, figs, dots, fl);
    const count = all.length / 17;
    const data = new Float32Array(all);

    gl.bindFramebuffer(gl.FRAMEBUFFER, opts.fbo);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const kd = (typeof GL !== 'undefined' && GL.kindKeepsDepth) ? GL.kindKeepsDepth(opts.fbo) : false;   // GL が共通の深度を付けている (Code の 3D 深度)
    this.depthInfo = { near:0.05, far:200, cam:0.25, R:0.2, linear:true };   // 深度 = 視点からの距離 / 4D (紙 = 1 = 外れ)
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | (kd ? gl.DEPTH_BUFFER_BIT : 0));
    if(count > 0){
      gl.useProgram(this.prog);
      gl.uniform2f(this.U.cam, cx, cy);
      gl.uniform2f(this.U.half, aspect * 0.5, 0.5);
      gl.uniform1f(this.U.px, 1 / Math.max(1, h));
      gl.uniform1f(this.U.pencil, Math.max(0, dz(P.pencil) * 0.01));
      gl.uniform1f(this.U.hand, Math.max(0, dz(P.hand) * 0.01));
      // 描き直しのコマ: 100% で毎秒 8 コマ (beat では 1 拍 2 コマ)
      const boilK = Math.max(0, dz(P.boil) * 0.01);
      const boilN = boilK > 0 ? Math.floor(t * boilK * (beatMode ? 2 : 8 / Math.max(spd, 1e-3))) : 0;
      gl.uniform1f(this.U.boil, boilN * 0.6180339 - Math.floor(boilN * 0.6180339));   // 小数部だけ渡す (長く回しても桁落ちしない)
      gl.uniform3f(this.U.sqFill, C.sqFill[0], C.sqFill[1], C.sqFill[2]);
      gl.uniform1f(this.U.fill, pv('markerFill', 0.74));
      gl.uniform1f(this.U.shade, pv('shade', 1));
      gl.uniform1f(this.U.blot, pv('inkPool', 1));
      gl.uniform1f(this.U.grainP, pv('paperGrain', 1));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instVBO);
      if(data.byteLength > this.instCap){
        this.instCap = Math.max(data.byteLength, this.instCap * 2, 65536);
        gl.bufferData(gl.ARRAY_BUFFER, this.instCap, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(this.vao);
      gl.uniform1f(this.U.depthPass, 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      if(kd){   // 深度だけ同じ順に書き直す (後から描いたものが勝つ = 重なりの順のまま。ほぼ透明の画素は捨てる)
        gl.disable(gl.BLEND);
        gl.colorMask(false, false, false, false);
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS);
        gl.uniform1f(this.U.depthPass, 1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.uniform1f(this.U.depthPass, 0);
        gl.colorMask(true, true, true, true);
        gl.disable(gl.DEPTH_TEST);
      }
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
};
Rhizome.PDefaults = JSON.parse(JSON.stringify(Rhizome.P));

// パネルのホバー説明とグレー表示 (UI.bindEngineHints)。別の図 (_variant) は PARAM_HELP を引き継ぎ、自分のキーを足す
Rhizome.PARAM_HELP = {
  style:'網 (図 1) / 面と流れ (図 2) / 両方。図 2 は菱形が主で、面と矢印が常に出る',
  speed:'時間の速さ',
  life:'ノードが生まれてから消えるまでの目安 (拍または秒)',
  nodes:'ノードの枠の数。同時に見えるのは 6〜7 割',
  links:'近くのノードへ伸ばす線の量',
  size:'楕円・四角・菱形の大きさ',
  tendrils:'端に点のある線 (巻きひげ) の量',
  squares:'茶色の四角の量。図 2 では出ない',
  arcs:'青い弧 (図 1) と流れる矢印 (図 2) の量',
  planes:'縦に立つ面の量',
  figures:'面に人の輪郭が切り抜かれている割合',
  meander:'うねる赤い線の量',
  band:'手前の色鉛筆の緑の帯の濃さ。0 で出さない',
  planeSize:'縦に立つ面の大きさ',
  meanderWave:'うねる赤い線の波の振れ',
  squareSize:'茶色の四角の大きさ',
  diamonds:'菱形の割合。図 2 では菱形が主になる',
  diamondFlat:'菱形のつぶれ具合',
  spread:'子が親から離れて生まれる距離',
  linkRange:'近くのノードへ線を伸ばす範囲',
  lean:'楕円・菱形の傾きのばらつき。0 で全部が横向き',
  sizeMix:'楕円の大小の差。0 でそろう',
  dotSize:'巻きひげの端の点の大きさ',
  line:'線の太さ',
  markerFill:'楕円の塗りの濃さ。下げると透けて縁の線が主になる',
  rim:'楕円の縁のペン線の太さ (Line とは別)',
  markerFlat:'楕円のつぶれ。下げると細く、上げると丸い',
  shade:'楕円の片側の影の濃さ',
  markerHue:'楕円 (黄緑のマーカー) の色相の回し',
  lineHue:'緑・灰茶の線とノードの点・帯の色相の回し',
  arrowHue:'青い弧・矢印・扇の線の色相の回し',
  arrowhead:'矢印の頭の大きさ',
  inkPool:'ペン先を置いた両端と四角の角にたまるインクの大きさ',
  paperGrain:'紙の目の濃さ (Slot A のみ)',
  pencil:'色鉛筆のかすれと塗りむら',
  hand:'手描きの揺れ。線のたわみと太さのむらが出る',
  boil:'手描きのばらつきを引き直す速さ (線の震え)。0 で止まる',
  pop:'ノードが現れるときの弾み',
  kick:'拍でノードがふくらむ量',
  drift:'画面がゆっくり流れる量',
  rise:'地面が斜めに立ち上がる量。0 で平らのまま',
  cycle:'平ら → 立ち上がり → 平ら の周期 (拍または秒)',
  tilt:'立ち上がったときの地面の倒れ角',
  yaw:'立ち上がったときの地面の回りの振れ幅',
  camDist:'立ち上がったときの遠近の強さ。下げるほど強い遠近',
  relayout:'N 拍 (beat 以外は秒) ごとに図全体の配置を引き直す。0 で引き直さない',
  relayoutAngle:'引き直すたびに図全体を回す幅 (-値〜+値)。立ち上がりの倒れも揺れる',
  seed:'配置の乱数シード',
};
Rhizome.paramOn = function(key){
  const P = this.P, dz = v => (typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v;
  const flat = !(dz(P.rise) > 0);
  if(flat && (key === 'tilt' || key === 'yaw' || key === 'cycle')) return false;
  if(key === 'relayoutAngle' && !(Math.round(dz(P.relayout) || 0) > 0)) return false;
  if(!this.draw){
    if(key === 'squares' && Math.round(P.style) === 1) return false;
    if(flat && Math.round(P.style) === 0 && ['planes', 'planeSize', 'figures', 'meander', 'meanderWave', 'band'].includes(key)) return false;
  }
  return true;
};

// 別の図 (扇 / 群れの輪 / 積層 / 筒と網) は同じエンジンの別の実体にして、それぞれ独立した mode (kind) にする。
// 描き方は Rhizome と共通で、パラメータ・GL の資源・記憶は実体ごとに持つ (Slot A と B で別の図を同時に出せる)。
// own = その図だけのパラメータ (既定値)、ownSpecs = その UI。共通のパラメータは Rhizome の既定値から写す
Rhizome._variant = function(draw, own, ownSpecs, useNet){
  const base = this;
  const head = ['speed', 'life'].concat(useNet ? ['nodes'] : []);
  const tail = ['size', 'spread', 'links'].concat(useNet ? ['linkRange', 'lean', 'sizeMix'] : [],
    ['line', 'markerFill', 'rim', 'markerFlat', 'shade', 'markerHue', 'lineHue', 'arrowHue', 'arrowhead', 'inkPool', 'paperGrain', 'pencil', 'hand', 'boil', 'pop', 'kick', 'drift', 'rise', 'cycle', 'tilt', 'yaw', 'camDist', 'relayout', 'relayoutAngle', 'seed']);
  const P = {};
  for(const k of head.concat(tail, ['paper'])) P[k] = JSON.parse(JSON.stringify(base.PDefaults[k]));
  Object.assign(P, own);
  const spec = (k)=> base.SPECS.find(sp => Array.isArray(sp) && sp[1] === k);
  const v = Object.create(base);
  Object.assign(v, {
    gl:null, initialized:false, ok:false, prog:null, vao:null, cornerVBO:null, instVBO:null, instCap:0, U:null,
    _memo:null, _sig:'', _cfg:null, _salt:0, FIG:null,
    draw, useNet:!!useNet, P, SPECS:head.map(spec).concat(ownSpecs, tail.map(spec)),
  });
  v.PDefaults = JSON.parse(JSON.stringify(P));
  return v;
};
const RhizomeFan = Rhizome._variant('_fan', {curves:100, fans:5, open:100, swirl:100, seeds:25, coil:100, discSize:100, seedSize:100, aim:100, stagger:100, lenMix:100, scatter:100, greenShare:22, dashed:18}, [
  ['Curves', 'curves', 0,  300, 0.01, 'pct'],   // 扇 1 つの線の数 (%)
  ['Fans',   'fans',   1,  10,  1, 'int'],   // 同時に出る扇の枠の数
  ['Open',   'open',   10, 300, 0.01, 'pct'],   // 扇の開き (%)
  ['Swirl',  'swirl',  0,  300, 0.01, 'pct'],   // 線の巻き (%)
  ['Seeds',  'seeds',  0,  100, 0.01, 'pct'],   // 先が黒い種になる割合 (%)
  ['Coil',   'coil',   30, 300, 0.01, 'pct'],   // 線の根元のバネの大きさ (%)
  ['Disc Size', 'discSize', 20, 300, 0.01, 'pct'],   // 先の円盤の大きさ (%)
  ['Seed Size', 'seedSize', 30, 400, 0.01, 'pct'],   // 黒い種の大きさ (%)
  ['Aim',    'aim',    0,  300, 0.01, 'pct'],   // 扇が画面の中ほどから外れる向きのばらつき (%。0 で全部が中心へ向く)
  ['Stagger', 'stagger', 0, 200, 0.01, 'pct'],  // 線が順に伸び始めるずれ (%。0 で一斉)
  ['Length Mix', 'lenMix', 0, 300, 0.01, 'pct'],   // 線の長さのばらつき (%。0 でそろう)
  ['Scatter', 'scatter', 0, 400, 0.01, 'pct'],  // 線の向きのばらつき (%)
  ['Green Share', 'greenShare', 0, 100, 0.01, 'pct'],   // 青でなく緑になる線の割合 (%)
  ['Dashed', 'dashed', 0, 100, 0.01, 'pct'],    // 破線になる線の割合 (%)
]);
const RhizomePacks = Rhizome._variant('_packs', {rings:6, members:100, hub:100, float:35, ringSize:100, chain:80, runaway:12, cross:60, hubSize:100, memberMix:100, ringJitter:100}, [
  ['Rings',   'rings',   1,  12,  1, 'int'],   // 同時に出る輪の枠の数
  ['Members', 'members', 10, 300, 0.01, 'pct'],   // 輪 1 つの楕円の数 (%)
  ['Hub',     'hub',     0,  300, 0.01, 'pct'],   // 宙の一点の高さ (%)
  ['Float',   'float',   0,  100, 0.01, 'pct'],   // 宙に浮く輪の割合 (%)
  ['Ring Size', 'ringSize', 40, 250, 0.01, 'pct'],   // 輪の半径 (%)
  ['Chain',   'chain',   0,  100, 0.01, 'pct'],   // 隣どうしを結ぶ短い線の割合 (%)
  ['Runaway', 'runaway', 0,  100, 0.01, 'pct'],   // 輪を離れて逃げる楕円の割合 (%。Links に掛かる)
  ['Cross',   'cross',   0,  200, 0.01, 'pct'],   // 別の輪へ渡る長い線の量 (%。Links に掛かる)
  ['Hub Size', 'hubSize', 30, 400, 0.01, 'pct'],   // 宙の一点の楕円の大きさ (%)
  ['Member Mix', 'memberMix', 0, 300, 0.01, 'pct'],   // 輪の楕円の大小の差 (%)
  ['Ring Jitter', 'ringJitter', 0, 400, 0.01, 'pct'],   // 輪の上の並びの乱れ (%)
]);
const RhizomeStack = Rhizome._variant('_stack', {nodes:90, columns:3, layers:18, height:100, axes:15, arrows:100, colWidth:100, unravel:100, colSpread:100, tubeWidth:100, burst:100, linkRange:100, lean:100, sizeMix:100}, [
  ['Columns', 'columns', 0,  8,   1, 'int'],   // 同時に立つ柱の枠の数
  ['Layers',  'layers',  3,  40,  1, 'int'],   // 柱 1 本に積み重なる楕円の数
  ['Height',  'height',  20, 300, 0.01, 'pct'],   // 柱と青い軸の高さ (%)
  ['Axes',    'axes',    0,  100, 0.01, 'pct'],   // 網の楕円を青い縦の両矢印が貫く割合 (%)
  ['Arrows',  'arrows',  0,  300, 0.01, 'pct'],   // 網の楕円から伸びる矢印の付いた線の量 (%)
  ['Column Width', 'colWidth', 40, 200, 0.01, 'pct'],   // 柱の太さ (楕円の半径。%)
  ['Unravel', 'unravel', 0,  300, 0.01, 'pct'],   // ほどけるときの傾き・うねり・離れ (%)
  ['Column Spread', 'colSpread', 20, 150, 0.01, 'pct'],   // 柱どうしの横の間隔 (%)
  ['Tube Width', 'tubeWidth', 50, 250, 0.01, 'pct'],   // 赤い筒の幅 (%)
  ['Burst',   'burst',   0,  250, 0.01, 'pct'],   // 根元の楕円から地面に放射する矢印の本数 (%。100 で 4 本)
], true);
const RhizomeTube = Rhizome._variant('_tube', {launches:2, cluster:10, curves:100, discs:70, rings:9, trails:35, netSize:100, tubeWidth:100, fanAngle:100, fanLen:100, discSize:100, tailLen:100, tubeBend:100, ringOpen:100}, [
  ['Launches', 'launches', 1, 4,   1, 'int'],   // 同時に出る「網 → 筒 → 扇」の枠の数
  ['Cluster',  'cluster',  4, 20,  1, 'int'],   // 網の楕円の数
  ['Curves',   'curves',   0, 300, 0.01, 'pct'],   // 扇の青い線の数 (%)
  ['Discs',    'discs',    0, 100, 0.01, 'pct'],   // 扇の線に円盤が付く割合 (%)
  ['Rings',    'rings',    0, 20,  1, 'int'],   // 曲がる筒の輪の数
  ['Trails',   'trails',   0, 100, 0.01, 'pct'],   // 円盤が緑の尾を引く割合 (%)
  ['Net Size', 'netSize', 40, 250, 0.01, 'pct'],   // 網の楕円が散らばる広さ (%)
  ['Tube Width', 'tubeWidth', 40, 200, 0.01, 'pct'],   // 筒の太さ (%)
  ['Tube Bend', 'tubeBend', 0, 300, 0.01, 'pct'],   // 曲がる筒の曲がり (%。0 でまっすぐ後ろ)
  ['Ring Open', 'ringOpen', 20, 250, 0.01, 'pct'],   // 筒の輪の開き (短い半径の比。%)
  ['Fan Angle', 'fanAngle', 20, 250, 0.01, 'pct'],   // 扇の開き (%)
  ['Fan Length', 'fanLen', 30, 200, 0.01, 'pct'],   // 扇の線の長さ (%)
  ['Disc Size', 'discSize', 20, 300, 0.01, 'pct'],   // 遠くの円盤の大きさ (%)
  ['Tail Length', 'tailLen', 30, 300, 0.01, 'pct'],   // 円盤の緑の尾の長さ (%)
]);
RhizomeFan.PARAM_HELP = Object.assign({}, Rhizome.PARAM_HELP, {
  curves:'扇 1 つの線の数',
  fans:'同時に出る扇の枠の数',
  open:'扇の開き',
  swirl:'線の巻き',
  seeds:'先が黒い種になる線の割合',
  coil:'線の根元のバネの大きさ',
  discSize:'先の円盤の大きさ',
  seedSize:'黒い種の大きさ',
  aim:'扇が向く方向のばらつき。0 で全部が画面の中心へ向く',
  stagger:'線が順に伸び始めるずれ。0 で一斉',
  lenMix:'線の長さのばらつき。0 でそろう',
  scatter:'線の向きのばらつき',
  greenShare:'青でなく緑になる線の割合',
  dashed:'破線になる線の割合',
});
RhizomePacks.PARAM_HELP = Object.assign({}, Rhizome.PARAM_HELP, {
  rings:'同時に出る輪の枠の数',
  members:'輪 1 つの楕円の数',
  hub:'宙に浮く一点の高さ',
  float:'宙に浮く輪の割合',
  ringSize:'輪の半径',
  chain:'隣どうしを結ぶ短い線の割合',
  runaway:'輪を離れて逃げる楕円の割合 (Links に掛かる)',
  cross:'別の輪へ渡る長い線の量 (Links に掛かる)',
  hubSize:'宙の一点の楕円の大きさ',
  memberMix:'輪の楕円の大小の差',
  ringJitter:'輪の上の並びの乱れ',
});
RhizomeStack.PARAM_HELP = Object.assign({}, Rhizome.PARAM_HELP, {
  columns:'同時に立つ柱の枠の数',
  layers:'柱 1 本に積み重なる楕円の数',
  height:'柱と青い軸の高さ',
  axes:'網の楕円を青い縦の両矢印が貫く割合',
  arrows:'網の楕円から伸びる矢印付きの線の量',
  colWidth:'柱の太さ (楕円の半径)',
  unravel:'ほどけるときの傾き・うねり・離れ',
  colSpread:'柱どうしの横の間隔',
  tubeWidth:'赤い筒の幅',
  burst:'根元の楕円から地面に放射する矢印の本数。100 で 4 本',
});
RhizomeTube.PARAM_HELP = Object.assign({}, Rhizome.PARAM_HELP, {
  launches:'同時に出る「網 → 筒 → 扇」の枠の数',
  cluster:'網の楕円の数',
  curves:'扇の青い線の数',
  discs:'扇の線に円盤が付く割合',
  rings:'曲がる筒の輪の数',
  trails:'円盤が緑の尾を引く割合',
  netSize:'網の楕円が散らばる広さ',
  tubeWidth:'筒の太さ',
  tubeBend:'曲がる筒の曲がり。0 でまっすぐ後ろへ',
  ringOpen:'筒の輪の開き (短い半径の比)',
  fanAngle:'扇の開き',
  fanLen:'扇の線の長さ',
  discSize:'遠くの円盤の大きさ',
  tailLen:'円盤の緑の尾の長さ',
});
const RhizomeKinds = { rhizome:Rhizome, rzfan:RhizomeFan, rzpacks:RhizomePacks, rzstack:RhizomeStack, rztube:RhizomeTube };
