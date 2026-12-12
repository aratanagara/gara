// =====================================================
// bg_twistors  (H45)
//   Source : Shadertoy "Twistors" https://www.shadertoy.com/view/MdS3R3
//            (sin 波で捻れる立方体トンネルを飛行するレイマーチ)。
//   改変: 背景を真っ黒に、表面の sin/cos 彩色を撤去してクローム(銀の環境反射)に。
//         1 バウンスの反射レイで立方体同士の映り込みを追加。
//   iTime,iResolution → time,resolution / bgZoom・bgCamPx でズーム/パン。
//   ヘルパは tw_ で名前空間化。
// =====================================================
// @material

#define TW_R(p,a) p=cos(a)*p+sin(a)*vec2(-p.y,p.x);
const float TW_PI       = 3.141592653589793;
const float TW_THRESH   = 0.001;
const float TW_MAXITERS = 50.0;
const float TW_MAXD     = 100.0;
const vec3  TW_LIGHTPOS = vec3(10.0);

int tw_m; // material index

// @param uBarHeight 40..250 = 100 @desc 柱の上下方向の長さ (%)
// @param uBarSpaceX 60..200 = 100 @desc 縦柱の X 方向の間隔 (%)
// @param uBarSpaceZ 60..200 = 100 @desc 横柱の Z 方向の間隔 (%)
// @param uWaveFreq 50..200 = 100 @desc 柱の上下うねりの細かさ (%)。大きいほど波が細かい
// @param uSwayFreq 50..200 = 100 @desc トンネルの歪みの細かさ (%)。大きいほど波が細かい
// @param uCamHeight 60..160 = 100 @desc カメラの高さ (%)
// @param uCamPitch 75..130 = 100 @desc カメラの俯角 (%)。大きいほど深く見下ろす
// @param uEnvBands 1..8 = 2 @desc 映り込む縦帯の本数 (四捨五入で整数)
// @param uAoDepth 0..150 = 100 @desc 接触影の濃さ (%)
// @param uSpecSharp 30..300 = 100 @desc 鏡面ハイライトの鋭さ (%)
// @param uShadowSoft 30..300 = 100 @desc 影のぼかし幅 (%)
// @param uCamX -100..100 = 0 @desc カメラの横位置 (%)
// @param uCamBob 0..300 = 100 @desc カメラの上下の揺れの振れ幅 (%)
// @param uYawSway 0..300 = 100 @desc カメラの左右の振りの振れ幅 (%)
// @param uPitchSway 0..300 = 100 @desc カメラの上下の首振りの振れ幅 (%)
// @param uCamRoll -90..90 = 0 @desc カメラの傾き (度)。画面が傾く
// @param uFocal 50..200 = 100 @desc レンズの焦点距離 (%)。小さいと広角
// @param uLightHeight 10..300 = 100 @desc 光源の高さ (%)
// @param uLightSide -100..100 = 0 @desc 光源の横位置 (%)。負で反対側
// @param uEnvBandSharp 30..300 = 100 @desc 映り込む縦帯の鋭さ (%)
// @param uEnvBandAmt 0..300 = 100 @desc 映り込む縦帯の明るさ (%)
// @param uFresnel 0..200 = 100 @desc 縁の反射 (フレネル) の強さ (%)
// @param uVignette 0..150 = 0 @desc 画面の周辺を暗くする量 (%)
// @param uMetalTint color = #ffffff @desc 金属の映り込み全体の色味。掛け算のティント
// @param uBandTint color = #ffffff @desc 映り込む縦帯の色味。掛け算のティント
// @param uZenithTint color = #ffffff @desc 映り込む天頂のグローの色味。掛け算のティント
// @param uHighlightTint color = #ffffff @desc 鏡面ハイライトの色味。掛け算のティント
uniform float uBarHeight; // 柱の上下方向の長さ (%)
uniform float uBarSpaceX; // 縦柱の X 方向の間隔 (%)
uniform float uBarSpaceZ; // 横柱の Z 方向の間隔 (%)
uniform float uWaveFreq; // 上下うねりの細かさ (%)
uniform float uSwayFreq; // トンネルの歪みの細かさ (%)
uniform float uCamHeight; // カメラの高さ (%)
uniform float uCamPitch; // カメラの俯角 (%)
uniform float uEnvBands; // 映り込む縦帯の本数
uniform float uAoDepth; // 接触影の濃さ (%)
uniform float uSpecSharp; // 鏡面ハイライトの鋭さ (%)
uniform float uShadowSoft; // 影のぼかし幅 (%)
uniform float uCamX; // カメラの横位置 (%)
uniform float uCamBob; // カメラの上下の揺れの振れ幅 (%)
uniform float uYawSway; // カメラの左右の振りの振れ幅 (%)
uniform float uPitchSway; // カメラの上下の首振りの振れ幅 (%)
uniform float uCamRoll; // カメラの傾き (度)
uniform float uFocal; // レンズの焦点距離 (%)。小さいと広角
uniform float uLightHeight; // 光源の高さ (%)
uniform float uLightSide; // 光源の横位置 (%)。負で反対側
uniform float uEnvBandSharp; // 映り込む縦帯の鋭さ (%)
uniform float uEnvBandAmt; // 映り込む縦帯の明るさ (%)
uniform float uFresnel; // 縁の反射 (フレネル) の強さ (%)
uniform float uVignette; // 画面の周辺を暗くする量 (%)
uniform vec3 uMetalTint; // 金属の映り込み全体にかけるティント。既定は白で変化なし
uniform vec3 uBandTint; // 映り込む縦帯にかけるティント。既定は白で変化なし
uniform vec3 uZenithTint; // 映り込む天頂のグローにかけるティント。既定は白で変化なし
uniform vec3 uHighlightTint; // 鏡面ハイライトにかけるティント。既定は白で変化なし

float tw_cube(vec4 c, vec3 pos){
  c.xyz -= pos;
  return max(max(abs(c.x)-c.w, abs(c.y)-c.w*(uBarHeight / 100.0)), abs(c.z)-c.w);
}

// @param uWarp 0..180 = 100.0 @desc トンネルのうねり (歪み) の大きさ (%)
// @param uSize 40..300 = 100.0 @desc 立方体 (柱) の太さ (%)
// @param uWave 0..200 = 100.0 @desc 柱の上下のうねりの振れ幅 (%)
// @param uGlow 0..300 = 100.0 @desc 鏡面ハイライトの強さ (%)
// @param uFog 0..300 = 100.0 @desc 遠方の暗くなり方 (%)。大きいほど奥が早く暗くなる
// @param uScale 70..160 = 100.0 @desc 柱の列全体の大きさ (%)。間隔も一緒に変わる
// @param uAngle -180..180 = 0.0 @desc カメラの向きの左右を固定角でずらす (度)
// @param uSteps 36..50 = 50.0 @desc レイマーチの反復回数。下げると軽いが、尽きた光線は当たり扱いで面が崩れる
uniform float uWarp;   // トンネルのうねり (歪み) の大きさ (%)
uniform float uSize;   // 立方体の太さ (%)
uniform float uWave;   // 立方体の上下のうねり (%)
uniform float uGlow;   // 鏡面ハイライトの強さ (%)
uniform float uFog;   // 遠方の暗くなり方 (%)
uniform float uScale;   // 立方体の列全体の大きさ (%。間隔も一緒に変わる)
uniform float uAngle;   // 向き (度。固定角でずらす)
uniform float uSteps;   // レイマーチの反復回数 (回数が尽きた光線は当たり扱いなので、下げ過ぎると面が崩れる)

float tw_df(vec3 p){
  float sc = uScale / 100.0;
  p /= sc;
  p += vec3(
    sin(p.z*1.55*(uSwayFreq / 100.0) + time) + sin(p.z*1.34*(uSwayFreq / 100.0) + time),
    0.0,
    sin(p.x*1.34*(uSwayFreq / 100.0) + time) + sin(p.x*1.55*(uSwayFreq / 100.0) + time)
  ) * 0.5 * (uWarp / 100.0);
  float spX = uBarSpaceX / 100.0, spZ = uBarSpaceZ / 100.0;
  vec3 mp = mod(p, vec3(spX, 1.0, spZ));
  mp.y = p.y;

  float wf = TW_PI * (uWaveFreq / 100.0);
  float s1 = tw_cube(vec4(0.5 * spX, 0.5, 0.5, 0.15 * (uSize / 100.0)),
                     vec3(mp.x, mp.y + (sin(p.z*wf)*sin(p.x*wf))*0.25*(uWave / 100.0), 0.5));
  float s2 = tw_cube(vec4(0.5, 0.5, 0.5 * spZ, 0.15 * (uSize / 100.0)),
                     vec3(0.5, mp.y + (sin(p.x*wf)*-sin(p.z*wf))*0.25*(uWave / 100.0), mp.z));
  tw_m = s1 < s2 ? 0 : 1;
  return min(s1, s2) * sc;
}

// Material-only continuous coordinates: keep the lattice unwrapped at cell seams.
vec3 tw_materialPos(vec3 p, float family){
  p /= uScale / 100.0;
  p += vec3(
    sin(p.z*1.55*(uSwayFreq / 100.0) + time) + sin(p.z*1.34*(uSwayFreq / 100.0) + time),
    0.0,
    sin(p.x*1.34*(uSwayFreq / 100.0) + time) + sin(p.x*1.55*(uSwayFreq / 100.0) + time)
  ) * 0.5 * (uWarp / 100.0);
  float wf = TW_PI * (uWaveFreq / 100.0);
  p.y += family*sin(p.z*wf)*sin(p.x*wf)*0.25*(uWave / 100.0) - 0.5;
  return p;
}

vec2 tw_rm(vec3 pos, vec3 dir, float threshold, float td){
  vec3 startPos = pos;
  float l = 0.0;
  for(float i=0.0; i<=1.0; i += 1.0/TW_MAXITERS){
    if(i > uSteps / TW_MAXITERS) break;
    l = tw_df(pos);
    if(abs(l) < threshold) break;
    pos += (l * dir * 0.7);
  }
  l = length(startPos - pos);
  return vec2(l < td ? 1.0 : -1.0, min(l, td));
}

float tw_softShadow(vec3 pos, vec3 l, float r, float f, float td){
  float d;
  vec3 p;
  float o = 1.0, maxI = 10.0, or_ = r;
  float len;
  for(float i=10.0; i>1.0; i--){
    len = (i - 1.0) / maxI;
    p = pos + ((l - pos) * len);
    r = or_ * len;
    d = clamp(tw_df(p), 0.0, 1.0);
    o -= d < r ? (r - d)/(r * f) : 0.0;
    if(o < 0.0) break;
  }
  return o;
}

// クロームが映す疑似環境(銀)
vec3 tw_env(vec3 d){
  float up = d.y*0.5 + 0.5;
  vec3 c = mix(vec3(0.06, 0.07, 0.09), vec3(0.93, 0.95, 1.0), smoothstep(0.0, 0.9, up));
  c += vec3(0.6) * uZenithTint * pow(max(d.y, 0.0), 5.0);
  float az = atan(d.x, d.z);
  c += vec3(0.3) * (uEnvBandAmt / 100.0) * uBandTint * pow(max(cos(az*floor(uEnvBands + 0.5)), 0.0), 8.0 * (uEnvBandSharp / 100.0));
  return c;
}

vec3 tw_normal(vec3 point, vec2 e){
  return normalize((vec3(tw_df(point+e.xyy), tw_df(point+e.yxy), tw_df(point+e.yyx)) - tw_df(point)) / e.x);
}

vec3 bg_twistors(vec2 fc){
  vec2 I = (fc - resolution*0.5) / max(bgZoom, 0.001) + resolution*0.5 + bgCamPx;

  vec3 camPos = vec3(uCamX / 100.0 * 2.0, sin(time*0.3) * (uCamBob / 100.0) + 3.0 * (uCamHeight / 100.0), time);
  vec3 uv = vec3(I / resolution.xy, 1.0 * (uFocal / 100.0));
  vec3 rayDir = normalize(uv);
  if(uCamRoll != 0.0){ TW_R(rayDir.xy, radians(uCamRoll)); }
  TW_R(rayDir.yz, sin(time*0.25)*0.25*(uPitchSway / 100.0) + 1.25 * (uCamPitch / 100.0));
  TW_R(rayDir.xz, sin(time*0.2)*(uYawSway / 100.0) + radians(uAngle));

  float gd = TW_MAXD;
  vec2 march = tw_rm(camPos, rayDir, TW_THRESH, gd);
  vec3 point = camPos + rayDir*march.y;
  vec2 e = vec2(0.01, 0.0);

  vec3 col = vec3(0.0);
  bgAlpha = 0.0;                                     // 背景は透明
  if(march.x == 1.0){
    bgAlpha = 1.0;                                   // 被写体は不透明
    vjDepth = exp(-march.y * 0.12);                  // 深度 (近いほど 1)。折り系が紙をこれで持ち上げる
    vec3 n = tw_normal(point, e);
    // クローム: 環境反射 + フレネル + 鋭いハイライト + AO
    vec3 rr = reflect(rayDir, n);
    vec3 env = tw_env(rr) * uMetalTint;
    float fres = pow(1.0 - max(dot(n, -rayDir), 0.0), 4.0) * (uFresnel / 100.0);
    vec3 lig = normalize(vec3(10.0 + uLightSide / 10.0, 10.0 * (uLightHeight / 100.0), 10.0) - point);
    float spe = pow(max(dot(n, normalize(lig - rayDir)), 0.0), 60.0 * (uSpecSharp / 100.0));
    float ao = clamp(tw_softShadow(point, point + n, 2.0, 8.0 * (uShadowSoft / 100.0), gd), 0.0, 1.0);
    float aoW = 0.65, aoB = 0.35;
    if(uAoDepth != 100.0){ aoW = 0.65 * (uAoDepth / 100.0); aoB = 1.0 - aoW; }
    col = (mix(env*0.55, env, fres) + spe*vec3(1.6)*(uGlow / 100.0)*uHighlightTint) * (aoB + aoW*ao);
    if(uMat > 0.0 && uMatAmt > 0.0){
      vec3 a = tw_materialPos(point, 1.0), b = tw_materialPos(point, -1.0);
      float halfSize = 0.15 * (uSize / 100.0), halfHeight = halfSize * (uBarHeight / 100.0);
      float sx = uBarSpaceX / 100.0, sz = uBarSpaceZ / 100.0;
      float d1 = max(max(abs(mod(a.x, sx) - 0.5*sx) - halfSize, abs(a.y) - halfHeight), -halfSize);
      float d2 = max(max(abs(mod(b.z, sz) - 0.5*sz) - halfSize, abs(b.y) - halfHeight), -halfSize);
      float family = d1 < d2 ? 1.0 : -1.0;
      vec3 lp = family > 0.0 ? a : b;
      vec3 eMat = vec3(0.001, 0.0, 0.0);
      mat3 nm = transpose(mat3(tw_materialPos(point+eMat.xyy, family) - tw_materialPos(point-eMat.xyy, family),
                               tw_materialPos(point+eMat.yxy, family) - tw_materialPos(point-eMat.yxy, family),
                               tw_materialPos(point+eMat.yyx, family) - tw_materialPos(point-eMat.yyx, family))) / 0.002;
      if(abs(determinant(nm)) < 1e-6) nm = mat3(100.0 / uScale);
      vec3 surface = mix(env*0.55, env, fres) + spe*vec3(1.6)*(uGlow / 100.0)*uHighlightTint;
      col = vjMaterial(surface, lp, n, -rayDir, normalize(inverse(nm)*n), nm) * (aoB + aoW*ao);
    }
    col *= exp2(-march.y*0.06*(uFog / 100.0));
  }

  col = col*2.0/(1.0 + col);                // gain
  col = pow(max(col, 0.0), vec3(0.4545));   // gamma
  if(uVignette != 0.0){ vec2 vq = (fc - 0.5 * resolution.xy) / resolution.y; col *= 1.0 - clamp(uVignette / 100.0, 0.0, 1.5) * smoothstep(0.25, 0.95, length(vq)); }
  return col;
}
