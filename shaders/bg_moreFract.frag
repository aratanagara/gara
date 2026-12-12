// Shadertoy 7XSGW3 "More Fract" (Martijn Steinrucken / The Art of Code, MIT)
// Source : https://www.shadertoy.com/view/7XSGW3
// raymarched IFS。元の iChannel0 キューブマップ反射は手続き的な環境色で代替。
// @material
#define MF_MAX_STEPS 96
#define MF_MAX_DIST 10.0
#define MF_SURF_DIST 0.002

mat2 mfRot(float a){ float s=sin(a), c=cos(a); return mat2(c,-s,s,c); }

float mfHash(vec3 p){
  p = fract(p*0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float mfNoise(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f*f*(3.0-2.0*f);
  return mix(mix(mix(mfHash(i+vec3(0,0,0)), mfHash(i+vec3(1,0,0)), f.x),
                 mix(mfHash(i+vec3(0,1,0)), mfHash(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(mfHash(i+vec3(0,0,1)), mfHash(i+vec3(1,0,1)), f.x),
                 mix(mfHash(i+vec3(0,1,1)), mfHash(i+vec3(1,1,1)), f.x), f.y), f.z);
}

vec3 mfPal(float t, vec3 a, vec3 b, vec3 c, vec3 d){ return a + b*cos(6.28318*(c*t+d)); }

// 反射方向から環境色を生成 (キューブマップの代わり)
vec3 mfEnv(vec3 d){
  float y = d.y*0.5+0.5;
  vec3 sky = mix(vec3(0.04,0.05,0.09), vec3(0.85,0.92,1.0), y);
  sky += 0.35*mfPal(d.x*0.5+d.z*0.5, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.0,0.33,0.66));
  return sky;
}

// @param uDetail   3..8 = 8.0 @desc IFS の反復回数 (四捨五入で整数)。下げると軽く、形が粗くなる
// @param uWarp     0..300 = 100.0 @desc 段ごとの縮み率のゆらぎ (%)
// @param uDensity  25..300 = 100.0 @desc 縮み率のゆらぎの細かさ (%)。大きいほど細かい
// @param uThick    20..200 = 100.0 @desc 線の太さ (%)
// @param uContrast 50..200 = 100.0 @desc コントラスト (%)。大きいほど暗く締まる
// @param uScale 50..150 = 100.0 @desc 物体全体の大きさ (%)
// @param uAngle -180..180 = 0.0 @desc 物体の向きを固定角でずらす (度)
// @param uSteps 55..96 = 96.0 @desc レイマーチのステップ数。下げると軽く、遠景や細部が欠ける
uniform float uDetail; // IFS の反復回数 (下げると軽く、形が粗くなる)
uniform float uWarp; // 縮小率のゆらぎ (%)
uniform float uDensity; // ゆらぎの細かさ (%)
uniform float uThick; // 線の太さ (%)
uniform float uContrast; // コントラスト (%。大きいほど暗く締まる)
uniform float uScale; // 物体全体の大きさ (%)
uniform float uAngle; // 向き (度。固定角でずらす)
uniform float uSteps; // レイマーチのステップ数 (下げると軽く、遠景や細部が欠ける)
// @param uArmReach 60..140 = 100.0 @desc 各段の枝の張り出し (%)
// @param uArmAngle -35..35 = 0.0 @desc 枝の張り出す向き (度)
// @param uTwistPitch 0..250   = 100.0 @desc 高さに応じたねじれの粗さ (%)
// @param uTwistStep  0..250   = 100.0 @desc 段ごとのねじれの積み増し (%)
// @param uShrink 92..106 = 100.0 @desc 段ごとの縮み方の基準 (%)。大きいほど枝が長く続く
// @param uSquare     0..100   = 0.0 @desc 管の断面を丸から四角へ寄せる (%)
// @param uNoiseScale 40..250 = 100.0 @desc 線の太さのむらの細かさ (%)。大きいほど細かい
// @param uNoiseDepth 0..200   = 100.0 @desc 線の太さのむらの深さ (%)
// @param uOrbit      -80..80  = 0.0 @desc カメラを物体の周りに回す角度 (度)
// @param uDiffuse    0..300   = 100.0 @desc 面の陰影の強さ (%)
// @param uIrid       0..250   = 100.0 @desc 反射に乗る虹色の色相の広がり (%)。0 で単色
uniform float uArmReach; // 各段の枝の張り出し (%)
uniform float uArmAngle; // 枝の張り出す向き (度)
uniform float uTwistPitch; // 高さに応じたねじれの粗さ (%)
uniform float uTwistStep; // 段ごとのねじれの積み増し (%)
uniform float uShrink; // 段ごとの縮み方の基準 (%)。大きいほど枝が長く続く
uniform float uSquare; // 管の断面を丸から四角へ (%)
uniform float uNoiseScale; // 線の太さのむらの細かさ (%)
uniform float uNoiseDepth; // 線の太さのむらの深さ (%)
uniform float uOrbit; // カメラを物体の周りに回す角度 (度)
uniform float uDiffuse; // 面の陰影の強さ (%)
uniform float uIrid; // 反射に乗る虹色の色相の広がり (%)。0 で単色
// @param uCamDist 60..150 = 100.0 @desc カメラの距離 (%)
// @param uCamHeight -100..100 = 0.0 @desc カメラの高さ (%)。上げると見下ろす角度になる
// @param uFovZoom 60..160 = 100.0 @desc 画角の狭さ (%)。大きいほど望遠
// @param uRoll -180..180 = 0.0 @desc 画面の回転 (度)
// @param uShiftX -100..100 = 0.0 @desc 画面の中心を左右へずらす (%)
// @param uShiftY -100..100 = 0.0 @desc 画面の中心を上下へずらす (%)
// @param uLightPitch -60..60 = 0.0 @desc 光源の仰角の振り (度)。反射する環境光も傾く
// @param uRim 0..300 = 0.0 @desc リムライト (縁の光) の強さ (%)。0 で出ない
// @param uIridFreq 40..300 = 100.0 @desc 虹色の縞の細かさ (%)
// @param uIridShift -100..100 = 0.0 @desc 虹色の位相のずれ (%)
// @param uBackGlow 0..100 = 0.0 @desc 背景 (何も当たらない部分) に敷く環境色の量 (%)
// @param uReflTint color = #ffffff @desc 反射色の色味。掛け算のティント
// @param uRimColor color = #ffffff @desc リムライトの色。uRim が 0 のときは出ない
uniform float uCamDist; // カメラの距離 (%)
uniform float uCamHeight; // カメラの高さ (俯角になる。%)
uniform float uFovZoom; // 画角の狭さ (%。大きいほど望遠)
uniform float uRoll; // 画面の回転 (度)
uniform float uShiftX; // 画面の中心の左右 (%)
uniform float uShiftY; // 画面の中心の上下 (%)
uniform float uLightPitch; // 光源の仰角の振り (度。反射する環境光も傾く)
uniform float uRim; // リムライトの強さ (%)
uniform float uIridFreq; // 虹色の縞の細かさ (%)
uniform float uIridShift; // 虹色の位相のずれ (%)
uniform float uBackGlow; // 背景に敷く環境色の量 (%)
uniform vec3 uReflTint; // 反射色のティント
uniform vec3 uRimColor; // リムライトの色

float mfGetDist(vec3 p, float tm){
  float sc = uScale / 100.0;
  p /= sc;
  p.xz = mfRot(radians(uAngle)) * p.xz;
  vec2 uv = p.xz;
  uv.x = abs(uv.x);
  float th = 0.4*p.y*(uTwistPitch / 100.0) - 0.6*tm;
  float n = floor(uDetail + 0.5);
  float m = 1.8 * (uArmReach / 100.0);
  vec2 q = vec2(1.0,0.0);
  if(uArmAngle != 0.0){ float qa = radians(uArmAngle); q = vec2(cos(qa), sin(qa)); }
  for(float i=0.0;i<8.0;i++){
    if(i >= n) break;
    uv -= m*q;
    th += 0.5*p.y*(uTwistStep / 100.0) + 0.05*tm;
    uv = mfRot(th)*uv;
    uv.x = abs(uv.x);
    m *= 0.05*(uWarp / 100.0)*cos(8.0*(uDensity / 100.0)*length(uv)) + 0.55*(uShrink / 100.0);
  }
  float nz = mfNoise(p*0.6*(uNoiseScale / 100.0));
  nz = nz*nz;          // 細線は残しつつ、幅のある線を増やす (nz³→nz²)
  float w = 0.12*(uThick / 100.0)*exp(4.0*(uNoiseDepth / 100.0)*nz);
  float dl = length(uv);
  if(uSquare != 0.0) dl = mix(dl, max(abs(uv.x), abs(uv.y)), uSquare / 100.0);
  float d = dl - 2.0*m*w;
  return 0.5*d*sc;
}

float mfRayMarch(vec3 ro, vec3 rd, float tm){
  float dO = 0.0;
  for(int i=0;i<MF_MAX_STEPS;i++){
    if(i >= int(uSteps + 0.5)) break;
    vec3 p = ro + rd*dO;
    float dS = mfGetDist(p, tm);
    dO += dS;
    if(dO>MF_MAX_DIST || abs(dS)<MF_SURF_DIST) break;
  }
  return dO;
}

vec3 mfNormal(vec3 p, float tm){
  float d = mfGetDist(p, tm);
  vec2 e = vec2(0.001, 0.0);
  vec3 n = d - vec3(
    mfGetDist(p-e.xyy, tm),
    mfGetDist(p-e.yxy, tm),
    mfGetDist(p-e.yyx, tm));
  return normalize(n);
}

vec3 mfRayDir(vec2 uv, vec3 p, vec3 l, float z){
  vec3 f = normalize(l-p),
       r = normalize(cross(vec3(0,1,0), f)),
       u = cross(f, r),
       c = f*z,
       i = c + uv.x*r + uv.y*u;
  return normalize(i);
}

vec3 bg_moreFract(vec2 fc){
  float T = randomMoveTime(getBeat(), 0.2, 522.0);
  float tm = 12.0 + T;
  vec2 uv = (fc - 0.5*resolution.xy)/resolution.y;
  uv /= bgZoom;
  uv += bgCamPx/resolution.y;
  if(uRoll != 0.0) uv = mfRot(radians(uRoll)) * uv;
  if(uShiftX != 0.0 || uShiftY != 0.0) uv += vec2(uShiftX, uShiftY) * 0.005;

  vec3 ro = vec3(5.5 * (uCamDist / 100.0), 0.1*T, 0.0);
  if(uCamHeight != 0.0) ro.y += uCamHeight * 0.03;
  if(uOrbit != 0.0){ float oa = radians(uOrbit); ro.xz = mfRot(oa) * ro.xz; }
  vec3 rd = mfRayDir(uv, ro, vec3(0.0, 0.1*T, 0.0), 2.0 * (uFovZoom / 100.0));
  vec3 col = vec3(0.0);

  float d = mfRayMarch(ro, rd, tm);
  if(d < MF_MAX_DIST){
    vec3 p = ro + rd*d;
    { float mfR = 2.5 * (uScale / 100.0); vjDepth = clamp(1.0 - (d - (length(ro.xz) - mfR)) / (2.0 * mfR), 0.0, 1.0); }   // 深度 (柱の手前 1 → 奥 0)。折り系・3D FX が紙をこれで持ち上げる
    vec3 nrm = mfNormal(p, tm);
    vec3 rfl = reflect(rd, nrm);

    float ambient = 0.3;
    float difPower = 0.4 * (uDiffuse / 100.0);
    vec3 L = normalize(vec3(1,2,3));
    if(uLightPitch != 0.0){
      L.y += tan(radians(uLightPitch)) * length(L.xz);
      L = normalize(L);
    }
    float dif = max(dot(nrm, L), 0.0);
    col = vec3(dif*difPower + ambient);
    vec3 renv = rfl;
    if(uLightPitch != 0.0){
      renv.y += uLightPitch * 0.03;
      renv = normalize(renv);
    }
    col *= mfEnv(renv);
    col *= uReflTint;
    col *= 1.0 + rfl.y;
    col = clamp(col, 0.0, 1.0);
    vec3 e = vec3(1.0);
    float pt = rfl.y * (uIridFreq / 100.0);
    if(uIridShift != 0.0) pt += uIridShift * 0.01;
    col *= mfPal(pt, e, e, e, 0.35*(uIrid / 100.0)*vec3(0.0,0.33,0.66));
    if(uRim != 0.0){
      col += pow(1.0 - max(dot(nrm, -rd), 0.0), 6.0) * (uRim / 100.0) * 0.45 * uRimColor;
    }
    if(uMat > 0.0 && uMatAmt > 0.0){
      // The fractal's object frame precedes its internal folds/deformation.
      mat2 r = mfRot(radians(uAngle));
      vec3 lp = p / (uScale / 100.0);
      lp.xz = r * lp.xz;
      vec3 ln = nrm;
      ln.xz = r * ln.xz;
      mat3 nm = transpose(mat3(vec3(r[0].x, 0.0, r[0].y), vec3(0.0, 1.0, 0.0), vec3(r[1].x, 0.0, r[1].y))) / (uScale / 100.0);
      col = vjMaterial(col, lp, nrm, -rd, ln, nm);
    }
  } else if(uBackGlow != 0.0){
    col = mfEnv(rd) * (uBackGlow / 100.0) * 0.5;
  }
  col = pow(col, vec3(0.4545 * (uContrast / 100.0)));
  if(d >= MF_MAX_DIST){ bgAlpha = uFx3dMatte; return col * max(uSlotIsA, uFx3dMatte); }   // ミス (背景) は Slot B で透かす。Slot A / 3D FX 紙抜き中は従来どおり描く
  return col;
}
