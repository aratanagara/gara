// =====================================================
// bg_flowingMetal
//   Source : Shadertoy "Flowing metal" https://www.shadertoy.com/view/wdcfzr
//   Author : jarble
//   3D レイマーチ。元は MAX_MARCHING_STEPS=500 で非常に重いので、フリーズ回避のため
//   ステップ数と最大距離を大幅に削減 (90 / 40)。マウス操作は省略し固定カメラ。
//   iTime,iResolution → time,resolution / bgZoom・bgCamPx でズーム/パン対応。
//   ヘルパは fm_ で名前空間化。
// =====================================================
// @material
const int   FM_STEPS = 56;     // 元 500 → 軽量化(さらに削減)
const float FM_MAXD  = 36.0;   // 元 10000 → 近景中心に短縮
const float FM_EPS   = 0.1;

// @param uTubeRadius 80..112 = 100.0 @desc 基本形のくびれ・管の太さ (%)
uniform float uTubeRadius; // 基本形のくびれ・管の太さ (%)
// 元の length 系 SDF (描画保証)。簡略化はフラクタル層の削減で行う。
float fm_sdf1(vec3 p){ return (length(abs(sin(p.yzx)) - abs(cos(p)))) - (uTubeRadius / 100.0); }
// @param uDetail 1..3 = 3.0 @desc フラクタル層の数 (四捨五入で整数)。下げると軽く、形が大きく滑らかになる
// @param uMoss   0..200 = 100.0 @desc 苔・土のパッチの広さ (%)。土のパッチにも連動
// @param uBump   0..300 = 100.0 @desc 表面のボコボコの凹凸の強さ (%)
// @param uGlow   0..300 = 100.0 @desc ハイライト・縁のリム光・フレネルをまとめた光の強さ (%)
// @param uMotion 0..300 = 100.0 @desc 苔・土のうごめきの振幅 (%)
// @param uSteps 20..56 = 56.0 @desc レイマーチのステップ数。下げると軽く、遠景や細部が欠ける
// @param uPatternScale 96..130 = 100.0 @desc 構造全体の繰り返しの大きさ (%)
// @param uInflate 0..160 = 100.0 @desc 構造の膨らみ・肉付き (%)
// @param uFoldWarp 80..130 = 100.0 @desc 層ごとの折れ曲がりの強さ (%)
// @param uLayerRatio 85..125 = 100.0 @desc 層ごとの細かさの比 (%)。上げるほど上の層が急に細かくなる
// @param uSlide -100..100 = 0.0 @desc 構造を横 (X) へずらす量。別の部分が見える
// @param uDirt 0..300 = 100.0 @desc 土のパッチの広さ (%)
// @param uLumpScale 50..200 = 100.0 @desc 大きな隆起の大きさ (%)。大きいほど細かい
// @param uGrainScale 50..200 = 100.0 @desc 細かなザラつきの大きさ (%)。大きいほど細かい
// @param uCamDist 60..150 = 100.0 @desc カメラの公転半径 (%)
// @param uCamBob 0..250 = 100.0 @desc カメラの上下動の幅 (%)
// @param uFov 60..160 = 100.0 @desc 画角 (%)。上げると広角、下げると望遠
// @param uLightAzimuth -180..180 = 0 @desc 光源の方位 (度)。陰影・ドロップシャドウ・ハイライトの向きが回る
// @param uSpecSharp 30..300 = 100 @desc 鏡面ハイライトの鋭さ (%)
// @param uFresnel 0..300 = 100 @desc 縁の白っぽい反射 (フレネル) の強さ (%)
// @param uShadowDark 0..400 = 100 @desc パッチのドロップシャドウの濃さ (%)
// @param uShadowLength 25..400 = 100 @desc パッチのドロップシャドウの長さ (%)
// @param uPatchEdge 20..300 = 100 @desc 苔・土のパッチの縁のぼかし幅 (%)。小さいとくっきり
// @param uChromeBias 50..200 = 100 @desc クロームの反射グラデの偏り (%)。上げると暗部が広がる
// @param uDepthFade 0..100 = 0 @desc 遠くが暗く沈む量 (%)
// @param uCamRoll -60..60 = 0 @desc カメラの傾き (度)。画面が傾く
// @param uOrbitOffset -180..180 = 0 @desc カメラの公転位置のずらし (度)。別の側から見る
// @param uCamLift -100..100 = 0 @desc カメラを持ち上げる量 (%)。俯瞰の度合い
// @param uVignette 0..150 = 0 @desc 画面の周辺を暗くする量 (%)
// @param uMetalTint color = #ffffff @desc 金属面の色味。掛け算のティント
// @param uMossTint color = #ffffff @desc 苔の色味。掛け算のティント
// @param uDirtTint color = #ffffff @desc 土の色味。掛け算のティント
// @param uRimTint color = #ffffff @desc パッチの縁のリム光の色味。掛け算のティント
uniform float uDetail; // フラクタル層の数 (下げると軽く、形が大きく滑らかになる)
uniform float uMoss; // 苔・土のパッチの広さ (%)
uniform float uBump; // ボコボコの凹凸の強さ (%)
uniform float uGlow; // ハイライト・縁の光 (%)
uniform float uMotion; // 苔のうごめきの振幅 (%)
uniform float uSteps; // レイマーチのステップ数 (下げると軽く、遠景や細部が欠ける)
uniform float uPatternScale; // 構造全体の繰り返しの大きさ (%)
uniform float uInflate; // 構造の膨らみ・肉付き (%)
uniform float uFoldWarp; // 層ごとの折れ曲がりの強さ (%)
uniform float uLayerRatio; // 層ごとの細かさの比 (%)
uniform float uSlide; // 構造を横へずらす量。別の部分が見える
uniform float uDirt; // 土のパッチの広さ (%)
uniform float uLumpScale; // 大きな隆起の大きさ (%)
uniform float uGrainScale; // 細かなザラつきの大きさ (%)
uniform float uCamDist; // カメラの公転半径 (%)
uniform float uCamBob; // カメラの上下動の幅 (%)
uniform float uFov; // 画角 (%)
uniform float uLightAzimuth; // 光源の方位 (度)。陰影・ドロップシャドウ・ハイライトの向きが回る
uniform float uSpecSharp; // 鏡面ハイライトの鋭さ (%)
uniform float uFresnel; // 縁の白っぽい反射 (フレネル) の強さ (%)
uniform float uShadowLength; // パッチのドロップシャドウの長さ (%)
uniform float uShadowDark; // パッチのドロップシャドウの濃さ (%)
uniform float uPatchEdge; // 苔・土のパッチの縁のぼかし幅 (%)。小さいとくっきり
uniform float uChromeBias; // クロームの反射グラデの偏り (%)。上げると暗部が広がる
uniform float uDepthFade; // 遠くが暗く沈む量 (%)
uniform float uCamRoll; // カメラの傾き (度)
uniform float uOrbitOffset; // カメラの公転位置のずらし (度)。別の側から見る
uniform float uCamLift; // カメラを持ち上げる量 (%)。俯瞰の度合い
uniform float uVignette; // 画面の周辺を暗くする量 (%)
uniform vec3 uMetalTint; // 金属面にかけるティント。既定は白で変化なし
uniform vec3 uMossTint; // 苔にかけるティント。既定は白で変化なし
uniform vec3 uDirtTint; // 土にかけるティント。既定は白で変化なし
uniform vec3 uRimTint; // パッチの縁のリム光にかけるティント。既定は白で変化なし

float fm_sdf(vec3 p){
  float result = 0.0;
  p.x += 40.0;
  if(uSlide != 0.0) p.x += uSlide;
  p /= 8.0 * (uPatternScale / 100.0);
  // フラクタル層を 4→3 に削減 (高周波のギザギザを減らして大きめの形に)。
  float i = 1.0;
  for(int k = 0; k < 3; k++){
    if(k >= int(uDetail + 0.5)) break;
    float i1 = i*i;
    float i1w = i1 * (uFoldWarp / 100.0);
    float i2 = i1*5.0;
    float tt = time * 0.45;   // うねうね(時間アニメ)を遅く
    p += (sin((p.yzx + tt/i2)/i1) + cos((p.yzx + tt/i2)/i1)) * i1w;
    result += fm_sdf1(p*i1)/i1;
    i *= -2.0 * (uLayerRatio / 100.0);
  }
  return -(result - 0.1 * (uInflate / 100.0)) * 2.0;
}
vec3 fm_surfaceColor(vec3 p3){
  p3 = vec3(fm_sdf(p3/7.0), fm_sdf(p3/11.0), fm_sdf(p3/13.0));
  return sin((p3 + .2)/p3.zyx) / 2.0;
}
float fm_march(vec3 eye, vec3 rd, float start, float end){
  float depth = start;
  for(int i = 0; i < FM_STEPS; i++){
    if(i >= int(uSteps + 0.5)) break;
    float dist = fm_sdf(eye + depth*rd);
    if(dist < FM_EPS) return depth;
    depth += dist;
    if(depth >= end) return end;
  }
  return end;
}
vec3 fm_normal(vec3 p){
  // SDF 本来の法線をそのまま使用(軸並び sin 擾乱=縞模様の原因は廃止)。
  return normalize(vec3(
    fm_sdf(vec3(p.x+FM_EPS, p.y, p.z)) - fm_sdf(vec3(p.x-FM_EPS, p.y, p.z)),
    fm_sdf(vec3(p.x, p.y+FM_EPS, p.z)) - fm_sdf(vec3(p.x, p.y-FM_EPS, p.z)),
    fm_sdf(vec3(p.x, p.y, p.z+FM_EPS)) - fm_sdf(vec3(p.x, p.y, p.z-FM_EPS))));
}
vec3 fm_phongLight(vec3 kd, vec3 ks, float alpha, vec3 p, vec3 eye, vec3 lp, vec3 li){
  vec3 N = fm_normal(p);
  vec3 L = normalize(lp - p);
  vec3 V = normalize(eye - p);
  vec3 R = normalize(reflect(-L, N));
  float dotLN = dot(L, N), dotRV = dot(R, V);
  if(dotLN < 0.0) return vec3(0.0);
  if(dotRV < 0.0) return li * (kd*dotLN);
  return li * (kd*dotLN + ks*pow(dotRV, alpha));
}
vec3 fm_phong(vec3 ka, vec3 kd, vec3 ks, float alpha, vec3 p, vec3 eye){
  vec3 color = 0.5*vec3(1.0)*ka;
  color += fm_phongLight(kd, ks, alpha, p, eye, vec3(4.0, 2.0, 4.0), vec3(0.4));
  color += fm_phongLight(kd, ks, alpha, p, eye, vec3(2.0*sin(0.37), 2.0*cos(0.37), 2.0), vec3(0.4));
  return color;
}
mat3 fm_view(vec3 eye, vec3 center, vec3 up){
  vec3 f = normalize(center - eye);
  vec3 s = normalize(cross(f, up));
  vec3 u = cross(s, f);
  return mat3(s, u, -f);
}
// 有機的な値ノイズ(グリッドにならない)。苔のまだら用。
float fm_h(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
float fm_noise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(mix(fm_h(i+vec3(0,0,0)), fm_h(i+vec3(1,0,0)), f.x),
                 mix(fm_h(i+vec3(0,1,0)), fm_h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(fm_h(i+vec3(0,0,1)), fm_h(i+vec3(1,0,1)), f.x),
                 mix(fm_h(i+vec3(0,1,1)), fm_h(i+vec3(1,1,1)), f.x), f.y), f.z);
}
float fm_fbm(vec3 p){ return 0.5*fm_noise(p) + 0.25*fm_noise(p*2.03) + 0.125*fm_noise(p*4.07); }
// SDF をサンプルした「表面と一緒に流れる」低周波スカラ。苔/土のパッチ駆動に使う。
float fm_flow(vec3 q){ return sin(fm_sdf(q * 0.85) * 1.2 + 1.3) * 0.5 + 0.5; }
vec3 fm_ry(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); }
// カメラの基準: 目の位置 eye・ビュー→ワールドの回転 v2w・焦点距離 zf (画素)。岩のメッシュ化 (3D FX) も同じカメラを使う
void fm_camBasis(out vec3 eye, out mat3 v2w, out float zf){
  float tnH = tan(radians(45.0)/2.0);
  if(uFov != 100.0) tnH = tan(radians(45.0 * (uFov / 100.0))/2.0);
  zf = resolution.y / tnH;
  // カメラの公転 (原点を中心に周回 + ゆるい上下動)。半径は十分大きく取り内部に入らない。
  float ct = time * 0.12;
  eye = vec3(cos(ct)*(3.2 * (uCamDist / 100.0)), sin(ct*0.5)*(1.4 * (uCamBob / 100.0)), sin(ct)*(3.2 * (uCamDist / 100.0)));
  if(uOrbitOffset != 0.0){ eye = fm_ry(eye, radians(uOrbitOffset)); }
  if(uCamLift != 0.0){ eye.y += uCamLift / 100.0 * 3.0; }
  v2w = fm_view(eye, vec3(0.0), vec3(0.0, 1.0, 0.0));
}
// カメラ: 画面の点 fc (画素) から、目の位置 eye と光線の向き wd (ワールド) を求める
void fm_cam(vec2 fc, out vec3 eye, out vec3 wd){
  vec2 I  = (fc - resolution*0.5) / max(bgZoom, 0.001) + resolution*0.5 + bgCamPx;
  vec2 xy = I - resolution/2.0;
  if(uCamRoll != 0.0){ float rl = radians(uCamRoll); float rc = cos(rl), rs = sin(rl); xy = mat2(rc, -rs, rs, rc) * xy; }
  mat3 v2w; float zf;
  fm_camBasis(eye, v2w, zf);
  wd = v2w * normalize(vec3(xy, -zf));
}
vec3 fm_shade(vec3 p, vec3 n, vec3 wd, float dist, vec2 fc);
vec3 bg_flowingMetal(vec2 fc){
  vec3 eye, wd;
  fm_cam(fc, eye, wd);
  float dist = fm_march(eye, wd, 0.0, FM_MAXD);
  if(dist > FM_MAXD - FM_EPS){
    bgAlpha = 0.0;   // 背景(ミス)は Slot B で透過(黒キーではなく元から透明)
    return vec3(0.0);
  }
  vec3 p  = eye + dist*wd;
  // === 固有色のある金属(色付きクローム) ===
  vec3 n = fm_normal(p);
  // 深度 (近いほど 1)。折り系・3D FX が紙をこれで持ち上げる。距離に、面の向き (正面ほど手前 = 塊の丸み) と細かい凹凸を足して、岩のような量感を出す
  vjDepth = clamp(exp(-dist * 0.15) * 0.72 + 0.24 * sqrt(clamp(dot(n, -wd), 0.0, 1.0)) + 0.08 * (fm_fbm(p * 5.0) - 0.5), 0.0, 1.0);
  bgAlpha = 1.0;                              // 金属表面はヒット=不透明
  return fm_shade(p, n, wd, dist, fc);
}
// 表面の色: 当たった点 p・法線 n・光線の向き wd・目からの距離 dist・画面の点 fc (周辺減光用) から。岩のメッシュ化 (3D FX) も同じ色付けを使う
vec3 fm_shade(vec3 p, vec3 n, vec3 wd, float dist, vec2 fc){
  vec3 refl = reflect(wd, n);
  // クローム反射: なめらかなフルレンジのグラデで階調を増やす(2値潰しを回避)。
  float t = clamp(0.5 + 0.5*refl.y, 0.0, 1.0);
  float tb = pow(t, 0.8);
  if(uChromeBias != 100.0){ tb = pow(t, 0.8 * (uChromeBias / 100.0)); }
  vec3 silver = mix(vec3(0.05, 0.055, 0.07), vec3(0.62, 0.65, 0.72), tb);
  silver += smoothstep(0.5, 0.9, t) * vec3(0.12);   // ソフトな明るい帯
  silver += pow(t, 6.0) * vec3(0.14);               // 天頂のグロー
  // 苔のうごめき: SDF同期(p)に加え、時間で蠢く有機的ワープを足した苔用座標 pm。
  vec3 wig = vec3(fm_fbm(p*1.3 + vec3(time*0.30, 0.0, 0.0)),
                  fm_fbm(p*1.3 + vec3(0.0, time*0.24, 11.0)),
                  fm_fbm(p*1.3 + vec3(23.0, 0.0, -time*0.27))) - 0.5;
  vec3 pm = p + wig * 0.8 * (uMotion / 100.0);

  // 苔色(茶 → 緑 → ライム)を表面構造にマップ。
  vec3 sc = fm_surfaceColor(pm);
  float m = clamp(dot(sc, vec3(0.5)) + 0.5, 0.0, 1.0);
  vec3 brown = vec3(0.20, 0.13, 0.05);
  vec3 green = vec3(0.13, 0.28, 0.08);
  vec3 lime  = vec3(0.42, 0.60, 0.16);
  vec3 moss  = (m < 0.5) ? mix(brown, green, m*2.0) : mix(green, lime, (m - 0.5)*2.0);
  vec3 dirt  = vec3(0.32, 0.22, 0.11);
  vec3 fmL = normalize(vec3(0.4, 0.7, 0.5));
  vec3 fmS1 = normalize(vec3(0.5, 0.7, 0.4));
  vec3 fmS2 = normalize(vec3(-0.4, 0.6, 0.5));
  if(uLightAzimuth != 0.0){ float la = radians(uLightAzimuth); fmL = fm_ry(fmL, la); fmS1 = fm_ry(fmS1, la); fmS2 = fm_ry(fmS2, la); }
  // ボコボコ・隆起: 大きな隆起(lump) + 細かいザラつき(gr)、ノイズ勾配で強いバンプ陰影。
  float lump = fm_fbm(pm*(4.0 * (uLumpScale / 100.0)));
  float gs = 10.0 * (uGrainScale / 100.0);
  float gr   = fm_fbm(pm*gs)*0.55 + fm_fbm(pm*(26.0 * (uGrainScale / 100.0)))*0.45;
  float bE = 0.025, b0 = fm_fbm(pm*gs);
  vec3 grad3 = (vec3(fm_fbm(pm*gs+vec3(bE,0,0)), fm_fbm(pm*gs+vec3(0,bE,0)), fm_fbm(pm*gs+vec3(0,0,bE))) - b0) / bE;
  vec3 bn = normalize(n + grad3 * 1.6 * (uBump / 100.0));                  // 強いバンプ=ボコボコ
  float bdiff = clamp(dot(bn, fmL), 0.0, 1.0);
  float bsh = 0.16 + 1.10 * bdiff;                       // 強コントラストの凹凸陰影
  float ao  = 0.50 + 0.60 * smoothstep(0.25, 0.78, lump); // 谷を暗く=隆起感(AO)
  // 反射は使わずマット拡散(=表面に貼り付いた質感)。金属の反射模様を拾わない。
  moss = moss * (0.6 + 1.3*gr) * bsh * ao;
  dirt = dirt * (0.55 + 1.4*gr) * bsh * ao;
  moss *= uMossTint;
  dirt *= uDirtTint;

  // パッチマスクは SDF同期 + うごめき座標 pm で駆動 → 苔/土が表面と動きつつ蠢く。
  float mcS = 0.5 * (uMoss / 100.0 - 1.0);
  float mcA = 0.74 - mcS;
  float mcB = 0.86 - mcS;
  if(uPatchEdge != 100.0){ mcB = mcA + 0.12 * (uPatchEdge / 100.0); }
  float mossMask = smoothstep(mcA, mcB, fm_flow(pm));
  float mdS = mcS + 0.5 * (uDirt / 100.0 - 1.0);
  float dA = 0.74 - mdS, dB = 0.86 - mdS;
  if(uPatchEdge != 100.0){ dB = dA + 0.12 * (uPatchEdge / 100.0); }
  float dirtMask = smoothstep(dA, dB, fm_flow(pm + 40.0)) * (1.0 - mossMask*0.8);

  // 金属(クローム)ベースに、苔・土をマットで「置換」合成(乗算しない=反射しない)。
  vec3 col = silver * uMetalTint;
  col = mix(col, moss, mossMask);
  col = mix(col, dirt, dirtMask);
  float matte = max(mossMask, dirtMask);

  // 隆起感: パッチの光源側にドロップシャドウ + 縁のリム光彩。
  vec3 sOff = fmL * (0.25 * (uShadowLength / 100.0));     // 光源方向へオフセット
  float mossL = smoothstep(mcA, mcB, fm_flow(pm + sOff));
  float dirtL = smoothstep(dA, dB, fm_flow(pm + sOff + 40.0)) * (1.0 - mossL*0.8);
  float matteL = max(mossL, dirtL);
  float drop = clamp(matteL - matte, 0.0, 1.0);          // 隣(光源側)がパッチで自分は金属=影
  col *= max(1.0 - drop * 0.55 * (uShadowDark / 100.0), 0.0);                              // ドロップシャドウ
  float rim = matte * (1.0 - matte) * 4.0;               // パッチ境界
  col += rim * vec3(0.7, 0.8, 0.55) * 0.22 * (uGlow / 100.0) * uRimTint;              // 縁のリム光彩(隆起の照り)

  float spec = pow(clamp(dot(refl, fmS1), 0.0, 1.0), 60.0)
             + pow(clamp(dot(refl, fmS2), 0.0, 1.0), 40.0);
  if(uSpecSharp != 100.0){ spec = pow(clamp(dot(refl, fmS1), 0.0, 1.0), 60.0 * (uSpecSharp / 100.0)) + pow(clamp(dot(refl, fmS2), 0.0, 1.0), 40.0 * (uSpecSharp / 100.0)); }
  col += spec * (1.0 - 0.85*matte) * vec3(1.0) * 0.55 * (uGlow / 100.0);
  float fres = pow(1.0 - clamp(abs(dot(n, wd)), 0.0, 1.0), 4.0);
  col += fres * (1.0 - 0.6*matte) * vec3(0.8, 0.85, 0.95) * 0.22 * (uGlow / 100.0) * (uFresnel / 100.0);
  if(uMat > 0.0 && uMatAmt > 0.0){
    // Object-domain origin/scale from fm_sdf; camera orbit never enters this frame.
    float matScale = 8.0 * (uPatternScale / 100.0);
    vec3 lp = (p + vec3(40.0 + uSlide, 0.0, 0.0)) / matScale;
    col = vjMaterial(col, lp, n, -wd, n, mat3(1.0 / matScale));
  }
  if(uDepthFade != 0.0){ col *= exp(-dist * 0.06 * uDepthFade / 100.0); }
  if(uVignette != 0.0){ vec2 vq = (fc - 0.5 * resolution.xy) / resolution.y; col *= 1.0 - clamp(uVignette / 100.0, 0.0, 1.5) * smoothstep(0.25, 0.95, length(vq)); }
  return clamp(col, 0.0, 1.0);
}
