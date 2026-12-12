// =====================================================
// bg_bonetunnel  (H34)
//   Source: Shadertoy "Webby blobs" https://www.shadertoy.com/view/WlXfWS
//   (3lByWh と同じフラクタル SDF。Webby blobs では camera 経路で連結したノード網に見える)
//   表面マテリアルだけ骨らしい温白エナメルに変更。構造はオリジナルのまま。
// =====================================================
// @material
// @mattealpha  3D FX の紙抜きは深度ではなく透過で行う (背景は紙の色だけ。深度で抜くと物体の元の位置に影が残る)

// ─── 負荷調整パラメータ (既定値は従来と同一の描画) ─────────────────────────
// @bgdefault #383838
// @param uSteps 12..40 = 32 @desc レイマーチのステップ数。下げると軽いが遠景の細部が溶ける
// @param uRibs  bool   = true @desc ON で肋骨 (尖って湾曲する骨) を生やす。OFF で SDF 評価が減って軽い
// @param uSize   40..300 = 100.0 @desc 骨幹の太さ (%)
// @param uSpacing 60..200 = 100.0 @desc 骨格セルの間隔 (%)。大きいほど骨が疎になる
// @param uWarp    0..150  = 100.0 @desc アーチ天井の持ち上げ量 (%)。大きいほど大きく弓なりに歪む
// @param uCount 0..130 = 100.0 @desc 骨幹の本数 (%)。下げるほど骨が間引かれて減る
// @param uAngle -90..90 = 0.0 @desc 骨格のねじれの向きを固定角でずらす (度)
// @param uJoints    bool = true @desc ON で関節球 (節) を置く。OFF で骨幹だけになる
// @param uJointSize 30..200 = 100.0 @when uJoints > 0.5 @desc 関節球の大きさ (%)
// @param uRibCount  0..300 = 100.0 @when uRibs > 0.5 @desc 肋骨の数 (%)。0 で肋骨なし
// @param uRibLen    30..150 = 100.0 @when uRibs > 0.5 @desc 肋骨の長さ (%)
// @param uRadial    60..200 = 100.0 @desc 画面中心から放射状に広がる波打ちの大きさ (%)
// @param uFlare     0..300 = 100.0 @desc 外へ向かってラッパ状に開く広がり (%)
// @param uUndul     0..200 = 100.0 @desc 奥へ流れる大きなうねりの振れ幅 (%)
// @param uBlend     10..300 = 100.0 @desc 骨どうしが融合する滑らかさ (%)。大きいほど溶けてつながる
// @param uFov 40..120 = 64 @desc 画角 (度)。大きいほど広角で、小さいと望遠
// @param uCamRoll -45..45 = 0 @desc カメラのロール (度)。画面が傾く
// @param uCamX -4..4 = 0 @desc カメラの左右位置
// @param uCamY -2..3 = 0 @desc カメラの高さ
// @param uCamSway 0..300 = 100 @desc カメラの左右の揺れ幅 (%)
// @param uCamBob 0..300 = 100 @desc カメラの上下の揺れ幅 (%)
// @param uLookYaw -100..100 = 0 @desc 視線を左右へ振る量 (%)
// @param uLookPitch -100..100 = 0 @desc 視線を上下へ振る量 (%)
// @param uMirror 0..100 = 0 @desc 右側を左側の鏡像にする度合い (%)。100 で完全な左右対称
// @param uLightAz -180..180 = 0 @desc 上方ライトの方位 (度)
// @param uLightElev 0..200 = 100 @desc 上方ライトの高さ (%)。下げると横から照らす
// @param uEyeLight 0..250 = 100 @desc カメラ位置のライトの強さ (%)
// @param uTopLight 0..400 = 100 @desc 上方ライトの強さ (%)
// @param uFillLight 0..500 = 100 @desc 下方フィルライトの強さ (%)。影側の裏を柔らかく起こす
// @param uAmbientBone 0..300 = 100 @desc 骨の環境光 (%)。影側の明るさの底上げ
// @param uSpecAmt 0..800 = 100 @desc スペキュラ (ハイライト) の強さ (%)
// @param uRimAmt 0..800 = 100 @desc 縁のフレネル光の強さ (%)
// @param uStainAmt 0..200 = 100 @desc 黄ばみ・シミの濃さ (%)
// @param uStainScale 40..300 = 100 @desc シミ模様の細かさ (%)。大きいほど細かい
// @param uGrainAmt 0..300 = 100 @desc 粒状の汚れ・孔の濃さ (%)
// @param uSpeckleAmt 0..600 = 100 @desc 細かいスペックルの量 (%)
// @param uTexScale 40..300 = 100 @desc 表面テクスチャ全体の細かさ (%)。大きいほど細かい
// @param uHazeBase 0..80 = 0 @desc 距離に関係なくかける霞の量 (%)
// @param uVignette 0..100 = 0 @desc 四隅の暗がり (%)
// @param uGrain 0..100 = 0 @desc フィルムの粒の量 (%)
// @param uBoneColor color = #ffffff @desc 骨の地の色。掛け算のティント
// @param uStainColor color = #ffffff @desc シミの色。掛け算のティント
// @param uHazeColor color = #ffffff @desc 遠景の霞の色。掛け算のティント
// @param uSpecColor color = #ffffff @desc ハイライトの色。掛け算のティント
uniform float uSteps;       // レイマーチのステップ上限。下げると軽いが遠景の細部が溶ける
uniform float uRibs;        // 肋骨(尖った湾曲骨)。OFF で SDF 評価が減る (約 -17%)
uniform float uSize;       // 骨の太さ (%)
uniform float uSpacing;     // 骨格セルの間隔 (%。大きいほど疎)
uniform float uWarp;        // アーチ天井の持ち上げ (歪み) (%)
uniform float uCount;   // 骨幹の本数 (%)
uniform float uAngle;   // 向き (度。固定角でずらす)
uniform float uJoints;    // 関節球 (節) の有無
uniform float uJointSize; // 関節球の大きさ (%)
uniform float uRibCount;  // 肋骨の数 (%) (0 = なし)
uniform float uRibLen;    // 肋骨の長さ (%)
uniform float uRadial;    // 放射状の波打ち (%)
uniform float uFlare;     // 外へ開くラッパ状の広がり (%)
uniform float uUndul;     // 奥へ流れる大きなうねり (%)
uniform float uBlend;     // 骨どうしの融合の滑らかさ (%)
uniform float uFov; // 画角 (度)。大きいと広角
uniform float uCamRoll; // カメラのロール (度)
uniform float uCamX; // カメラの左右位置
uniform float uCamY; // カメラの高さ
uniform float uCamSway; // カメラの左右の揺れ幅 (%)
uniform float uCamBob; // カメラの上下の揺れ幅 (%)
uniform float uLookYaw; // 視線の左右の振り (%)
uniform float uLookPitch; // 視線の上下の振り (%)
uniform float uMirror; // 右側を左側の鏡像にする度合い (%)。100 で完全な左右対称
uniform float uLightAz; // 上方ライトの方位 (度)
uniform float uLightElev; // 上方ライトの高さ (%)。下げると横から照らす
uniform float uEyeLight; // カメラ位置ライトの強さ (%)
uniform float uTopLight; // 上方ライトの強さ (%)
uniform float uFillLight; // 下方フィルライトの強さ (%)
uniform float uAmbientBone; // 骨の環境光 (影側の明るさ) (%)
uniform float uSpecAmt; // スペキュラの強さ (%)
uniform float uRimAmt; // 縁の微フレネル光の強さ (%)
uniform float uStainAmt; // 黄ばみ・シミの濃さ (%)
uniform float uStainScale; // シミの模様の細かさ (%)
uniform float uGrainAmt; // 粒状の汚れ・孔の濃さ (%)
uniform float uSpeckleAmt; // 細かいスペックルの量 (%)
uniform float uTexScale; // 表面テクスチャ全体の細かさ (%)
uniform float uHazeBase; // 距離に関係なくかける霞の量 (%)
uniform float uVignette; // 四隅の暗がり (%)
uniform float uGrain; // フィルムの粒 (%)
uniform vec3 uBoneColor; // 骨の地の色 (ティント)
uniform vec3 uStainColor; // シミの色 (ティント)
uniform vec3 uHazeColor; // 遠景の霞の色 (ティント)
uniform vec3 uSpecColor; // ハイライトの色 (ティント)

#define bt_rot(spin) mat2(cos(spin),sin(spin),-sin(spin),cos(spin))

// ★ 構造スケール(大=骨が細かい/引き)。放射ワープの効き方もこの値で変わる。
#define BT_ZOOM 40.0
// ★ 2D ビューズーム(大=画を拡大/寄り)。構造は変えず画面中心を拡大するだけ。
#define BT_VIEWZOOM 0.25

const float BT_MIN_DIST  = 0.0;
const float BT_MAX_DIST  = 9.5;
const float BT_EPSILON   = 0.014;

// 3D ハッシュ(sin を使わない Dave Hoskins 系。sin×3 より大幅に軽い)
vec3 bt_hash3(vec3 p){
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
vec3 bt_anchor(vec3 cellId, float cs){
  return (cellId + bt_hash3(cellId)) * cs;
}
float bt_smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5*(b - a)/k, 0.0, 1.0);
  return mix(b, a, h) - k*h*(1.0 - h);
}

// 長骨の骨幹: 端点 a-b を結ぶカプセルだが、中央が細く両端が膨らむ(骨らしい)。
// ts で太さを倍率調整(個体差)。
float bt_boneShaft(vec3 p, vec3 a, vec3 b, float ts){
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  vec3 c = a + ba * h;
  float rad = (0.07 + 0.08 * pow(abs(h - 0.5) * 2.0, 2.2)) * ts * (uSize / 100.0);
  return length(p - c) - rad;
}

// テーパーするセグメント(両端で半径が変わるカプセル)
float bt_segTaper(vec3 p, vec3 a, vec3 b, float ra, float rb){
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

// 肋骨: 関節 a から二次ベジエで湾曲しながら伸び、先端で鋭く尖る。
float bt_rib(vec3 p, vec3 a, vec3 ctrl, vec3 endp){
  float d = 1e6;
  vec3 prev = a; float prevR = 0.14;
  for(int i = 1; i <= 2; i++){
    float t = float(i) / 2.0;
    vec3 c = mix(mix(a, ctrl, t), mix(ctrl, endp, t), t);
    float r = mix(0.14, 0.004, t*t);        // 先端へ向けて鋭く尖る
    d = min(d, bt_segTaper(p, prev, c, prevR, r));
    prev = c; prevR = r;
  }
  return d;
}

// 骨のスキャフォールド: 関節球(節)を骨幹で連結した 3D フレームワーク
float bt_boneScaffold(vec3 p){
  // === ザハ・ハディド風アーチ domain warp(強化) ===
  vec3 w = p;
  // アーチ天井: x 周期で大きく弓なりに持ち上げる(複数ヴォールト)
  float archL = 10.0;
  float arch  = abs(sin(p.x / archL * 3.14159265));
  w.y -= arch * 6.5 * (uWarp / 100.0);                                   // 大きなアーチ
  // z 方向に流れる大きなうねり
  w.y -= sin(p.z*0.10 + 0.5) * 2.2 * (uUndul / 100.0);
  w.x += (cos(p.z*0.08) * 2.0 + sin(p.y*0.06)*1.2) * (uUndul / 100.0);
  // 進むほど大きくねじれる(パラメトリックスイープ)
  float tw = p.z*0.05 + sin(p.z*0.022)*0.6 + radians(uAngle);
  float c = cos(tw), s = sin(tw);
  w.xy = mat2(c, -s, s, c) * w.xy;
  // 有機ゆらぎ
  w.z += cos(p.y*0.30) * 0.4;

  float cs = 3.4 * (uSpacing / 100.0);                                    // 骨格セルサイズ(疎に = 骨の数を減らす)
  vec3 baseCell = floor(w / cs);
  float d = 1e9;
  float bk = uBlend / 100.0;
  // {-1,0} の 8 セルを評価(各セルの関節 + 前方 3 方向の骨幹)
  for(int dz = -1; dz <= 0; dz++)
  for(int dy = -1; dy <= 0; dy++)
  for(int dx = -1; dx <= 0; dx++){
    vec3 cellA   = baseCell + vec3(dx, dy, dz);
    vec3 a       = bt_anchor(cellA, cs);
    // 関節球: ハッシュで大小を強くジャンプ。少し間引いて SDF 評価を軽くする。
    float jh = bt_hash3(cellA + 13.0).x;
    if(uJoints > 0.5 && jh > 0.22){
      float jr = mix(0.10, 0.85, jh*jh*jh) * (uJointSize / 100.0);
      d = bt_smin(d, length(w - a) - jr, 0.10*bk);
    }
    // 前方 2 方向の骨幹(+x/+z のみ)。ゲートを上げて本数を 2/3 に。
    vec2 dirs2[2];
    dirs2[0] = vec2(1.0, 0.0);    // +x
    dirs2[1] = vec2(0.0, 1.0);    // +z
    for(int k = 0; k < 2; k++){
      vec3 dir  = vec3(dirs2[k].x, 0.0, dirs2[k].y);
      vec3 seed = cellA + dir*0.5 + float(k)*7.0;
      float sh = bt_hash3(seed).x;
      if(sh > 0.68 + (1.0 - uCount / 100.0) * 0.32){                                  // ~32% だけ描画
        vec3 b  = bt_anchor(cellA + dir, cs);
        float ts = mix(0.5, 2.2, bt_hash3(seed + 3.0).y);  // 太さの個体差
        d = bt_smin(d, bt_boneShaft(w, a, b, ts), 0.10*bk);
      }
    }
    // 肋骨: 一部の関節から鋭く尖って湾曲する骨を生やす(~10%)
    float rh = bt_hash3(cellA + 29.0).x;
    if(uRibs > 0.5 && rh > 0.90 + (1.0 - uRibCount / 100.0) * 0.10){
      vec3 rdir   = normalize(bt_hash3(cellA + 31.0) * 2.0 - 1.0);
      vec3 rcurve = (bt_hash3(cellA + 37.0) * 2.0 - 1.0);
      float rlen  = mix(1.6, 3.6, bt_hash3(cellA + 41.0).z) * (uRibLen / 100.0);
      vec3 ctrl = a + rdir * rlen * 0.5 + rcurve * 0.9;
      vec3 endp = a + rdir * rlen       + rcurve * 1.8;   // 湾曲スイープ
      d = bt_smin(d, bt_rib(w, a, ctrl, endp), 0.08*bk);
    }
  }
  return d;
}

// 値ノイズ + fbm(汚れ/シミ用)
float bt_vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f*f*(3.0 - 2.0*f);
  float n000 = bt_hash3(i + vec3(0,0,0)).x, n100 = bt_hash3(i + vec3(1,0,0)).x;
  float n010 = bt_hash3(i + vec3(0,1,0)).x, n110 = bt_hash3(i + vec3(1,1,0)).x;
  float n001 = bt_hash3(i + vec3(0,0,1)).x, n101 = bt_hash3(i + vec3(1,0,1)).x;
  float n011 = bt_hash3(i + vec3(0,1,1)).x, n111 = bt_hash3(i + vec3(1,1,1)).x;
  return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y),
             mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
}
float bt_fbm(vec3 p){
  return bt_vnoise(p)*0.64 + bt_vnoise(p*2.15+5.0)*0.36;
}

float bt_sceneSDF(vec3 p){
  // === 放射状ワープ(画面中心=z軸 から骨が放射状に広がる) ===
  float rad = length(p.xy) + 1e-4;
  vec2 rdir = p.xy / rad;
  vec3 pr = p;
  pr.xy += rdir * sin(rad*2.0 - p.z*0.10) * 0.55 * (uRadial / 100.0);   // 放射リブ
  pr.xy += rdir * rad * 0.14 * (uFlare / 100.0);                         // フレア(トランペット状に外へ開く)

  return bt_boneScaffold(pr * BT_ZOOM) / BT_ZOOM * 0.30;
}

// Material-only begin
// Scaffold coordinates, before the procedural bones are constructed.
vec3 bt_materialPos(vec3 p){
  float rad = length(p.xy) + 1e-4;
  vec2 rdir = p.xy / rad;
  vec3 pr = p;
  pr.xy += rdir * sin(rad*2.0 - p.z*0.10) * 0.55 * (uRadial / 100.0);
  pr.xy += rdir * rad * 0.14 * (uFlare / 100.0);
  p = pr * BT_ZOOM;
  vec3 w = p;
  w.y -= abs(sin(p.x / 10.0 * 3.14159265)) * 6.5 * (uWarp / 100.0);
  w.y -= sin(p.z*0.10 + 0.5) * 2.2 * (uUndul / 100.0);
  w.x += (cos(p.z*0.08) * 2.0 + sin(p.y*0.06)*1.2) * (uUndul / 100.0);
  float tw = p.z*0.05 + sin(p.z*0.022)*0.6 + radians(uAngle);
  float c = cos(tw), s = sin(tw);
  w.xy = mat2(c, -s, s, c) * w.xy;
  w.z += cos(p.y*0.30) * 0.4;
  return w;
}
// Material-only end
// 石膏/骨のマット表面 — オフホワイトのベース + fbm による汚れ・シミ
vec3 bt_surface_color(vec3 p){
  // ベース: 石膏のオフホワイト(ごく僅かに暖色)
  vec3 base = vec3(0.84, 0.82, 0.78) * uBoneColor;

  // 大きな汚れムラ(経年の黄ばみ/グレーのシミ)
  float stain = bt_fbm(p * (0.45 * (uStainScale / 100.0)));
  vec3 stainCol = vec3(0.58, 0.54, 0.47) * uStainColor;          // くすんだ土色
  base = mix(base, stainCol, smoothstep(0.45, 0.85, stain) * (0.45 * (uStainAmt / 100.0)));

  // 細かな粒状の汚れ/孔(石膏の質感)
  float grain = bt_vnoise(p * 4.0);
  if(uGrainAmt != 100.0){ float gk = uGrainAmt / 100.0; base *= mix(1.0 - 0.10 * gk, 1.0 + 0.04 * gk, grain); }
  else base *= mix(0.90, 1.04, grain);

  // ごく細かいスペックル
  base += (bt_vnoise(p * 9.0) - 0.5) * (0.03 * (uSpeckleAmt / 100.0));

  return clamp(base, 0.0, 1.0);
}

float bt_shortestDistance(vec3 eye, vec3 dir, float start, float end){
  float depth = start;
  // 上限は uniform 依存にする (定数だと ANGLE がループを完全展開して重くなる)
  int steps = int(min(uSteps, resolution.x));
  for(int i = 0; i < steps; i++){
    float d = bt_sceneSDF(eye + depth * dir);
    if(d < 0.003 * (1.0 + depth * 0.12)){
      return depth;
    }
    depth += d * 0.72;         // 少し大きめに進めてステップ数を削る
    if(depth >= end) return end;
  }
  return end;
}

vec3 bt_rayDirection(float fovDeg, vec2 sz, vec2 fragCoord){
  vec2 xy = fragCoord - sz/2.0;
  float z = sz.y / tan(radians(fovDeg) / 2.0);
  return normalize(vec3(xy, -z));
}

// 法線(tetrahedron 技法 = 4 回評価。中心差分の 6 回より軽い。
//   3 タップ前方差分も試したが ANGLE では分岐が入って逆に遅く、見た目も変わるため採用せず)
vec3 bt_estimateNormal(vec3 p){
  const vec2 k = vec2(1.0, -1.0);
  const float h = BT_EPSILON;
  return normalize(
    k.xyy * bt_sceneSDF(p + k.xyy*h) +
    k.yyx * bt_sceneSDF(p + k.yyx*h) +
    k.yxy * bt_sceneSDF(p + k.yxy*h) +
    k.xxx * bt_sceneSDF(p + k.xxx*h));
}

// === エナメル質骨ライティング(eye 位置光源 + 多灯スペキュラ + 微 SSS) ===
vec3 bt_phongIllumination(vec3 ka, vec3 p, vec3 eye, vec3 rd){
  vec3 n = bt_estimateNormal(p);
  vec3 V = -rd;

  // 主光源 1: カメラ位置(基本)
  vec3 L1 = normalize(eye - p);
  // 主光源 2: 上方(エナメル質ハイライト)
  vec3 L2 = normalize(vec3(0.4, 1.0, 0.3));
  if(uLightAz != 0.0 || uLightElev != 100.0){
    float la = radians(uLightAz), lc = cos(la), ls = sin(la);
    vec3 lv = vec3(0.4, 1.0 * (uLightElev / 100.0), 0.3);
    L2 = normalize(vec3(lc * lv.x - ls * lv.z, lv.y, ls * lv.x + lc * lv.z));
  }
  // フィル光源: 下方(柔らかい裏側)
  vec3 Lf = normalize(vec3(-0.3, -0.5, 0.2));

  float ndl1 = max(dot(n, L1), 0.0);
  float ndl2 = max(dot(n, L2), 0.0);
  float ndlf = max(dot(n, Lf), 0.0) * 0.45;

  // マットなスペキュラ(極めて控えめ。骨/象牙はほぼ無艶に近い)
  vec3 h1 = normalize(L1 + V);
  vec3 h2 = normalize(L2 + V);
  float spec1 = pow(max(dot(n, h1), 0.0), 20.0);     // 広く弱いハイライト
  float spec2 = pow(max(dot(n, h2), 0.0), 30.0);

  // 微 SSS(モノクロ寄り、ごく薄く)
  float sss = pow(1.0 - max(dot(n, L1), 0.0), 2.5)
            * pow(max(dot(rd, L1), 0.0), 1.2);
  vec3 sssCol = vec3(0.85) * sss * 0.20;

  // 縁の微フレネル
  float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);

  // 光量を正規化して白飛びを防ぐ(diffuse 寄与の合計を ~1 に収める)
  vec3 ambient = ka * (0.20 * (uAmbientBone / 100.0));
  vec3 diff = ka * (ndl1 * (0.52 * (uEyeLight / 100.0))
                  + ndl2 * (0.26 * (uTopLight / 100.0))
                  + ndlf * (0.14 * (uFillLight / 100.0)));
  vec3 col = ambient + diff
           + spec1 * uSpecColor * (0.05 * (uSpecAmt / 100.0))
           + spec2 * uSpecColor * (0.06 * (uSpecAmt / 100.0))
           + fres  * vec3(0.90) * (0.06 * (uRimAmt / 100.0))
           + sssCol * 0.6;
  // Material-only begin
  if(uMat > 0.0 && uMatAmt > 0.0){
    vec3 mp = bt_materialPos(p);
    vec3 e = vec3(0.0001, 0.0, 0.0);
    mat3 nm = transpose(mat3(bt_materialPos(p + e.xyy) - bt_materialPos(p - e.xyy),
                             bt_materialPos(p + e.yxy) - bt_materialPos(p - e.yxy),
                             bt_materialPos(p + e.yyx) - bt_materialPos(p - e.yyx))) / 0.0002;
    // At a folded/singular warp, retain a finite world-space pattern frame.
    if(abs(determinant(nm)) < 0.0001){ mp = p * BT_ZOOM; nm = mat3(BT_ZOOM); }
    col = vjMaterial(col, mp, n, V, normalize(inverse(nm)*n), nm);
  }
  // Material-only end
  return col;
}

mat3 bt_viewMatrix(vec3 eye, vec3 center, vec3 up){
  vec3 f = normalize(center - eye);
  vec3 s = normalize(cross(f, up));
  vec3 u = cross(s, f);
  return mat3(s, u, -f);
}

vec3 bg_bonetunnel(vec2 fc){
  // BT_VIEWZOOM で 2D 拡大(画面中心を拡大)。bgZoom はアプリのズームツール。
  vec2 I = (fc - resolution*0.5) / max(bgZoom * BT_VIEWZOOM, 0.001) + resolution*0.5 + bgCamPx;

  // 引きの広い構図(FOV 広め)で、骨アーチ群が奥へ連なるのを見る
  if(uMirror != 0.0){ float axp = resolution.x * 0.5 * (2.0 - uMirror / 100.0); I.x = axp - abs(I.x - axp); }
  vec3 viewDir;
  if(uFov != 64.0) viewDir = bt_rayDirection(uFov, resolution.xy, I);
  else viewDir = bt_rayDirection(64.0, resolution.xy, I);
  if(uCamRoll != 0.0){ float rr = radians(uCamRoll), rc = cos(rr), rs = sin(rr); viewDir.xy = mat2(rc, rs, -rs, rc) * viewDir.xy; }

  // カメラは BT_ZOOM から自動導出(速度・振幅は 1/BT_ZOOM 比例)
  float zs = 1.0 / BT_ZOOM;
  float t1 = time * 1.7 * zs;
  vec3 eye = vec3(sin(t1*0.10)*3.2*zs*(uCamSway / 100.0), (1.6 + sin(t1*0.07)*2.4*(uCamBob / 100.0))*zs, t1) + vec3(uCamX, uCamY, 0.0) * zs;

  // 進行方向(+z)を見る + 微小ドリフト
  vec3 target = eye + vec3(sin(t1*0.06)*2.1*zs, 0.0, 1.0) + vec3(uLookYaw, uLookPitch, 0.0) / 200.0;
  mat3 viewToWorld = bt_viewMatrix(eye, target, vec3(0.0, 1.0, 0.0));
  vec3 worldDir = viewToWorld * viewDir;

  float dist = bt_shortestDistance(eye, worldDir, BT_MIN_DIST, BT_MAX_DIST);

  // 背景(非ヒット=空洞の奥)は透過で返す (Slot B では下が透け、3D FX には骨だけが乗る)。
  //   空洞の色は背景色 (uBgColor、既定 = 従来の霞の灰色 #383838) を entrypoint が敷く。真っ黒の空洞を避け奥行きを出す。
  if(dist > BT_MAX_DIST - BT_EPSILON){ bgAlpha = 0.0; return vec3(0.0); }
  vec3 p = eye + dist * worldDir;
  vjDepth = exp(-dist * 6.0);   // 深度 (トンネルの奥ほど 0)。当たる距離はほぼ 0〜0.25 なので、その幅で 1 → 0.2 ほどに広げる。折り系・3D FX が紙をこれで持ち上げる
  vec3 ka;
  if(uTexScale != 100.0) ka = bt_surface_color(p * 1.48 * BT_ZOOM * (uTexScale / 100.0));
  else ka = bt_surface_color(p * 1.48 * BT_ZOOM);   // テクスチャ周波数も BT_ZOOM 連動
  vec3 col = bt_phongIllumination(ka, p, eye, worldDir);
  // 大気遠近(短視程): 近距離から霞ませ中景を明るいグレーへ。フェードは短視程に合わせる。
  col = mix(col, vec3(0.62) * uHazeColor, smoothstep(1.0, 8.0, dist));
  if(uHazeBase != 0.0){ col = mix(col, vec3(0.62) * uHazeColor, uHazeBase / 100.0); }
  if(uVignette != 0.0){ col *= 1.0 - (uVignette / 100.0) * smoothstep(0.3, 1.1, length((fc - resolution * 0.5) / resolution.y * 2.0)); }
  if(uGrain != 0.0){ col += (fract(sin(dot(fc + time, vec2(12.9898, 78.233)))*43758.5453) - 0.5)*(uGrain / 100.0)*0.35; }
  return clamp(col, 0.0, 1.0);
}
