// Shadertoy sXBGDV "crystal path" — IFS raymarcher with reflections。
// Source : https://www.shadertoy.com/view/sXBGDV
// 元は Buffer A + 5x5 bloom の 2 パス構成。bloom はポストFX側に任せ、
// Buffer A 相当をそのまま 1 パスで描画する。
// @material
vec3 cpIfsColor, cpRo, cpColor;
float cpSides;
float cpTriRot;   // セルごとのチューブ断面 (三角形) のランダム回転
float cpCov;      // Slot B 透過用カバレッジ (ヒット=1 / 背景=0)

mat2 cpRot(float a){ return mat2(cos(a),-sin(a),sin(a),cos(a)); }

#define CP_PHI 1.61803398874989

// @param uThick 30..250 = 100.0 @desc 壁厚 (メッシュの線の太さ) (%)
// @param uSpacing 70..250 = 100.0 @desc オブジェクトのセル間隔 (%)。大きいほど疎になる
// @param uTwist 60..150 = 100.0 @desc ねじれの強さ (%)
// @param uGlow 0..250 = 100.0 @desc 鏡面ハイライトとグレアの強さ (%)
// @param uDepth 50..300 = 100.0 @desc 遠方フォグの距離 (%)。大きいほど奥まで見える
// @param uSize 50..150 = 100.0 @desc 要素ひとつの大きさ (%)。配置は変えない
// @param uAngle -180..180 = 0.0 @desc 各セルの向きを固定角でずらす (度)
// @param uSteps 30..40 = 40.0 @desc レイマーチの反復回数。下げると軽いが遠景や細部が欠ける
// @param uSides 3..8 = 3.0 @desc チューブ断面の角数。3 = 三角形 / 4 = 四角形 / 以降 8 まで (四捨五入で整数)
// @param uTubeRadius 40..200 = 100.0 @desc チューブ断面の半径 (%)
// @param uTubeNeck 30..300 = 100.0 @desc 中央から端へ細くなる区間の長さ (%)
// @param uFoldClamp 60..130 = 100.0 @desc 折り返しの境界の位置 (%)
// @param uInvScale 70..115 = 100.0 @desc 反転写像の拡大率 (%)
// @param uInvMin 30..150 = 100.0 @desc 反転写像の最小半径 (%)。下げると中心が強く跳ね返る
// @param uRimWidth 40..250 = 100.0 @desc 縁の光の幅 (%)。下げると縁だけが細く光る
// @param uShade 0..250 = 100.0 @desc 面ごとの陰影の深さ (%)
// @param uLightAzimuth -180..180 = 0 @desc 光源の方位 (度)
// @param uLightElev -60..60 = 0 @desc 光源の仰角 (度)。負で下から照らす
// @param uSpecSharp 20..500 = 100 @desc 鏡面ハイライトの芯の鋭さ (%)
// @param uGlareSpread 20..400 = 100 @desc 広いグレアの広がり (%)。下げると広く、上げると締まる
// @param uAccentAmount 0..600 = 100 @desc 縁に乗るマゼンタの差し色の量 (%)
// @param uPalShift -50..50 = 0 @desc パレット位相のずらし (%)。銀・青・マゼンタの出る面が入れ替わる
// @param uPalRange 0..200 = 100 @desc 面ごとの色の振れ幅 (%)。下げると単色寄り
// @param uBlueBand 40..250 = 100 @desc 群青の帯の幅 (%)
// @param uMagentaBand 40..250 = 100 @desc マゼンタの帯の幅 (%)
// @param uHitOpacity 40..130 = 100 @desc 面の乗り方 (%)。下げると背景が透け、重なりが薄い
// @param uFogStart 20..300 = 100 @desc 霧が効き始める近さ (%)。上げると手前から霞む
// @param uReflectFade 60..130 = 100 @desc 反射のたびに暗くなる度合い (%)。下げると写り込みが暗い
// @param uOrbitRadius 70..130 = 100 @desc カメラの公転半径 (%)
// @param uCamRoll -180..180 = 0 @desc カメラのロール (度)。画面が傾く
// @param uCamPitch -40..40 = 0 @desc カメラの俯仰 (度)
// @param uFocalScale 60..160 = 100 @desc 画角の絞り (%)。上げるとズームイン
// @param uSilverColor color = #ffffff @desc 銀の地色。掛け算のティント
// @param uBlueColor color = #ffffff @desc 群青の色。掛け算のティント
// @param uMagentaColor color = #ffffff @desc マゼンタの色。掛け算のティント
// @param uSpecColor color = #ffffff @desc ハイライトの色。掛け算のティント
// @param uReflectColor color = #ffffff @desc 反射ごとに乗る色。掛け算のティント
uniform float uThick;   // 壁厚 (メッシュの線の太さ) (%)
uniform float uSpacing;   // オブジェクトのセル間隔 (%)
uniform float uTwist;   // ねじれの強さ (%)
uniform float uGlow;   // 鏡面ハイライトの強さ (%)
uniform float uDepth;   // 遠方フォグの距離 (%)
uniform float uSize;   // 要素ひとつの大きさ (%。配置は変えない)
uniform float uAngle;   // 向き (度。固定角でずらす)
uniform float uSteps;   // レイマーチの反復回数 (下げると軽いが、遠景や細部が欠ける)
uniform float uSides;   // チューブ断面の角数 (3 = 三角形)
uniform float uTubeRadius;   // チューブ断面の半径 (%)
uniform float uTubeNeck;   // 中央から端へ細くなる区間の長さ (%)
uniform float uFoldClamp;   // 折り返しの境界の位置 (%)
uniform float uInvScale;   // 反転写像の拡大率 (%)
uniform float uInvMin;   // 反転写像の最小半径 (%)。下げると中心が強く跳ね返る
uniform float uRimWidth;   // 縁の光の幅 (%)。下げると縁だけが細く光る
uniform float uShade;   // 面ごとの陰影の深さ (%)
uniform float uLightAzimuth; // 光源の方位 (度)
uniform float uLightElev; // 光源の仰角 (度)。負で下から照らす
uniform float uSpecSharp; // 鏡面ハイライトの芯の鋭さ (%)
uniform float uGlareSpread; // 広いグレアの広がり (%)。下げると広く、上げると締まる
uniform float uAccentAmount; // 縁のマゼンタの差し色の量 (%)
uniform float uPalShift; // パレット位相のずらし (%)。銀・青・マゼンタの出る面が入れ替わる
uniform float uPalRange; // 面ごとの色の振れ幅 (%)。下げると単色寄り
uniform float uBlueBand; // 群青の帯の幅 (%)
uniform float uMagentaBand; // マゼンタの帯の幅 (%)
uniform float uHitOpacity; // 面の乗り方 (%)。下げると背景が透け重なりが薄い
uniform float uFogStart; // 霧が効き始める近さ (%)。上げると手前から霞む
uniform float uReflectFade; // 反射のたびに暗くなる度合い (%)。下げると写り込みが暗い
uniform float uOrbitRadius; // カメラ公転半径 (%)
uniform float uCamRoll; // カメラのロール (度)
uniform float uCamPitch; // カメラの俯仰 (度)
uniform float uFocalScale; // 画角の絞り (%)。上げるとズームイン
uniform vec3 uSilverColor; // 銀の地色の掛け合わせ
uniform vec3 uBlueColor; // 群青の掛け合わせ
uniform vec3 uMagentaColor; // マゼンタの掛け合わせ
uniform vec3 uSpecColor; // ハイライトの色の掛け合わせ
uniform vec3 uReflectColor; // 反射ごとに乗る色の掛け合わせ

// メッシュ風: 中空のチューブ/リング構造にして粉状の点ではなく線/網に
//   abs(p)+offset で 8 octant に放射配置、abs(faceDist - r) で壁厚のあるシェルに
float cp_d12(vec3 p){
  vec3 a = vec3(0.0, CP_PHI - 1.0, CP_PHI);
  p = abs(p) - a;
  float y = abs(p.y);
  float rad = 0.13 * (uTubeRadius / 100.0) * (0.45 + 0.55*max(0.0, 1.0 - y*1.1*(100.0 / uTubeNeck)));
  float thick = 0.150 * (uThick / 100.0);        // 壁厚 (メッシュの線の太さ)
  // 断面を正三角形に: セルごとにランダム回転 (cpTriRot)
  vec2 q = p.xz;
  float ang = atan(q.x, q.y) + cpTriRot;
  float seg = 6.28318530718 / floor(uSides + 0.5);
  float faceDist = cos(floor(0.5 + ang/seg)*seg - ang) * length(q);
  return abs(faceDist - rad) - thick;
}

float cp_de(vec3 pos, float iters){
  float shell = length(pos-cpRo) - 0.01;
  vec3 tpos = pos;
  float dd = 8.5 * (uSpacing / 100.0);     // セル間隔 (大きいほどオブジェクトが疎に)
  vec3 id = round(tpos/dd);
  tpos.xz -= dd*id.xz;
  float h1 = fract(sin(dot(id, vec3(12.9898,78.233,37.719)))*43758.5453);
  float h2 = fract(sin(dot(id, vec3(39.346,11.135,83.155)))*24634.6345);
  cpSides = 3.0 + floor(h1*4.0);
  cpTriRot = h2 * 6.28318;   // 三角形断面のランダム回転
  tpos.xy *= cpRot(h1*6.28318 + radians(uAngle));
  tpos.yz *= cpRot(h2*6.28318);
  tpos.xz *= cpRot(2.2 * (uTwist / 100.0) * tpos.y);   // 強いねじれ
  vec4 p = vec4(tpos / (uSize / 100.0), 1.0);
  for(float i=0.0;i<iters;i++){
    float fcl = 0.9 * (uFoldClamp / 100.0);
    p.xz = clamp(p.xz, -fcl, fcl)*2.0 - p.xz;
    p = p*(2.7 * (uInvScale / 100.0))/clamp(dot(p.xyz,p.xyz), 0.6 * (uInvMin / 100.0), 3.0);
  }
  float fr = cp_d12(p.xzy) / p.w * (uSize / 100.0);
  cpIfsColor = vec3( log(p.w)*2.0 + 2.0*length(p.xz)*vec3(1.0,2.0,2.4) );
  return max(-shell, fr);
}

// Pre-IFS cell coordinates. Hold the cell ID fixed when differentiating the warp.
vec3 cp_materialPos(vec3 p, vec3 id){
  float dd = 8.5 * (uSpacing / 100.0);
  p.xz -= dd*id.xz;
  float h1 = fract(sin(dot(id, vec3(12.9898,78.233,37.719)))*43758.5453);
  float h2 = fract(sin(dot(id, vec3(39.346,11.135,83.155)))*24634.6345);
  p.xy *= cpRot(h1*6.28318 + radians(uAngle));
  p.yz *= cpRot(h2*6.28318);
  p.xz *= cpRot(2.2 * (uTwist / 100.0) * p.y);
  return p / (uSize / 100.0);
}

vec3 cp_abnormal(vec3 p, float iters){
  vec2 dx = vec2(1,-1);
  vec2 dp = 0.001*dx;
  return normalize(
      dx.xyy*cp_de(p+dp.xyy, iters)
    + dx.yyx*cp_de(p+dp.yyx, iters)
    + dx.yxy*cp_de(p+dp.yxy, iters)
    + dx.xxx*cp_de(p+dp.xxx, iters));
}

// シルバーグレー 70% を基調に、#3f00ff (群青) とマゼンタを差し色として使うパレット
//   ピークは狭く控えめ、見た目の大半がシルバー
vec3 cpPal(float t){
  t = fract(t);
  vec3 GRAY  = vec3(0.90, 0.92, 0.97);    // メタリックシルバー (高明度)
  vec3 BLUE  = vec3(0.122, 0.122, 1.0);   // #1f1fff
  vec3 MAG   = vec3(1.00, 0.15, 0.75);    // 鮮やかなマゼンタ
  if(uSilverColor != vec3(1.0)) GRAY *= uSilverColor;
  if(uBlueColor != vec3(1.0)) BLUE *= uBlueColor;
  if(uMagentaColor != vec3(1.0)) MAG *= uMagentaColor;
  vec3 base = GRAY;
  // 群青ピーク: 狭めて純度を上げる (中心 0.55、幅 ±0.10)
  float wB = smoothstep(0.10 * (uBlueBand / 100.0), 0.0, abs(t - 0.55));
  base = mix(base, BLUE, wB * 1.0);
  // マゼンタアクセント (中心 0.25、幅 ±0.05、純度高め)
  float wM = smoothstep(0.05 * (uMagentaBand / 100.0), 0.0, abs(t - 0.25));
  base = mix(base, MAG, wM * 1.0);
  return base;
}

void cp_march(vec3 ro, vec3 rd){
  // 背景は黒
  cpColor = vec3(0.0);
  cpCov = 0.0;
  float t = 0.0, numRF = 0.0;
  vec3 matPos, matNormal, matView;
  float matFog;
  // tint はほぼニュートラル (シルバー基調を維持)。反射のたびに僅かに青寄り
  vec3 tint = vec3(0.95, 0.96, 1.02);
  for(float i=0.0;i<40.0;i++){
    if(i >= floor(uSteps + 0.5)) break;
    vec3 p = ro + rd*t;
    float d = cp_de(p, 1.0);
    cpIfsColor = cos(cpIfsColor/3.0);
    cpIfsColor *= cpIfsColor;
    if(d < 1e-5){
      if(numRF > 1.0) break;
      if(numRF < 0.5) vjDepth = exp(-t * 0.5);   // 深度 (最初の命中面。近いほど 1)。折り系・3D FX が紙をこれで持ち上げる
      // パレットから色を取得 (cpIfsColor の輝度を位相に使う)
      float ph = 0.20 + 0.60 * (uPalRange / 100.0) * dot(cpIfsColor, vec3(0.299, 0.587, 0.114));
      if(uPalShift != 0.0) ph += uPalShift / 100.0;
      vec3 surf = cpPal(ph);
      vec3 nn = cp_abnormal(p, 1.0);
      vec3 ld = normalize(vec3(0.4, 0.7, -0.5));
      if(uLightAzimuth != 0.0 || uLightElev != 0.0){
        float la = radians(uLightAzimuth), le = radians(uLightElev);
        ld.xz = cpRot(la) * ld.xz;
        ld.yz = cpRot(le) * ld.yz;
      }
      float dif = 0.6 + 0.4 * (uShade / 100.0)*max(dot(nn, ld), 0.0);
      // メタリック: 金属らしい鋭い鏡面ハイライト (Blinn-Phong)。
      // 鋭いコア + 広いグレアの二段重ねでギラつきを強調。
      vec3 hlf = normalize(ld - rd);
      float ndh = max(dot(nn, hlf), 0.0);
      float spec  = (uSpecSharp == 100.0) ? pow(ndh, 120.0) : pow(ndh, 120.0 * (uSpecSharp / 100.0));   // 鋭いコア (ハイライトの芯)
      float glare = (uGlareSpread == 100.0) ? pow(ndh, 20.0) : pow(ndh, 20.0 * (uGlareSpread / 100.0));    // 広いグレア (周囲の滲み)
      surf += spec  * ((uSpecColor == vec3(1.0)) ? vec3(1.05, 1.08, 1.15) : vec3(1.05, 1.08, 1.15) * uSpecColor) * 1.6 * (uGlow / 100.0);
      surf += glare * vec3(0.85, 0.90, 1.02) * 0.7 * (uGlow / 100.0);
      // Fresnel: エッジを金属的に強く持ち上げ + マゼンタの差し色
      float fres = pow(1.0 - max(dot(nn, -rd), 0.0), 3.0 * (uRimWidth / 100.0));
      surf = surf * (1.0 + fres * 0.6) + vec3(0.06, 0.07, 0.10) * fres;
      surf = mix(surf, vec3(1.00, 0.20, 0.78), min(fres * 0.22 * (uAccentAmount / 100.0), 1.0));
      // 加算ではなく mix で合成 (チャンネル飽和→白線を防ぐ)
      // 距離フォグで遠方のサブピクセル粉をフェード
      float fog = smoothstep(8.0 * (uDepth / 100.0), 2.0 * (uFogStart / 100.0) * (uDepth / 100.0), t);
      if(uMat > 0.0 && uMatAmt > 0.0 && numRF < 0.5){
        matPos = p;
        matNormal = nn;
        matView = -rd;
        matFog = fog;
      }
      vec3 contrib = surf * tint * dif * fog;
      float hop = min(0.75 * (uHitOpacity / 100.0), 1.0);
      cpColor = mix(cpColor, contrib, hop * fog);
      cpCov = mix(cpCov, 1.0, hop * fog);   // カバレッジも同係数で蓄積(Slot B 透過用)
      tint *= vec3(0.85, 0.88, 1.02) * (uReflectFade / 100.0);
      if(uReflectColor != vec3(1.0)) tint *= uReflectColor;
      rd = reflect(rd, nn);
      t -= 0.001;
      numRF++;
    }
    t += d * 0.45;   // 強ねじれで歪む距離推定に対応 (波打ち防止)
  }
  if(uMat > 0.0 && uMatAmt > 0.0 && numRF > 0.0){
    // Shade only the first visible surface, after all legacy reflection tracing.
    // Keep the original coverage and the first surface's distance fade.
    float weight = cpCov * matFog;
    if(weight > 0.0){
      vec3 id = round(matPos / (8.5 * (uSpacing / 100.0)));
      vec3 lp = cp_materialPos(matPos, id);
      vec3 e = vec3(0.001, 0.0, 0.0);
      mat3 nm = transpose(mat3(cp_materialPos(matPos + e.xyy, id) - cp_materialPos(matPos - e.xyy, id),
                               cp_materialPos(matPos + e.yxy, id) - cp_materialPos(matPos - e.yxy, id),
                               cp_materialPos(matPos + e.yyx, id) - cp_materialPos(matPos - e.yyx, id))) / 0.002;
      cpColor = vjMaterial(cpColor / weight, lp, matNormal, matView, normalize(inverse(nm) * matNormal), nm) * weight;
    }
  }
}

vec3 bg_crystalPath(vec2 fc){
  float T = randomMoveTime(getBeat(), 0.12, 521.0);
  vec2 p = (2.0*fc - resolution.xy)/resolution.y;
  p /= bgZoom;
  p += bgCamPx/resolution.y * 2.0;

  // 空間の内側を円を描いて公転するカメラ。公転面の軸を時間でゆっくり回す。
  float bA = getBeat();
  float orbit = bA * 0.22;                       // 円運動の角度 (連続回転)
  float rad = 0.75 + 0.2*sin(bA*0.05);           // 公転半径 (内側を保つ)
  vec3 fly = vec3(cos(orbit), 0.0, sin(orbit)) * rad * (uOrbitRadius / 100.0);
  // 公転面の傾き (軸回転): スムーズ乱数でゆっくり揺らす
  float ax = 0.9*sin(randomMoveTime(bA, 0.03, 17.0));
  float ay = 0.9*sin(randomMoveTime(bA, 0.03, 53.0));
  fly.yz *= cpRot(ax);
  fly.xy *= cpRot(ay);
  cpRo = vec3(0.061, -0.18, 0.0) + fly;
  cpColor = vec3(0.0);
  cpIfsColor = vec3(0.0);

  // ズーム率もランダムに変動 (zoom 用に別シードの randomMoveTime を使う)
  //   focal が大きいほどズームイン (狭画角)、小さいほどズームアウト (広角)。
  //   0.30 (大きく引き) 〜 4.00 (大きく寄り) のレンジで周期的に揺れる。
  float Tz = randomMoveTime(getBeat(), 0.08, 137.0);
  float focal = mix(0.30, 4.00, 0.5 + 0.5*sin(Tz)) * (uFocalScale / 100.0);
  vec3 rd = normalize(vec3(p, focal));
  rd.xy *= cpRot(0.6*sin(T*0.9) + 0.4*T);
  rd.yz *= cpRot(0.2 + 0.7*sin(T*1.3));
  rd.xz *= cpRot(-0.5 + 1.1*sin(T*0.95));
  if(uCamRoll != 0.0) rd.xy *= cpRot(radians(uCamRoll));
  if(uCamPitch != 0.0) rd.yz *= cpRot(radians(uCamPitch));

  cp_march(cpRo, rd);
  // 彩度を保ったまま 1.0 上限へ正規化 (どこか 1.0 を超えるときに全チャンネルを按分縮小)
  vec3 col = max(cpColor, vec3(0.0));
  float mx = max(max(col.r, col.g), col.b);
  if(mx > 1.0) col /= mx;
  bgAlpha = clamp(cpCov, 0.0, 1.0);   // Slot B は結晶のみ(背景透過)
  return col;
}
