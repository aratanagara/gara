// Built-in shader presets (Shadertoy-compatible mainImage form).
// Each preset can declare channels via // @channel0 image|video|webcam|audio|feedback|slotB
// And params via // @param name min..max = default  (or color / bool)
const PRESETS = [
{
  name: "Webcam Mirror",
  ch: ["webcam","","",""],
  src: `// @param mirror 0..1 = 1 @desc ON で左右を鏡像にする (0.5 超で反転)
// @param posterize 1..16 = 16 @desc 色の階調数。16 で無加工、小さいほどポスター調に粗くなる
// @param edge 0..2 = 0 @desc 輪郭抽出の幅 (px)。0 で通常の映像、上げると輪郭線だけの絵になる
// @param uKaleido 0..12 = 0 @desc 放射状の折り返し数。2 以上で万華鏡、0 / 1 で無効
// @param uFoldX -100..100 = 0 @desc 左右対称の折り返し軸の位置 (%)。正で右側を左へ、負で左側を右へ折る
// @param uTileRepeat 0..7 = 0 @desc 縦横に増やす繰り返し枚数。0 で等倍
// @param uLens -100..100 = 0 @desc レンズの歪み (%)。正で樽型、負で糸巻き型
// @param uSwirl -100..100 = 0 @desc 中心を軸にしたねじれ (%)。負で逆向き
// @param uWave 0..100 = 0 @desc 縦方向に揺れる波の横ずれ幅 (%)
// @param uPixel 0..64 = 0 @desc モザイクのブロック幅 (px)。0 で無効
// @param uRgbSplit -100..100 = 0 @desc 色ずれ (%)。R と B を左右へずらす。負で逆向き
// @param uFoldY -100..100 = 0 @desc 上下対称の折り返し軸の位置 (%)。正で下側を上へ、負で上側を下へ折る
// @param uRotate -180..180 = 0 @desc 画像の回転角 (度)。中心まわり
// @param uShear -100..100 = 0 @desc 横ずらしの傾き (%)。上下で逆方向にずれる
// @param uVignette 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uScanlines 0..300 = 0 @desc 走査線の本数 (画面の高さあたり)。0 で無効
// @param uGrain 0..100 = 0 @desc フィルムのざらつきの量 (%)
// @param uSolarize 0..100 = 0 @desc ソラリゼーション (%)。明るい部分の階調を反転させる
// @param uGlitchRows 0..100 = 0 @desc 行ごとの横ずれグリッチの量 (%)。12px 単位の帯が時間でランダムにずれる
// @param uInterlace 0..100 = 0 @desc 偶数行と奇数行の横ずれ (%)。くしの歯状になる
// @param uShadowTint color = #ffffff @desc 暗部へ掛けるティント色
// @param uHighlightTint color = #ffffff @desc 明部へ掛けるティント色
uniform float mirror; uniform float posterize; uniform float edge;
uniform float uKaleido; // 放射状の折り返し数。0 / 1 で無効
uniform float uFoldX;   // 左右対称の折り返し軸の位置 (%)。正で右側を左へ / 負で左側を右へ折る
uniform float uTileRepeat; // 縦横に増やす繰り返し枚数。0 で等倍
uniform float uLens;    // レンズの歪み (%)。正で樽型 / 負で糸巻き型
uniform float uSwirl;   // 中心を軸にしたねじれ (%)。負で逆向き
uniform float uWave;    // 縦方向の揺らぎ幅 (%)
uniform float uPixel;   // モザイクのブロック幅 (px)。0 で無効
uniform float uRgbSplit;   // 色ずれ (%)。R と B を左右へずらす。負で逆向き
uniform float uFoldY;      // 上下対称の折り返し軸の位置 (%)。正で下側を上へ / 負で上側を下へ折る
uniform float uRotate;     // 画像の回転角 (度)。中心まわり
uniform float uShear;      // 横ずらしの傾き (%)。上下で逆方向にずれる
uniform float uVignette;   // 周辺減光の強さ (%)
uniform float uScanlines;  // 走査線の本数 (画面の高さあたり)。0 で無効
uniform float uGrain;      // フィルムのざらつき (%)
uniform float uSolarize;   // ソラリゼーション (%)。明るい部分の階調を反転させる
uniform float uGlitchRows; // 行ごとの横ずれグリッチ (%)
uniform float uInterlace;  // 偶数行と奇数行の横ずれ (%)。くしの歯状に
uniform vec3 uShadowTint;    // 暗部へ掛けるティント
uniform vec3 uHighlightTint; // 明部へ掛けるティント

void mainImage(out vec4 o, in vec2 f){
  if(uPixel != 0.0){
    float pb = max(uPixel, 1.0);
    f = (floor(f / pb) + 0.5) * pb;
  }
  vec2 uv = f/iResolution.xy;
  if(uTileRepeat > 0.5){
    uv = fract(uv * (1.0 + floor(uTileRepeat + 0.5)));
  }
  if(uFoldX != 0.0){
    float fa = 0.5 + uFoldX / 200.0;
    uv.x = uFoldX > 0.0 ? fa - abs(uv.x - fa) : fa + abs(uv.x - fa);
  }
  if(uFoldY != 0.0){
    float fy = 0.5 + uFoldY / 200.0;
    uv.y = uFoldY > 0.0 ? fy - abs(uv.y - fy) : fy + abs(uv.y - fy);
  }
  if(uKaleido > 1.5){
    vec2 kc = uv - 0.5;
    kc.x *= iResolution.x / iResolution.y;
    float ks = 6.2831853 / floor(uKaleido + 0.5);
    float ka = atan(kc.y, kc.x);
    ka = abs(mod(ka, ks) - ks * 0.5);
    kc = length(kc) * vec2(cos(ka), sin(ka));
    kc.x *= iResolution.y / iResolution.x;
    uv = kc + 0.5;
  }
  if(uRotate != 0.0){
    vec2 rc = uv - 0.5;
    rc.x *= iResolution.x / iResolution.y;
    float ra = uRotate * 0.0174533;
    float rcs = cos(ra), rsn = sin(ra);
    rc = mat2(rcs, -rsn, rsn, rcs) * rc;
    rc.x *= iResolution.y / iResolution.x;
    uv = rc + 0.5;
  }
  if(uShear != 0.0){
    uv.x += (uShear / 100.0) * 0.5 * (uv.y - 0.5);
  }
  if(uInterlace != 0.0){
    uv.x += (uInterlace / 100.0) * 0.04 * (mod(floor(f.y), 2.0) * 2.0 - 1.0);
  }
  if(uGlitchRows != 0.0){
    float gr = floor(f.y / 12.0);
    float gts = floor(iTime * 6.0);
    float gh = fract(sin(gr * 91.7 + gts * 57.3) * 6151.7);
    uv.x += (uGlitchRows / 100.0) * 0.25 * (gh - 0.5) * step(0.7, fract(gh * 7.0 + 0.3));
  }
  if(uLens != 0.0){
    vec2 lc = uv - 0.5;
    lc *= 1.0 + (uLens / 100.0) * dot(lc, lc) * 3.0;
    uv = lc + 0.5;
  }
  if(uSwirl != 0.0){
    vec2 sc = uv - 0.5;
    float sr = length(sc);
    float sa = (uSwirl / 100.0) * 6.0 * max(0.5 - sr, 0.0);
    float cs = cos(sa), sn = sin(sa);
    sc = mat2(cs, -sn, sn, cs) * sc;
    uv = sc + 0.5;
  }
  if(uWave != 0.0){
    uv.x += (uWave / 100.0) * 0.08 * sin(uv.y * 14.0 + iTime * 2.0);
  }
  if(mirror>0.5) uv.x = 1.-uv.x;
  vec4 c = texture(iChannel0, uv);
  if(uRgbSplit != 0.0){
    float so = uRgbSplit / 100.0 * 0.04;
    c.r = texture(iChannel0, uv + vec2(so, 0.0)).r;
    c.b = texture(iChannel0, uv - vec2(so, 0.0)).b;
  }
  if(edge>0.001){
    vec2 e = 1./iResolution.xy * edge;
    vec4 a = texture(iChannel0, uv+vec2(e.x,0));
    vec4 b = texture(iChannel0, uv-vec2(e.x,0));
    vec4 u = texture(iChannel0, uv+vec2(0,e.y));
    vec4 d = texture(iChannel0, uv-vec2(0,e.y));
    c.rgb = abs(a.rgb-b.rgb) + abs(u.rgb-d.rgb);
  }
  c.rgb = floor(c.rgb*posterize)/posterize;
  if(uSolarize != 0.0){
    vec3 sol = vec3(1.0 - uSolarize / 100.0);
    c.rgb = mix(c.rgb, 1.0 - c.rgb, step(sol, c.rgb));
  }
  if(uShadowTint != vec3(1.0) || uHighlightTint != vec3(1.0)){
    float ll = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    c.rgb *= mix(uShadowTint, uHighlightTint, smoothstep(0.15, 0.85, ll));
  }
  if(uScanlines != 0.0){
    c.rgb *= 1.0 - 0.5 * step(0.5, fract(f.y / iResolution.y * uScanlines));
  }
  if(uVignette != 0.0){
    vec2 vc = f / iResolution.xy - 0.5;
    c.rgb *= 1.0 - (uVignette / 100.0) * smoothstep(0.2, 0.75, length(vc));
  }
  if(uGrain != 0.0){
    float gn = fract(sin(dot(f + fract(iTime) * 71.0, vec2(12.9898, 78.233))) * 43758.5453);
    c.rgb += (uGrain / 100.0) * 0.4 * (gn - 0.5);
  }
  o = c;
}`
}

,
{
  name: "Alien Megacity (tlBcDh)",
  ch: ["","","",""],
  src: `// Shadertoy tlBcDh "Alien megacity" 原作そのまま(単一パス移植)。based on https://www.shadertoy.com/view/4tcGDr
// @param speed 0..3 = 1 @desc 動きの速さ。カメラの前進と揺れの時間に掛かる。0 で止まる
// @param uVineFreq 85..120 = 100 @desc 蔓の模様の細かさ (角周波数 %)
// @param uFoldScale 90..112 = 100 @desc 入れ子の折り畳みの倍率 (%)
// @param uCityScale 80..108 = 100 @desc 構造全体の細かさ (%)。大きいほど細かい
// @param uVineThick 98..106 = 100 @desc 蔓の太さ (%)
// @param uLayers 1..2 = 2 @desc 折り畳みの段数。1 = 1 段 / 2 = 2 段
// @param uCrumple 20..180 = 100 @desc 細かいシワの強さ (%)。0 で滑らか
// @param uCamSway 0..300 = 100 @desc カメラの横揺れ幅 (%)
// @param uCamHeight -60..100 = 0 @desc カメラの高さのずれ (%)
// @param uShine 10..300 = 100 @desc ハイライトの鋭さ (%)
// @param uColorBands 30..200 = 100 @desc 表面の色縞の細かさ (%)
// @param uFov 60..160 = 100 @desc 画角 (%)。上げると広角
// @param uCamRoll -90..90 = 0 @desc カメラのロール (度)
// @param uLookAlong -100..100 = 0 @desc 注視点を進行方向へずらす量 (%)。視線の左右の振りになる
// @param uLookY -100..100 = 0 @desc 注視点の上下 (%)
// @param uAmbient 0..250 = 100 @desc 環境光の量 (%)
// @param uKeyLight 20..250 = 100 @desc 主光源の強さ (%)
// @param uColorPhase -100..100 = 0 @desc 表面の色縞の位相のずれ (%)
// @param uDepthFade 0..200 = 0 @desc 奥ほど暗くなる度合い (%)。0 でなし
// @param uVignette 0..150 = 0 @desc 周辺減光の強さ (%)。0 でなし
// @param uSurfaceTint color = #ffffff @desc 表面色へ掛けるティント色
// @param uSpecTint color = #ffffff @desc ハイライト色へ掛けるティント色
uniform float speed;
uniform float uVineFreq; // 蔓の模様の角周波数 (%)
uniform float uFoldScale; // 入れ子の折り畳み倍率 (%)
uniform float uCityScale; // 構造全体の細かさ (%)。大きいほど細かい
uniform float uVineThick; // 蔓の太さ (%)
uniform float uLayers; // 折り畳みの段数 (1..2)
uniform float uCrumple; // 2 項目の細かいシワの強さ (%)。0 で滑らか
uniform float uCamSway; // カメラの横揺れ幅 (%)
uniform float uCamHeight; // カメラの高さオフセット (%)
uniform float uShine; // ハイライトの鋭さ (%)
uniform float uColorBands; // 表面の色縞の細かさ (%)
uniform float uFov; // 画角 (%)。上げると広角
uniform float uCamRoll; // カメラのロール (度)
uniform float uLookAlong; // 注視点を進行方向へずらす = 左右の振り (%)
uniform float uLookY; // 注視点の上下 (%)
uniform float uAmbient; // 環境光の量 (%)
uniform float uKeyLight; // 主光源の強さ (%)
uniform float uColorPhase; // 表面の色縞の位相ずれ (%)
uniform float uDepthFade; // 奥ほど暗くなる度合い (%)。0 でなし
uniform float uVignette; // 周辺減光 (%)。0 でなし
uniform vec3 uSurfaceTint; // 表面色の乗算ティント
uniform vec3 uSpecTint; // ハイライト色の乗算ティント
#define rot(spin) mat2(cos(spin),sin(spin),-sin(spin),cos(spin))
#define multiplier (9.0*(uFoldScale/100.0))
#define iterations 2
const int MAX_MARCHING_STEPS = 300;
const float MIN_DIST = 0.0, MAX_DIST = 1000.0, EPSILON = 0.001, size = 1000.0;
const float scale = EPSILON*10.0;
float gVineDiv, gCityDiv, gSize1, gCrumple;
float vines_d(vec3 p, float size1){ return size - length((sin(p/vec3(length((p/20.0)))))*size1)/1.8; }
float sceneSDF_d(vec3 p){
  p /= scale*60.0;
  float size1 = 1100.0, result = vines_d(p, size1), i = 9.0;
  for(int j = 0; j < iterations; j++){
    p = sin(p/i)*i - sin(p*i)/i;
    result = min(result, vines_d(p, size1)/(i));
    i *= 9.0;
  }
  return result*scale;
}
bool gCustom;
float gVineInv, gCityInv, gMul, gMulInv, gMul2, gMul2Inv, gLayer2;
float vines(vec3 p, float size1){ return size - length((sin(p/vec3(length((p/gVineDiv)))))*size1)/1.8; }
float vinesC(vec3 p, float size1){ return size - length((sin(p/vec3(length((p*gVineInv)))))*size1)/1.8; }
float sceneSDF_c(vec3 p){
  p *= gCityInv;
  float size1 = gSize1, result = vinesC(p, size1);
  p = sin(p*gMulInv)*gMul - (sin(p*gMul)*gMulInv)*gCrumple;
  result = min(result, vinesC(p, size1)*gMulInv);
  if(gLayer2 > 0.5){   // 2 段目 (uLayers = 2)。uniform 由来の分岐なので片方しか実行されない
    p = sin(p*gMul2Inv)*gMul2 - (sin(p*gMul2)*gMul2Inv)*gCrumple;
    result = min(result, vinesC(p, size1)*gMul2Inv);
  }
  return result*scale;
}
float sceneSDF(vec3 p){ if(!gCustom) return sceneSDF_d(p); return sceneSDF_c(p); }
vec3 surface_color(vec3 p){ vec3 v = vec3(vines(p,6.0*(uColorBands/100.0)), vines(p,4.0*(uColorBands/100.0)), vines(p,3.0*(uColorBands/100.0))); if(uColorPhase != 0.0){ v += uColorPhase/20.0; } return sin(v)/5.0 + vec3(.5); }
float shortestDistanceToSurface(vec3 eye, vec3 dir, float start, float end){
  float depth = start, eps = EPSILON;
  for(int i = 0; i < MAX_MARCHING_STEPS; i++){
    float dist = sceneSDF(eye + depth*dir);
    if(dist < eps*(1.0 + depth*.1)) return depth;
    depth += dist; eps *= 1.001;
    if(depth >= end) return end;
  }
  return end;
}
vec3 rayDirection(float fov, vec2 sz, vec2 fc){ vec2 xy = fc - sz/2.0; float z = sz.y/tan(radians(fov)/2.0); return normalize(vec3(xy, -z)); }
vec3 estimateNormal(vec3 p){
  return normalize(vec3(
    sceneSDF(vec3(p.x+EPSILON,p.y,p.z)) - sceneSDF(vec3(p.x-EPSILON,p.y,p.z)),
    sceneSDF(vec3(p.x,p.y+EPSILON,p.z)) - sceneSDF(vec3(p.x,p.y-EPSILON,p.z)),
    sceneSDF(vec3(p.x,p.y,p.z+EPSILON)) - sceneSDF(vec3(p.x,p.y,p.z-EPSILON))));
}
vec3 phongContribForLight(vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye, vec3 lightPos, vec3 lightIntensity){
  lightPos = eye;
  vec3 N = estimateNormal(p), L = normalize(lightPos-p), V = normalize(eye-p), Rr = normalize(reflect(-L,N));
  float dotLN = dot(L,N), dotRV = dot(Rr,V);
  if(dotLN < 0.0) return vec3(0.0);
  if(dotRV < 0.0) return lightIntensity * (k_d*dotLN);
  return lightIntensity * (k_d*dotLN + k_s*pow(dotRV, alpha));
}
vec3 phongIllumination(vec3 k_a, vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye){
  const vec3 ambientLight = 0.5*vec3(1.0);
  vec3 color = ambientLight*(uAmbient/100.0)*k_a;
  color += phongContribForLight(k_d, k_s, alpha, p, eye, eye, vec3(0.8)*(uKeyLight/100.0));
  return color;
}
mat3 viewMatrix(vec3 eye, vec3 center, vec3 up){ vec3 f = normalize(center-eye), s = normalize(cross(f,up)), u = cross(s,f); return mat3(s,u,-f); }
void mainImage(out vec4 fragColor, in vec2 fragCoord){
  gCustom = (uVineFreq != 100.0 || uFoldScale != 100.0 || uCityScale != 100.0 || uVineThick != 100.0 || uLayers != 2.0 || uCrumple != 100.0);
  gVineDiv = 20.0/(uVineFreq/100.0); gCityDiv = scale*60.0/(uCityScale/100.0); gSize1 = 1100.0*(uVineThick/100.0); gCrumple = uCrumple/100.0;
  gVineInv = 1.0/gVineDiv; gCityInv = 1.0/gCityDiv; gMul = multiplier; gMulInv = 1.0/gMul; gMul2 = gMul*gMul; gMul2Inv = 1.0/gMul2;
  gLayer2 = (uLayers > 1.5) ? 1.0 : 0.0;
  float T = iTime * speed;
  vec3 viewDir;
  if(uFov != 100.0){ viewDir = rayDirection(45.0*(uFov/100.0), iResolution.xy, fragCoord); } else { viewDir = rayDirection(45.0, iResolution.xy, fragCoord); }
  if(uCamRoll != 0.0){ viewDir.xy = rot(radians(uCamRoll))*viewDir.xy; }
  vec3 eye = vec3(-35.0 + sin(T/2.0)/2.0*(uCamSway/100.0), 1.0 + cos(T/2.0)/2.0*(uCamSway/100.0), T);
  if(uCamHeight != 0.0){ eye.y += uCamHeight/50.0; }
  mat3 viewToWorld;
  if(uLookAlong != 0.0 || uLookY != 0.0){ viewToWorld = viewMatrix(eye, vec3(0.0, uLookY/5.0, uLookAlong/2.0), vec3(0.0,1.0,0.0)); }
  else { viewToWorld = viewMatrix(eye, vec3(0.0), vec3(0.0,1.0,0.0)); }
  vec3 worldDir = -viewToWorld * viewDir;
  float dist = shortestDistanceToSurface(eye, worldDir, MIN_DIST, MAX_DIST);
  if(dist > MAX_DIST - EPSILON){ fragColor = vec4(0.0); return; }
  vjDepth = exp(-dist*0.03); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
  vec3 p = eye + dist*worldDir;
  vec3 K_a = surface_color(p)*uSurfaceTint, K_d = K_a, K_s = vec3(1.0)*uSpecTint;
  vec3 color = phongIllumination(K_a, K_d, K_s, 7.0*(uShine/100.0), p, eye);
  if(uDepthFade != 0.0){ color *= 1.0/(1.0 + dist*uDepthFade*0.002); }
  if(uVignette != 0.0){ vec2 vq = fragCoord/iResolution.xy - 0.5; color *= max(1.0 - uVignette/100.0*dot(vq,vq)*2.0, 0.0); }
  fragColor = vec4(color, 1.0);
}`
}
,
{
  name: "Flight Over Dunes (3syGWc)",
  ch: ["","","",""],
  src: `// Shadertoy 3syGWc "Flight Over Dunes" 改 — 太陽/レンズフレアを除去 + ロール360°で天地が反転する砂丘フライト。
// @param rollSpeed -2..2 = 0.6 @desc カメラが機体軸まわりに回る速さ。0 で水平、負で逆回り
// @param speed 0..3 = 1 @desc 動きの速さ。飛行と雲・砂煙の時間に掛かる。0 で止まる
// @param uDuneHeight 40..150 = 100 @desc 砂丘の高さ (%)
// @param uDuneFreq 50..150 = 100 @desc 砂丘の波長の細かさ (%)。上げると畝が密になる
// @param uDuneGain 40..130 = 100 @desc 細かい畝の重ね具合 (%)。上げると小さな起伏が強まる
// @param uDuneAspect 50..200 = 100 @desc 砂丘の筋の横方向の間隔 (%)。上げると畝が横に詰まる
// @param uDuneShear -100..100 = 0 @desc 砂丘の筋の斜め流れ (%)。負で逆向き
// @param uCrestSharp 0..200 = 0 @desc 稜線の鋭さ (%)。0 でなだらか
// @param uCloudAmount 0..300 = 100 @desc 空の雲の量 (%)。0 で雲なし
// @param uCloudScale 40..250 = 100 @desc 雲の模様の細かさ (%)。上げると細かく詰まる
// @param uHazeBand 30..300 = 100 @desc 地平線のもやの帯の細さ (%)。上げると細く締まる
// @param uShadowSoft 30..300 = 100 @desc 影の輪郭のやわらかさ (%)。上げるとくっきりする
// @param uDustAmount 0..300 = 100 @desc 地表の砂煙の量 (%)
// @param uFlyHeight 80..160 = 100 @desc 飛行高度 (%)
// @param uSunAzimuth -180..180 = 0 @desc 太陽の方位 (度)。影の向きと空の明るい側が回る
// @param uSunElevation -15..35 = 0 @desc 太陽の高さ (度)。下げると影が長く横から照らす
// @param uSkyTint color = #ffffff @desc 空へ掛けるティント色
// @param uSandTint color = #ffffff @desc 砂へ掛けるティント色
// @param uCloudTint color = #ffffff @desc 雲へ掛けるティント色
// @param uHazeTint color = #ffffff @desc 地平線のもやへ掛けるティント色
// @param uDustTint color = #ffffff @desc 砂煙へ掛けるティント色
// @param uMountainTint color = #ffffff @desc 遠景の山並みへ掛けるティント色
// @param uSunPower 30..200 = 100 @desc 太陽光の強さ (%)。空光との釣り合いが変わる
// @param uSkyFill 0..180 = 100 @desc 空からの回り込み光の強さ (%)。影側の青み
// @param uCloudShade 0..200 = 100 @desc 雲が地表に落とす影の濃さ (%)
// @param uFogCurve 30..300 = 100 @desc 遠景が空に溶ける近さ (%)。下げると手前からかすむ
// @param uZenithFade 0..300 = 100 @desc 天頂へ向かう空の暗さ (%)
// @param uSunHalo 40..200 = 100 @desc 太陽側と反対側の空の色差の広がり (%)
// @param uSandPatch 0..250 = 100 @desc 砂の赤みの斑の濃さ (%)
// @param uValleyTone 0..250 = 100 @desc 谷間の砂の暗い茶色の強さ (%)
// @param uSlopeLight 0..250 = 100 @desc 斜面の白い照り返しの強さ (%)
// @param uCamPitch -40..40 = 0 @desc カメラの俯仰 (%)。負で下向き、正で上向き
// @param uCamYaw -60..60 = 0 @desc カメラの左右の振り (度)
// @param uRollOffset -180..180 = 0 @desc ロールの基準角 (度)。天地の傾き
// @param uLensZoom 60..200 = 100 @desc レンズの倍率 (%)。上げると望遠
// @param uFlightRadius 40..200 = 100 @desc 飛行ルートの旋回半径 (%)
// @param uVignetteAmt 0..160 = 100 @desc 周辺減光の強さ (%)。100 で元の強さ
uniform float uSlotIsA;   // 1=Slot A / 0=Slot B (B では背景を透過)
// @param uBgColor color = #000000 @desc 背景色。透ける部分 (Slot B で下が見える所) に敷く色
uniform vec3 uBgColor;
uniform float rollSpeed; uniform float speed;
uniform float uDuneHeight;  // 砂丘の高さ (%)
uniform float uDuneFreq;    // 砂丘の波長の細かさ (%)。上げると畝が密になる
uniform float uDuneGain;    // 細かい畝の重ね具合 (%)。上げると小さな起伏が強まる
uniform float uDuneAspect;  // 砂丘の筋の横方向の間隔 (%)。上げると畝が横に詰まる
uniform float uDuneShear;   // 砂丘の筋の斜め流れ (%)。0 でなし / 負で逆向き
uniform float uCrestSharp;  // 稜線の鋭さ (%)。0 でなだらか
uniform float uCloudAmount; // 空の雲の量 (%)。0 で雲なし
uniform float uCloudScale;  // 雲の模様の大きさ (%)。上げると細かく詰まる
uniform float uHazeBand;    // 地平線のもやの帯の細さ (%)。上げると細く締まる
uniform float uShadowSoft;  // 影の輪郭のやわらかさ (%)。上げるとくっきり
uniform float uDustAmount; // 地表の砂煙の量 (%)
uniform float uFlyHeight;   // 飛行高度 (%)
uniform float uSunAzimuth; // 太陽の方位 (度)。影の向きと空の明るい側が回る
uniform float uSunElevation; // 太陽の高さ (度)。下げると影が長く横から照らす
uniform vec3 uSkyTint; // 空の色味 (掛け算のティント)
uniform vec3 uSandTint; // 砂の色味 (掛け算のティント)
uniform vec3 uCloudTint; // 雲の色味 (掛け算のティント)
uniform vec3 uHazeTint; // 地平線のもやの色味 (掛け算のティント)
uniform vec3 uDustTint; // 砂煙の色味 (掛け算のティント)
uniform vec3 uMountainTint; // 遠景の山並みの色味 (掛け算のティント)
uniform float uSunPower; // 太陽光の強さ (%)。空光との釣り合いが変わる
uniform float uSkyFill; // 空からの回り込み光の強さ (%)。影側の青み
uniform float uCloudShade; // 雲が地表に落とす影の濃さ (%)
uniform float uFogCurve; // 遠景が空に溶ける近さ (%)。下げると手前からかすむ
uniform float uZenithFade; // 天頂へ向かう空の暗さ (%)
uniform float uSunHalo; // 太陽側と反対側の空の色の差の広がり (%)
uniform float uSandPatch; // 砂の赤みの斑の濃さ (%)
uniform float uValleyTone; // 谷間の砂の暗い茶色の強さ (%)
uniform float uSlopeLight; // 斜面の白い照り返しの強さ (%)
uniform float uCamPitch; // カメラの俯仰 (%)。負で下向き / 正で上向き
uniform float uCamYaw; // カメラの左右の振り (度)
uniform float uRollOffset; // ロールの基準角 (度)。天地の傾き
uniform float uLensZoom; // レンズの倍率 (%)。上げると望遠
uniform float uFlightRadius; // 飛行ルートの旋回半径 (%)
uniform float uVignetteAmt; // 周辺減光の強さ (%)
#define RAY_MAX_STEPS 96
#define RAY_MAX_DISTANCE 200.0
#define OBJECT_MIN_SURFACE_DISTANCE 0.01
#define RAY_MAX_STEPS_SHADOW 40
#define OBJECT_MIN_SURFACE_DISTANCE_SHADOW 0.04
#define OBJECT_MIN_SURFACE_DISTANCE_SHADOW_OFFSET (OBJECT_MIN_SURFACE_DISTANCE_SHADOW*1.1)
#define PI 3.1415926535897932384626433832795
#define DEBUG_RAY_DITHER
#define DEBUG_GRAIN_VIGNETTE
#define DEBUG_SAND_RIPPLES
#define DEBUG_SAND_SHADING
#define DEBUG_SAND_3POINT_NORMAL
#define DEBUG_CAMERA_FLY
#define DEBUG_SPECULAR
#define DEBUG_FOG_RENDER
#define DEBUG_DUST_RENDER
#define DEBUG_SAND_RENDER
#define DEBUG_CLOUD_RENDER
#define DEBUG_MOUNTAIN_RENDER
#define MAT_SKY 0
#define MAT_GROUND 1
#define LIGHT_SUN 0
#define LIGHT_SKY 1
#define SAND_COLOUR vec3(0.98,0.82,0.68)
struct camera { vec3 origin, forward, right, up; mat3 rotationMatrix; float roll, pitch, yaw; float zoom; };
struct ray { vec3 origin, direction; };
struct rayMarchHit { vec3 origin, surfaceNormal; float distance, dust; int materialId; int iteration; };
struct sphere { vec3 origin; float radius; };
vec3 sunDir = normalize(vec3(5.0, 4.0, 5.0));
vec3 getSun(){ if(uSunAzimuth != 0.0 || uSunElevation != 0.0){ float saz=atan(sunDir.x,sunDir.z)+uSunAzimuth*0.0174532925; float sel=asin(sunDir.y)+uSunElevation*0.0174532925; return vec3(sin(saz)*cos(sel),sin(sel),cos(saz)*cos(sel)); } return sunDir; }
mat3 rotateX(float pitch){ float c=cos(pitch),s=sin(pitch); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rotateY(float yaw){ float c=cos(yaw),s=sin(yaw); return mat3(c,0.,s, 0.,1.,0., -s,0.,c); }
mat3 rotateZ(float roll){ float c=cos(roll),s=sin(roll); return mat3(c,-s,0., s,c,0., 0.,0.,1.); }
mat3 eulerToMatrix(float roll, float pitch, float yaw){ return rotateZ(roll)*rotateX(pitch)*rotateY(yaw); }
ray getRay(vec2 uv, camera cam){ ray r; r.origin=cam.origin; vec3 center=r.origin+cam.forward*cam.zoom; vec3 isect=center+uv.x*cam.right+uv.y*cam.up; r.direction=normalize(isect-r.origin); return r; }
#define HE 702.566665305
#define HF 149.311292882
#define HG 446.230257362
#define HH 833.597411735
float hash11(float st){ return fract(sin(st)*HE); }
float hash21(vec2 st){ return fract(sin(dot(sin(st.xy),vec2(HE,HF)))*HG); }
float hash31(vec3 st){ return fract(sin(dot(sin(st),vec3(HE,HF,HG)))*HH); }
vec2 quinticInterpolation(vec2 x){ return x*x*x*(x*(x*6.-15.)+10.); }
float quinticInterpolation(float x){ return x*x*x*(x*(x*6.-15.)+10.); }
float valueNoise2du(vec2 sp){ vec2 pI=floor(sp),pF=fract(sp); float bl=hash21(pI),br=hash21(pI+vec2(1,0)),fl=hash21(pI+vec2(0,1)),fr=hash21(pI+vec2(1,1)); vec2 u=quinticInterpolation(pF); return mix(mix(bl,br,u.x),mix(fl,fr,u.x),u.y); }
float valueNoise1du(float sp){ float pI=floor(sp),pF=fract(sp); return mix(hash11(pI),hash11(pI+1.0),pF); }
float valueNoise1duw(float sp, float wrap){ float pI=floor(sp),pF=fract(sp); return mix(hash11(mod(pI,wrap)),hash11(mod(pI+1.0,wrap)),pF); }
float getCloudNoise(vec2 o, float time){ o.x-=time*0.1; o.y-=time*0.5; float r=valueNoise2du(o*0.3); r+=valueNoise2du(o*1.3)*0.66; r+=valueNoise2du(o*2.3)*0.33; r*=valueNoise2du(o*0.2); r*=0.5; return clamp(r,0.0,1.0); }
float getClouds(vec3 d, float time){ if(d.y<=0.04) return 0.0; vec2 s=d.xz; s*=1000.0/d.y; s*=0.001*(uCloudScale/100.0); return getCloudNoise(s,time)*(clamp(0.0,0.1,(d.y-0.04))*10.0)*(uCloudAmount/100.0); }
float getTerrainHeight(vec2 point){ if(uDuneAspect != 100.0){ point.x *= uDuneAspect / 100.0; } if(uDuneShear != 0.0){ point.x += point.y * uDuneShear / 100.0; } int oct=3; float lac=2.0,gain=0.5*(uDuneGain/100.0),amp=1.5*(uDuneHeight/100.0),freq=0.2*(uDuneFreq/100.0),h=0.0; for(int i=0;i<oct;i++){ float tt=sin(freq*point.x*0.5)*cos(freq*point.y+point.x)*0.5+0.5; if(uCrestSharp != 0.0){ tt = pow(max(tt,1e-4), 1.0+uCrestSharp/100.0); } h+=amp*tt; freq*=lac; amp*=gain; } return h; }
vec3 getTerrainNormal(vec2 point, float hc){ float hl=getTerrainHeight(point+vec2(-0.01,0.0)); float hf=getTerrainHeight(point+vec2(0.0,-0.01)); return normalize(vec3(hl-hc,0.01,hf-hc)); }
void getTerrainHit(vec3 cp, inout rayMarchHit hit, float minSD){ float hC=getTerrainHeight(cp.xz); float nd=(cp.y-hC); if(nd<hit.distance){ hit.distance=nd; hit.origin=cp; hit.surfaceNormal=getTerrainNormal(cp.xz,hC); hit.materialId=MAT_GROUND; } }
rayMarchHit GetRayMarchHit(vec3 cp, float minSD, float time){ rayMarchHit hit; hit.distance=RAY_MAX_DISTANCE; getTerrainHit(cp,hit,minSD); return hit; }
float map(float value, float min1, float max1, float min2, float max2){ return (value-min1)/(max1-min1)*(max2-min2)+min2; }
rayMarchHit RayMarch(ray r, float maxDistance, float minSD, int maxSteps, float time){
  float cd=0.0; rayMarchHit hit; float accDust=0.0, lastD=0.0; float maxDustD=maxDistance/2.0, dustMaxH=4.0;
  for(int i=0;i<maxSteps;i++){
    vec3 cp = r.origin + r.direction*cd;
    hit = GetRayMarchHit(cp, minSD, time);
    float tH=getTerrainHeight(cp.xz), dH=tH+dustMaxH;
    if(cd<=maxDustD && cp.y<dustMaxH){ float remY=map(cp.y,tH,dH,0.0,2.0*PI); float dust=lastD*(getCloudNoise(cp.xz*3.0,time*(20.0-(remY*0.002)))); dust*=sin(remY)*0.5+0.5; dust*=1.0-cd/maxDustD; accDust+=dust; }
    if(hit.distance>1.0){ if(cp.y+(r.direction.y*hit.distance)<=dH){ hit.distance=min(hit.distance,max((hit.distance*(cd/maxDustD)),1.0)); } }
    hit.iteration=i;
    if(hit.distance>0.0){ hit.distance*=mix(0.9,1.0,hash31(fract(cp+time))); }
    lastD=hit.distance; cd+=hit.distance;
    if(cd>=maxDistance || (cp.y>5.0 && r.direction.y>0.0) || (cp.y<0.0 && r.direction.y<0.0)){ hit.surfaceNormal=r.direction; hit.materialId=MAT_SKY; break; }
    else if(hit.distance>=0.0 && hit.distance<=minSD){ break; }
  }
  hit.distance=cd;
  hit.dust=clamp(0.2*(uDustAmount/100.0)*accDust*((cos(time*0.5)+cos(time*0.3))*0.25+0.5),0.0,1.0);
  return hit;
}
float getShadow(vec3 origin, vec3 dest, float soft, float time){ float cd=OBJECT_MIN_SURFACE_DISTANCE_SHADOW; float maxD=distance(dest,origin); vec3 dir=normalize(dest-origin); rayMarchHit h; float light=1.0; for(int i=0;i<RAY_MAX_STEPS_SHADOW;i++){ vec3 cp=origin+dir*cd; h=GetRayMarchHit(cp,99999.0,time); light=min(light,soft*h.distance/cd); cd+=h.distance; if(cd>maxD) break; else if(h.distance<OBJECT_MIN_SURFACE_DISTANCE_SHADOW){ light=0.0; break; } } return light; }
void getLight(vec3 point, vec3 normal, vec3 rd, out vec3 diffuseLight, out vec3 specularLight, float time){
  diffuseLight=vec3(0.0); specularLight=vec3(0.0);
  vec3 direction, colour; float brightness, shadow; vec3 specDir; float dp;
  float dust=(getCloudNoise(point.xz*3.0,time*20.0))*0.25;
  dust=1.0-clamp(1.2*dust*((cos(time*0.5)+cos(time*0.3))*0.25+0.5),0.0,1.0);
  colour=vec3(0.8,0.6,0.4); direction=getSun(); brightness=clamp(dot(direction,normal),0.0,1.0);
  shadow=getShadow(point+normal*OBJECT_MIN_SURFACE_DISTANCE_SHADOW_OFFSET, point+direction*RAY_MAX_DISTANCE*0.5, 10.0*(uShadowSoft/100.0), time);
  float cloudCover=max(1.0-getCloudNoise(point.xz*0.2,time)*(uCloudShade/100.0),0.0); brightness*=cloudCover; brightness*=dust; brightness*=shadow;
  float spec=hash21(floor(point.xz*100.0)/100.0);
  if(spec>0.98){ spec=(spec-0.98)*50.0; specDir=reflect(direction,normal); dp=dot(specDir,rd); specularLight+=colour*5.0*spec*pow(max(dp,0.0),5.0)*shadow; }
  diffuseLight+=colour*5.0*brightness*(uSunPower/100.0);
  colour=vec3(0.4,0.85,1.0); direction=normalize(vec3(0.0,1.0,0.0)); brightness=clamp(dot(direction,normal),0.0,1.0); brightness*=dust;
  spec=hash21(floor(point.xz*150.0)/150.0);
  if(spec>0.99){ spec=(spec-0.99)*100.0; specDir=normalize(reflect(direction,normal)); dp=dot(specDir,rd); specularLight+=colour*2.0*pow(max(dp,0.0),5.0); }
  diffuseLight+=colour*2.0*brightness*(uSkyFill/100.0);
}
vec3 getCameraPath(float time){ vec3 r; float R=40.0; if(uFlightRadius != 100.0){ R=40.0*(uFlightRadius/100.0); } r.y=((sin(time/2.0)*0.5+0.5)+(sin(time/6.0)+1.0)+(sin(time/15.0)+1.0)+3.0)*(uFlyHeight/100.0); r.x=(sin(time/10.0)*R)+sin(time/6.0)*5.0+sin(time/2.0)*3.0; r.z=(cos(time/10.0)*R)+sin(time/5.0)*9.0+sin(time/3.0)*2.0; return r; }
camera getCamera(vec3 origin, float roll, float pitch, float yaw, float zoom){ camera c; c.origin=origin; mat3 rm=eulerToMatrix(roll,pitch,yaw); c.forward=vec3(0.,0.,1.)*rm; c.right=vec3(1.,0.,0.)*rm; c.up=vec3(0.,1.,0.)*rm; c.rotationMatrix=rm; c.roll=roll; c.pitch=pitch; c.yaw=yaw; c.zoom=zoom; return c; }
camera getCamera(vec3 origin, vec3 forward, float roll, float zoom){ float yaw=atan(forward.x,forward.z); float pitch=asin(forward.y); return getCamera(origin,roll,pitch,yaw,zoom); }
camera getCameraFly(float time){
  vec3 c1=getCameraPath(time), c2=getCameraPath(time+0.5), c3=getCameraPath(time-0.5);
  vec3 fwd=normalize(c2-c1);
  if(uCamYaw != 0.0){ float cy=cos(uCamYaw*0.0174532925), sy=sin(uCamYaw*0.0174532925); fwd=vec3(fwd.x*cy+fwd.z*sy, fwd.y, -fwd.x*sy+fwd.z*cy); }
  if(uCamPitch != 0.0){ fwd=normalize(vec3(fwd.x, fwd.y+uCamPitch/100.0, fwd.z)); }
  float roll = time * rollSpeed;   // 連続ロールで 360° 天地反転
  if(uRollOffset != 0.0){ roll += uRollOffset*0.0174532925; }
  return getCamera(c1, fwd, roll, 0.5*(uLensZoom/100.0));
}
void mainImage(out vec4 fragColour, in vec2 fragCoord){
  float time = iTime * speed;
  vec2 uv = (fragCoord-0.5*iResolution.xy)/iResolution.y;
  camera cam = getCameraFly(time);
  ray r = getRay(uv, cam);
  rayMarchHit hit = RayMarch(r, RAY_MAX_DISTANCE, OBJECT_MIN_SURFACE_DISTANCE, RAY_MAX_STEPS, time);
  vec3 colour;
  float distanceFromSun = 1.0-(dot(getSun(),r.direction)*0.5+0.5);
  if(uSunHalo != 100.0){ distanceFromSun = clamp(distanceFromSun*(uSunHalo/100.0),0.0,1.0); }
  vec3 skyColour;
  if(r.direction.y < 0.0){ skyColour = mix(SAND_COLOUR*0.75, SAND_COLOUR*0.5, distanceFromSun); }
  else { skyColour = mix(vec3(0.4,0.85,1.0), vec3(0.1,0.2,0.25), distanceFromSun) - max(r.direction.y,0.0)*0.3*(uZenithFade/100.0); }
  skyColour *= 5.0;
  skyColour *= uSkyTint;
  if(r.direction.y > 0.0 && r.direction.y < 0.1875){
    float rayYaw = atan(r.direction.x, r.direction.z)/PI*0.5+0.5;
    float mountainDepth = 0.0; vec3 mountainColour = vec3(1.0);
    for(float i=0.0;i<6.0;i++){
      float mh = valueNoise1duw(i*1234.543 + rayYaw*30.0, 30.0)*2.0;
      mh += valueNoise1duw(i*7832.856 + rayYaw*60.0, 60.0)*1.0;
      mh += valueNoise1duw(i*5892.473 + rayYaw*120.0, 120.0)*0.5;
      mh += valueNoise1duw(i*2857.673 + rayYaw*180.0, 180.0)*0.25;
      mh *= 0.07-i*0.01;
      if(r.direction.y < mh){ mountainDepth=(i+1.0)/7.0; float maxH=(2.0+1.0+0.5+0.25)*(0.07-i*0.01); float ratio=mh/maxH; mountainDepth*=1.0-pow(1.0-ratio,3.6); mountainColour=mix(vec3(1.0),SAND_COLOUR*2.0,(i+1.0)/5.0); }
    }
    skyColour = mix(skyColour, mountainColour*uMountainTint, mountainDepth);
  }
  skyColour = mix(skyColour, mix(SAND_COLOUR*1.5, SAND_COLOUR, distanceFromSun)*3.0*uHazeTint, pow(1.0-abs(r.direction.y),20.0*(uHazeBand/100.0)));
  if(hit.materialId == MAT_SKY){
    float clouds = getClouds(r.direction, time);
    // 太陽ディスクは描かない(除去)。雲のみ。
    skyColour = mix(skyColour, vec3(3.0)*uCloudTint, clouds);
    colour = skyColour;
  } else if(hit.materialId == MAT_GROUND){
    vec3 sandColour = SAND_COLOUR;
    float offset = ((sin(35.0*hit.origin.x)*sin(2.0*hit.origin.y+5.0*hit.origin.x)*2.0-1.0)*0.4)*(smoothstep(0.3,2.0,1.7-hit.origin.y));
    hit.surfaceNormal.xy = normalize(hit.surfaceNormal.xy - offset);
    sandColour = mix(sandColour, vec3(1.0), smoothstep(0.0,1.0,dot(vec3(-1.0,0.0,0.0),hit.surfaceNormal))*(uSlopeLight/100.0));
    sandColour = mix(sandColour, vec3(0.8,0.6,0.6), smoothstep(0.0,2.0,(sin((hit.origin.x+hit.origin.z)*0.2)*cos((hit.origin.z+hit.origin.y)*0.2)*cos(hit.origin.y*0.1)*0.5+0.5))*(uSandPatch/100.0));
    sandColour = mix(sandColour, vec3(0.6,0.4,0.3), smoothstep(0.0,1.0,1.5-hit.origin.y)*(uValleyTone/100.0));
    colour = sandColour*uSandTint;
  } else { colour = vec3(1.0,0.0,1.0); }
  if(hit.materialId != MAT_SKY){
    vjDepth = exp(-hit.distance*0.03); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 diffuseLight, specularLight;
    getLight(hit.origin, hit.surfaceNormal, r.direction, diffuseLight, specularLight, time);
    colour = colour*diffuseLight + specularLight;
    colour = mix(colour, SAND_COLOUR*2.0*uDustTint, hit.dust);
    if(uFogCurve != 100.0){ colour = mix(colour, skyColour, pow((hit.distance/RAY_MAX_DISTANCE),3.0*(uFogCurve/100.0))); } else { colour = mix(colour, skyColour, pow((hit.distance/RAY_MAX_DISTANCE),3.0)); }
  }
  float exposure = 0.35;   // 太陽依存の動的露出は除去
  colour = pow(exposure*colour, vec3(1.0/2.2));
  colour = clamp(colour,0.0,1.0);
  vec2 vg = fragCoord.xy/iResolution.xy; vg *= 1.0-vg;
  float vignette = clamp(pow(vg.x*vg.y*5.0,0.5)+0.4,0.0,1.0);
  if(uVignetteAmt != 100.0){ vignette = clamp(1.0-(1.0-vignette)*(uVignetteAmt/100.0),0.05,1.0); }
  colour = vec3(1.0)-((vec3(1.0)-colour)/vignette);
  colour = clamp(colour,0.0,1.0);
  colour = 1.7*colour/(1.0+colour);
  colour = colour*colour*(3.0-2.0*colour);
  float mask = hit.materialId == MAT_SKY ? 0.0 : 1.0;
  if(mask < 0.5){ colour = (colour + uBgColor) * uSlotIsA; }
  fragColour = vec4(colour, mix(mask, 1.0, uSlotIsA));
}`
}
,
{
  name: "Krypto Planes (MdVBRy)",
  ch: ["","","",""],
  src: `// Shadertoy MdVBRy "Krypto Planes" (Aiekick) 改 — カメラ位置・方向をランダム化(look-at で特異点なし)+ spike で尖らせ、法線バンプで針状の宝石に。
//   原作の bump は iChannel0 テクスチャ依存のため手続きバンプに置換。
// @param speed 0..3 = 1 @desc 動きの速さ。前進と形の変化に掛かる。0 で止まる
// @param wild 0..2 = 1.0 @desc カメラの位置と向きのランダムな揺れの大きさ。0 で揺れなし
// @param spike 0..4 = 3.0 @desc 尖りの細かさと針状バンプの強さ。大きいほど折り畳みが密になる
// @param bright 0.3..3 = 1.5 @desc 全体の明るさ (出力への倍率)
// @param uPatternScale 75..135 = 100 @desc 結晶パターンの大きさ (%)。大きいほど目が粗い
// @param uPathSwing 0..160 = 100 @desc トンネルのうねりの振れ幅 (%)。0 でまっすぐ
// @param uCavity 96..125 = 100 @desc 空洞の広さ (%)。大きいほど広い
// @param uFineScale 40..250 = 100 @desc 細かい尖りの層の密度 (%)
// @param uBumpFreq 30..300 = 100 @desc 針状バンプの細かさ (%)
// @param uBumpDepth 0..400 = 100 @desc 針状バンプの深さ (%)。0 で滑らか
// @param uFogDensity 0..250 = 100 @desc 奥の霞の濃さ (%)。0 で霞なし
// @param uCamRoll -180..180 = 0 @desc カメラのロール角 (度)。0 で水平
// @param uFovWide 50..200 = 100 @desc 画角 (%)。大きいほど広角
// @param uLookX -100..100 = 0 @desc 視線の左右の振り (%)
// @param uLookY -100..100 = 0 @desc 視線の上下の振り (%)
// @param uCamShiftX -100..100 = 0 @desc カメラ位置の左右ずれ (%)
// @param uCamShiftY -100..100 = 0 @desc カメラ位置の上下ずれ (%)
// @param uLightAhead 0..300 = 100 @desc 光源までの前方距離 (%)。0 でカメラ位置
// @param uLightX -100..100 = 0 @desc 光源の左右ずれ (%)
// @param uLightY -100..100 = 0 @desc 光源の上下ずれ (%)
// @param uAmbient 0..160 = 100 @desc 環境光の強さ (%)。影の底上げ
// @param uSpecPower 30..600 = 100 @desc きらめきの鋭さ (%)。大きいほど点に絞られる
// @param uSpecGain 0..300 = 100 @desc 鏡面のきらめきの強さ (%)
// @param uRimPower 30..600 = 100 @desc 縁の光の絞り (%)。大きいほど細い縁
// @param uRimGain 0..300 = 100 @desc 縁の光の強さ (%)
// @param uGlowTemp 50..250 = 100 @desc 内側の発光の色温度 (%)。上げると赤から橙・黄へ
// @param uVignette 0..100 = 0 @desc 周辺の暗がりの強さ (%)
// @param uGlowColor color = #ffffff @desc 内側の発光へ掛ける色
// @param uSpecColor color = #ffffff @desc きらめきへ掛ける色
// @param uRimColor color = #ffffff @desc 縁の光へ掛ける色
// @param uFogColor color = #ffffff @desc 奥の霞へ掛ける色
uniform float speed; uniform float wild; uniform float spike; uniform float bright;
uniform float uPatternScale; // 結晶パターンの大きさ (%)。大きいほど目が粗い
uniform float uPathSwing;    // トンネルのうねりの振れ幅 (%)。0 でまっすぐ
uniform float uCavity;       // 空洞の広さ (%)。大きいほど広い
uniform float uFineScale;    // 細かい尖りの層の密度 (%)
uniform float uBumpFreq;     // 針状バンプの細かさ (%)
uniform float uBumpDepth;    // 針状バンプの深さ (%)。0 で滑らか
uniform float uFogDensity;   // 奥の霞の濃さ (%)。0 で霞なし
uniform float uCamRoll; // カメラのロール角 (度)。0 で水平
uniform float uFovWide; // 画角 (%)。大きいほど広角
uniform float uLookX; // 視線の左右の振り (%)
uniform float uLookY; // 視線の上下の振り (%)
uniform float uCamShiftX; // カメラ位置の左右ずれ (%)
uniform float uCamShiftY; // カメラ位置の上下ずれ (%)
uniform float uLightAhead; // 光源までの距離 (%)。0 でカメラ位置
uniform float uLightX; // 光源の左右ずれ (%)
uniform float uLightY; // 光源の上下ずれ (%)
uniform float uAmbient; // 環境光の強さ (%)。影の底上げ
uniform float uSpecPower; // きらめきの鋭さ (%)。大きいほど点に絞られる
uniform float uSpecGain; // 鏡面のきらめきの強さ (%)
uniform float uRimPower; // 縁の光の絞り (%)。大きいほど細い縁
uniform float uRimGain; // 縁の光の強さ (%)
uniform float uGlowTemp; // 内側の発光の色温度 (%)。上げると赤から橙・黄へ
uniform float uVignette; // 周辺の暗がり (%)
uniform vec3 uGlowColor; // 内側の発光の色 (掛け算)
uniform vec3 uSpecColor; // きらめきの色 (掛け算)
uniform vec3 uRimColor; // 縁の光の色 (掛け算)
uniform vec3 uFogColor; // 奥の霞の色 (掛け算)
mat3 getRotXMat(float a){return mat3(1.,0.,0.,0.,cos(a),-sin(a),0.,sin(a),cos(a));}
mat3 getRotYMat(float a){return mat3(cos(a),0.,sin(a),0.,1.,0.,-sin(a),0.,cos(a));}
mat3 getRotZMat(float a){return mat3(cos(a),-sin(a),0.,sin(a),cos(a),0.,0.,0.,1.);}
mat3 m1, m2;
vec2 path(float t){ return vec2(cos(t*0.08 + cos(t*0.1)*2.), sin(t*0.12 + sin(t*0.05)*2.5)) * (4.*(uPathSwing/100.0)); }
float pattern(vec3 p){ p = abs(fract(p*(.3*(uPatternScale/100.0))) - 0.5); return length(max(abs(p.x), abs(p.y)) - p.z); }
vec4 map(vec3 p){
  vec2 pa = path(p.z);
  p.xy -= pa;
  float a = pa.x * pa.y * 0.1;
  p.xy *= mat2(cos(a),-sin(a),sin(a),cos(a));
  float sc = 1.0 + spike*0.4;                        // spike で折り畳みを密に=細かい尖り
  float d0 = min(pattern(p*m1), pattern(p*m2));
  float d1 = min(pattern(p*3.*sc*(uFineScale/100.0)*m1), pattern(p*2.*sc*(uFineScale/100.0)*m2));
  float dist0 = dot(vec3(1)-clamp(d0,0.,1.),vec3(1));
  float dist1 = dot(vec3(1)-clamp(d1,0.,1.),vec3(d0));
  float mixF = clamp(0.35 + spike*0.25, 0.0, 0.99);
  float dist = mix(dist0, dist1, mixF);
  return vec4(1.47*(uCavity/100.0) - abs(cos(p.x*0.3)*p.y) - dist, vec3(step(dist,0.1)));
}
vec3 nor(vec3 pos, float k){
  vec3 eps = vec3(k,0.,0.);
  return normalize(vec3(
    map(pos+eps.xyy).x - map(pos-eps.xyy).x,
    map(pos+eps.yxy).x - map(pos-eps.yxy).x,
    map(pos+eps.yyx).x - map(pos-eps.yyx).x));
}
vec3 blackbody(float Temp){
  vec3 col = vec3(255.);
  col.x = 56100000. * pow(Temp,-1.5) + 148.;
  col.y = 100.04 * log(Temp) - 623.6;
  if(Temp > 6500.) col.y = 35200000. * pow(Temp,-1.5) + 184.;
  col.z = 194.18 * log(Temp) - 1448.6;
  col = clamp(col, 0., 255.)/255.;
  if(Temp < 1000.) col *= Temp/1000.;
  return col;
}
float SubDensityDeep(vec3 sp, float prec, float ms){
  float s = 0.;
  const int iter = 1;
  for(int i=0;i<iter;i++){ vec3 n = nor(sp,prec); sp -= n*ms; s += map(sp).x; }
  return 1. - s/(ms*float(iter));
}
float SubDensity1(vec3 p, float s){ vec3 n = nor(p,s); return map(p - n*s).x; }
// 針状バンプ: 法線を高周波で乱し、ジオメトリを変えず(=軽い)に「針で覆われた宝石」の見た目に。
vec3 needleBump(vec3 p, vec3 n){
  float f = (5.0 + spike*7.0) * (uBumpFreq/100.0);
  vec3 q = cos(p*f) * sin(p.yzx*f*0.7);
  return normalize(n + q * ((0.05 + spike*0.06) * (uBumpDepth/100.0)));
}
vec4 shade(vec3 ro, vec3 rd, float d, vec3 lp){
  vec3 p = ro + rd*d;
  float sb = SubDensityDeep(p, 0.01, 0.1);
  vec3 bb = blackbody((100.*sb + 100.)*(uGlowTemp/100.0));
  vec3 ld = normalize(lp - p);
  vec3 n = nor(p, .01);
  n = needleBump(p, n);                        // 針状バンプ
  vec3 refl = reflect(rd, n);
  float amb = 0.16*(uAmbient/100.0);                            // 環境光UP(暗さ解消)
  float diff = clamp(dot(n, ld), 0.0, 1.0);
  float fb = clamp(1. + dot(n, rd), 0.0, 1.0);
  float fre;
  if(uRimPower == 100.0){ fre = pow(fb, 10.); } else { fre = pow(fb, 10.*(uRimPower/100.0)); }
  fre *= (uRimGain/100.0);
        // 宝石のエッジ光
  float sb2 = clamp(dot(refl, ld), 0.0, 1.0);
  float spe;
  if(uSpecPower == 100.0){ spe = pow(sb2, 30.); } else { spe = pow(sb2, 30.*(uSpecPower/100.0)); }         // 鋭い鏡面(宝石のきらめき)
  float sss = 1. - SubDensity1(p*0.1, 0.1) * 0.5;
  vec4 rr = vec4(
    (diff + fre + bb.x*sss)*amb + diff*0.6,
    (diff + fre*1.5 + bb*sb + sss*0.3)*amb + spe*1.4 + fre*0.5 - diff*sss*0.05);
  if(uRimColor != vec3(1.0) || uGlowColor != vec3(1.0) || uSpecColor != vec3(1.0) || uSpecGain != 100.0){
    rr.yzw += (fre*1.5*amb + fre*0.5)*(uRimColor.grb - 1.0) + bb*sb*amb*(uGlowColor.grb - 1.0) + spe*1.4*((uSpecGain/100.0)*uSpecColor.grb - 1.0);
  }
  return rr;
}
void mainImage(out vec4 fragColor, in vec2 fragCoord){
  vec2 g = fragCoord.xy, si = iResolution.xy;
  m1 = getRotXMat(-7.) * getRotYMat(-5.) * getRotZMat(-3.);
  m2 = m1*m1;
  float time = iTime*speed*5.;
  float tt = iTime*speed*0.35;
  vec2 uv = (g+g-si)/si.y;
  // カメラ位置: 前進しつつ xy をランダムに漂わせる
  vec3 ro = vec3(0,0,time); ro.xy += path(ro.z);
  ro.xy += wild*3.0*vec2(sin(tt*0.6), sin(tt*0.8 + 1.0));
  ro.xy += vec2(uCamShiftX, uCamShiftY)*0.006;
  // カメラ方向: +z 前方を基準に 3D でランダムに振る(look-at 構成なので特異点なし)
  vec3 rov = normalize(vec3(wild*0.9*sin(tt*0.5) + uLookX*0.01, wild*0.9*sin(tt*0.7 + 2.0) + uLookY*0.01, 1.0));
  vec3 camUp = normalize(vec3(wild*0.5*sin(tt*0.4 + 1.0), 1.0, wild*0.3*sin(tt*0.9)));
  float lz = 3.0*(uLightAhead/100.0);
  vec3 lp = vec3(path(ro.z + lz), ro.z + lz);
  if(uLightX != 0.0 || uLightY != 0.0){ lp.xy += vec2(uLightX, uLightY)*0.1; }
  vec2 fov = vec2(0.75, 0.9)*(uFovWide/100.0);
  vec3 u = normalize(cross(camUp, rov));
  vec3 v = cross(rov, u);
  float cr = uCamRoll*0.0174533;
  vec3 u2 = u*cos(cr) + v*sin(cr);
  v = v*cos(cr) - u*sin(cr);
  u = u2;
  vec3 rd = normalize(rov + uv.x*u*fov.x + uv.y*v*fov.y);
  float s = 1., d = 0.;
  for(int i=0;i<52;i++){ if(d*d/s > 1e5) break; d += s = map(ro + rd*d).x * .6; }
  vjDepth = exp(-d*0.1); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
  vec4 f = shade(ro, rd, d, lp);
  f = f.zyww + f.x*0.2;
  f = mix(f, vec4(vec3(0.8)*uFogColor, 0.8), 1.0 - exp(-0.01*d*d*(uFogDensity/100.0)));
  if(uVignette != 0.0){ f *= max(1.0 - (uVignette/100.0)*0.3*dot(uv,uv), 0.0); }
  fragColor = sqrt(f*f*f*1.5*bright);
}`
}
,
{
  name: "Viscous Drip (ttVcRt/tlKcDd)",
  ch: ["","","",""],
  src: `// Shadertoy ttVcRt "Day 405"(積層する波の粘り/したたり)を、tlKcDd "Day 410" のカラーパレットで彩色して取り込み。
// @param speed 0..3 = 1 @desc 波の動きの速さ。0 で止まる
// @param colShift -6..6 = 0 @desc 層の色の位相をずらす量。値で色味が回る
// @param colSpeed 0..3 = 1 @desc 色が流れ変わる速さ。0 で固定
// @param uWaveFreq 50..200 = 100 @desc 波の細かさ (%)
// @param uWaveHeight 40..200 = 100 @desc 波の振れ幅 (%)
// @param uSliceSpread 50..150 = 100 @desc 積層の縦の広がり (%)
// @param uSliceCount 100..180 = 180 @desc 描く層の数。小さいと上の層が省かれる
// @param uLineWidth 20..800 = 100 @desc 縁線の太さ (%)
// @param uPhaseSway 0..250 = 100 @desc 波の位相のうねり (%)。粘り具合
// @param uEnvelope 0..300 = 100 @desc 左右の端で波を消す包絡の揺れ (%)
// @param uRowBeat 30..300 = 100 @desc 縦方向の振幅変調の速さ (%)
// @param uFillAmount 0..200 = 100 @desc 塗り (粘り) の濃さ (%)
// @param uLayerTilt -60..60 = 0 @desc 層の傾き (%)
// @param uLayerCurve -100..100 = 0 @desc 層の弓なりの曲がり (%)。正で下に垂れ、負で上に反る
// @param uLayerShear -100..100 = 0 @desc 層ごとの横ずれ (%)。波が斜めに流れる
// @param uCenterX -50..50 = 0 @desc 構図の左右位置 (%)
// @param uCenterY -30..30 = 0 @desc 構図の上下位置 (%)
// @param uRotate -90..90 = 0 @desc 構図の回転 (度)
// @param uStretchX 50..200 = 100 @desc 横の伸縮 (%)。大きいほど横に詰まる
// @param uEdgeSoft 30..400 = 100 @desc 縁のにじみ幅 (%)
// @param uLineBright 30..160 = 100 @desc 縁線の明るさ (%)
// @param uPalBands 20..200 = 100 @desc 層ごとの色の縞の細かさ (%)
// @param uVignetteAmt 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uGrainAmt 0..100 = 0 @desc フィルムグレインの量 (%)
// @param uLineTint color = #ffffff @desc 縁線へ掛けるティント色
// @param uFillTint color = #ffffff @desc 塗りへ掛けるティント色
uniform float uSlotIsA;   // 1=Slot A / 0=Slot B (B では背景を透過)
// @param uBgColor color = #000000 @desc 背景色。透ける部分 (Slot B で下が見える所) に敷く色
uniform vec3 uBgColor;
uniform float speed; uniform float colShift; uniform float colSpeed;
uniform float uWaveFreq; // 波の細かさ (%)
uniform float uWaveHeight; // 波の振れ幅 (%)
uniform float uSliceSpread; // 積層の縦の広がり (%)
uniform float uSliceCount; // 描く層の数
uniform float uLineWidth; // 縁線の太さ (%)
uniform float uPhaseSway; // 波の位相のうねり (%)。粘り具合
uniform float uEnvelope; // 左右の端で波を消す包絡の揺れ (%)
uniform float uRowBeat; // 縦方向の振幅変調の速さ (%)
uniform float uFillAmount; // 塗り (粘り) の濃さ (%)
uniform float uLayerTilt; // 層の傾き (%)
uniform float uLayerCurve; // 層の弓なりの曲がり (%)。正で下に垂れ、負で上に反る
uniform float uLayerShear; // 層ごとの横ずれ (%)。波が斜めに流れる
uniform float uCenterX; // 構図の左右位置 (%)
uniform float uCenterY; // 構図の上下位置 (%)
uniform float uRotate; // 構図の回転 (度)
uniform float uStretchX; // 横の伸縮 (%)。大きいほど横に詰まる
uniform float uEdgeSoft; // 縁のにじみ幅 (%)
uniform float uLineBright; // 縁線の明るさ (%)
uniform float uPalBands; // 層ごとの色の縞の細かさ (%)
uniform float uVignetteAmt; // 周辺減光 (%)
uniform float uGrainAmt; // フィルムグレイン (%)
uniform vec3 uLineTint; // 縁線の色味
uniform vec3 uFillTint; // 塗りの色味
#define pal(a,b,c,d,e) ((a)+(b)*sin((c)*(d)+(e)))
#define slices 180.
const float disp = 0.4;
const float eps = 0.01;
const float width = 0.00035;
float fun(float p, float py){
  float T = iTime*speed;
  float f = sin(p*(uWaveFreq/100.0) + T + cos(py*0.05 + sin(p))*0.7*(uPhaseSway/100.0))*sin(py*0.1*(uRowBeat/100.0) + T*0.2);
  f *= mix(
    smoothstep(0.,1., abs(p + sin(py)*0.1*(uEnvelope/100.0))),
    smoothstep(0.,1., abs(p + sin(py*0.3 + T)*0.1*(uEnvelope/100.0))),
    0.5 + sin(T*0.4)*0.5);
  return f*disp*(uWaveHeight/100.0);
}
float graph(float y, float fn0, float fn1, float pixelSize){
  return smoothstep(pixelSize, 0., abs(fn0-y)/length(vec2((fn1-fn0)/eps,1.)) - width*(uLineWidth/100.0));
}
float graphNoAbs(float y, float fn0, float fn1, float pixelSize){
  return smoothstep(pixelSize, 0., -(fn0-y)/length(vec2((fn1-fn0)/eps,1.)) - width*(uLineWidth/100.0));
}
void mainImage(out vec4 fragColor, in vec2 fragCoord){
  float T = iTime*speed, TC = iTime*colSpeed;
  vec2 uv = (fragCoord - 0.5*iResolution.xy)/iResolution.y;
  vec3 col = vec3(0);
  float coverage = 0.0;
  float pixelSize = dFdx(uv.x)*1.25*(uEdgeSoft/100.0);
  vec2 uv0 = uv;
  if(uCenterX != 0.0 || uCenterY != 0.0){ uv -= vec2(uCenterX, uCenterY)/100.0; }
  if(uRotate != 0.0){ float ra = radians(uRotate); uv = mat2(cos(ra), -sin(ra), sin(ra), cos(ra))*uv; }
  uv.x *= (uStretchX/100.0);
  for(float i = 0.; i < slices; i++){
    if(i >= uSliceCount) break;
    vec2 p = uv + vec2(0., i/slices*2.*(uSliceSpread/100.0) - 0.8);
    if(uLayerTilt != 0.0){ p.y += uv.x*uLayerTilt/100.0; }
    if(uLayerCurve != 0.0){ p.y += uv.x*uv.x*uLayerCurve/100.0; }
    float funIdx = p.x;
    if(uLayerShear != 0.0){ funIdx += i/slices*uLayerShear/100.0; }
    float f0 = fun(funIdx, i), f1 = fun(funIdx + eps, i);
    // tlKcDd のパレットで各スライスを彩色(紫〜赤〜青)
    vec3 c = pal(0.5, vec3(0.6,0.05,0.15), vec3(4.9,1.,9.), 1., i/slices*22.*(uPalBands/100.0) + TC + colShift);
    float gFill = graphNoAbs(p.y, f0, f1, pixelSize);
    float gLine = graph(p.y, f0, f1, pixelSize);
    col = mix(col, c*c*0.7*(uFillAmount/100.0)*uFillTint, gFill);   // 塗り(粘り)
    col = mix(col, c*2.0*(uLineBright/100.0)*uLineTint,  gLine);    // 縁(したたる線)
    coverage = mix(coverage, 1.0, gFill);
    coverage = mix(coverage, 1.0, gLine);
    vjDepth = mix(vjDepth, (i + 1.0)/slices, clamp(max(gFill, gLine), 0.0, 1.0)); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    col = max(col, 0.);
  }
  col = pow(col, vec3(0.4545));
  if(uVignetteAmt != 0.0){ col *= 1.0 - uVignetteAmt/100.0*clamp(dot(uv0, uv0)*1.6, 0.0, 1.0); }
  if(uGrainAmt != 0.0){ col += (fract(sin(dot(fragCoord, vec2(12.9898, 78.233)) + iTime)*43758.5453) - 0.5)*uGrainAmt/100.0*0.25 * mix(coverage, 1.0, uSlotIsA); }
  col += uBgColor * (1.0 - coverage) * uSlotIsA;
  fragColor = vec4(col, mix(coverage, 1.0, uSlotIsA));
}`
}
,
{
  name: "Fractal Junkyard Glitch (dsBGRh)",
  ch: ["","","",""],
  src: `// Shadertoy dsBGRh "Fractal junkyard (3D)" 改 — 形状(ジオメトリ)を過剰グリッチ。
//   折り畳み座標を 3D セルごとにステップ状変位/量子化 → フラクタルの形自体が破断・ズレる。画面(2D)グリッチは無し。
// @param speed 0..4 = 1 @desc 動きの速さ。前進・視線の回転・ワープの時間に掛かる。0 で止まる
// @param glitch 0..2.5 = 1.3 @desc 形状グリッチの強さ。セルごとに破片がずれる量。0 でなし
// @param warp 0..2.5 = 1.0 @desc sin によるゆがみの強さ。時間で流動する。0 でなし
// @param scatter 0..2 = 1.0 @desc 破片分布の偏り。大きいほど格子が崩れて密度にムラが出る
// @param density 0..1 = 1.0 @desc 残す破片の割合。0 に近いほど破片が減って透過する
// @param uFolds 4..6 = 6 @desc 折り畳みの段数 (4〜6)。少ないほど形が単純になる
// @param uCellScale 80..130 = 100 @desc フラクタル全体の大きさ (%)
// @param uShell 70..140 = 100 @desc 破片の殻の厚み (%)
// @param uFlowSlant -30..30 = 0 @desc 流れの横ずらし (%)。0 で奥行きだけ
// @param uBlockCount 3..12 = 6 @desc ブロック量子化の格子数。glitch が大きいときに効く
// @param uShardDensity 60..160 = 100 @desc 破片セルの細かさ (%)
// @param uBigShards 0..40 = 15 @desc 強く飛ばすセルの割合 (%)
// @param uBigPush 30..400 = 100 @desc 強く飛ばすセルのずれの大きさ (%)
// @param uFoldShift 90..115 = 100 @desc 折り畳みのオフセット (%)。フラクタルの形が変わる
// @param uDepthFog 0..200 = 100 @desc 奥行きによる明るさの上乗せ (%)
// @param uFov 50..200 = 100 @desc 画角 (%)。上げると広角で奥行きが強まる
// @param uRoll -180..180 = 0 @desc 画面の回転 (度)。視線まわりに傾ける
// @param uLookYaw -180..180 = 0 @desc 視線の左右の向きのオフセット (度)
// @param uLookPitch -90..90 = 0 @desc 視線の上下の向きのオフセット (度)
// @param uBodyGain 40..200 = 100 @desc 破片そのものの明るさ (%)。奥行きの白みは変えない
// @param uTintColor color = #ffffff @desc 破片の色へ掛けるティント
// @param uFogColor color = #ffffff @desc 奥行きの白みへ掛ける色
// @param uBandFreq 0..400 = 0 @desc 奥行きに沿った明暗の縞の細かさ (%)。0 で縞なし
// @param uGrain 0..100 = 0 @desc 破片に乗せる粒状ノイズの量 (%)
// @param uVignette 0..100 = 0 @desc 画面周辺の減光 (%)
uniform float speed; uniform float glitch; uniform float warp; uniform float scatter; uniform float density;
uniform float uFolds; // 折り畳みの段数 (3..6)
uniform float uCellScale; // フラクタル全体の大きさ (%)
uniform float uShell; // 破片の殻の厚み (%)
uniform float uFlowSlant; // 流れの横ずらし (%)。0 で奥行きだけ
uniform float uBlockCount; // ブロック量子化の格子数
uniform float uShardDensity; // 破片セルの細かさ (%)
uniform float uBigShards; // 強く飛ばすセルの割合 (%)
uniform float uBigPush; // 強く飛ばすセルのずれの大きさ (%)
uniform float uFoldShift; // 折り畳みのオフセット (%)。フラクタルの形が変わる
uniform float uDepthFog; // 奥行きによる明るさの上乗せ (%)
uniform float uFov; // 画角 (%)。上げると広角で奥行きが強まる
uniform float uRoll; // 画面の回転 (度)。視線まわりに傾ける
uniform float uLookYaw; // 視線の左右の向きのオフセット (度)
uniform float uLookPitch; // 視線の上下の向きのオフセット (度)
uniform float uBodyGain; // 破片そのものの明るさ (%)。奥行きの白み (uDepthFog) は変えない
uniform vec3 uTintColor; // 破片の色のティント (掛け算)。白で無変化
uniform vec3 uFogColor; // 奥行きの白みの色 (掛け算)。白で無変化
uniform float uBandFreq; // 奥行きに沿った明暗の縞の細かさ (%)。0 で縞なし
uniform float uGrain; // 破片に乗せる粒状ノイズの量 (%)
uniform float uVignette; // 画面周辺の減光 (%)
#define r iResolution
#define EPSILON .001
#define MAX_DIST 40.0
#define rot(a) mat2(cos(a),sin(a),-sin(a),cos(a))
vec3 hash33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
vec3 spaghetti_d(vec3 uv, float gl, float gt){
  // ★ ワープ/ゆがみ: sin ドメインワープ(時間で流動 + glitch ステップ gt でガクガク)。非厳密化でレイマーチも歪む=グリッチ感。
  float wt = iTime*speed;
  uv += warp * 0.16 * vec3(sin(uv.z*5.0 + wt*2.0 + gt),
                           sin(uv.x*6.0 - wt*1.6 + gt*1.7),
                           cos(uv.y*5.5 + wt*2.4 + gt*1.1));
  uv += warp * 0.08 * sin(uv.zxy*11.0 - wt*3.0);
  // ★ 分布の偏り: 粗いセルごとの恒常オフセットで格子を崩す + 低周波ワープで密度にムラ(時間に依らない安定した偏り)
  uv += scatter * (hash33(floor(uv*1.4) + 9.7) - 0.5) * 0.85;
  uv += scatter * 0.5 * vec3(sin(uv.y*0.9 + 2.1), sin(uv.z*0.8 - 1.3), sin(uv.x*1.1 + 0.5));
  // ★ 形状グリッチ: 折り畳み前の座標を 3D セルごとにステップ状変位 → フラクタルの形が破断・ズレる
  vec3 cell = floor(uv*1.4 + gt);                                  // セルをさらに大きく = 破片を大きく・少なく
  vec3 j = hash33(cell) - 0.5;
  float on = step(0.85, hash33(cell + 4.1).x);                     // 強く飛ばすセルをさらに減らす
  uv += j * gl * (0.22 + on*0.85);
  uv = mix(uv, floor(uv*6.0)/6.0, 0.4*clamp(gl - 0.6, 0.0, 1.0));   // ブロック量子化(gl 大で)
  vec3 col = vec3(0.);
  for(int k = 0; k < 6; k++){
    vec3 offset = vec3(uv.x+.35, uv.y+.35, uv.z-uv.x);
    uv = abs(fract(uv.yzx+offset.zxy)-.5);
    col = vec3(col.yz, uv.x-uv.y);
  }
  return col;
}
bool gCustom;
int gNF;
vec3 spaghetti(vec3 uv, float gl, float gt){
  // ★ ワープ/ゆがみ: sin ドメインワープ(時間で流動 + glitch ステップ gt でガクガク)。非厳密化でレイマーチも歪む=グリッチ感。
  float wt = iTime*speed;
  uv += warp * 0.16 * vec3(sin(uv.z*5.0 + wt*2.0 + gt),
                           sin(uv.x*6.0 - wt*1.6 + gt*1.7),
                           cos(uv.y*5.5 + wt*2.4 + gt*1.1));
  uv += warp * 0.08 * sin(uv.zxy*11.0 - wt*3.0);
  // ★ 分布の偏り: 粗いセルごとの恒常オフセットで格子を崩す + 低周波ワープで密度にムラ(時間に依らない安定した偏り)
  uv += scatter * (hash33(floor(uv*1.4) + 9.7) - 0.5) * 0.85;
  uv += scatter * 0.5 * vec3(sin(uv.y*0.9 + 2.1), sin(uv.z*0.8 - 1.3), sin(uv.x*1.1 + 0.5));
  // ★ 形状グリッチ: 折り畳み前の座標を 3D セルごとにステップ状変位 → フラクタルの形が破断・ズレる
  vec3 cell = floor(uv*(1.4*(uShardDensity/100.0)) + gt);                                  // セルをさらに大きく = 破片を大きく・少なく
  vec3 j = hash33(cell) - 0.5;
  float thr = 0.85;
  if(uBigShards != 15.0){ thr = 1.0 - uBigShards/100.0; }
  float on = step(thr, hash33(cell + 4.1).x);                     // 強く飛ばすセルをさらに減らす
  uv += j * gl * (0.22 + on*0.85*(uBigPush/100.0));
  uv = mix(uv, floor(uv*uBlockCount)/uBlockCount, 0.4*clamp(gl - 0.6, 0.0, 1.0));   // ブロック量子化(gl 大で)
  vec3 col = vec3(0.);
  for(int k = 0; k < 6; k++){
    if(k < gNF){
    vec3 offset = vec3(uv.x+.35*(uFoldShift/100.0), uv.y+.35*(uFoldShift/100.0), uv.z-uv.x);
    uv = abs(fract(uv.yzx+offset.zxy)-.5);
    col = vec3(col.yz, uv.x-uv.y);
    }
  }
  return col;
}
void mainImage(out vec4 o, in vec2 U){
  float t = iTime*4.*speed;
  float gt = floor(iTime*7.0);                 // 形状グリッチの時間ステップ(カクカク切り替わる)
  vec2 uv = U/r.xy;
  // ★ カメラ位置固定 + 360° 3D 回転(前進せず、視線を回す)。対称面を避けた非対称位置(中心分割を防ぐ)
  vec3 ro = vec3(1.3, 6.35, 0.7);
  vec3 dir = normalize(vec3(uv-.5, .5));
  if(uFov != 100.0 || uRoll != 0.0){
    vec2 q = uv-.5;
    float ra = uRoll*0.0174533;
    q = mat2(cos(ra),sin(ra),-sin(ra),cos(ra))*q;
    dir = normalize(vec3(q, .5*(uFov/100.0)));
  }
  float ya = iTime*speed*0.4, pa = iTime*speed*0.25;
  dir.xz *= rot(ya); dir.yz *= rot(pa);
  if(uLookYaw != 0.0){ dir.xz *= rot(uLookYaw*0.0174533); }
  if(uLookPitch != 0.0){ dir.yz *= rot(uLookPitch*0.0174533); }
  vec3 flow = vec3(0., 0., t);
  if(uFlowSlant != 0.0){ flow.x = t*uFlowSlant/100.0; }                  // フラクタルを流して動きを維持
  vec3 p = ro;
  float l1 = 0.; vec3 col = vec3(0.); float hit = 0.0; vec3 hp = p;
  float dens = clamp(density, 0.0, 1.0);
  gNF = int(uFolds + 0.5);
  gCustom = (uFolds != 6.0 || uCellScale != 100.0 || uShell != 100.0 || uBigShards != 15.0 || uBlockCount != 6.0 || uShardDensity != 100.0 || uBigPush != 100.0 || uFoldShift != 100.0);
  if(!gCustom){
  for(int i=0;i<72;i++){
    col = spaghetti_d((p + flow)/16., glitch, gt);
    float sd1 = col.z - .14;
    if(-sd1 < EPSILON*(length(l1)+1.0)){ hit = 1.0; hp = p + flow; break; }
    if(l1 > MAX_DIST){ break; }
    p += dir*(-sd1);
    l1 = distance(p, ro);
  }
  } else {
  for(int i=0;i<72;i++){
    col = spaghetti((p + flow)/(16.*(uCellScale/100.0)), glitch, gt);
    float sd1 = col.z - .14*(uShell/100.0);
    if(-sd1 < EPSILON*(length(l1)+1.0)){ hit = 1.0; hp = p + flow; break; }
    if(l1 > MAX_DIST){ break; }
    p += dir*(-sd1);
    l1 = distance(p, ro);
  }
  }
  o = (vec4(col/2., 0) + l1/100.0*(uDepthFog/100.0)) * 3.0;
  if(uBodyGain != 100.0 || uTintColor != vec3(1.0) || uFogColor != vec3(1.0) || uBandFreq != 0.0 || uGrain != 0.0){
    vec3 body = col/2.*(uBodyGain/100.0)*uTintColor;
    vec3 fogc = vec3(l1/100.0*(uDepthFog/100.0))*uFogColor;
    o.rgb = (body + fogc) * 3.0;
    if(uBandFreq != 0.0){ o.rgb *= 1.0 - 0.8*(0.5 + 0.5*sin(l1*uBandFreq/100.0*4.0)); }
    if(uGrain != 0.0){ o.rgb += (fract(sin(dot(U, vec2(12.9898,78.233)) + gt)*43758.5453) - 0.5) * uGrain/100.0 * 0.6; }
  }
  if(uVignette != 0.0){ o.rgb *= 1.0 - uVignette/100.0*0.8*smoothstep(0.25, 0.75, length(uv-.5)); }
  // 空間充填フラクタルなので、低周波の滑らかな場でヒット点を間引く。破片の形・色を保ったまま
  // 大きな連続した透明領域(黒)を作る。合成は Slot A の rgb のみ表示するため、off/ミスは
  // rgb を黒にして背景を見せる。dens 小 → off が増え破片が減って Slot B(透過背景)が見える。
  float fld = sin(hp.x*0.9 + hp.z*0.63) + sin(hp.y*0.765 - hp.z*0.45 + 1.7) + sin((hp.x+hp.y)*0.54 + hp.z*0.36 + 3.1);
  float keep = hit * step(1.0 - dens, 0.5 + fld*0.16667);
  vjDepth = keep * clamp(1.0 - l1/MAX_DIST, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
  o.rgb *= keep;
  o.a = keep;
}`
}

,
{
  name: "Deterioration (3dBSW3)",
  ch: ["","","",""],
  src: `// Shadertoy 3dBSW3 "Deterioration" (@blokatt) — 2D fbm の流動(ほぼそのまま移植)。
// @param speed 0..3 = 1 @desc 動きの速さ。ノイズの流れ・脈動・ゆっくりした回転に掛かる。0 で止まる
// @param uOctaves 4..10 = 10 @desc 重ねるノイズの層数。多いほど細部が増える
// @param uLacunarity 70..130 = 100 @desc 層ごとの細かくなり方 (%)
// @param uGain 60..120 = 100 @desc 層ごとの振幅の残り方 (%)。上げると細部が強まる
// @param uWarpStrength 20..250 = 100 @desc ノイズによる渦 (角度のゆがみ) の強さ (%)
// @param uWarpReach 30..200 = 100 @desc ゆがみの到達距離 (%)。上げると色の流れが大きくずれる
// @param uBreathe 0..300 = 100 @desc ズームの脈動の振れ幅 (%)。0 で止まる
// @param uZoomBase 0..200 = 100 @desc ノイズの基本の拡大 (%)。上げると模様が膨らむ
// @param uChannelSplit 0..300 = 100 @desc RGB 3 チャンネルの流れ方のずれ (%)。0 でモノクロに揃う
// @param uVignetteRadius 30..300 = 100 @desc 周辺の暗がりの外径 (%)
// @param uVignetteDepth 0..300 = 100 @desc 周辺の暗がりの濃さ (%)。0 で無し
// @param uTwist -300..300 = 0 @desc 中心からの距離に比例したねじれ (%)。0 でなし
// @param uStretch 50..200 = 100 @desc 横方向の引き伸ばし (%)
// @param uMirrorAxis -100..100 = 0 @desc 左右の鏡像の折り返し位置 (%)。0 でなし
// @param uCenterX -100..100 = 0 @desc 模様の中心の左右位置 (%)。ねじれ・鏡像・回転の中心も動く
// @param uCenterY -100..100 = 0 @desc 模様の中心の上下位置 (%)
// @param uTurn -180..180 = 0 @desc 模様の向きを固定で回す角度 (度)
// @param uLens -100..100 = 0 @desc 中心の膨らみ (正) と絞り (負) のレンズ歪み (%)
// @param uShear -200..200 = 0 @desc 上下で横にずらす斜め流し (%)。0 でなし
// @param uFoldSectors 0..12 = 0 @desc 放射状の折り返し数。2 以上で万華鏡、0 / 1 でなし
// @param uWarpBias -180..180 = 0 @desc 渦の向きの底上げ角 (度)。色の流れる向きが一様に回る
// @param uRidge 0..70 = 0 @desc 稜線化 (%)。上げると雲が山の尾根のような筋になる
// @param uBands 0..10 = 0 @desc 階調の段数。3 以上で等高線風、0〜2 でなめらか
// @param uGrain 0..100 = 0 @desc 粒状ノイズの量 (%)。毎フレーム揺れる
// @param uChromaOffset -100..100 = 0 @desc RGB の模様を左右へずらす量 (%)。色収差
// @param uVignetteTint color = #ffffff @desc 周辺の暗がりの色へ掛けるティント
// @param uShadowTint color = #ffffff @desc 暗部へ掛けるティント色
// @param uHighlightTint color = #ffffff @desc 明部へ掛けるティント色
uniform float speed;
uniform float uOctaves; // 重ねるノイズの層数。既定 10
uniform float uLacunarity; // 層ごとの細かくなり方 (%)
uniform float uGain; // 層ごとの振幅の残り方 (%)。上げると細部が強まる
uniform float uWarpStrength; // ノイズによる渦 (角度のゆがみ) の強さ (%)
uniform float uWarpReach; // ゆがみの到達距離 (%)。上げると色の流れが大きくずれる
uniform float uBreathe; // ズームの脈動の振れ幅 (%)。0 で止まる
uniform float uZoomBase; // ノイズの基本の拡大 (%)。上げると模様が膨らむ
uniform float uChannelSplit; // RGB 3 チャンネルの流れ方のずれ (%)。0 でモノクロに揃う
uniform float uVignetteRadius; // 周辺の暗がりの外径 (%)
uniform float uVignetteDepth; // 周辺の暗がりの濃さ (%)。0 で無し
uniform float uTwist; // 中心からの距離に比例したねじれ (%)。0 でなし
uniform float uStretch; // 横方向の引き伸ばし (%)
uniform float uMirrorAxis; // 左右の鏡像の折り返し位置 (%)。0 でなし / 正負で折り目が左右へ動く
uniform float uCenterX; // 模様の中心の左右位置 (%)。ねじれ・鏡像・回転の中心も動く
uniform float uCenterY; // 模様の中心の上下位置 (%)
uniform float uTurn; // 模様の向きを固定で回す角度 (度)
uniform float uLens; // 中心の膨らみ(+) / 絞り(-) のレンズ歪み (%)
uniform float uShear; // 上下で横にずらす斜め流し (%)。0 でなし
uniform float uFoldSectors; // 放射状の折り返し数。0〜1 でなし / 2 以上で万華鏡
uniform float uWarpBias; // 渦の向きの底上げ角 (度)。色の流れる向きが一様に回る
uniform float uRidge; // 稜線化 (%)。上げると雲が山の尾根のような筋になる
uniform float uBands; // 階調の段数。0〜2 でなめらか / 3 以上で等高線風
uniform float uGrain; // 粒状ノイズの量 (%)。毎フレーム揺れる
uniform float uChromaOffset; // RGB の模様を左右へずらす量 (%)。色収差
uniform vec3 uVignetteTint; // 周辺の暗がりの色の掛け (白で元と同じ)
uniform vec3 uShadowTint; // 暗部への色の掛け (白で元と同じ)
uniform vec3 uHighlightTint; // 明部への色の掛け (白で元と同じ)
mat2 dtRot(float a){ return mat2(cos(a),-sin(a),sin(a),cos(a)); }
float dtRand(vec2 uv){ return fract(sin(dot(vec2(12.9898,78.233), uv)) * 43758.5453123); }
float dtVN(vec2 uv){ vec2 i=fract(uv); vec2 f=floor(uv); float a=dtRand(f),b=dtRand(f+vec2(1,0)),c=dtRand(f+vec2(0,1)),d=dtRand(f+vec2(1,1)); return mix(mix(a,b,i.x),mix(c,d,i.x),i.y); }
float dtFbm(vec2 uv){ float T=iTime*speed; float v=0.,amp=.75; float z=(20.*(uBreathe/100.)*sin(T*.2))+30.*(uZoomBase/100.); for(int i=0;i<10;++i){ if(i >= int(uOctaves + 0.5)) break; v+=dtVN(uv+(z*uv*.05)+(T*.1))*amp; uv*=3.25*(uLacunarity/100.); amp*=.5*(uGain/100.); } return v; }
void mainImage(out vec4 o, in vec2 fc){
  float T=iTime*speed;
  vec2 uv=fc/iResolution.xy-.5; vec2 oldUV=uv; uv.x*=iResolution.x/iResolution.y*(uStretch/100.);
  if(uMirrorAxis != 0.0){ float mc = uMirrorAxis / 100.0 * 0.6; uv.x = abs(uv.x - mc) + mc; }
  if(uTwist != 0.0){ float ta = length(uv) * uTwist / 100.0; float ca = cos(ta), sa = sin(ta); uv = mat2(ca, -sa, sa, ca) * uv; }
  if(uCenterX != 0.0 || uCenterY != 0.0){ uv -= vec2(uCenterX, uCenterY) / 100.0 * 0.5; }
  if(uShear != 0.0){ uv.x += uv.y * uShear / 100.0; }
  if(uLens != 0.0){ uv *= 1.0 + uLens / 100.0 * 2.0 * dot(uv, uv); }
  if(uFoldSectors >= 2.0){ float sn = floor(uFoldSectors + 0.5); float sw = 6.2831853 / sn; float sa = atan(uv.y, uv.x); sa = abs(mod(sa + sw * 0.5, sw) - sw * 0.5); uv = length(uv) * vec2(cos(sa), sin(sa)); }
  if(uTurn != 0.0){ float tu = uTurn * 0.0174533; float cu = cos(tu), su = sin(tu); uv = mat2(cu, -su, su, cu) * uv; }
  uv *= dtRot(T*.02);
  mat2 ang=dtRot(dtFbm(uv)*(uWarpStrength/100.) + uWarpBias * 0.0174533);
  vec2 v0=vec2(5.456,-2.8112), v1=vec2(5.476,-2.8122), v2=vec2(5.486,-2.8132);
  if(uChannelSplit != 100.0){ v1 = v0 + (v1 - v0) * (uChannelSplit / 100.0); v2 = v0 + (v2 - v0) * (uChannelSplit / 100.0); }
  v0 *= (uWarpReach/100.); v1 *= (uWarpReach/100.); v2 *= (uWarpReach/100.);
  vec2 u0=uv, u1=uv, u2=uv;
  if(uChromaOffset != 0.0){ vec2 cd = vec2(uChromaOffset / 100.0 * 0.15, 0.0); u0 = uv - cd; u2 = uv + cd; }
  vec3 c = vec3(dtFbm((v0*ang)+u0), dtFbm((v1*ang)+u1), dtFbm((v2*ang)+u2));
  if(uRidge != 0.0){ c = mix(c, 1.0 - 2.5 * abs(c - 0.75), uRidge / 100.0); }
  float vg = smoothstep(.1,1.*(uVignetteRadius/100.),length(oldUV))*(uVignetteDepth/100.);
  vec3 vgv = vec3(vg);
  if(uVignetteTint != vec3(1.0)){ vgv *= uVignetteTint; }
  c = c - vgv;
  if(uBands >= 3.0){ float nb = floor(uBands + 0.5); c = floor(c * nb + 0.5) / nb; }
  vjDepth = clamp(c.g, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
  if(uShadowTint != vec3(1.0) || uHighlightTint != vec3(1.0)){
    float lm = clamp(dot(c, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
    c *= mix(uShadowTint, vec3(1.0), smoothstep(0.0, 0.6, lm));
    c *= mix(vec3(1.0), uHighlightTint, smoothstep(0.4, 1.0, lm));
  }
  if(uGrain != 0.0){ c += (dtRand(fc + fract(iTime) * 100.0) - 0.5) * (uGrain / 100.0) * 0.4; }
  o=vec4(c, 1.);
}`
}
,
{
  name: "Diffraction Grating (Ds2XRd)",
  ch: ["","","",""],
  src: `// Shadertoy Ds2XRd "[phreax] diffraction grating" 改 — キューブマップ反射を手続き環境に置換して取り込み。
// @param speed 0..3 = 1 @desc トーラスの回転の速さ。0 で止まる
// @param uTorusRadius 70..140 = 100 @desc トーラスの大きさ (%)
// @param uTwist 0..600 = 100 @desc 断面のねじれ回数 (%)。100 ごとに半回転、0 でねじれなし
// @param uBarWidth 70..150 = 100 @desc 断面の幅 (%)
// @param uBarHeight 70..150 = 100 @desc 断面の高さ (%)
// @param uCorner 0..500 = 100 @desc 断面の角の丸み (%)。0 で鋭い角
// @param uSplitOuter 0..200 = 100 @desc 断面の外側の分割の開き (%)
// @param uSplitInner 0..200 = 100 @desc 断面の内側の分割の開き (%)
// @param uStripeCount 20..300 = 100 @desc 表面の縞の本数 (%)
// @param uGroove 40..160 = 100 @desc 回折格子の溝の間隔 (%)。虹の帯の出方が変わる
// @param uLightSpread 0..200 = 100 @desc 左右のライトの離れ具合 (%)。0 で両方が正面
// @param uCenterX -100..100 = 0 @desc トーラスの左右位置 (%)
// @param uCenterY -100..100 = 0 @desc トーラスの上下位置 (%)
// @param uViewRoll -180..180 = 0 @desc 画面全体の回転 (度)。ライトは回らない
// @param uTiltPitch -180..180 = 0 @desc トーラスの前後の傾きの基準角 (度)
// @param uTiltYaw -180..180 = 0 @desc トーラスの左右の傾きの基準角 (度)
// @param uBarSkew -40..40 = 0 @desc 断面の斜めの歪み (%)。平行四辺形状になる
// @param uLightLift -70..70 = 0 @desc 左右ライトの高さの開き (%)。正で左が上、右が下
// @param uLightDist 40..300 = 100 @desc ライトまでの奥行き (%)。遠いほど平行光に近い
// @param uLightGain 30..200 = 100 @desc 左右ライトの当たりの強さ (%)。環境反射との釣り合い
// @param uLightTintL color = #ffffff @desc 左ライトへ掛けるティント色
// @param uLightTintR color = #ffffff @desc 右ライトへ掛けるティント色
// @param uEnvTint color = #ffffff @desc 映り込む環境へ掛けるティント色
// @param uRainbowGain 0..300 = 100 @desc 回折の虹の強さ (%)
// @param uRainbowShift -150..150 = 0 @desc 虹の色の出る位置のずれ。帯の色順が変わる
// @param uStripeDepth 0..200 = 100 @desc 表面の縞の濃さ (%)
// @param uReflectMix 0..180 = 100 @desc 環境の映り込みの混ざり (%)
// @param uEnvTurn -180..180 = 0 @desc 映り込む環境の向き (度)
// @param uBumpStrength 0..800 = 100 @desc 表面の格子状の凹凸の強さ (%)
uniform float speed;
uniform float uTorusRadius; // トーラスの大きさ (%)
uniform float uTwist;       // 断面のねじれ回数 (%)。100 ごとに半回転。0 でねじれなし
uniform float uBarWidth;    // 断面の幅 (%)
uniform float uBarHeight;   // 断面の高さ (%)
uniform float uCorner;      // 断面の角の丸み (%)。0 で鋭い角
uniform float uSplitOuter;  // 断面の外側の分割の開き (%)
uniform float uSplitInner;  // 断面の内側の分割の開き (%)
uniform float uStripeCount; // 表面の縞の本数 (%)
uniform float uGroove;      // 回折格子の溝の間隔 (%)。虹の帯の出方が変わる
uniform float uLightSpread; // 左右のライトの離れ具合 (%)。0 で両方が正面
uniform float uCenterX; // トーラスの左右位置 (%)
uniform float uCenterY; // トーラスの上下位置 (%)
uniform float uViewRoll; // 画面全体の回転 (度)。ライトは回らない
uniform float uTiltPitch; // トーラスの前後の傾きの基準角 (度)
uniform float uTiltYaw; // トーラスの左右の傾きの基準角 (度)
uniform float uBarSkew; // 断面の斜めの歪み (%)。平行四辺形状になる
uniform float uLightLift; // 左右ライトの高さの開き (%)。正で左が上 / 右が下
uniform float uLightDist; // ライトまでの奥行き (%)。遠いほど平行光に近い
uniform float uLightGain; // 左右ライトの当たりの強さ (%)。環境反射との釣り合い
uniform vec3 uLightTintL; // 左ライトの色味 (掛け算のティント)
uniform vec3 uLightTintR; // 右ライトの色味 (掛け算のティント)
uniform vec3 uEnvTint; // 映り込む環境の色味 (掛け算のティント)
uniform float uRainbowGain; // 回折の虹の強さ (%)
uniform float uRainbowShift; // 虹の色の出る位置のずれ。帯の色順が変わる
uniform float uStripeDepth; // 表面の縞の濃さ (%)
uniform float uReflectMix; // 環境の映り込みの混ざり (%)
uniform float uEnvTurn; // 映り込む環境の向き (度)
uniform float uBumpStrength; // 表面の格子状の凹凸の強さ (%)
#define PI 3.141592
#define SIN(x) (sin(x)*.5+.5)
#define BUMP_EPS 0.004
float tt;
mat2 gR1; mat2 gR2;
mat2 dgrot(float a){ return mat2(cos(a),-sin(a),sin(a),cos(a)); }
vec3 bump3y(vec3 x, vec3 yoffset){ vec3 y=1.-x*x; y=clamp((y-yoffset),vec3(0),vec3(1)); return y; }
float dgrand(vec2 c){ return fract(sin(dot(c.xy, vec2(12.9898,78.233)))*43758.5453); }
float dgrect(vec2 p, vec2 b, float r){ vec2 d=abs(p)-(b-r); return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
void pixarONB(vec3 n, out vec3 b1, out vec3 b2){ float s=sign(n.z); float a=-1.0/(s+n.z); float b=n.x*n.y*a; b1=vec3(1.0+s*n.x*n.x*a, s*b, -s*n.x); b2=vec3(b, s+n.y*n.y*a, -n.y); }
vec3 invGamma(vec3 c){ return pow(c, vec3(2.2)); }
vec3 gamma(vec3 c){ return pow(c, vec3(1./2.2)); }
vec3 waveSpectrum(float w){
  if(w>700.0||w<400.0) return vec3(0);
  float x=fract((w-400.0)/300.0);
  const vec3 c1=vec3(3.54585104,2.93225262,2.41593945), x1=vec3(0.69549072,0.49228336,0.27699880), y1=vec3(0.02312639,0.15225084,0.52607955);
  const vec3 c2=vec3(3.90307140,3.21182957,3.96587128), x2=vec3(0.11748627,0.86755042,0.66077860), y2=vec3(0.84897130,0.88445281,0.73949448);
  vec3 col=bump3y(c1*(x-x1),y1)+bump3y(c2*(x-x2),y2);
  return invGamma(col);
}
vec3 diffraction(vec3 rd, vec3 n, vec3 td, vec3 l, float d){
  float cL=dot(l,td), cV=dot(rd,td); float u=abs(cL-cV);
  if(u==0.) return vec3(0);
  vec3 col=waveSpectrum(u*d+uRainbowShift);
  return clamp(col, vec3(0), vec3(1));
}
vec3 transform(vec3 p){ p.yz*=gR1; p.yx*=gR2; return p; }
vec2 torusUV(vec3 p){ p=transform(p); float a=atan(p.z,p.x); float r=length(p.zx); return vec2(r,a); }
float dgmap(vec3 p){
  float edge=0.02*(uCorner/100.0); p=transform(p);
  float r=1.4*(uTorusRadius/100.0); vec2 cp=vec2(length(p.xz)-r, p.y);
  float rev=.5*floor(uTwist/100.0+0.5); float a=atan(p.z,p.x);
  cp*=dgrot(rev*a);
  cp.x += cp.y*(uBarSkew/100.0);
  cp=abs(cp)-1.*(uSplitOuter/100.0)*SIN(tt); cp=abs(cp)-(uSplitInner/100.0)*SIN(tt);
  return .3*dgrect(cp.xy, vec2(.3*(uBarWidth/100.0), .3*(uBarHeight/100.0)), edge);
}
float gridSurf(vec3 p){ p.z+=.3*tt; p=abs(mod(p*2.,1.*0.125)-0.0125); float x=min(p.x,min(p.z,p.y))/0.03125; return clamp(x,0.,1.); }
vec3 doBumpMap(vec3 p, vec3 nor, float bf){ const float eps=BUMP_EPS; float ref=gridSurf(p); vec3 g=vec3(gridSurf(vec3(p.x-eps,p.y,p.z))-ref, gridSurf(vec3(p.x,p.y-eps,p.z))-ref, gridSurf(vec3(p.x,p.y,p.z-eps))-ref)/eps; g-=nor*dot(nor,g); return normalize(nor+bf*g); }
float raymarch(vec3 ro, vec3 rd, float steps){ float t=0.,d=0.; vec3 p=ro; for(float i=.0;i<steps;i++){ d=dgmap(p); if(abs(d)<0.0001) return t; if(t>100.) break; t+=d; p+=rd*d; } return 1000.; }  // 収束=実ヒット / 未収束(素通り)=1000(=背景)
vec3 dgEnv(vec3 rd){ float y=rd.y*0.5+0.5; vec3 sky=mix(vec3(0.06,0.09,0.15), vec3(0.32,0.42,0.60), y); sky+=0.35*pow(max(0.,rd.y),4.0); return sky; }
void mainImage(out vec4 fragColor, in vec2 fragCoord){
  vec2 uv=(fragCoord-.5*iResolution.xy)/iResolution.y;
  tt=.6*iTime*speed;
  float rA = PI*.25+tt; float rB = PI*.25+.75*tt;
  if(uTiltPitch != 0.0){ rA += uTiltPitch*0.0174532925; }
  if(uTiltYaw != 0.0){ rB += uTiltYaw*0.0174532925; }
  gR1 = dgrot(rA); gR2 = dgrot(rB);
  vec3 ro=vec3(uv*6.,-4.), rd=vec3(0,0,1.), lp=vec3(3.*(uLightSpread/100.0),0.,-5), lp2=vec3(-3.*(uLightSpread/100.0),0.,-5);
  lp.z *= (uLightDist/100.0); lp2.z *= (uLightDist/100.0);
  if(uLightLift != 0.0){ lp.y += uLightLift*0.03; lp2.y -= uLightLift*0.03; }
  if(uViewRoll != 0.0){ float vr=uViewRoll*0.0174532925; ro.xy = mat2(cos(vr),-sin(vr),sin(vr),cos(vr))*ro.xy; }
  if(uCenterX != 0.0 || uCenterY != 0.0){ ro.xy -= vec2(uCenterX,uCenterY)*0.03; }
  vec3 col=vec3(0);
  vec2 e=vec2(0.0035,-0.0035);
  vec3 lc1=vec3(0.745,0.761,0.976), lc2=vec3(0.573,0.922,0.969);
  float steps=180.;
  float t=raymarch(ro, rd, steps);
  vec3 p=ro+t*rd;
  vec3 n=normalize(e.xyy*dgmap(p+e.xyy)+e.yyx*dgmap(p+e.yyx)+e.yxy*dgmap(p+e.yxy)+e.xxx*dgmap(p+e.xxx));
  vec2 tuv=torusUV(p);
  n=doBumpMap(vec3(tuv.x,0.,tuv.y*2.*PI), n, .001*(uBumpStrength/100.0));
  vec3 colForAlpha = vec3(0.0);   // alpha 判定専用: 高周波の縞・反射・ディザを含めないマクロな陰影
  if(t < 50.){
    float dgRz = 1.4*(uTorusRadius/100.0) + 0.6;
    vjDepth = clamp(1.0 - (t - (4.0 - dgRz)) / (2.0*dgRz), 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 l=normalize(lp-p), l2=normalize(lp2-p);
    float dif=max(dot(n,l),.0), dif2=max(dot(n,l2),.0);
    float sss=smoothstep(0.,1.,dgmap(p+l*.4))/.4;
    vec3 td=vec3(tuv.x,tuv.y,0.).yxz;
    vec3 tangent,bitangent; pixarONB(n,tangent,bitangent); tangent=normalize(tangent); bitangent=normalize(bitangent);
    mat3 tbn=mat3(tangent,bitangent,n);
    vec3 ll=normalize(vec3(0.,1,0));
    vec3 difr=diffraction(-rd, n, normalize(tbn*td), ll, 700.*(uGroove/100.0));
    col += (.6*(uLightGain/100.0))*(lc1*uLightTintL*dif+lc2*uLightTintR*dif2)+difr*(uRainbowGain/100.0);
    colForAlpha = col;   // 縞パターン・環境反射ミックスより前のマクロ輝度(高周波成分を含まない)
    col = mix(col, col*(smoothstep(0.,1.,sin(tuv.y*(150.*(uStripeCount/100.0))+10.*tt))), .5*(uStripeDepth/100.0));
    // 反射(元はキューブマップ)→ 手続き環境
    vec3 refl = reflect(rd, n); refl.yz*=dgrot(PI*.8+uEnvTurn*0.0174532925);
    vec3 renv = invGamma(dgEnv(refl));
    col = mix(col, .7*renv*uEnvTint, .5*(uReflectMix/100.0));
  } else {
    col = invGamma(col);
    colForAlpha = col;
  }
  // 背景(レイ素通り)は rgba=0 で即返す。元コードはここにもディザ(負値あり)を加えてから
  // gamma=pow を通すため NaN が発生し、NaN は合成の mix() に係数 0 でも伝染して
  // 「B に置いても背景が消えない」「A に置くと B までディザ化」の原因になっていた。
  if(t >= 100.){ fragColor = vec4(0.0); return; }
  // alpha は縞模様(150周期の diffraction ライン)・反射・ディザノイズ・ガンマ補正より前の
  // マクロな陰影輝度で決める(高周波成分で alpha がチラつくのを防ぐ)。
  float lumPre = dot(colForAlpha, vec3(0.299, 0.587, 0.114));
  float alpha = smoothstep(0.05, 0.30, lumPre);
  col += mix(-0.5/255.0, 0.5/255.0, dgrand(uv));
  col *= mix(.2, 1., (1.5-pow(dot(uv,uv),.5)));
  col = gamma(max(col, vec3(0.0)));   // 負のディザを pow に入れない(NaN 防止)
  fragColor = vec4(col, alpha);
}`
}
,
{
  name: "Tunnel of Bones (3lByWh)",
  ch: ["","","",""],
  src: `// "Tunnel of Bones" 改 — チューブ網(2場が同時に0=繋がった管) / 固定カメラ+3Dランダム方向。based on 3lByWh
// @param speed 0..3 = 1 @desc 動きの速さ。網のうねりとカメラの揺らぎに掛かる。0 で止まる
// @param seed 0..6.3 = 0 @desc 網の形とカメラ位置を変える値。見る場所が変わる
// @param enaDist 0..8 = 2.5 @desc カメラに近い骨がエナメル質へ変わる距離。0 で変化なし
// @param sparse 0..1 = 0.65 @desc 管の細さ。大きいほど細い管だけが残る
// @param uNetScale 60..170 = 100 @desc 管網の細かさ (%)。大きいほど管が細かく入り組む
// @param uWriggle 60..125 = 100 @desc 管ののたうち量 (%)。0 でゆるい直線的な網
// @param uWriggleFreq 80..125 = 100 @desc のたうちの波長 (%)。大きいほど細かくくねる
// @param uFieldRatio 80..130 = 100 @desc 2 つの場の周波数比 (%)。管の交わり方が変わる
// @param uTubeSquare 0..100 = 0 @desc 管の断面を角張らせる量 (%)。0 で丸
// @param uSheen 30..300 = 100 @desc 骨表面のハイライトの鋭さ (%)
// @param uBanding 0..100 = 0 @desc 骨の長さ方向の縞 (節) の濃さ (%)
// @param uFog 0..120 = 0 @desc 遠くの骨が闇に沈む度合い (%)
// @param uTubeAspect 70..140 = 100 @desc 管の断面の縦横比 (%)。小さいと偏平になり、大きいと逆向きに偏平になる
// @param uFov 50..200 = 100 @desc 画角 (%)。大きいほど広角
// @param uRoll -180..180 = 0 @desc カメラの回転 (度)
// @param uLookYaw -180..180 = 0 @desc 視線の向きの左右のずらし (度)
// @param uLookPitch -60..60 = 0 @desc 視線の向きの上下のずらし (度)
// @param uEyeShiftX -60..60 = 0 @desc カメラ位置の移動 X。別の場所の管網を見る
// @param uEyeShiftY -40..60 = 0 @desc カメラ位置の移動 Y
// @param uEyeShiftZ -40..40 = 0 @desc カメラ位置の移動 Z
// @param uLightX -40..40 = 0 @desc 光源のカメラからのずれ X。陰影の向きが変わる
// @param uLightY -40..40 = 0 @desc 光源のカメラからのずれ Y
// @param uLightZ -40..40 = 0 @desc 光源のカメラからのずれ Z
// @param uRimLight 0..300 = 0 @desc 輪郭に沿った青白いリムライト (%)
// @param uOcclusion 0..100 = 0 @desc 管の込み入った所の陰 (%)
// @param uMottle 0..100 = 0 @desc 骨の表面の染み・まだらの濃さ (%)
// @param uGrain 0..100 = 0 @desc 画面のざらつき (%)
// @param uBoneTint color = #ffffff @desc 骨の地色へ掛けるティント色
// @param uGlossTint color = #ffffff @desc 光沢へ掛けるティント色
// @param uEnamelTint color = #ffffff @desc めり込み時のエナメル質へ掛けるティント色
uniform float speed; uniform float seed; uniform float enaDist; uniform float sparse;
uniform float uNetScale;    // 管網の細かさ (%)。大きいほど管が細かく入り組む
uniform float uWriggle;     // 管ののたうち量 (%)。0 でゆるい直線的な網
uniform float uWriggleFreq; // のたうちの波長 (%)。大きいほど細かくくねる
uniform float uFieldRatio;  // 2 つの場の周波数比 (%)。管の交わり方が変わる
uniform float uTubeSquare;  // 管の断面を角張らせる量 (%)。0 で丸
uniform float uSheen;       // 骨表面のハイライトの鋭さ (%)
uniform float uBanding;     // 骨の長さ方向の縞 (節) の濃さ (%)
uniform float uFog;         // 遠くの骨が闇に沈む度合い (%)
uniform float uTubeAspect;  // 管の断面の縦横比 (%)。小さいと偏平に / 大きいと逆向きに偏平に
uniform float uFov;         // 画角 (%)。大きいほど広角
uniform float uRoll;        // カメラの回転 (度)
uniform float uLookYaw;     // 視線の向きの左右のずらし (度)
uniform float uLookPitch;   // 視線の向きの上下のずらし (度)
uniform float uEyeShiftX;   // カメラ位置の移動 X。別の場所の管網を見る
uniform float uEyeShiftY;   // カメラ位置の移動 Y
uniform float uEyeShiftZ;   // カメラ位置の移動 Z
uniform float uLightX;      // 光源のカメラからのずれ X。陰影の向きが変わる
uniform float uLightY;      // 光源のカメラからのずれ Y
uniform float uLightZ;      // 光源のカメラからのずれ Z
uniform float uRimLight;    // 輪郭に沿った青白いリムライト (%)
uniform float uOcclusion;   // 管の込み入った所の陰 (%)
uniform float uMottle;      // 骨の表面の染み・まだら (%)
uniform float uGrain;       // 画面のざらつき (%)
uniform vec3 uBoneTint;     // 骨の地色へ掛けるティント
uniform vec3 uGlossTint;    // 光沢へ掛けるティント
uniform vec3 uEnamelTint;   // めり込み時のエナメル質へ掛けるティント
#define bnrot(a) mat2(cos(a),sin(a),-sin(a),cos(a))
const int MAX_MARCHING_STEPS = 260;
const float MIN_DIST = 0.0, MAX_DIST = 10000.0, EPSILON = 0.01;
const float bscale = EPSILON;
// チューブ網: 2つの場が同時に≈0 になる曲線 = 長く繋がった細い管(破片が出ない)。sparse で細く
float sceneSDF(vec3 p){
  float S = 0.06 * (uNetScale / 100.0);                          // 世界→フィールド周波数
  vec3 q = p * S;
  q.xy *= bnrot(seed); q.yz *= bnrot(seed*0.6);   // seed で網の形が変わる
  float t = iTime*speed*0.15;
  q += 0.7*(uWriggle / 100.0)*sin(q.yzx*(1.5*(uWriggleFreq / 100.0)) + t);             // のたうつワープ(骨っぽく)
  q += 0.4*(uWriggle / 100.0)*sin(q.zxy*(2.9*(uWriggleFreq / 100.0)) - t*1.3);
  float g1 = dot(sin(q + t*0.5),      cos(q.zxy - t*0.4));
  float g2 = dot(sin(q*(1.3*(uFieldRatio / 100.0)) - t*0.35), cos(q.yzx + t*0.5));
  g2 *= uTubeAspect / 100.0;
  float rad = 0.36 - sparse*0.24;          // sparse で管を細く(0.36→0.12)
  float tube = length(vec2(g1, g2)) - rad;
  if(uTubeSquare != 0.0){ tube = mix(length(vec2(g1, g2)), max(abs(g1), abs(g2)), uTubeSquare / 100.0) - rad; }
  return tube / S * 0.35;                   // 世界単位へ(0.35=リプシッツ安全係数)
}
vec3 surface_color(vec3 p){
  return vec3(0.74, 0.73, 0.70);   // フラットな近白クリーム(SDF高周波サンプリングのモアレを排除)
}
float march(vec3 eye, vec3 rd, float start, float end){
  float depth=start;
  for(int i=0;i<MAX_MARCHING_STEPS;i++){
    float dist = sceneSDF(eye+depth*rd);                      // 空洞クリアランスなし=管を切らずに繋げる
    if(dist < EPSILON*(1.0+depth*bscale/10.0)) return depth;
    depth += dist * 0.58;                                     // 保守的ステップ(tube SDF の安全マージン)
    if(depth >= end) return end;
  }
  return end;
}
vec3 rayDirection(float fov, vec2 sz, vec2 fc){ vec2 xy=fc-sz/2.0; float z=sz.y/tan(radians(fov)/2.0); return normalize(vec3(xy,-z)); }
vec3 estimateNormal(vec3 p, float e){
  vec2 k = vec2(e, 0.0);
  return normalize(vec3(
    sceneSDF(p+k.xyy)-sceneSDF(p-k.xyy),
    sceneSDF(p+k.yxy)-sceneSDF(p-k.yxy),
    sceneSDF(p+k.yyx)-sceneSDF(p-k.yyx)));
}
vec3 phongContrib(vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye, vec3 N, vec3 lpos){
  vec3 L=normalize(lpos-p), V=normalize(eye-p), R=normalize(reflect(-L,N));
  float dotLN=dot(L,N), dotRV=dot(R,V);
  if(dotLN<0.0) return vec3(0.0);
  if(dotRV<0.0) return vec3(0.8)*(k_d*dotLN);
  return vec3(0.8)*(k_d*dotLN + k_s*pow(dotRV,alpha));
}
mat3 viewMatrix(vec3 eye, vec3 center, vec3 up){ vec3 f=normalize(center-eye), s=normalize(cross(f,up)), u=cross(s,f); return mat3(s,u,-f); }
// めり込み時のエナメル質: クリーム基調 + 温かいSSS + 冷たいfresnel + 強い光沢 + 微パール
vec3 enamelShade(vec3 p, vec3 rd, vec3 eye){
  vec3 n = estimateNormal(p, max(EPSILON, length(p-eye)*0.002));
  vec3 L = normalize(eye - p);
  float dif = clamp(dot(n, L), 0.0, 1.0);
  float fres = pow(1.0 - dif, 3.0);
  float spe = pow(clamp(dot(reflect(-L, n), L), 0.0, 1.0), 180.0);
  vec3 cream = vec3(0.95, 0.92, 0.85);
  vec3 warm  = vec3(1.0, 0.94, 0.84);
  vec3 cool  = vec3(0.72, 0.83, 1.0);
  vec3 c = mix(cream, warm, 0.4) * (0.62 + 0.38*dif);
  c += cool * fres * 0.5;
  c += vec3(1.0) * spe * 0.9;
  c += 0.05*vec3(sin(p.x*3.0), sin(p.y*3.0+2.0), sin(p.z*3.0+4.0));
  return c;
}
void mainImage(out vec4 fragColor, in vec2 fragCoord){
  vec3 viewDir = rayDirection(45.0*(uFov/100.0), iResolution.xy, fragCoord);
  if(uRoll != 0.0){ viewDir.xy *= bnrot(uRoll*0.0174533); }
  // 固定カメラ + 3D ランダム方向(スクロールせず全天を揺らいで向く。線形項なし=net drift 0)
  float tt = iTime*speed;
  float ya = 3.14*sin(tt*0.081 + seed) + 2.0*sin(tt*0.049 + seed*2.0) + 1.3*sin(tt*0.113 + seed*3.0);
  float pa = 1.4*sin(tt*0.067 + seed*3.0) + 0.8*sin(tt*0.043 + seed) + 0.5*sin(tt*0.101 + seed*1.7);
  if(uLookYaw != 0.0 || uLookPitch != 0.0){ ya += uLookYaw*0.0174533; pa += uLookPitch*0.0174533; }
  viewDir.xz *= bnrot(ya);
  viewDir.yz *= bnrot(pa);
  vec3 worldDir = viewDir;
  vec3 eye = vec3(17.0, 11.0, 5.0) + vec3(seed*40.0, seed*23.0, seed*31.0);   // 固定位置(seedで場所)
  if(uEyeShiftX != 0.0 || uEyeShiftY != 0.0 || uEyeShiftZ != 0.0){ eye += vec3(uEyeShiftX, uEyeShiftY, uEyeShiftZ); }
  float dist = march(eye, worldDir, MIN_DIST, MAX_DIST);
  if(dist > MAX_DIST - EPSILON){ fragColor = vec4(0.0); return; }
  vjDepth = exp(-dist*0.01); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
  vec3 p = eye + dist*worldDir;
  vec3 nrm = estimateNormal(p, max(EPSILON, dist*0.002));   // 法線epsは距離スケール(遠方のモアレ防止)
  vec3 K_a = surface_color(p)*uBoneTint;
  if(uMottle != 0.0){ K_a *= 1.0 - (uMottle/100.0)*0.6*(0.5 + 0.5*sin(p.x*0.35)*sin(p.y*0.31 + 1.0)*sin(p.z*0.29 + 2.0)); }
  vec3 K_d = K_a, K_s = vec3(1.0)*uGlossTint;
  vec3 color = 0.5*vec3(1.0)*K_a + phongContrib(K_d, K_s, 100.0 * (uSheen / 100.0), p, eye, nrm, eye + vec3(uLightX, uLightY, uLightZ));
  // めり込み(表面が極近 = dist が小)→ 全面エナメル質へブレンド
  float emb = 1.0 - smoothstep(0.0, max(enaDist, 1e-3), dist);
  color = mix(color, enamelShade(p, worldDir, eye)*uEnamelTint, emb);
  if(uRimLight != 0.0){ color += vec3(0.6, 0.75, 1.0)*pow(1.0 - max(dot(nrm, -worldDir), 0.0), 3.0)*(uRimLight/100.0)*0.6; }
  if(uOcclusion != 0.0){
    float ao = 0.0;
    for(int k = 1; k <= 3; k++){ float h = float(k)*0.7; ao += max(h - sceneSDF(p + nrm*h), 0.0)/h; }
    color *= 1.0 - (uOcclusion/100.0)*clamp(ao*0.67, 0.0, 1.0);
  }
  if(uBanding != 0.0){ color *= 1.0 - 0.5 * (uBanding / 100.0) * (0.5 + 0.5 * sin(dot(p, vec3(0.7, 0.5, 0.6)) * 2.0)); }
  if(uFog != 0.0){ color *= exp(-dist * (uFog / 100.0) * 0.01); }
  if(uGrain != 0.0){
    float gn = fract(sin(dot(fragCoord + fract(iTime)*71.0, vec2(12.9898, 78.233)))*43758.5453);
    color = max(color + (uGrain/100.0)*0.3*(gn - 0.5), 0.0);
  }
  fragColor = vec4(color, 1.0);
}`
}
,
{
  name: "OSTSEE (mdjXDd)",
  ch: ["","","",""],
  src: `// Shadertoy mdjXDd "OSTSEE" by pashafx (Alien Rose fork) 改 — 背景黒 / Slot B透過。iChannel0(cubemap)→黒背景+手続き反射env
// @param speed 0..3 = 1 @desc 動きの速さ。塊の変形とカメラの周回に掛かる。0 で止まる
// @param uTwistCore 0..300 = 100 @desc 中心からの距離に応じた第 1 ねじれの量 (%)
// @param uSquash 40..250 = 100 @desc 塊の縦方向の伸縮 (%)。大きいほど縦に細くなる
// @param uRippleFreq 25..200 = 100 @desc 表面の細かい波の周波数 (%)
// @param uRippleAmp 0..200 = 100 @desc 表面の細かい波の深さ (%)
// @param uShell 50..250 = 100 @desc 塊の殻の厚み (%)。大きいほど細くなる
// @param uAxisShift -300..300 = 0 @desc 3 軸の位相のずれ (%)。0 で元の形
// @param uCamDist 50..200 = 100 @desc カメラから塊までの距離 (%)
// @param uCamPitch -300..300 = 0 @desc カメラの俯角 (%)。0 で水平
// @param uGlint 20..400 = 100 @desc 太陽グレアの鋭さ (%)
// @param uSunLight 0..300 = 100 @desc 太陽光による面の明暗の強さ (%)
// @param uNormalSoft 50..1500 = 100 @desc 法線の丸め (%)。大きいほど面がなめらか
// @param uSquashX 40..250 = 100 @desc 塊の横方向の伸縮 (%)
// @param uSquashZ 40..250 = 100 @desc 塊の奥行き方向の伸縮 (%)
// @param uCamYaw -180..180 = 0 @desc カメラの左右の振り (度)
// @param uCamRoll -180..180 = 0 @desc カメラの回転 (度)
// @param uFov 50..200 = 100 @desc 画角 (%)。大きいほど広角
// @param uSunAzimuth -180..180 = 0 @desc 太陽の方位 (度)
// @param uSunElevation -60..45 = 0 @desc 太陽の仰角のずらし (度)
// @param uEnvBias -100..100 = 0 @desc 映り込む空の明暗の境目の高さ (%)
// @param uEnvBands 0..24 = 0 @desc 映り込む環境の縦縞の本数。2 以上で有効、0 で無し
// @param uRimLight 0..300 = 0 @desc 輪郭の青白いリムライト (%)
// @param uCavity 0..100 = 0 @desc 塊の凹みの陰 (%)
// @param uToonLevels 0..12 = 0 @desc 階調の段数 (トゥーン化)。2 以上で有効、0 で無効
// @param uGrain 0..100 = 0 @desc 画面のざらつき (%)。塊の上だけに乗る
// @param uObjTint color = #ffffff @desc 塊の地色へ掛けるティント色
// @param uGlareTint color = #ffffff @desc 太陽グレアへ掛けるティント色
// @param uSkyTint color = #ffffff @desc 映り込む空へ掛けるティント色
// @param uRimTint color = #ffffff @desc リムライトへ掛けるティント色
uniform float uTwistCore;  // 中心からの距離に対する第1ねじれの量 (%)
uniform float uSquash;     // 塊の縦方向の伸縮 (%)。大きいほど縦に細く
uniform float uRippleFreq; // 表面の細かい波の周波数 (%)
uniform float uRippleAmp;  // 表面の細かい波の深さ (%)
uniform float uShell;      // 塊の殻の厚み (%)。大きいほど細い
uniform float uAxisShift;  // 3 軸の位相のずれ (%)。0 で元の形
uniform float uCamDist;    // カメラから塊までの距離 (%)
uniform float uCamPitch;   // カメラの俯角 (%)。0 で水平
uniform float uGlint;      // 太陽グレアの鋭さ (%)
uniform float uSunLight;   // 太陽光による面の明暗 (%)
uniform float uNormalSoft; // 法線の丸め (%)。大きいほど面がなめらか
uniform float uSquashX;    // 塊の横方向の伸縮 (%)
uniform float uSquashZ;    // 塊の奥行き方向の伸縮 (%)
uniform float uCamYaw;     // カメラの左右の振り (度)
uniform float uCamRoll;    // カメラの回転 (度)
uniform float uFov;        // 画角 (%)。大きいほど広角
uniform float uSunAzimuth; // 太陽の方位 (度)
uniform float uSunElevation; // 太陽の仰角のずらし (度)
uniform float uEnvBias;    // 映り込む空の明暗の境目の高さ (%)
uniform float uEnvBands;   // 映り込む環境の縦縞の本数。0 で無し
uniform float uRimLight;   // 輪郭の青白いリムライト (%)
uniform float uCavity;     // 塊の凹みの陰 (%)
uniform float uToonLevels; // 階調の段数 (トゥーン化)。0 で無効
uniform float uGrain;      // 画面のざらつき (%)
uniform vec3 uObjTint;     // 塊の地色へ掛けるティント
uniform vec3 uGlareTint;   // 太陽グレアへ掛けるティント
uniform vec3 uSkyTint;     // 映り込む空へ掛けるティント
uniform vec3 uRimTint;     // リムライトへ掛けるティント
uniform float speed;
uniform float uSlotIsA;
// ---- Common ----
mat4 build_transform(vec3 pos, vec3 ang){
  float cosX=cos(ang.x), sinX=sin(ang.x), cosY=cos(ang.y), sinY=sin(ang.y), cosZ=cos(ang.z), sinZ=sin(ang.z);
  mat4 m;
  m[0][0]=cosY*cosZ+sinX*sinY*sinZ; m[0][1]=cosY*sinZ-sinX*sinY*cosZ; m[0][2]=cosX*sinY; m[0][3]=0.0;
  m[1][0]=-cosX*sinZ; m[1][1]=cosX*cosZ; m[1][2]=sinX; m[1][3]=0.0;
  m[2][0]=sinX*cosY*sinZ-sinY*cosZ; m[2][1]=-sinY*sinZ-sinX*cosY*cosZ; m[2][2]=cosX*cosY; m[2][3]=0.0;
  m[3][0]=pos.x; m[3][1]=pos.y; m[3][2]=pos.z; m[3][3]=1.0;
  return m;
}
mat4 rotationMatrix(vec3 axis, float angle){
  axis=normalize(axis); float s=sin(angle), c=cos(angle), oc=1.0-c;
  return mat4(oc*axis.x*axis.x+c, oc*axis.x*axis.y-axis.z*s, oc*axis.z*axis.x+axis.y*s, 0.0,
              oc*axis.x*axis.y+axis.z*s, oc*axis.y*axis.y+c, oc*axis.y*axis.z-axis.x*s, 0.0,
              oc*axis.z*axis.x-axis.y*s, oc*axis.y*axis.z+axis.x*s, oc*axis.z*axis.z+c, 0.0,
              0.0,0.0,0.0,1.0);
}
vec3 rotateabout(vec3 v, vec3 axis, float angle){ return (rotationMatrix(axis, angle)*vec4(v,1.0)).xyz; }
// rotationMatrix と数学的に同じ Rodrigues 回転。map() 内の行列生成を避ける。
vec3 rotateunit(vec3 v, vec3 axis, float angle){
  float s=sin(angle), c=cos(angle);
  return v*c + cross(v,axis)*s + axis*dot(axis,v)*(1.0-c);
}
// ---- Image ----
struct rayresult{ vec3 o; vec3 v; float dist; };
#define OEPS 0.0005
#define OPI 3.1415928
const mat4 ocam = mat4(1.,0.,0.,0., 0.,1.,0.,0., 0.,0.,1.,0., 0.,0.,0.,1.);
vec3 matpos(mat4 mat){ return mat[3].xyz; }
const float planedist = 1.00;
float gFieldTime;
void initField(){
  gFieldTime=iTime*speed;
}
float map(vec3 p){
  float plen=length(p);
  vec3 axis=p/max(plen,1e-6);
  vec3 b = sin(p.zxy + vec3(gFieldTime,0.,0.));
  if(uAxisShift != 0.0){ b = sin(p.zxy + vec3(gFieldTime, uAxisShift*0.013, uAxisShift*0.021)); }
  b = rotateunit(sin(b),axis,plen*(uTwistCore/100.0));
  b += 0.500*(uRippleAmp/100.0)*sin(8.0*(uRippleFreq/100.0)*b.zxy);
  b = rotateunit(-b,axis,plen+2.0);
  b = b*vec3(uSquashX/100.0, uSquash/100.0, uSquashZ/100.0);
  // 高周波の破片層は省略。低周波の中央塊を残しつつ map() の負荷を減らす。
  return length(b)*length(p*p)*0.009*(uShell/100.0);
}
vec3 estimateNormalO(vec3 p){
  // 6点差分より軽い4点の正四面体サンプリング。形状は変えず法線計算だけ削減する。
  vec2 e=vec2(1.0,-1.0)*OEPS*(uNormalSoft/100.0);
  return normalize(
    e.xyy*map(p+e.xyy)+
    e.yyx*map(p+e.yyx)+
    e.yxy*map(p+e.yxy)+
    e.xxx*map(p+e.xxx));
}
// 中央塊は十分手前で収束するため維持し、遠方の微小破片に費やす上限だけ抑える。
const int kRaymarchIterations = 160;
const float mapddivisor = 1.100;
const vec3 sundir = normalize(vec3(0,1,1));
const vec3 suncol = vec3(0.8,0.8,0.8);
const vec3 objcol = vec3(0.9,0.9,0.8);
vec3 gSunDir = sundir;
// iChannel0(cubemap)の代替: 手続き環境(反射用)。背景そのものは黒
vec3 oenv(vec3 rd){
  float u = clamp(rd.y*0.5+0.5+uEnvBias*0.005, 0.0, 1.0);
  vec3 c = mix(vec3(0.10,0.13,0.20), vec3(0.55,0.68,0.90), u)*uSkyTint;
  if(uEnvBands >= 2.0){ c *= 1.0 + 0.6*sin(atan(rd.z,rd.x)*floor(uEnvBands+0.5)); }   // 地平線暗→上明
  c += pow(max(0.,dot(rd,gSunDir)),6.0*(uGlint/100.0))*vec3(0.9,0.7,0.5)*uGlareTint;        // 太陽グレア
  return c;
}
float g_hit;
float g_t;
vec3 manager(rayresult io){
  g_hit = 0.0; g_t = 0.0;
  vec3 skycol = vec3(0.0);   // 背景=黒
  float t = -1.00;
  for(int i=0;i<kRaymarchIterations;i++){
    vec3 pos = io.o + io.v*t;
    float d = map(pos);
    if(d > 10.) return skycol;
    if(d < 0.01){
      vec3 n = estimateNormalO(pos);
      float sundot = dot(n,gSunDir);
      vec3 col = suncol*sundot*(uSunLight/100.0) + objcol*uObjTint;
      vec3 sdir = reflect(io.v,n);
      if(uCavity != 0.0){
        float ao = 0.0;
        for(int k = 1; k <= 3; k++){ float h = float(k)*0.06; ao += max(h - map(pos + n*h), 0.0)/h; }
        col *= 1.0 - (uCavity/100.0)*clamp(ao/3.0, 0.0, 1.0);
      }
      col *= oenv(sdir);        // 手続き環境で反射(オブジェクトが見える)
      if(uRimLight != 0.0){ col += vec3(0.6,0.75,1.0)*uRimTint*pow(1.0-max(dot(n,-io.v),0.0),3.0)*(uRimLight/100.0); }
      g_hit = 1.0; g_t = t;
      return col;
    }
    t += d/mapddivisor;
  }
  return skycol;
}
void mainImage(out vec4 fragColor, in vec2 fragCoord){
  initField();
  if(uSunAzimuth != 0.0 || uSunElevation != 0.0){
    float saz = uSunAzimuth*0.0174533;
    float sel = 0.785398 + uSunElevation*0.0174533;
    gSunDir = normalize(vec3(sin(saz)*cos(sel), sin(sel), cos(saz)*cos(sel)));
  }
  float tick = iTime*speed/5.;
  vec2 mouseuv = (iMouse.xy-iResolution.xy/2.0)/iResolution.xx*2.;
  mat4 ncam = ocam
    * build_transform(vec3(0,0,0), vec3(0, -mouseuv.x*OPI + tick, 0))
    * build_transform(vec3(0,0,0), vec3(-mouseuv.y*OPI, 0, 0));
  if(uCamPitch != 0.0){ ncam = ncam * build_transform(vec3(0,0,0), vec3(uCamPitch*0.005, 0, 0)); }
  if(uCamYaw != 0.0 || uCamRoll != 0.0){ ncam = ncam * build_transform(vec3(0,0,0), vec3(0, uCamYaw*0.0174533, uCamRoll*0.0174533)); }
  ncam = ncam * build_transform(vec3(0,0,-8.*(uCamDist/100.0)), vec3(0,0,0));
  vec3 campos = matpos(ncam);
  vec2 uv = (fragCoord-iResolution.xy/2.0)/iResolution.xx*2.;
  vec3 v = normalize(uv.x*ncam[0].xyz + uv.y*ncam[1].xyz + ncam[2].xyz*(planedist*(100.0/uFov)));
  rayresult ray;
  ray.o = campos; ray.v = v; ray.dist = 0.10;
  vec3 color = clamp(manager(ray), 0., 1.);
  { float ostR = 8.0*(uCamDist/100.0); vjDepth = g_hit * clamp(1.0 - (g_t - (ostR - 2.0)) / 4.0, 0.0, 1.0); } // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
  if(uToonLevels >= 2.0){ float tl = floor(uToonLevels+0.5); color = floor(color*tl+0.5)/tl; }
  if(uGrain != 0.0){
    float gn = fract(sin(dot(fragCoord + fract(iTime)*71.0, vec2(12.9898, 78.233)))*43758.5453);
    color = clamp(color + (uGrain/100.0)*0.3*(gn - 0.5)*g_hit, 0.0, 1.0);
  }
  float a = mix(g_hit, 1.0, uSlotIsA);   // Slot A=不透明(黒背景) / Slot B=オブジェクトのみ透過
  fragColor = vec4(color, a);
}`
}
,
{
  name: "Alien Neurons Glitch (ctsyDj)",
  ch: ["","","",""],
  src: `// Shadertoy ctsyDj "Alien nuerons" by jackjackdev 改 — 鋭いワープ + データモッシュ/ブロックグリッチの合わせ技。warp/glitch で各強度
// @param speed 0..3 = 1 @desc 動きの速さ。構造の流れ・ワープ・光条に掛かる。0 で止まる
// @param warp 0..1 = 0.5 @desc 鋭いワープの折り目の強さ。0 でなし
// @param glitch 0..1 = 0.4 @desc データモッシュの横ずれ・奥行きずれの大きさ。0 でなし
// @param dist 0.03..5 = 1.6 @desc カメラから構造までの距離
// @param uTubeThick 40..300 = 100 @desc 柱 (主ジャイロイド) の太さ (%)
// @param uWarpWave 0..300 = 100 @desc 2 段目のうねりの強さ (%)
// @param uGlitchSlide 0..300 = 100 @desc 横ずれの幅 (%)
// @param uGlitchRows 2..14 = 6 @desc データモッシュの横スライスの段数 (高さ方向)
// @param uGlitchDensity 0..250 = 100 @desc ずれる段の割合 (%)。0 でずれなし
// @param uWarpFreq 40..250 = 100 @desc 鋭いワープの折り目の細かさ (%)
// @param uCellScale 50..200 = 100 @desc 表面の割れ目セルの大きさ (周波数 %) @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0
// @param uCrackFlare 0..400 = 100 @desc 下向きの面で割れ目が広がる量 (%) @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0
// @param uLens 50..250 = 100 @desc レンズの焦点距離 (%)。大きいと望遠
// @param uLightDirX -100..100 = 0 @desc 光の向き 左右 (%)。0 で真上
// @param uLightDirZ -100..100 = 0 @desc 光の向き 前後 (%)。0 で真上
// @param uLightFalloff 40..300 = 100 @desc 面の明暗の落ち方の鋭さ (%)
// @param uRimLight 0..120 = 0 @desc 輪郭のリムライト (%)
// @param uBeamAmt 0..250 = 100 @desc 背景の光条の強さ (%)
// @param uBeamFreq 40..250 = 100 @desc 背景の光条の本数 (%)
// @param uHorizon -40..40 = 0 @desc 背景の地平線の高さ (%)
// @param uFogReach 50..300 = 100 @desc 霧が遠景に変わる距離 (%)
// @param uGlitchDepth 0..300 = 100 @desc グリッチの奥行きずれの幅 (%)
// @param uCaveShiftY -60..60 = 0 @desc 構造の上下ずらし (%)
// @param uCaveShiftX -100..100 = 0 @desc 構造の左右ずらし (%)
// @param uVignetteAmt 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uGrainAmt 0..100 = 0 @desc フィルムグレインの量 (%)
// @param uSurfTint color = #ffffff @desc 氷の面へ掛けるティント色
// @param uCrackTint color = #ffffff @desc 割れ目の発光へ掛けるティント色 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0 || Math.floor(App.deadParam(uSurfType) + 0.5) == 3 || Math.floor(App.deadParam(uSurfType) + 0.5) == 4
// @param uSkyTint color = #ffffff @desc 背景の空へ掛けるティント色
// @param uRimTint color = #ffffff @desc リムライトへ掛けるティント色
// @param uGyroidFreq 50..180 = 100 @desc 主構造の密度 (%)
// @param uGyroidMix 0..200 = 100 @desc 2 層目の構造の混ぜ具合 (%)
// @param uBranchMix 0..200 = 100 @desc 3 層目の細い枝の強さ (%)
// @param uTubeVariation 0..100 = 0 @desc 柱の太さのむら (%)
// @param uTwist -90..90 = 0 @desc 高さに沿うねじれ (度)
// @param uStructureYaw -180..180 = 0 @desc 構造の横回転 (度)
// @param uDetailScale 50..180 = 100 @desc 表面の凹凸の細かさ (%)
// @param uDetailAmp 0..200 = 100 @desc 表面の凹凸の強さ (%)
// @param uDetailLayers 1..4 = 4 @desc 凹凸の層数。四捨五入、4 で元の質感
// @param uCrackWidth 25..250 = 100 @desc 割れ目全体の幅 (%) @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0
// @param uCrackSharp 25..300 = 100 @desc 割れ目の発光境界の鋭さ (%) @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0
// @param uSpecular 0..200 = 0 @desc 面の光沢の強さ (%)
// @param uSpecSharp 25..400 = 100 @desc 光沢の鋭さ (%)。光沢があるときに効く @when uSpecular > 0 || Math.floor(App.deadParam(uSurfType) + 0.5) == 1 || Math.floor(App.deadParam(uSurfType) + 0.5) == 5 || Math.floor(App.deadParam(uSurfType) + 0.5) == 6
// @param uMottle 0..100 = 0 @desc 表面の色むらの強さ (%)
// @param uMottleScale 25..300 = 100 @desc 色むらの細かさ (%)。色むらがあるときに効く @when uMottle > 0
// @param uInnerGlow 0..300 = 100 @desc 割れ目の内部発光の強さ (%) @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0 || Math.floor(App.deadParam(uSurfType) + 0.5) == 3 || Math.floor(App.deadParam(uSurfType) + 0.5) == 4
// @param uSurfType 0..6 = 0 @desc 表面の種類。四捨五入: 0 Rock / 1 Crystal / 2 Scales / 3 Veins / 4 Lava / 5 Metal / 6 Organic
// @param uSurfDetail 0..200 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 1 || Math.floor(App.deadParam(uSurfType) + 0.5) == 2 || Math.floor(App.deadParam(uSurfType) + 0.5) == 5 || Math.floor(App.deadParam(uSurfType) + 0.5) == 6 @desc Crystal / Scales / Metal / Organic の模様のはっきりさ (%)。大きいほど模様が大きく、凹凸・縁の陰影・色の差が強い。0 で控えめ。Rock / Veins / Lava には効かない
// @param uCrackDepth 0..200 = 0 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0 @desc 割れ目の陰影の深さ (%)。0 で元の表面
// @param uCrackAlign 0..100 = 0 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0 @desc 割れ目を縦に揃える量 (%)
// @param uRockRough 0..100 = 0 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0 @desc 岩肌の粗さの偏り (%)
// @param uIceScatter 0..150 = 0 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0 @desc 氷の内部に光が回る量 (%)。物体の透過率は変えない
// @param uFrost 0..100 = 0 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 0 @desc 上向きの面に積もる霜 (%)
// @param uCrystalSize 25..300 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 1 @desc 結晶の大きさ (%)
// @param uCrystalEdge 0..100 = 65 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 1 @desc 結晶の稜線の鋭さ (%)
// @param uCrystalShine 0..200 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 1 @desc 結晶面の反射 (%)
// @param uScaleSize 25..300 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 2 @desc 六角の鱗の大きさ (%)
// @param uScaleRound 0..100 = 60 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 2 @desc 鱗の中央の丸み (%)
// @param uScaleOverlap 0..100 = 40 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 2 @desc 鱗の重なりの段差 (%)
// @param uVeinDensity 25..300 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 3 @desc 葉脈状の線の密度 (%)
// @param uVeinFlow 0..200 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 3 @desc 葉脈の蛇行 (%)
// @param uVeinGlow 0..200 = 60 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 3 @desc 葉脈の発光 (%)
// @param uLavaHeat 0..300 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 4 @desc 溶岩の熱と発光 (%)
// @param uLavaCrust 0..100 = 65 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 4 @desc 冷えた殻の厚さ (%)
// @param uLavaScale 25..300 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 4 @desc 溶岩の殻の大きさ (%)
// @param uMetalBrush 0..200 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 5 @desc 金属のブラシ筋の強さ (%)
// @param uMetalDent 0..100 = 45 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 5 @desc 金属の槌目の深さ (%)
// @param uMetalAniso 0..100 = 70 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 5 @desc 筋に沿って反射が伸びる量 (%)
// @param uOrganicSize 25..300 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 6 @desc 有機的なこぶの大きさ (%)
// @param uOrganicSpots 0..100 = 55 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 6 @desc 有機的な斑点の濃さ (%)
// @param uOrganicWet 0..200 = 100 @when Math.floor(App.deadParam(uSurfType) + 0.5) == 6 @desc ぬめりのある反射 (%)
uniform float uSlotIsA; // Enables the preset background wrapper; it supplies uSlotIsAReal.
uniform float speed;
uniform float warp;
uniform float glitch;
uniform float dist;
uniform float uWarpWave; // 2 段目のうねりの強さ (%)
uniform float uGlitchSlide; // 横ずれの幅 (%)
uniform float uTubeThick; // 柱 (主ジャイロイド) の太さ (%)
uniform float uGlitchRows; // データモッシュの横スライスの段数 (高さ方向)
uniform float uGlitchDensity; // ずれる段の割合 (%)。0 でずれなし
uniform float uWarpFreq; // 鋭いワープの折り目の細かさ (%)
uniform float uCellScale; // 表面の割れ目セルの大きさ (周波数 %)
uniform float uCrackFlare; // 下向きの面で割れ目が広がる量 (%)
uniform float uLens; // レンズの焦点距離 (%)。大きいと望遠
uniform float uLightDirX; // 光の向き 左右 (%)。0 で真上
uniform float uLightDirZ; // 光の向き 前後 (%)。0 で真上
uniform float uLightFalloff; // 面の明暗の落ち方の鋭さ (%)
uniform float uRimLight; // 輪郭のリムライト (%)
uniform float uBeamAmt; // 背景の光条の強さ (%)
uniform float uBeamFreq; // 背景の光条の本数 (%)
uniform float uHorizon; // 背景の地平線の高さ (%)
uniform float uFogReach; // 霧が遠景に変わる距離 (%)
uniform float uGlitchDepth; // グリッチの奥行きずれの幅 (%)
uniform float uCaveShiftY; // 構造の上下ずらし (%)
uniform float uCaveShiftX; // 構造の左右ずらし (%)
uniform float uVignetteAmt; // 周辺減光 (%)
uniform float uGrainAmt; // フィルムグレイン (%)
uniform vec3 uSurfTint; // 氷の面の色味
uniform vec3 uCrackTint; // 割れ目の発光色の色味
uniform vec3 uSkyTint; // 背景の空の色味
uniform vec3 uRimTint; // リムライトの色
uniform float uGyroidFreq;
uniform float uGyroidMix;
uniform float uBranchMix;
uniform float uTubeVariation;
uniform float uTwist;
uniform float uStructureYaw;
uniform float uDetailScale;
uniform float uDetailAmp;
uniform float uDetailLayers;
uniform float uCrackWidth;
uniform float uCrackSharp;
uniform float uSpecular;
uniform float uSpecSharp;
uniform float uMottle;
uniform float uMottleScale;
uniform float uInnerGlow;
uniform float uSurfType;
uniform float uSurfDetail;
uniform float uCrackDepth;
uniform float uCrackAlign;
uniform float uRockRough;
uniform float uIceScatter;
uniform float uFrost;
uniform float uCrystalSize;
uniform float uCrystalEdge;
uniform float uCrystalShine;
uniform float uScaleSize;
uniform float uScaleRound;
uniform float uScaleOverlap;
uniform float uVeinDensity;
uniform float uVeinFlow;
uniform float uVeinGlow;
uniform float uLavaHeat;
uniform float uLavaCrust;
uniform float uLavaScale;
uniform float uMetalBrush;
uniform float uMetalDent;
uniform float uMetalAniso;
uniform float uOrganicSize;
uniform float uOrganicSpots;
uniform float uOrganicWet;
#define MAX_STEPS 64
#define MAX_DIST 100.
#define SURF_DIST .001
#define TAU 6.283185
#define PI 3.141592
mat2 Rot(float a){ float s=sin(a), c=cos(a); return mat2(c,-s,s,c); }
float sdGyroid(vec3 p, float scale, float thickness, float bias){
  p *= scale;
  return abs(dot(sin(p), cos(p.zxy)) - bias)/scale - thickness;
}
// --- 鋭いワープ(三角波/abs のとがった折り) + データモッシュ/ブロックグリッチ の合わせ技 ---
vec3 glitchP(vec3 p){
  float t = iTime*speed*0.4;
  // 鋭いワープ(三角波/abs のとがったクリース)
  vec3 tri = abs(fract(p*(0.8*(uWarpFreq / 100.0)) + vec3(t, t*0.8, t*0.5)) - 0.5);   // 0..0.5 三角波
  p += warp * 2.0 * (tri.yzx - 0.25);
  p += warp * 0.6 * (uWarpWave / 100.0) * (abs(sin(p.zxy*1.7 + t*1.3)) - 0.5);
  // データモッシュ: 横スライスずらし(ブロック量子化は黒化するので撤去)
  float ts  = floor(iTime*speed*4.0)/4.0;             // 時間を1/4秒ステップに(ガクつき)
  float row = floor(p.y*uGlitchRows);
  float hh  = fract(sin(row*91.7 + ts*57.3)*6151.7);
  float on  = step(0.6 - (uGlitchDensity - 100.0)*0.004, hh);
  p.x += (hh-0.5)*glitch*(2.2*(uGlitchSlide / 100.0))*on;
  p.z += (fract(hh*7.0)-0.5)*glitch*(1.1*(uGlitchDepth/100.0))*on;
  return p;
}
vec3 Transform(vec3 p){
  // ねじれはカメラの見る中心 (流れる前の座標の原点) を軸に掛ける。流れたあとの座標で掛けると、時間とともに軸が遠ざかって形が崩れる
  if(uTwist != 0.0){ p.xz *= Rot(p.y*uTwist*PI/180.0); }
  p.z -= iTime*speed*.1;
  p.y -= .3 + uCaveShiftY/100.0;
  p.x -= uCaveShiftX/100.0;
  if(uStructureYaw != 0.0){ p.xz *= Rot(uStructureYaw*PI/180.0); }
  p = glitchP(p);
  return p;
}
float GetDist(vec3 p){
  float twistR = length(p.xz);   // ねじれの軸 (流れる前の原点) からの距離。距離の補正に使う
  p = Transform(p);
  // 既定では元の定数・座標を使い、加算順も変えない。
  float mainFreq = 3.2;
  if(uGyroidFreq != 100.0){ mainFreq *= uGyroidFreq/100.0; }
  float tubeThick = .016*(uTubeThick / 100.0);
  if(uTubeVariation != 0.0){ tubeThick *= 1.0 + .75*(uTubeVariation/100.0)*sin(p.y*1.7)*sin(p.x*1.3+p.z*.9); }
  float g1 = sdGyroid(p, mainFreq, tubeThick, 1.4);
  float g2 = sdGyroid(p, 6.6, .016, .3);
  float g3 = sdGyroid(p, 12.5, .016, .3);
  if(uGyroidMix != 100.0){ g2 *= uGyroidMix/100.0; }
  if(uBranchMix != 100.0){ g3 *= uBranchMix/100.0; }
  vec3 detailP = p;
  if(uDetailScale != 100.0){ detailP *= uDetailScale/100.0; }
  float layers = floor(uDetailLayers + .5);
  float g4 = sdGyroid(detailP, 21.5, .016, .3);
  float g5 = 0.;
  float g6 = 0.;
  float g7 = 0.;
  if(layers >= 2.){ g5 = sdGyroid(detailP, 36.5, .016, .3); }
  if(layers >= 3.){ g6 = sdGyroid(detailP, 61.0, .016, .3); }
  if(layers >= 4.){ g7 = sdGyroid(detailP, 111.0, .016, .3); }
  if(uDetailAmp != 100.0){
    float amp = uDetailAmp/100.0;
    g4 *= amp; g5 *= amp; g6 *= amp; g7 *= amp;
  }
  g1 -= g2*.3; g1 -= g3*.2; g1 += g4*.1; g1 += g5*.1; g1 += g6*.8; g1 += g7*.5;
  // ねじれは軸から離れた点ほど形を大きくずらし、距離の見積もりが過大になる (レイが行き過ぎて白く飛ぶ)。軸からの距離に応じて縮める
  if(uTwist != 0.0){ return g1*.9 / (1.0 + abs(uTwist*PI/180.0)*twistR); }
  return g1*.9;
}
float RayMarch(vec3 ro, vec3 rd, out float hit){
  hit = 0.0;
  float dO=0.;
  int marchSteps = int(min(float(MAX_STEPS), float(MAX_STEPS) + iResolution.x*0.0));
  for(int i=0;i<marchSteps;i++){
    vec3 p = ro + rd*dO;
    float dS = GetDist(p);
    dO += dS*0.85;                                    // グリッチで勾配が乱れるので少し保守的に
    if(abs(dS)<SURF_DIST && dO<MAX_DIST){ hit = 1.0; }
    if(dO>MAX_DIST || abs(dS)<SURF_DIST) break;
  }
  return dO;
}
vec3 GetNormal(vec3 p){
  vec2 e = vec2(.005,0);
  vec3 n = GetDist(p) - vec3(GetDist(p-e.xyy), GetDist(p-e.yxy), GetDist(p-e.yyx));
  return normalize(n);
}
vec3 GetRayDir(vec2 uv, vec3 p, vec3 l, float z){
  vec3 f=normalize(l-p), r=normalize(cross(vec3(0,1,0),f)), u=cross(f,r), c=f*z, i=c+uv.x*r+uv.y*u;
  return normalize(i);
}
vec3 Background(vec3 rd){
  vec3 col = vec3(0);
  float t = iTime*speed;
  float y = rd.y*.5+.5 + uHorizon/100.0;
  col += (1.-y)*vec3(0.4,0.8,1.)*uSkyTint*1.5;
  float a = atan(rd.x, rd.z)*(uBeamFreq/100.0);
  float beams = (sin(a*10.+t)*sin(a*7.-t)*sin(a*3.+t))*(uBeamAmt/100.0);
  beams *= smoothstep(.8,.5,y);
  col += beams;
  col = max(col, 0.);
  col += smoothstep(.5,.0,y);
  return col;
}
// Additional materials are sampled only at the surface. No new ray-march work.
// x = relief, y = seam/spot mask, z = cell variation, w = spare.
float SurfBold(float kind){ return (kind > 2.5 && kind < 4.5) ? 0.0 : clamp(uSurfDetail/100.0, 0.0, 2.0); }
vec4 SurfacePattern(vec3 p, float kind){
  float sb = SurfBold(kind);
  vec3 q = p*(8.0*uDetailScale/100.0);
  if(kind < 1.5){ // Crystal: intersecting planes, flat facets and sharp edges.
    q *= 100.0/uCrystalSize/(1.0+.7*sb);
    vec3 r = abs(fract(q)-.5);
    float facet = max(max(r.x, r.y), max(r.z, (r.x+r.y+r.z)*.58));
    float edge = smoothstep(mix(.32, .2, min(sb, 1.0)), .5, facet);
    float cell = fract(sin(dot(floor(q), vec3(17.1, 113.5, 27.7)))*43758.5453);
    return vec4((.5-facet)*mix(.7, 2.0, uCrystalEdge/100.0)*(1.0+.8*sb), edge, cell, 0.0);
  } else if(kind < 2.5){ // Scales: two staggered hex grids, raised overlapping caps.
    vec2 v = (q.xz + q.y*vec2(.23, .31))*(100.0/uScaleSize)/(1.0+.7*sb);
    vec2 grid = vec2(1.0, 1.7320508);
    vec2 a = mod(v, grid)-grid*.5;
    vec2 b = mod(v-grid*.5, grid)-grid*.5;
    vec2 r = dot(a,a) < dot(b,b) ? a : b;
    float hex = max(abs(r.x), dot(abs(r), vec2(.5,.8660254)))*2.0;
    float cap = max(0.0, 1.0-hex);
    float roundness = mix(cap, sqrt(cap), uScaleRound/100.0);
    float rim = smoothstep(mix(.72, .55, min(sb, 1.0)), 1.0, hex);
    return vec4(roundness*(.4+.5*sb) + r.y*cap*(uScaleOverlap/100.0)*(1.0+sb) - .3*sb*smoothstep(.8, 1.0, hex), rim, cap, 0.0);
  } else if(kind < 3.5){ // Veins: a warped 3D field; no planar projection seam.
    q *= uVeinDensity/100.0;
    float flow = uVeinFlow/100.0;
    float v = abs(sin(q.x + .7*q.z + flow*sin(q.y*.7+sin(q.z*.6))));
    float branch = abs(sin(q.y*.8-q.z*.5+flow*sin(q.x*.5)));
    float vein = 1.0-smoothstep(.04, .18, min(v, branch*1.8));
    return vec4(vein*.18, vein, .5+.5*sin(q.y*.4+q.z*.6), 0.0);
  } else if(kind < 4.5){ // Lava: cool rounded crust separated by hot channels.
    q *= 100.0/uLavaScale;
    float cell = abs(dot(sin(q), cos(q.zxy)));
    float width = mix(.65, .06, uLavaCrust/100.0);
    float hot = 1.0-smoothstep(width*.4, width, cell);
    return vec4(.25*smoothstep(0.0, .9, cell), hot, clamp(cell*.5, 0.0, 1.0), 0.0);
  } else if(kind < 5.5){ // Metal: fine directional brushing over hammered dents.
    float brush = sin(q.x*18.0/(1.0+.4*sb) + 1.5*sin(q.z*.7));
    vec3 qd = q/(1.0+.5*sb);
    float dent = sin(qd.x*1.7)*sin(qd.y*1.9)*sin(qd.z*1.5);
    dent = sign(dent)*pow(abs(dent), 1.0/(1.0+.6*sb));
    return vec4(.018*(1.0+2.5*sb)*brush*(uMetalBrush/100.0) + .22*(1.0+1.2*sb)*dent*(uMetalDent/100.0), .5+.5*brush, .5+.5*dent, 0.0);
  }
  // Organic: smooth lobes with broad, uneven spots.
  q *= 100.0/uOrganicSize/(1.0+.7*sb);
  float lobe = sin(q.x+sin(q.y*.8))*sin(q.y+sin(q.z*.7))*sin(q.z+sin(q.x*.6));
  float pimple = sin(q.x*3.1)*sin(q.y*3.7)*sin(q.z*2.9);
  return vec4(.25*(1.0+1.5*sb)*lobe + .05*sb*pimple, smoothstep(.1, .55, lobe), .5+.5*lobe, 0.0);
}
vec3 SurfaceMaterial(vec3 worldP, vec3 p, vec3 n, vec3 rd, float kind){
  vec4 tex = SurfacePattern(p, kind);
  // World-space finite differences keep bumps attached under structure twist/warp.
  // GetDist is unchanged: these samples affect shading, never the silhouette.
  if(uDetailAmp != 0.0){
    float e = .002;
    vec3 grad = (vec3(SurfacePattern(Transform(worldP+vec3(e,0,0)), kind).x,
                      SurfacePattern(Transform(worldP+vec3(0,e,0)), kind).x,
                      SurfacePattern(Transform(worldP+vec3(0,0,e)), kind).x)-tex.x)/e;
    grad -= n*dot(n,grad);
    n = normalize(n - grad*(.12*uDetailAmp/100.0*(1.0+.7*SurfBold(kind))));
  }
  vec3 lightDir = normalize(vec3(uLightDirX/100.0, 1.0, uLightDirZ/100.0));
  float dif = dot(n,lightDir)*.5+.5;
  vec3 base = uSurfTint;
  float shine = uSpecular/100.0;
  float sharp = 32.0*uSpecSharp/100.0;
  vec3 emission = vec3(0.0);
  float sb = SurfBold(kind);
  if(kind < 1.5){
    base *= mix(vec3(.4,.65,.85)*(1.0-.45*sb), vec3(.9,1.0,1.1)*(1.0+.12*sb), tex.z)*clamp(1.0-(.35+.4*sb)*tex.y, 0.0, 1.0);
    shine += uCrystalShine/100.0;
    sharp *= 2.5;
  } else if(kind < 2.5){
    base *= mix(vec3(.13,.28,.24)*(1.0-.4*sb), vec3(.55,.85,.64)*(1.0+.15*sb), tex.z)*clamp(1.0-(.6+.3*sb)*tex.y, 0.0, 1.0);
  } else if(kind < 3.5){
    base *= mix(vec3(.16,.3,.26), vec3(.04,.12,.09), tex.y);
    emission = tex.y*(uVeinGlow/100.0)*(uInnerGlow/100.0)*vec3(.2,1.0,.55)*uCrackTint;
  } else if(kind < 4.5){
    base *= vec3(.12,.09,.08)*(.5+.5*tex.z);
    float heat = uLavaHeat/100.0;
    emission = tex.y*heat*(uInnerGlow/100.0)*vec3(2.5,.3+.35*min(heat,2.0),.025)*uCrackTint;
  } else if(kind < 5.5){
    base *= vec3(.6,.68,.75)*(.75+.25*tex.z)*(1.0+.35*sb*(tex.y-.5)*uMetalBrush/100.0)*(1.0+.4*sb*(tex.z-.5));
    shine += .8+.5*sb*tex.z;
    vec3 axis = vec3(1.0,0.0,0.0);
    vec3 tangent = axis-n*dot(axis,n);
    tangent /= max(length(tangent), .001);
    vec3 halfDir = lightDir-rd;
    halfDir /= max(length(halfDir), .001);
    float along = abs(dot(halfDir,tangent));
    float brushed = pow(max(0.0,1.0-along*along), sharp);
    emission += brushed*pow(max(dot(n,halfDir),0.0),4.0)*(uMetalAniso/100.0)*uSurfTint*.7;
    sharp *= mix(1.0,.25,uMetalAniso/100.0);
  } else {
    base *= mix(vec3(.3,.55,.23)*(1.0+.2*sb), vec3(.09,.16,.045)*(1.0-.3*sb), clamp(tex.y*uOrganicSpots/100.0*(1.0+.6*sb), 0.0, 1.0));
    shine += uOrganicWet/100.0*(1.0+.6*sb);
    sharp *= 1.8+.8*sb;
    emission += pow(1.0-max(dot(n,-rd),0.0), 3.0)*.2*sb*uOrganicWet/100.0*vec3(.55,.8,.4);
  }
  vec3 col = pow(max(dif,0.0),2.0*uLightFalloff/100.0)*base;
  if(uMottle != 0.0){
    vec3 mp = p*(uMottleScale/100.0);
    float mottle = sin(mp.x*2.3+sin(mp.y*3.1))*sin(mp.z*2.7-mp.y);
    col *= vec3(1.0)+mottle*(uMottle/100.0)*vec3(.35,.15,-.2);
  }
  col += pow(max(dot(reflect(-lightDir,n),-rd),0.0),sharp)*shine*uSurfTint + emission;
  return col;
}
void mainImage(out vec4 fragColor, in vec2 fragCoord){
  vec2 uv = (fragCoord-.5*iResolution.xy)/iResolution.y;
  vec2 m = iMouse.xy/iResolution.xy;
  float t = iTime*speed;
  vec3 ro = vec3(0,0,-dist);
  ro.yz *= Rot(-m.y*PI+1.);
  ro.xz *= Rot(-m.x*TAU);
  vec3 lookat = vec3(0,0,0);
  vec3 rd = GetRayDir(uv, ro, lookat, .3*(uLens / 100.0));   // 焦点距離を短く=広角レンズ
  vec3 col = vec3(0);
  float hit;
  float d = RayMarch(ro, rd, hit);
  // The wrapper fixes uSlotIsA to zero; its real slot uniform is for RGB only.
  // Always return geometry/fog coverage. Only the entrypoint makes Slot A opaque.
  bool showSky = uSlotIsAReal > 0.5;
  float coverage = hit*(1.0-smoothstep(0., 7.*(uFogReach/100.0), d));
  if(d<MAX_DIST && (showSky || hit > 0.5)){
    vjDepth = 1.0 - smoothstep(0., 7.*(uFogReach/100.0), d); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 p = ro + rd*d;
    vec3 n = GetNormal(p);
    p = Transform(p);
    if(uSurfType >= 0.5){
      col = SurfaceMaterial(ro + rd*d, p, n, rd, floor(uSurfType+.5));
    } else {
      float dif = n.y*.5+.5;
      if(uLightDirX != 0.0 || uLightDirZ != 0.0){ dif = dot(n, normalize(vec3(uLightDirX/100.0, 1.0, uLightDirZ/100.0)))*.5+.5; }
      if(uLightFalloff == 100.0){ col += dif*dif*uSurfTint; } else { col += pow(max(dif, 0.0), 2.0*uLightFalloff/100.0)*uSurfTint; }
      if(uMottle != 0.0){
        vec3 mp = p*(uMottleScale/100.0);
        float mottle = sin(mp.x*2.3+sin(mp.y*3.1))*sin(mp.z*2.7-mp.y);
        col *= vec3(1.0) + mottle*(uMottle/100.0)*vec3(.35, .15, -.2);
      }
      if(uSpecular != 0.0){
        vec3 lightDir = normalize(vec3(uLightDirX/100.0, 1.0, uLightDirZ/100.0));
        float spec = pow(max(dot(reflect(-lightDir, n), -rd), 0.0), 32.0*(uSpecSharp/100.0));
        col += spec*(uSpecular/100.0)*uSurfTint;
      }
      vec3 crackP = p;
      if(uCrackAlign != 0.0){ crackP.y *= 1.0-.85*uCrackAlign/100.0; }
      float g2 = sdGyroid(crackP, 10.76*(uCellScale / 100.0), .03, .3);
      col *= smoothstep(-.1, .1, g2);
      if(uCrackDepth != 0.0){ col *= exp(-max(0.0,.08-g2)*uCrackDepth*.12); }
      if(uRockRough != 0.0){
        float rough = sin(p.x*31.0)*sin(p.y*27.0)*sin(p.z*29.0);
        col *= 1.0-(.5+.5*rough)*(uRockRough/100.0)*.65;
      }
      float crackWidth = -0.02 + smoothstep(0., -.5, n.y)*.04*(uCrackFlare / 100.0);
      float crackG2 = g2;
      if(uCrackWidth != 100.0){ crackG2 -= .02*(uCrackWidth/100.0 - 1.0); }
      float cracks = smoothstep(crackWidth, -.03, crackG2);
      if(uCrackSharp != 100.0){ cracks = pow(cracks, uCrackSharp/100.0); }
      float g3 = sdGyroid(p+t*.1, 5.76, .03, .0);
      float g4 = sdGyroid(p+t*.05, 4.76, .03, .0);
      cracks *= g3*g4*20.+.2*smoothstep(.2, .0, n.y);
      if(uInnerGlow != 100.0){ cracks *= uInnerGlow/100.0; }
      col += cracks*vec3(0.1,0.2,1.)*uCrackTint*3.;
      if(uIceScatter != 0.0){ col += pow(1.0-clamp(dif,0.0,1.0),2.0)*(uIceScatter/100.0)*vec3(.15,.4,.65)*uSurfTint; }
      if(uFrost != 0.0){
        float frost = smoothstep(-.2,.8,n.y)*(.65+.35*sin(p.x*39.0)*sin(p.z*37.0));
        col = mix(col, uSurfTint, frost*uFrost/100.0);
      }
    }
    if(uRimLight != 0.0){ col += pow(1.0 - max(dot(n, -rd), 0.0), 3.0)*uRimLight/100.0*uRimTint; }
  }
  if(showSky){ col = mix(col, Background(rd), smoothstep(0., 7.*(uFogReach/100.0), d)); }
  if(uVignetteAmt != 0.0){ col *= 1.0 - uVignetteAmt/100.0*clamp(dot(uv*2.0, uv*2.0)*0.5, 0.0, 1.0); }
  if(uGrainAmt != 0.0){ col += (fract(sin(dot(fragCoord, vec2(12.9898, 78.233)) + iTime)*43758.5453) - 0.5)*uGrainAmt/100.0*0.2; }
  // Premultiply the entire object (including grain); empty pixels are exact black.
  if(!showSky){ col *= coverage; }
  fragColor = vec4(col, coverage);
}`
}
,
{
  name: "Bechamel (4djBzz)",
  ch: ["","","",""],
  src: `// Shadertoy 4djBzz "Bechamel" by leon 改 — じゃっかん軽量化(STEPS 30→22 / repeat 8→6)
// Slot B では実 alpha で背景を透過 (クロマキー不使用)
// @param speed 0..3 = 1 @desc 動きの速さ。0 で止まる
// @param uRepeat 2..6 = 6 @desc 重ねる輪と触手 (ジャイロ) の段数。四捨五入した整数で、最大 6
// @param uRingRadius 50..150 = 100 @desc 輪 (トーラス) の半径 (%)
// @param uRingSpacing 0..300 = 100 @desc 段が進むごとに輪の半径が広がる量 (%)。0 で全段が同じ大きさ
// @param uRingThick 30..300 = 100 @desc 輪の管の太さ (%)
// @param uTentacle 25..400 = 100 @desc 中心を貫く触手 (棒) の太さ (%)
// @param uRibRadius 40..200 = 100 @desc 触手に沿って並ぶ小さな輪の半径 (%)
// @param uRibThick 30..400 = 100 @desc 触手に沿う小さな輪の管の太さ (%)
// @param uRibPitch 50..300 = 100 @desc 触手に沿う小さな輪の間隔 (%)
// @param uBlend 20..250 = 100 @desc 輪と触手が溶け合う幅 (%)。大きいほど滑らかにつながる
// @param uRibBlend 20..300 = 100 @desc 小さな輪が触手と溶け合う幅 (%)
// @param uTwist 0..180 = 100 @desc 中心から離れるほど形をねじる量 (%)。0 でねじれなし
// @param uSway 0..250 = 100 @desc 段ごとの横方向のうねり (%)。横位置に応じて形が回る量
// @param uShell 30..300 = 100 @desc 形と判定する距離のしきい値 (%)。上げると殻が厚く濃くなる
// @param uCamDist 60..130 = 100 @desc カメラから対象までの距離 (%)
// @param uFov 60..200 = 100 @desc 画角の係数 (%)。上げるほど狭く拡大、下げると広く遠近が強まる
// @param uRoll -180..180 = 0 @desc 画面の回転 (度)
// @param uCenterX -60..60 = 0 @desc 視線の中心の左右ずらし (%)
// @param uCenterY -60..60 = 0 @desc 視線の中心の上下ずらし (%)
// @param uViewPitch -90..90 = 0 @desc カメラの上下の振り (度)
// @param uViewYaw -90..90 = 0 @desc カメラの左右の振り (度)
// @param uMirrorX 0..150 = 0 @desc 左右に鏡像で折り返す位置のずれ (%)。0 でなし
// @param uTileSize 0..600 = 0 @desc 空間を繰り返す周期の追加量 (%)。0 でなし、大きいほど間隔が広い
// @param uSquashX 100..200 = 100 @desc 横方向の伸び (%)。100 で等倍、大きいほど横長
// @param uPhaseShift -180..180 = 0 @desc 全段の回転の位相ずらし (度)
// @param uDither 0..400 = 100 @desc 光線の歩幅のランダム量 (%)。下げると縞、上げると粒状
// @param uDepthFade -60..100 = 0 @desc 奥行きによる明暗 (%)。正で奥ほど暗く、負で奥ほど明るく
// @param uHalo 0..100 = 0 @desc 形の周りのにじみ (%)
// @param uVignette 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uGrain 0..100 = 0 @desc 形の上に乗る粒状ノイズの量 (%)
// @param uInkColor color = #ffffff @desc 形の色 (掛け算)
uniform float speed;
uniform float uSlotIsA; // 1=Slot A / 0=Slot B (B では暗部を実 alpha で透過)
uniform float uRepeat; // 重ねるジャイロ (輪+触手) の段数。既定 6
uniform float uRingRadius; // 輪 (トーラス) の半径 (%)
uniform float uRingSpacing; // 段ごとの輪の半径の広がり (%)。0 で全段が同じ大きさ
uniform float uRingThick; // 輪の太さ (%)
uniform float uTentacle; // 触手 (シリンダー) の太さ (%)
uniform float uRibRadius; // 触手に沿った小さな輪の半径 (%)
uniform float uRibThick; // 触手に沿った小さな輪の太さ (%)
uniform float uRibPitch; // 触手に沿った小さな輪の間隔 (%)
uniform float uBlend; // 輪と触手の溶け合い幅 (%)
uniform float uRibBlend; // 小さな輪の溶け合い幅 (%)
uniform float uTwist; // 中心からの距離に応じたねじれ (%)。0 でねじれなし
uniform float uSway; // 段ごとの横方向のうねり (%)
uniform float uShell; // 形の殻の厚み (%)。上げると太く濃い
uniform float uCamDist; // カメラから対象までの距離 (%)
uniform float uFov; // 画角 (%)。上げると広角で遠近が強くなる
uniform float uRoll; // 画面の回転 (度)
uniform float uCenterX; // 視線の中心の左右 (%)
uniform float uCenterY; // 視線の中心の上下 (%)
uniform float uViewPitch; // カメラの見下ろし・見上げ (度)
uniform float uViewYaw; // カメラの左右の振り (度)
uniform float uMirrorX; // 左右に鏡像で並べる間隔 (%)。0 でなし
uniform float uTileSize; // 空間の繰り返し間隔 (%)。0 でなし。小さいほど密
uniform float uSquashX; // 横方向の引き伸ばし (%)
uniform float uPhaseShift; // 全体の回転の位相 (度)
uniform float uDither; // 距離のディザ量 (%)。下げると縞、上げると粒状
uniform float uDepthFade; // 奥ほど暗く (+) / 奥ほど明るく (-) (%)
uniform float uHalo; // 形の周りのにじみ (%)
uniform float uVignette; // 周辺減光 (%)
uniform float uGrain; // 粒状のざらつき (%)
uniform vec3 uInkColor; // 形の色のティント
#define PI 3.14159
#define TAU PI*2.
#define t (iTime*speed*.3)
#define STEPS 22.
#define BIAS (0.01*(uShell/100.))
#define DIST_MIN 0.01
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float cyl(vec2 p, float r){ return length(p)-r; }
float torus(vec3 p, vec2 s){ vec2 q=vec2(length(p.xz)-s.x,p.y); return length(q)-s.y; }
float smin(float a, float b, float r){ float h=clamp(.5+.5*(b-a)/r,0.,1.); return mix(b,a,h)-r*h*(1.-h); }
float rand(vec2 co){ return fract(sin(dot(co*0.123,vec2(12.9898,78.233)))*43758.5453); }
vec3 camera(vec3 p){
  p.yz *= rot((PI*(iMouse.y/iResolution.y-.5)*step(0.5,iMouse.z)));
  p.xz *= rot((PI*(iMouse.x/iResolution.x-.5)*step(0.5,iMouse.z)));
  p.yz *= rot(-PI*.5);
  return p;
}
float map(vec3 p){
  vec3 p1 = p;
  float geo = 1.;
  float cy = 0.2*(uRibPitch/100.);
  float repeat = 6.;
  p1.xy *= rot(length(p)*.5*(uTwist/100.));
  for(float i=0.; i<repeat; ++i){
    if(i >= floor(uRepeat + 0.5)) break;
    p1.yz *= rot(.3+t*0.5+uPhaseShift*0.0174533);
    p1.xy *= rot(.2+t);
    p1.xz *= rot(.15+t*2.);
    p1.xy *= rot(p.x*.5*(uSway/100.)+t);
    geo = smin(geo, torus(p1,vec2((1.+i*.2*(uRingSpacing/100.))*(uRingRadius/100.),.02*(uRingThick/100.))), .5*(uBlend/100.));         // ジャイロスコープ(トーラス)
    geo = smin(geo, cyl(p1.xz,.04*(uTentacle/100.)), .5*(uBlend/100.));                      // 触手シリンダー
    vec3 p2 = p1; p2.y = mod(p2.y,cy)-cy/2.;
    geo = smin(geo, torus(p2,vec2(.4*(uRibRadius/100.),.01*(uRibThick/100.))), .2*(uRibBlend/100.));              // シリンダー沿いのトーラス
  }
  return geo;
}
void mainImage(out vec4 color, in vec2 coord){
  vec2 uv = (coord.xy-.5*iResolution.xy)/iResolution.y;
  if(uRoll != 0.0){ float ra = uRoll*0.0174533; uv *= rot(ra); }
  uv -= vec2(uCenterX, uCenterY)/100.;
  vec3 eye = vec3(uv,-3.*(uCamDist/100.));
  vec3 ray = normalize(vec3(uv,.5*(uFov/100.)));
  if(uViewPitch != 0.0){ float a = uViewPitch*0.0174533; eye.yz *= rot(a); ray.yz *= rot(a); }
  if(uViewYaw != 0.0){ float a = uViewYaw*0.0174533; eye.xz *= rot(a); ray.xz *= rot(a); }
  eye = camera(eye);
  ray = camera(ray);
  vec3 pos = eye;
  float shade = 0.;
  float halo = 0.;
  vec2 seed = (coord.xy/iResolution.xy) + fract(iTime);
  float tAcc = 0., tFirst = -1.;
  for(float i=0.; i<STEPS; ++i){
    vec3 mp = pos;
    if(uMirrorX != 0.0) mp.x = abs(mp.x) - uMirrorX/100.;
    if(uTileSize != 0.0){ float tc = 4. + uTileSize/100.; mp = mod(mp + .5*tc, tc) - .5*tc; }
    float sqx = 1.;
    if(uSquashX != 100.0){ sqx = uSquashX/100.; mp.x /= sqx; }
    float dist = map(mp);
    if(dist < BIAS){ shade += 1. - (uDepthFade/100.)*(i/(STEPS-1.)); if(tFirst < 0.) tFirst = tAcc; }
    if(uHalo != 0.0) halo += 1./(1.+60.*abs(dist));
    dist = abs(dist)*(.8+0.2*(uDither/100.)*rand(seed*vec2(i)));              // ディザ
    dist = max(DIST_MIN, dist);
    pos += ray*dist; tAcc += dist;
  }
  { float bcE = 3.*(uCamDist/100.); vjDepth = (tFirst < 0.) ? 0. : clamp(1. - (tFirst - (bcE - 2.)) / 4., 0., 1.); } // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
  float v = shade/(STEPS-1.);
  if(uHalo != 0.0) v += (uHalo/100.)*halo/(STEPS-1.)*.6;
  // 旧クロマキー (smoothstep(0.03,0.16,lum)) と同じカーブを実 alpha として出力
  float a = mix(smoothstep(0.03, 0.16, v), 1.0, uSlotIsA);
  vec3 col = vec3(v) * uInkColor;
  if(uVignette != 0.0) col *= 1. - (uVignette/100.)*clamp(dot(uv,uv)*4., 0., 1.);
  if(uGrain != 0.0) col += (rand(floor(coord)+iTime)-.5)*(uGrain/100.)*.8*step(0.001,v);
  color = vec4(col, a);
}`
}

,
{
  name: "Wildstyle SDF",
  ch: ["", "", "", ""],
  src: `// @param uInvRadius 40..250 = 100 @desc 球面反転の半径 (%)。折りたたみの 2 段目の反転の大きさ
// @param uInvLimit 70..140 = 100 @desc 後段の反転の最大倍率 (%)
// @param uBlockSize 50..150 = 100 @desc 太い柱の断面の大きさ (%)
// @param uBarThick 40..250 = 100 @desc 細い梁の太さ (%)
// @param uMixExtra 0..30 = 0 @desc 折りたたみの途中で元の座標へ戻す割合の上乗せ (%)
// @param uSdfWarp 0..250 = 0 @desc 空間をうねらせる追加量 (%)
// @param uInflate -40..40 = 0 @desc 形の膨らみ (+) と痩せ (-)
// @param uTurnXZ -180..180 = 0 @desc XZ 平面の回転の位相ずらし (度)
// @param uTurnXY -180..180 = 0 @desc XY 平面の回転の位相ずらし (度)
// @param uAoStrength 30..250 = 100 @desc 隙間の暗さ (%)。100 より大きいと隙間が濃く暗くなる
// @param uShadowSoft 20..400 = 100 @desc 影の抜け具合 (%)。上げるほど影が薄く、下げると濃くなる
// @param uCamDist 70..140 = 100 @desc カメラの距離 (%)
// @param uRoll -45..45 = 0 @desc 画面の回転 (度)
// @param uCenterX -50..50 = 0 @desc 構図の左右ずらし (%)
// @param uCenterY -30..30 = 0 @desc 構図の上下ずらし (%)
// @param uSwirl 0..300 = 100 @desc 画面の渦巻きの強さ (%)。中心から離れるほどねじれる
// @param uRipple 0..400 = 100 @desc 画面のうねりの振れ幅 (%)
// @param uLightDirX -100..100 = 0 @desc 光の向きの左右への振り (%)
// @param uLightDirY -100..100 = 0 @desc 光の向きの上下への振り (%)
// @param uLightDirZ -100..100 = 0 @desc 光の向きの前後への振り (%)
// @param uAoReach 40..250 = 100 @desc 隙間の暗がりの届く距離 (%)
// @param uAmbientFill 20..400 = 100 @desc 空の環境光の量 (%)
// @param uSpecular 0..200 = 0 @desc ハイライトの強さ (%)。0 でなし
// @param uRimLight 0..200 = 0 @desc 輪郭のリムライトの強さ (%)。0 でなし
// @param uFogAmt 0..200 = 0 @desc 遠景の霧の濃さ (%)。0 でなし
// @param uVignetteAmt 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uGrainAmt 0..100 = 0 @desc フィルムグレインの量 (%)
// @param uBlockTint color = #ffffff @desc (未使用) 太い柱の色味
// @param uBarTint color = #ffffff @desc (未使用) 細い梁の色味
// @param uSunTint color = #ffffff @desc ハイライト (光源) の色。掛け算
// @param uSkyTint color = #ffffff @desc (未使用) 環境光 (空) の色味
// @param uBgTint color = #ffffff @desc (未使用) 背景の色味
uniform float uSlotIsA;   // 1=Slot A / 0=Slot B (B では背景を透過)
// @param uBgColor color = #000000 @desc 背景色。透ける部分 (Slot B で下が見える所) に敷く色
uniform vec3 uBgColor;
uniform float uInvRadius; // 反転球の半径 (%)
uniform float uInvLimit; // 反転の最大倍率 (%)
uniform float uBlockSize; // 太い柱の断面の大きさ (%)
uniform float uBarThick; // 細い梁の太さ (%)
uniform float uMixExtra; // 元の座標へ戻す割合の上乗せ (%)
uniform float uSdfWarp; // 空間のうねりの追加量 (%)
uniform float uInflate; // 形の膨らみ・痩せ
uniform float uTurnXZ; // XZ 回転の位相ずらし (度)
uniform float uTurnXY; // XY 回転の位相ずらし (度)
uniform float uAoStrength; // 隙間の暗さ (%)
uniform float uShadowSoft; // 影の届き方 (%)
uniform float uCamDist; // カメラ距離 (%)
uniform float uRoll; // 画面のロール (度)
uniform float uCenterX; // 構図の左右位置 (%)
uniform float uCenterY; // 構図の上下位置 (%)
uniform float uSwirl; // 画面の渦巻きの強さ (%)
uniform float uRipple; // 画面のうねりの振れ幅 (%)
uniform float uLightDirX; // 光の向き 左右 (%)
uniform float uLightDirY; // 光の向き 上下 (%)
uniform float uLightDirZ; // 光の向き 前後 (%)
uniform float uAoReach; // AO の届く距離 (%)
uniform float uAmbientFill; // 空の環境光の量 (%)
uniform float uSpecular; // ハイライトの強さ (%)
uniform float uRimLight; // 輪郭のリムライト (%)
uniform float uFogAmt; // 遠景の霧の濃さ (%)
uniform float uVignetteAmt; // 周辺減光 (%)
uniform float uGrainAmt; // フィルムグレイン (%)
uniform vec3 uBlockTint; // 太い柱の色味
uniform vec3 uBarTint; // 細い梁の色味
uniform vec3 uSunTint; // 光源の色味
uniform vec3 uSkyTint; // 環境光 (空) の色味
uniform vec3 uBgTint; // 背景の色味
float gBlock, gBar;
vec2 gCS783, gCS881, gCS781, gCSxz, gCSxy;
bool gWarp, gTxz, gTxy, gMixX, gInfl;
float gInvR2, gInvLim, gMixW, gInflD, gWarpK;
vec4 fold1(vec4 z) {
    vec3 p = z.xyz;
    p = p - 2.0 * clamp(p, -1.0, 1.0);
    return vec4(p, z.w);
}

vec4 fold2(vec4 z) {
    vec3 p = z.xyz;
    p = p - 2.0 * clamp(p, -1.0, 1.0);
    return vec4(p * 2.0, 2.0 * z.w);
}

vec4 invertRadius(vec4 z, float radius2, float limit) {
  float r2 = dot(z.xyz, z.xyz);
  float f = clamp(radius2 / r2, 1., limit);
  return z * f;
}

vec4 affine(vec4 z, float factor, vec3 offset) {
  z.xyz *= factor;
  z.xyz += offset;
  z.w *= abs(factor);
  return z;
}

vec4 mandel(vec4 z, vec3 offset) {
  float x = z.x;
  float y = z.y;

  z.w = 2. * length(z.xy) * z.w + 1.;

  z.x = x*x - y*y + offset.x;
  z.y = 2.*x*y + offset.y;

  return z;
}

vec4 invert(vec4 z, float factor) {
  float r2 = dot(z.xyz, z.xyz);
  float f = factor / r2;
  return z * f;
}

vec4 rotateXY(vec4 z, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  mat2 m = mat2(c, s, -s, c);
  return vec4(m * z.xy, z.zw);
}

vec4 rotateXZ(vec4 z, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  mat2 m = mat2(c, s, -s, c);
  vec2 r = m * z.xz;
  return vec4(r.x, z.y, r.y, z.w);
}

vec4 rotateXYcs(vec4 z, vec2 cs) {
  mat2 m = mat2(cs.x, cs.y, -cs.y, cs.x);
  return vec4(m * z.xy, z.zw);
}

vec4 rotateXZcs(vec4 z, vec2 cs) {
  mat2 m = mat2(cs.x, cs.y, -cs.y, cs.x);
  vec2 r = m * z.xz;
  return vec4(r.x, z.y, r.y, z.w);
}

vec4 shiftXY(vec4 z, float angle, float radius) {
  float c = cos(angle);
  float s = sin(angle);
  return vec4(vec2(c, s) * radius + z.xy, z.zw);
}

float surface = 0.0;
float sdf_d(vec3 p) {
    //vec3 pmod = mod(p + 2.0, 4.0) - 2.0;
    float t = iTime * .2;
    // ワープ/カーブ: 入力座標を流れる正弦場でうねらせる(空間を歪める)
    p += 0.3 * sin(p.zxy * 0.9 + t * 0.7);
    vec4 z = vec4(p, 1.0);

    vec3 vo1 = vec3(sin(t * .1), cos(t * .0961), sin(t * .017)) * 1.1;
    vec3 vo2 = vec3(cos(t * .07), sin(t * .0533), sin(t * .138)) * 1.1;
    vec3 vo3 = vec3(sin(t * .031), sin(t * .0449), cos(t * .201)) * 1.1;
    
    z = invertRadius(z, 10.0, 1.5);
    z = invertRadius(z, 10.0*10.0, 2.0);
    z = rotateXZ(z, t * .783);
    z = invertRadius(z, 4.0*4.0, 2.0);
    z = mix(z, vec4(p, 1.0), .25);
    z = rotateXY(z, t * .881);
    z = fold1(z);    z = invertRadius(z, 4.0*4.0, 2.0);
    z = mix(z, vec4(p, 1.0), .25);
    z = rotateXY(z, t * .781);
    z = fold1(z);    z = rotateXZ(z, t * .783);
    z = fold1(z);
    z = mix(z, vec4(p, 1.0), .25);
    z = invertRadius(z, 10.0*10.0, 3.0);
    z = fold1(z);
    z = fold1(z);
    z = mix(z, vec4(p, 1.0), .25);
    z = invertRadius(z, 10.0*10.0, 2.0);


    vec3 po = vec3(0.0, 0.0, 0.0);

    vec3 box = abs(z.xyz);
    float d1 = (max(box.x - 2.0, max(box.y - 2.0, box.z - 10.0))) / z.w;
    float d2 = (max(box.x - 20.0, max(box.y - .5, box.z - .5))) / z.w;

    float d3 = min(d1, d2);
    if (d2 == d3) {
      surface = 1.0;
    }
    else {
      surface = 0.0;
    }
    return d3*.9;
}

bool gCustom;
float sdf_c(vec3 p) {
    //vec3 pmod = mod(p + 2.0, 4.0) - 2.0;
    float t = iTime * .2;
    // ワープ/カーブ: 入力座標を流れる正弦場でうねらせる(空間を歪める)
    p += 0.3 * sin(p.zxy * 0.9 + t * 0.7);
    if(gWarp){ p += 0.3 * gWarpK * sin(p.zxy * 0.9 + t * 0.7); }
    vec4 z = vec4(p, 1.0);

    vec3 vo1 = vec3(sin(t * .1), cos(t * .0961), sin(t * .017)) * 1.1;
    vec3 vo2 = vec3(cos(t * .07), sin(t * .0533), sin(t * .138)) * 1.1;
    vec3 vo3 = vec3(sin(t * .031), sin(t * .0449), cos(t * .201)) * 1.1;
    
    z = invertRadius(z, 10.0, 1.5);
    z = invertRadius(z, gInvR2, 2.0);
    z = rotateXZcs(z, gCS783);
    if(gTxz){ z = rotateXZcs(z, gCSxz); }
    z = invertRadius(z, 4.0*4.0, 2.0);
    z = mix(z, vec4(p, 1.0), .25);
    if(gMixX){ z = mix(z, vec4(p, 1.0), gMixW); }
    z = rotateXYcs(z, gCS881);
    if(gTxy){ z = rotateXYcs(z, gCSxy); }
    z = fold1(z);    z = invertRadius(z, 4.0*4.0, 2.0);
    z = mix(z, vec4(p, 1.0), .25);
    if(gMixX){ z = mix(z, vec4(p, 1.0), gMixW); }
    z = rotateXYcs(z, gCS781);
    z = fold1(z);    z = rotateXZcs(z, gCS783);
    z = fold1(z);
    z = mix(z, vec4(p, 1.0), .25);
    if(gMixX){ z = mix(z, vec4(p, 1.0), gMixW); }
    z = invertRadius(z, 10.0*10.0, gInvLim);
    z = fold1(z);
    z = fold1(z);
    z = mix(z, vec4(p, 1.0), .25);
    if(gMixX){ z = mix(z, vec4(p, 1.0), gMixW); }
    z = invertRadius(z, 10.0*10.0, 2.0);


    vec3 po = vec3(0.0, 0.0, 0.0);

    vec3 box = abs(z.xyz);
    float d1 = (max(box.x - 2.0*gBlock, max(box.y - 2.0*gBlock, box.z - 10.0))) / z.w;
    float d2 = (max(box.x - 20.0, max(box.y - .5*gBar, box.z - .5*gBar))) / z.w;

    float d3 = min(d1, d2);
    if (d2 == d3) {
      surface = 1.0;
    }
    else {
      surface = 0.0;
    }
    if(gInfl){ d3 -= gInflD; }
    return d3*.9;
}

float sdf(vec3 p){ if(!gCustom) return sdf_d(p); return sdf_c(p); }
vec3 normal(vec3 p) {
	vec2 e = vec2(.0001, 0.0);
    float f = sdf(p);
    return normalize(vec3(
        sdf(p + e.xyy) - f,
        sdf(p + e.yxy) - f,
        sdf(p + e.yyx) - f
    ));
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    gBlock = uBlockSize/100.0; gBar = uBarThick/100.0;
    {
      float t0 = iTime * .2;
      gCS783 = vec2(cos(t0 * .783), sin(t0 * .783));
      gCS881 = vec2(cos(t0 * .881), sin(t0 * .881));
      gCS781 = vec2(cos(t0 * .781), sin(t0 * .781));
      gCSxz = vec2(cos(uTurnXZ*0.0174533), sin(uTurnXZ*0.0174533));
      gCSxy = vec2(cos(uTurnXY*0.0174533), sin(uTurnXY*0.0174533));
      gWarp = (uSdfWarp != 0.0); gTxz = (uTurnXZ != 0.0); gTxy = (uTurnXY != 0.0);
      gMixX = (uMixExtra != 0.0); gInfl = (uInflate != 0.0);
      gInvR2 = 10.0*10.0*(uInvRadius/100.0); gInvLim = 3.0*(uInvLimit/100.0);
      gCustom = (uInvRadius != 100.0 || uInvLimit != 100.0 || uBlockSize != 100.0 || uBarThick != 100.0 || uMixExtra != 0.0 || uSdfWarp != 0.0 || uInflate != 0.0 || uTurnXZ != 0.0 || uTurnXY != 0.0);
      gMixW = uMixExtra/100.0; gInflD = uInflate/1000.0; gWarpK = uSdfWarp/100.0;
    }
	vec2 uv = fragCoord.xy / iResolution.xy;
    vec2 xy = (uv * 2.0 - 1.0) * vec2(iResolution.x / iResolution.y, 1.0);

    // ワープ/カーブ: 画面座標を「中心からの距離依存の渦巻き」+「うねり」で歪める
    if(uCenterX != 0.0 || uCenterY != 0.0){ xy -= vec2(uCenterX, uCenterY)/50.0; }
    if(uRoll != 0.0){ float rl = radians(uRoll); xy = mat2(cos(rl), -sin(rl), sin(rl), cos(rl)) * xy; }
    float rr = length(xy);
    float sw = (0.22 + 0.22*sin(iTime*0.2)) * rr * (uSwirl/100.0);
    xy = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * xy;                     // 渦巻き(カーブ)
    xy += 0.09 * (uRipple/100.0) * vec2(sin(xy.y*3.0 + iTime*0.6), cos(xy.x*3.0 + iTime*0.5)); // うねりワープ

    vec3 color = vec3(.03, .02, .02) * (1.5 - uv.y);

    vec3 light = vec3(.577);
    if(uLightDirX != 0.0 || uLightDirY != 0.0 || uLightDirZ != 0.0){ light = normalize(vec3(.577) + vec3(uLightDirX, uLightDirY, uLightDirZ)/50.0); }
    float angle = 1.0-iMouse.x * .005;
    float c = cos(angle);
    float s = sin(angle);
    mat3 camera = mat3(
        c,  0.0, -s,
         0.0,  1.0, 0.0,
        s,  0.0, c//,
	);
    float fov = .5;

    vec3 rd = camera * normalize(vec3(xy * fov,-1.0));
    vec3 ro = vec3(s,0.0,c)*30.0;
    if(uCamDist != 100.0){ ro *= uCamDist/100.0; }
    
    float tmax = 100.0;
    float dmin = .001;
    float t = 0.0;
    float d = sdf(ro);
    if (d < 0.0) rd = -rd;
    for (int i = 0; i < 96; ++i) {
        vec3 p = ro + rd * t;
        d = sdf(p);
        t += d;
        if (t > tmax || d < dmin) break;
    }

    vec3 p = ro + rd * t;
    float tHit = t;
    vec3 n = normal(p);
    float mask = (t < tmax && d < dmin) ? 1.0 : 0.0;
    if (t < tmax && d < dmin) {
      vjDepth = clamp(1.0 - (tHit - (length(ro) - 15.0)) / 30.0, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
      vec3 albedo = mix(vec3(1., .5, .1), vec3(1.0), surface);
  	  float diffuse = clamp(dot(n, light), 0.0, 1.0);
      
      float ao = 0.0;
      float am = 0.0;
      float step = .05*(uAoReach/100.0);
      vec3 pa = p;
      for (int i = 0; i < 8; ++i) {
          pa += n * step;
          am += step;
          ao += max(0.0, sdf(pa) / am);
          step += .05*(uAoReach/100.0);
      }
      
      t = .1;
      float shadow = 1.0;
      if (diffuse > 0.0) {
        for (int i = 0; i < 24; ++i) {
          vec3 pb = p + light * t;
          d = sdf(pb);
          t += d;
          if (d < 0.0) break;
        }
        
        shadow = clamp(d*(uShadowSoft/100.0), 0.0, 1.0);
        diffuse *= shadow;
      }
        
      ao = (.2 + .8 * ao / 8.0);
      if(uAoStrength != 100.0){ ao = pow(max(ao, 1e-4), uAoStrength/100.0); }
      float ambient = 0.08*(uAmbientFill/100.0);

      vec3 sun = vec3(1.0, 1.0, .85);
      vec3 sky = vec3(1.0, .5, .5);
      color = 6.0 * vec3(mix(sun * diffuse, sky, ambient) * ao * ao * albedo * 5.0);
      if(uSpecular != 0.0){ vec3 hv = normalize(light - rd); color += pow(max(dot(n, hv), 0.0), 40.0)*shadow*uSpecular/100.0*12.0*uSunTint; }
      if(uRimLight != 0.0){ color += pow(1.0 - max(dot(n, -rd), 0.0), 3.0)*uRimLight/100.0*sky*2.0; }
      color = color/(1.0+color);
      if(uFogAmt != 0.0){ color = mix(color, sky*0.2, 1.0 - exp(-tHit*uFogAmt/100.0*0.03)); }
    }
    
	if(uVignetteAmt != 0.0){ color *= 1.0 - uVignetteAmt/100.0*clamp(dot(uv*2.0-1.0, uv*2.0-1.0)*0.5, 0.0, 1.0); }
	if(uGrainAmt != 0.0){ color += (fract(sin(dot(fragCoord, vec2(12.9898, 78.233)) + iTime)*43758.5453) - 0.5)*uGrainAmt/100.0*0.2; }
	vec3 col = sqrt(max(color, 0.0));
	if(mask < 0.5){ col = (col + uBgColor) * uSlotIsA; }
	fragColor = vec4(col, mix(mask, 1.0, uSlotIsA));
}`
}


,
{
  name: "Cube Surface II (Mty3DV)",
  ch: ["","","",""],
  src: `//By Nestor Vina
// @param uCubeSize 65..140 = 100 @desc 立方体の大きさ (%)
// @param uCubeHeight 50..300 = 100 @desc 立方体の縦の長さ (%)。上げると柱状、下げると板状
// @param uCubeRound 0..100 = 0 @desc 立方体の角の丸み (%)。100 で球に近づく
// @param uGridPitch 70..150 = 100 @desc 格子の間隔 (%)。下げると立方体が重なり合う
// @param uWaveHeight 0..250 = 100 @desc 地面のうねりの高さ (%)。0 で平ら
// @param uWaveFreq 40..200 = 100 @desc 地面のうねりの細かさ (%)
// @param uWaveSkew -100..100 = 0 @desc うねりの向きの傾き (%)。0 で斜め、-100 で奥行き方向のみ
// @param uSlope 95..140 = 100 @desc 格子面の傾斜 (%)
// @param uCubeTumble 0..60 = 0 @desc 立方体を一律にひねる角度 (度)
// @param uEyeHeight 70..160 = 100 @desc カメラの高さ (%)
// @param uShade 0..200 = 100 @desc 面ごとの陰影の強さ (%)
// @param uFog 0..100 = 0 @desc 遠方を灰色に霞ませる量 (%)
// @param uColorRing 25..400 = 100 @desc 色の同心の縞の細かさ (%)
// @param uFov 30..70 = 45 @desc カメラの画角 (度)。下げると望遠、上げると広角
// @param uCamYaw -25..25 = 0 @desc カメラの左右の振り (度)
// @param uCamPitch -4..12 = 0 @desc カメラの上下の振り (度)。カメラ位置ごと回る
// @param uCamRoll -30..30 = 0 @desc 画面の傾き (度)
// @param uCamSlide -100..100 = 0 @desc カメラの横スライド (%)。格子との位置関係が変わる
// @param uSunAzimuth -180..180 = 0 @desc 光の向きの水平回転 (度)
// @param uSunElevation -60..60 = 0 @desc 光の向きの上下の傾き (度)
// @param uSpecular 0..200 = 0 @desc ハイライトの強さ (%)。0 でなし
// @param uRimLight 0..300 = 0 @desc 輪郭の縁取りの光の強さ (%)。0 でなし
// @param uAmbientGlow 0..300 = 100 @desc 暗部に足すほのかな橙の明るさ (%)
// @param uColorBias -50..50 = 0 @desc 立方体の 2 色の偏り (%)。正で青側、負で赤紫側
// @param uVignetteAmount 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uCubeTintA color = #ffffff @desc 赤紫側の色への掛け算。白で元と同じ
// @param uCubeTintB color = #ffffff @desc 青側の色への掛け算。白で元と同じ
uniform float uSlotIsA;   // 1=Slot A / 0=Slot B (B では背景を透過)
// @param uBgColor color = #4d4d4d @desc 背景色。透ける部分 (Slot B で下が見える所) に敷く色
uniform vec3 uBgColor;
uniform float uCubeSize;     // 立方体の大きさ (%)
uniform float uCubeHeight;   // 立方体の縦の長さ (%)。上げると柱状、下げると板状
uniform float uCubeRound;    // 立方体の角の丸み (%)。100 で球に近づく
uniform float uGridPitch;    // 格子の間隔 (%)。下げると立方体が重なり合う
uniform float uWaveHeight;   // 地面のうねりの高さ (%)。0 で平ら
uniform float uWaveFreq;     // 地面のうねりの細かさ (%)
uniform float uWaveSkew;     // うねりの向きの傾き (%)。0 で斜め / -100 で奥行き方向のみ
uniform float uSlope;        // 格子面の傾斜 (%)
uniform float uCubeTumble;   // 立方体を一律にひねる角度 (度)
uniform float uEyeHeight;    // カメラの高さ (%)
uniform float uShade;        // 面ごとの陰影の強さ (%)
uniform float uFog;          // 遠方を灰色に霞ませる量
uniform float uColorRing;    // 色の同心の縞の細かさ (%)
uniform float uFov;          // カメラの画角 (度)。下げると望遠、上げると広角
uniform float uCamYaw;       // カメラの左右の振り (度)
uniform float uCamPitch;     // カメラの上下の振り (度)。カメラ位置ごと回る
uniform float uCamRoll;      // 画面の傾き (度)
uniform float uCamSlide;     // カメラの横スライド (%)。格子との位置関係が変わる
uniform float uSunAzimuth;   // 光の向き: 水平方向の回転 (度)
uniform float uSunElevation; // 光の向き: 上下方向の傾き (度)
uniform float uSpecular;     // ハイライトの強さ (%)。0 でなし
uniform float uRimLight;     // 輪郭の縁取りの光 (%)。0 でなし
uniform float uAmbientGlow;  // 暗部のほのかな橙の明るさ (%)
uniform float uColorBias;    // 立方体の色の 2 色の偏り (%)。正で青側、負で赤紫側へ
uniform float uVignetteAmount; // 周辺減光の強さ (%)
uniform vec3 uCubeTintA;     // 色 1 (赤紫側) への色の掛け (白で元と同じ)
uniform vec3 uCubeTintB;     // 色 2 (青側) への色の掛け (白で元と同じ)

// ray marching
const int max_iterations = 100;
const float stop_threshold = 0.02;
const float grad_step = 0.1;
const float clip_far = 1000.0;

// math
const float PI = 3.14159265359;
const float DEG_TO_RAD = PI / 180.0;

const vec3 sunDir = normalize(vec3(1.0,-1.0,1.0));


vec3 rotate( vec3 p, vec3 rot ){
    rot.z = -rot.z;
    mat3 ry = mat3(cos(rot.y), 0.0,-sin(rot.y),
			   0.0, 1.0, 0.0, 
			   sin(rot.y), 0.0, cos(rot.y)  );
    
	mat3 rz = mat3(cos(rot.z),-sin(rot.z), 0.0,
			   sin(rot.z), cos(rot.z), 0.0,
			   0.0, 0.0, 1.0 );
     
	mat3 rx = mat3(1.0, 0.0, 0.0,
			   0.0, cos(rot.x), sin(rot.x), 
			   0.0,-sin(rot.x), cos(rot.x) );
    return p*rz*ry*rx;
}


float cubes0( vec3 p, vec3 b,float c )
{
  p += vec3(0.0,22.0,0.0);
  p = rotate(p,vec3(-PI*0.135,0.0,0.0));
  vec3 initialp = p;
  p.xz = mod(p.xz,c) - 0.5 * c;
  vec2 index = floor(initialp.xz/c);
  
  float incidence = length(index)*0.1;
  incidence += sin((index.x + index.y)*0.1 + iTime*0.1)*0.03;

  p = rotate(p,vec3(iTime*incidence,iTime*incidence,0.0));
  
  vec3 d = abs(p) - b;
  return min(max(d.x,max(d.y,d.z)),0.0) + length(max(d,0.0));
}

vec2 mapCubeSkin0(vec3 p){
    float c = 1.0;
    vec2 index = floor(p.xz/c);
    float minDist = cubes0(p,vec3(0.5,0.5,.5),c);
   	float color = (1.0+sin(length(index.xy)*0.2+iTime))*0.5;
	return vec2(minDist, color);
}

vec2 map0( vec3 p) {
    p.y += sin((p.x+p.z)*0.3+iTime*3.0);
    return mapCubeSkin0(p);
}

bool gCustom = false;

float cubes( vec3 p, vec3 b,float c )
{
  p += vec3(0.0,22.0,0.0);
  p = rotate(p,vec3(-PI*0.135*(uSlope/100.0),0.0,0.0));
  vec3 initialp = p;
  p.xz = mod(p.xz,c) - 0.5 * c;
  vec2 index = floor(initialp.xz/c);
  
  float incidence = length(index)*0.1;
  incidence += sin((index.x + index.y)*0.1 + iTime*0.1)*0.03;

  p = rotate(p,vec3(iTime*incidence,iTime*incidence,0.0));
  if(uCubeTumble != 0.0){ float tb = uCubeTumble*DEG_TO_RAD; p = rotate(p,vec3(tb,tb*0.6,0.0)); }
  
  if(uCubeRound != 0.0){
    float rr = min(b.x,min(b.y,b.z))*(uCubeRound/100.0);
    vec3 q = abs(p) - (b - vec3(rr));
    return min(max(q.x,max(q.y,q.z)),0.0) + length(max(q,0.0)) - rr;
  }
  vec3 d = abs(p) - b;
  return min(max(d.x,max(d.y,d.z)),0.0) + length(max(d,0.0));
}

//Map
vec2 mapCubeSkin(vec3 p){
    float c = 1.0*(uGridPitch/100.0);
    vec2 index = floor(p.xz/c);
    float minDist = cubes(p,vec3(0.5,0.5*(uCubeHeight/100.0),.5)*(uCubeSize/100.0),c);
   	float color = (1.0+sin(length(index.xy)*(0.2*(uColorRing/100.0))+iTime))*0.5;
	return vec2(minDist, color);
}
vec2 map( vec3 p) {
    if(!gCustom) return map0(p);
    float wx = p.x;
    if(uWaveSkew != 0.0) wx = p.x*(1.0 + uWaveSkew/100.0);
    p.y += sin((wx+p.z)*(0.3*(uWaveFreq/100.0))+iTime*3.0)*(uWaveHeight/100.0);
    return mapCubeSkin(p);
}

vec2 rayMarching( vec3 origin, vec3 dir, float start, float end ) {
	
    float depth = start;
	for ( int i = 0; i < max_iterations; i++ ) {
        vec2 distResult = map( origin + dir * depth );
		float dist = distResult.x;
		if ( dist < stop_threshold ) {
			return vec2(depth,distResult.y);
		}
		depth += dist;
		if ( depth >= end) {
			return vec2(end,-1.0);
		}
	}
	return vec2(end,-1.0);
}

vec3 ray_dir( float fov, vec2 size, vec2 pos ) {
	vec2 xy = pos - size * 0.5;

	float cot_half_fov = tan( ( 90.0 - fov * 0.5 ) * DEG_TO_RAD );	
	float z = size.y * 0.5 * cot_half_fov;	
	return normalize( vec3( -xy, -z ) );
}

vec3 normal( vec3 pos ) {
	const vec3 dx = vec3( grad_step, 0.0, 0.0 );
	const vec3 dy = vec3( 0.0, grad_step, 0.0 );
	const vec3 dz = vec3( 0.0, 0.0, grad_step );
	return normalize (
		vec3(
			map( pos + dx ).x - map( pos - dx ).x,
			map( pos + dy ).x - map( pos - dy ).x,
			map( pos + dz ).x - map( pos - dz ).x			
		)
	);
}

mat3 rotationXY( vec2 angle ) {
	vec2 c = cos( angle );
	vec2 s = sin( angle );
	
	return mat3(
		c.y      ,  0.0, -s.y,
		s.y * s.x,  c.x,  c.y * s.x, 
		s.y * c.x, -s.x,  c.y * c.x
	);
}

float fresnel(vec3 n, vec3 d, float exp ){
    return pow(1.0-dot(d,n),exp);
}

vec3 material( vec3 v, vec3 n, vec3 eye,float randomIndex ) {    
    //Texturing 
    vec2 uv = v.xz;    
    
    //vec3 albedo = texture(iChannel0,vec2(randomIndex,0.0)).xyz;//vec3(0.5,0.0,0.0);
    if(uColorBias != 0.0){ randomIndex = clamp(randomIndex + uColorBias/100.0, 0.0, 1.0); }
    vec3 albedo = mix(vec3(0.5,0.1,0.4)*uCubeTintA,vec3(0.1,0.1,0.6)*uCubeTintB,randomIndex);
    
    vec3 viewDir = normalize(eye-v);    
    vec3 fresnelColor = vec3(0.4,0.3,0.7) * fresnel(n,viewDir,2.0);    
    
    vec3 sd = sunDir;
    if(uSunAzimuth != 0.0 || uSunElevation != 0.0){
        float az = uSunAzimuth*DEG_TO_RAD; float el = uSunElevation*DEG_TO_RAD;
        sd = vec3(sunDir.x*cos(az)+sunDir.z*sin(az), sunDir.y, -sunDir.x*sin(az)+sunDir.z*cos(az));
        sd = vec3(sd.x, sd.y*cos(el)-sd.z*sin(el), sd.y*sin(el)+sd.z*cos(el));
        sd = normalize(sd);
    }
    float diffuse = dot(sd,n)*(0.3*(uShade/100.0));
    vec3 ambient = vec3(0.1,0.05,0.005)*(uAmbientGlow/100.0);
    
    vec3 outc = albedo+diffuse+ambient;
    if(uSpecular != 0.0){ vec3 hv = normalize(sd+viewDir); outc += vec3(pow(max(dot(n,hv),0.0),30.0)*uSpecular/100.0*0.8); }
    if(uRimLight != 0.0){ outc += fresnelColor*(uRimLight/100.0); }
    return outc;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    gCustom = uCubeSize != 100.0 || uCubeHeight != 100.0 || uCubeRound != 0.0 || uGridPitch != 100.0 || uWaveHeight != 100.0 || uWaveFreq != 100.0 || uWaveSkew != 0.0 || uSlope != 100.0 || uCubeTumble != 0.0 || uColorRing != 100.0;
	// default ray dir
	float fov = 45.0;
	if(uFov != 45.0){ fov = uFov; }
	if(uCamRoll != 0.0){ vec2 cc = iResolution.xy*0.5; vec2 qq = fragCoord.xy - cc; float cr = uCamRoll*DEG_TO_RAD; float cs = cos(cr), sn = sin(cr); fragCoord.xy = cc + vec2(cs*qq.x - sn*qq.y, sn*qq.x + cs*qq.y); }
	vec3 dir = ray_dir( fov, iResolution.xy, fragCoord.xy );
	
	// default ray origin
	vec3 eye = vec3( 0.0, -6.0*(uEyeHeight/100.0), 45.0 );

	// rotate camera
	if(uCamSlide != 0.0){ eye.x += uCamSlide*0.1; }
	vec2 camAng = vec2(0,2.0*PI);
	if(uCamPitch != 0.0 || uCamYaw != 0.0){ camAng = vec2(uCamPitch*DEG_TO_RAD, 2.0*PI + uCamYaw*DEG_TO_RAD); }
	mat3 rot = rotationXY( camAng );
	dir = rot * dir;
	eye = rot * eye;
	
	// ray marching
    vec2 rayResult = rayMarching( eye, dir, 2.0, clip_far );
	float depth = rayResult.x;
	if ( depth >= clip_far ) {        
		vec3 bg = uBgColor == vec3(77.0 / 255.0) ? vec3(0.3) : uBgColor; // 既定色は元の精度を保つ
		fragColor = vec4(bg * uSlotIsA, mix(0.0, 1.0, uSlotIsA));
        return;
	}
	
	vjDepth = exp(-depth*0.02); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
	// shading
	vec3 pos = eye + dir * depth;
	vec3 n = normal( pos );
    vec3 fogColor = vec3(0.3,0.3,0.3);
    
   	vec3 shaded = material( pos, n, eye,rayResult.y );
    if(uFog != 0.0) shaded = mix(shaded, fogColor, 1.0 - exp(-depth*uFog/2000.0));
    if(uVignetteAmount != 0.0){ vec2 vq = fragCoord.xy/iResolution.xy - 0.5; shaded *= 1.0 - uVignetteAmount/100.0*smoothstep(0.2, 0.75, length(vq)); }
   	fragColor = vec4(shaded, 1.0);
    
}`
}
,
{
  name: "Hand Model (msSXDc)",
  ch: ["","","",""],
  src: `// @param uPalmWidth 60..150 = 100 @desc 手のひらの横幅 (%)
// @param uPalmHeight 70..140 = 100 @desc 手のひらの縦の長さ (%)
// @param uPalmThick 30..400 = 100 @desc 手のひらの厚み (%)
// @param uPalmRound 20..250 = 100 @desc 手のひらの角の丸み (%)
// @param uPalmBulge 70..140 = 100 @desc 手のひらを丸く削る球の半径 (%)。小さいほど丸く削れる
// @param uPalmArch -100..300 = 100 @desc 手のひらの反り (%)。負で逆に反る
// @param uFingerLength 60..160 = 100 @desc 指全体の長さ (%)
// @param uFingerThick 50..250 = 100 @desc 指の太さ (%)
// @param uFingerSpread 50..150 = 100 @desc 指の開き (%)。付け根の間隔
// @param uFingerCurl -100..100 = 0 @desc 指を曲げる量 (%)。負で反らす
// @param uFingerBlend 20..300 = 100 @desc 指と手のひら、指同士のつなぎの滑らかさ (%)
// @param uSkinRough 0..300 = 100 @desc 肌のごつごつ (%)。0 でなめらか
// @param uFingerWave 0..300 = 100 @desc 指の屈伸の振れ幅 (%)。0 で屈伸が止まる
// @param uFingerPhase 0..300 = 100 @desc 指ごとの屈伸のずれ (%)。0 で 4 本が同時に曲がる
// @param uThumbOpen -100..100 = 0 @desc 親指の開き (%)。負で閉じる
// @param uMiddleLength 60..160 = 100 @desc 中指だけの長さ (%)
// @param uLittleLength 60..160 = 100 @desc 小指だけの長さ (%)
// @param uCamHeight -100..100 = 0 @desc カメラの高さ (%)。負で下から見上げる
// @param uCamDist 70..150 = 100 @desc カメラの距離 (%)
// @param uCamSide -100..100 = 0 @desc カメラの横位置 (%)。手を斜めから見る
// @param uFrameY -70..70 = 0 @desc 注視点の高さ (%)。手の位置が画面上で上下する
// @param uFov 50..160 = 100 @desc 画角のズーム (%)。上げると手が大きく写る
// @param uRoll -180..180 = 0 @desc 画面の傾き (度)
// @param uLightYaw -70..70 = 0 @desc 光源の左右の向き (度)
// @param uLightPitch -30..60 = 0 @desc 光源の上下の向き (度)
// @param uWrap 0..100 = 0 @desc 陰影の回り込み (%)。上げると影の境目が柔らかく明るくなる
// @param uEdgeInk 0..100 = 0 @desc 輪郭の暗い縁取りの幅 (%)。0 でなし、大きいほど内側まで暗くなる
// @param uAOReach 0..300 = 0 @desc 接触部の暗がりの届く距離 (%)。0 でなし。指の間や付け根が沈む
// @param uToonCoarse 0..100 = 0 @desc 陰影の段の粗さ (%)。0 で連続、大きいほど少ない段数ではっきり分かれる
// @param uGrain 0..100 = 0 @desc 手に乗せる粒状ノイズの量 (%)
// @param uBodyColor color = #ffffff @desc 手の色。掛け算で白なら無変化
uniform float uPalmWidth; // 手のひらの横幅 (%)
uniform float uPalmHeight; // 手のひらの縦の長さ (%)
uniform float uPalmThick; // 手のひらの厚み (%)
uniform float uPalmRound; // 手のひらの角の丸み (%)
uniform float uPalmBulge; // 手のひらを丸く削る球の半径 (%)
uniform float uPalmArch; // 手のひらの反り (%)。負で逆に反る
uniform float uFingerLength; // 指の長さ (%)
uniform float uFingerThick; // 指の太さ (%)
uniform float uFingerSpread; // 指の開き (%)。付け根の間隔
uniform float uFingerCurl; // 指を曲げる量 (%)。負で反らす
uniform float uFingerBlend; // 指と手のひら・指同士のつなぎの滑らかさ (%)
uniform float uSkinRough; // 肌のごつごつ (%)。0 でなめらか
uniform float uFingerWave; // 指の屈伸の振れ幅 (%)。0 で屈伸が止まる
uniform float uFingerPhase; // 指ごとの屈伸のずれ (%)。0 で 4 本が同時に曲がる
uniform float uThumbOpen; // 親指の開き (%)。負で閉じる
uniform float uMiddleLength; // 中指だけの長さ (%)
uniform float uLittleLength; // 小指だけの長さ (%)
uniform float uCamHeight; // カメラの高さ (%)。負で下から見上げる
uniform float uCamDist; // カメラの距離 (%)
uniform float uCamSide; // カメラの横位置 (%)。手を斜めから見る
uniform float uFrameY; // 注視点の高さ (%)。手の位置が画面上で上下する
uniform float uFov; // 画角のズーム (%)。上げると手が大きく写る
uniform float uRoll; // 画面の傾き (度)
uniform float uLightYaw; // 光源の左右の向き (度)
uniform float uLightPitch; // 光源の上下の向き (度)
uniform float uWrap; // 陰影の回り込み (%)。上げると影の境目が柔らかく明るくなる
uniform float uEdgeInk; // 輪郭の暗い縁取りの幅 (%)。0 でなし / 大きいほど内側まで暗くなる
uniform float uAOReach; // 接触部の暗がりの届く距離 (%)。0 でなし / 指の間・付け根が沈む
uniform float uToonCoarse; // 陰影の段の粗さ (%)。0 で連続 / 大きいほど少ない段数ではっきり分かれる
uniform float uGrain; // 手に乗せる粒状ノイズの量 (%)
uniform vec3 uBodyColor; // 手の色のティント (掛け算)。白で無変化
#define int2 vec2
#define float2 vec2
#define int3 vec3
#define float3 vec3
#define int4 vec4
#define float4 vec4
#define frac fract
#define float2x2 mat2
#define float3x3 mat3
#define float4x4 mat4
#define saturate(x) clamp(x,0.,1.)
#define lerp mix
#define CurrentTime (iTime)
#define sincos(x,s,c) s = sin(x),c = cos(x)
#define mul(x,y) (x*y)
#define atan2 atan
#define fmod mod
#define static
#define MaxDist 100.f
#define SurfaceDist 0.0001f
#define FloatMax 3.402823466e+38f
#define raymarchDepth 200
#define raymarchDistMax 400.f
#define PI2 6.283185f
#define PI 3.141592f

float sdf3dSphere(float3 _point, float4 sphere)
{
    return length(_point - sphere.xyz) - sphere.w;
}

float sdf3dCapsule(float3 _point, float3 A, float3 B, float radius)
{
    float3 ab = B - A;
    float3 ap = _point - A;
    float t = saturate(dot(ap, ab) / dot(ab, ab));
    
    return length(ap - t * ab) - radius;
}

float sdf3dBox(float3 _point, float3 box, float3 boxSize)
{
    _point = abs(_point - box) - boxSize;
    return length(max(_point, 0.f)) + min(max(_point.x,max( _point.y, _point.z)), 0.f);
}

float segment(float3 _point, float4 A, float4 B)
{
    float3 ab = B.xyz - A.xyz;
    float3 ap = _point - A.xyz;
    float t = saturate(dot(ap, ab) / dot(ab, ab));
    return length(ap - t * ab) - lerp(A.w, B.w, t);
}

mat3 viewMatrix(vec3 look)
{
    vec3 right = normalize(cross(vec3(0.f, 1.f, 0.f), look));
    vec3 up = cross(look, right);
    return transpose(mat3(right, up, look));
}

float smoothMin(float a, float b, float k, float n)
{
    return min(a, b) - pow(max(k - abs(a - b), 0.f) / k, n) * k / (2.f * n);
}

float smoothMax(float a, float b, float k, float n)
{
    return max(a, b) + pow(max(k - abs(a - b), 0.f) / k, n) * k / (2.f * n);
}

float2 hash(float2 p)
{
    float3 p3 = frac(float3(p.xyx) * float3(123.1031, 144.1030, 194.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return frac((p3.xx + p3.yz) * p3.zy);
}

float3 hash(float3 p3)
{
    p3 = frac(p3 * float3(131.1031, 144.1030, 155.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return frac((p3.xxy + p3.yxx) * p3.zyx);
}

float simplexNoise(float3 p)
{
    float k1 = 0.333333f;
    float k2 = 0.166667f;
    
    int3 idx = floor(p + (p.x + p.y + p.z) * k1);
    float3 a = p - (float3(idx) - float(idx.x + idx.y + idx.z) * k2);
    
    int3 tb1Arr[8] = vec3[8]
    ( int3(0, 0, 1), int3(0, 1, 0), int3( 0), int3(0, 1, 0), int3(0, 0, 1), int3( 0), int3(1, 0, 0), int3(1, 0, 0) );
    int3 tb2Arr[8] = vec3[8]
    ( int3(0, 1, 1), int3(0, 1, 1), int3( 0), int3(1, 1, 0), int3(1, 0, 1), int3( 0), int3(1, 0, 1), int3(1, 1, 0) );
    
    uint tbIdx = (uint(a.x > a.y) << 2) | (uint(a.x > a.z) << 1) | uint(a.y > a.z);
    
    int3 tb1 = tb1Arr[tbIdx], tb2 = tb2Arr[tbIdx];
    
    float3 b = a - tb1 + k2;
    float3 c = a - tb2 + k2 * 2.f;
    float3 d = a - 1.f + k2 * 3.f;
    
    float4 kernel = max(0.5f - float4(dot(a, a), dot(b, b), dot(c, c), dot(d, d)), 0.f);
    kernel *= kernel;
    kernel *= kernel;
    float4 noise = kernel * float4(dot(a, hash(idx)*2.-1.), 
                                   dot(b, hash(idx + tb1)*2.-1.), 
                                   dot(c, hash(idx + tb2)*2.-1.), 
                                   dot(d, hash(idx + 1.f)*2.-1.));
    
    return dot(vec4(60.f), noise);
}

float2x2 rot2D(float t)
{
    float s, c;
    sincos(t, s, c);
    return float2x2(c, s, -s, c);
}


float sdHand(float3 p)
{
    p.z += 3.f;
    p.z -= smoothstep(12.f,0.f,abs(p.x))*2.*(uPalmArch / 100.0);
    p.z -= smoothstep(20.f,0.f,abs(p.y-3.))*1.5;
    p.z *= 0.8f;
    p.y *= 0.86f;
    float dist = sdf3dBox(p, float3(0.f,1.f,-0.1f), float3(8.5f*(uPalmWidth / 100.0)-smoothstep(3.f,-6.f,p.y),10.*(uPalmHeight / 100.0),0.5*(uPalmThick / 100.0)))-2.f*(uPalmRound / 100.0);  
    dist = smoothMax(dist, sdf3dSphere(p,float4(0.f,0.5f,0.f,12.f*(uPalmBulge / 100.0))),5.f,2.f);
    dist = smoothMin(dist, segment(p,float4(-6.5f,-5.f,-1.f,1.4f),float4(-12.f,2.f,-2.f,1.4f)),5.f,2.f);
    dist = smoothMin(dist, segment(p,float4(-8.5f,-3.f,-2.f,1.5f),float4(-11.f,3.5f,-4.f,1.5f)),5.f,2.f);
    
    {
        dist = smoothMin(dist, segment(p,float4(-3.f,-6.f,-2.f,0.3f),float4(-6.f,2.f,-3.f,0.2f)),7.f,2.f);
        dist = smoothMin(dist, segment(p,float4(-3.f,-6.f,-2.f,0.3f),float4(4.f,-6.f,-1.f,0.3f)),5.f,2.f);
        dist = smoothMin(dist, segment(p,float4(4.f,-6.f,-1.f,0.3f),float4(6.f,5.f,-2.f,0.5f)),5.f,2.f);
        dist = smoothMin(dist,  sdf3dSphere(p,float4(-7.f,7.5f,-2.f,0.3)),5.f,2.f);
        
        dist = smoothMin(dist, segment(p,float4(-6.f,-6.f,1.8f,0.35f),float4(-13.f,2.5f,-1.2f,0.35f)),1.f,2.f);
        dist = smoothMin(dist, segment(p,float4(-1.f,-7.f,2.f,0.2f),float4(-7.f,6.8f,2.3f,0.2f)),1.f,2.5f);
        dist = smoothMin(dist, segment(p,float4(1.f,-7.f,1.8f,0.3f),float4(-1.f,8.f,2.f,0.3f)),1.f,2.f);
        dist = smoothMin(dist, segment(p,float4(2.f,-7.f,1.8f,0.3f),float4(2.5f,7.5f,2.f,0.3f)),1.f,2.f);
        dist = smoothMin(dist, segment(p,float4(4.f,-7.f,2.f,0.3f),float4(7.f,5.8f,2.f,0.3f)),1.f,2.5f);
    }
    
    float time = iTime*2.;
    
    float t = (sin(time)*0.5+0.5)*(uFingerWave / 100.0) + uFingerCurl*0.02;
    float3 little = p;   
    little -= float3(7.f*(uFingerSpread / 100.0),5.f,0.f);
    little.yz = mul(little.yz, rot2D(-0.1-t*0.2));  
    float fingerL = segment(little,float4(0.,0.,0.,1.8f),float4(0.f,7.f*(uFingerLength / 100.0)*(uLittleLength / 100.0),0.f,1.55f));
    little.y -= 7.f*(uFingerLength / 100.0)*(uLittleLength / 100.0);
    little.yz = mul(little.yz, rot2D(-0.4-t*0.1));
    fingerL = smoothMin(fingerL,segment(little,float4(0.,0.,0.,1.45f),float4(0.f,3.2f*(uFingerLength / 100.0)*(uLittleLength / 100.0),0.f,1.3f)),0.2f,2.f);
    little.y -= 3.5f*(uFingerLength / 100.0)*(uLittleLength / 100.0); 
    little.yz = mul(little.yz, rot2D(-0.7));
    float tip = segment(little,float4(0.,0.,0.,1.2f),float4(0.f,3.f,1.1f,1.f));
    tip = smoothMax(tip,-(sdf3dBox(little,float3(0.f,2.5f,2.f), float3(2.5f,3.f,0.5f))),0.7f,2.f);
    fingerL = smoothMin(fingerL,tip,0.5f,2.f);
    
    t= (sin(time - 3.14*0.5*(uFingerPhase / 100.0))*0.5+0.5)*(uFingerWave / 100.0) + uFingerCurl*0.02;
    float3 ring = p;   
    ring -= float3(2.8f*(uFingerSpread / 100.0),7.5f,0.f);
    ring.yz = mul(ring.yz, rot2D(-0.1-t*0.3));  
    float fingerR = segment(ring,float4(0.,-1.,0.,2.2f),float4(0.f,7.f*(uFingerLength / 100.0),0.f,1.6f));
    ring.y -= 7.f*(uFingerLength / 100.0);
    ring.yz = mul(ring.yz, rot2D(-0.4-t*0.2));
    fingerR = smoothMin(fingerR,segment(ring,float4(0.,0.,0.,1.5f),float4(0.f,4.f*(uFingerLength / 100.0),0.f,1.4f)),0.2f,2.f);
    ring.y -= 4.f*(uFingerLength / 100.0); 
    ring.yz = mul(ring.yz, rot2D(-0.7-t*0.2));
    tip = segment(ring,float4(0.,0.,0.,1.3f),float4(0.f,3.2f,1.2f,1.2f));
    tip = smoothMax(tip,-(sdf3dBox(ring,float3(0.f,2.5f,2.f), float3(2.5f,3.f,0.5f))),0.6f,2.f);
    fingerR = smoothMin(fingerR,tip,0.5f,2.f);    
    
    t = (sin(time - 3.14*(uFingerPhase / 100.0))*0.5+0.5)*(uFingerWave / 100.0) + uFingerCurl*0.02;
    float3 middle = p;   
    middle -= float3(-2.f*(uFingerSpread / 100.0),9.f,0.f);
    middle.yz = mul(middle.yz, rot2D(-0.1-t*0.4));  
    float fingerM = segment(middle,float4(-0.2,-1.,0.,2.5f),float4(0.f,7.f*(uFingerLength / 100.0)*(uMiddleLength / 100.0),0.f,1.7f));
    middle.y -= 7.f*(uFingerLength / 100.0)*(uMiddleLength / 100.0);
    middle.yz = mul(middle.yz, rot2D(-0.3-t*0.2));
    fingerM = smoothMin(fingerM,segment(middle,float4(0.,0.,0.,1.6f),float4(0.f,4.8f*(uFingerLength / 100.0)*(uMiddleLength / 100.0),0.f,1.5f)),0.2f,2.f);
    middle.y -= 4.8f*(uFingerLength / 100.0)*(uMiddleLength / 100.0); 
    middle.yz = mul(middle.yz, rot2D(-0.7-t*0.4));
    tip = segment(middle,float4(0.,0.,0.,1.5f),float4(0.f,3.5f,1.2f,1.25f));
    tip = smoothMax(tip,-(sdf3dBox(middle,float3(0.f,2.5f,2.2f), float3(2.5f,3.f,0.5f))),0.8f,2.f);
    fingerM = smoothMin(fingerM,tip,0.5f,2.f);
    
    t = (sin(time - 3.14*1.5*(uFingerPhase / 100.0))*0.5+0.5)*(uFingerWave / 100.0) + uFingerCurl*0.02;
    float3 index = p;   
    index -= float3(-7.f*(uFingerSpread / 100.0),7.5f,0.f);
    index.yz = mul(index.yz, rot2D(-0.1-t*0.3));  
    float fingerI = segment(index,float4(-0.5,-1.,0.,2.5f),float4(0.f,7.f*(uFingerLength / 100.0),0.f,1.7f));
    index.y -= 7.f*(uFingerLength / 100.0);
    index.yz = mul(index.yz, rot2D(-0.4-t*0.2));
    fingerI = smoothMin(fingerI,segment(index,float4(0.,0.,0.,1.6f),float4(0.f,4.f*(uFingerLength / 100.0),0.f,1.4f)),0.2f,2.f);
    index.y -= 4.f*(uFingerLength / 100.0); 
    index.yz = mul(index.yz, rot2D(-0.6-t*0.2));
    tip = segment(index,float4(0.,0.,0.,1.3f),float4(0.f,3.5f,1.5f,1.2f));
    tip = smoothMax(tip,-(sdf3dBox(index,float3(0.f,2.5f,2.5f), float3(3.f,2.f,0.2f))),1.f,2.f);
    fingerI = smoothMin(fingerI,tip,0.5f,2.f);
    
    t =sin(time+0.2)*0.5+0.5;
    float3 thumb = p;  
    thumb -= float3(-11.f,3.5f,-4.f);    
    thumb.xy=mul(thumb.xy,rot2D(-0.1-t*0.2+uThumbOpen*0.01));
    thumb.yz = mul(thumb.yz,rot2D(-0.5));
    float fingerT = segment(thumb,float4(0.f,0.f,0.f,1.8f),float4(0.f,6.5f,0.f,1.7f));
    thumb.y -= 6.5f;
    thumb.xy=mul(thumb.xy,rot2D(-0.6-t*0.2));
    tip = segment(thumb,float4(0.,0.,0.,1.6f),float4(-1.8f,4.5f,0.f,1.2f));
    tip = smoothMax(tip,-(sdf3dBox(thumb,float3(-4.f,2.5f,0.f), float3(1.5f,5.f,1.5f))),1.2f,2.f);
    fingerT = smoothMin(fingerT,tip,0.5f,2.f);
    
    float finger = smoothMin(fingerL, fingerR,0.5*(uFingerBlend / 100.0),2.0);    
    finger = smoothMin(finger, fingerM,0.5*(uFingerBlend / 100.0),2.0);
    finger = smoothMin(finger, fingerI,0.5*(uFingerBlend / 100.0),2.0);
    finger = smoothMin(finger, fingerT,0.5*(uFingerBlend / 100.0),2.0);
    finger -= (uFingerThick / 100.0 - 1.0)*1.5;
    dist = smoothMin(dist, finger,2.f*(uFingerBlend / 100.0),2.f);
    
    return dist - simplexNoise(p*0.15)*(0.3*(uSkinRough / 100.0))- simplexNoise(p*0.3)*(0.1*(uSkinRough / 100.0))-0.1;
}

float GetSignDistance(float3 p)
{  
    p.y += 11.;
    if(iMouse.z > 0.f)
    {
    p.xz *= rot2D((iMouse.x/iResolution.x+0.5)*PI2*1.1);
    p.yz *= rot2D((iMouse.y/iResolution.y+0.5)*PI2*1.1);
    }
    else
    {
        p.xz *= rot2D(iTime*0.5);
    }
    return sdHand(p);
}

float RayMarching(float3 rayOrigin, float3 rayDir)
{
    float dist = 0.f;
    for (int i = 0; i < raymarchDepth; ++i)
    {
        float3 p = rayOrigin + rayDir * dist;
        float curr = GetSignDistance(p);
        
        dist += curr;
        if (curr < SurfaceDist || dist > raymarchDistMax)
        {
            dist = curr < SurfaceDist ? dist : FloatMax;
            break;
        }
    }
    
    return dist;
}

float3 GetSDFNormal(float3 p)
{
    return normalize(float3(+1.f, -1.f, -1.f) * GetSignDistance(p + float3(+1.f, -1.f, -1.f) * SurfaceDist) +
                     float3(-1.f, -1.f, +1.f) * GetSignDistance(p + float3(-1.f, -1.f, +1.f) * SurfaceDist) +
                     float3(-1.f, +1.f, -1.f) * GetSignDistance(p + float3(-1.f, +1.f, -1.f) * SurfaceDist) +
                     float3(+1.f, +1.f, +1.f) * GetSignDistance(p + float3(+1.f, +1.f, +1.f) * SurfaceDist));
}


void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 uv = (2.0*(fragCoord)-iResolution.xy)/iResolution.y;

    float3 ro = float3(0., 3., -28.);
    float3 rt = float3(0., 0., 0.);
    if(uCamHeight != 0.0){ ro.y += uCamHeight*0.2; }
    if(uCamDist != 100.0){ ro.z *= uCamDist/100.0; }
    if(uCamSide != 0.0){ ro.x += uCamSide*0.3; }
    if(uFrameY != 0.0){ rt.y += uFrameY*0.15; }
    if(uRoll != 0.0){ float ra = uRoll*0.0174533; uv = mat2(cos(ra), sin(ra), -sin(ra), cos(ra))*uv; }
    float3 rd = mul(transpose(viewMatrix(normalize(rt - ro))), normalize(float3(uv, 1.*(uFov / 100.0))));
    
    float t = RayMarching(ro, rd);    
    
    float3 col = float3(0.f);
    float handAlpha = 0.0;   // 背景は alpha=0(Slot B で実 alpha 透過。クロマキー不使用)

    if(t < FloatMax)
    {
        float3 p = ro + t * rd;
        float3 n = GetSDFNormal(p);

        float3 ld = normalize(float3(0.f,1.f,-1.f));
        if(uLightYaw != 0.0){ ld.xz *= rot2D(uLightYaw*0.0174533); }
        if(uLightPitch != 0.0){ ld.yz *= rot2D(uLightPitch*0.0174533); }
        float dif = dot(n,ld);
        col = float3(dif);
        handAlpha = 1.0;
        vjDepth = clamp(1.0 - (t - (length(ro) - 12.0)) / 24.0, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
        if(uWrap != 0.0){ col = float3((dif + uWrap/100.0)/(1.0 + uWrap/100.0)); }
        if(uAOReach != 0.0){
            float ah = 2.0*(uAOReach/100.0);
            float ad = clamp(GetSignDistance(p + n*ah)/ah, 0.0, 1.0);
            col *= 1.0 - (1.0 - ad);
        }
        if(uToonCoarse != 0.0){
            float cf = 1.0 - uToonCoarse/100.0;
            float nl = 2.0 + 22.0*cf*cf;
            col = floor(col*nl + 0.5)/nl;
        }
        if(uBodyColor != float3(1.0)){ col *= uBodyColor; }
        if(uEdgeInk != 0.0){
            col *= 1.0 - pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 6.0 - uEdgeInk*0.035);
        }
        if(uGrain != 0.0){
            col += (frac(sin(dot(fragCoord, vec2(12.9898,78.233)))*43758.5453) - 0.5)*uGrain/100.0*0.6;
        }
    }

    fragColor = vec4(col, handAlpha);
}`
}
,
{
  name: "HV Splits (MlcGRl)",
  ch: ["","","",""],
  src: `// Created by Benoit Marini - 2016
// License Creative Commons Attribution-NonCommercial-ShareAlike 3.0 Unported License.
// @param uSplitDepth 4..10 = 10 @desc 領域を二分割する段数。四捨五入した整数で、最大 10
// @param uSplitSpread 0..160 = 100 @desc 分割位置のばらつき幅 (%)。0 で毎回ちょうど半分
// @param uSplitBias -25..25 = 0 @desc 分割位置を一方へ寄せる量 (%)
// @param uDeepCalm 0..100 = 0 @desc 深い段ほど分割位置を半分に均す度合い (%)
// @param uSplitSeed 0..628 = 0 @desc 分割パターンの位相 (種)。値ごとに別の割り方になる
// @param uSlant 0..150 = 100 @desc 分割線の傾きが時間で揺れる幅 (%)
// @param uSplitLean -60..60 = 0 @desc 分割線の固定の傾き (%)
// @param uSkew -40..40 = 0 @desc 分割ごとに領域をせん断する量 (%)
// @param uBands 0..400 = 100 @desc 領域内の縦方向に出る色の帯の量 (%)
// @param uPaletteCycles 30..300 = 100 @desc 領域番号に対して色が巡る回数 (%)
// @param uHueSpread 40..200 = 100 @desc RGB の位相の開き (%)。大きいほど色相の幅が広がる
// @param uCenterX -50..50 = 0 @desc 構図の横ずらし (%)
// @param uCenterY -50..50 = 0 @desc 構図の縦ずらし (%)
// @param uSplitRotate -180..180 = 0 @desc 構図全体の回転 (度)
// @param uTileCount 100..400 = 100 @desc 構図の繰り返し数 (%)。100 で 1 枚、折り返しで継ぎ目なし
// @param uMirrorX 0..100 = 0 @desc 左右対称にする度合い (%)
// @param uMirrorY 0..100 = 0 @desc 上下対称にする度合い (%)
// @param uZoneScatter 0..100 = 0 @desc 領域ごとに色をばらけさせる量 (%)
// @param uZoneDim 0..70 = 0 @desc 領域ごとにランダムに暗くする量 (%)
// @param uEdgeLine 0..8 = 0 @desc 領域の縁の暗い線の太さ (%)。0 でなし
// @param uOddTint color = #ffffff @desc 奇数番の領域の色。掛け算で白なら無変化
// @param uPosterSteps 0..8 = 0 @desc 色の段数。0 で滑らか
// @param uGrainAmount 0..60 = 0 @desc 粒状ノイズの量 (%)
// @param uCornerFade 0..100 = 0 @desc 四隅を暗くする量 (%)
uniform float uSplitDepth;     // 分割を重ねる回数。既定 10
uniform float uSplitSpread;    // 分割位置のばらつき幅 (%)。0 で毎回ちょうど半分
uniform float uSplitBias;      // 分割位置を一方へ寄せる量 (%)
uniform float uDeepCalm;       // 深い分割ほど半分に均す度合い (%)
uniform float uSplitSeed;      // 分割パターンの種 (位相の違い)
uniform float uSlant;          // 分割線の傾きの揺れ幅 (%)
uniform float uSplitLean;          // 分割線の固定の傾き (%)
uniform float uSkew;           // 分割ごとに領域をせん断する量 (%)
uniform float uBands;          // 領域内の縦方向の色の帯の量 (%)
uniform float uPaletteCycles;  // 領域番号に対する色の巡回数 (%)
uniform float uHueSpread;      // RGB の位相の開き (%)
uniform float uCenterX;        // 構図の横ずらし (%)
uniform float uCenterY;        // 構図の縦ずらし (%)
uniform float uSplitRotate;    // 構図全体の回転 (度)
uniform float uTileCount;      // 構図の繰り返し数 (%)。折り返しで継ぎ目なし
uniform float uMirrorX;        // 左右対称にする度合い (%)
uniform float uMirrorY;        // 上下対称にする度合い (%)
uniform float uZoneScatter;    // 領域ごとに色をばらけさせる量 (%)
uniform float uZoneDim;        // 領域ごとにランダムに暗くする量 (%)
uniform float uEdgeLine;       // 領域の縁の暗い線の太さ (%)
uniform vec3 uOddTint;         // 奇数番の領域の色 (掛け算)
uniform float uPosterSteps;    // 色の段数。0 で滑らか
uniform float uGrainAmount;    // 粒状ノイズの量 (%)
uniform float uCornerFade;     // 四隅を暗くする量 (%)

const int iter = 10;


float parts0 (int i, int j)
{
    float a=sin(float(i*j)+iTime*float(j)*0.33);
    return 0.25+(a+1.)*0.25;
}

float parts (int i, int j)
{
    float a=sin(float(i*j)+iTime*float(j)*0.33);
    if(uSplitSeed != 0.0){ a=sin(float(i*j)+iTime*float(j)*0.33+uSplitSeed/100.0*float(j+1)); }
    return 0.25+(a+1.)*0.25;
}


vec3 palette( in float t, in vec3 a, in vec3 b, in vec3 c, in vec3 d )
{
    return a + b*cos( 6.28318*(c*t+d) );
}

vec3 colorForZone (vec2 res)
{
    float t = res.x/pow(2., float(iter))+res.y*0.15*(uBands/100.0);
    return palette(t,vec3(0.5),vec3(0.5),vec3(1.0)*(uPaletteCycles/100.0),vec3(0.,0.33,0.66)*(uHueSpread/100.0));
}
   


vec2 HVdivide0 (vec2 p)
{
    int zone = 0;
    int a=1;
    float ss= sin(iTime*0.23);
    for (int i=0;i<iter;i++)
	{
		float seuil = parts0(zone,i);
        float tt=p.x;
        seuil-=ss*p.y;
        float s=sign(tt-seuil);
        s=(s+1.)*0.5;
        zone+=a*int(s);
        p.x =s*(p.x-seuil)/(1.-seuil) + (1.-s) *p.x/seuil;
        a*=2;
        p=vec2(p.y, 1.-p.x);
    }
    return vec2(float(zone),1.-p.y);
}

vec2 HVdivide (vec2 p)
{
    int zone = 0;
    int a=1;
    //float cc= cos(iTime*1.);
    float ss= sin(iTime*0.23)*(uSlant/100.0);
    if(uSplitLean != 0.0){ ss += uSplitLean/100.0; }
    
    int nd = int(uSplitDepth + 0.5);
    for (int i=0;i<iter;i++)
	{
      if(i < nd){
		float seuil = parts(zone,i);
        if(uSplitSpread != 100.0){ seuil = 0.5 + (seuil-0.5)*(uSplitSpread/100.0); }
        if(uDeepCalm != 0.0){ seuil = mix(seuil, 0.5, (uDeepCalm/100.0)*float(i)/9.0); }
        if(uSplitBias != 0.0){ seuil = clamp(seuil + uSplitBias/100.0, 0.05, 0.95); }
        //float cc= cos(iTime*1.+float(zone));
    	//float ss= sin(iTime*1.+float(zone));

        float tt=p.x;//cc*p.x+ss*p.y;
        seuil-=ss*p.y;
        float s=sign(tt-seuil);
        s=(s+1.)*0.5;
        zone+=a*int(s);
        p.x =s*(p.x-seuil)/(1.-seuil) + (1.-s) *p.x/seuil;
        a*=2;
        p=vec2(p.y, 1.-p.x);
        if(uSkew != 0.0){ p.y += uSkew/100.0*(p.x-0.5); }
      }
    }
    
    return vec2(float(zone),1.-p.y);
}



void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
	vec2 uv = fragCoord.xy / iResolution.xy;
    if(uCenterX != 0.0 || uCenterY != 0.0 || uSplitRotate != 0.0 || uTileCount != 100.0 || uMirrorX != 0.0 || uMirrorY != 0.0){
        float asp = iResolution.x / iResolution.y;
        vec2 c = uv - 0.5;
        c.x *= asp;
        float ra = uSplitRotate * 0.017453293;
        c = vec2(c.x*cos(ra) - c.y*sin(ra), c.x*sin(ra) + c.y*cos(ra));
        c.x /= asp;
        uv = c + 0.5 + vec2(uCenterX, uCenterY) / 100.0;
        uv *= uTileCount / 100.0;
        uv = 1.0 - abs(1.0 - mod(uv, 2.0));
        if(uMirrorX != 0.0){ uv.x = mix(uv.x, 1.0 - abs(2.0*uv.x - 1.0), uMirrorX/100.0); }
        if(uMirrorY != 0.0){ uv.y = mix(uv.y, 1.0 - abs(2.0*uv.y - 1.0), uMirrorY/100.0); }
    }
    bool custom = uSplitDepth != 10.0 || uSplitSpread != 100.0 || uSplitBias != 0.0 || uDeepCalm != 0.0 || uSplitSeed != 0.0 || uSlant != 100.0 || uSplitLean != 0.0 || uSkew != 0.0;
    vec2 hv;
    if(custom) hv = HVdivide(uv); else hv = HVdivide0(uv);
    if(uZoneScatter != 0.0){ hv.x += (fract(sin(hv.x*12.9898)*43758.5453) - 0.5) * uZoneScatter / 100.0 * pow(2., float(iter)); }
    vec3 col = colorForZone(hv);
    if(uPosterSteps != 0.0){ col = floor(col * uPosterSteps + 0.5) / uPosterSteps; }
    if(uOddTint != vec3(1.0)){ col *= mix(vec3(1.0), uOddTint, mod(hv.x, 2.0)); }
    if(uZoneDim != 0.0){ col *= 1.0 - uZoneDim / 100.0 * fract(sin(hv.x*78.233)*43758.5453); }
    if(uEdgeLine != 0.0){ float e = min(hv.y, 1.0 - hv.y); col *= smoothstep(0.0, uEdgeLine / 100.0, e); }
    if(uCornerFade != 0.0){ vec2 q = fragCoord.xy / iResolution.xy - 0.5; col *= 1.0 - uCornerFade / 100.0 * clamp(dot(q, q) * 2.0, 0.0, 1.0); }
    if(uGrainAmount != 0.0){ col += (fract(sin(dot(fragCoord.xy, vec2(12.9898, 78.233)) + iTime) * 43758.5453) - 0.5) * uGrainAmount / 100.0 * 0.4; }

    vjDepth = 0.25 + 0.75*fract(sin(hv.x*91.7 + 3.1)*43758.5453); // 深度 (手前 1 → 奥 0)。領域ごとの高さ。3D FX がこれで持ち上げる
    fragColor = vec4(col.xyz,1.);
}`
}
,
{
  name: "Metal Meta (4ssGWS)",
  ch: ["","","",""],
  src: `// Kleber Garcia (c) 2017
// @param uSphereRadius 55..125 = 100 @desc 球の半径 (%)
// @param uStretchY 75..140 = 100 @desc 縦の伸び (%)。小さいと潰れ、大きいと縦長
// @param uPinch -35..35 = 0 @desc 上下で太さを変える量 (%)。正で上が太く下が細い洋梨形、負で逆
// @param uMeltAmount 0..150 = 100 @desc 表面のうねり (溶け) の大きさ (%)。0 で素の球
// @param uMeltFreq 60..150 = 100 @desc うねりの細かさ (%)
// @param uScaleFreq 40..250 = 100 @desc 鱗状の細かい凹凸の細かさ (%)
// @param uCellSize 50..300 = 100 @desc 格子状の刻みの大きさ (%)
// @param uBumpDepth 0..250 = 100 @desc 格子の彫りの深さ (%)
// @param uGrainAmp 20..250 = 100 @desc 鱗状の細かい凹凸の強さ (%)
// @param uHighlight 20..400 = 100 @desc ハイライトの鋭さ (%)。上げるほど小さく鋭い
// @param uRimGlow 0..500 = 100 @desc 縁のフレネル光の強さ (%)
// @param uSway 0..1000 = 100 @desc 球の向きの揺れの振れ幅 (%)
// @param uStretchX 75..140 = 100 @desc 横の伸び (%)。小さいと細く、大きいと横長
// @param uViewYaw -35..35 = 0 @desc 球を回り込んで見る角度 (度、左右)
// @param uViewPitch -25..25 = 0 @desc 球を見上げ・見下ろす角度 (度)
// @param uViewRoll -45..45 = 0 @desc 画面の傾き (度)
// @param uLightAzimuth -90..90 = 0 @desc 光の向き (度、左右)
// @param uLightElevation -45..60 = 0 @desc 光の高さ (度)
// @param uAmbientAmount 0..250 = 100 @desc 環境光の量 (%)。小さいと影が深い
// @param uDiffuseAmount 0..250 = 100 @desc 拡散光の強さ (%)
// @param uBodyColor color = #ffffff @desc 球本体の色。掛け算で白なら無変化
// @param uSpecColor color = #ffffff @desc ハイライトの色。掛け算で白なら無変化
// @param uRimColor color = #ffffff @desc 縁の光の色。掛け算で白なら無変化
// @param uTopTint color = #ffffff @desc 球の上側の色。掛け算で白なら無変化
// @param uBottomTint color = #ffffff @desc 球の下側の色。掛け算で白なら無変化
uniform float uSphereRadius; // 球の半径 (%)
uniform float uStretchY;     // 縦の伸び (%)。小さいと潰れ、大きいと縦長
uniform float uPinch;        // 上下で太さを変える量 (%)。洋梨・レモン形になる
uniform float uMeltAmount;   // 表面のうねり (溶け) の大きさ (%)。0 で素の球
uniform float uMeltFreq;     // うねりの細かさ (%)
uniform float uScaleFreq;    // 鱗状の細かい凹凸の細かさ (%)
uniform float uCellSize;     // 格子状の刻みの大きさ (%)
uniform float uBumpDepth;    // 格子の彫りの深さ (%)
uniform float uGrainAmp;     // 細かい凹凸の強さ (%)
uniform float uHighlight;    // スペキュラの鋭さ (%)
uniform float uRimGlow;      // 縁のフレネルの強さ (%)
uniform float uSway;         // 向きの揺れの振れ幅 (%)
uniform float uStretchX;     // 横の伸び (%)。小さいと細く、大きいと横長
uniform float uViewYaw;      // 球を回り込んで見る角度 (度、左右)
uniform float uViewPitch;    // 球を見上げ・見下ろす角度 (度)
uniform float uViewRoll;     // 画面の傾き (度)
uniform float uLightAzimuth; // 光の向き (度、左右)
uniform float uLightElevation; // 光の高さ (度)
uniform float uAmbientAmount; // 環境光の量 (%)。小さいと影が深い
uniform float uDiffuseAmount; // 拡散光の強さ (%)
uniform vec3 uBodyColor;     // 球本体の色 (掛け算)
uniform vec3 uSpecColor;     // ハイライトの色 (掛け算)
uniform vec3 uRimColor;      // 縁の光の色 (掛け算)
uniform vec3 uTopTint;       // 上側の色 (掛け算)
uniform vec3 uBottomTint;    // 下側の色 (掛け算)

const float EPSILON = 0.004;   // 原作 0.001。早めに打ち切って軽くする
const vec3 AMBIENT = vec3(0.6, 0.4, 0.3);
vec3 gDirLight1 = normalize(vec3(-0.1, 0.2, -1));
vec3 gLightPos1 = vec3(-1, 1, -8);

#define SATURATE(x) clamp(x, 0.0, 1.0)
#define NORMOBJ(o,p) normalize(vec3(o(p.xyz + dif.xyy)-o(p.xyz - dif.xyy),o(p.xyz + dif.yxy)-o(p.xyz - dif.yxy),o(p.xyz+dif.yyx)-o(p.xyz-dif.yyx)))
#define PI 3.14159265359
#define HALF_PI (PI / 2.0)
vec4 SPHERE1 = vec4(0, 0, 3, 2.5); //xyz pos, w radius
float genericSphere(vec3 pos, vec4 sphere)
{
	return length(sphere.xyz - pos) - sphere.w;
}

float sphere1(vec3 pos)
{
	vec4 S = SPHERE1;
	if(uSphereRadius != 100.0 || uStretchY != 100.0 || uPinch != 0.0 || uStretchX != 100.0){
		S.w *= uSphereRadius / 100.0;
		pos.y = S.y + (pos.y - S.y) / (uStretchY / 100.0);
		pos.x = S.x + (pos.x - S.x) / (uStretchX / 100.0);
		float k = max(1.0 + (uPinch / 100.0) * (pos.y - S.y) / 2.5, 0.35);
		pos.xz = S.xz + (pos.xz - S.xz) / k;
	}
	return genericSphere(pos, S);
}

vec2 getSphereUv(const in vec3 pos, const vec3 center, vec3 norm)
{
	vec3 dir = normalize(pos - center);
	vec2 orz = normalize(dir.xz);
	float sigmaU = 1.0 - (acos(orz.x) / PI);//optimize arccos with fast impl!!!
	float thetaV = acos(dir.y) / PI;
	float u = sigmaU * 0.5 + 0.5;
	float v = thetaV * 0.5 + 0.5;
	return vec2(u, v);
}


vec2 scene(vec3 pos, out vec3 intersectP)
{
    vec3 wp = pos;
    if(uMeltFreq != 100.0){ wp.xy *= uMeltFreq / 100.0; }

    intersectP = pos + vec3(sin(wp.y + iTime),0,0);
    intersectP.y += 0.3*sin(wp.x + iTime);
    intersectP.x -= 0.5*cos(4.0*(wp.y + iTime));
    intersectP.y -= 0.5*cos(2.5+2.3*(wp.x + 3.0*iTime));    
    intersectP.y -= 0.5*sin(0.8+wp.x + 2.0*iTime);
    intersectP.z += 0.1*sin(0.9+wp.x + 1.35*iTime);
    intersectP.x -= 0.2*cos(1.9+0.2*wp.y + 1.4*iTime);    
    intersectP.x += 0.5*sin(1.9+4.2*wp.y + 0.3*iTime);
    intersectP.y += 0.2*cos(2.5+0.7*wp.y + 0.32*iTime);
    intersectP.x += 0.2*sin(4.6+6.5*wp.y + 1.45*iTime);
    intersectP.x -= 0.1*cos(1.9+0.6*wp.y + 0.6*iTime);
    if(uMeltAmount != 100.0){ intersectP = pos + (intersectP - pos) * (uMeltAmount / 100.0); }

	float s1 = sphere1(intersectP);
	float d = s1;
	float matId = 1.0;
	return vec2(d, matId);
}

vec2 raymarch(const in vec3 camPos, const in vec3 rayDir, out vec3 posOut, out vec3 pp)
{
	vec2 d = vec2(1000.0, 0.0);
	vec3 pos = camPos;
    vec3 intersectP = vec3(0,0,0);
	for (int i = 0; i < 80; ++i)
	{
		if (d.x < EPSILON)
		{
			continue;
		}
        
		d = scene(pos, intersectP);
        pp = 
		pos += d.x*rayDir;
	}
	posOut = intersectP;
	return d;
}



vec3 norm(vec3 pos, float matId)
{
	vec3 n = vec3(0,0,0);
	vec2 dif = vec2(EPSILON, 0.0);
	n = NORMOBJ(sphere1, pos);	
	
	return n;
}

vec3 material(float matId, vec3 normal, vec3 posOut, out vec3 normOut, out vec3 specTint)
{
	vec3 col = vec3(1,1,1);
	specTint = vec3(1,1,1);
	normOut = normal;
	if (matId == 1.0)
	{
		vec2 uv = getSphereUv(posOut, SPHERE1.xyz, normal);
		col = vec3(0.2,0.5,0.3) ;
		specTint = vec3(0.5, 0.6, 0.2);
		float sf = uScaleFreq / 100.0;
		normOut.x += (0.2 * sin(uv.y*uv.x * (150.0 * sf)) - 0.3 * cos(uv.y * (150.0 * sf))) * (uGrainAmp / 100.0);
		normOut.y += (0.4 * sin(uv.x*uv.y * (250.0 * sf)) + 0.3 * cos(uv.x * (150.0 * sf))) * (uGrainAmp / 100.0);

		normOut = normalize(normOut);
		vec2 newUv = uv.xy + 0.001*normOut.xy;
		
		
		float cs = 0.003; float cm = 900.0;
		if(uCellSize != 100.0){ cs = 0.003 * (uCellSize / 100.0); cm = 900.0 / (uCellSize / 100.0); }
		vec2 muls = abs(vec2(1, 1) - cm*abs(vec2(mod(newUv.x, cs) - 0.0002, mod(newUv.y, cs) - 0.0002)));// , );
		normOut.xy -= 0.3 * (uBumpDepth / 100.0) * muls;
		normOut = normalize(normOut);
		
	}
	else if (matId == 2.0)
	{
		col = vec3(1,1,1);
	}
	
	return col;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    
	float gAspect = iResolution.x / iResolution.y;    
	vec2 gMouseHomogeneous = 4.0*((iMouse.xy / iResolution.xy) * 2.0 - 1.0);
    
	vec2 uv = fragCoord.xy / iResolution.xy;
	vec3 homogeneousPos = vec3(uv * 2.0 - 1.0, 0.0);
	homogeneousPos.x *= gAspect;
	if(uViewRoll != 0.0){ float rr = uViewRoll * 0.017453293; homogeneousPos.xy = vec2(homogeneousPos.x*cos(rr) - homogeneousPos.y*sin(rr), homogeneousPos.x*sin(rr) + homogeneousPos.y*cos(rr)); }
	vec3 camPos = vec3(0, 0, -1);
	vec3 camPivot = vec3(0, 0, 3);
	vec3 seeDir = normalize(camPos - camPivot);
	vec3 screenDir = normalize(homogeneousPos - camPivot);
	float initAngle =  (HALF_PI / 150.0) * (uSway / 100.0) * (sin(iTime * 2.7));
	float initAngleVet =  (HALF_PI / 150.0) * (uSway / 100.0) * (cos(iTime * 3.0));
	float angle = HALF_PI + initAngle + (-gMouseHomogeneous.x) * 0.1;//(iTime * 0.9);
	float angleVert = HALF_PI + initAngleVet + (-gMouseHomogeneous.y) * 0.1;//(iTime * 0.9);;
	if(uViewYaw != 0.0){ angle += uViewYaw * 0.017453293; }
	if(uViewPitch != 0.0){ angleVert += uViewPitch * 0.017453293; }
	
	vec2 cosSinAngle = vec2(sin(angle), cos(angle));
	vec2 cosSinAngleVert = vec2(sin(angleVert), cos(angleVert));
	
	seeDir.xz = vec2( dot( seeDir.xz, cosSinAngle.xy ), dot( seeDir.xz, vec2(-cosSinAngle.y, cosSinAngle.x) ) );
	screenDir.xz = vec2( dot( screenDir.xz, cosSinAngle.xy ), dot( screenDir.xz, vec2(-cosSinAngle.y, cosSinAngle.x) ) );
	
	seeDir.yz = vec2( dot( seeDir.yz, cosSinAngleVert.xy ), dot( seeDir.yz, vec2(-cosSinAngleVert.y, cosSinAngleVert.x) ) );
	screenDir.yz = vec2( dot( screenDir.yz, cosSinAngleVert.xy ), dot( screenDir.yz, vec2(-cosSinAngleVert.y, cosSinAngleVert.x) ) );
	
	
	camPos = seeDir * length(camPos - camPivot) + camPivot;
	homogeneousPos = screenDir * length(homogeneousPos - camPivot) + camPivot;
	
	
	
	vec3 rayDir = normalize(homogeneousPos - camPos);
	vec3 finalCol = 2.9*vec3(vec3(1.0 - uv.y) * 0.3) * vec3(0.7,0.7,0.8);
	vec3 posOut; vec3 pp;
	vec2 d = raymarch(camPos, rayDir, posOut, pp);
	if (d.x < EPSILON )
	{
		vjDepth = clamp(1.0 - (length(pp - camPos) - (length(camPos - SPHERE1.xyz) - 3.0)) / 6.0, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
		vec3 lightPos = gLightPos1;
		if(uLightAzimuth != 0.0 || uLightElevation != 0.0){
			float la = uLightAzimuth * 0.017453293;
			float le = uLightElevation * 0.017453293;
			vec3 lp = lightPos - SPHERE1.xyz;
			lp.xz = vec2(lp.x*cos(la) - lp.z*sin(la), lp.x*sin(la) + lp.z*cos(la));
			lp.yz = vec2(lp.y*cos(le) + lp.z*sin(le), -lp.y*sin(le) + lp.z*cos(le));
			lightPos = lp + SPHERE1.xyz;
		}
		vec3 lightDir = normalize(lightPos - posOut);
		vec3 n = norm(pp, d.y);
		vec3 normOut = vec3(0,0,0);
		vec3 specTint = vec3(0,0,0);
		vec3 col = material(d.y, n, pp, normOut, specTint);
		if(uBodyColor != vec3(1.0)){ col *= uBodyColor; }
		if(uTopTint != vec3(1.0) || uBottomTint != vec3(1.0)){ col *= mix(uBottomTint, uTopTint, clamp(posOut.y * 0.2 + 0.5, 0.0, 1.0)); }
		vec3 viewVec = normalize(camPos - posOut);
		float diff = max(dot(normOut, lightDir), 0.0);
		vec3 h = normalize(normOut + viewVec);
		vec3 spec = 1.0*pow(max(dot(h, lightDir), 0.0), 64.0 * (uHighlight / 100.0))*specTint;
		vec3 fresnel = 0.08*(uRimGlow / 100.0)*vec3(pow(max(1.0-dot(viewVec, normOut), 0.0),8.0))*specTint;
        
		if(uSpecColor != vec3(1.0)){ spec *= uSpecColor; }
		if(uRimColor != vec3(1.0)){ fresnel *= uRimColor; }
		if(uDiffuseAmount != 100.0){ diff *= uDiffuseAmount / 100.0; }
		vec3 amb = AMBIENT;
		if(uAmbientAmount != 100.0){ amb *= uAmbientAmount / 100.0; }
		finalCol =  col*(diff + amb) + spec + fresnel ;
	}
	else { fragColor = vec4(0.0); return; }   // 背景(レイミス)は実 alpha=0 で純粋に透過(クロマキー不使用)

	fragColor = vec4(pow(finalCol,vec3(2.2)), 1.0);   // ヒット面は白ハイライト含め全て不透明で残す
}`
}
,
{
  name: "Spicy Plasma (DsffWM)",
  ch: ["","","",""],
  src: `// @param uRingFreq 50..200 = 100 @desc 波紋の細かさ (%)。リングの本数
// @param uCenterShift 0..300 = 100 @desc 波紋の中心のずれ幅 (%)。0 で中心がそろう
// @param uWaveAmp 20..400 = 100 @desc 波の振幅 (%)。大きいと輪郭がはっきりし、小さいと溶ける
// @param uLayerBZoom 40..250 = 100 @desc 第 2 層 (青の元になる層) の模様の細かさ (%)。大きいほど細かい
// @param uLayerCZoom 40..250 = 100 @desc 第 3 層の模様の細かさ (%)。大きいほど細かい
// @param uRatioMix 0..300 = 100 @desc 比の層 (s0 と s1 の比) の混ざり (%)。赤の形に効く
// @param uLayerBMix 0..300 = 100 @desc 第 2 層 (s8) の混ざり (%)。青の形に効く
// @param uAccentSharp 10..300 = 100 @desc 火花 (アクセント) の縁の鋭さ (%)
// @param uAccentSize 80..125 = 100 @desc 火花の広がり (%)。大きいほど広い
// @param uBlueAmount 0..250 = 100 @desc 青の層の色の量 (%)
// @param uRedAmount 0..250 = 100 @desc 赤の層の色の量 (%)
// @param uGreenAmount 0..250 = 100 @desc 緑の層の色の量 (%)
// @param uCenterX -100..100 = 0 @desc 模様の左右位置 (%)。ねじれ・鏡像・回転の中心も動く
// @param uCenterY -100..100 = 0 @desc 模様の上下位置 (%)
// @param uTurn -180..180 = 0 @desc 模様の向きを固定で回す角度 (度)
// @param uSwirl -200..200 = 0 @desc 中心からの距離に応じたねじれ (%)。0 でなし
// @param uLens -100..100 = 0 @desc 中心の膨らみ (+) と絞り (-) のレンズ歪み (%)
// @param uMirrorShift -100..100 = 0 @desc 左右の鏡像の折り返し位置 (%)。0 でなし
// @param uPhase -150..150 = 0 @desc 模様の種 (時間のずらし)。値ごとに別の波紋の組み合わせになる
// @param uLayerCAdd 0..160 = 100 @desc 第 3 層 (s7) の輪郭を全体に足す量 (%)
// @param uAccentS0 0..300 = 100 @desc 火花の位置を決める s0 の寄与 (%)
// @param uAccentS1 0..300 = 100 @desc 火花の位置を決める s1 の寄与 (%)
// @param uBands 0..10 = 0 @desc 階調の段数。0〜2 でなめらか、3 以上で等高線風
// @param uGrain 0..100 = 0 @desc 粒状ノイズの量 (%)
// @param uVignetteAmount 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uBlueTint color = #ffffff @desc 青の層の色。掛け算で白なら無変化
// @param uRedTint color = #ffffff @desc 赤の層の色。掛け算で白なら無変化
// @param uGreenTint color = #ffffff @desc 緑の層の色。掛け算で白なら無変化
// @param uSparkTint color = #ffffff @desc 火花の色。掛け算で白なら無変化
uniform float uRingFreq; // 波紋の細かさ (%)。リングの本数
uniform float uCenterShift; // 波紋の中心のずれ幅 (%)。0 で中心がそろう
uniform float uWaveAmp; // 波の振幅 (%)。大きいと輪郭がはっきりし、小さいと溶ける
uniform float uLayerBZoom; // 第 2 層 (青緑の層) の模様の大きさ (%)
uniform float uLayerCZoom; // 第 3 層 (比の層) の模様の大きさ (%)
uniform float uRatioMix; // 比の層 s0/s1 の混ざり (%)。赤の形に効く
uniform float uLayerBMix; // 第 2 層 s8 の混ざり (%)。青の形に効く
uniform float uAccentSharp; // 火花 (アクセント) の縁の鋭さ (%)
uniform float uAccentSize; // 火花の広がり (%)。大きいほど広い
uniform float uBlueAmount; // 青の層の色の量 (%)
uniform float uRedAmount; // 赤の層の色の量 (%)
uniform float uGreenAmount; // 緑の層の色の量 (%)
uniform float uCenterX; // 模様の左右位置 (%)。ねじれ・鏡像・回転の中心も動く
uniform float uCenterY; // 模様の上下位置 (%)
uniform float uTurn; // 模様の向きを固定で回す角度 (度)
uniform float uSwirl; // 中心からの距離に応じたねじれ (%)。0 でなし
uniform float uLens; // 中心の膨らみ(+) / 絞り(-) のレンズ歪み (%)
uniform float uMirrorShift; // 左右の鏡像の折り返し位置 (%)。0 でなし
uniform float uPhase; // 模様の種 (時間のずらし)。値ごとに別の波紋の組み合わせ
uniform float uLayerCAdd; // 第 3 層 s7 の輪郭を全体に足す量 (%)
uniform float uAccentS0; // 火花の位置を決める s0 の寄与 (%)
uniform float uAccentS1; // 火花の位置を決める s1 の寄与 (%)
uniform float uBands; // 階調の段数。0〜2 でなめらか / 3 以上で等高線風
uniform float uGrain; // 粒状ノイズの量 (%)
uniform float uVignetteAmount; // 周辺減光の強さ (%)
uniform vec3 uBlueTint; // 青の層への色の掛け (白で元と同じ)
uniform vec3 uRedTint; // 赤の層への色の掛け (白で元と同じ)
uniform vec3 uGreenTint; // 緑の層への色の掛け (白で元と同じ)
uniform vec3 uSparkTint; // 火花の色への掛け (白で元と同じ)
const float motionBlur = 0.3;
const float aa = 0.6;
const vec3 col1 = vec3(13., 45., 140.)/100.;
const vec3 col2 = vec3(255., 20., 50.)/255.;
const vec3 col3 = vec3(21., 191., 112.)/600.;
const vec3 col4 = vec3(0.35, 1., 0.7)*0.65;
const float speed = 0.1;

// AA = 0, 1, 2
#define AA 1

float sigmoid(float x)
{
    return 1.*x/(abs(x)+1.);
}
vec3 sigmoid(vec3 x)
{
    return x/(abs(x)+vec3(1.));
}
vec3 saturate(vec3 x)
{
    return clamp(x, 0., 1.);
}
vec3 blend(float x, vec3 c)
{
    c = pow(c, vec3(x+2.));
    return mix(x*c, x*(1.-c), step(x, 0.));
}

float f(vec2 p, float t, vec4 o, vec4 o1, float s, vec4 scale)
{
    vec4 i0 = cos(t+o)*vec4(o.xw, o1.xw);
    vec4 i1 = sin(t+o1)*vec4(o.xw, o1.xw);
    vec4 x0 = i0*s*(uWaveAmp / 100.0)*sin(scale*(uRingFreq / 100.0)*length(p*o.xy+4.*(uCenterShift / 100.0)*scale.zw)+o.z+t*o.w);
    vec4 x1 = i1*s*(uWaveAmp / 100.0)*sin(scale*(uRingFreq / 100.0)*length(p*o1.xy)+o1.z+t*o1.w);
    return sigmoid(dot(x0+x1, vec4(1.)));
}

vec3 scene(float t, float emphasis, vec2 uv)
{
    // "Beautiful" randomness, tuned for aesthetics, not performance
    vec2 p = uv * 3.;
    if(uCenterX != 0.0 || uCenterY != 0.0){ p -= vec2(uCenterX, uCenterY) / 100.0 * 1.5; }
    if(uMirrorShift != 0.0){ float mc = 1.5 + uMirrorShift / 100.0 * 1.5; p.x = mc - abs(p.x - mc); }
    if(uLens != 0.0){ vec2 lq = p - vec2(1.5, 0.84); p = vec2(1.5, 0.84) + lq * (1.0 + uLens / 100.0 * 0.5 * dot(lq, lq)); }
    if(uSwirl != 0.0){ vec2 sq = p - vec2(1.5, 0.84); float sa = length(sq) * uSwirl / 100.0; float sc = cos(sa), ss = sin(sa); p = vec2(1.5, 0.84) + mat2(sc, -ss, ss, sc) * sq; }
    if(uTurn != 0.0){ vec2 tq = p - vec2(1.5, 0.84); float ta = uTurn * 0.0174533; float tc = cos(ta), ts = sin(ta); p = vec2(1.5, 0.84) + mat2(tc, -ts, ts, tc) * tq; }
    t += 160.;
    if(uPhase != 0.0){ t += uPhase; }
    t *= speed;
    vec4 scale = vec4(sin(t*vec3(0.25, .5, .75)), cos(t*.95))*.25+.5;
    float s0 = f(p, t, vec4(6.,9.,2.,1.5), vec4(2.,9.,7.,3.), .25, scale);
    float s1 = f(p, t, vec4(2.,6.5,1.5,4.0), vec4(3.,2.5,3.8,1.6), .5, scale);
    float s2 = sigmoid(s0/s1)*0.5*(uRatioMix / 100.0);
    float s3 = f(p, t, vec4(2.,9.,7.,3.), vec4(6.,3.,2.,1.5), .125, scale);
    float s6 = f(p*(1.5*(uLayerBZoom / 100.0)), t, vec4(6.,4.,8.,2.5), vec4(3.2,1.6,9.7,7.9), .25, scale);
    float s7 = f(p*(1.3*(uLayerCZoom / 100.0)), t, vec4(2.,6.5,1.5,4.0), vec4(3.,2.5,3.8,1.6), .5, scale);
    float s8 = sigmoid(s6/s7+s0)*0.7*(uLayerBMix / 100.0);
    
    vec3 c = vec3(sigmoid((blend(s8,col1)*(uBlueAmount / 100.0)*uBlueTint+blend(s2,col2)*(uRedAmount / 100.0)*uRedTint+blend(s1,col3)*(uGreenAmount / 100.0)*uGreenTint+s7*(uLayerCAdd / 100.0))*1.1)*.7+.5);
    float grad = sigmoid(pow(length(uv*2.-1.)+s3*.3, 5.))*1.5;
    float accent = 1.-sigmoid((pow(2.5, abs(sigmoid(s8+s0*(uAccentS0 / 100.0)+s1*(uAccentS1 / 100.0)))-1.)-.45*(uAccentSize / 100.0)-(emphasis*0.1))*1000.*(uAccentSharp / 100.0)/(1.+30.*grad+20.*emphasis));
    vec3 sparkc = col4*.8;
    if(uSparkTint != vec3(1.0)){ sparkc *= uSparkTint; }
    c = mix(c, c.r*.3+sparkc, accent);
    return clamp(vec3(c), 0., 1.);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    // Normalized pixel coordinates (from 0 to 1)
    vec2 uv = fragCoord/iResolution.xx;
    float aaScale = 1./iResolution.x;

    vec2 mouse = uv-iMouse.xy/iResolution.xx;
    float emp = sigmoid(1./pow(length(mouse*1.), 1.8)*.02);

    // Time varying pixel color
    vec3 col = scene(iTime, emp, uv);
    #ifdef AA
    #if AA >= 1
    col     += scene(iTime + motionBlur*0.001, emp, uv + aaScale*aa*vec2(0.,1.))
             + scene(iTime + motionBlur*0.002, emp, uv + aaScale*aa*vec2(1.,0.));
    #endif
    #if AA >= 2
    col     += scene(iTime + motionBlur*0.003, emp, uv + aaScale*aa*vec2(0.,-1.))
             + scene(iTime + motionBlur*0.004, emp, uv + aaScale*aa*vec2(-1.,0.))
             + scene(iTime + motionBlur*0.005, emp, uv + aaScale*aa*vec2(1.,1.))
             + scene(iTime + motionBlur*0.006, emp, uv + aaScale*aa*vec2(1.,-1.))
             + scene(iTime + motionBlur*0.007, emp, uv + aaScale*aa*vec2(-1.,1.));
    col /= 8.;
    #elif AA >= 1
    col /= 3.;
    #endif
    #endif

    if(uBands >= 3.0){ float nb = floor(uBands + 0.5); col = floor(col * nb + 0.5) / nb; }
    if(uVignetteAmount != 0.0){ vec2 vq = fragCoord/iResolution.xy - 0.5; col *= 1.0 - uVignetteAmount / 100.0 * smoothstep(0.2, 0.75, length(vq)); }
    if(uGrain != 0.0){ col += (fract(sin(dot(fragCoord + fract(iTime) * 100.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (uGrain / 100.0) * 0.15; }
    // Output to screen
    fragColor = vec4(vec3(col), 1.0);
}`
}
,
{
  name: "Ice Cave Spikes (w3GSR3)",
  ch: ["","","",""],
  src: `// Ice Cave Spikes (w3GSR3) — 原作 "Tunnel Variation #7" に per-cell ランダムネスと
//   尖り(スパイク鋭化)を追加。八面体タイリング + ツイストトンネル。
// @param uSpike 0..2.5 = 1.4 @desc 棘の尖りと長さ。大きいほど鋭く長い棘になる
// @param uChaos 0..2 = 1.0 @desc セルごとの位相と棘の長さのばらつき。0 で揃う
// @param uSpeed 0..3 = 1.0 @desc トンネルを進む速さとねじれの動き。0 で止まる
// @param uEmbed 0..1.5 = 1.0 @desc めり込み半透明の強さ。上げると手前の壁を透かして奥を見せる。0 で従来
// @param uCellScale 60..160 = 100 @desc 八面体の格子の細かさ (%)。大きいほど細かい
// @param uTwistRate 25..300 = 100 @desc トンネルのねじれの強さ (%)
// @param uTunnelX 0..250 = 100 @desc トンネル軸の横位置 (%)。100 で原作の位置
// @param uTunnelY 25..250 = 100 @desc トンネル軸の縦位置 (%)。100 で原作の位置
// @param uOctSize 50..180 = 100 @desc 八面体の太さ (%)
// @param uIceBand 0..200 = 100 @desc 氷の奥行き方向の明暗の縞の強さ (%)
// @param uCellTint 0..400 = 100 @desc セルごとの色ゆらぎの量 (%)
// @param uRoll -90..90 = 0 @desc 画面の回転 (度)
// @param uCenterX -50..50 = 0 @desc 構図の左右ずらし (%)
// @param uCenterY -50..50 = 0 @desc 構図の上下ずらし (%)
// @param uDepthShift -100..100 = 0 @desc トンネルの奥行き位相のずらし (%)
// @param uCoreSoft 30..300 = 100 @desc 棘の芯の光の強さを抑える距離の下限 (%)。上げるほど芯の輝きが柔らかくなる
// @param uStepScale 70..130 = 100 @desc 光線の進み幅 (%)。小さいと密に積算する
// @param uVignetteAmt 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uGrainAmt 0..100 = 0 @desc フィルムグレインの量 (%)
// @param uIceTint color = #ffffff @desc 氷の色。掛け算で白なら無変化
// @param uFarTint color = #ffffff @desc (未使用) 奥の色味
uniform float uSpike; uniform float uChaos; uniform float uSpeed; uniform float uEmbed;
uniform float uCellScale;    // 八面体の格子の細かさ (%)
uniform float uTwistRate;    // トンネルのねじれの強さ (%)
uniform float uTunnelX;      // トンネル軸の横ずれ (%)。0 で中心
uniform float uTunnelY;      // トンネル軸の縦ずれ (%)。0 で中心
uniform float uOctSize;      // 八面体の太さ (%)
uniform float uIceBand;      // 氷の奥行き方向の明暗の縞の強さ (%)
uniform float uCellTint;     // セルごとの色ゆらぎの量 (%)
uniform float uRoll;         // 画面のロール (度)
uniform float uCenterX;      // 構図の左右位置 (%)
uniform float uCenterY;      // 構図の上下位置 (%)
uniform float uDepthShift;   // トンネルの奥行き位相のずらし (%)
uniform float uCoreSoft;     // 棘の芯の光のにじみ (%)
uniform float uStepScale;    // 光線の進み幅 (%)。小さいと密に積算
uniform float uVignetteAmt;  // 周辺減光 (%)
uniform float uGrainAmt;     // フィルムグレイン (%)
uniform vec3 uIceTint;       // 氷の色味
uniform vec3 uFarTint;       // 奥の色味

float sdOctahedron(vec3 p, float s){
    p = abs(p);
    float m = p.x + p.y + p.z - s;
    vec3 q;
         if( 3.0*p.x < m ) q = p.xyz;
    else if( 3.0*p.y < m ) q = p.yzx;
    else if( 3.0*p.z < m ) q = p.zxy;
    else return m*0.57735027;
    float k = clamp(0.5*(q.z-q.y+s),0.0,s);
    return length(vec3(q.x,q.y-s+k,q.z-k));
}

// 安価な 3D ハッシュ (per-cell の乱数)
float hash13(vec3 p){
    p = fract(p*0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}

void mainImage(out vec4 o, vec2 fragCoord) {
    float z = 0.0, zWsum = 0.0;
    o = vec4(0.0);
    vec2 u = (fragCoord - iResolution.xy * 0.5) / iResolution.y;
    float T = iTime * uSpeed;
    vec2 uS = u;
    if(uCenterX != 0.0 || uCenterY != 0.0){ u -= vec2(uCenterX, uCenterY)/100.0; }
    if(uRoll != 0.0){ float rl = radians(uRoll); u = mat2(cos(rl), -sin(rl), sin(rl), cos(rl)) * u; }

    for (float i = 1.0; i < 90.0; i++) {
        vec4 p = z * vec4(normalize(vec3(u, 1.)), 0.0);
        p.z += 1.5 * T;  if(uDepthShift != 0.0) p.z += uDepthShift/10.0;                              // 前進
        float angle = 0.15 * p.z + T / 4.;            // ツイスト
        if(uTwistRate != 100.0) angle = 0.15 * (uTwistRate / 100.0) * p.z + T / 4.;
        mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
        p.xy = rot * p.yx;
        p.xy -= vec2(-0.7, 0.2) + sin(T) / 5.;
        if(uTunnelX != 100.0 || uTunnelY != 100.0) p.xy -= vec2(-0.7 * (uTunnelX / 100.0 - 1.0), 0.2 * (uTunnelY / 100.0 - 1.0));

        vec4 originalP = p;
        p = p * 0.25;
        if(uCellScale != 100.0) p = originalP * (0.25 * (uCellScale / 100.0));

        // per-cell 乱数 (スケール後の格子)
        vec3 cellId = round(p.xyz);
        float rnd  = hash13(cellId);
        float rnd2 = hash13(cellId + 3.7);
        float rnd3 = hash13(cellId + 8.1);

        p = abs(p - round(p));   // 鏡映タイリング

        // per-cell 位相をずらした歪み + 鋭化
        vec4 distort = sin(18. * p + -.1 + rnd * 6.2831 * uChaos);
        float ridge = sin(sin(originalP.x) + (distort.x * originalP.y + .3 * distort.z));
        // ridge を鋭くして棘状に (uSpike が高いほど尖る)
        ridge = sign(ridge) * pow(abs(ridge), mix(1.0, 0.4, clamp(uSpike * 0.5, 0.0, 1.0)));

        float spikeAmt = (0.35 + 0.55 * rnd2 * uChaos) * uSpike;
        float octS = mix(0.22, 0.10, clamp(uSpike - 1.0, 0.0, 1.0));   // 尖り強で八面体を細く
        if(uOctSize != 100.0) octS = octS * (uOctSize / 100.0);
        float shape1 = sdOctahedron(p.xyz, octS) + spikeAmt * ridge;
        float d = abs(shape1);

        float iceTone = 0.65 + 0.35 * cos(.3 * originalP.z + 2.0 * p.x);
        if(uIceBand != 100.0) iceTone = 0.65 + 0.35 * (uIceBand / 100.0) * cos(.3 * originalP.z + 2.0 * p.x);
        vec3 baseColor = vec3(0.4, 0.75, 1.2) * iceTone * uIceTint;
        // per-cell の淡い色ゆらぎ
        if(uCellTint != 100.0) baseColor *= 0.75 + 0.5 * (uCellTint / 100.0) * vec3(rnd, rnd2, rnd3);
        else baseColor *= 0.75 + 0.5 * vec3(rnd, rnd2, rnd3);

        // めり込み半透明 (WdVXRm 参考): 至近サンプル (z 小) の寄与を抑え、
        //   カメラがめり込んだ手前の壁を透過させて奥の構造を見せる。uEmbed=0 で従来通り。
        float nearFade = mix(1.0, smoothstep(0.0, 0.5, z), clamp(uEmbed / 1.5, 0.0, 1.0));
        float wPrev = o.w;
        o += vec4(baseColor, 1.0) / max(d, 0.0002*(uCoreSoft/100.0)) * nearFade;
        zWsum += z * (o.w - wPrev);
        z += 0.45 * (uStepScale/100.0) * d + 0.0001;
    }
    vjDepth = exp(-(zWsum / max(o.w, 1e-6)) * 0.3); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    o = tanh(o / 30000.);
    if(uVignetteAmt != 0.0){ o.rgb *= 1.0 - uVignetteAmt/100.0*clamp(dot(uS*2.0, uS*2.0)*0.5, 0.0, 1.0); }
    if(uGrainAmt != 0.0){ o.rgb += (fract(sin(dot(fragCoord, vec2(12.9898, 78.233)) + iTime)*43758.5453) - 0.5)*uGrainAmt/100.0*0.6; }
}
`
},
{
  name: "Strange Lab Goop (dt2cD3)",
  ch: ["","","",""],
  src: `// Strange Lab Goop (dt2cD3) — 原作 2-pass。Buffer A はフィードバック無しの手続き fbm
//   高さ場なので単一パスにインライン化。mip 相当は多点ぼかしで近似、cubemap 反射は手続き env で代替。
// @param uEnv 0..1.5 = 1.0 @desc 映り込むハイライトの強さ。0 で消える
// @param uSpeed 0..3 = 1.0 @desc 塊が動く速さ。0 で止まる
// @param uBlobScale 60..250 = 100 @desc 塊の模様の細かさ (%)。大きいほど細かい
// @param uCoarseScale 30..300 = 100 @desc 最も大きなうねりの細かさ (%)
// @param uBlobDetail 2..3 = 3 @desc ノイズの重ね数。2 または 3 (四捨五入)
// @param uGoopLevel -20..20 = 0 @desc 塊の量の偏り。正で山が増え、負で谷が増える
// @param uRampSharp 0..300 = 0 @desc 塊の縁の硬さ (%)。0 で原作のまま
// @param uOccAmount 0..250 = 100 @desc 窪みの影の濃さ (%)
// @param uBlurReach 50..200 = 100 @desc 影と法線をぼかす半径 (%)
// @param uBumpStrength 20..300 = 100 @desc 表面の凹凸の強さ (%)
// @param uHighlightSize 40..140 = 100 @desc 上からの映り込みの境目の高さ (%)。上げると狭く、下げると広くなる
// @param uSideLight 0..300 = 100 @desc 横からの映り込みの強さ (%)
// @param uGoopLowColor color = #ffffff @desc 谷 (低い所) の色。掛け算で白なら無変化
// @param uGoopHighColor color = #ffffff @desc 山 (高い所) の色。掛け算で白なら無変化
// @param uCavityColor color = #000000 @desc 窪みの影に足す色。黒で従来どおり
// @param uSkyColor color = #ffffff @desc 映り込む空の色。掛け算で白なら無変化
// @param uHighlightColor color = #ffffff @desc 映り込むハイライトの色。掛け算で白なら無変化
// @param uHeightTone 30..300 = 100 @desc 谷から山への色の変わり方の指数 (%)。形は変わらない
// @param uReflectAmount 0..200 = 100 @desc 映り込み全体の強さ (%)
// @param uEnvRotate -180..180 = 0 @desc 映り込む環境の水平回転 (度)
// @param uHorizonShift -50..50 = 0 @desc 環境の地平線の上下 (%)
// @param uHighlightSoft 30..300 = 100 @desc 上からの映り込みの縁のぼけ (%)。小さいと鋭い
// @param uSurfaceTiltX -100..100 = 0 @desc 表面全体の傾き、横 (%)。映り込みの位置が動く
// @param uSurfaceTiltY -100..100 = 0 @desc 表面全体の傾き、縦 (%)
// @param uReflectFov 30..300 = 100 @desc 映り込みの画角 (%)。大きいほど広角で、画面内の映り込みの差が大きい
// @param uRimReflect 0..150 = 0 @desc 傾いた面ほど映り込みを強める量 (%)
// @param uFieldShiftX -100..100 = 0 @desc 塊の模様の横ずらし (%)
// @param uFieldShiftY -100..100 = 0 @desc 塊の模様の縦ずらし (%)
// @param uFieldRotate -180..180 = 0 @desc 塊の模様の回転 (度)
// @param uSurfaceGrain 0..60 = 0 @desc 表面の粒の量 (%)
// @param uEdgeDark 0..100 = 0 @desc 周辺の暗がりの量 (%)
uniform float uEnv; uniform float uSpeed;
uniform float uBlobScale; // 塊の細かさ (%)
uniform float uCoarseScale; // 最も大きなうねりの細かさ (%)
uniform float uBlobDetail; // ノイズの重ね数 (1..3)
uniform float uGoopLevel; // 塊の量の偏り
uniform float uRampSharp; // 塊の縁の硬さ (%)。0 で原作のまま
uniform float uOccAmount; // 窪みの影の濃さ (%)
uniform float uBlurReach; // 影・法線をぼかす半径 (%)
uniform float uBumpStrength; // 表面の凹凸の強さ (%)
uniform float uHighlightSize; // 上からの映り込みの広さ (%)
uniform float uSideLight; // 横からの映り込みの強さ (%)
uniform vec3 uGoopLowColor;  // 谷 (低い所) の色 (ティント)
uniform vec3 uGoopHighColor; // 山 (高い所) の色 (ティント)
uniform vec3 uCavityColor;   // 窪みの影に足す色。黒で従来どおり
uniform vec3 uSkyColor;      // 映り込む空の色 (ティント)
uniform vec3 uHighlightColor; // 映り込むハイライトの色 (ティント)
uniform float uHeightTone;   // 谷から山への色の変わり方の指数 (%)。形は変わらない
uniform float uReflectAmount; // 映り込み全体の強さ (%)
uniform float uEnvRotate;    // 映り込む環境の水平回転 (度)
uniform float uHorizonShift; // 環境の地平線の上下 (%)
uniform float uHighlightSoft; // 上からの映り込みの縁のぼけ (%)。小さいと鋭い
uniform float uSurfaceTiltX; // 表面全体の傾き 横 (%)。映り込みの位置が動く
uniform float uSurfaceTiltY; // 表面全体の傾き 縦 (%)
uniform float uReflectFov;   // 映り込みの画角 (%)。大きいと画面内の映り込みの差が小さい
uniform float uRimReflect;   // 傾いた面ほど映り込みを強める量 (%)
uniform float uFieldShiftX;  // 塊の模様の横ずらし (%)
uniform float uFieldShiftY;  // 塊の模様の縦ずらし (%)
uniform float uFieldRotate;  // 塊の模様の回転 (度)
uniform float uSurfaceGrain; // 表面の粒 (%)
uniform float uEdgeDark;     // 周辺の暗がり (%)
float gK1, gK2, gGoop, gRampK;
int gDetail;
bool gGoopOn, gRampOn;

vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float snoise(vec3 v){
  const vec2  C = vec2(1.0/6.0, 1.0/3.0);
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 =   v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );
  vec3 x1 = x0 - i1 + 1.0 * C.xxx;
  vec3 x2 = x0 - i2 + 2.0 * C.xxx;
  vec3 x3 = x0 - 1. + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute( permute( permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
  float n_ = 1.0/7.0;
  vec3  ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z *ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );
  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ) );
}
bool gCustom;
float fbm3_d(vec3 x) {
  float v = 0.0, a = 0.5;
  vec3 shift = vec3(100);
  for (int i = 0; i < 3; ++i) { v += a * snoise(x); x = x * 2.0 + shift; a *= 0.5; }
  return v;
}

// 高さ場 (原作 Buffer A の式をそのまま)
float heightAt_d(vec2 c){
  float tt = 0.1 * iTime * uSpeed;
  float r = fbm3_d(vec3(c*0.001, fbm3_d(vec3(c*0.001, fbm3_d(vec3(0.001*c, tt + fbm3_d(vec3(c*0.0001, tt))))))));
  float ramp = 0.5 + 0.5 * r;
  ramp = smoothstep(0.0, 1.0, smoothstep(0.0, 1.0, ramp));
  ramp = smoothstep(0.0, 1.0, smoothstep(0.0, 1.0, ramp));
  return ramp;
}
float fbm3(vec3 x) {
  float v = 0.0, a = 0.5;
  vec3 shift = vec3(100);
  for (int i = 0; i < 3; ++i) { if (i < gDetail) { v += a * snoise(x); x = x * 2.0 + shift; a *= 0.5; } }
  return v;
}

// 高さ場 (原作 Buffer A の式をそのまま)
float heightAt(vec2 c){
  float tt = 0.1 * iTime * uSpeed;
  float r = fbm3(vec3(c*gK1, fbm3(vec3(c*gK1, fbm3(vec3(gK1*c, tt + fbm3(vec3(c*gK2, tt))))))));
  float ramp = 0.5 + 0.5 * r;
  if(gGoopOn){ ramp = clamp(ramp + gGoop, 0.0, 1.0); }
  ramp = smoothstep(0.0, 1.0, smoothstep(0.0, 1.0, ramp));
  ramp = smoothstep(0.0, 1.0, smoothstep(0.0, 1.0, ramp));
  if(gRampOn){ ramp = mix(ramp, smoothstep(0.0, 1.0, smoothstep(0.0, 1.0, ramp)), gRampK); }
  return ramp;
}
// mip 近似: 2^lod の範囲を多点平均
float heightBlur(vec2 c, float lod){
  float r = pow(2.0, lod);
  if(uBlurReach != 100.0){ r *= uBlurReach/100.0; }
  float s = heightAt(c);
  s += heightAt(c+vec2(r,0.0));  s += heightAt(c+vec2(-r,0.0));
  s += heightAt(c+vec2(0.0,r));  s += heightAt(c+vec2(0.0,-r));
  s += heightAt(c+vec2(r,r));    s += heightAt(c+vec2(-r,-r));
  return s / 7.0;
}
// cubemap の代替: 手続きスタジオ env
vec3 envAt(vec3 dir){
  float up = dir.y*0.5 + 0.5;
  if(uHorizonShift != 0.0){ up = clamp(up + uHorizonShift/100.0, 0.0, 1.0); }
  vec3 sky = mix(vec3(0.12,0.15,0.22), vec3(0.9,0.95,1.05), up);
  float hlE0 = 0.55*(uHighlightSize/100.0);
  float hlE1 = 1.0;
  if(uHighlightSoft != 100.0){ hlE1 = hlE0 + (1.0 - hlE0)*(uHighlightSoft/100.0); }
  float hl = smoothstep(hlE0, hlE1, dir.y) + 0.5*(uSideLight/100.0)*smoothstep(0.9, 1.0, dir.x*0.5+0.5);
  return sky * uSkyColor + hl * 0.6 * uEnv * uHighlightColor;
}

vec2 fieldXf(vec2 fc){
  if(uFieldRotate != 0.0){ vec2 c = iResolution.xy*0.5; float a = uFieldRotate*0.0174533; fc = c + mat2(cos(a), -sin(a), sin(a), cos(a))*(fc - c); }
  if(uFieldShiftX != 0.0 || uFieldShiftY != 0.0){ fc += vec2(uFieldShiftX, uFieldShiftY)*iResolution.y*0.01; }
  return fc;
}
vec3 goopBase(float height, float occlusion){
  if(uHeightTone != 100.0){ height = pow(clamp(height, 0.0, 1.0), uHeightTone/100.0); }
  vec3 col = mix(vec3(0.8,0.6,0.4)*uGoopLowColor, vec3(1.0)*uGoopHighColor, height) * (1.0 - occlusion);
  if(uCavityColor != vec3(0.0)){ col += uCavityColor*clamp(occlusion, 0.0, 1.0); }
  return col;
}
vec3 goopFinish(vec3 col, vec3 normal, vec2 fc){
  if(uSurfaceTiltX != 0.0 || uSurfaceTiltY != 0.0){ normal = normalize(normal + vec3(uSurfaceTiltX, uSurfaceTiltY, 0.0)*0.012); }
  float rz = 1.0;
  if(uReflectFov != 100.0){ rz = 100.0/uReflectFov; }
  vec3 rayDir = normalize(vec3((fc - iResolution.xy/2.0)/iResolution.y, rz));
  vec3 envSampleDir = reflect(rayDir, normal);
  if(uEnvRotate != 0.0){ float a = uEnvRotate*0.0174533; envSampleDir.xz = mat2(cos(a), -sin(a), sin(a), cos(a))*envSampleDir.xz; }
  vec3 envSample = envAt(envSampleDir);
  if(uRimReflect != 0.0){ envSample *= 1.0 + (uRimReflect/100.0)*2.0*(1.0 - normal.z); }
  vec3 applied = 0.6*col + 0.4*(uReflectAmount/100.0)*col*envSample;
  if(uSurfaceGrain != 0.0){ applied += (fract(sin(dot(fc, vec2(12.9898, 78.233)))*43758.5453) - 0.5)*(uSurfaceGrain/100.0)*0.4; }
  if(uEdgeDark != 0.0){ applied *= 1.0 - (uEdgeDark/100.0)*smoothstep(0.1, 0.75, length(fc/iResolution.xy - 0.5)); }
  return applied;
}

// 高さ場 (既定の式 / param 版) の切り替え
float HH(vec2 c){ return gCustom ? heightAt(c) : heightAt_d(c); }
// 影と法線のぼかしは同じ格子 (間隔 r = 2^lod) の点を何度も読むので、重複を 1 回にまとめる。
// 7 点平均 x (影 1 + 法線 4) = 35 回 → 16 回 (さらに隣の lod の格子と共有)。値は従来と同じ。
vec3 shadeDedup(vec2 fh, vec2 fc){
  float bump = 5.0*(uBumpStrength/100.0);
  float occK = 4.0*(uOccAmount/100.0);
  float height = HH(fh);
  vjDepth = clamp(height, 0.0, 1.0); // 深度 (高さ場 0..1 → 3D FX がこれで持ち上げる)
  float occlusion = 0.0;
  {
    float r = 4.0;
    float s = height + HH(fh+vec2(r,0.0)) + HH(fh+vec2(-r,0.0)) + HH(fh+vec2(0.0,r)) + HH(fh+vec2(0.0,-r)) + HH(fh+vec2(r,r)) + HH(fh+vec2(-r,-r));
    occlusion += occK * max(s/7.0 - height, 0.0) * 0.5;
  }
  vec3 totalNormal = vec3(0.0);
  // 前の lod の格子 (間隔 r/2) の (±2,0)(0,±2) が今の lod の (±1,0)(0,±1) と同じ点
  float p10 = 0.0, m10 = 0.0, p01 = 0.0, m01 = 0.0;
  for(float i=3.0;i<=5.0;i++){
    float r = pow(2.0, i);
    float h10, hm10, h01, h0m1;
    if(i == 3.0){
      h10 = HH(fh+vec2(r,0.0)); hm10 = HH(fh+vec2(-r,0.0)); h01 = HH(fh+vec2(0.0,r)); h0m1 = HH(fh+vec2(0.0,-r));
    } else { h10 = p10; hm10 = m10; h01 = p01; h0m1 = m01; }
    float h11 = HH(fh+vec2(r,r)), hm1m1 = HH(fh+vec2(-r,-r)), h1m1 = HH(fh+vec2(r,-r)), hm11 = HH(fh+vec2(-r,r));
    float h20 = HH(fh+vec2(2.0*r,0.0)), hm20 = HH(fh+vec2(-2.0*r,0.0)), h02 = HH(fh+vec2(0.0,2.0*r)), h0m2 = HH(fh+vec2(0.0,-2.0*r));
    float h21 = HH(fh+vec2(2.0*r,r)), hm2m1 = HH(fh+vec2(-2.0*r,-r)), h12 = HH(fh+vec2(r,2.0*r)), hm1m2 = HH(fh+vec2(-r,-2.0*r));
    float mh = (height + h10 + hm10 + h01 + h0m1 + h11 + hm1m1) / 7.0;
    float bPX = (h10 + h20 + height + h11 + h1m1 + h21 + h0m1) / 7.0;
    float bMX = (hm10 + height + hm20 + hm11 + hm1m1 + h01 + hm2m1) / 7.0;
    float bPY = (h01 + h11 + hm11 + h02 + height + h12 + hm10) / 7.0;
    float bMY = (h0m1 + h1m1 + hm1m1 + height + h0m2 + h10 + hm1m2) / 7.0;
    occlusion += occK * max(mh - height, 0.0) * (1.0 / i);
    totalNormal += normalize(vec3(bump*(bPX - bMX), bump*(bPY - bMY), 1.0));
    p10 = h20; m10 = hm20; p01 = h02; m01 = h0m2;
  }
  return goopFinish(goopBase(height, occlusion), normalize(totalNormal), fc);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord){
  // 高さ場に効く param が既定なら元の高さ場の式で描く (陰影の param 4 つは既定の経路の中で効く)
  gCustom = (uBlobScale != 100.0 || uCoarseScale != 100.0 || uBlobDetail != 3.0 || uGoopLevel != 0.0 || uRampSharp != 0.0 || uBlurReach != 100.0);
  gK1 = 0.001*(uBlobScale/100.0); gK2 = 0.0001*(uCoarseScale/100.0);
  gDetail = int(uBlobDetail + 0.5);
  gGoopOn = (uGoopLevel != 0.0); gGoop = uGoopLevel/100.0;
  gRampOn = (uRampSharp != 0.0); gRampK = clamp(uRampSharp/100.0, 0.0, 1.0);
  vec2 fc = fragCoord.xy;
  vec2 fh = fieldXf(fc);
  if(uBlurReach == 100.0){ fragColor = vec4(shadeDedup(fh, fc), 1.0); return; }
  float bump = 5.0*(uBumpStrength/100.0);
  float height = heightAt(fh);
  vjDepth = clamp(height, 0.0, 1.0); // 深度 (高さ場 0..1 → 3D FX がこれで持ち上げる)
  float occlusion = 0.0;
  for(float i=2.0;i<=5.0;i++){
    float mh = heightBlur(fh, i);
    occlusion += 4.0 * (uOccAmount/100.0) * max(mh - height, 0.0) * (1.0 / i);
  }
  vec3 col = goopBase(height, occlusion);
  vec3 totalNormal = vec3(0.0);
  for(float i=3.0;i<=5.0;i++){
    float texelStep = pow(2.0, i);
    vec3 n = normalize(vec3(
      bump * (heightBlur(fh+vec2(texelStep,0.0), i) - heightBlur(fh-vec2(texelStep,0.0), i)),
      bump * (heightBlur(fh+vec2(0.0,texelStep), i) - heightBlur(fh-vec2(0.0,texelStep), i)),
      1.0));
    totalNormal += n;
  }
  fragColor = vec4(goopFinish(col, normalize(totalNormal), fc), 1.0);
}
`
},
{
  name: "Gyroid Cavern",
  ch: ["","","",""],
  src: `// Gyroid Cavern — 三重周期の gyroid 極小曲面を空間充填した SDF 洞窟。
//   内側を漂う定点カメラを全方位(360°天地左右)に滑らかタンブルさせ、
//   グリッチ(水平スライス横ずれ)+ めり込み半透明(手前を透過して奥を見せる)を付与。
// @param uOrbit 0..3 = 1.0 @desc カメラのタンブル (回転と移動) の速さ。0 で止まる
// @param uWander 0..2 = 1.0 @desc 視線の上下の振れ幅。0.2 から 1 の範囲で効き、1 以上は同じ
// @param uRadius 0.2..1.5 = 0.55 @desc カメラが中心から離れる距離
// @param uGlitch 0..1 = 0.15 @desc 水平スライスの横ずれ量。0 でなし
// @param uEmbed 0..1.5 = 1.0 @desc めり込み半透明の強さ。上げると手前の壁を透かして奥を見せる。0 でなし
// @param uCellFreq 80..118 = 100 @desc gyroid 構造の細かさ (%)
// @param uWallThick 30..52 = 42 @desc 壁の厚み (%)
// @param uStretch 70..125 = 100 @desc 縦方向の模様の細かさ (%)。上げると縦に縮み、下げると縦に伸びる
// @param uBumpDepth 0..300 = 100 @desc 壁の細かい凹凸の深さ (%)
// @param uBumpFreq 50..200 = 100 @desc 壁の細かい凹凸の細かさ (%)
// @param uSliceCount 2..16 = 6 @desc グリッチで横ずれする水平の段の細かさ。大きいほど細い段
// @param uBurstRate 4..60 = 14 @desc 大きくずれる段の割合 (%)
// @param uGloss 10..300 = 100 @desc 濡れた光沢の鋭さ (%)
// @param uFogStart 10..100 = 100 @desc 奥の霞が始まる距離 (%)
// @param uSunAzimuth -180..180 = 0 @desc 光源の水平方向の回転 (度)
// @param uSunElevation -40..40 = 0 @desc 光源の高さの上げ下げ (度)
// @param uSpecAmount 0..300 = 100 @desc 濡れた光沢の強さ (%)
// @param uShadowAmount 15..100 = 55 @desc 影の部分に残る明るさ (%)。小さいほど影が濃い
// @param uAmbientFloor 20..300 = 100 @desc 影でも残る底上げの明るさ (%)
// @param uFocal 60..160 = 100 @desc 画角の係数 (%)。上げると望遠
// @param uPitchOffset -40..40 = 0 @desc 視線の上下の底上げ (度)
// @param uRollOffset -60..60 = 0 @desc 視界の傾きの底上げ (度)
// @param uLensBend -50..100 = 0 @desc 画面周辺のレンズ歪み (%)。正で周辺ほど視野が広がり、負で狭まる
// @param uWetSpots 0..300 = 100 @desc 濡れ斑ハイライトの量 (%)
// @param uBlotchScale 40..250 = 100 @desc 濡れ斑の細かさ (%)。大きいほど細かい
// @param uMicroShade 0..300 = 100 @desc 微細な陰影のむら (%)
// @param uColorBandFreq 30..300 = 100 @desc ティールと紫の色の縞の細かさ (%)
// @param uColorBias -50..50 = 0 @desc ティールと紫の偏り (%)。正で紫、負でティール
// @param uVignetteAmount 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uGrain 0..100 = 0 @desc 粒状ノイズの量 (%)
// @param uSunTint color = #ffffff @desc 太陽光の色。掛け算で白なら無変化
// @param uSkyTint color = #ffffff @desc 空と霞の色。掛け算で白なら無変化
// @param uTealTint color = #ffffff @desc ティール側の壁色。掛け算で白なら無変化
// @param uPurpleTint color = #ffffff @desc 紫側の壁色。掛け算で白なら無変化
uniform float uOrbit; uniform float uWander; uniform float uRadius; uniform float uGlitch; uniform float uEmbed;
uniform float uCellFreq; // gyroid の細かさ (%)
uniform float uWallThick; // 壁の厚み
uniform float uStretch; // 縦方向の伸縮 (%)
uniform float uBumpDepth; // 壁の細かい凹凸の深さ (%)
uniform float uBumpFreq; // 壁の細かい凹凸の細かさ (%)
uniform float uSliceCount; // グリッチで横ずれする段の細かさ
uniform float uBurstRate; // 大きくずれる段の割合 (%)
uniform float uGloss; // 濡れた光沢の鋭さ (%)
uniform float uFogStart; // 奥の霞が始まる距離 (%)
uniform float uSunAzimuth; // 光源の水平方向の回転 (度)
uniform float uSunElevation; // 光源の高さの上げ下げ (度)
uniform float uSpecAmount; // 濡れた光沢の強さ (%)
uniform float uShadowAmount; // 影の部分に残る明るさ (%)。小さいほど影が濃い
uniform float uAmbientFloor; // 影でも残る底上げの明るさ (%)
uniform float uFocal; // 画角 (%)。上げると望遠
uniform float uPitchOffset; // 視線の上下の底上げ (度)
uniform float uRollOffset; // 視界の傾きの底上げ (度)
uniform float uLensBend; // 画面周辺のレンズ歪み (%)。正で樽型
uniform float uWetSpots; // 濡れ斑ハイライトの量 (%)
uniform float uBlotchScale; // 濡れ斑の大きさの細かさ (%)
uniform float uMicroShade; // 微細な陰影のむら (%)
uniform float uColorBandFreq; // ティール / 紫の色の縞の細かさ (%)
uniform float uColorBias; // ティールと紫の偏り (%)。正で紫、負でティール
uniform float uVignetteAmount; // 周辺減光の強さ (%)
uniform float uGrain; // 粒状ノイズの量 (%)
uniform vec3 uSunTint; // 太陽光への色の掛け (白で元と同じ)
uniform vec3 uSkyTint; // 空・霞の色への掛け (白で元と同じ)
uniform vec3 uTealTint; // ティール側の壁色への掛け (白で元と同じ)
uniform vec3 uPurpleTint; // 紫側の壁色への掛け (白で元と同じ)

#define PI 3.14159265

void pR(inout vec2 p, float a){ p = cos(a)*p + sin(a)*vec2(p.y, -p.x); }

// glitch 用ハッシュ
float hash(vec2 p){
    p = fract(p*vec2(123.34, 456.21));
    p += dot(p, p+45.32);
    return fract(p.x*p.y);
}
vec2 hash22(vec2 p){ return vec2(hash(p), hash(p+19.7)); }
// coloring 用 value noise
float hash13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise31(vec3 x){
    vec3 p = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash13(p+vec3(0,0,0)),hash13(p+vec3(1,0,0)),f.x),
                   mix(hash13(p+vec3(0,1,0)),hash13(p+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash13(p+vec3(0,0,1)),hash13(p+vec3(1,0,1)),f.x),
                   mix(hash13(p+vec3(0,1,1)),hash13(p+vec3(1,1,1)),f.x),f.y),f.z);
}

float hitEps = 0.0015;

struct Model { float d; };
Model newModel(){ return Model(1e9); }

// gyroid シェル SDF (両面の薄い膜 → その間が洞窟)
float gyr(vec3 p){
    float s = 4.6*(uCellFreq/100.0);
    vec3 q = (p + vec3(1.3, 0.7, 0.5)) * s;   // 原点を膜上に置かないようオフセット
    if(uStretch != 100.0){ q.y *= uStretch/100.0; }
    float g = dot(sin(q), cos(q.zxy));
    float wt = 0.42;
    if(uWallThick != 42.0){ wt = uWallThick/100.0; }
    float d = (abs(g) - wt) / s;            // |g|<0.42 が壁、外が開空間(洞窟)
    // 細かいディテールで壁に凹凸(ヌメっとした有機質感)
    vec3 q2 = p * (12.0*(uBumpFreq/100.0));
    d += 0.02*(uBumpDepth/100.0) * dot(sin(q2), cos(q2.zxy));
    return d;
}

Model map(vec3 p){
    Model model = newModel();
    // ---- ランダムグリッチ: 時空ブロックで水平スライスを横ずれ ----
    if (uGlitch > 0.001) {
        float tg = floor(iTime * 5.0);   // グリッチ更新をゆっくり(ちらつき低減)
        float slice = floor(p.y * uSliceCount);
        vec2 cell = vec2(slice, tg);
        vec2 g = hash22(cell + 11.3) - 0.5;
        float thr = 0.86;
        if(uBurstRate != 14.0){ thr = 1.0 - uBurstRate/100.0; }
        float burst = step(thr, hash(cell + 5.0));
        float amt = uGlitch * (1.0 + burst * 4.0);
        p.x += g.x * amt;
        p.z += g.y * amt * 0.7;
    }
    model.d = gyr(p);
    return model;
}

vec3 calcNormal(vec3 pos){
    vec3 n = vec3(0.0);
    for( int i=0; i<4; i++ ){
        vec3 e = 0.5773*(2.0*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.0);
        n += e*map(pos+0.0005*e).d;
    }
    return normalize(n);
}

mat3 basisMatrix(vec3 forward, vec3 up){
    vec3 ww = normalize(forward);
    vec3 uu = normalize(cross(up,ww));
    vec3 vv = normalize(cross(ww,uu));
    return mat3(-uu, vv, ww);
}

struct Hit { Model model; vec3 pos; float len; bool sky; };

Hit march(vec3 origin, vec3 rayDir, float maxDist){
    vec3 p; float len = 0.0, dist = 0.0; bool sky = false; Model model;
    for (float i = 0.; i < 150.; i++){
        len += dist;
        p = origin + len * rayDir;
        model = map(p);
        dist = model.d;
        if (dist < hitEps) break;
        if (len >= maxDist){ sky = true; break; }
    }
    return Hit(model, p, len, sky);
}

// gyroid 位置ベースの濡れた有機カラー
vec4 shade(Hit hit){
    vec3 p = hit.pos;
    float m = noise31(p*3.5);
    if(uBlotchScale != 100.0){ m = noise31(p*(3.5*(uBlotchScale/100.0))); }
    // ティール〜パープルの色相を位置で揺らす
    float h = 0.5 + 0.5*sin(p.x*1.3 + p.z*1.1 + p.y*0.7);
    if(uColorBandFreq != 100.0){ h = 0.5 + 0.5*sin((p.x*1.3 + p.z*1.1 + p.y*0.7)*(uColorBandFreq/100.0)); }
    if(uColorBias != 0.0){ h = clamp(h + uColorBias/100.0, 0.0, 1.0); }
    vec3 cTeal = vec3(0.08,0.34,0.40);
    vec3 cPurple = vec3(0.34,0.12,0.42);
    if(uTealTint != vec3(1.0)){ cTeal *= uTealTint; }
    if(uPurpleTint != vec3(1.0)){ cPurple *= uPurpleTint; }
    vec3 base = mix(cTeal, cPurple, h);
    float wet = smoothstep(0.55, 0.9, m)*0.45;
    if(uWetSpots != 100.0){ wet *= uWetSpots/100.0; }
    base = mix(base, vec3(0.85,0.95,0.9), wet);  // 濡れ斑ハイライト
    float ms = 0.5;
    if(uMicroShade != 100.0){ ms = 0.5*(uMicroShade/100.0); }
    base *= 0.75 + ms*noise31(p*9.0);                                     // 微細な陰影
    return vec4(base, 1.0);
}

vec3 lightHit(Hit hit, vec3 rayDir, vec3 sunPos, vec3 sunColor, vec3 skyColor, vec3 bgCol){
    if (hit.sky) {
        return mix(bgCol, skyColor * 0.6, clamp(rayDir.y * 0.5 + 0.5, 0.0, 1.0));
    }
    vec4 material = shade(hit);
    vec3 acc = material.rgb;
    vec3 nor = calcNormal(hit.pos);
    float amb = 0.12;
    if(uAmbientFloor != 100.0){ amb = 0.12*(uAmbientFloor/100.0); }
    vec3 col = acc * (amb + 0.55 * max(nor.y + 0.3, 0.0)) * skyColor;   // アンビエント下限で真っ黒防止
    vec3 sunDir = normalize(sunPos - hit.pos);
    col += smoothstep(0.2, 1.0, dot(nor, sunDir)) * sunColor * acc * 0.85;
    // 濡れた光沢: スペキュラ
    vec3 h = normalize(sunDir - rayDir);
    float specK = 0.5;
    if(uSpecAmount != 100.0){ specK = 0.5*(uSpecAmount/100.0); }
    col += pow(max(dot(nor, h), 0.0), 40.0*(uGloss/100.0)) * sunColor * specK;
    vec3 sOrigin = hit.pos + nor * 0.01;
    if (dot(nor, sunDir) > 0.0 && !march(sOrigin, sunDir, 5.0).sky) {
        float shMul = 0.55;
        if(uShadowAmount != 55.0){ shMul = uShadowAmount/100.0; }
        col *= shMul;
    }
    float fog = 1.0 - exp((hit.len - 2.4*(uFogStart/100.0)) * -0.5);
    return mix(col, bgCol, clamp(fog, 0.0, 1.0));
}

// ===== 単一パス: 内側タンブルカメラ + 直接ライティング =====
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = (-iResolution.xy + 2.* fragCoord) / iResolution.y;
    if(uLensBend != 0.0){ p *= 1.0 + uLensBend/100.0*0.25*dot(p, p); }

    // ---- 洞窟の内側に置いたカメラを、滑らかに全方位(360°天地左右)タンブルさせる ----
    float t = iTime * 0.09 * uOrbit;   // タンブルをゆっくりに(ちらつき低減)。beat モードは拍ジャンプがそのまま効く
    vec3 center = vec3(0.0, 0.0, 0.0);
    vec3 camPos = center + uRadius * normalize(vec3(sin(t*0.4) + 0.3,
                                                    0.5*sin(t*0.33),
                                                    cos(t*0.4) + 0.2));
    float yaw   = t + 0.6 * sin(t*0.7);
    float pitch = 1.45 * sin(t*0.53) * clamp(uWander, 0.2, 1.0);
    float roll  = 0.5 * t + 0.7 * sin(t*0.31);
    if(uPitchOffset != 0.0){ pitch += uPitchOffset*0.0174533; }
    if(uRollOffset != 0.0){ roll += uRollOffset*0.0174533; }
    vec3 lookDir = vec3(cos(pitch)*sin(yaw), sin(pitch), cos(pitch)*cos(yaw));
    vec3 upBase = vec3(0.0, 1.0, 0.0);
    vec3 upR = normalize(upBase*cos(roll)
                       + cross(lookDir, upBase)*sin(roll)
                       + lookDir*dot(lookDir, upBase)*(1.0 - cos(roll)));

    mat3 camMat = basisMatrix(lookDir, upR);
    float focal = 2.2;
    if(uFocal != 100.0){ focal = 2.2*(uFocal/100.0); }
    vec3 rayDir = normalize(camMat * vec3(p.xy, focal));
    vec3 origin = camPos;

    vec3 sunPos   = vec3(5.0, 5.0, -5.0);
    if(uSunAzimuth != 0.0 || uSunElevation != 0.0){
        float sa = uSunAzimuth*0.0174533; float se = uSunElevation*0.0174533;
        sunPos = vec3(5.0*cos(sa) - (-5.0)*sin(sa), 5.0, 5.0*sin(sa) + (-5.0)*cos(sa));
        float sr = length(sunPos.xz);
        float sel = atan(sunPos.y, sr) + se;
        float sl = length(sunPos);
        sunPos = vec3(sunPos.x/sr*cos(sel)*sl, sin(sel)*sl, sunPos.z/sr*cos(sel)*sl);
    }
    vec3 sunColor = vec3(8.10, 6.00, 4.20) / 5.0;
    if(uSunTint != vec3(1.0)){ sunColor *= uSunTint; }
    vec3 skyColor = vec3(0.50, 0.70, 1.00);
    if(uSkyTint != vec3(1.0)){ skyColor *= uSkyTint; }
    vec3 bgCol    = skyColor * 0.22;

    Hit hit = march(origin, rayDir, 16.0);
    vec3 col = lightHit(hit, rayDir, sunPos, sunColor, skyColor, bgCol);

    // ---- めり込み半透明: 最初のヒットが至近なら手前を透過して奥を見せる ----
    float embed = pow(1.0 / (hit.len + 1.0), 6.0) * uEmbed;
    float dLen = hit.len;   // 見えている面までの距離 (透過した分は奥の面を混ぜる)
    if (!hit.sky && embed > 0.02) {
        Hit hit2 = march(hit.pos + rayDir * 0.04, rayDir, 16.0);
        vec3 col2 = lightHit(hit2, rayDir, sunPos, sunColor, skyColor, bgCol);
        col = mix(col, col2, clamp(embed, 0.0, 0.9));
        dLen = mix(hit.len, hit.len + 0.04 + hit2.len, clamp(embed, 0.0, 0.9));
    }
    vjDepth = hit.sky ? 0.0 : exp(-dLen*2.5); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる

    col *= 1.25;
    col = pow(max(vec3(0.0), col), vec3(0.4545));
    if(uVignetteAmount != 0.0){ vec2 vq = fragCoord/iResolution.xy - 0.5; col *= 1.0 - uVignetteAmount/100.0*smoothstep(0.2, 0.75, length(vq)); }
    if(uGrain != 0.0){ col += (fract(sin(dot(fragCoord + fract(iTime)*100.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (uGrain/100.0) * 0.15; }
    fragColor = vec4(col, 1.0);
}
`
}
,
{
  name: "Jungle Burrow (Wd23RD)",
  ch: ["","","",""],
  src: `// Jungle (Wd23RD) — 空間充填フラクタルの中をカメラが飛び抜ける。per-cell 乱数で
//   セルごとに折り畳み位相と色を変えてランダムネスを付与。さらに WdVXRm "Ghostly Cavern"
//   を参考に、カメラがシェイプにめり込んでいる(最初のヒットが近い)ときは半透明にして奥を透かす。
// @param uChaos 0..1.5 = 0.6 @desc セルごとの折り畳み位相のばらつき。大きいほどセルごとに形が揃わない
// @param uEmbed 0..1.5 = 1.0 @desc カメラがめり込んだとき手前の面を半透明にして奥を透かす量
// @param uSpeed 0..3 = 1.0 @desc 動きの速さ。0 で止まる (形の変化とカメラの前進)
// @param uCellSize 60..200 = 100 @desc 折り畳みセルの大きさ (%)
// @param uFoldScale 85..125 = 100 @desc フラクタルの縮尺 (%)。大きいほど細かい入れ子
// @param uFoldBlend 10..400 = 100 @desc 折り目の丸め (%)。小さいと鋭く、大きいと滑らか
// @param uFoldAngleXY 70..140 = 100 @desc 折り畳みの XY 回転の基準角 (%)
// @param uFoldAngleYZ 70..140 = 100 @desc 折り畳みの YZ 回転の基準角 (%)
// @param uFoldShear 85..125 = 100 @desc 折り畳みのずらし (%)。形の傾き
// @param uBlobRadius 50..200 = 100 @desc 核になる球の半径 (%)
// @param uShellThick 40..400 = 100 @desc 殻の厚み (%)。小さいと薄皮
// @param uBumpHeight 0..300 = 100 @desc 表面の凹凸の高さ (%)
// @param uStripeFreq 40..250 = 100 @desc 表面の縞模様の細かさ (%)
// @param uFov 50..200 = 100 @desc 画角 (%)。大きいと望遠
// @param uFogDensity 20..300 = 100 @desc 奥の霞の濃さ (%)
// @param uRoll -180..180 = 0 @desc 画面の回転 (度)
// @param uCenterX -60..60 = 0 @desc 視線の中心の左右 (%)
// @param uCenterY -60..60 = 0 @desc 視線の中心の上下 (%)
// @param uLookYaw -60..60 = 0 @desc 視線の左右へのずれ (度)
// @param uLookPitch -60..60 = 0 @desc 視線の上下へのずれ (度)
// @param uSwayAmp 0..200 = 100 @desc カメラの首振りの振れ幅 (%)
// @param uRollSwing 0..200 = 100 @desc カメラの傾きの揺れ幅 (%)
// @param uLightAzim -150..150 = 0 @desc 光源の水平の向き (度)
// @param uLightElev -60..60 = 0 @desc 光源の高さ (度)
// @param uShadowFloor 0..200 = 100 @desc 影の底の明るさ (%)。下げると影が深い
// @param uGloss 40..300 = 100 @desc ハイライトの鋭さ (%)。大きいほど絞られる
// @param uGlossAmount 0..300 = 100 @desc ハイライトの強さ (%)
// @param uRim 0..100 = 0 @desc 縁の光の強さ (%)
// @param uDepthRed 0..300 = 100 @desc 奥ほど赤く焼ける量 (%)
// @param uEmbedFalloff 40..200 = 100 @desc 半透明になる距離の効き方 (%)。上げると近くだけ透ける
// @param uMaxDist 8..100 = 100 @desc 見通せる最大距離 (%)。下げると奥が背景に抜ける
// @param uVignette 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uGrain 0..100 = 0 @desc 粒状のざらつきの量 (%)
// @param uLeafColor color = #ffffff @desc 葉の色に掛けるティント
// @param uSkyColor color = #ffffff @desc 背景の明るい側に掛けるティント
// @param uDeepColor color = #ffffff @desc 背景の周辺 (暗い側) に掛けるティント
uniform float uChaos; uniform float uEmbed; uniform float uSpeed;
uniform float uCellSize; // 折り畳みセルの大きさ (%)
uniform float uFoldScale; // フラクタルの縮尺 (%)。大きいほど細かい入れ子
uniform float uFoldBlend; // 折り目の丸め (%)。小さいと鋭く、大きいと滑らか
uniform float uFoldAngleXY; // 折り畳みの XY 回転の基準角 (%)
uniform float uFoldAngleYZ; // 折り畳みの YZ 回転の基準角 (%)
uniform float uFoldShear; // 折り畳みのずらし (%)。形の傾き
uniform float uBlobRadius; // 核になる球の半径 (%)
uniform float uShellThick; // 殻の厚み (%)。小さいと薄皮
uniform float uBumpHeight; // 表面の凹凸 (%)
uniform float uStripeFreq; // 表面の縞模様の細かさ (%)
uniform float uFov; // 画角 (%)。大きいと望遠
uniform float uFogDensity; // 奥の霞の濃さ (%)
uniform float uRoll; // 画面の回転 (度)
uniform float uCenterX; // 視線の中心の左右 (%)
uniform float uCenterY; // 視線の中心の上下 (%)
uniform float uLookYaw; // 視線の左右へのずれ (度)
uniform float uLookPitch; // 視線の上下へのずれ (度)
uniform float uSwayAmp; // カメラの首振りの振れ幅 (%)
uniform float uRollSwing; // カメラの傾きの振れ幅 (%)
uniform float uLightAzim; // 光源の水平の向き (度)
uniform float uLightElev; // 光源の高さ (度)
uniform float uShadowFloor; // 影の底の明るさ (%)。下げると影が深い
uniform float uGloss; // ハイライトの鋭さ (%)
uniform float uGlossAmount; // ハイライトの強さ (%)
uniform float uRim; // 縁の光 (%)
uniform float uDepthRed; // 奥ほど赤く焼ける量 (%)
uniform float uEmbedFalloff; // 半透明になる距離の効き方 (%)。上げると近くだけ
uniform float uMaxDist; // 見通せる最大距離 (%)。下げると奥が背景に抜ける
uniform float uVignette; // 周辺減光 (%)
uniform float uGrain; // 粒状のざらつき (%)
uniform vec3 uLeafColor; // 葉の色のティント
uniform vec3 uSkyColor; // 背景の明るい側のティント
uniform vec3 uDeepColor; // 背景の周辺 (暗い側) のティント

mat2 rotate(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }

float pattern(vec2 p){ p *= (15.0 * (uStripeFreq / 100.0)); return abs(sin(p.x) + sin(p.y)); }

float boxmap(vec3 p){
    p *= 0.3;
    vec3 m = pow(abs(normalize(p)), vec3(20));
    vec3 a = vec3(pattern(p.yz), pattern(p.zx), pattern(p.xy));
    return dot(a,m)/(m.x+m.y+m.z);
}

vec3 smin(vec3 a, vec3 b){
    float k = 0.08 * (uFoldBlend / 100.0);
    vec3 h = clamp( 0.5 + 0.5*(b-a)/k, 0.0, 1.0 );
    return mix( b, a, h ) - k*h*(1.0-h);
}
vec3 sabs(vec3 p){ return p - 2.0 * smin(vec3(0), p); }

// per-cell 乱数
float hash13(vec3 p){
    p = fract(p*0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}

float map(in vec3 p){
    // 単位セル ID (乱数用) — mod で折り畳む前に取得
    vec3 cellId = floor(p);
    float rc = hash13(cellId);
    float ph = (rc - 0.5) * uChaos * 2.5;      // セルごとの折り畳み位相ずれ

    float s = 3.7 * (uFoldScale / 100.0);
    float amp = 1.0/s;
    float c = 0.5 * (uCellSize / 100.0);
    p = sabs(mod(p, c * 2.0) - c);
    float de = 100.;
    for(int i=0; i<3; i++){
        float T = iTime * uSpeed;
        p.xy *= rotate(0.4 * (uFoldAngleXY / 100.0) + sin(T*0.2 + 0.3*sin(T*0.4) + ph)*0.2);
        p.yz *= rotate(0.4 * (uFoldAngleYZ / 100.0) + sin(T*0.3 + 0.5*sin(T*0.5) + ph)*0.2);
        p = sabs(p);
        p *= s;
        p -= vec3(0.2*p.z, 0.6*p.x, 0.4) * ((s - 1.0) * (uFoldShear / 100.0));
        de = abs(length(p*amp) - 0.2 * (uBlobRadius / 100.0));
        amp /= s;
    }
    return de + boxmap(p) * (0.02 * (uBumpHeight / 100.0)) - 0.01 * (uShellThick / 100.0);
}

vec3 calcNormal(vec3 p){
    vec2 e = vec2(1, -1) * 0.001;
    return normalize(
        e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+
        e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)
    );
}

vec3 doColor(vec3 p){
    // per-cell の色ゆらぎ (黄緑〜緑〜ティール)
    float rc  = hash13(floor(p) + 2.1);
    float rc2 = hash13(floor(p) + 7.3);
    vec3 tint = mix(vec3(0.2,0.9,0.2), vec3(0.75,0.9,0.15), rc);
    tint = mix(tint, vec3(0.12,0.8,0.7), rc2 * 0.6);
    return tint * uLeafColor * boxmap(p);
}

vec3 shadeHit(vec3 ro, vec3 rd, float t, vec3 bg){
    vec3 p = ro + rd * t;
    vec3 nor = calcNormal(p);
    vec3 li = normalize(vec3(1));
    if(uLightAzim != 0.0){ li.xz *= rotate(uLightAzim * 0.0174533); }
    if(uLightElev != 0.0){ li.yz *= rotate(uLightElev * 0.0174533); }
    vec3 c = doColor(p);
    c *= clamp(dot(nor, li), 0.3 * (uShadowFloor / 100.0), 1.0);
    c *= max(0.5 + 0.5 * nor.y, 0.0);
    float spec = clamp(dot(reflect(normalize(p - ro), nor), li), 0.0, 1.0);
    if(uGloss != 100.0) spec = pow(spec, 20.0 * (uGloss / 100.0));
    else spec = pow(spec, 20.0);
    c += spec * (uGlossAmount / 100.0);
    if(uRim != 0.0) c += (uRim / 100.0) * pow(1.0 - max(dot(nor, -normalize(p - ro)), 0.0), 3.0) * vec3(0.5, 0.9, 1.0);
    c.x += (1.0 - exp(-t*t*0.15)) * (uDepthRed / 100.0);
    c = clamp(c, 0.0, 1.0);
    return mix(bg, c, exp(-t*t*(0.6 * (uFogDensity / 100.0))));
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    vec2 p = (fragCoord * 2.0 - iResolution.xy) / iResolution.y;
    if(uRoll != 0.0){ p *= rotate(uRoll * 0.0174533); }
    p -= vec2(uCenterX, uCenterY) / 50.0;
    vec3 ro = vec3(0.2, 0.1, 0.5) + iTime * 0.1 * uSpeed;
    vec3 rd = normalize(vec3(p, 2.0 * (uFov / 100.0)));
    float T = iTime * uSpeed;
    rd.xz *= rotate(sin(T*0.3)*(0.6 * (uSwayAmp / 100.0)) + uLookYaw * 0.0174533);
    rd.yz *= rotate(sin(T*0.2)*(0.6 * (uSwayAmp / 100.0)) + uLookPitch * 0.0174533);
    rd.xy *= rotate(sin(T*0.05) * (uRollSwing / 100.0));
    vec3 bg = mix(vec3(0.3, 0.7, 0.8) * uSkyColor, vec3(0.1, 0.1, 0.2) * uDeepColor, smoothstep(0.3, 2.5, length(p)));
    float maxT = 5.0 * (uMaxDist / 100.0);

    // --- 1本目のレイマーチ ---
    float t = 0.1, d = 1.0;
    for(int i = 0; i < 300; i++){
        d = map(ro + rd * t);
        t += 0.1 * d;
        if(d < 0.001 || t > maxT) break;
    }
    vec3 col = bg;
    float firstT = t;
    bool hit1 = d < 0.001;
    if(hit1) col = shadeHit(ro, rd, t, bg);
    vjDepth = hit1 ? clamp(1.0 - t / maxT, 0.0, 1.0) : 0.0; // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる

    // --- めり込み半透明 (WdVXRm 参考) ---
    //   最初のヒットが近い = カメラがシェイプにめり込んでいる → 手前の面を半透明にして奥を透かす。
    float embed = pow(1.0 / (firstT + 1.0), 8.0) * uEmbed;
    if(uEmbedFalloff != 100.0) embed = pow(1.0 / (firstT + 1.0), 8.0 * (uEmbedFalloff / 100.0)) * uEmbed;   // firstT 小 → embed 大
    if(hit1 && embed > 0.02){
        float t2 = firstT + 0.06, d2 = 1.0;
        for(int i = 0; i < 220; i++){
            d2 = map(ro + rd * t2);
            t2 += 0.1 * d2;
            if(d2 < 0.001 || t2 > maxT) break;
        }
        vec3 col2 = bg;
        if(d2 < 0.001) col2 = shadeHit(ro, rd, t2, bg);
        col = mix(col, col2, clamp(embed, 0.0, 0.92));   // めり込むほど奥が見える
    }

    col = pow(col, vec3(0.8));
    col = mix(col, vec3(col.x), clamp(sin(iTime*0.5 + sin(iTime*0.2)*0.5)*2.0 - 1.0, 0.0, 1.0));
    if(uVignette != 0.0) col *= 1.0 - (uVignette / 100.0) * clamp(dot(p, p) * 0.3, 0.0, 1.0);
    if(uGrain != 0.0) col += (hash13(vec3(floor(fragCoord), iTime * 60.0)) - 0.5) * (uGrain / 100.0) * 0.4;
    fragColor = vec4(col, 1.0);
}
`
}
,
{
  name: "4D Julia Fractal (tt2fRw)",
  ch: ["","","",""],
  src: `// 4D Julia Fractal Animation (tt2fRw) — 4D クォータニオン Julia 集合のレイマーチ。
// @param uJuliaScale 70..130 = 100 @desc Julia 定数の大きさ (%)。形の複雑さが変わる
// @param uJuliaBiasX -100..100 = 0 @desc Julia 定数の x 成分のずれ (%)。0 で元の形
// @param uJuliaBiasW -100..100 = 0 @desc Julia 定数の w 成分のずれ (%)。0 で元の形
// @param uSliceW -100..100 = 0 @desc 4D 空間を切る w 位置 (%)。0 で元の断面
// @param uJuliaIter 6..25 = 25 @desc 反復回数。少ないほど単純な塊
// @param uCamDist 60..150 = 100 @desc カメラの軌道半径 (%)
// @param uCamHeight -100..100 = 0 @desc カメラの高さ (%)。0 で水平
// @param uSurfaceBloat 0..800 = 100 @desc 表面の膨らみ (%)。0 で痩せ、大きいと太る
// @param uSpecPow 20..400 = 100 @desc ハイライトの鋭さ (%)
// @param uSpecAmount 0..300 = 100 @desc ハイライトの強さ (%)
// @param uLightYaw -180..180 = 0 @desc 光の水平の向き (度)。カメラ基準
// @param uLightPitch -80..80 = 0 @desc 光の高さ (度)。0 で水平、正で上から
// @param uDiffuseAmount 0..250 = 100 @desc 拡散光の強さ (%)
// @param uAmbientLift 0..100 = 0 @desc 影側の底上げ (%)。0 で影が真っ暗
// @param uRimAmount 0..100 = 0 @desc 輪郭のリムライトの強さ (%)
// @param uDepthDark 0..100 = 0 @desc 奥ほど暗く沈む度合い (%)
// @param uStepAO 0..100 = 0 @desc 窪みの陰の濃さ (%)。レイの反復数から出す
// @param uFov 70..200 = 100 @desc 画角 (%)。大きいと望遠
// @param uCamRoll -45..45 = 0 @desc カメラの傾き (度)
// @param uViewShiftX -100..100 = 0 @desc 画面内の横ずらし (%)
// @param uViewShiftY -100..100 = 0 @desc 画面内の縦ずらし (%)
// @param uOrbitPhase 0..360 = 0 @desc 軌道とアニメの位相 (度)。形の出る瞬間を選ぶ
// @param uBodyColor color = #ffffff @desc 本体の色に掛けるティント
// @param uSpecColor color = #ffffff @desc ハイライトの色に掛けるティント
// @param uRimColor color = #ffffff @desc リムライトの色
// @param uBackColor color = #000000 @desc 背景に足す色。黒で従来どおり
uniform float uJuliaScale; // Julia 定数の大きさ (%)。形の複雑さが変わる
uniform float uJuliaBiasX; // Julia 定数の x 成分のずれ (%)。0 で元の形
uniform float uJuliaBiasW; // Julia 定数の w 成分のずれ (%)。0 で元の形
uniform float uSliceW;     // 4D 空間を切る w 位置 (%)。0 で元の断面
uniform float uJuliaIter;  // 反復回数。少ないほど単純な塊
uniform float uCamDist;    // カメラの軌道半径 (%)
uniform float uCamHeight;  // カメラの高さ (%)。0 で水平
uniform float uSurfaceBloat; // 表面の膨らみ (%)。0 で痩せ / 大きいと太る
uniform float uSpecPow;    // ハイライトの鋭さ (%)
uniform float uSpecAmount; // ハイライトの強さ (%)
uniform float uLightYaw;   // 光の水平の向き (度)。カメラ基準
uniform float uLightPitch; // 光の高さ (度)。0 で水平、正で上から
uniform float uDiffuseAmount; // 拡散光の強さ (%)
uniform float uAmbientLift; // 影側の底上げ (%)。0 で影が真っ暗
uniform float uRimAmount;  // 輪郭のリムライトの強さ (%)
uniform float uDepthDark;  // 奥ほど暗く沈む度合い (%)
uniform float uStepAO;     // 窪みの陰の濃さ (%)。レイの反復数から出す
uniform float uFov;        // 画角 (%)。大きいと望遠
uniform float uCamRoll;    // カメラの傾き (度)
uniform float uViewShiftX; // 画面内の横ずらし (%)
uniform float uViewShiftY; // 画面内の縦ずらし (%)
uniform float uOrbitPhase; // 軌道とアニメの位相 (度)。形の出る瞬間を選ぶ
uniform vec3 uBodyColor;   // 本体の色 (ティント)
uniform vec3 uSpecColor;   // ハイライトの色 (ティント)
uniform vec3 uRimColor;    // リムライトの色
uniform vec3 uBackColor;   // 背景に足す色。黒で従来どおり
//   原作に忠実。VJ 向けに速度パラメータとアスペクト補正(横長での歪み防止)を追加。
// @param uSpeed 0..3 = 1.0 @desc 動きの速さ。0 で止まる (軌道・形・光・色の変化)
uniform float uSpeed;

vec3 cameraPosition;
mat3 cameraMatrix;
vec4 offset;
void qFold (inout vec4 a) {
    a = vec4(a.x*a.x-a.y*a.y-a.z*a.z-a.w*a.w, 2.0*a.x*a.y, 2.0*a.x*a.z, 2.0*a.x*a.w);
}
float map_d (vec3 pos) {
    vec4 z = vec4(pos.xyz, 0.0);
    float md2 = 1.0;
    float radius2 = dot(z, z);
    for (int i = 0; i < 25; i ++) {
        qFold(z);
        z += offset;
        md2 *= 4.0 * radius2;
        radius2 = dot(z, z);
        if (radius2 > 4.0) break;
    }
    return 0.25 * sqrt(radius2 / md2) * log(radius2) - 0.001;
}
bool gCustom;
int gIter;
float map_c (vec3 pos) {
    vec4 z = vec4(pos.xyz, 0.0);
    if(uSliceW != 0.0){ z.w = uSliceW*0.003; }
    float md2 = 1.0;
    float radius2 = dot(z, z);
    for (int i = 0; i < 25; i ++) {
        if (i >= gIter) break;
        qFold(z);
        z += offset;
        md2 *= 4.0 * radius2;
        radius2 = dot(z, z);
        if (radius2 > 4.0) break;
    }
    return 0.25 * sqrt(radius2 / md2) * log(radius2) - 0.001*(uSurfaceBloat/100.0);
}
float map (vec3 pos) { if(!gCustom) return map_d(pos); return map_c(pos); }
vec3 xDir = vec3(0.000001, 0, 0);
vec3 yDir = vec3(0, 0.000001, 0);
vec3 zDir = vec3(0, 0, 0.000001);
vec3 surfaceNormal (vec3 pos) {
    vec3 normal = vec3(
        map(pos + xDir) - map(pos - xDir),
        map(pos + yDir) - map(pos - yDir),
        map(pos + zDir) - map(pos - zDir)
    );
    return normalize(normal);
}
vec3 lightDirection;
vec3 tint;
float gHit;   // 1.0=ヒット / 0.0=背景 (Slot B で背景を透過させる alpha 用)
float gT;   // 最初のヒットまでの距離 (深度用)
vec3 trace (vec3 origin, vec3 direction) {
    float totalDistance = 0.0;
    gHit = 0.0; gT = 0.0;
    for (float steps = 0.0; steps < 100.0; steps ++) {
        vec3 pos = origin + direction * totalDistance;
        float distance = map(pos);
        totalDistance += distance;
        if (dot(pos, pos) > 25.0) break;
        if (distance < 0.002) {
            vec3 normal = surfaceNormal(pos);
            float diffuse = max(-dot(normal, lightDirection), 0.0);
            float specular = -dot(reflect(direction, normal), lightDirection);
            if(uSpecPow != 100.0){ specular = pow(max(specular, 1e-4), 5.0*(uSpecPow/100.0)); } else { specular = max(pow(specular, 5.0), 0.0); }
            float dterm = diffuse * 0.7 * (uDiffuseAmount/100.0);
            float sterm = specular * 0.3*(uSpecAmount/100.0);
            if(uAmbientLift != 0.0){ dterm += 0.3*(uAmbientLift/100.0); }
            float sk = 1.0;
            if(uDepthDark != 0.0){ sk *= exp(-totalDistance*uDepthDark*0.005); }
            if(uStepAO != 0.0){ sk *= max(1.0 - min(steps/30.0, 1.0)*(uStepAO/100.0), 0.0); }
            vec3 col;
            if(uSpecColor != vec3(1.0)){ col = dterm*tint + sterm*tint*uSpecColor; }
            else { col = (dterm + sterm) * tint; }
            if(sk != 1.0){ col *= sk; }
            if(uRimAmount != 0.0){ col += pow(1.0 - max(-dot(direction, normal), 0.0), 3.0)*(uRimAmount/100.0)*uRimColor; }
            gHit = 1.0; gT = totalDistance;
            return col;
        }
    }
    return vec3(0.1) + uBackColor;   // 背景色 (Slot A ではこの色 / Slot B では alpha=0 で透過)
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    gIter = int(uJuliaIter + 0.5);
    gCustom = (uJuliaScale != 100.0 || uJuliaBiasX != 0.0 || uJuliaBiasW != 0.0 || uSliceW != 0.0 || uJuliaIter != 25.0 || uSurfaceBloat != 100.0);
    float t = iTime * uSpeed;
    if(uOrbitPhase != 0.0){ t += uOrbitPhase*0.0174533; }
    cameraPosition = 1.8*(uCamDist/100.0) * vec3(cos(t), 0, sin(t));
    if(uCamHeight != 0.0){ cameraPosition.y = uCamHeight*0.008; }
    cameraMatrix = mat3(cos(t+3.14/2.0), 0, -sin(t+3.14/2.0), 0, 1, 0, sin(t+3.14/2.0), 0, cos(t+3.14/2.0));
    offset = vec4(cos(t), sin(t), cos(t * 2.0 + 3.14), sin(t * 1.61 + 3.14)) * 0.6*(uJuliaScale/100.0);
    if(uJuliaBiasX != 0.0){ offset.x += uJuliaBiasX*0.002; }
    if(uJuliaBiasW != 0.0){ offset.w += uJuliaBiasW*0.002; }
    lightDirection = vec3(cos(t + 3.14), 0.0, sin(t + 3.14));
    if(uLightYaw != 0.0 || uLightPitch != 0.0){
        float ly = uLightYaw*0.0174533, lp = uLightPitch*0.0174533;
        vec2 lxz = mat2(cos(ly), -sin(ly), sin(ly), cos(ly))*lightDirection.xz;
        lightDirection = normalize(vec3(lxz.x*cos(lp), sin(lp), lxz.y*cos(lp)));
    }
    tint = vec3(cos(t / 20.0 * 3.1415 * 2.0) + 1.0,
                cos(t / 20.0 * 3.1415 * 2.0 + 2.0 * 3.1415 / 3.0) + 1.0,
                cos(t / 20.0 * 3.1415 * 2.0 + 4.0 * 3.1415 / 3.0) + 1.0) / 2.0;
    tint *= uBodyColor;

    // アスペクト補正 (y 基準・原作の反転 orientation を維持)。1:1 では原作と同一。
    vec2 uv = -(2.0 * fragCoord - iResolution.xy) / iResolution.y;
    if(uViewShiftX != 0.0 || uViewShiftY != 0.0){ uv -= vec2(uViewShiftX, uViewShiftY)/100.0; }
    if(uCamRoll != 0.0){ float cr = uCamRoll*0.0174533; uv = mat2(cos(cr), -sin(cr), sin(cr), cos(cr))*uv; }
    float rz = 1.0;
    if(uFov != 100.0){ rz = 100.0/uFov; }
    vec3 ray = normalize(vec3(uv, rz)) * cameraMatrix;

    vec3 col = trace(cameraPosition, ray);
    vjDepth = gHit * clamp(1.0 - (gT - (1.8*(uCamDist/100.0) - 1.2)) / 2.4, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    fragColor = vec4(col, gHit);   // 背景 alpha=0 → Slot B で透過
}
`
}
,
{
  name: "Glitch Aesthetic (wfjfRm)",
  ch: ["","","",""],
  src: `// 20250921 Glitch Aesthetic (wfjfRm) — モーフィングする SDF ブロブ(八面体/四面体/トーラスの
// @param uBlobCount 3..15 = 15 @desc 浮かぶ塊の数
// @param uBlobSpread 40..160 = 100 @desc 塊が散らばる範囲 (%)
// @param uBlend 20..250 = 100 @desc 塊同士を溶かし合わせる幅 (%)
// @param uOctSize 40..150 = 100 @desc 八面体の大きさ (%)
// @param uTetSize 40..200 = 100 @desc 四面体の大きさ (%)
// @param uTorusRadius 50..200 = 100 @desc トーラスの輪の半径 (%)
// @param uHoleSize 0..200 = 100 @desc 八面体にあく四角い穴の大きさ (%)
// @param uCamHeight -200..400 = 100 @desc カメラの高さ (%)。負で下から見上げる
// @param uCamDist 88..140 = 100 @desc カメラの軌道半径 (%)
// @param uAmbient 0..400 = 100 @desc 影の側の底上げ (%)。0 で影が真っ黒
// @param uHexSize 50..200 = 100 @desc 表面の六角タイルの幅 (%)
// @param uTunnelCurve 30..200 = 100 @desc 表面トンネルの湾曲 (%)
// @param uLightAzimuth -75..75 = 0 @desc 光源の回り込み (度)。光が当たる側が変わる
// @param uLightHeight 20..300 = 100 @desc 光源の高さ (%)
// @param uRimWidth 0..100 = 0 @desc 輪郭のリムライトの幅 (%)。0 でなし、大きいほど内側まで回り込む
// @param uFog 0..100 = 0 @desc 奥の塊が背景色へ溶ける度合い (%)
// @param uFov 50..160 = 100 @desc 画角のズーム (%)。上げると塊が大きく写る
// @param uRoll -180..180 = 0 @desc 画面の傾き (度)
// @param uOrbitPhase -75..75 = 0 @desc カメラの周回の開始位置 (度)
// @param uFrameY -100..100 = 0 @desc 注視点の高さ (%)。塊の群れが画面上で上下する
// @param uOrbitFlatten 20..170 = 100 @desc 塊の浮かぶ縦方向の広がり (%)
// @param uOrbitDepth 20..170 = 100 @desc 塊の浮かぶ奥行き方向の広がり (%)
// @param uBlobPhase 0..200 = 100 @desc 塊ごとの動きのずれ (%)。0 で揃って動く
// @param uTorusTube 40..200 = 100 @desc トーラスの管の太さ (%)
// @param uTetCore 40..200 = 100 @desc 四面体にくっつく箱の大きさ (%)
// @param uOctCount 1..10 = 6 @desc 穴あき八面体にする塊の数。残りは四面体・トーラスへ
// @param uHexStagger 0..200 = 100 @desc 六角タイルの段ずれ (%)。0 で縦に揃う
// @param uHexLineSoft 30..180 = 100 @desc 六角の線のにじみ (%)
// @param uHexDepthFade 30..250 = 100 @desc トンネルの奥行きによる線の消え方 (%)
// @param uGrain 0..100 = 0 @desc 塊に乗せる粒状ノイズの量 (%)
// @param uTunnelColor color = #ffffff @desc 表面の六角模様の色に掛けるティント。白で無変化
// @param uAmbientColor color = #ffffff @desc 影の側の底上げの色。白で無変化
// @param uRimColor color = #ffffff @desc リムライトの色。白で無変化
uniform float uBlobCount;  // 浮かぶ塊の数
uniform float uBlobSpread; // 塊が散らばる範囲 (%)
uniform float uBlend;      // 塊同士を溶かし合わせる幅 (%)
uniform float uOctSize;    // 八面体の大きさ (%)
uniform float uTetSize;    // 四面体の大きさ (%)
uniform float uTorusRadius; // トーラスの輪の半径 (%)
uniform float uHoleSize;   // 八面体にあく四角い穴の大きさ (%)
uniform float uCamHeight;  // カメラの高さ (%)。負で下から見上げる
uniform float uCamDist;    // カメラの軌道半径 (%)
uniform float uAmbient;    // 影の側の底上げ (%)。0 で影が真っ黒
uniform float uHexSize;    // 表面の六角タイルの幅 (%)
uniform float uTunnelCurve; // 表面トンネルの湾曲 (%)
uniform float uLightAzimuth; // 光源の回り込み (度)。光が当たる側が変わる
uniform float uLightHeight; // 光源の高さ (%)
uniform float uRimWidth; // 輪郭のリムライトの幅 (%)。0 でなし / 大きいほど内側まで回り込む
uniform float uFog; // 奥の塊が背景色へ溶ける度合い (%)
uniform float uFov; // 画角のズーム (%)。上げると塊が大きく写る
uniform float uRoll; // 画面の傾き (度)
uniform float uOrbitPhase; // カメラの周回の開始位置 (度)
uniform float uFrameY; // 注視点の高さ (%)。塊の群れが画面上で上下する
uniform float uOrbitFlatten; // 塊の浮かぶ縦方向の広がり (%)
uniform float uOrbitDepth; // 塊の浮かぶ奥行き方向の広がり (%)
uniform float uBlobPhase; // 塊ごとの動きのずれ (%)。0 で揃って動く
uniform float uTorusTube; // トーラスの管の太さ (%)
uniform float uTetCore; // 四面体にくっつく箱の大きさ (%)
uniform float uOctCount; // 穴あき八面体にする塊の数。残りは四面体・トーラスへ
uniform float uHexStagger; // 六角タイルの段ずれ (%)。0 で縦に揃う
uniform float uHexLineSoft; // 六角の線のにじみ (%)
uniform float uHexDepthFade; // トンネルの奥行きによる線の消え方 (%)
uniform float uGrain; // 塊に乗せる粒状ノイズの量 (%)
uniform vec3 uTunnelColor; // 表面の六角模様の色のティント (掛け算)。白で無変化
uniform vec3 uAmbientColor; // 影の側の底上げの色 (掛け算)。白で無変化
uniform vec3 uRimColor; // リムライトの色 (掛け算)。白で無変化
//   スムーズ結合)を hexatunnel パターンでテクスチャリング。原作に忠実。
//   VJ: 速度パラメータ + 背景 alpha=0 (Slot B に置くと背景が透過して下の Slot A が出る)。
// @param uSpeed 0..3 = 1.0 @desc 動きの速さ。0 で止まる (塊の動き・回転・カメラの周回)
uniform float uSpeed;

float T;   // = iTime * uSpeed (全体の時間)

float sdOctahedron(vec3 p, float s) {
    p = abs(p);
    return (p.x + p.y + p.z - s) * 0.57735027;
}
float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xy) - t.x, p.z);
    return length(q)-t.y;
}
float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) -b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float gTc, gTs;           // 四面体の回転 (T だけで決まる = 1 画素 1 回)
vec3 gCtr[15];            // 塊の中心 (T だけで決まる)
vec4 gRot[15];            // 塊の回転 (cos, sin, cos*0.7, sin*0.7)
int gN;
void setupBlobs() {
    gN = int(uBlobCount + 0.5);
    float angle = 2.86 + T * 0.75;
    gTc = cos(angle);
    gTs = sin(angle);
    for (int i = 0; i < 15; i++) {
        if (i >= gN) break;
        float fi = float(i);
        float time = T * (0.5 + fi * 0.1);
        gCtr[i] = vec3(
            sin(time + fi * 1.57*(uBlobPhase/100.0)),
            cos(time * 0.8 + fi * 2.0*(uBlobPhase/100.0))*(uOrbitFlatten/100.0),
            sin(time * 1.2 - fi * 1.0*(uBlobPhase/100.0))*(uOrbitDepth/100.0)
        ) * 1.5*(uBlobSpread/100.0);
        float rot_angle = T * (1.0 + fi * 0.3);
        gRot[i] = vec4(cos(rot_angle), sin(rot_angle), cos(rot_angle*0.7), sin(rot_angle*0.7));
    }
}
float sdTetrahedron( vec3 p, float g ) {
    float c = gTc;
    float s = gTs;
    mat2 rot = mat2(c, -s, s, c);
    p.xz = rot * p.xz;
    const vec3 n1 = normalize(vec3( 1.0, 1.0, 1.0));
    const vec3 n2 = normalize(vec3( 1.0,-1.0,-1.0));
    const vec3 n3 = normalize(vec3(-1.0, 1.0,-1.0));
    const vec3 n4 = normalize(vec3(-1.0,-1.0, 1.0));
    return max(max(dot(p,n1), dot(p,n2)), max(dot(p,n3), dot(p,n4))) - g;
}
float opSmoothUnion(float d1, float d2, float k) {
    float h = clamp(0.5 + 0.5 * (d2 - d1) / k, 0.0, 1.0);
    return mix(d2, d1, h) - k * h * (1.0 - h);
}
float map(vec3 p) {
    float res = 1e9;
    for (int i = 0; i < 15; i++) {
        if (i >= gN) break;
        vec4 rc = gRot[i];
        vec3 p_local = p - gCtr[i];
        p_local.xz *= mat2(rc.x, -rc.y, rc.y, rc.x);
        p_local.xy *= mat2(rc.z, -rc.w, rc.w, rc.z);
        float shape_dist;
        if(i<int(uOctCount + 0.5)){
            shape_dist = max(sdOctahedron(p_local, 0.7*(uOctSize/100.0)), -sdBox(p_local, vec3(0.2, 0.3, 0.5)*(uHoleSize/100.0)));
        } else if(i>=7 && i<10) {
            shape_dist = min(sdTetrahedron(p_local, 0.3*(uTetSize/100.0)), sdBox(p_local, vec3(0.5, 0.4, 0.3)*(uTetCore/100.0)));
        } else {
            shape_dist = max(sdTorus(p_local, vec2(0.3*(uTorusRadius/100.0),0.2*(uTorusTube/100.0))), -sdBox(p_local, vec3(0.4, 0.5, 0.25)));
        }
        res = opSmoothUnion(res, shape_dist, 0.75*(uBlend/100.0));
    }
    return res;
}
vec4 hexatunnel(vec2 r, vec2 f ) {
    vec4 o = vec4(0.0);
    float iEnd = 2.5 + step(0.0, -uBlobCount)*0.0001;
    for(float i=0.; i<iEnd; i+=.01) {
        float z;
        vec2 p = (f.xy*2.-r)/r.y*i, v;
        p /= .2+sqrt(z=max(1.-dot(p,p),0.))*.63*(uTunnelCurve/100.0);
        p.y += fract(ceil(p.x=p.x/(.85*(uHexSize/100.0))+T)*.5)*(uHexStagger/100.0)+T*.2;
        v = abs(fract(p)-.5);
        o += vec4(2,3,5,1)/2e3*z/(abs(max(v.x*1.5+v,v+v).y-1.)+.1*(uHexLineSoft/100.0)-i*.09*(uHexDepthFade/100.0));
    }
    o = tanh(o*o*o);
    return o;
}
vec3 calcNormal(vec3 p) {
    const vec2 k = vec2(1.0, -1.0);
    return normalize(k.xyy*map(p + k.xyy*0.001) + k.yyx*map(p + k.yyx*0.001) + k.yxy*map(p + k.yxy*0.001) + k.xxx*map(p + k.xxx*0.001));
}
float calcShadow(vec3 p, vec3 lightDir) {
    float t = 0.01;
    int nS = 49 + int(step(1.0, uBlobCount));
    for (int i = 0; i < nS; i++) {
        float d = map(p + lightDir * t);
        if (d < 0.001) return 0.3;
        t += d;
        if (t > 10.0) break;
    }
    return 1.0;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    T = iTime * uSpeed;
    setupBlobs();
    vec2 uv = (fragCoord * 2.0 - iResolution.xy) / iResolution.y;

    float angle = T * 0.15;
    if(uOrbitPhase != 0.0){ angle += uOrbitPhase*0.0174533; }
    vec3 ro = vec3(sin(angle) * 5.0*(uCamDist/100.0), 1.5*(uCamHeight/100.0), cos(angle) * 8.0*(uCamDist/100.0));
    vec3 ta = vec3(0.0, 0.0, 0.0);
    if(uFrameY != 0.0){ ta.y += uFrameY*0.03; }
    vec3 ww = normalize(ta - ro);
    vec3 uu = normalize(cross(vec3(0.0, 1.0, 0.0), ww));
    vec3 vv = cross(ww, uu);
    if(uRoll != 0.0){ float ra = uRoll*0.0174533; uv = mat2(cos(ra), sin(ra), -sin(ra), cos(ra))*uv; }
    vec3 rd = normalize(uv.x * uu + uv.y * vv + 2.0 * (uFov/100.0) * ww);

    vec3 col = vec3(0.325);   // 背景色 (Slot A ではこの色 / Slot B では alpha=0 で透過)
    float alpha = 0.0;        // 背景=透過 / ヒット=不透明

    float t = 0.0;
    int nSteps = 100;
    {   // 塊の群れを囲む球に当たらない光線は、march せず背景 (球の中は面が出来ない)
        float sOct = 0.7*(uOctSize/100.0);
        float sTet = max(0.9*(uTetSize/100.0), 0.7071068*(uTetCore/100.0));
        float sTor = 0.3*(uTorusRadius/100.0) + 0.2*(uTorusTube/100.0);
        float Rb = 1.5*(uBlobSpread/100.0)*length(vec3(1.0, uOrbitFlatten/100.0, uOrbitDepth/100.0))
                 + max(sOct, max(sTet, sTor)) + 0.1875*(uBlend/100.0) + 0.02;
        float bq = dot(ro, rd);
        float disc = bq*bq - (dot(ro, ro) - Rb*Rb);
        if (disc < 0.0) { nSteps = 0; } else { t = max(0.0, -bq - sqrt(disc)); }
    }
    for (int i = 0; i < nSteps; i++) {
        vec3 p = ro + rd * t;
        float d = map(p);
        if(d < 0.001) {
            float shininess = 120.0;
            vec3 normal = calcNormal(p);
            vec3 lightPos = vec3(2.0, 3.0, 4.0);
            if(uLightHeight != 100.0){ lightPos.y *= uLightHeight/100.0; }
            if(uLightAzimuth != 0.0){ float la = uLightAzimuth*0.0174533; lightPos.xz = mat2(cos(la), sin(la), -sin(la), cos(la))*lightPos.xz; }
            vec3 lightDir = normalize(lightPos - p);
            float shadow = calcShadow(p, lightDir);
            float diff = max(0.0, dot(normal, lightDir));
            float ambient = 0.2*(uAmbient/100.0);
            vec2 r = iResolution.xy;
            vec4 c = hexatunnel(r, fragCoord);
            if(uTunnelColor != vec3(1.0)){ c.rgb *= uTunnelColor; }
            col = c.rgb * (diff * shadow + ambient);
            if(uAmbientColor != vec3(1.0)){ col = c.rgb * (diff * shadow + ambient*uAmbientColor); }
            alpha = 1.0;
            // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる。距離に、面の向き (正面ほど手前 = 塊の丸み) と細かい凹凸を足して、塊の量感を出す
            float vjBump = sin(p.x * 13.0 + 1.7) * sin(p.y * 11.0 + 0.4) * sin(p.z * 17.0 + 2.9);
            vjDepth = clamp(clamp(1.0 - (t - (length(ro) - 3.0)) / 6.0, 0.0, 1.0) * 0.72 + 0.24 * sqrt(clamp(dot(normal, -rd), 0.0, 1.0)) + 0.05 * vjBump, 0.0, 1.0);
            if(uRimWidth != 0.0){
                float rm = pow(1.0 - clamp(dot(normal, -rd), 0.0, 1.0), 6.0 - uRimWidth*0.05);
                col += rm*0.5*uRimColor;
            }
            if(uFog != 0.0){ col = mix(col, vec3(0.325), 1.0 - exp(-t*uFog/100.0*0.25)); }
            if(uGrain != 0.0){
                col += (fract(sin(dot(fragCoord, vec2(12.9898,78.233)) + T)*43758.5453) - 0.5)*uGrain/100.0*1.0;
            }
            break;
        }
        t += d;
        if (t > 20.0) break;
    }
    fragColor = vec4(col, alpha);
}
`
}
,
{
  name: "EvilSeed (llBGRd)",
  ch: ["","","",""],
  src: `// EvilSeed (llBGRd) — グリッド状に回転する花/種のレイマーチ。
//   改変: 中心の縦シリンダ(棒/茎 s-0.1)を削除。テクスチャ入力は手続きノイズに置換して自己完結化。
// @param uSpeed 0..3 = 1.0 @desc 動きの速さ。0 で止まる (花の回転・上下の揺れ・カメラの前進)
// @param uPetals 3..16 = 10 @desc 花弁 (刃) の枚数
// @param uPetalDepth 0..250 = 100 @desc 花弁の波打ちの深さ (%)。0 で円盤
// @param uSpiralTight 40..200 = 100 @desc 花弁の渦の巻き (半径方向の波数) (%)
// @param uBladeThick 30..300 = 100 @desc 刃の厚み (%)
// @param uBladeReach 55..110 = 100 @desc 刃が外へ伸びる長さ (%)
// @param uBob 0..200 = 100 @desc 各花が上下に揺れる幅 (%)
// @param uStagger 0..100 = 0 @desc 列ごとに花を横へずらすレンガ配置 (%)
// @param uLensBulge 0..200 = 100 @desc 画面周辺の遠近のふくらみ (%)
// @param uEmber 0..160 = 100 @desc 影側に出る赤い熾火の量 (%)
// @param uGrainCount 20..250 = 100 @desc 刃の表面の縞模様の細かさ (%)
// @param uFogDensity 0..300 = 100 @desc 奥へ向かって暗く沈む度合い (%)
// @param uContactDark 0..300 = 100 @desc 刃のすき間の暗がりの濃さ (%)
// @param uCellDensity 50..200 = 100 @desc 格子のセルの細かさ (%)。大きいほど花が小さく密
// @param uCamPitch -180..180 = 0 @desc カメラの俯仰角 (度)
// @param uCamRoll -180..180 = 0 @desc カメラのロール角 (度)
// @param uFovWide 50..200 = 100 @desc 画角 (%)。大きいほど広角
// @param uAimX -100..100 = 0 @desc 画面の中心の左右ずれ (%)
// @param uAimY -100..100 = 0 @desc 画面の中心の上下ずれ (%)
// @param uCamHeight -50..50 = 0 @desc カメラの高さ (%)。花の層から上下へ離れる
// @param uCamSide -50..50 = 0 @desc カメラの横位置 (%)
// @param uTrailGap 0..800 = 100 @desc 3 層の重ね描きの時間差 (%)。大きいほど残像が散る
// @param uLayerBias -100..100 = 0 @desc 3 層の重み。正で速く回る層、負で遅い層を強く出す
// @param uStripeAmt 0..300 = 100 @desc 刃の縞模様が効く強さ (%)
// @param uFacingShade -100..100 = 0 @desc 刃の向きによる陰影 (%)。正で縁が暗く、負で平坦
// @param uHaze 0..100 = 0 @desc 奥の霞の色の乗り具合 (%)
// @param uVignette 0..100 = 0 @desc 周辺の暗がり (%)
// @param uBladeColor color = #ffffff @desc 明るい面の色に掛けるティント
// @param uEmberColor color = #ffffff @desc 影側の熾火の色に掛けるティント
// @param uHazeColor color = #ffffff @desc 奥の霞の色
uniform float uSpeed;
uniform float uPetals;      // 花弁 (刃) の枚数。既定 10
uniform float uPetalDepth;  // 花弁の波打ちの深さ (%)。0 で円盤
uniform float uSpiralTight; // 花弁の渦の巻き (半径方向の波数) (%)
uniform float uBladeThick;  // 刃の厚み (%)
uniform float uBladeReach;  // 刃が外へ伸びる長さ (%)
uniform float uBob;         // 各花が上下に揺れる幅 (%)
uniform float uStagger;     // 列ごとに花をずらすレンガ配置 (%)
uniform float uLensBulge;   // 画面周辺の遠近のふくらみ (%)
uniform float uEmber;       // 影側に出る赤い熾火の量 (%)
uniform float uGrainCount;  // 刃の表面の縞模様の細かさ (%)
uniform float uFogDensity;  // 奥へ向かって暗く沈む度合い (%)
uniform float uContactDark; // 刃のすき間の暗がりの濃さ (%)
uniform float uCellDensity; // 格子のセルの細かさ (%)。大きいほど花が小さく密
uniform float uCamPitch; // カメラの俯仰角 (度)
uniform float uCamRoll; // カメラのロール角 (度)
uniform float uFovWide; // 画角 (%)。大きいほど広角
uniform float uAimX; // 画面の中心の左右ずれ (%)
uniform float uAimY; // 画面の中心の上下ずれ (%)
uniform float uCamHeight; // カメラの高さ (%)。花の層から上下へ離れる
uniform float uCamSide; // カメラの横位置 (%)
uniform float uTrailGap; // 3 層の重ね描きの時間差 (%)。大きいほど残像が散る
uniform float uLayerBias; // 残像の重み。正で速く回る層、負で遅い層を強く
uniform float uStripeAmt; // 刃の縞模様が効く強さ (%)
uniform float uFacingShade; // 刃の向きによる陰影 (%)。正で縁が暗く、負で平坦
uniform float uHaze; // 奥の霞の色の乗り具合 (%)
uniform float uVignette; // 周辺の暗がり (%)
uniform vec3 uBladeColor; // 明るい面の色 (掛け算)
uniform vec3 uEmberColor; // 影側の熾火の色 (掛け算)
uniform vec3 uHazeColor; // 奥の霞の色

const float pi = 3.14159;
float T;   // = iTime * uSpeed

mat3 xrot(float t){ return mat3(1.0,0.0,0.0, 0.0,cos(t),-sin(t), 0.0,sin(t),cos(t)); }
mat3 yrot(float t){ return mat3(cos(t),0.0,-sin(t), 0.0,1.0,0.0, sin(t),0.0,cos(t)); }
mat3 zrot(float t){ return mat3(cos(t),-sin(t),0.0, sin(t),cos(t),0.0, 0.0,0.0,1.0); }

float btime = 1.0;
float bspeed = 10.0;

// 手続きノイズ(元シェーダの iChannel0 テクスチャの代替)
float hashT(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float texN(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hashT(i), hashT(i+vec2(1,0)), f.x),
               mix(hashT(i+vec2(0,1)), hashT(i+vec2(1,1)), f.x), f.y);
}

float map(vec3 pos){
    pos *= (uCellDensity / 100.0);
    float dir = 1.0;
    if(uStagger != 0.0){ pos.x += 0.5 * mod(floor(pos.z), 2.0) * (uStagger / 100.0); }
    vec3 id = floor(pos);
    pos.y += sin(T + id.x*10.0 + id.z*10.0) * (uBob / 100.0);
    pos = fract(pos) * 2.0 - 1.0;
    pos *= yrot(T*btime*4.0*dir);
    float s = length(pos.xz);
    float k = atan(pos.z, pos.x);
    float mr = 0.9 * (uBladeReach / 100.0);
    float lo = 0.8;
    if(uPetalDepth != 100.0){ lo = 1.0 - 0.2 * (uPetalDepth / 100.0); }
    float r = mix(lo, 1.0, 0.5 + 0.5 * sin(s/mr*dir*(bspeed * (uSpiralTight / 100.0)) + k*float(int(uPetals + 0.5))));
    float p = mr * r;
    float e = 1.0 - s/p;
    vec3 c = vec3(pos.x, clamp(pos.y, -0.02*(uBladeThick / 100.0)*e, 0.02*(uBladeThick / 100.0)*e), pos.z);
    return max(length(c-pos), s-p) / (uCellDensity / 100.0);   // 棒(中心の縦シリンダ s-0.1)を削除
}

vec3 normal(vec3 p){
    vec3 o = vec3(0.01, 0.0, 0.0);
    return normalize(vec3(map(p+o.xyy) - map(p-o.xyy),
                          map(p+o.yxy) - map(p-o.yxy),
                          map(p+o.yyx) - map(p-o.yyx)));
}

float trace(vec3 o, vec3 r){
    float t = 0.0;
    for (int i = 0; i < 16; ++i){
        vec3 p = o + r * t;
        float d = map(p);
        t += d * 0.5;
    }
    return t;
}

float pshade(vec3 p){
    p *= (uCellDensity / 100.0);
    if(uStagger != 0.0){ p.x += 0.5 * mod(floor(p.z), 2.0) * (uStagger / 100.0); }
    vec3 id = floor(p);
    p.y += sin(T + id.x*10.0 + id.z*10.0) * (uBob / 100.0);
    p = fract(p) * 2.0 - 1.0;
    p *= yrot(T*btime*4.0 + length(p.xz)*4.0);
    p += id;
    float ac = texN(vec2(p.y, p.z));
    float bc = texN(vec2(p.x, p.z));
    float cc = texN(vec2(p.x, p.y));
    float s = ((ac + bc + cc) / 3.0) * 2.0 - 1.0;
    return s;
}

vec4 surf(vec3 r, vec3 w, vec3 sn, float t){
    float prod = 0.55 + 0.45 * max(dot(sn,-r), 0.0);   // 刃の輪郭線(シルエットの暗縁)を除去
    if(uFacingShade > 0.0){ prod = mix(prod, max(dot(sn,-r), 0.0), uFacingShade / 100.0); }
    else if(uFacingShade < 0.0){ prod = mix(prod, 1.0, -uFacingShade / 100.0); }
    float off = 0.5 + 0.5 * sin(pshade(w)*pi*5.0*(uGrainCount / 100.0));
    float ao = map(w) * 20.0 * (uContactDark / 100.0);
    float fog = prod / (1.0 + t * t * (uFogDensity / 100.0) + off * (uStripeAmt / 100.0) + ao);
    return vec4(vec3(fog), off);
}

float gT;   // 1 本目の shade のレイ距離 (深度用)
vec3 shade(vec3 r, float time){
    r *= xrot(T + uCamPitch * 0.0174533) * zrot(time + uCamRoll * 0.0174533);
    vec3 o = vec3(0.0);
    o.z += time;
    if(uCamHeight != 0.0 || uCamSide != 0.0){ o.xy += vec2(uCamSide, uCamHeight) * 0.01; }
    float t = trace(o, r);
    gT = t;
    vec3 w = o + r * t;
    vec3 sn = normal(w);
    vec4 ac = surf(r, w, sn, t);
    vec3 from = vec3(0.8, 0.2, 0.1) * uEmberColor;
    vec3 to = vec3(1.0, 1.0, 1.0) * uBladeColor;
    float fx = 1.0 - ac.w;
    if(uEmber != 100.0){ fx = clamp(1.0 - ac.w * (uEmber / 100.0), 0.0, 1.0); }
    vec3 oc = ac.xyz * mix(from, to, fx);
    if(uHaze != 0.0){ oc += uHazeColor * (uHaze / 100.0) * 0.5 * (1.0 - 1.0 / (1.0 + t * t * 0.02)); }
    return oc;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    T = iTime * uSpeed;
    vec2 uv = fragCoord.xy / iResolution.xy;
    uv = uv * 2.0 - 1.0;
    uv.x *= iResolution.x / iResolution.y;
    uv *= (uFovWide / 100.0);
    uv += vec2(uAimX, uAimY) * 0.01;

    vec3 r = normalize(vec3(uv, 1.0 - dot(uv,uv) * 0.33 * (uLensBulge / 100.0)));

    btime = 2.0; bspeed = 10.0;
    vec3 sa = shade(r, T);
    vjDepth = 1.0 / (1.0 + gT * gT * (uFogDensity / 100.0)); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    float of = 0.01 * (uTrailGap / 100.0);
    btime = 4.0; bspeed = 20.0;
    vec3 sb = shade(r, T + of);
    btime = 6.0; bspeed = 20.0;
    vec3 sc = shade(r, T + of*2.0);

    vec3 f = sa * 0.2 + sb * 0.5 + sc * 0.3;
    if(uLayerBias != 0.0){ vec3 lw = vec3(0.2, 0.5, 0.3) + vec3(-0.2, 0.0, 0.2) * (uLayerBias / 100.0); f = sa * lw.x + sb * lw.y + sc * lw.z; }
    if(uVignette != 0.0){ f *= max(1.0 - (uVignette / 100.0) * 0.3 * dot(uv, uv), 0.0); }
    fragColor = vec4(f, 1.0);
}
`
}
,
{
  name: "SigInt Bands (4syfDV)",
  ch: ["","","",""],
  src: `// sigint (4syfDV) 改変 — 傍受信号風の横帯オシロスコープ。
//   改変: 各バンドの「高さ・横位置」を常に連続的に変化させ続ける(止まらず動く)。
//   帯内の信号もスクロール。各バンドは固有の位相/速度で伸縮・横移動する。
// @param uMorph 0.1..3 = 1.0    高さ・位置が変化し続ける速さ @desc 帯の高さ・位置が変化し続ける速さ
// @param uJitter 0..1 = 0.6     横移動の振幅 @desc 帯の横移動の振幅
// @param uSpeed 0..3 = 1.0      信号スクロール速度 @desc 信号スクロールの速さ。0 で流れが止まる
// @param uBandMinH 20..300 = 100 @desc 帯の最小の高さ (%)
// @param uBandMaxH 40..200 = 100 @desc 帯の最大の高さ (%)
// @param uBandCount 4..16 = 16 @desc 帯の数。減らすと最上段の帯が残りを埋める
// @param uFineStripe 40..250 = 100 @desc 細かい縞の周波数 (%)
// @param uCoarseWave 40..300 = 100 @desc 中域の波の周波数 (%)
// @param uCompositeShare 0..300 = 100 @desc 合成波になる帯の割合 (%)
// @param uBinThresh 20..250 = 100 @desc 2 値化の閾値 (%)。縞の白黒の比が変わる
// @param uBandSlant -100..100 = 0 @desc 帯内の縞の傾き (%)。符号で向きが変わる
// @param uBandGap 0..80 = 0 @desc 各帯の端に空ける黒い隙間 (帯の高さの %)
// @param uBandShuffle 0..60 = 0 @desc 帯ごとの縞の周波数・合成波の組み合わせを入れ替える
// @param uStripeEdge 20..300 = 100 @desc 縞をソリッドな白黒にする傾きのしきい値 (%)。小さいほど多くが白黒、大きいほど階調が残る
// @param uBinSoft 0..100 = 0 @desc 白黒の境のにじみ (%)
// @param uWaveShape -100..100 = 0 @desc 波形の曲がり (%)。正で暗部が広がり、負で明部が広がる
// @param uScrollSpread 0..100 = 0 @desc 帯ごとの流れる速さのばらつき (%)
// @param uBandTaper -100..100 = 0 @desc 帯の高さの傾斜 (%)。正で上ほど高く、負で下ほど高い
// @param uBandLine 0..8 = 0 @desc 帯の端に引く線の太さ (px)
// @param uMirrorX 0..100 = 0 @desc 左右対称にする度合い (%)
// @param uGrain 0..100 = 0 @desc 粒状ノイズの量 (%)
// @param uScanline 0..100 = 0 @desc 走査線の濃さ (%)
// @param uVignette 0..100 = 0 @desc 周辺の暗がり (%)
// @param uSoftTint color = #ffffff @desc なだらかな階調部分の色に掛けるティント
// @param uStripeTint color = #ffffff @desc ソリッドな縞の色に掛けるティント
// @param uOddBandTint color = #ffffff @desc 奇数番の帯の色に掛けるティント
// @param uBandLineColor color = #ffffff @desc 帯の端の線の色
uniform float uMorph; uniform float uJitter; uniform float uSpeed;
uniform float uBandMinH; // 帯の最小の高さ (%)
uniform float uBandMaxH; // 帯の最大の高さ (%)
uniform float uBandCount; // 帯の数。減らすと最上段の帯が残りを埋める
uniform float uFineStripe; // 細かい縞の周波数 (%)
uniform float uCoarseWave; // 中域の波の周波数 (%)
uniform float uCompositeShare; // 合成波になる帯の割合 (%)
uniform float uBinThresh; // 2 値化の閾値 (%)。縞の白黒の比
uniform float uBandSlant; // 帯内の縞の傾き (%)。符号で向きが変わる
uniform float uBandGap; // 帯の下に空ける黒い隙間 (帯の高さの %)
uniform float uBandShuffle; // 帯ごとの周波数・向きの組み合わせを入れ替える
uniform float uStripeEdge; // 縞をソリッドな白黒にする傾きのしきい値 (%)。小さいほど多くが白黒、大きいほど階調が残る
uniform float uBinSoft; // 白黒の境のにじみ (%)
uniform float uWaveShape; // 波形の曲がり (%)。正で暗部が広がり、負で明部が広がる
uniform float uScrollSpread; // 帯ごとの流れる速さのばらつき (%)
uniform float uBandTaper; // 帯の高さの傾斜 (%)。正で上ほど高く、負で下ほど高い
uniform float uBandLine; // 帯の下端に引く線の太さ (px)
uniform float uMirrorX; // 左右対称にする度合い (%)
uniform float uGrain; // 粒状ノイズの量 (%)
uniform float uScanline; // 走査線の濃さ (%)
uniform float uVignette; // 周辺の暗がり (%)
uniform vec3 uSoftTint; // なだらかな階調部分の色 (掛け算)
uniform vec3 uStripeTint; // ソリッドな縞の色 (掛け算)
uniform vec3 uOddBandTint; // 奇数番の帯の色 (掛け算)
uniform vec3 uBandLineColor; // 帯の下端の線の色

float hash11(float n){ return fract(sin(n*127.1)*43758.5453); }

// 帯 i の高さ (画面の高さ 0..1)。常に連続して伸縮する。3D 化 (Extrude Rock) でも同じ配置を使う
float sb_bandH(float fi){
    float mt   = iTime * uMorph;                                  // 高さ/位置の変化用
    float ph   = hash11(fi*3.1 + 0.5) * 6.2831;                   // バンド固有の位相
    float rate = 0.35 + 0.85 * hash11(fi*1.7 + 2.0);              // バンド固有の脈動速度
    float h = mix(0.03 * (uBandMinH / 100.0), 0.17 * (uBandMaxH / 100.0), 0.5 + 0.5*sin(mt*rate + ph)); // 高さが常に伸縮
    if(uBandTaper != 0.0){ h *= 1.0 + (uBandTaper * 0.008) * (fi / 15.0 * 2.0 - 1.0); }
    return h;
}
// 高さ y の所の帯 (番号・上端・高さ)。最後の帯は残りを埋める
void sb_band(float y, out float bandSeed, out float bandTop, out float bandH){
    float cum = 0.0; bandSeed = 0.0; bandTop = 0.0; bandH = 0.0;
    for(int i = 0; i < 16; i++){
        float fi = float(i);
        float h = sb_bandH(fi);
        if(y < cum + h || i >= int(uBandCount + 0.5) - 1){ bandSeed = fi; bandTop = cum; bandH = h; break; }
        cum += h;
    }
}
// 帯の中の波形 v (0..1。横位置 x だけで決まる。縞・合成波)
float sb_wave(vec2 uv, float bandSeed, float bandTop){
    float t  = iTime * 0.02 * uSpeed;   // 信号スクロール
    float mt = iTime * uMorph;
    // ---- 各バンドの横位置も常に連続移動 ----
    float ph2   = hash11(bandSeed*2.3 + 1.1) * 6.2831;
    float rate2 = 0.3 + 0.7 * hash11(bandSeed*4.7 + 3.0);
    float dir   = (hash11(bandSeed*5.9) < 0.5) ? 1.0 : -1.0;    // 各帯の流れる向き
    float xoff  = sin(mt*rate2 + ph2) * uJitter;                // 横位置が常にドリフト
    float sp = 1.0;
    if(uScrollSpread != 0.0){ sp = 1.0 + (uScrollSpread * 0.01) * (hash11(bandSeed * 7.7 + 1.3) * 2.0 - 1.0); }
    float x = uv.x + dir * t * sp + xoff;
    if(uBandSlant != 0.0){ x += (uv.y - bandTop) * uBandSlant * 0.01; }

    vec4 a = sin(x * vec4(350.13 * (uFineStripe / 100.0), 2.5 * (uCoarseWave / 100.0), 10.0 * (uCoarseWave / 100.0), 0.3));
    vec4 b = sin(x * vec4(150.3 * (uFineStripe / 100.0), 0.5 * (uCoarseWave / 100.0), 20.0 * (uCoarseWave / 100.0), 11.3));
    float sd = bandSeed + uBandShuffle;
    int fa = int(hash11(sd*11.0) * 4.0);                  // バンド固有の周波数
    int fb = int(hash11(sd*13.0) * 4.0);
    float k = a[fa];
    float j = b[fb];
    if(hash11(sd*17.0) < 0.3 * (uCompositeShare / 100.0)){                            // 一部の帯は合成波
        k = a.a + a.b - a.g + a.r;
        j = b.a + b.b - b.g * b.r;
    }
    float v = abs(k * j);
    if(uWaveShape != 0.0){ v = pow(v, exp2(-uWaveShape * 0.02)); }
    return v;
}
// 色: 帯の中の点 uv (左右対称の後)・画素 u・帯 (番号・上端・高さ) から
vec4 sb_color(vec2 uv, vec2 u, float bandSeed, float bandTop, float bandH){
    // 縞(高周波)だけ黒白2値化してソリッドに。なだらかなグラデ帯はそのまま残す。
    //   変化の速さは横方向の微分だけで見る。帯内では v は x にしか依存しないので値は同じだが、
    //   fwidth だと帯の境界で縦方向の微分が跳ね上がり、その 1 行だけ 2 値化されて黒い隙間になる。
    float v = sb_wave(uv, bandSeed, bandTop);
    float fw = abs(dFdx(v));
    float isStripe = smoothstep(0.03 * (uStripeEdge / 100.0), 0.12 * (uStripeEdge / 100.0), fw);
    float th = 0.3 * (uBinThresh / 100.0);
    float bin = step(th, v);
    if(uBinSoft != 0.0){ float e = uBinSoft * 0.006; bin = smoothstep(th - e, th + e, v); }
    vec4 O = vec4(mix(v, bin, isStripe));
    O.rgb *= uSoftTint + (uStripeTint - uSoftTint) * isStripe;
    if(mod(bandSeed, 2.0) > 0.5){ O.rgb *= uOddBandTint; }
    if(uScanline != 0.0){ O.rgb *= 1.0 - (uScanline / 100.0) * 0.6 * (0.5 + 0.5 * sin(u.y * 3.14159)); }
    if(uGrain != 0.0){ O.rgb += (hash11(dot(u, vec2(12.9898, 78.233)) + iTime) - 0.5) * (uGrain / 100.0) * 0.5; }
    if(uVignette != 0.0){ O.rgb *= max(1.0 - (uVignette / 100.0) * 0.8 * dot(uv - 0.5, uv - 0.5) * 2.0, 0.0); }
    if(uBandLine != 0.0){ float ed = (uv.y - bandTop) * iResolution.y; O.rgb = mix(O.rgb, uBandLineColor, 1.0 - smoothstep(uBandLine - 1.0, uBandLine, ed)); }
    if(uBandGap != 0.0 && uv.y > bandTop + bandH * (1.0 - uBandGap / 100.0)) O = vec4(0.0);
    return O;
}

void mainImage(out vec4 O, vec2 u){
    vec2 uv = u / iResolution.xy;
    if(uMirrorX != 0.0){ uv.x = mix(uv.x, 1.0 - abs(uv.x * 2.0 - 1.0), uMirrorX / 100.0); }
    // ---- 各バンドの高さを常に連続脈動させながら分割 ----
    float bandSeed, bandTop, bandH;
    sb_band(uv.y, bandSeed, bandTop, bandH);
    O = sb_color(uv, u, bandSeed, bandTop, bandH);
}
`
}
,
{
  name: "Cave at the Edge of the Universe (ttfBDH)",
  ch: ["","","",""],
  src: `// Shadertoy ttfBDH "Cave at the Edge of the Universe" by jarble — 単一パスそのまま移植。
//   iMouse 視点回転は除去(自動フライト固定)。marching 上限 1000→260 に短縮(ANGLE/TDR 対策)。
//   不透明(透過なし)。
// @param uCaveWidth 94..104 = 100 @desc 洞窟の断面の広さ (%)
// @param uWallCurve 94..112 = 100 @desc 壁の反りの強さ (%)
// @param uCaveOpen 85..115 = 100 @desc 空洞の開き具合 (%)
// @param uZStretch 88..108 = 100 @desc 奥行き方向の模様の周期 (%)
// @param uWarpScale 94..104 = 100 @desc 断面の歪みの大きさ (%)
// @param uCaveShift 50..130 = 100 @desc 洞窟の軸の横ずれ (%)。0 で中心
// @param uRockRelief 95..130 = 100 @desc 壁の凹凸の深さ (%)
// @param uSwell 50..175 = 100 @desc 空洞の膨らみ (%)
// @param uPhaseSpread 70..140 = 100 @desc 反復の初期位相のばらつき (%)
// @param uColorBand 50..200 = 100 @desc 壁の色の縞の細かさ (%)
// @param uAmbient 0..250 = 100 @desc 環境光の量 (%)
// @param uKeyLight 20..250 = 100 @desc 主光源の強さ (%)
// @param uColorPhase -20..60 = 0 @desc 壁の色縞の位相ずれ (%)
// @param uRim 0..200 = 0 @desc 縁の明るみ (%)。0 でなし
// @param uDepthFade 0..150 = 0 @desc 奥ほど暗くなる度合い (%)。0 でなし
// @param uVignette 0..150 = 0 @desc 周辺減光 (%)。0 でなし
// @param uWallTint color = #ffffff @desc 壁の色に掛けるティント
// @param uSpecTint color = #ffffff @desc ハイライトの色に掛けるティント
uniform float uCaveWidth;    // 洞窟の断面の広さ (%)
uniform float uWallCurve;    // 壁の反りの強さ (%)
uniform float uCaveOpen;     // 空洞の開き具合 (%)
uniform float uZStretch;     // 奥行き方向の模様の周期 (%)
uniform float uWarpScale;    // 断面の歪みの大きさ (%)
uniform float uCaveShift;    // 洞窟の軸の横ずれ (%)。0 で中心
uniform float uRockRelief;   // 壁の凹凸の深さ (%)
uniform float uSwell;        // 空洞の膨らみ (%)
uniform float uPhaseSpread;  // 反復の初期位相のばらつき (%)
uniform float uColorBand;    // 壁の色の縞の細かさ (%)
uniform float uAmbient;      // 環境光の量 (%)
uniform float uKeyLight;     // 主光源の強さ (%)
uniform float uColorPhase;   // 壁の色縞の位相ずれ (%)
uniform float uRim;          // 縁の明るみ (%)。0 でなし
uniform float uDepthFade;    // 奥ほど暗くなる度合い (%)。0 でなし
uniform float uVignette;     // 周辺減光 (%)。0 でなし
uniform vec3 uWallTint;      // 壁色の乗算ティント
uniform vec3 uSpecTint;      // ハイライト色の乗算ティント

#define rot(spin) mat2(cos(spin),sin(spin),-sin(spin),cos(spin))

const int MAX_MARCHING_STEPS = 260;
const float MIN_DIST = 0.0;
const float MAX_DIST = 10000.0;
const float EPSILON = 0.001;
#define ITERATIONS 20

const float scale = EPSILON*10.0;

float sceneSDF(vec3 p) {
    p /= 20.0;
    vec2 uv = p.xy - vec2(.5);
    float time = p.z * 2. + 15.+length(sin(uv/10.0));
    uv = sin(uv/(20.0+sin(uv.yx/20.0+time)))*3.0;
    float len = dot(uv, uv) * .3 - .4;
    vec3 z = sin(time + vec3(.23, .19, .17));
    for (int i = 0; i < ITERATIONS; i++) {
        z += cos(z.zxy + uv.yxy * float(i) * len);
    }
    float val = z.r * .06 + .3;
    val -= smoothstep(.1, -.3, len) * 1.5 + len * .3 - .4;
    return val;
}

vec3 rayDirection(float fieldOfView, vec2 size, vec2 fragCoord) {
    vec2 xy = fragCoord - size / 2.0;
    float z = size.y / tan(radians(fieldOfView) / 2.0);
    return normalize(vec3(xy, -z));
}

mat3 viewMatrix(vec3 eye, vec3 center, vec3 up) {
    vec3 f = normalize(center - eye);
    vec3 s = normalize(cross(f, up));
    vec3 u = cross(s, f);
    return mat3(s, u, -f);
}

float gShift, gZk, gWarp, gWidth, gCurve, gOpen, gRelief, gSwell;
vec3 gPhase;
float sceneSDFP(vec3 p) {
    p /= 20.0;
    vec2 uv = p.xy - vec2(gShift);
    float time = p.z * gZk + 15.+length(sin(uv/10.0));
    uv = sin(uv/(gWarp+sin(uv.yx/20.0+time)))*gWidth;
    float len = dot(uv, uv) * gCurve - gOpen;
    vec3 z = sin(time + gPhase);
    for (int i = 0; i < ITERATIONS; i++) {
        z += cos(z.zxy + uv.yxy * float(i) * len);
    }
    float val = z.r * gRelief + .3;
    val -= smoothstep(.1, -.3, len) * gSwell + len * .3 - .4;
    return val;
}


vec3 gPh;
float gCustom;   // 形に効く param が既定から外れているか (1 = param 版の距離関数でレイマーチ)
vec3 surface_colorW(vec3 p){
    p /= scale;
    p /= 200.0;
    if(gCustom < 0.5 && uColorBand == 100.0){ return sin(vec3(sceneSDF(p/5.0),sceneSDF(p*3.0),sceneSDF(p*2.0)) + gPh)/3.0+vec3(.3); }
    float cb = uColorBand / 100.0;
    if(gCustom < 0.5) return sin(vec3(sceneSDF(p/(5.0*cb)),sceneSDF(p*(3.0*cb)),sceneSDF(p*(2.0*cb))) + gPh)/3.0+vec3(.3);
    return sin(vec3(sceneSDFP(p/(5.0*cb)),sceneSDFP(p*(3.0*cb)),sceneSDFP(p*(2.0*cb))) + gPh)/3.0+vec3(.3);
}

float shortestDistanceToSurface(vec3 eye, vec3 marchingDirection, float start, float end) {
    float depth = start;
    if(gCustom < 0.5){
    for (int i = 0; i < MAX_MARCHING_STEPS; i++) {
        float dist = sceneSDF(eye + depth * marchingDirection);
        if (dist < EPSILON) return depth;
        depth += dist;
        if (depth >= end) return end;
    }
    return end;
    }
    for (int i = 0; i < MAX_MARCHING_STEPS; i++) {
        float dist = sceneSDFP(eye + depth * marchingDirection);
        if (dist < EPSILON) return depth;
        depth += dist;
        if (depth >= end) return end;
    }
    return end;
}

vec3 estimateNormal(vec3 p) {
    if(gCustom < 0.5){
    return normalize(vec3(
        sceneSDF(vec3(p.x + EPSILON, p.y, p.z)) - sceneSDF(vec3(p.x - EPSILON, p.y, p.z)),
        sceneSDF(vec3(p.x, p.y + EPSILON, p.z)) - sceneSDF(vec3(p.x, p.y - EPSILON, p.z)),
        sceneSDF(vec3(p.x, p.y, p.z  + EPSILON)) - sceneSDF(vec3(p.x, p.y, p.z - EPSILON))
    ));
    }
    return normalize(vec3(
        sceneSDFP(vec3(p.x + EPSILON, p.y, p.z)) - sceneSDFP(vec3(p.x - EPSILON, p.y, p.z)),
        sceneSDFP(vec3(p.x, p.y + EPSILON, p.z)) - sceneSDFP(vec3(p.x, p.y - EPSILON, p.z)),
        sceneSDFP(vec3(p.x, p.y, p.z  + EPSILON)) - sceneSDFP(vec3(p.x, p.y, p.z - EPSILON))
    ));
}

vec3 phongContribForLight(vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye, vec3 lightPos, vec3 lightIntensity) {
    lightPos = eye;
    vec3 N = estimateNormal(p);
    vec3 L = normalize(lightPos - p);
    vec3 V = normalize(eye - p);
    vec3 R = normalize(reflect(-L, N));
    float dotLN = dot(L, N);
    float dotRV = dot(R, V);
    if (dotLN < 0.0) return vec3(0.0);
    if (dotRV < 0.0) return lightIntensity * (k_d * dotLN);
    return lightIntensity * (k_d * dotLN + k_s * pow(dotRV, alpha));
}

vec3 phongIllumination(vec3 k_a, vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye) {
    const vec3 ambientLight = 0.5 * vec3(1.0);
    vec3 color = ambientLight * (uAmbient/100.0) * k_a;
    vec3 light1Pos = vec3(4.0, 2.0, 4.0);
    vec3 light1Intensity = vec3(0.8) * (uKeyLight/100.0);
    color += phongContribForLight(k_d, k_s, alpha, p, eye, light1Pos, light1Intensity);
    return color;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    gCustom = (uCaveShift != 100.0 || uZStretch != 100.0 || uWarpScale != 100.0 || uCaveWidth != 100.0 || uWallCurve != 100.0 || uCaveOpen != 100.0 || uPhaseSpread != 100.0 || uRockRelief != 100.0 || uSwell != 100.0) ? 1.0 : 0.0;
    gShift = .5 * (uCaveShift / 100.0); gZk = 2. * (uZStretch / 100.0); gWarp = 20.0 * (uWarpScale / 100.0); gWidth = 3.0 / (uCaveWidth / 100.0);
    gCurve = .3 * (uWallCurve / 100.0); gOpen = .4 * (uCaveOpen / 100.0); gPhase = vec3(.23, .19, .17) * (uPhaseSpread / 100.0);
    gRelief = .06 * (uRockRelief / 100.0); gSwell = 1.5 * (uSwell / 100.0);
    vec3 viewDir = rayDirection(45.0, iResolution.xy, fragCoord);
    float speed = 1.0;
    float t1 = iTime*speed;
    vec3 eye = vec3(-10.0-200.0,9.0-15.0,9.0*t1);
    mat3 viewToWorld = -viewMatrix(eye, vec3(0.0), vec3(0.0, 1.0, 0.0));
    gPh = vec3(uColorPhase / 20.0);
    vec3 worldDir = viewToWorld * viewDir;
    float dist = shortestDistanceToSurface(eye, worldDir, MIN_DIST, MAX_DIST);
    if (dist > MAX_DIST - EPSILON) { fragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    vjDepth = exp(-dist*0.005); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 p = eye + dist * worldDir;
    vec3 K_a = surface_colorW(p)*uWallTint;
    vec3 K_d = K_a;
    vec3 K_s = vec3(1.0)*uSpecTint;
    float shininess = 100.0;
    vec3 color = phongIllumination(K_a, K_d, K_s, shininess, p, eye);
    if(uRim != 0.0){ vec3 Nr = estimateNormal(p); color += K_a*pow(1.0 - max(dot(Nr, normalize(eye-p)), 0.0), 2.0)*(uRim/50.0); }
    if(uDepthFade != 0.0){ color *= 1.0/(1.0 + dist*uDepthFade*0.0004); }
    if(uVignette != 0.0){ vec2 vq = fragCoord/iResolution.xy - 0.5; color *= max(1.0 - uVignette/100.0*dot(vq,vq)*2.0, 0.0); }
    fragColor = vec4(color, 1.0);
}`
}
,
{
  name: "Wierd Moving Voronoi (WsX3zS)",
  ch: ["","","",""],
  src: `// Shadertoy WsX3zS "Wierd Moving Voronoi Thing" by ritobanrc — 単一パスそのまま移植。
// @param uPointCount 3..10 = 10 @desc 点の数
// @param uPointSpread 20..200 = 100 @desc 点が散らばる範囲 (%)。小さいと中央に集まる
// @param uStretch 40..250 = 100 @desc 横方向の距離の伸縮 (%)。セルが縦長・横長になる
// @param uManhattan 0..100 = 0 @desc 距離の測り方を円から菱形へ寄せる度合い (%)
// @param uFalloff 30..400 = 100 @desc 中心から離れたときの落ち方の鋭さ (%)
// @param uEdgeLine 0..300 = 0 @desc セルの境界線の強さ (%)
// @param uContourRings 0..60 = 0 @desc 点を囲む等高線の本数
// @param uOrbit -300..300 = 0 @desc 点が中心まわりに回る量 (%)。点ごとにずれる
// @param uTile 100..400 = 100 @desc 画面を繰り返す数 (%)
// @param uSeedDot 0..300 = 0 @desc 点の位置に抜ける黒い芯の大きさ (%)
// @param uCenterX -100..100 = 0 @desc 模様全体の横ずれ (%)
// @param uCenterY -100..100 = 0 @desc 模様全体の縦ずれ (%)
// @param uRotate -180..180 = 0 @desc 模様全体の回転 (度)
// @param uMirrorFold 0..100 = 0 @desc 左右の折り返しの度合い (%)。100 で左右対称
// @param uSquare 0..100 = 0 @desc 距離の測り方を円から正方形へ寄せる度合い (%)。セルが角ばる
// @param uCellWeight 0..100 = 0 @desc 点ごとの勢力のばらつき (%)。大きいセルと小さいセルが混ざる
// @param uWobble 0..100 = 0 @desc 点の細かい揺れの大きさ (%)
// @param uTerrace 0..16 = 0 @desc 明るさを段々にする段数。0 で連続
// @param uSeedGlow 0..300 = 0 @desc 点の位置に灯る光の大きさ (%)
// @param uCellTint 0..100 = 0 @desc セルごとに違う色が乗る量 (%)
// @param uVignette 0..100 = 0 @desc 画面周辺の減光 (%)
// @param uGrain 0..100 = 0 @desc 粒状ノイズの量 (%)
// @param uCoreColor color = #ffffff @desc セルの中身の色に掛けるティント。白で無変化
// @param uEdgeColor color = #ffffff @desc 境界線の色に掛けるティント。白で無変化
// @param uSeedColor color = #ffffff @desc 点の光の色に掛けるティント。白で無変化
uniform float uPointCount; // 点の数
uniform float uPointSpread; // 点が散らばる範囲 (%)。小さいと中央に集まる
uniform float uStretch;    // 横方向の距離の伸縮 (%)。セルが縦長/横長になる
uniform float uManhattan;  // 距離の測り方を円から菱形へ (%)
uniform float uFalloff;    // 中心から離れたときの落ち方の鋭さ (%)
uniform float uEdgeLine;   // セルの境界線の強さ (%)
uniform float uContourRings; // 点を囲む等高線の本数
uniform float uOrbit;      // 点が中心まわりに回る量 (%)。点ごとにずれる
uniform float uTile;       // 画面を繰り返す数 (%)
uniform float uSeedDot;    // 点の位置に抜ける黒い芯の大きさ (%)
uniform float uCenterX;    // 模様全体の横ずれ (%)
uniform float uCenterY;    // 模様全体の縦ずれ (%)
uniform float uRotate;     // 模様全体の回転 (度)
uniform float uMirrorFold; // 左右の折り返しの度合い (%)。100 で左右対称
uniform float uSquare;     // 距離の測り方を円から正方形へ (%)。セルが角ばる
uniform float uCellWeight; // 点ごとの勢力のばらつき (%)。大きいセルと小さいセルが混ざる
uniform float uWobble;     // 点の細かい揺れの大きさ (%)
uniform float uTerrace;    // 明るさを段々にする段数。0 で連続
uniform float uSeedGlow;   // 点の位置に灯る光の大きさ (%)
uniform float uCellTint;   // セルごとに違う色が乗る量 (%)
uniform float uVignette;   // 画面周辺の減光 (%)
uniform float uGrain;      // 粒状ノイズの量 (%)
uniform vec3 uCoreColor;   // セルの中身の色のティント (掛け算)。白で無変化
uniform vec3 uEdgeColor;   // 境界線の色のティント (掛け算)。白で無変化
uniform vec3 uSeedColor;   // 点の光の色のティント (掛け算)。白で無変化
//   iChannel0 は原作でも未使用。不透明(透過なし)。

float random (in vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
}

float noise (in vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));
    vec2 u = f*f*(3.0-2.0*f);
    return mix(a, b, u.x) + (c - a)* u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    vec2 uv = fragCoord/iResolution.xy;
    if(uCenterX != 0.0){ uv.x -= uCenterX*0.005; }
    if(uCenterY != 0.0){ uv.y -= uCenterY*0.005; }
    if(uRotate != 0.0){ float ra = uRotate*0.0174533; vec2 rc = uv - 0.5; uv = 0.5 + vec2(rc.x*cos(ra) - rc.y*sin(ra), rc.x*sin(ra) + rc.y*cos(ra)); }
    if(uMirrorFold != 0.0){ uv.x = mix(uv.x, 0.5 - abs(uv.x - 0.5), uMirrorFold/100.0); }
    if(uTile != 100.0){ uv = fract(uv*(uTile/100.0)); }
    float min_dist = max(iResolution.x, iResolution.y);
    float d1 = 1e3;
    float d2 = 1e3;
    float nid = 0.0;
    for (float n = 0.0; n < 10.0; n++) {
        if (n >= floor(uPointCount + 0.5)) break;
        vec2 point = vec2(noise(vec2(n, sin(iTime))), noise(vec2(cos(iTime), n)));
        if(uPointSpread != 100.0){ point = 0.5 + (point - 0.5)*(uPointSpread/100.0); }
        if(uOrbit != 0.0){
            float oa = uOrbit*0.01*(n + 1.0);
            vec2 oc = point - 0.5;
            point = 0.5 + vec2(oc.x*cos(oa) - oc.y*sin(oa), oc.x*sin(oa) + oc.y*cos(oa));
        }
        if(uWobble != 0.0){ point += uWobble/100.0*0.15*vec2(sin(iTime*1.7 + n*2.1), cos(iTime*1.3 + n*1.7)); }
        vec2 diff = uv - point;
        diff.x *= uStretch/100.0;
        float dl = length(diff);
        if(uManhattan != 0.0){ dl = mix(dl, abs(diff.x) + abs(diff.y), uManhattan/100.0); }
        if(uSquare != 0.0){ dl = mix(dl, max(abs(diff.x), abs(diff.y)), uSquare/100.0); }
        if(uCellWeight != 0.0){ dl *= 1.0 + uCellWeight/100.0*(random(vec2(n, 3.7)) - 0.5)*0.8; }
        if(dl < d1){ nid = n; d2 = d1; d1 = dl; } else if(dl < d2){ d2 = dl; }
        min_dist = min(dl, min_dist);
    }
    min_dist = 1.0-min_dist;
    if(uFalloff != 100.0){ min_dist = pow(max(min_dist, 0.0), 2.0*(uFalloff/100.0)); } else { min_dist = min_dist * min_dist; }
    if(uTerrace != 0.0){ float tn = max(uTerrace, 2.0); min_dist = floor(min_dist*tn)/tn; }
    vjDepth = clamp(min_dist, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 col = vec3(min_dist);
    if(uCoreColor != vec3(1.0)){ col *= uCoreColor; }
    if(uCellTint != 0.0){
        vec3 hc = 0.5 + 0.5*cos(6.2831853*(random(vec2(nid, 1.9)) + vec3(0.0, 0.33, 0.67)));
        col *= mix(vec3(1.0), hc, uCellTint/100.0);
    }
    if(uContourRings != 0.0){ col *= 0.55 + 0.45*cos(d1*uContourRings*6.2831853); }
    if(uEdgeLine != 0.0){ col += vec3(1.0 - smoothstep(0.0, 0.03, d2 - d1))*(uEdgeLine/100.0)*uEdgeColor; }
    if(uSeedDot != 0.0){ col *= smoothstep(0.0, 0.003 + uSeedDot*0.0005, d1); }
    if(uSeedGlow != 0.0){ col += vec3(1.0 - smoothstep(0.0, 0.002 + uSeedGlow*0.0004, d1))*uSeedColor; }
    if(uVignette != 0.0){ col *= 1.0 - uVignette/100.0*0.8*smoothstep(0.25, 0.75, length(fragCoord/iResolution.xy - 0.5)); }
    if(uGrain != 0.0){ col += (random(fragCoord + iTime) - 0.5)*uGrain/100.0*0.25; }
    fragColor = vec4(col, 1.0);   // 不透明(透過なし)
}`
}
,
{
  name: "Klaksrotate (MljyDt)",
  ch: ["","","",""],
  src: `// Shadertoy MljyDt "Klaksrotate" by mbixo (Aiekick fork) — 単一パス移植。
//   原作の iChannel0 テクスチャ(法線ハイト用 bump)は手続きノイズに置換。iMouse は除去。
//   ヒット部のみ不透明、背景は alpha=0 → Slot B で透過。
// @param uBodyScale 97..112 = 100 @desc 立体全体の大きさ (%)。フラクタルの形そのものが変わる
// @param uJuliaSkew 92..115 = 100 @desc フラクタルの定数 c の縦横比 (%)。形が歪む
// @param uCubicMul 94..106 = 100 @desc 反復式の 3 乗項の係数 (%)。腕の出方が変わる
// @param uCamDist 97..130 = 100 @desc カメラまでの距離 (%)
// @param uCamHeight 0..110 = 100 @desc カメラの上下の振れ幅 (%)
// @param uBumpNoise 0..300 = 100 @desc 表面のざらつきの深さ (%)。内部の透け光の陰影に出る
// @param uRimSharp 30..300 = 100 @desc 縁の光の鋭さ (%)。大きいほど細い
// @param uSpecSharp 30..300 = 100 @desc ハイライトの鋭さ (%)
// @param uSssMix 70..125 = 100 @desc 表面の反射と内部の透け色の混ぜ具合 (%)。大きいほど表面寄り
// @param uLightOrbit 20..250 = 100 @desc ライトの回る半径 (%)
// @param uCamAzimuth -180..180 = 0 @desc カメラの回り込みの基準角 (度)。見る面が変わる
// @param uAimX -100..100 = 0 @desc 注視点の左右 (%)。立体が画面の左右へずれる
// @param uAimY -100..100 = 0 @desc 注視点の上下 (%)。立体が画面の上下へずれる
// @param uLensZoom 50..160 = 100 @desc レンズの倍率 (%)。上げると望遠
// @param uCamRoll -90..90 = 0 @desc カメラのロール (度)。画面が傾く
// @param uBumpFreq 40..250 = 100 @desc 表面のざらつきの細かさ (%)
// @param uDiffGain 0..250 = 100 @desc 拡散光の強さ (%)
// @param uRimGain 0..300 = 100 @desc 縁の光の強さ (%)
// @param uSssGain 0..250 = 100 @desc 内部の透け光の強さ (%)
// @param uSssDepth 50..200 = 100 @desc 透け感を測る深さ (%)
// @param uLightPhase -180..180 = 0 @desc ライトの回る位相のずれ (度)。カメラとの位置関係が変わる
// @param uCoreTint color = #ffffff @desc 内部の透け色に掛けるティント
// @param uSurfTint color = #ffffff @desc 表面の反射色に掛けるティント
uniform float uSlotIsA;
uniform float uBodyScale;  // 立体全体の大きさ (%)。フラクタルの形そのものが変わる
uniform float uJuliaSkew;  // フラクタルの定数 c の縦横比 (%)。形が歪む
uniform float uCubicMul;   // 反復式の 3 乗項の係数 (%)。腕の出方が変わる
uniform float uCamDist;    // カメラまでの距離 (%)
uniform float uCamHeight;  // カメラの上下の振れ幅 (%)
uniform float uBumpNoise;  // 表面のざらつきの深さ (%)。0 で滑らか
uniform float uRimSharp;   // 縁の光の鋭さ (%)。大きいほど細い
uniform float uSpecSharp;  // ハイライトの鋭さ (%)
uniform float uSssMix;     // 内部の透け感の混ざり (%)
uniform float uLightOrbit; // ライトの回る半径 (%)
uniform float uCamAzimuth; // カメラの回り込みの基準角 (度)。見る面が変わる
uniform float uAimX; // 注視点の左右 (%)。立体が画面の左右へずれる
uniform float uAimY; // 注視点の上下 (%)。立体が画面の上下へずれる
uniform float uLensZoom; // レンズの倍率 (%)。上げると望遠
uniform float uCamRoll; // カメラのロール (度)。画面が傾く
uniform float uBumpFreq; // 表面のざらつきの細かさ (%)
uniform float uDiffGain; // 拡散光の強さ (%)
uniform float uRimGain; // 縁の光の強さ (%)
uniform float uSssGain; // 内部の透け光の強さ (%)
uniform float uSssDepth; // 透け感を測る深さ (%)
uniform float uLightPhase; // ライトの回る位相のずれ (度)。カメラとの位置関係が変わる
uniform vec3 uCoreTint; // 内部の透け色の色味 (掛け算のティント)
uniform vec3 uSurfTint; // 表面の反射色の色味 (掛け算のティント)

vec3 mat = vec3(1.0, 1.26, 3.0);

float h31(vec3 p){ p = fract(p*0.1031); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h31(i+vec3(0,0,0)), h31(i+vec3(1,0,0)), f.x),
                   mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x),
                   mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z);
}

float fractus(vec3 p){
    vec2 z = p.xz;
    vec2 c = vec2(1.0,-1.0*(uJuliaSkew/100.0)) * p.y;
    float k = 1., h = 2.0;
    const float iter = 3.0;
    for (float i=0.;i<iter;i++){
        h *= 4.*k;
        k = dot(z,z);
        if(k > 4.) break;
        z = vec2(z.x * z.x - z.y * z.y, (3.*(uCubicMul/100.0)) * z.x * z.y) + c;
    }
    return sqrt(k/h)*log(k);
}

vec4 df(vec3 p){
    p *= 0.3*(uBodyScale/100.0);
    float fr = fractus(p)*1.5;
    return vec4(fr, vec3(step(fr, 1.54)));
}

vec4 dfH(vec3 p){
    p *= 0.3*(uBodyScale/100.0);
    float fr = fractus(p)*1.5;
    fr -= vnoise(p*(5.0*(uBumpFreq/100.0)))*(.2*(uBumpNoise/100.0));
    return vec4(fr, vec3(step(fr, 3.54)));
}

vec3 nor( vec3 p , vec3 e){
    return normalize(vec3(
        df(p+e.xyy).x - df(p-e.xyy).x,
        df(p+e.yxy).x - df(p-e.yxy).x,
        df(p+e.yyx).x - df(p-e.yyx).x ));
}

vec3 norH( vec3 p , vec3 e){
    return normalize(vec3(
        dfH(p+e.xyy).x - dfH(p-e.xyy).x,
        dfH(p+e.yxy).x - dfH(p-e.yxy).x,
        dfH(p+e.yyx).x - dfH(p-e.yyx).x ));
}

float SubDensity(vec3 p, float s){
    vec3 n = norH(p,vec3( 0.03, 0, 1));
    return df(p - n * s).x/s;
}

vec2 shade(vec3 ro, vec3 rd, float d, vec3 lp, float li){
    vec3 p = ro + rd * d;
    vec3 ld = normalize(lp-p);
    vec3 n = nor(p, vec3( 0.001, 0, 0));
    vec3 refl = reflect(rd,n);
    float amb = 0.132;
    float diff = clamp( dot( n, ld ), 0.0, 1.0 );
    float fre = pow( clamp( 1. + dot(n,rd),0.0,1.0), 4.*(uRimSharp/100.0) );
    float spe = pow(clamp( dot( refl, ld ), 0.0, 1.0 ),16.*(uSpecSharp/100.0));
    float sss = 1. - SubDensity(p, uSssDepth/100.0);
    return vec2(
        (diff*(uDiffGain/100.0) + fre*(uRimGain/100.0) + spe) * amb * li,
        (diff*(uDiffGain/100.0) + fre*(uRimGain/100.0) + sss*(uSssGain/100.0)) * amb * li + spe
    );
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    vec2 si = iResolution.xy;
    float time = iTime * 0.5;
    float cam_e = iTime * 0.2;
    float cam_d = 5.128*(uCamDist/100.0);
    vec3 cu = vec3(0,1,0);
    if(uCamRoll != 0.0){ float cr = uCamRoll*0.0174532925; cu = vec3(sin(cr),cos(cr),0.0); }
    vec3 cv = vec3(uAimX/50.0,uAimY/50.0,0);
    float camT = time + uCamAzimuth*0.0174532925;
    float lph = uLightPhase*0.0174532925;
    vec3 col = vec3(0.);
    vec3 ro = vec3(-sin(camT), sin(cam_e)*(uCamHeight/100.0), cos(camT))*cam_d;
    vec3 lpi = vec3(-sin(time*2.+lph), sin(cam_e), cos(time*2.+lph))*(2.*(uLightOrbit/100.0));
    vec3 rov = normalize(cv-ro);
    vec3 u = normalize(cross(cu,rov));
    vec3 v = cross(rov,u);
    vec2 uv = (fragCoord*2.-si)/si.y;
    vec3 rd = normalize(rov*(uLensZoom/100.0) + uv.x*u + uv.y*v);
    float md = 20.;
    float s = 1.;
    float d = 0.;
    for(int i=0;i<250;i++){
        if (s<0.25*log(d*d/s/1e5)||s>md) break;
        s = df(ro+rd*d).x;
        d += s * 0.5;
    }
    float hit = 0.0;
    if (d<md){
        vec3 p = ro + rd * d;
        col = mix(
            shade(p, rd, 1., lpi, 5.).y * mat * uCoreTint,
            shade(ro, rd, d, ro, 1.).x * (mat+0.5) * uSurfTint,
        0.8*(uSssMix/100.0));
        hit = 1.0;
        vjDepth = clamp(1.0 - (d - (length(ro) - 2.0)) / 4.0, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    }
    fragColor = vec4(col, mix(hit, 1.0, uSlotIsA));
}`
}
,
{
  name: "Smoked Cherry (4cBcz1)",
  ch: ["","","",""],
  src: `// Shadertoy 4cBcz1 "Smoked cherry" by julienledortz — 単一パス移植。
//   原作の iChannel0 立方体テクスチャ(texCube)は手続き triplanar ノイズに置換。iMouse 除去。
//   march 上限 2048→520 に短縮(ANGLE/TDR 対策)。ヒット部のみ不透明、背景は Slot B で透過。
// @param uCylRadius 60..200 = 100 @desc 筒の半径 (%)
// @param uWarpAmp 60..150 = 100 @desc 筒をくねらせる波の振れ幅 (%)
// @param uWarpFreq 60..160 = 100 @desc くねりの細かさ (%)。上げると曲がりが密になる
// @param uTubeAspect 70..170 = 100 @desc 筒の断面の縦横比 (%)。100 で円
// @param uTubeSquare 0..100 = 0 @desc 断面の角張り (%)。0 で円、上げると四角へ
// @param uTubeTwist -120..120 = 0 @desc 高さに応じた筒のねじれ (%)。0 でなし
// @param uShellThick 0..60 = 0 @desc 中空の殻の厚み (%)。0 で中身の詰まった筒
// @param uRim 0..300 = 100 @desc 縁の光の強さ (%)
// @param uWarpPhase -300..300 = 0 @desc くねりの位相のずれ (%)。形を切り替える (時間とは無関係)
// @param uWarpPasses 2..4 = 4 @desc くねりを重ねる段数 (2〜4)
// @param uCamDist 50..200 = 100 @desc カメラの距離 (%)。小さいほど寄る
// @param uCamAngle -180..180 = 0 @desc カメラの回り込み角 (度)
// @param uCamHeight -100..100 = 0 @desc カメラの高さ (%)
// @param uFocal 50..200 = 100 @desc 焦点距離 (%)。大きいほど望遠
// @param uCamRoll -180..180 = 0 @desc カメラのロール角 (度)
// @param uAimX -100..100 = 0 @desc 注視点の左右ずれ (%)
// @param uAimY -100..100 = 0 @desc 注視点の上下ずれ (%)
// @param uTexScale 30..300 = 100 @desc 表面のノイズ模様の大きさ (%)。大きいほど細かい
// @param uSmokeAmt 50..120 = 100 @desc 表面のかすれ模様の濃さ (%)
// @param uRedLight 0..300 = 100 @desc 照明の赤の成分 (%)。上げると水色から白・赤みへ
// @param uTopLight 40..130 = 100 @desc 上向きの面への光の偏り (%)
// @param uSkyGradient 0..100 = 0 @desc 背景を下ほど暗くするグラデーション (%)
// @param uVignette 0..100 = 0 @desc 周辺の暗がり (%)
// @param uBaseColor color = #ffffff @desc 筒の地の色に掛けるティント
// @param uLightColor color = #ffffff @desc 照明の色に掛けるティント
// @param uRimColor color = #ffffff @desc 縁の光の色に掛けるティント
// @param uSpecColor color = #ffffff @desc ハイライトの色に掛けるティント
// @param uSkyColor color = #ffffff @desc 背景の色に掛けるティント
uniform float uSlotIsA;
uniform float uWarpPhase; // くねりの位相のずれ (%)。形を切り替える (時間とは無関係)
uniform float uWarpPasses; // くねりを重ねる段数。既定 4
uniform float uCylRadius; // 筒の半径 (%)
uniform float uWarpAmp; // 筒をくねらせる波の振れ幅 (%)
uniform float uWarpFreq; // くねりの細かさ (%)。上げると曲がりが密になる
uniform float uTubeAspect; // 筒の断面の縦横比 (%)。100 で円
uniform float uTubeSquare; // 断面の角張り (%)。0 で円 / 上げると四角へ
uniform float uTubeTwist; // 高さに応じた筒のねじれ (%)。0 でなし
uniform float uShellThick; // 中空の殻の厚み (%)。0 で中身の詰まった筒
uniform float uRim; // 縁の光の強さ (%)
uniform float uCamDist; // カメラの距離 (%)。小さいほど寄る
uniform float uCamAngle; // カメラの回り込み角 (度)
uniform float uCamHeight; // カメラの高さ (%)
uniform float uFocal; // 焦点距離 (%)。大きいほど望遠
uniform float uCamRoll; // カメラのロール角 (度)
uniform float uAimX; // 注視点の左右ずれ (%)
uniform float uAimY; // 注視点の上下ずれ (%)
uniform float uTexScale; // 表面のノイズ模様の大きさ (%)。大きいほど細かい
uniform float uSmokeAmt; // 表面のかすれ模様の濃さ (%)
uniform float uRedLight; // 照明の赤の成分 (%)。上げると水色から白・赤みへ
uniform float uTopLight; // 上向きの面への光の偏り (%)
uniform float uSkyGradient; // 背景の上下グラデーション (%)
uniform float uVignette; // 周辺の暗がり (%)
uniform vec3 uBaseColor; // 筒の地の色 (掛け算)
uniform vec3 uLightColor; // 照明の色 (掛け算)
uniform vec3 uRimColor; // 縁の光の色 (掛け算)
uniform vec3 uSpecColor; // ハイライトの色 (掛け算)
uniform vec3 uSkyColor; // 背景の色 (掛け算)

float h31(vec3 p){ p = fract(p*0.1031); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h31(i+vec3(0,0,0)), h31(i+vec3(1,0,0)), f.x),
                   mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x),
                   mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z);
}

// 原作 texCube(サンプラ立方投影)を手続きノイズで代替
vec4 texCubeP( in vec3 p, in vec3 n, in float k ){
    float x = vnoise(vec3(p.yz*3.0, 1.7));
    float y = vnoise(vec3(p.zx*3.0, 5.3));
    float z = vnoise(vec3(p.xy*3.0, 9.1));
    vec3 w = pow( abs(n), vec3(k) );
    float v = (x*w.x + y*w.y + z*w.z) / (w.x+w.y+w.z);
    return vec4(vec3(v), 1.0);
}

vec4 map_d( vec3 p ){
    p.x += 0.5*sin( 3.0*p.y + iTime*0.1 );
    p.y += 0.5*sin( 3.0*p.z + iTime*0.1 );
    p.z += 0.5*sin( 3.0*p.x + iTime*0.1 );
    p.x += 0.5*sin( 3.0*p.y + iTime*0.3 );
    p.y += 0.5*sin( 3.0*p.z + iTime*0.3 );
    p.z += 0.5*sin( 3.0*p.x + iTime*0.3 );
    p.x += 0.5*sin( 3.0*p.y + iTime*0.2 );
    p.y += 0.5*sin( 3.0*p.z + iTime*0.2 );
    p.z += 0.5*sin( 3.0*p.x + iTime*0.2 );
    p.x += 0.5*sin( 3.0*p.y + iTime*0.1 );
    p.y += 0.5*sin( 3.0*p.z + iTime*0.1 );
    p.z += 0.5*sin( 3.0*p.x + iTime*0.1 );
    float d1 = length(p.xz) - 1.0;
    d1 *= 0.01;
    return vec4( d1, p );
}

bool gCustom; bool gShape; float gRad, gTwist, gAspect, gSquare, gShell;
float gWa, gWa2, gWa3, gWa4, gWf, gT1, gT2, gT3, gT4;
// くねり・太さだけの param 用 (断面の形の計算を含めない = 軽い)
vec4 map_w( vec3 p ){
    p.x += gWa*sin( gWf*p.y + gT1 );
    p.y += gWa*sin( gWf*p.z + gT1 );
    p.z += gWa*sin( gWf*p.x + gT1 );
    p.x += gWa2*sin( gWf*p.y + gT2 );
    p.y += gWa2*sin( gWf*p.z + gT2 );
    p.z += gWa2*sin( gWf*p.x + gT2 );
    p.x += gWa3*sin( gWf*p.y + gT3 );
    p.y += gWa3*sin( gWf*p.z + gT3 );
    p.z += gWa3*sin( gWf*p.x + gT3 );
    p.x += gWa4*sin( gWf*p.y + gT4 );
    p.y += gWa4*sin( gWf*p.z + gT4 );
    p.z += gWa4*sin( gWf*p.x + gT4 );
    float d1 = length(p.xz) - gRad;
    d1 *= 0.01;
    return vec4( d1, p );
}
// 断面の形 (ねじれ・縦横比・角張り・殻) も変える param 用
vec4 map( vec3 p ){
    if(gTwist != 0.0){ float ta = p.y * gTwist; float ca = cos(ta), sa = sin(ta); p.xz = mat2(ca, -sa, sa, ca) * p.xz; }
    p.x += gWa*sin( gWf*p.y + gT1 );
    p.y += gWa*sin( gWf*p.z + gT1 );
    p.z += gWa*sin( gWf*p.x + gT1 );
    p.x += gWa2*sin( gWf*p.y + gT2 );
    p.y += gWa2*sin( gWf*p.z + gT2 );
    p.z += gWa2*sin( gWf*p.x + gT2 );
    p.x += gWa3*sin( gWf*p.y + gT3 );
    p.y += gWa3*sin( gWf*p.z + gT3 );
    p.z += gWa3*sin( gWf*p.x + gT3 );
    p.x += gWa4*sin( gWf*p.y + gT4 );
    p.y += gWa4*sin( gWf*p.z + gT4 );
    p.z += gWa4*sin( gWf*p.x + gT4 );
    // 断面: 縦横比 → 円と四角 (チェビシェフ距離) の混ぜ → 殻。pow を使わない軽い式
    vec2 pq = p.xz * vec2(1.0, gAspect);
    float d1 = mix(length(pq), max(abs(pq.x), abs(pq.y)), gSquare) - gRad;
    d1 = (gShell > 0.0) ? abs(d1) - gShell : d1;
    d1 *= 0.01;
    return vec4( d1, p );
}

vec4 intersect( in vec3 ro, in vec3 rd, in float maxd ){
    vec3 res = vec3(-1.0);
    float precis = 0.0001;
    float t = 1.0;
    if(!gCustom){
    for( int i=0; i<520; i++ ){
        vec4 tmp = map_d( ro+rd*t );
        res = tmp.yzw;
        float h = tmp.x;
        if( h<precis || t>maxd ) break;
        t += h;
    }
    return vec4( t, res );
    }
    if(!gShape){
    for( int i=0; i<520; i++ ){
        vec4 tmp = map_w( ro+rd*t );
        res = tmp.yzw;
        float h = tmp.x;
        if( h<precis || t>maxd ) break;
        t += h;
    }
    return vec4( t, res );
    }
    for( int i=0; i<520; i++ ){
        vec4 tmp = map( ro+rd*t );
        res = tmp.yzw;
        float h = tmp.x;
        if( h<precis || t>maxd ) break;
        t += h;
    }
    return vec4( t, res );
}

vec4 mapS( vec3 p ){ if(!gCustom) return map_d(p); if(!gShape) return map_w(p); return map(p); }
vec3 calcNormal( in vec3 pos ){
    vec2 e = vec2(1.0,-1.0)*0.001;
    return normalize( e.xyy*mapS( pos + e.xyy ).x +
                      e.yyx*mapS( pos + e.yyx ).x +
                      e.yxy*mapS( pos + e.yxy ).x +
                      e.xxx*mapS( pos + e.xxx ).x );
}

float calcOcc( in vec3 pos, in vec3 nor ){
    const float h = 0.2;
    float ao = 0.0;
    for( int i=0; i<8; i++ ){
        vec3 dir = sin( float(i)*vec3(1.0,5.13,10.71)+vec3(0.0,0.5,0.0) );
        dir *= sign(dot(dir,nor));
        float d = mapS( pos + h*dir ).x;
        ao += max(0.0,h-d*2.0);
    }
    return clamp( 4.0 - 2.5*ao, 0.0, 1.0 );
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    float wp = uWarpPhase/100.0;
    gShape = (uTubeTwist != 0.0 || uTubeAspect != 100.0 || uTubeSquare != 0.0 || uShellThick != 0.0);
    gRad = 1.0*(uCylRadius/100.0);
    gTwist = uTubeTwist/100.0; gAspect = uTubeAspect/100.0; gSquare = uTubeSquare/100.0; gShell = uShellThick/100.0*0.3;
    gCustom = gShape || uCylRadius != 100.0 || uWarpAmp != 100.0 || uWarpFreq != 100.0 || uWarpPhase != 0.0 || uWarpPasses != 4.0;
    gWa = 0.5*(uWarpAmp/100.0); gWf = 3.0*(uWarpFreq/100.0);
    gWa2 = gWa;
    gWa3 = (uWarpPasses > 2.5) ? gWa : 0.0;
    gWa4 = (uWarpPasses > 3.5) ? gWa : 0.0;
    gT1 = iTime*0.1 + wp; gT2 = iTime*0.3 + wp; gT3 = iTime*0.2 + wp; gT4 = iTime*0.1 + wp;
    vec2 q = fragCoord.xy / iResolution.xy;
    vec2 p = -1.0 + 2.0 * q;
    p.x *= iResolution.x / iResolution.y;

    if(uCamRoll != 0.0){ float cr = radians(uCamRoll); p = mat2(cos(cr), -sin(cr), sin(cr), cos(cr)) * p; }
    float an = 0.1 * iTime - 25.0 + uCamAngle * 0.0174533;
    vec3 ro = vec3(4.5 * (uCamDist / 100.0) * sin(an), uCamHeight * 0.05, 4.5 * (uCamDist / 100.0) * cos(an));
    vec3 ta = vec3(1.0, 1.0, 0.0) + vec3(uAimX, uAimY, 0.0) * 0.02;
    vec3 ww = normalize(ta - ro);
    vec3 uu = normalize(cross(ww, vec3(1.0, 2.0, 0.0)));
    vec3 vv = normalize(cross(uu, ww));
    vec3 rd = normalize(p.x * uu + p.y * vv + 3.0 * (uFocal / 100.0) * ww);

    vec3 col = vec3(0.773,0.8,0.871) * uSkyColor;
    if(uSkyGradient != 0.0){ col *= 1.0 - (uSkyGradient / 100.0) * 0.6 * (0.5 - 0.5 * clamp(q.y * 1.0, 0.0, 1.0)) * 2.0; }
    float hit = 0.0;

    const float maxd = 8.0;
    vec4 inn = intersect(ro, rd, maxd);
    float t = inn.x;
    if (t < maxd){
        vec3 tra = inn.yzw;
        vjDepth = clamp(1.0 - (t - 1.0) / (maxd - 1.0), 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
        vec3 pos = ro + t * rd;
        vec3 nor = calcNormal(pos);
        col = 0.5 + 0.1 * cos(tra.y * 0.4 + vec3(0.6, 0.1, 0.2));
        col *= uBaseColor;
        vec3 pat = texCubeP(0.1 * (uTexScale / 100.0) * tra, nor, 10.0).xyz;
        col *= max(mix(vec3(1.0), pat, uSmokeAmt / 100.0), 0.0);
        float occ = calcOcc(pos, nor);
        float fre = pow(clamp(1.0 + dot(nor, rd), 0.0, 1.0), 5.0);
        vec3 spe = 0.3 * pat.x * max(0.0, pow(clamp(dot(-rd, nor), 0.0, 1.0), 10.0)) * occ * uSpecColor;
        vec3 lin = vec3(0.5, 11.5, 11.0);
        lin += vec3(0.5, 0.2, 0.2);
        lin *= uLightColor;
        lin.x *= (uRedLight / 100.0);
        lin += (uRim/100.0) * fre * vec3(0.8, 0.3, 0.5) * uRimColor;
        lin *= 1.0 + nor.y * (uTopLight / 100.0);
        col = col * lin + spe;
        hit = 1.0;
    }
    if(uVignette != 0.0){ col *= max(1.0 - (uVignette / 100.0) * 0.3 * dot(p, p), 0.0); }
    fragColor = vec4(col, mix(hit, 1.0, uSlotIsA));
}`
}
,
{
  name: "Polar Rings (ctsfWM)",
  ch: ["","","",""],
  src: `// Shadertoy ctsfWM "Polar Rings" by BenO — 2パス(Buffer A + Image)を単一パスに統合。
// @param uRingFreq 50..200 = 100 @desc 同心リングの密度 (%)
// @param uArms 1..8 = 2 @desc 円周を分ける弧の分割数
// @param uCenterX -100..100 = 0 @desc リングの中心の横ずれ (%)
// @param uCenterY -100..100 = 0 @desc リングの中心の縦ずれ (%)
// @param uRingWidth 40..125 = 100 @desc リング 1 本の太さ (%)
// @param uSpiral -300..300 = 0 @desc 外へ行くほど弧がねじれる量 (%)。0 で元の形
// @param uArcWidth 30..250 = 100 @desc 弧の切れ目の長さ (%)
// @param uNormalEps 50..800 = 100 @desc 凹凸を拾う幅 (%)。大きいほどリングの縁がなだらか
// @param uRelief 30..300 = 100 @desc 凹凸の浅さ (%)。小さいほど深く見える
// @param uSpecPow 30..300 = 100 @desc 縁のハイライトの鋭さ (%)
// @param uSpecAmount 0..300 = 100 @desc 縁のハイライトの強さ (%)
// @param uLightCount 1..5 = 5 @desc 縁を照らすライトの数
// @param uRotate -180..180 = 0 @desc 弧の模様全体の回転 (度)
// @param uEllipse 55..180 = 100 @desc リングの横の伸縮 (%)。100 で真円
// @param uArmWave 0..300 = 0 @desc 弧の境目がリングごとにうねる量 (%)
// @param uRingChirp -30..120 = 0 @desc リング間隔の偏り (%)。正で外側ほど密、負で外側ほど疎
// @param uRingStagger 0..100 = 0 @desc リングごとに弧の位置をばらけさせる量 (%)
// @param uRingSoft 30..200 = 100 @desc リング外縁のにじみ (%)
// @param uLineDark 0..500 = 100 @desc 細い縁線の濃さ (%)
// @param uLightDepth 40..300 = 100 @desc ライトの高さ (%)。小さいほど斜めから当たり凹凸が強調される
// @param uLightSpread 40..200 = 100 @desc ライトの動く範囲 (%)
// @param uGlowAmount 0..300 = 100 @desc 右上の橙の光の強さ (%)
// @param uGlowShiftX -100..100 = 0 @desc 橙の光の横位置 (%)
// @param uGlowShiftY -100..100 = 0 @desc 橙の光の縦位置 (%)
// @param uVignette 0..100 = 0 @desc 画面周辺の減光 (%)
// @param uRingColor color = #ffffff @desc リングの色に掛けるティント。白で無変化
// @param uSpecColor color = #ffffff @desc 縁のハイライトの色に掛けるティント。白で無変化
// @param uGlowColor color = #ffffff @desc 橙の光の色に掛けるティント。白で無変化
uniform float uRingFreq;   // 同心リングの密度 (%)
uniform float uArms;       // 円周を分ける弧の分割数
uniform float uCenterX;    // リングの中心の横ずれ (%)
uniform float uCenterY;    // リングの中心の縦ずれ (%)
uniform float uRingWidth;  // リング 1 本の太さ (%)
uniform float uSpiral;     // 外へ行くほど弧がねじれる量 (%)。0 で元の形
uniform float uArcWidth;   // 弧の切れ目の長さ (%)
uniform float uNormalEps;  // 凹凸を拾う幅 (%)。大きいほどリングの縁がなだらか
uniform float uRelief;     // 凹凸の浅さ (%)。小さいほど深く見える
uniform float uSpecPow;    // 縁のハイライトの鋭さ (%)
uniform float uSpecAmount; // 縁のハイライトの強さ (%)
uniform float uLightCount; // 縁を照らすライトの数
uniform float uRotate;     // 弧の模様全体の回転 (度)
uniform float uEllipse;    // リングの横の伸縮 (%)。100 で真円
uniform float uArmWave;    // 弧の境目がリングごとにうねる量 (%)
uniform float uRingChirp;  // リング間隔の偏り (%)。正で外側が疎に・負で外側が密に
uniform float uRingStagger; // リングごとに弧の位置をばらけさせる量 (%)
uniform float uRingSoft;   // リング外縁のにじみ (%)
uniform float uLineDark;   // 細い縁線の濃さ (%)
uniform float uLightDepth; // ライトの高さ (%)。小さいほど斜めから当たり凹凸が強調される
uniform float uLightSpread; // ライトの動く範囲 (%)
uniform float uGlowAmount; // 右上の橙の光の強さ (%)
uniform float uGlowShiftX; // 橙の光の横位置 (%)
uniform float uGlowShiftY; // 橙の光の縦位置 (%)
uniform float uVignette;   // 画面周辺の減光 (%)
uniform vec3 uRingColor;   // リングの色のティント (掛け算)。白で無変化
uniform vec3 uSpecColor;   // 縁のハイライトの色のティント (掛け算)。白で無変化
uniform vec3 uGlowColor;   // 橙の光の色のティント (掛け算)。白で無変化
//   Buffer A(極座標リング生成)を関数 ringPat() 化。自己feedback texture(iChannel0,vec2(l,.5)) は
//   1.0 で近似。Image パス(コントラストから法線→複数スペキュラライト)を上に適用。不透明(透過なし)。

float a2f(vec2 uvz){ return ((atan(-uvz.y, -uvz.x) / 3.1415) * .5) + .5; }

float ringPat(vec2 uv){
    uv.x *= iResolution.x / iResolution.y;
    vec2 cuv = vec2(uv.x - iResolution.x / iResolution.y / 2., uv.y - 0.5);
    if(uCenterX != 0.0){ cuv.x -= uCenterX*0.005; }
    if(uCenterY != 0.0){ cuv.y -= uCenterY*0.005; }
    if(uRotate != 0.0){ float ra = uRotate*0.0174533; cuv = mat2(cos(ra), sin(ra), -sin(ra), cos(ra))*cuv; }
    if(uEllipse != 100.0){ cuv.x *= uEllipse/100.0; }
    float r = sqrt(cuv.x * cuv.x + cuv.y * cuv.y);
    float a = a2f(vec2(cuv.x, cuv.y));
    if(uSpiral != 0.0){ a += r*uSpiral*0.02; }
    if(uArmWave != 0.0){ a += sin(r*20.0)*uArmWave*0.004; }
    if(uRingChirp != 0.0){ r = r*(1.0 + r*uRingChirp/100.0); }
    if(uRingStagger != 0.0){ float ri = floor(r*2.*(uRingFreq/100.0)-iTime*0.05); a += fract(sin(ri*12.9898)*43758.5453)*uRingStagger/100.0; }
    r = fract(r*2.*(uRingFreq/100.0)-iTime*0.05);
    a = fract(a*floor(uArms+0.5)+iTime*0.1);
    float c = 0.0;
    float ls = 6.;
    for(int i=0; i<6; i++){
        float l = float(i)/ls;
        a = fract(a+iTime*0.1*sin(l*1.5));
        float w = (0.2+sin(l*0.17))*(uArcWidth/100.0);
        float sl = smoothstep(0.,0.01, a) - smoothstep(0.2+w,0.21+w, a);
        float av2 = fract(a+iTime*l*0.01*sin(l*0.3)+0.77);
        float av3 = fract(a+iTime*l*0.03*sin(l*0.3)+0.4);
        float sl2 = smoothstep(0.,0.02, av2) - smoothstep(0.2+w,0.21+w, av2);
        float sl3 = smoothstep(0.,0.02, av3) - smoothstep(0.2+w+0.2,0.21+w+0.2, av3);
        float nl = smoothstep(l+0.01+sl2*0.03, l+0.02+sl2*0.03, r);
        float nln = smoothstep(l+(1./ls)*(uRingWidth/100.0)-sl3*0.03, l+(1./ls)*(uRingWidth/100.0)+0.02*(uRingSoft/100.0)-sl3*0.03, r);
        float av4 = fract(a+iTime*l*0.02*sin(l*0.2)+0.5);
        float sl4 = smoothstep(0.01,0.05, av4) - smoothstep(0.2+w+0.2,0.2+w+0.26, av4);
        float l1 = smoothstep(l+0.07+sl4*0.1, l+0.071+sl4*0.1, r);
        float l2 = smoothstep(l+0.08+sl4*0.1, l+0.082+sl4*0.1, r);
        float ln = max(l1-l2,0.);
        float c1 = (nl - nln) * (1.-ln*0.2*(uLineDark/100.0));
        c1 = mix(c1*2., c1*2., sl);
        c += c1 * 1.0;
    }
    return c;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    vec2 uv = fragCoord/iResolution.xy;
    vec3 col = vec3(ringPat(uv));
    vjDepth = 1.0 - exp(-max(col.x, 0.0)); // 深度 (手前 1 → 奥 0。重なった輪は 1 を超えるので飽和させる)。3D FX がこれで持ち上げる
    if(uRingColor != vec3(1.0)){ col *= uRingColor; }
    float ne = 0.001*(uNormalEps/100.0);
    vec3 n = vec3(0.,0.,1.*(uRelief/100.0));
    n.x = ringPat(uv + vec2(-ne, 0.)) - ringPat(uv + vec2(ne, 0.));
    n.y = ringPat(uv + vec2(0., -ne)) - ringPat(uv + vec2(0., ne));
    n = normalize(n);
    for(int i=0; i<5; i++){
        if(i >= int(uLightCount + 0.5)) break;
        float lpx = min(cos(iTime+cos(float(i)*.8)*5.) *3., 0.);
        float lpy = sin(iTime+cos(float(i)*.8)*5.) * 2.;
        if(uLightSpread != 100.0){ lpx *= uLightSpread/100.0; lpy *= uLightSpread/100.0; }
        vec3 lp = vec3(lpx + sin(float(i)), lpy, 1.*(uLightDepth/100.0));
        vec3 ld = lp - vec3(uv, 0.);
        float lds = 1.-(1./length(ld));
        float lgh = clamp(dot(ld, n), 0., 1.);
        col = col * clamp(lgh * pow(lds*1.9,1.), 0.8, 1.1);
        vec3 dr = vec3(uv, 0.) - vec3(0.5,0.5,1.);
        vec3 hd = normalize(ld - dr);
        float sp = max(dot(hd, n), 0.);
        sp = pow(sp, 100.*(uSpecPow/100.0)) * .4*(uSpecAmount/100.0);
        vec3 spc = vec3(0.75 * sin(float(i)),0.7,0.95);
        if(uSpecColor != vec3(1.0)){ spc *= uSpecColor; }
        col += min(sp, 0.73) * spc;
    }
    vec3 lp2 = vec3(1.2, 1.5, .2);
    if(uGlowShiftX != 0.0){ lp2.x += uGlowShiftX*0.02; }
    if(uGlowShiftY != 0.0){ lp2.y += uGlowShiftY*0.02; }
    vec3 ld2 = lp2 - vec3(uv, 0.);
    float lds2 = length(ld2);
    vec3 gc = vec3(.5,0.1,0.);
    if(uGlowColor != vec3(1.0)){ gc *= uGlowColor; }
    col += gc * pow(lds2 * 0.5, 6.) * (uGlowAmount/100.0);
    if(uVignette != 0.0){ col *= 1.0 - uVignette/100.0*smoothstep(0.1, 0.7, length(uv - 0.5)); }
    fragColor = vec4(col, 1.0);   // 透過しない(不透明)
}`
}

,
{
  name: "City Maker (lscGz2)",
  ch: ["","","",""],
  src: `// Shadertoy lscGz2 "City Maker" by phi16 — 単一パス移植。
//   依頼により除去: 謎の光の棒(t=2..10 の細長 box とそのグロー)/ 太陽(+x 方向のグレア)/ 背景色(空グラデ)。
//   背景(空・レイミス)は alpha=0 → Slot B で透過(Slot A は黒背景)。
//   iChannel0(ノイズテクスチャ)は手続きハッシュに、iChannel1(窓の反射cubemap)は手続き環境色に置換。
// @param uTowerScale 55..150 = 100 @desc ビルの高さの倍率 (%)
// @param uTowerVariance 30..180 = 100 @desc ビルの高さのばらつき (%)。小さいと揃い、大きいと高低差が出る
// @param uBuildingWidth 50..150 = 100 @desc ビルの幅 (%)。大きいほど道が狭くなる
// @param uRoofInset 20..120 = 100 @desc 屋上のくぼみの広さ (%)
// @param uRoofDepth 0..400 = 100 @desc 屋上のくぼみの深さ (%)
// @param uWindowPitch 60..200 = 100 @desc 窓の間隔 (%)
// @param uPaneFill 50..110 = 100 @desc 窓ガラスが枠を占める割合 (%)
// @param uWindowBand 40..120 = 100 @desc 窓が並ぶ帯の幅 (%)
// @param uCamHeight 100..170 = 100 @desc カメラの高さ (%)
// @param uLookPitch -60..60 = 0 @desc カメラの上下の向き (%)
// @param uLightYaw -180..180 = 0 @desc 光の向き (度)。壁の明暗の面が変わる
// @param uLightHeight 20..300 = 100 @desc 光の高さ (%)。小さいと横から、大きいと真上から
// @param uSunAmount 0..250 = 100 @desc 壁に当たる光の強さ (%)
// @param uAoPower 0..400 = 100 @desc 建物の根元・隙間の陰の濃さ (%)。0 で陰なし
// @param uBaseDark 0..100 = 0 @desc ビルの足元の暗がり (%)
// @param uDistFade 0..100 = 0 @desc 遠くが暗く沈む度合い (%)
// @param uWarmShare 0..100 = 30 @desc 差し色 (既定は赤茶色) のビルの割合 (%)。残りは灰色。0 で全部灰色
// @param uAccentColor color = #b34d33 @desc 差し色: Warm Share の割合のビルの色 (既定 = 赤茶色)。淡い側はこの色を白へ半分寄せた色
// @param uGlassGloss 0..250 = 100 @desc 窓ガラスの映り込みの強さ (%)
// @param uGlassBase 0..200 = 100 @desc 窓ガラスの地の明るさ (%)
// @param uFrameShade 0..250 = 100 @desc 窓枠の影の明るさ (%)
// @param uPillarShade 0..300 = 100 @desc 窓の帯のあいだの柱の暗さ (%)。小さいほど暗い
// @param uRoadLineDark 0..400 = 100 @desc 路面の区画線の濃さ (%)
// @param uFov 50..200 = 100 @desc 画角 (%)。大きいと望遠
// @param uCamRoll -45..45 = 0 @desc カメラの傾き (度)
// @param uCamYaw -45..45 = 0 @desc カメラの左右の向き (度)
// @param uWallColor color = #ffffff @desc ビルの壁の色に掛けるティント
// @param uRoofColor color = #ffffff @desc 屋上の色に掛けるティント
// @param uGlassColor color = #ffffff @desc 窓ガラスの色に掛けるティント
// @param uGroundColor color = #ffffff @desc 路面の色に掛けるティント
// @param uFold 0..100 = 0 @desc 折り曲げた都市の量 (%)。0 で今のまま。0 より大きいと天井に逆さまの都市が現れる (遠くから降りてくる)
// @param uFoldHeight 40..300 = 100 @desc 天井 (逆さまの地面) までの高さ (%)。Fold が 0 のときは効かない
// @param uFoldWalls 0..100 = 0 @desc 左右の壁に横向きの都市を立てる量 (%)。0 で天井だけ。Fold が 0 のときは効かない
// @param uFoldBend 0..100 = 0 @desc 都市が遠くで反り返って床と天井が近づく量 (%)。Fold が 0 のときは効かない
// @param uFoldShift 0..100 = 0 @desc 天井と壁の都市の配置を床からずらす (%)。0 は床と鏡写し。Fold が 0 のときは効かない
// @param uWire 0..100 = 0 @desc ワイヤーフレームの量 (%)。100 でビルの輪郭線と道の格子だけになる
// @param uWireWidth 30..400 = 100 @desc ワイヤーフレームの線の太さ (%)
// @param uWireFill 0..100 = 0 @desc ワイヤーフレームの面の濃さ (%)。0 で線だけ (Slot B では面が透ける)
// @param uWireColor color = #ffffff @desc ワイヤーフレームの線の色
// @param uWireWindows 0..100 = 0 @desc ワイヤーフレームの窓の輪郭線の量 (%)。Wire が 0 のときは効かない
// @param uFog 0..100 = 0 @desc フォグの量 (%)。遠くほど背景 (Background / 透過) へ溶かす。地平線へ向かう路面の格子やビルがフェードする
// @param uFogDist 30..300 = 100 @desc フォグが掛かり始める距離 (%)。小さいほど手前から霞む
uniform float uSlotIsA;
uniform float uTowerScale;    // ビルの高さの倍率 (%)
uniform float uTowerVariance; // ビルの高さのばらつき (%)。小さいと揃い、大きいと高低差が出る
uniform float uBuildingWidth; // ビルの幅 (%)。大きいほど道が狭くなる
uniform float uRoofInset;     // 屋上のくぼみの広さ (%)
uniform float uRoofDepth;     // 屋上のくぼみの深さ (%)
uniform float uWindowPitch;   // 窓の間隔 (%)
uniform float uPaneFill;      // 窓ガラスが枠を占める割合 (%)
uniform float uWindowBand;    // 窓が並ぶ帯の幅 (%)
uniform float uCamHeight;     // カメラの高さ (%)
uniform float uLookPitch;     // カメラの上下の向き (%)
uniform float uLightYaw;      // 光の向き (度)。壁の明暗の面が変わる
uniform float uLightHeight;   // 光の高さ (%)。小さいと横から、大きいと真上から
uniform float uSunAmount;     // 壁に当たる光の強さ (%)
uniform float uAoPower;       // 建物の根元・隙間の陰の濃さ (%)。0 で陰なし
uniform float uBaseDark;      // ビルの足元の暗がり (%)
uniform float uDistFade;      // 遠くが暗く沈む度合い (%)
uniform float uWarmShare;     // 差し色のビルの割合 (%)。残りは灰色
uniform vec3 uAccentColor;    // 差し色 (既定 #b34d33 = 赤茶色)
uniform float uGlassGloss;    // 窓ガラスの映り込みの強さ (%)
uniform float uGlassBase;     // 窓ガラスの地の明るさ (%)
uniform float uFrameShade;    // 窓枠の影の明るさ (%)
uniform float uPillarShade;   // 窓の帯のあいだの柱の暗さ (%)。小さいほど暗い
uniform float uRoadLineDark;  // 路面の区画線の濃さ (%)
uniform float uFov;           // 画角 (%)。大きいと望遠
uniform float uCamRoll;       // カメラの傾き (度)
uniform float uCamYaw;        // カメラの左右の向き (度)
uniform vec3 uWallColor;      // ビルの壁の色 (ティント)
uniform vec3 uRoofColor;      // 屋上の色 (ティント)
uniform vec3 uGlassColor;     // 窓ガラスの色 (ティント)
uniform vec3 uGroundColor;    // 路面の色 (ティント)
uniform float uFold;          // 折り曲げた都市の量 (%)
uniform float uFoldHeight;    // 天井までの高さ (%)
uniform float uFoldWalls;     // 左右の壁の都市の量 (%)
uniform float uFoldBend;      // 遠くで反り返る量 (%)
uniform float uFoldShift;     // 天井・壁の配置のずれ (%)
uniform float uWire;          // ワイヤーフレームの量 (%)
uniform float uWireWidth;     // ワイヤーフレームの線の太さ (%)
uniform float uWireFill;      // ワイヤーフレームの面の濃さ (%)
uniform vec3 uWireColor;      // ワイヤーフレームの線の色
uniform float uWireWindows;   // ワイヤーフレームの窓の輪郭線 (%)
uniform float uFog;           // フォグの量 (%)
uniform float uFogDist;       // フォグが掛かり始める距離 (%)

#define M(x,y) res = mel(res,C(x,y))

struct C{ float d; int t; };

C mel(C c,C d){ if(c.t != -1 && c.d < d.d) return c; else return d; }
C sub(C c,C d){ return C(max(c.d,-d.d),c.t); }

float gSky;   // 1.0 = 背景(空/レイミス)。Slot B 透過 alpha 用

// 原作 iChannel0(256^2 ノイズテクスチャ)の代替: 256 周期でラップするハッシュ
float random(vec2 p){
    p = mod(p, 256.0);
    return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123);
}

float hash( float n ) { return fract(sin(n)*753.5453123); }
float noise1( in vec3 x ){
    vec3 p = floor(x);
    vec3 f = fract(x);
    f = f*f*(3.0-2.0*f);
    float n = p.x + p.y*157.0 + 113.0*p.z;
    return mix(mix(mix( hash(n+  0.0), hash(n+  1.0),f.x),
                   mix( hash(n+157.0), hash(n+158.0),f.x),f.y),
               mix(mix( hash(n+113.0), hash(n+114.0),f.x),
                   mix( hash(n+270.0), hash(n+271.0),f.x),f.y),f.z);
}

const mat3 m = mat3( 0.00,  0.80,  0.60,
                    -0.80,  0.36, -0.48,
                    -0.60, -0.48,  0.64 );
float noise(vec3 p){
    float f = 0.0;
    vec3 q = 8.0*p;
    f  = 0.5000*noise1( q ); q = m*q*2.01;
    f += 0.2500*noise1( q ); q = m*q*2.02;
    f += 0.1250*noise1( q ); q = m*q*2.03;
    f += 0.0625*noise1( q ); q = m*q*2.01;
    return f;
}

float box(vec3 p,vec3 b){
    vec3 d = abs(p)-b;
    return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.));
}

C distCity(vec3 p){
    vec3 q = p;
    q.xz = mod(q.xz,1.)-0.5;
    C res = C(0.,-1);
    M(p.y,1);
    // (謎の棒 t=5/7/2/3/6 の細長 box をここから除去)
    float bw = 0.3 * (uBuildingWidth / 100.0);
    float hei = random(floor(p.xz))*(1.6 * (uTowerVariance / 100.0))+0.5;
    hei *= (uTowerScale / 100.0);
    hei *= smoothstep(-10.,10.,iTime*5.-floor(p.x)+random(vec2(floor(p.z),0.5))*12.-3.+pow(abs(floor(p.z)),0.8));
    if(hei>0.)M(box(q-vec3(0,hei,0),vec3(bw,hei,bw)),0);
    res = sub(res, C(box(q-vec3(0,hei*2.,0),vec3(0.25*(uRoofInset / 100.0),0.05*(uRoofDepth / 100.0)*smoothstep(-10.,2.,iTime*5.-floor(p.x)),0.25*(uRoofInset / 100.0))),0));
    hei = 2.1 * smoothstep(-10.,10.,iTime*5.-floor(p.x-8.)+random(vec2(floor(p.z),0.5))*12.-3.+pow(abs(floor(p.z)),0.8));
    if(hei>0.)M(box(q-vec3(1,0,0)-vec3(0,hei,0),vec3(bw,hei,bw)),0);
    if(hei>0.)M(box(q-vec3(0,0,1)-vec3(0,hei,0),vec3(bw,hei,bw)),0);
    if(hei>0.)M(box(q-vec3(-1,0,0)-vec3(0,hei,0),vec3(bw,hei,bw)),0);
    if(hei>0.)M(box(q-vec3(0,0,-1)-vec3(0,hei,0),vec3(bw,hei,bw)),0);
    return res;
}

// ---- Fold (uFold > 0 のときだけ使う。床の都市 distCity を天井・左右の壁にも置いて最小値で合成) ----
float gFoldH = 0.0;     // 天井の高さ
vec2 gFoldOff = vec2(0.0); // 天井の都市の配置ずらし
float gMaxT = 0.0;      // 都市の最大の高さ (境界ボックス用)
float gWallD = 0.0;     // 壁までの横の距離。0 で壁なし
float gBendCap = 0.0;   // 反り返りの最大の持ち上がり
float gBendK = 1.0;     // 反り返りで距離を縮める係数
vec2 gCam = vec2(0.0);  // カメラの xz
vec2 gFwd = vec2(1.0,0.0); // カメラの進行方向 (xz)
float gFog = 0.0;       // 遠景の霧 (alpha にも掛ける)

float foldShift(vec3 p){
    if(gBendCap <= 0.0) return 0.0;
    vec2 dd = p.xz - gCam;
    return gBendCap * min(dot(dd,dd) * (1.0/400.0), 1.0);
}

// 世界座標 → 床の都市と同じ向きの局所座標 (s: 0 床 / 1 天井 / 2,3 左右の壁)
vec3 foldLocal(vec3 p, int s){
    if(s == 0){ p.y -= foldShift(p); return p; }
    if(s == 1){ return vec3(p.x + gFoldOff.x, gFoldH - p.y - foldShift(p), p.z + gFoldOff.y); }
    float sg = (s == 2) ? 1.0 : -1.0;
    float wl = dot(p.xz - gCam, vec2(-gFwd.y, gFwd.x));
    return vec3(dot(p.xz, gFwd) + 11.0*sg, gWallD - sg*wl, p.y);
}

vec3 foldDirV(vec3 v, int s){
    if(s == 0) return v;
    if(s == 1) return vec3(v.x, -v.y, v.z);
    float sg = (s == 2) ? 1.0 : -1.0;
    return vec3(dot(v.xz, gFwd), -sg*dot(v.xz, vec2(-gFwd.y, gFwd.x)), v.y);
}

C distFold(vec3 p){
    float sh = foldShift(p);
    C res = distCity(vec3(p.x, p.y - sh, p.z));
    res.d *= gBendK;
    float yc = gFoldH - p.y - sh;
    C cc;
    if(yc > gMaxT){ cc = C((yc - gMaxT + 0.05)*gBendK, 1); }
    else{ cc = distCity(vec3(p.x + gFoldOff.x, yc, p.z + gFoldOff.y)); cc.d *= gBendK; }
    if(cc.d < res.d) res = cc;
    if(gWallD > 0.0){
        float wl = dot(p.xz - gCam, vec2(-gFwd.y, gFwd.x));
        float wf = dot(p.xz, gFwd);
        float wu = gWallD - wl;
        C cw;
        if(wu > gMaxT){ cw = C(wu - gMaxT + 0.05, 1); } else { cw = distCity(vec3(wf + 11.0, wu, p.y)); }
        if(cw.d < res.d) res = cw;
        wu = gWallD + wl;
        if(wu > gMaxT){ cw = C(wu - gMaxT + 0.05, 1); } else { cw = distCity(vec3(wf - 11.0, wu, p.y)); }
        if(cw.d < res.d) res = cw;
    }
    return res;
}

C dist(vec3 p){
    if(uFold <= 0.0) return distCity(p);
    return distFold(p);
}

// ヒット位置がどの面 (床 / 天井 / 壁) の都市か
int foldSurf(vec3 p){
    int s = 0;
    float best = distCity(foldLocal(p,0)).d;
    float dd = distCity(foldLocal(p,1)).d;
    if(dd < best){ best = dd; s = 1; }
    if(gWallD > 0.0){
        dd = distCity(foldLocal(p,2)).d; if(dd < best){ best = dd; s = 2; }
        dd = distCity(foldLocal(p,3)).d; if(dd < best){ best = dd; s = 3; }
    }
    return s;
}

vec3 normalCity(vec3 p){
    vec2 e=vec2(0.001,0);
    return normalize(vec3(
        distCity(p+e.xyy).d-distCity(p-e.xyy).d,
        distCity(p+e.yxy).d-distCity(p-e.yxy).d,
        distCity(p+e.yyx).d-distCity(p-e.yyx).d));
}

vec3 normal(vec3 p){
    vec2 e=vec2(0.001,0);
    return normalize(vec3(
        dist(p+e.xyy).d-dist(p-e.xyy).d,
        dist(p+e.yxy).d-dist(p-e.yxy).d,
        dist(p+e.yyx).d-dist(p-e.yyx).d));
}

float ao(vec3 p,vec3 n){
    float a = 0.;
    float d = 1./6.;
    for(float i=1.;i<6.;i++){
        a += max(0.,distCity(p+n*i*d).d) / (i*d) * pow(2.,-i);
    }
    return a * 0.5 + 0.5;
}

// ---- Wire (uWire > 0 のときだけ使う) ----
float gWireE = 0.0;  // ヒット位置の線の濃さ
float gWireA = 1.0;  // ワイヤーフレームの alpha
float wireW(float d){ return d * 2.4 / (iResolution.y * (uFov/100.0)) * (uWireWidth/100.0); }
float wireCov(float a, float w){ return 1.0 - smoothstep(0.5*w, 1.5*w, abs(a)); }
// 面までの距離から線の濃さを集める: 2 番目に近い面が近ければ辺の上
vec2 wireTop2(vec2 m, float s){ return s > m.x ? vec2(s, m.x) : vec2(m.x, max(m.y, s)); }

float aoPow(float a){
    if(uAoPower != 100.0){ a = pow(max(a, 1e-4), uAoPower/100.0); }
    return a;
}

vec3 color(vec3 p, vec3 v){
    float d = 0.001;
    C c=C(0.,-1);
    vec3 pos;
    for(int i=0;i<80;i++){
        pos = p+d*v;
        C ci=dist(pos);
        float rd = ci.d;
        if(abs(rd) < 0.001*max(1.,d/10.)){ c=ci; break; }
        d += rd;
    }
    vec3 n = vec3(0,1,0);
    if(uFold > 0.0){
        // 床・天井・壁のどれに当たったかを決め、その面の都市と同じ向き (局所座標) に直して以降の陰影を共通に使う
        int fs = 0;
        bool flat1 = false;
        if(c.t == -1){
            if(uFoldBend <= 0.0 && abs(v.y) > 0.0001){
                float tp = (v.y < 0.) ? -p.y/v.y : (gFoldH - p.y)/v.y;
                c = C(tp,1); d = tp; pos = p+tp*v;
                fs = (v.y < 0.) ? 0 : 1;
                flat1 = true;
            }else if(uFoldBend > 0.0){
                // 反り返った床・天井 (カメラから半径 20 までは y = cap * r^2 / 400、その先は cap で平ら) との交点で埋める
                float h2 = dot(v.xz, v.xz);
                float a = gBendCap * h2 / 400.0;
                float tm = 20.0 / sqrt(max(h2, 1e-6));
                float tf = 1e9, tc = 1e9;
                float t0 = (v.y + sqrt(v.y*v.y + 4.0*a*p.y)) / (2.0*a);
                if(t0 > 0.0 && t0 < tm) tf = t0;
                else if(v.y > 0.0001 && p.y < gBendCap){ t0 = (gBendCap - p.y)/v.y; if(t0 >= tm) tf = t0; }
                else if(v.y < -0.0001 && p.y > gBendCap){ t0 = (gBendCap - p.y)/v.y; if(t0 >= tm) tf = t0; }
                t0 = (-v.y + sqrt(v.y*v.y + 4.0*a*(gFoldH - p.y))) / (2.0*a);
                if(t0 > 0.0 && t0 < tm) tc = t0;
                else if(abs(v.y) > 0.0001){ t0 = (gFoldH - gBendCap - p.y)/v.y; if(t0 >= tm) tc = t0; }
                float tp = min(tf, tc);
                if(tp < 1e8){
                    c = C(tp,1); d = tp; pos = p+tp*v;
                    fs = (tf <= tc) ? 0 : 1;
                    flat1 = true;
                }
            }
        }else{
            fs = foldSurf(pos);
        }
        if(c.t != -1){
            vec3 lp = foldLocal(pos, fs);
            n = flat1 ? vec3(0,1,0) : normalCity(lp);
            v = foldDirV(v, fs);
            pos = lp;
        }
    }else{
        n = normal(pos);
        if(c.t == 1 || (c.t==-1 && v.y < 0.)) { c = C(-p.y/v.y,1); d = c.d; pos = p+c.d*v; n = vec3(0,1,0); }
    }
    vjDepth = (c.t == -1) ? 0.0 : exp(-d*0.05); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 col = vec3(0);
    gSky = 0.0;
    gWireE = 0.0;
    gWireA = 1.0;
    if(c.t==-1){
        col = vec3(0);   // 背景色(空グラデ v*0.5+0.5)は除去
        gSky = 1.0;
    }else if(c.t == 0){
        vec3 light = normalize(vec3(1,1,1));
        if(uLightYaw != 0.0 || uLightHeight != 100.0){ float ly = uLightYaw*0.0174533; light = normalize(vec3(cos(ly) - sin(ly), uLightHeight/100.0, sin(ly) + cos(ly))); }
        float bw = 0.3 * (uBuildingWidth / 100.0);
        float hei = random(floor(pos.xz))*(1.6 * (uTowerVariance / 100.0))+0.5;
        hei *= (uTowerScale / 100.0);
        hei *= smoothstep(-10.,10.,iTime*5.-floor(pos.x)+random(vec2(floor(pos.z),0.5))*12.-3.+pow(abs(floor(pos.z)),0.8));
        vec3 hdif = vec3(0,-hei*2.,0);
        vec3 col1 = vec3(1,0.95,0.8);
        vec3 grad = vec3(noise(pos+hdif),noise(pos+hdif+1.5),noise(pos+hdif+2.2))*2.-1.;
        grad = normalize(n + grad*2.);
        col1 *= 0.9 + 0.1 * dot(light,grad);
        vec3 bc = vec3(mod(pos.xz,1.)-0.5,pos.y).xzy-vec3(0,hei,0), bs = vec3(bw,hei,bw);
        vec3 ap = bs-abs(bc);
        vec3 bp = vec3(0.015);
        if((ap.x<bp.x && ap.y<bp.y) || (ap.z<bp.z && ap.y<bp.y) || (ap.x<bp.x && ap.z<bp.z))col1 *= 0.1;
        vec3 col2 = vec3(0);
        float rColor = random(floor(pos.xz)*2.);
        // 差し色: 既定 (#b34d33) のときは原作の赤茶 → ベージュのまま。変えたときはその色 → 白へ半分寄せた色
        vec3 acc0 = vec3(0.7,0.3,0.2), acc1 = vec3(0.8,0.7,0.6);
        if(distance(uAccentColor, vec3(179.,77.,51.)/255.) > 0.002){ acc0 = uAccentColor; acc1 = mix(uAccentColor, vec3(1.0), 0.5); }
        if(uWarmShare != 30.0){
            float wk = clamp(uWarmShare/100.0, 0.0, 1.0);
            if(rColor < wk)col2 = mix(acc0,acc1,rColor/max(wk, 1e-4));
            else col2 = mix(vec3(0.3,0.3,0.3),vec3(0.8,0.8,0.8),(rColor-wk)/max(1.0-wk, 1e-4));
        }else{
            if(rColor < 0.3)col2 = mix(acc0,acc1,rColor*10./3.);
            else col2 = mix(vec3(0.3,0.3,0.3),vec3(0.8,0.8,0.8),(rColor-0.3)*10./7.);
        }
        col2 *= uWallColor;
        if(n.y > 0.9){ col2 *= uRoofColor; }
        col2 += max(0.,dot(light,n))*0.4*(uSunAmount/100.0);
        vec3 col3 = col2;
        vec3 posi = abs(mod(pos+hdif+0.05,vec3(0.1,0.1,0.1))-0.05)*20.;
        if(uWindowPitch != 100.0){ float wk = uWindowPitch / 100.0; posi = abs(mod(pos+hdif+0.05*wk,vec3(0.1*wk))-0.05*wk)*(20./wk); }
        float pf = 0.65;
        if(uPaneFill != 100.0){ pf = 0.65 * (uPaneFill / 100.0); }
        float bl = 0.25; float bh = 0.75;
        if(uWindowBand != 100.0){ bl = 0.5 - 0.25 * (uWindowBand / 100.0); bh = 0.5 + 0.25 * (uWindowBand / 100.0); }
        vec3 ri = mod(pos+hdif,1.);
        if(pos.y < hei*2.-0.05 && (ri.x > bl && ri.x < bh || ri.z > bl && ri.z < bh)){
            float ep = max(posi.x,max(posi.y,posi.z));
            if(ep < pf){
                // 原作の iChannel1 反射cubemap → 手続き環境色
                vec3 rfl = reflect(v,n);
                vec3 env = mix(vec3(0.15,0.18,0.28), vec3(0.85,0.9,1.0), clamp(rfl.y*0.5+0.5,0.,1.));
                col3 = (env * (0.5*(uGlassGloss/100.0)) + 0.5*(uGlassBase/100.0)) * uGlassColor;
                col3 *= 2.0 - exp(ep-pf);
            }else if(ep < pf + 0.05){
                col3 *= max(0.,dot(normalize(posi),light))*0.4*(uFrameShade/100.0);
            }
        }else if(ri.x > bl && ri.x < bh && ri.z > bl && ri.z < bh){
            col3 *= 0.3*(uPillarShade/100.0);
        }
        if(posi.y > 0.7)col3 *= 1. + (posi.y-1.)*3. * max(smoothstep(0.35,0.1,abs(ri.x-0.5)),smoothstep(0.35,0.1,abs(ri.z-0.5)));
        float level = smoothstep(-5.,9.,iTime*5.-floor(pos.x)+random(vec2(floor(pos.z),0.5))*6.-3.);
        float level2 = smoothstep(-1.,9.,iTime*5.-floor(pos.x)+random(vec2(floor(pos.z),0.5))*6.-3.);
        col2 = mix(col2,col3,level2);
        col = col2;   // 壁のノイズっぽいテクスチャ(col1 の noise ミックス)を除去。色(col2)と窓(col3)は残す。
        if(uBaseDark != 0.0){ col *= 1.0 - (uBaseDark/100.0)*(1.0 - smoothstep(0.0, 3.0, pos.y)); }
        col *= aoPow(ao(pos,n));
        if(uWire > 0.0){
            float w = wireW(d);
            vec2 m2 = vec2(0.0);
            m2 = wireTop2(m2, wireCov(ap.x,w));
            m2 = wireTop2(m2, wireCov(ap.y,w));
            m2 = wireTop2(m2, wireCov(ap.z,w));
            // 屋上のくぼみの辺
            vec3 rs = vec3(0.25*(uRoofInset/100.0), 0.05*(uRoofDepth/100.0)*smoothstep(-10.,2.,iTime*5.-floor(pos.x)), 0.25*(uRoofInset/100.0));
            vec3 ra = rs - abs(bc - vec3(0,hei,0));
            if(rs.y > 0.0 && min(ra.x,min(ra.y,ra.z)) > -w){
                m2 = wireTop2(m2, wireCov(ra.x,w));
                m2 = wireTop2(m2, wireCov(ra.y,w));
                m2 = wireTop2(m2, wireCov(ra.z,w));
            }
            gWireE = m2.y;
            // 窓の輪郭線: 窓ガラスの縁 (ep = pf)。窓の間隔に対して線が太すぎる遠くでは薄くする
            if(uWireWindows > 0.0 && pos.y < hei*2.-0.05 && (ri.x > bl && ri.x < bh || ri.z > bl && ri.z < bh)){
                float wk = uWindowPitch / 100.0;
                float ep = max(posi.x, max(posi.y, posi.z));
                gWireE = max(gWireE, (uWireWindows / 100.0) * wireCov((ep - pf) * 0.05 * wk, w) * (1.0 - smoothstep(0.005 * wk, 0.014 * wk, w)));
            }
        }
    }else if(c.t == 1){
        col = vec3(0.8,0.8,0.8)*uGroundColor;
        float rk = 0.8;
        if(uRoadLineDark != 100.0){ rk = max(1.0 - 0.2*(uRoadLineDark/100.0), 0.0); }
        if(max(abs(mod(pos.x,1.)),abs(mod(pos.z,1.))) > 0.9)col *= rk;
        col *= aoPow(min(1.,ao(pos,n)));
        if(uWire > 0.0){
            vec2 g = abs(pos.xz - floor(pos.xz + 0.5));
            gWireE = wireCov(min(g.x, g.y), wireW(d));
        }
    }
    if(uWire > 0.0 && c.t != -1){
        float wa = uWire/100.0;
        float fill = uWireFill/100.0;
        gWireE *= 1.0 - smoothstep(0.06, 0.2, wireW(d));   // 遠くで線が詰まって面になるのを抑える
        col = mix(col, mix(col*fill, uWireColor, gWireE), wa);
        gWireA = mix(1.0, mix(fill, 1.0, gWireE), wa);
    }
    if(uDistFade != 0.0){ col *= exp(-d*uDistFade*0.003); }
    float fg = 0.0;
    if(uFold > 0.0 && c.t != -1){ fg = smoothstep(40.0, 110.0, d); }
    if(uFog > 0.0 && c.t != -1){ float fs = uFogDist / 100.0; fg = max(fg, (uFog / 100.0) * smoothstep(4.0 * fs, 28.0 * fs, d)); }   // フォグ: 遠くほど背景へ (色と alpha)
    if(fg > 0.0){ gFog = fg; col *= 1.0 - fg; }
    // (棒のグロー cubeNearest と 太陽グレアはここから除去)
    return col;
}

vec4 sampleImage(vec2 coord){
    vec2 R = iResolution.xy, uv = (2.*coord - R)/R.y;
    float camY = 4.2;
    if(uCamHeight != 100.0 || uTowerScale != 100.0 || uTowerVariance != 100.0){ camY = 4.2 * (uCamHeight / 100.0) + max(0.0, (1.6 * (uTowerVariance / 100.0) + 0.5) * (uTowerScale / 100.0) * 2.0 - 4.2); }
    vec3 p=vec3(iTime*5.-sin(iTime/4.)*1.,camY,0);
    vec3 rv=vec3(1,0,0);
    vec2 bi = vec2(random(vec2(iTime*256.,0.)),random(vec2(-iTime*256.,1.)));
    uv += bi/60.*800./iResolution.x;
    if(uFov != 100.0){ uv /= (uFov/100.0); }
    if(uCamRoll != 0.0){ float cr = uCamRoll*0.0174533; uv = mat2(cos(cr),-sin(cr),sin(cr),cos(cr))*uv; }
    vec3 v=vec3(1,uv.y-0.1,uv.x);
    if(uLookPitch != 0.0){ v.y += uLookPitch / 100.0; }
    v = normalize(v);
    float spd = 2.;
    float rot = (iTime*spd + sin(iTime*spd/2.))/8.+0.1;
    float rot0 = rot;
    if(uCamYaw != 0.0){ rot += uCamYaw*0.0174533; }
    v.xz *= mat2(cos(rot),-sin(rot),sin(rot),cos(rot));
    rv.xz *= mat2(cos(rot),-sin(rot),sin(rot),cos(rot));
    p -= rv;
    if(uFold > 0.0){
        float fa = uFold / 100.0;
        float fh0 = camY + 6.0 * (uFoldHeight / 100.0);
        float fb = uFoldBend / 100.0;
        gMaxT = max(4.2, (1.6 * (uTowerVariance / 100.0) + 0.5) * (uTowerScale / 100.0) * 2.0) + 0.1;
        gFoldH = fh0 + 60.0 * (1.0 - fa) * (1.0 - fa);
        gFoldOff = vec2(uFoldShift * 0.37, uFoldShift * 0.23);
        gCam = p.xz;
        gFwd = vec2(cos(rot0), sin(rot0));
        gBendCap = 0.45 * fh0 * fb;
        gBendK = 1.0 / (1.0 + 0.045 * fh0 * fb);
        gWallD = 0.0;
        if(uFoldWalls > 0.0){ float fw = uFoldWalls / 100.0; gWallD = gMaxT + 2.0 + 60.0 * (1.0 - fw) * (1.0 - fw); }
    }
    vec3 c = color(p,v);
    float objA = gSky > 0.5 ? 0.0 : gWireA;
    if(uFold > 0.0 || uFog > 0.0){ objA *= 1.0 - gFog; }
    return vec4(c, objA);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    vec4 s = sampleImage(fragCoord + vec2(0.5,0.0));
    fragColor = vec4(s.rgb, mix(s.a, 1.0, uSlotIsA));
}`
}

,
{
  name: "Flickering Crystals (tdSfRd)",
  ch: ["","","",""],
  src: `// Shadertoy tdSfRd "Flickering crystals" by jarble — 単一パスそのまま移植(入力なし・手続き)。
//   iMouse 無し。背景(レイミス)は alpha=0 → Slot B で透過(Slot A は黒背景)。
// @param uShellAmp 60..140 = 100 @desc 同心の殻の厚み (%)。大きいほど殻の間が開く
// @param uShellFreq 60..160 = 100 @desc 同心の殻の間隔の細かさ (%)
// @param uHashScale 50..200 = 100 @desc 結晶のきめを作る微小ノイズの大きさ (%)
// @param uCellFreq 70..150 = 100 @desc 結晶面の繰り返しの細かさ (%)
// @param uShiftX -200..200 = 0 @desc 結晶場の横ずらし (%)
// @param uShiftY 0..200 = 0 @desc 結晶場の縦ずらし (%)
// @param uStretchZ 50..200 = 100 @desc 奥行き方向の引き伸ばし (%)
// @param uTwist -200..200 = 0 @desc 奥行きに沿ったねじれ (%)。0 でなし
// @param uCamHeight 80..180 = 100 @desc カメラの高さ (%)。小さいほど水平寄りに見る
// @param uCamDist 60..150 = 100 @desc カメラまでの距離 (%)。大きいほど引く
// @param uColorCell 30..300 = 100 @desc 色のまだら模様の大きさ (%)
// @param uShine 20..400 = 100 @desc ハイライトの絞り (%)。大きいほど鋭い
// @param uSpecular 0..300 = 100 @desc ハイライトの強さ (%)
// @param uSurfThick 30..300 = 100 @desc 結晶の殻の厚み (表面と判定する距離) (%)
// @param uCamYaw -30..30 = 0 @desc カメラを横へ回り込ませる角度 (度)
// @param uCamRoll -30..30 = 0 @desc 画面の傾き (度)
// @param uLightAzimuth -90..90 = 0 @desc 光の向き。左右の回転 (度)
// @param uLightHeight -100..100 = 0 @desc 光の高さ。正で上、負で下
// @param uLightPower 20..250 = 100 @desc 光の強さ (%)
// @param uAmbientLevel 0..250 = 100 @desc 環境光の量 (%)。小さいほど影が深い
// @param uFogAmount 0..60 = 0 @desc 奥へ向かう霧の濃さ (%)。0 でなし
// @param uFogColor color = #000000 @desc 霧の色
// @param uCrystalTint color = #ffffff @desc 結晶の色。掛け算 (白で元の色)
// @param uSpecTint color = #ffffff @desc ハイライトの色。掛け算 (白で元の色)
// @param uColorSteps 0..5 = 0 @desc 結晶色の段数。0 でなめらか
// @param uVignetteAmount 0..100 = 0 @desc 周辺を暗くする量 (%)
// @param uGrainAmount 0..60 = 0 @desc 粒状ノイズの量 (%)
uniform float uSlotIsA;
uniform float uShellAmp; // 同心の殻の厚み (%)。上げると殻の間が開く
uniform float uShellFreq; // 同心の殻の間隔の細かさ (%)
uniform float uHashScale; // 結晶のきめを作る微小ノイズの大きさ (%)
uniform float uCellFreq; // 結晶面の繰り返しの細かさ (%)
uniform float uShiftX; // 結晶場の横ずらし (%)
uniform float uShiftY; // 結晶場の縦ずらし (%)
uniform float uStretchZ; // 奥行き方向の引き伸ばし (%)
uniform float uTwist; // 奥行きに沿ったねじれ (%)。0 でなし
uniform float uCamHeight; // カメラの高さ (%)。0 で水平から見る
uniform float uCamDist; // カメラまでの距離 (%)
uniform float uColorCell; // 色のまだら模様の大きさ (%)
uniform float uShine; // ハイライトの絞り (%)。上げるほど鋭い
uniform float uSpecular; // ハイライトの強さ (%)
uniform float uSurfThick; // 結晶の殻の厚み (表面と判定する距離) (%)
uniform float uCamYaw; // カメラを横へ回り込ませる角度 (度)
uniform float uCamRoll; // 画面の傾き (度)
uniform float uLightAzimuth; // 光の向き (度、左右)
uniform float uLightHeight; // 光の高さ (%)
uniform float uLightPower; // 光の強さ (%)
uniform float uAmbientLevel; // 環境光の量 (%)。小さいと影が深い
uniform float uFogAmount; // 奥へ向かう霧の濃さ (%)
uniform vec3 uFogColor; // 霧の色
uniform vec3 uCrystalTint; // 結晶の色 (掛け算)
uniform vec3 uSpecTint; // ハイライトの色 (掛け算)
uniform float uColorSteps; // 色の段数。0 で滑らか
uniform float uVignetteAmount; // 周辺を暗くする量 (%)
uniform float uGrainAmount; // 粒状ノイズの量 (%)

const int MAX_MARCHING_STEPS = 255;
const float MIN_DIST = 0.0;
const float MAX_DIST = 100.0;
const float EPSILON = 0.00001;

vec3 hash33(vec3 p3){
    p3 = fract(p3 * vec3(.1031, .1030, .0973));
    p3 += dot(p3, p3.yxz+33.33);
    return fract((p3.xxy + p3.yxx)*p3.zyx);
}

mat3 rotateY(float theta){
    float c = cos(theta);
    float s = sin(theta);
    return mat3(vec3(c, 0, s), vec3(0, 1, 0), vec3(-s, 0, c));
}

float sphereSDF(vec3 p, float r){
    return length(hash33(sin(p)/100000.0))-sin(length(p))/3.0;
}

float sceneSDF(vec3 samplePoint){
    samplePoint = samplePoint+vec3(0.0,0.0,iTime);
    return sphereSDF(samplePoint,1.0);
}

float shortestDistanceToSurface(vec3 eye, vec3 marchingDirection, float start, float end){
    float depth = start;
    for (int i = 0; i < MAX_MARCHING_STEPS; i++) {
        float dist = sceneSDF(eye + depth * marchingDirection);
        if (dist < EPSILON) return depth;
        depth += dist;
        if (depth >= end) return end;
    }
    return end;
}

vec3 rayDirection(float fieldOfView, vec2 size, vec2 fragCoord){
    vec2 xy = fragCoord - size / 2.0;
    float z = size.y / tan(radians(fieldOfView) / 2.0);
    return normalize(vec3(xy, -z));
}

vec3 estimateNormal(vec3 p){
    return normalize(vec3(
        sceneSDF(vec3(p.x + EPSILON, p.y, p.z)) - sceneSDF(vec3(p.x - EPSILON, p.y, p.z)),
        sceneSDF(vec3(p.x, p.y + EPSILON, p.z)) - sceneSDF(vec3(p.x, p.y - EPSILON, p.z)),
        sceneSDF(vec3(p.x, p.y, p.z  + EPSILON)) - sceneSDF(vec3(p.x, p.y, p.z - EPSILON))
    ));
}

vec3 phongContribForLight(vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye, vec3 lightPos, vec3 lightIntensity){
    vec3 N = estimateNormal(p);
    vec3 L = normalize(lightPos - p);
    vec3 V = normalize(eye - p);
    vec3 R = normalize(reflect(-L, N));
    float dotLN = dot(L, N);
    float dotRV = dot(R, V);
    if (dotLN < 0.0) return vec3(0.0);
    if (dotRV < 0.0) return lightIntensity * (k_d * dotLN);
    return lightIntensity * (k_d * dotLN + k_s * pow(dotRV, alpha));
}

vec3 phongIllumination(vec3 k_a, vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye){
    const vec3 ambientLight = 0.5 * vec3(1.0);
    vec3 color = ambientLight * k_a;
    vec3 light1Pos = vec3(4.0, 2.0, 4.0);
    vec3 light1Intensity = vec3(0.4);
    color += phongContribForLight(k_d, k_s, alpha, p, eye, light1Pos, light1Intensity);
    vec3 light2Pos = vec3(2.0 * sin(0.37), 2.0 * cos(0.37), 2.0);
    vec3 light2Intensity = vec3(0.4);
    color += phongContribForLight(k_d, k_s, alpha, p, eye, light2Pos, light2Intensity);
    return color;
}

mat3 viewMatrix(vec3 eye, vec3 center, vec3 up){
    vec3 f = normalize(center - eye);
    vec3 s = normalize(cross(f, up));
    vec3 u = cross(s, f);
    return mat3(s, u, -f);
}

void mainImage0( out vec4 fragColor, in vec2 fragCoord ){
    vec3 viewDir = rayDirection(45.0, iResolution.xy, fragCoord);
    vec3 eye = vec3(8.0, 5.0, 7.0);
    mat3 viewToWorld = viewMatrix(eye, vec3(0.0), vec3(0.0, 1.0, 0.0));
    vec3 worldDir = viewToWorld * viewDir;
    float dist = shortestDistanceToSurface(eye, worldDir, MIN_DIST, MAX_DIST);
    if (dist > MAX_DIST - EPSILON) { fragColor = vec4(vec3(0.0), uSlotIsA); return; }
    vjDepth = exp(-dist*0.05); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 p = eye + dist * worldDir;
    vec3 K_a = hash33(p/500.0);
    vec3 K_d = K_a;
    vec3 K_s = vec3(1.0);
    float shininess = 10.0;
    vec3 color = phongIllumination(K_a, K_d, K_s, shininess, p, eye);
    fragColor = vec4(color, 1.0);
}

// ---- 固有パラメータが既定から外れたときだけ通る経路 (既定は上の元実装をそのまま通す = 画が変わらない) ----
float sphereSDFx(vec3 p, float r){
    return length(hash33(sin(p*(uCellFreq/100.0))/(100000.0*(uHashScale/100.0))))-sin(length(p)*(uShellFreq/100.0))/(3.0*(uShellAmp/100.0));
}

float sceneSDFx(vec3 samplePoint){
    samplePoint.z *= uStretchZ/100.0;
    if(uTwist != 0.0){ float ta = samplePoint.z * uTwist / 300.0; float ca = cos(ta), sa = sin(ta); samplePoint.xy = mat2(ca, -sa, sa, ca) * samplePoint.xy; }
    samplePoint = samplePoint+vec3(0.0,0.0,iTime);
    samplePoint.xy += vec2(uShiftX, uShiftY)/50.0;
    return sphereSDFx(samplePoint,1.0);
}

float shortestDistanceToSurfaceX(vec3 eye, vec3 marchingDirection, float start, float end){
    float depth = start;
    float eps = EPSILON*(uSurfThick/100.0);
    for (int i = 0; i < MAX_MARCHING_STEPS; i++) {
        float dist = sceneSDFx(eye + depth * marchingDirection);
        if (dist < eps) return depth;
        depth += dist;
        if (depth >= end) return end;
    }
    return end;
}

vec3 estimateNormalX(vec3 p){
    return normalize(vec3(
        sceneSDFx(vec3(p.x + EPSILON, p.y, p.z)) - sceneSDFx(vec3(p.x - EPSILON, p.y, p.z)),
        sceneSDFx(vec3(p.x, p.y + EPSILON, p.z)) - sceneSDFx(vec3(p.x, p.y - EPSILON, p.z)),
        sceneSDFx(vec3(p.x, p.y, p.z  + EPSILON)) - sceneSDFx(vec3(p.x, p.y, p.z - EPSILON))
    ));
}

vec3 phongContribForLightX(vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye, vec3 lightPos, vec3 lightIntensity){
    vec3 N = estimateNormalX(p);
    vec3 L = normalize(lightPos - p);
    vec3 V = normalize(eye - p);
    vec3 R = normalize(reflect(-L, N));
    float dotLN = dot(L, N);
    float dotRV = dot(R, V);
    if (dotLN < 0.0) return vec3(0.0);
    if (dotRV < 0.0) return lightIntensity * (k_d * dotLN);
    return lightIntensity * (k_d * dotLN + k_s * pow(dotRV, alpha));
}

void mainImageX( out vec4 fragColor, in vec2 fragCoord ){
    vec3 viewDir = rayDirection(45.0, iResolution.xy, fragCoord);
    if(uCamRoll != 0.0){ float rr = uCamRoll * 0.017453293; viewDir.xy = vec2(viewDir.x*cos(rr) - viewDir.y*sin(rr), viewDir.x*sin(rr) + viewDir.y*cos(rr)); }
    vec3 eye = vec3(8.0, 5.0*(uCamHeight/100.0), 7.0)*(uCamDist/100.0);
    if(uCamYaw != 0.0){ eye = rotateY(uCamYaw * 0.017453293) * eye; }
    mat3 viewToWorld = viewMatrix(eye, vec3(0.0), vec3(0.0, 1.0, 0.0));
    vec3 worldDir = viewToWorld * viewDir;
    float dist = shortestDistanceToSurfaceX(eye, worldDir, MIN_DIST, MAX_DIST);
    if (dist > MAX_DIST - EPSILON) { fragColor = vec4(vec3(0.0), uSlotIsA); return; }
    vjDepth = exp(-dist*0.05); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 p = eye + dist * worldDir;
    vec3 K_a = hash33(p/(500.0*(uColorCell/100.0)));
    if(uColorSteps != 0.0){ K_a = floor(K_a * uColorSteps + 0.5) / uColorSteps; }
    K_a *= uCrystalTint;
    vec3 K_d = K_a;
    vec3 K_s = vec3(uSpecular/100.0) * uSpecTint;
    float shininess = 10.0*(uShine/100.0);
    vec3 color = 0.5 * (uAmbientLevel/100.0) * vec3(1.0) * K_a;
    vec3 l1 = vec3(4.0, 2.0, 4.0);
    vec3 l2 = vec3(2.0 * sin(0.37), 2.0 * cos(0.37), 2.0);
    if(uLightAzimuth != 0.0){ mat3 lr = rotateY(uLightAzimuth * 0.017453293); l1 = lr * l1; l2 = lr * l2; }
    l1.y += uLightHeight / 10.0;
    l2.y += uLightHeight / 10.0;
    vec3 li = vec3(0.4 * (uLightPower/100.0));
    color += phongContribForLightX(K_d, K_s, shininess, p, eye, l1, li);
    color += phongContribForLightX(K_d, K_s, shininess, p, eye, l2, li);
    if(uFogAmount != 0.0){ color = mix(color, uFogColor, 1.0 - exp(-dist * uFogAmount / 1000.0)); }
    if(uVignetteAmount != 0.0){ vec2 q = fragCoord / iResolution.xy - 0.5; color *= 1.0 - uVignetteAmount / 100.0 * clamp(dot(q, q) * 2.0, 0.0, 1.0); }
    if(uGrainAmount != 0.0){ color += (fract(sin(dot(fragCoord, vec2(12.9898, 78.233)) + iTime) * 43758.5453) - 0.5) * uGrainAmount / 100.0 * 0.4; }
    fragColor = vec4(color, 1.0);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    if(uShellAmp != 100.0 || uShellFreq != 100.0 || uHashScale != 100.0 || uCellFreq != 100.0 || uShiftX != 0.0 || uShiftY != 0.0 || uStretchZ != 100.0 || uTwist != 0.0 || uCamHeight != 100.0 || uCamDist != 100.0 || uColorCell != 100.0 || uShine != 100.0 || uSpecular != 100.0 || uSurfThick != 100.0 || uCamYaw != 0.0 || uCamRoll != 0.0 || uLightAzimuth != 0.0 || uLightHeight != 0.0 || uLightPower != 100.0 || uAmbientLevel != 100.0 || uFogAmount != 0.0 || uCrystalTint != vec3(1.0) || uSpecTint != vec3(1.0) || uColorSteps != 0.0 || uVignetteAmount != 0.0 || uGrainAmount != 0.0){
        mainImageX(fragColor, fragCoord);
        return;
    }
    mainImage0(fragColor, fragCoord);
}`
}

,
{
  name: "Redmond Wrinkle Petals (7lGyD1)",
  ch: ["","","",""],
  src: `// Shadertoy 7lGyD1 "The Redmond wrinkle" by ruojake (Kristian Sivonen) — 単一パス移植。
//   原作は静止なので、依頼により花びら層を回転/うねりでアニメーション化(iTime 追加)。Slot B は花弁のみ透過合成。
// @param uPetalFreq 60..160 = 100 @desc 花弁の枚数にあたる周方向の周波数 (%)。大きいほど枚数が増える
// @param uSpiral 0..220 = 100 @desc 花弁の渦巻きのねじれ (%)。0 でまっすぐ放射
// @param uWrinkleAmp 0..140 = 100 @desc 花弁の縁のうねりの大きさ (%)
// @param uHarm2 0..250 = 100 @desc 2 倍波のうねりの強さ (%)
// @param uHarm3 0..250 = 100 @desc 3 倍波のうねりの強さ (%)
// @param uRingRadius 70..140 = 100 @desc 花全体の輪の半径 (%)
// @param uRingGap 50..160 = 100 @desc 輪の層どうしの間隔 (%)
// @param uPetalThick 50..1000 = 100 @desc 花弁の線の太さ (%)
// @param uBowl 0..160 = 100 @desc 花の皿状のくぼみの深さ (%)。0 で平ら
// @param uSheetWrinkle 0..170 = 100 @desc 面のしわの深さ (%)
// @param uViewPitch 60..125 = 100 @desc カメラの見下ろし角 (%)。大きいほど深く見下ろす
// @param uFlowerTurn -180..180 = 0 @desc 花の向きを回す角度 (度)。カメラと光も一緒に回る
// @param uCamHeight 45..200 = 100 @desc カメラの高さ (%)
// @param uCamDistance 70..140 = 100 @desc カメラの距離 (%)。小さいほど寄る
// @param uFocal 60..180 = 100 @desc 画角 (%)。上げると望遠
// @param uRoll -25..25 = 0 @desc 画面の傾き (度)
// @param uLightAzimuth -180..180 = 0 @desc 光の向き。水平方向の回転 (度)
// @param uLightElevation -25..25 = 0 @desc 光の向き。上下方向の傾き (度)
// @param uShadowAmount 0..150 = 100 @desc 影の濃さ (%)。0 で影なし
// @param uHighlightMix 0..200 = 100 @desc 白いハイライトの混ざり (%)
// @param uRimAmount 0..300 = 100 @desc 縁の光り (%)
// @param uSkyGradient 0..300 = 100 @desc 背景の明暗グラデーションの強さ (%)
// @param uVignetteAmount 0..300 = 100 @desc 周辺減光の強さ (%)
// @param uBands 0..10 = 0 @desc 階調の段数。0〜2 でなめらか / 3 以上で等高線風
// @param uGrain 0..100 = 0 @desc 粒状ノイズの量 (%)
// @param uShadeTint color = #ffffff @desc 影側の青への色の掛け (白で元と同じ)
// @param uLitTint color = #ffffff @desc 光側の青への色の掛け (白で元と同じ)
// @param uSkyTint color = #ffffff @desc 背景色への掛け (白で元と同じ)
uniform float uSlotIsA;
uniform float uPetalFreq;   // 花弁の枚数にあたる周方向の周波数 (%)
uniform float uSpiral;      // 花弁の渦巻きのねじれ (%)。0 でまっすぐ放射
uniform float uWrinkleAmp;  // 花弁の縁のうねりの大きさ (%)
uniform float uHarm2;       // 2 倍波のうねりの強さ (%)
uniform float uHarm3;       // 3 倍波のうねりの強さ (%)
uniform float uRingRadius;  // 花全体の輪の半径 (%)
uniform float uRingGap;     // 輪の層どうしの間隔 (%)
uniform float uPetalThick;  // 花弁の線の太さ (%)
uniform float uBowl;        // 花の皿状のくぼみの深さ (%)。0 で平ら
uniform float uSheetWrinkle; // 面のしわの深さ (%)
uniform float uViewPitch;   // カメラの見下ろし角 (%)
uniform float uFlowerTurn;  // 花の向きを固定で回す角度 (度)
uniform float uCamHeight;   // カメラの高さ (%)。見下ろし角と合わせて構図が変わる
uniform float uCamDistance; // カメラの距離 (%)。小さいほど寄る
uniform float uFocal;       // 画角 (%)。上げると望遠
uniform float uRoll;        // 画面の傾き (度)
uniform float uLightAzimuth; // 光の向き: 水平方向の回転 (度)
uniform float uLightElevation; // 光の向き: 上下方向の傾き (度)
uniform float uShadowAmount; // 影の濃さ (%)。0 で影なし
uniform float uHighlightMix; // 白いハイライトの混ざり (%)
uniform float uRimAmount;   // 縁の光り (%)
uniform float uSkyGradient; // 背景の明暗グラデの強さ (%)
uniform float uVignetteAmount; // 周辺減光の強さ (%)
uniform float uBands; // 階調の段数。0〜2 でなめらか / 3 以上で等高線風
uniform float uGrain; // 粒状ノイズの量 (%)
uniform vec3 uShadeTint; // 影側の青への色の掛け (白で元と同じ)
uniform vec3 uLitTint; // 光側の青への色の掛け (白で元と同じ)
uniform vec3 uSkyTint; // 背景の色への掛け (白で元と同じ)
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c,-s,s,c); }

float scene(vec3 p){
    p.xz *= rot(.2 + iTime*0.10);                       // 全体をゆっくり回転
    float a = atan(p.z, p.x) * (2.5 * (uPetalFreq / 100.0));
    a += length(p.xz) * (1.3 * (uSpiral / 100.0)) + iTime*0.6;                // 花びらの波が周方向に流れる
    p.xz *= 1. + (sin(a) + sin(a * 2.) * (.5 * (uHarm2 / 100.0)) + sin(a * 3.) * (.25 * (uHarm3 / 100.0))) * (.25 * (uWrinkleAmp / 100.0));
    float t = abs(abs(abs(abs(abs(length(p.xz) - .5 * (uRingRadius / 100.0)) - .4 * (uRingGap / 100.0)) - .2) - .1) - .05) - .001 * (uPetalThick / 100.0);
    return max(t, p.y + 1. - (length(p.xz) * (.4 * (uBowl / 100.0)) - .1) - (.2 * (uSheetWrinkle / 100.0)) * dot(sin(p.xz * 2.5), vec2(p.z * 3. + .5)));
}

vec3 normal(vec3 p, float d){
    const vec2 e = vec2(.00075,0);
    return normalize(d - vec3(scene(p - e.xyy), scene(p - e.yxy), scene(p - e.yyx)));
}

float shadow(vec3 ro, vec3 rd){
    float res = 1.;
    float t = 0.;
    for(int i = 0; i < 96; ++i){                          // 160→96 に短縮
        float d = scene(ro+rd*t);
        res = min(res, 8.*d/t);
        t += d;
    }
    return max(res,0.);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    vec2 uv = (fragCoord - iResolution.xy * .5) / iResolution.y;
    if(uRoll != 0.0){ uv *= rot(uRoll*0.0174533); }
    float dth = fract(dot(fragCoord, vec2(.155013, .61233)));
    vec3 col = vec3(.75 + uv.y * .5),
          ro = vec3(0,.5,-2),
          rd = normalize(vec3(uv, 1)),
          p;
    if(uCamHeight != 100.0){ ro.y = .5*(uCamHeight/100.0); }
    if(uCamDistance != 100.0){ ro.z = -2.*(uCamDistance/100.0); }
    if(uFocal != 100.0){ rd = normalize(vec3(uv, uFocal/100.0)); }
    if(uSkyGradient != 100.0){ col = vec3(.75 + uv.y * .5*(uSkyGradient/100.0)); }
    if(uSkyTint != vec3(1.0)){ col *= uSkyTint; }
    rd.yz *= rot(.45 * (uViewPitch / 100.0));
    if(uFlowerTurn != 0.0){ mat2 fr = rot(uFlowerTurn*0.0174533); ro.xz *= fr; rd.xz *= fr; }
    float i, d = 0., t = dth * .2, hit = 0.;
    for(i = 0.; i < 1. && t < 12.; i += 1./256.){        // 512→256 に短縮
        p = ro + rd * t;
        d = scene(p)*.33;
        if (abs(d) < .0001){ hit = 1.; break; }
        t += d;
    }
    if (hit > .5){
        vjDepth = clamp(1. - (t - (length(ro) - 1.2)) / 2.4, 0., 1.); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
        vec3 n = normal(p,d);
        vec3 ld = normalize(vec3(1,1,-1));
        if(uLightAzimuth != 0.0 || uLightElevation != 0.0){
            float la = uLightAzimuth*0.0174533; float le = uLightElevation*0.0174533;
            vec3 l0 = vec3(1.0*cos(la) + 1.0*sin(la), 1.0, 1.0*sin(la) - 1.0*cos(la));
            float lr = length(l0.xz);
            float lel = atan(l0.y, lr) + le;
            float ll = length(l0);
            ld = normalize(vec3(l0.x/lr*cos(lel)*ll, sin(lel)*ll, l0.z/lr*cos(lel)*ll));
        }
        if(uFlowerTurn != 0.0){ ld.xz *= rot(uFlowerTurn*0.0174533); }
        float frn = pow(1. - max(dot(rd,-n), 0.), 16.);
        float l = dot(ld,n) * .5 + .5;
        l *= l;
        float shd = shadow(p + n * .001, ld);
        if(uShadowAmount != 100.0){ shd = max(mix(1.0, shd, uShadowAmount/100.0), 0.0); }
        l *= shd;
        float rimK = .5;
        if(uRimAmount != 100.0){ rimK = .5*(uRimAmount/100.0); }
        l = max(l, frn * rimK);
        vec3 cDark = vec3(.05, .1, .2);
        vec3 cLit = vec3(.1,.3,1.);
        if(uShadeTint != vec3(1.0)){ cDark *= uShadeTint; }
        if(uLitTint != vec3(1.0)){ cLit *= uLitTint; }
        col = mix(cDark, cLit, sqrt(l));
        float hiK = .75;
        if(uHighlightMix != 100.0){ hiK = .75*(uHighlightMix/100.0); }
        col = mix(col, vec3(l), clamp(l*l*hiK, 0.0, 1.0));
    }
    float vgK = pow(length(fragCoord / iResolution.xy - .5), 3.);
    if(uVignetteAmount != 100.0){ vgK *= uVignetteAmount/100.0; }
    col *= 1. - vgK;
    if(uBands >= 3.0){ float nb = floor(uBands + 0.5); col = floor(col * nb + 0.5) / nb; }
    if(uGrain != 0.0){ col += (fract(sin(dot(fragCoord + fract(iTime)*100.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (uGrain/100.0) * 0.15; }
    fragColor = vec4(col + dth / 255., mix(hit, 1.0, uSlotIsA));
}`
}
,
{
  name: "Distant Rings of Light (3ssfD8)",
  ch: ["","","",""],
  src: `// Shadertoy 3ssfD8 "distantringsoflight" by nabr — Image パスのみ移植(Sound パスは音声合成のため除外)。Slot B はリングのみ透過合成。
// @param uRings 1..6 = 6 @desc 重ねるリングの数 (1〜6)
// @param uRingRadius 30..300 = 100 @desc リングの半径 (%)
// @param uRingWidth 25..400 = 100 @desc リングの太さ (%)
// @param uPlaneTilt 0..300 = 100 @desc リング面の初期の傾き (%)。0 で正面向きにそろう
// @param uSpread -200..400 = 100 @desc リングごとのずれ (%)。0 で全部が同じ所に重なる。負で逆向き
// @param uDepth 40..250 = 100 @desc カメラからリングまでの距離 (%)。遠近のつき方が変わる
// @param uBreathe 0..400 = 100 @desc 奥行きの呼吸の振れ幅 (%)
// @param uLightZ 0..500 = 100 @desc ハイライトの光源の高さ (%)。0 で真横から当たる
// @param uFlare 0..200 = 100 @desc リングの橙のハイライトの強さ (%)
// @param uInkDepth 20..100 = 100 @desc 墨の濃さ (反転の深さ) (%)。下げると白っぽく淡くなる
// @param uRoll -180..180 = 0 @desc 画面の回転 (度)
// @param uCenterX -60..60 = 0 @desc 視線の中心の左右 (%)
// @param uCenterY -60..60 = 0 @desc 視線の中心の上下 (%)
// @param uRigX -100..100 = 0 @desc リング群の左右へのずれ (%)。奥へ行くほど流れる
// @param uRigY -100..100 = 0 @desc リング群の上下へのずれ (%)
// @param uRingPhase -60..60 = 0 @desc リング面の回転の位相 (度)
// @param uLightPhase -180..180 = 0 @desc ハイライトの光源が回る位相 (度)
// @param uBreathePhase -180..180 = 0 @desc 奥行きの呼吸の位相 (度)
// @param uFlareSharp 40..300 = 100 @desc 橙のハイライトの鋭さ (%)。上げると芯だけ光る
// @param uBgSway 0..800 = 100 @desc 地の色の揺れの振れ幅 (%)
// @param uVignette 0..100 = 0 @desc 周辺減光 (%)
// @param uGrain 0..100 = 0 @desc 粒状のざらつき (%)
// @param uInkColor color = #ffffff @desc リングと地の墨色への掛け (白で元と同じ)
// @param uPaperColor color = #ffffff @desc 地の紙色への掛け (白で元と同じ)
// @param uFlareColor color = #ffffff @desc ハイライトの橙色への掛け (白で元と同じ)
uniform float uSlotIsA;
uniform float uRings;      // 重ねるリングの数。既定 6
uniform float uRingRadius; // リングの半径 (%)
uniform float uRingWidth;  // リングの太さ (%)
uniform float uPlaneTilt;  // リング面の初期の傾き (%)。0 で正面向きにそろう
uniform float uSpread;     // リングごとのずれ (%)。0 で全部が同じ所に重なる / 負で逆向き
uniform float uDepth;      // カメラからリングまでの距離 (%)。遠近のつき方が変わる
uniform float uBreathe;    // 奥行きの呼吸の振れ幅 (%)
uniform float uLightZ;     // ハイライトの光源の高さ (%)。0 で真横から当たる
uniform float uFlare;      // リングの橙のハイライトの強さ (%)
uniform float uInkDepth;   // 反転の深さ (%)。下げると白っぽく淡くなる
uniform float uRoll;       // 画面の回転 (度)
uniform float uCenterX;    // 視線の中心の左右 (%)
uniform float uCenterY;    // 視線の中心の上下 (%)
uniform float uRigX;       // リング群の左右へのずれ (%)。奥へ行くほど流れる
uniform float uRigY;       // リング群の上下へのずれ (%)
uniform float uRingPhase;  // リング面の回転の位相 (度)
uniform float uLightPhase; // ハイライトの光源の回る位相 (度)
uniform float uBreathePhase; // 奥行きの呼吸の位相 (度)
uniform float uFlareSharp; // 橙のハイライトの鋭さ (%)。上げると芯だけ光る
uniform float uBgSway;     // 地の色の揺れの振れ幅 (%)
uniform float uVignette;   // 周辺減光 (%)
uniform float uGrain;      // 粒状のざらつき (%)
uniform vec3 uInkColor;    // リング・地の墨色のティント
uniform vec3 uPaperColor;  // 地の紙色のティント
uniform vec3 uFlareColor;  // ハイライトの橙色のティント
void mainImage(out vec4 O, in vec2 U){
    #define t iTime
    vec2 R = iResolution.xy;
    vec2 q0 = (U - .5 * R) / min(R.x, R.y);
    if(uRoll != 0.0){ float ra = uRoll * 0.0174533; q0 = mat2(cos(ra), sin(ra), -sin(ra), cos(ra)) * q0; }
    q0 -= vec2(uCenterX, uCenterY) / 100.0;
    vec3 d = vec3(q0, .5+(sin(t + uBreathePhase * 0.0174533)*.1+.1) * (uBreathe / 100.0));
    vec3 dn = vec3(.314 * (uPlaneTilt / 100.0), 1.57 * (uPlaneTilt / 100.0), 6.28), dc = vec3(uRigX / 100.0, uRigY / 100.0, 3.0 * (uDepth / 100.0)), c = vec3(sin(t) * .3 * (uBgSway / 100.0), .2, .89);
    float ringAlpha = 0., ringZ = 0.;
    int nr = int(uRings + 0.5);
    for (int i = 0; i < 6; ++i){
      if (i < nr){
        float rt = .5 * t + uRingPhase * 0.0174533;
        dn = (cos(rt) * dn - sin(rt) * vec3(dn.y, -dn.x, cos(rt)));
        vec3 D = dot(dn, dc - d) / dot(dn, d) * d - dc;
        float r = 1. - length(3. * (uRingRadius / 100.0) - dot(D, D)) * (100.0 / uRingWidth);
        if (r > .5){
            vec3 p = r * D + d;
            vec3 l = normalize(20. * vec3(cos(t + uLightPhase * 0.0174533), sin(t + uLightPhase * 0.0174533), uLightZ / 100.0));
            float hl = max(0., 1. - dot(l + p, -p));
            if(uFlareSharp != 100.0) hl = pow(hl, uFlareSharp / 100.0);
            c = .58 - length(r) + vec3(1, .415, .1) * uFlareColor * (uFlare / 100.0) * hl;
            { float ra2 = smoothstep(.5, .72, r); if(ra2 >= ringAlpha) ringZ = D.z; ringAlpha = max(ringAlpha, ra2); }
        }
        d += dot(-.0215 * (uSpread / 100.0) * dc, 2. * d) * dc;
      }
    }
    vjDepth = (ringAlpha > 0.) ? clamp(.5 - ringZ * .28, .02, 1.) : 0.; // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    c = uPaperColor - dot(vec3(.2, .5, 1), c) * vec3(.9 * (uInkDepth / 100.0)) * uInkColor;
    if(uVignette != 0.0) c *= 1. - (uVignette / 100.0) * clamp(dot(q0, q0) * 1.6, 0., 1.);
    if(uGrain != 0.0){ vec2 gp = floor(U); c += (fract(sin(dot(gp, vec2(12.9898, 78.233)) + iTime) * 43758.5453) - .5) * (uGrain / 100.0) * .5; }
    O = vec4(c, mix(ringAlpha, 1.0, uSlotIsA));
    #undef t
}`
}
,
{
  name: "Cellular Tiling Clouds (NscSWs)",
  ch: ["","","",""],
  src: `// Shadertoy NscSWs "BRM Cellular Tiling Based Clouds" by intrakits — 単一パス移植。
//   ボリューメトリックが極めて重いため march 反復を大幅短縮(666→96 / light を固定2回)。不透明。
#define _StepSize 560.
#define _VolDepth 80000.0
#define _DensityThreshold .1
#define _DensityMultiplier .00005
#define _DarknessThreshold .52
#define _LightAbsorbtion 100.
#define _LightAbsorbtionTowardsSun 100.
#define _PhaseVal 100.
// @param uBigCell 60..150 = 100 @desc 大きな雲粒の格子の細かさ (%)
// @param uSmallCell 70..200 = 100 @desc 小さな雲粒の格子の細かさ (%)
// @param uCoverCut 60..150 = 100 @desc 雲の発生しやすさ (%)。上げると雲がまばらになる
// @param uDensityGain 50..300 = 100 @desc 雲の濃さ (%)
// @param uLayerWave 0..250 = 100 @desc 雲の層の高さのうねり (%)
// @param uCloudThick 70..160 = 100 @desc 雲の層の厚み (%)
// @param uBlobSoft 40..130 = 100 @desc 雲塊の境の広がり (%)
// @param uBlobScale 90..200 = 100 @desc 雲塊の大きさの細かさ (%)
// @param uFlightSwing 0..200 = 100 @desc カメラの上下の振れ幅 (%)
// @param uShadowFloor 0..160 = 100 @desc 雲の下側の影の明るさの下限 (%)
// @param uSunAzimuth -180..180 = 0 @desc 太陽の水平方向の回転 (度)。後ろへ回すと逆光
// @param uSunElevation -40..40 = 0 @desc 太陽の高さの上げ下げ (度)
// @param uSunHalo 0..300 = 100 @desc 太陽まわりの広いにじみの強さ (%)
// @param uHorizonGlow 0..200 = 0 @desc 地平線の暖色の光 (%)。0 でなし
// @param uAbsorb 70..250 = 100 @desc 雲の不透明さ (%)。上げると雲が白く詰まる
// @param uShadowDepth 50..200 = 100 @desc 雲の内側の影の濃さ (%)
// @param uLightReach 50..200 = 100 @desc 影を測る距離 (%)。上げると雲の奥まで影が届く
// @param uCamYaw -40..40 = 0 @desc カメラの左右の振り (度)
// @param uCamPitch -15..25 = 0 @desc カメラの上下の振り (度)。正で見上げる
// @param uCamRoll -30..30 = 0 @desc 画面の傾き (度)
// @param uFocal 60..160 = 100 @desc 画角 (%)。上げると望遠
// @param uVignetteAmount 0..100 = 0 @desc 周辺減光の強さ (%)
// @param uGrain 0..100 = 0 @desc 粒状ノイズの量 (%)
// @param uBands 0..10 = 0 @desc 階調の段数。0〜2 でなめらか / 3 以上で等高線風
// @param uSkyTint color = #ffffff @desc 空の青への色の掛け (白で元と同じ)
// @param uSunTint color = #ffffff @desc 太陽まわりのにじみの色への掛け (白で元と同じ)
// @param uCloudTint color = #ffffff @desc 雲の色への掛け (白で元と同じ)
// @param uShadowTint color = #ffffff @desc 雲の暗部への色の掛け (白で元と同じ)
uniform float uBigCell;      // 大きな雲粒の格子の細かさ (%)
uniform float uSmallCell;    // 小さな雲粒の格子の細かさ (%)
uniform float uCoverCut;     // 雲の発生しやすさ (%)。上げると雲がまばらに
uniform float uDensityGain;  // 雲の濃さ (%)
uniform float uLayerWave;    // 雲の層の高さのうねり (%)
uniform float uCloudThick;   // 雲の層の厚み (%)
uniform float uBlobSoft;     // 雲塊の境の広がり (%)
uniform float uBlobScale;    // 雲塊の大きさの細かさ (%)
uniform float uFlightSwing;  // カメラの上下の振れ幅 (%)
uniform float uShadowFloor;  // 雲の下側の影の明るさの下限 (%)
uniform float uSunAzimuth;   // 太陽の水平方向の回転 (度)。後ろへ回すと逆光
uniform float uSunElevation; // 太陽の高さの上げ下げ (度)
uniform float uSunHalo;      // 太陽まわりの広いにじみの強さ (%)
uniform float uHorizonGlow;  // 地平線の暖色の光 (%)。0 でなし
uniform float uAbsorb;       // 雲の不透明さ (%)。上げると雲が白く詰まる
uniform float uShadowDepth;  // 雲の内側の影の濃さ (%)
uniform float uLightReach;   // 影を測る距離 (%)。上げると雲の奥まで影が届く
uniform float uCamYaw;       // カメラの左右の振り (度)
uniform float uCamPitch;     // カメラの上下の振り (度)。正で見上げる
uniform float uCamRoll;      // 画面の傾き (度)
uniform float uFocal;        // 画角 (%)。上げると望遠
uniform float uVignetteAmount; // 周辺減光の強さ (%)
uniform float uGrain;        // 粒状ノイズの量 (%)
uniform float uBands;        // 階調の段数。0〜2 でなめらか / 3 以上で等高線風
uniform vec3 uSkyTint;       // 空の青への色の掛け (白で元と同じ)
uniform vec3 uSunTint;       // 太陽まわりのにじみの色への掛け (白で元と同じ)
uniform vec3 uCloudTint;     // 雲の色への掛け (白で元と同じ)
uniform vec3 uShadowTint;    // 雲の暗部への色の掛け (白で元と同じ)

mat3 m = mat3(0.00, 1.60, 1.20, -1.60, 0.72, -0.96, -1.20, -0.96, 1.28);
vec2 cloudHeight = vec2(-2000.,2000.);
vec3 lightDir = normalize(vec3(0.1,.1,.5));

float drawSphere(in vec3 p){ p = fract(p)-.5; return dot(p, p); }

float cellTile(in vec3 p){
    float c = .25;
    c = min(c, drawSphere(p - vec3(.81, .62, .53)));
    c = min(c, drawSphere(p - vec3(.39, .2, .11)));
    c = min(c, drawSphere(p - vec3(.62, .24, .06)));
    c = min(c, drawSphere(p - vec3(.2, .82, .64)));
    p *= 1.4142;
    c = min(c, drawSphere(p - vec3(.48, .29, .2)));
    c = min(c, drawSphere(p - vec3(.06, .87, .78)));
    c = min(c, drawSphere(p - vec3(.6, .86, .0)));
    c = min(c, drawSphere(p - vec3(.18, .44, .58)));
    return (c*4.);
}

vec3 camera(float time){
    return vec3(0,5000.*(uFlightSwing/100.0)*sin(iTime),time*2000.);
}

float getDensity(vec3 pos){
    float n1 = smoothstep(.7,.1,cellTile(pos*(.00005*(uBigCell/100.0))));
    float n2 = smoothstep(0.,.5,cellTile(pos*(.0001*(uSmallCell/100.0))));
    float alpha = smoothstep(0.5*(uCoverCut/100.0), 1.0,n1*n2);
    alpha = max(0.,alpha-_DensityThreshold)*(_DensityMultiplier*(uDensityGain/100.0));
    return alpha;
}

float cloudEnvelope(vec3 p){
    // 上下の存在範囲は維持し、雲塊ごとに中心高度と厚みを変えて円盤化を防ぐ
    float warpA = sin(p.x*.00047 + p.z*.00029);
    float warpB = sin(p.z*.00053 - p.x*.00031 + 1.3);
    float centerWarp = 760.*(uLayerWave/100.0)*(.62*warpA + .38*warpB);
    float thicknessWave = .5+.5*sin(p.x*.00041-p.z*.00027+.4);
    float halfHeight = mix(1050.,1900.,thicknessWave)*(uCloudThick/100.0);
    float localY = abs(p.y+centerWarp);
    float verticalShape = 1.-smoothstep(halfHeight-900.,halfHeight,localY);
    float globalBounds = smoothstep(cloudHeight.x-1000.,cloudHeight.x-100.,p.y)
                       *(1.-smoothstep(cloudHeight.y+100.,cloudHeight.y+1000.,p.y));

    // 複数の大きな3D雲塊を集め、連続した一枚面ではない中央層を作る
    float a = dot(p,vec3(.00013,.00009,.00011))*(uBlobScale/100.0);
    float b = dot(p,vec3(-.00008,.00015,.00010))*(uBlobScale/100.0) + 1.7;
    float c = dot(p,vec3(.00011,-.00007,.00016))*(uBlobScale/100.0) + 3.1;
    float macro = .5 + (sin(a)+sin(b)+sin(c))/6.;
    float volumeBreakup = smoothstep(.44*(uBlobSoft/100.0),.66,macro);
    return verticalShape*globalBounds*volumeBreakup;
}

float fbm(vec3 p){
    float envelope = cloudEnvelope(p);
    if(envelope < .001) return 0.;
    float f = 0.5000 * getDensity(p); p = m * p;
    f += 0.2500 * getDensity(p); p = m * p;
    f += 0.1666 * getDensity(p); p = m * p;
    f += 0.0834 * getDensity(p);
    return f*envelope;
}

float lightmarch(vec3 pos){
    float totalDensity = 0.;
    float lstep = 400.;
    if(uLightReach != 100.0){ lstep = 400.*(uLightReach/100.0); }
    for(int i=0;i<2;i++){                                  // light march を固定2回に
        pos += lightDir * lstep;
        totalDensity += max(0., fbm(pos)*lstep);
    }
    float shAbs = _LightAbsorbtionTowardsSun;
    if(uShadowDepth != 100.0){ shAbs = _LightAbsorbtionTowardsSun*(uShadowDepth/100.0); }
    float transmittance = exp(-totalDensity * shAbs);
    return (_DarknessThreshold*(uShadowFloor/100.0)) + transmittance * (1.-(_DarknessThreshold*(uShadowFloor/100.0)));
}

void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    vec2 uv = 2. * fragCoord.xy / iResolution.xy - 1.0;
    uv.x *= iResolution.x / iResolution.y;
    if(uCamRoll != 0.0){ float cr = uCamRoll*0.0174533; float cc = cos(cr), cs = sin(cr); uv = mat2(cc, -cs, cs, cc) * uv; }
    if(uSunAzimuth != 0.0 || uSunElevation != 0.0){
        float sa = uSunAzimuth*0.0174533; float se = uSunElevation*0.0174533;
        vec3 l0 = normalize(vec3(0.1,.1,.5));
        vec3 l1 = vec3(l0.x*cos(sa) + l0.z*sin(sa), l0.y, -l0.x*sin(sa) + l0.z*cos(sa));
        float lr = max(length(l1.xz), 1e-4);
        float lel = atan(l1.y, lr) + se;
        lightDir = normalize(vec3(l1.x/lr*cos(lel), sin(lel), l1.z/lr*cos(lel)));
    }
    float time = (iTime + 13.5 + 44.) * 1.0;
    vec3 campos = camera(time);
    vec3 camtar = camera(time + .1);
    vec3 front = normalize(camtar - campos);
    if(uCamYaw != 0.0){ float cy = uCamYaw*0.0174533; front = normalize(vec3(front.x*cos(cy) + front.z*sin(cy), front.y, -front.x*sin(cy) + front.z*cos(cy))); }
    if(uCamPitch != 0.0){ front = normalize(front + vec3(0.0, tan(uCamPitch*0.0174533), 0.0)); }
    vec3 right = normalize(cross(front, vec3(0.0, 1.0, 0.0)));
    vec3 up = normalize(cross(right, front));
    vec3 fragAt = normalize(uv.x * right + uv.y * up + front);
    if(uFocal != 100.0){ fragAt = normalize(uv.x * right + uv.y * up + front * (uFocal/100.0)); }

    vec3 lightE = vec3(0.);
    float transmittance = 1.;
    float suma = 0.;
    float depthHit = 0.;
    // 画素ごとに開始位置をずらし、固定stepが同心円状の層として見えるのを防ぐ
    float rayJitter = fract(52.9829189*fract(dot(fragCoord,vec2(.06711056,.00583715))));
    for (int i = 0; i < 96; i++){                           // 666→96 に短縮
        float depth = (float(i)+rayJitter) * _StepSize;
        vec3 ray = campos + fragAt * depth;
        // うねりの最大幅より外だけを除外し、見える境界にはハードクリップを置かない
        if(cloudHeight.x-1000. < ray.y && ray.y < cloudHeight.y+1000.){
            float alpha = fbm(ray);
            alpha = (1.0 - suma) * alpha;
            if(alpha > 0.){
                if(depthHit == 0.) depthHit = depth;
                float lightTransmittance = lightmarch(ray);
                lightE += alpha*_StepSize*transmittance*lightTransmittance*_PhaseVal;
                float absK = _LightAbsorbtion;
                if(uAbsorb != 100.0){ absK = _LightAbsorbtion*(uAbsorb/100.0); }
                transmittance *= exp(-alpha*_StepSize*absK);
                if(transmittance < 0.01) break;
            }
            suma += alpha;
        }
    }
    vjDepth = (1.0 - transmittance) * exp(-depthHit / 20000.); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    float sundot = clamp(dot(fragAt, lightDir), 0.0, 1.0);
    vec3 col = 0.8 * (vec3(0,0,1));
    if(uSkyTint != vec3(1.0)){ col *= uSkyTint; }
    col += 0.47 * vec3(1.6, 1.4, 1.0) * pow(sundot, 350.0);
    float haloK = 0.4;
    if(uSunHalo != 100.0){ haloK = 0.4*(uSunHalo/100.0); }
    vec3 haloC = vec3(0.8, 0.9, 1.0);
    if(uSunTint != vec3(1.0)){ haloC *= uSunTint; }
    col += haloK * haloC * pow(sundot, 2.0);
    if(uHorizonGlow != 0.0){ col += vec3(1.0, 0.65, 0.35) * (uHorizonGlow/100.0) * 0.6 * exp(-abs(fragAt.y)*7.0); }
    if(uCloudTint != vec3(1.0)){ lightE *= uCloudTint; }
    if(uShadowTint != vec3(1.0)){
        float lm = clamp(dot(lightE, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
        lightE *= mix(uShadowTint, vec3(1.0), smoothstep(0.0, 0.7, lm));
    }
    col = mix(col, lightE, 1.-transmittance);
    if(uVignetteAmount != 0.0){ vec2 vq = fragCoord/iResolution.xy - 0.5; col *= 1.0 - uVignetteAmount/100.0*smoothstep(0.2, 0.75, length(vq)); }
    if(uBands >= 3.0){ float nb = floor(uBands + 0.5); col = floor(col * nb + 0.5) / nb; }
    if(uGrain != 0.0){ col += (fract(sin(dot(fragCoord + fract(iTime)*100.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (uGrain/100.0) * 0.15; }
    fragColor = vec4(col,1.0);
}`
}

,
{
  name: "2D Fern Fractal (3tyyzy)",
  ch: ["","","",""],
  src: `// Shadertoy 3tyyzy "2D fern fractal" by jarble。https://www.shadertoy.com/view/3tyyzy
// 原作コードそのまま (2026-07-25 に Shadertoy から再取得)。変更点は iTime に speed を掛けるだけ。
// @param speed 0..3 = 1 @desc 動きの速さ。0 で止まる
// @param uFernBend 85..125 = 100 @desc 葉の曲がりの基準値 (%)
// @param uFernGrow 85..125 = 100 @desc 世代ごとの縮み方 (%)
// @param uFernSplit 85..125 = 100 @desc 枝分かれの分母 (%)
// @param uFernKink 70..140 = 100 @desc 枝の折れの細かさ (%)
// @param uFernSkew 70..140 = 100 @desc 葉のずれの周期 (%)
// @param uFernPush 85..125 = 100 @desc 世代ごとの平行移動量 (%)
// @param uFernFeed 70..130 = 100 @desc 前チャンネルの色を座標へ戻す量 (%)
// @param uFernSlant 90..110 = 100 @desc 出力の縦横の重み (%)
// @param uFernAspect 70..140 = 100 @desc 模様の縦の伸び縮み (%)
// @param uFernLevels 1..3 = 3 @desc 枝分かれの世代数 (1〜3)
// @param uFernShear -100..100 = 0 @desc 模様の横ずれ (%)。縦位置に比例して傾く
// @param uFernSpin -300..300 = 0 @desc 中心からの距離に比例したねじれ (%)
// @param uCenterX -100..100 = 0 @desc 模様の中心の左右 (%)
// @param uCenterY -100..100 = 0 @desc 模様の中心の上下 (%)
// @param uRotate -180..180 = 0 @desc 模様全体の回転 (度)
// @param uMirror 0..2 = 0 @desc 鏡像。0 = なし / 1 = 左右 / 2 = 左右上下
// @param uChromaSplit -100..100 = 0 @desc RGB 3 面の模様をずらす量 (%)
// @param uPixelate 0..100 = 0 @desc モザイク化の粗さ (%)。0 でなし
// @param uNegFlip 0..100 = 0 @desc 負の値 (黒) を反転して見せる度合い (%)
// @param uPosterize 0..12 = 0 @desc 階調の段数。0 でなし
// @param uOutPow 40..250 = 100 @desc 出力の階調カーブの指数 (%)
// @param uEdgeDark 0..150 = 0 @desc 周辺減光 (%)。0 でなし
// @param uGrainOut 0..100 = 0 @desc 粒状ノイズ (%)。0 でなし
// @param uRedTint color = #ffffff @desc R 面の色への掛け (白で元と同じ)
// @param uGreenTint color = #ffffff @desc G 面の色への掛け (白で元と同じ)
// @param uBlueTint color = #ffffff @desc B 面の色への掛け (白で元と同じ)
uniform float speed;
uniform float uFernBend;     // 葉の曲がりの基準値 (%)
uniform float uFernGrow;     // 世代ごとの縮み方 (%)
uniform float uFernSplit;    // 枝分かれの分母 (%)
uniform float uFernKink;     // 枝の折れの細かさ (%)
uniform float uFernSkew;     // 葉のずれの周期 (%)
uniform float uFernPush;     // 世代ごとの平行移動量 (%)
uniform float uFernFeed;     // 前チャンネルの色を座標へ戻す量 (%)
uniform float uFernSlant;    // 出力の縦横の重み (%)
uniform float uFernAspect;   // 模様の縦の伸び縮み (%)
uniform float uFernLevels;   // 枝分かれの世代数
uniform float uFernShear;    // 模様の横ずれ (%)。縦位置に比例して傾く
uniform float uFernSpin;     // 中心からの距離に比例したねじれ (%)
uniform float uCenterX;      // 模様の中心の左右 (%)
uniform float uCenterY;      // 模様の中心の上下 (%)
uniform float uRotate;       // 模様全体の回転 (度)
uniform float uMirror;       // 鏡像 (0 なし / 1 左右 / 2 左右上下)
uniform float uChromaSplit;  // RGB 3 面の模様をずらす量 (%)
uniform float uPixelate;     // モザイク化の粗さ (%)。0 でなし
uniform float uNegFlip;      // 負の値 (黒) を反転して見せる度合い (%)
uniform float uPosterize;    // 階調の段数。0 でなし
uniform float uOutPow;       // 出力の階調カーブの指数 (%)
uniform float uEdgeDark;     // 周辺減光 (%)。0 でなし
uniform float uGrainOut;     // 粒状ノイズ (%)。0 でなし
uniform vec3 uRedTint;       // R 面の乗算ティント
uniform vec3 uGreenTint;     // G 面の乗算ティント
uniform vec3 uBlueTint;      // B 面の乗算ティント

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    fragColor = vec4(0.0);
    vec3 col;
    float t;
    
    int nl = int(uFernLevels + 0.5);
    bool fcustom = uFernBend != 100.0 || uFernGrow != 100.0 || uFernSplit != 100.0 || uFernKink != 100.0 || uFernSkew != 100.0 || uFernPush != 100.0 || uFernFeed != 100.0 || uFernSlant != 100.0 || uFernLevels != 3.0;
    vec2 uvb = (-fragCoord*5.0-iResolution.xy)/iResolution.y/10.0;
    {
        if(uPixelate != 0.0){ float pc = 1.0 + uPixelate * 0.06; vec2 pq = (fragCoord - 0.5*iResolution.xy) / pc; pq = (floor(pq) + 0.5) * pc; uvb = (-(pq + 0.5*iResolution.xy)*5.0-iResolution.xy)/iResolution.y/10.0; }
        vec2 fc0 = vec2(-0.35*iResolution.x/iResolution.y, -0.35);
        if(uMirror != 0.0){ uvb.x = fc0.x + abs(uvb.x - fc0.x); if(uMirror > 1.5) uvb.y = fc0.y + abs(uvb.y - fc0.y); }
        if(uRotate != 0.0){ float ra = radians(uRotate); float rc = cos(ra), rs = sin(ra); uvb = fc0 + mat2(rc, -rs, rs, rc) * (uvb - fc0); }
        if(uCenterX != 0.0 || uCenterY != 0.0){ uvb += vec2(uCenterX, uCenterY) / 100.0; }
    }
    for(int c=0;c<3;c++){
	    vec2 uv = uvb;
        if(uChromaSplit != 0.0){ uv.x += (float(c) - 1.0) * uChromaSplit / 1000.0; }
        if(uFernAspect != 100.0) uv.y *= uFernAspect / 100.0;
        if(uFernShear != 0.0) uv.x += uv.y * uFernShear / 100.0;
        if(uFernSpin != 0.0){ float ta = length(uv) * uFernSpin / 100.0; float ca = cos(ta), sa = sin(ta); uv = mat2(ca, -sa, sa, ca) * uv; }
        uv += vec2((iTime*speed)/2.0,(iTime*speed)/3.0)/8.0;
        t = (iTime*speed)+float(c)/10.;
        if(fcustom){
        float scale = 5.0 * (uFernBend / 100.0);
        float scale1 = 1.5 * (uFernGrow / 100.0);
        float scale2 = 2.0 * (uFernSplit / 100.0);
        for(int i=0;i<3;i++)
        {
          if(i < nl){
            uv=fract(uv/(scale2+fract((uv.x+uv.y)*(2.5 * (uFernKink / 100.0))))-(uv.yx/(scale2+(fract((uv.x+uv.y)*(uFernSkew / 100.0)))))/scale)*scale/1.5+scale1*scale*(uFernPush / 100.0);
            uv /= scale1;
            uv=uv.yx+col.xy*(uFernFeed / 100.0);
          }
        }
        col[c] = ((uv.x)-(uv.y)*(uFernSlant / 100.0));
        } else {
        float scale = 5.0;
        float scale1 = 1.5;
        float scale2 = 2.0;
        for(int i=0;i<3;i++)
        {
            uv=fract(uv/(scale2+fract((uv.x+uv.y)*2.5))-(uv.yx/(scale2+(fract(uv.x+uv.y))))/scale)*scale/1.5+scale1*scale;
            uv /= scale1;
        	uv=uv.yx+col.xy;
        }
     col[c] = ((uv.x)-(uv.y));
        }
	}
    
    if(uNegFlip != 0.0){ col = mix(col, abs(col), uNegFlip / 100.0); }
    if(uOutPow != 100.0){ col = sign(col) * pow(abs(col) + 1e-4, vec3(uOutPow / 100.0)); }
    if(uPosterize > 1.5){ col = floor(col * uPosterize + 0.5) / uPosterize; }
    if(uEdgeDark != 0.0){ vec2 vq = fragCoord/iResolution.xy - 0.5; col *= max(1.0 - uEdgeDark/100.0*dot(vq,vq)*2.0, 0.0); }
    if(uGrainOut != 0.0){ col += (fract(sin(dot(fragCoord, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * uGrainOut / 100.0; }
    col *= vec3(uRedTint.r, uGreenTint.g, uBlueTint.b);
    fragColor = vec4(vec3(col),1.0);
    
}`
}
,
{
  name: "Frost Mountains (7sfXW8)",
  ch: ["","","",""],
  src: `// Shadertoy 7sfXW8 "Frost Mountains" by jarble (単一パス移植)。https://www.shadertoy.com/view/7sfXW8
// @param speed 0..3 = 1 @desc 動きの速さ。0 で止まる
// @param uFoldScale 92..108 = 100 @desc 折り返しの縮尺 (%)。山の細かさ
// @param uCellRatio 94..108 = 100 @desc 折り返しセルの縦横比に効く係数 (%)
// @param uFoldDepth 4..9 = 9 @desc 折り返しを重ねる回数 (4〜9)
// @param uFoldBase 94..104 = 100 @desc 折り返しの分母の基準 (%)。山の尖り方が変わる
// @param uSkewSpan 60..160 = 100 @desc 斜め方向の歪みの広がり (%)
// @param uWarpSpan 80..125 = 100 @desc 渦状の引き込みの強さ (%)。大きいほど弱い
// @param uColorFeed 60..150 = 100 @desc 色が次の折り返しの縮尺へ戻る量 (%)
// @param uColorShift 40..160 = 100 @desc 色が座標をずらす量 (%)
// @param uStripeSlope 85..125 = 100 @desc 縞の傾き (%)
// @param uStripePeriod 85..125 = 100 @desc 縞の周期 (%)
// @param uMountainShift -200..200 = 0 @desc 山並みの位置のずれ (種)。横と縦へずれる
// @param uViewRoll -180..180 = 0 @desc 模様全体の回転 (度)
// @param uViewStretch 70..160 = 100 @desc 模様の横方向の伸び (%)
// @param uDriftDir -180..180 = 0 @desc 模様が流れる向きの回転 (度)
// @param uMountainLift -200..200 = 0 @desc 山並みの位置のずれ (種)。uMountainShift と別の方向へずれる
// @param uFeedBias 80..125 = 100 @desc 縞が前の色から受ける量 (%)
// @param uBlendDiv 97..103 = 100 @desc 色を前の折り返しと平均するときの割り (%)。濃淡の残り方が変わる
// @param uTileOffset 90..110 = 100 @desc 折り返しの継ぎ目のずれ (%)
// @param uShadowTint color = #ffffff @desc 暗部の色味。掛け算 (白で元と同じ)
// @param uLightTint color = #ffffff @desc 明部の色味。掛け算 (白で元と同じ)
// @param uPosterize 0..100 = 0 @desc 色の段階を粗くする量 (%)。0 でなめらか
// @param uGrain 0..100 = 0 @desc 粒状のざらつき (%)
// @param uEdgeDark 0..100 = 0 @desc 周辺減光の強さ (%)
uniform float speed;
uniform float uFoldScale;     // 折り返しの縮尺 (%)。山の細かさ
uniform float uCellRatio;     // 折り返しセルの縦横比に効く係数 (%)
uniform float uFoldDepth;     // 折り返しを重ねる回数。既定 9
uniform float uFoldBase;      // 折り返しの分母の基準 (%)。山の尖り方が変わる
uniform float uSkewSpan;      // 斜め方向の歪みの広がり (%)
uniform float uWarpSpan;      // 渦状の引き込みの強さ (%)。大きいほど弱い
uniform float uColorFeed;     // 色が次の折り返しの縮尺へ戻る量 (%)
uniform float uColorShift;    // 色が座標をずらす量 (%)
uniform float uStripeSlope;   // 縞の傾き (%)
uniform float uStripePeriod;  // 縞の周期 (%)
uniform float uMountainShift; // 山並みの位置のずれ (種)
uniform float uViewRoll; // 模様全体の回転 (度)
uniform float uViewStretch; // 模様の横方向の伸び (%)
uniform float uDriftDir; // 模様が流れる向きの回転 (度)
uniform float uMountainLift; // 山並みの位置のずれ (種)。uMountainShift と別の方向へずれる
uniform float uFeedBias; // 縞が前の色から受ける量 (%)
uniform float uBlendDiv; // 色を前の折り返しと平均する時の割り (%)。濃淡の残り方が変わる
uniform float uTileOffset; // 折り返しの継ぎ目のずれ (%)
uniform vec3 uShadowTint; // 暗部の色味 (掛け算のティント)
uniform vec3 uLightTint; // 明部の色味 (掛け算のティント)
uniform float uPosterize; // 色の段階を粗くする量 (%)。0 でなめらか
uniform float uGrain; // 粒状のざらつき (%)
uniform float uEdgeDark; // 周辺減光の強さ (%)
void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    fragColor = vec4(0.0);
    vec3 col;
    vec3 col_prev;
    float t = iTime*2.0*speed;
    vec2 uv = (fragCoord*10.0-iResolution.xy)/iResolution.y/10.0;
    uv += vec2(t/2.0,t/3.0)/4.0;
    if(uViewRoll != 0.0){ float vr = uViewRoll*0.0174532925; uv = mat2(cos(vr),sin(vr),-sin(vr),cos(vr))*uv; }
    if(uViewStretch != 100.0){ uv.x *= uViewStretch/100.0; }
    if(uDriftDir != 0.0){ float da = uDriftDir*0.0174532925; vec2 dv = vec2(t/2.0,t/3.0)/4.0; uv += vec2(dv.x*cos(da)-dv.y*sin(da), dv.x*sin(da)+dv.y*cos(da)) - dv; }
    if(uMountainLift != 0.0){ uv += vec2(-uMountainLift/137.0, uMountainLift/100.0); }
    if(uMountainShift != 0.0){ uv += vec2(uMountainShift/100.0, uMountainShift/137.0); }
    bool custom = uFoldScale != 100.0 || uCellRatio != 100.0 || uFoldDepth != 9.0 || uFoldBase != 100.0 || uSkewSpan != 100.0 || uWarpSpan != 100.0 || uColorFeed != 100.0 || uColorShift != 100.0 || uStripeSlope != 100.0 || uStripePeriod != 100.0 || uFeedBias != 100.0 || uBlendDiv != 100.0 || uTileOffset != 100.0;
    for(int c=0;c<3;c++){
        float scale = 5.5;
        float scale1 = 1.4;
        float s1 = scale1*scale;
        if(custom){
            scale = 5.5 * (uFoldScale / 100.0);
            scale1 = 1.4 * (uCellRatio / 100.0);
            s1 = scale1*scale;
            for(int i=0;i<9;i++)
            {
                if(i >= int(uFoldDepth + 0.5)) break;
                col_prev = col;
                uv = fract(uv/s1)*s1;
                uv=-fract(uv/(2.0*(uFoldBase / 100.0)-abs((uv.x-uv.y)/(16.0*(uSkewSpan / 100.0))))-(uv/(2.5*(uWarpSpan / 100.0)+(fract(uv.x+uv.y))))/scale)*scale/scale1+s1*(uTileOffset / 100.0);
                uv /= scale1+col.yx*(uColorFeed / 100.0);
                uv=uv.yx+col.xy*(uColorShift / 100.0);
                col[c] = (fract((.25*(uFeedBias / 100.0)*col.x+uv.y-uv.x/(2.0*(uStripeSlope / 100.0)))/(2.5*(uStripePeriod / 100.0))));
                col = (col + col_prev.yzx)/(2.0*(uBlendDiv / 100.0));
            }
        } else {
        for(int i=0;i<9;i++)
        {
            col_prev = col;
            uv = fract(uv/s1)*s1;
            uv=-fract(uv/(2.0-abs((uv.x-uv.y)/(16.0)))-(uv/(2.5+(fract(uv.x+uv.y))))/scale)*scale/scale1+s1;
            uv /= scale1+col.yx;
        	uv=uv.yx+col.xy;
            //uv.x *= -(1.0+col.x/scale);
            col[c] = (fract((.25*col.x+uv.y-uv.x/2.0)/2.5));
            col = (col + col_prev.yzx)/2.0;
        }
        }
     
	}
    
    if(uShadowTint != vec3(1.0) || uLightTint != vec3(1.0)){ col *= mix(uShadowTint, uLightTint, clamp(dot(col, vec3(0.299,0.587,0.114)),0.0,1.0)); }
    if(uPosterize != 0.0){ float pn = 10.0 - 7.0*(uPosterize/100.0); col = floor(col*pn+0.5)/pn; }
    if(uGrain != 0.0){ float gn = fract(sin(dot(fragCoord, vec2(12.9898,78.233)))*43758.5453); col = clamp(col + (gn-0.5)*(uGrain/100.0)*0.4, 0.0, 1.0); }
    if(uEdgeDark != 0.0){ vec2 vq = fragCoord/iResolution.xy; vq *= 1.0-vq; col *= mix(1.0, clamp(pow(vq.x*vq.y*5.0,0.5),0.0,1.0), uEdgeDark/100.0); }
    fragColor = vec4(vec3(col),1.0);
    
}
`
}
,
{
  name: "Cave Edge of Universe (ttfBDH)",
  ch: ["","","",""],
  src: `// Shadertoy ttfBDH "Cave at the Edge of the Universe" by jarble (単一パス移植)。https://www.shadertoy.com/view/ttfBDH
// マウスで視点回転 (M で iMouse 取得 ON)。based on https://www.shadertoy.com/view/4tcGDr
// VJ: 距離関数の入力に多段ドメインワープ (fbm 的な入れ子ワープ + 捻り) を掛けて、
// 洞窟の壁をぐちゃぐちゃに撹拌する。warpPct=0 で原作。
// @param speed 0..3 = 1 @desc 進む速さと壁の撹拌の速さ。0 で止まる
// @param warpPct 0..100 = 70 @desc 壁をうねらせるワープの振幅 (%)。0 で原作の形
// @param churnPct 0..100 = 60 @desc 撹拌の速さ (%)。ワープの時間変化が速くなる
// @param twistPct 0..100 = 45 @desc 進行方向まわりの捻り (%)
// @param steps 40..400 = 70 @desc レイマーチの歩数上限。大きいほど遠くまで描くが重い
// @param iters 6..20 = 20 @desc 壁の生成反復の回数。下げると軽いが壁が薄くなり空洞が増える
// @param stride 100..600 = 500 @desc 歩幅の倍率 (%)。大きいほど軽いが、大きすぎると壁を突き抜ける
// @param randPct 0..100 = 65 @desc ランダムネス (%)。細かい乱れと乱数位相の量
// @param seedRate 1..12 = 3 @desc 乱数位相が 1 秒に切り替わる回数
// @param uCaveWidth 85..130 = 100 @desc 通路の広さ (%)。大きいほど壁が中心へ迫る
// @param uWallBias -30..30 = 0 @desc 壁の厚みの偏り。正で空洞が増え、負で壁が厚くなる
// @param uColorPattern 40..250 = 100 @desc 壁の色の縞の細かさ (%)
// @param uColorShift -15..100 = 0 @desc 壁の色の縞の位相のずれ
// @param uFov 50..200 = 100 @desc 画角 (%)。大きいほど広角
// @param uRoll -180..180 = 0 @desc カメラの回転 (度)
// @param uLookYaw -90..90 = 0 @desc 視線の左右のずらし (度)
// @param uLookPitch -60..60 = 0 @desc 視線の上下のずらし (度)
// @param uEyeX -60..60 = 0 @desc カメラ位置の横移動。別の通路を見る
// @param uEyeY -60..60 = 0 @desc カメラ位置の縦移動
// @param uLightX -150..150 = 0 @desc 光源のカメラからの横のずれ。陰影の向きが変わる
// @param uLightY -150..150 = 0 @desc 光源のカメラからの縦のずれ
// @param uLightZ -150..150 = 0 @desc 光源のカメラからの奥行きのずれ
// @param uSpecSharp 20..400 = 100 @desc ハイライトの鋭さ (%)
// @param uRimLight 0..300 = 0 @desc 輪郭の青白いリムライトの強さ (%)
// @param uOcclusion 0..100 = 0 @desc 壁の凹みの陰の濃さ (%)
// @param uFogDensity 0..200 = 0 @desc 遠くが闇に沈む度合い (%)
// @param uGrain 0..100 = 0 @desc 画面のざらつき (%)
// @param uWallTint color = #ffffff @desc 壁の色への掛け (白で元と同じ)
// @param uSpecTint color = #ffffff @desc ハイライトの色への掛け (白で元と同じ)
uniform float speed;
uniform float warpPct;   // ワープの振幅
uniform float churnPct;  // 撹拌の速さ (時間項)
uniform float twistPct;  // 進行方向まわりの捻り
uniform float steps;     // マーチング上限 (原作は1000)
uniform float stride;    // 歩幅倍率。この式は真の距離ではないので大股でも壊れず、歩数を大幅に削れる
uniform float iters;     // 壁の生成反復 (原作=20。下げると軽いが壁が薄くなり空洞が増える)
uniform float randPct;   // ランダムネス: 値ノイズ + 乱数位相の量
uniform float seedRate;  // 1秒あたり何回 乱数位相が切り替わるか
uniform float uCaveWidth;    // 通路の広さ (%)。大きいほど壁が中心へ迫る
uniform float uWallBias;     // 壁の厚みの偏り (%)。正で空洞が増え、負で壁が厚くなる
uniform float uColorPattern; // 壁の色の縞の細かさ (%)
uniform float uColorShift;   // 壁の色の縞の位相のずれ (%)
uniform float uFov;          // 画角 (%)。大きいほど広角
uniform float uRoll;         // カメラの回転 (度)
uniform float uLookYaw;      // 視線の左右のずらし (度)
uniform float uLookPitch;    // 視線の上下のずらし (度)
uniform float uEyeX;         // カメラ位置の横移動。別の通路を見る
uniform float uEyeY;         // カメラ位置の縦移動
uniform float uLightX;       // 光源のカメラからのずれ X。陰影の向きが変わる
uniform float uLightY;       // 光源のカメラからのずれ Y
uniform float uLightZ;       // 光源のカメラからのずれ Z
uniform float uSpecSharp;    // ハイライトの鋭さ (%)
uniform float uRimLight;     // 輪郭の青白いリムライト (%)
uniform float uOcclusion;    // 壁の凹みの陰 (%)
uniform float uFogDensity;   // 遠くが闇に沈む度合い (%)
uniform float uGrain;        // 画面のざらつき (%)
uniform vec3 uWallTint;      // 壁の色へ掛けるティント
uniform vec3 uSpecTint;      // ハイライトへ掛けるティント
vec3 gLightOff;
float WT_;               // ワープ用の時刻 (mainImage で設定)
vec3 RP_;                // スナップごとに切り替わる乱数位相
float RN_;               // ランダムネス量 0..1
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }

//this is based on https://www.shadertoy.com/view/4tcGDr

#define rot(spin) mat2(cos(spin),sin(spin),-sin(spin),cos(spin))

// 原作は 1000 歩の定数ループ = ANGLE で展開されて重い。uniform 依存の上限に変換。
const float MIN_DIST = 0.0;
const float MAX_DIST = 10000.0;
const float EPSILON = 0.001;
#define ITERATIONS 20

const float size = 1000.0;


const float scale = EPSILON*10.0; //to prevent rendering artifacts

/**
 * Signed distance function describing the scene.
 * 
 * Absolute value of the return value indicates the distance to the surface.
 * Sign indicates whether the point is inside or outside the surface,
 * negative indicating inside.
 */


float sceneSDF(vec3 p) {
    p /= 20.0;
    // ---- 多段ドメインワープ: 壁をぐちゃぐちゃに撹拌する ----
    float w = warpPct*0.01;
    if(w > 0.001){
        float ct = WT_ * (0.3 + 1.7*churnPct*0.01);
        // 1段目: 大きくうねる (乱数位相を混ぜて周期の重なりを崩す)
        vec3 q = p;
        q += w*0.55*vec3(sin(p.y*0.9 + ct*0.7),
                         sin(p.z*0.8 - ct*0.5),
                         sin(p.x*1.1 + ct*0.6));
        // 2段目: 1段目の結果を入力にして細かく折る (入れ子ワープ)
        q += w*0.28*vec3(sin(q.z*2.3 - ct*1.3 + RP_.y),
                         sin(q.x*2.7 + ct*1.1 + RP_.z),
                         sin(q.y*2.1 - ct*1.7 + RP_.x));
        // 3段目: 無理数比の周波数を重ねて非周期にする (値ノイズは hash が重いので使わない)
        if(RN_ > 0.001){
            float e1 = sin(q.y*4.7321 + ct*1.9 + RP_.x) * sin(q.z*2.2361 - ct*0.7 + RP_.y);
            float e2 = sin(q.z*5.3166 - ct*2.3 + RP_.y) * sin(q.x*3.1623 + ct*0.9 + RP_.z);
            float e3 = sin(q.x*6.0828 + ct*1.7 + RP_.z) * sin(q.y*2.6458 - ct*1.1 + RP_.x);
            q += w*RN_*0.26*vec3(e1, e2, e3);
        }
        // 進行方向(z)まわりの捻り
        float tw = twistPct*0.01;
        if(tw > 0.001){
            float a = tw*(0.9*sin(p.z*0.35 + ct*0.4 + RP_.z) + 0.5*sin(p.z*0.8 - ct*0.25));
            q.xy *= mat2(cos(a), sin(a), -sin(a), cos(a));
        }
        p = q;
    }
	vec2 uv = p.xy - vec2(.5);
    float time = p.z * 2. + 15.+length(sin(uv/10.0));
    uv = sin(uv/(20.0+sin(uv.yx/20.0+time)))*3.0;
    
    float len = dot(uv, uv) * (.3 * (uCaveWidth / 100.0)) - .4;
    
    vec3 z = sin(time + vec3(.23, .19, .17));
    int NIT = int(min(iters, iResolution.y));
    for (int i = 0; i < NIT; i++) {
        z += cos(z.zxy + uv.yxy * float(i) * len);
    }
    
    float val = z.r * .06 + .3 + uWallBias * 0.002;
    val -= smoothstep(.1, -.3, len) * 1.5 + len * .3 - .4;
    return val;
}


vec3 surface_color(vec3 p)
{
    p /= scale;
    p /= 200.0;
    if(uColorPattern != 100.0){ p *= uColorPattern / 100.0; }
    return (sin(vec3(sceneSDF(p/5.0),sceneSDF(p*3.0),sceneSDF(p*2.0)) + uColorShift*0.03)/3.0+vec3(.3))*uWallTint;
}


/**
 * Return the shortest distance from the eyepoint to the scene surface along
 * the marching direction. If no part of the surface is found between start and end,
 * return end.
 * 
 * eye: the eye point, acting as the origin of the ray
 * marchingDirection: the normalized direction to march in
 * start: the starting distance away from the eye
 * end: the max distance away from the ey to march before giving up
 */
float shortestDistanceToSurface(vec3 eye, vec3 marchingDirection, float start, float end) {
    float depth = start;
    int MS = int(min(steps, iResolution.x));
    for (int i = 0; i < MS; i++) {
        float dist = sceneSDF(eye + depth * marchingDirection);
        if (dist < EPSILON) {
			return depth;
        }
        depth += dist*(stride*0.01);
        if (depth >= end) {
            return end;
        }
    }
    return end;
}
            

/**
 * Return the normalized direction to march in from the eye point for a single pixel.
 * 
 * fieldOfView: vertical field of view in degrees
 * size: resolution of the output image
 * fragCoord: the x,y coordinate of the pixel in the output image
 */
vec3 rayDirection(float fieldOfView, vec2 size, vec2 fragCoord) {
    vec2 xy = fragCoord - size / 2.0;
    float z = size.y / tan(radians(fieldOfView) / 2.0);
    return normalize(vec3(xy, -z));
}

/**
 * Using the gradient of the SDF, estimate the normal on the surface at point p.
 */
vec3 estimateNormal(vec3 p) {
    return normalize(vec3(
        sceneSDF(vec3(p.x + EPSILON, p.y, p.z)) - sceneSDF(vec3(p.x - EPSILON, p.y, p.z)),
        sceneSDF(vec3(p.x, p.y + EPSILON, p.z)) - sceneSDF(vec3(p.x, p.y - EPSILON, p.z)),
        sceneSDF(vec3(p.x, p.y, p.z  + EPSILON)) - sceneSDF(vec3(p.x, p.y, p.z - EPSILON))
    ));
}

/**
 * Lighting contribution of a single point light source via Phong illumination.
 * 
 * The vec3 returned is the RGB color of the light's contribution.
 *
 * k_a: Ambient color
 * k_d: Diffuse color
 * k_s: Specular color
 * alpha: Shininess coefficient
 * p: position of point being lit
 * eye: the position of the camera
 * lightPos: the position of the light
 * lightIntensity: color/intensity of the light
 *
 * See https://en.wikipedia.org/wiki/Phong_reflection_model#Description
 */
vec3 phongContribForLight(vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye,
                          vec3 lightPos, vec3 lightIntensity) {
    lightPos = eye;
    vec3 N = estimateNormal(p);
    vec3 L = normalize(lightPos - p);
    vec3 V = normalize(eye - p);
    vec3 R = normalize(reflect(-L, N));
    
    float dotLN = dot(L, N);
    float dotRV = dot(R, V);
    
    if (dotLN < 0.0) {
        // Light not visible from this point on the surface
        return vec3(0.0, 0.0, 0.0);
    } 
    
    if (dotRV < 0.0) {
        // Light reflection in opposite direction as viewer, apply only diffuse
        // component
        return lightIntensity * (k_d * dotLN);
    }
    return lightIntensity * (k_d * dotLN + k_s * pow(dotRV, alpha));
}

/**
 * Lighting via Phong illumination.
 * 
 * The vec3 returned is the RGB color of that point after lighting is applied.
 * k_a: Ambient color
 * k_d: Diffuse color
 * k_s: Specular color
 * alpha: Shininess coefficient
 * p: position of point being lit
 * eye: the position of the camera
 *
 * See https://en.wikipedia.org/wiki/Phong_reflection_model#Description
 */
vec3 phongIllumination(vec3 k_a, vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye) {
    const vec3 ambientLight = 0.5 * vec3(1.0, 1.0, 1.0);
    vec3 color = ambientLight * k_a;
    
    vec3 light1Pos = vec3(4.0,
                          2.0,
                          4.0);
    vec3 light1Intensity = vec3(0.8);
    
    color += phongContribForLight(k_d, k_s, alpha, p, eye,
                                  light1Pos,
                                  light1Intensity);   
    return color;
}

/**
 * Return a transform matrix that will transform a ray from view space
 * to world coordinates, given the eye point, the camera target, and an up vector.
 *
 * This assumes that the center of the camera is aligned with the negative z axis in
 * view space when calculating the ray marching direction. See rayDirection.
 */
mat3 viewMatrix(vec3 eye, vec3 center, vec3 up) {
    // Based on gluLookAt man page
    vec3 f = normalize(center - eye);
    vec3 s = normalize(cross(f, up));
    vec3 u = cross(s, f);
    return mat3(s, u, -f);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
	vec3 viewDir = rayDirection(45.0, iResolution.xy, fragCoord);
	if (uFov != 100.0) { viewDir = rayDirection(45.0*(uFov/100.0), iResolution.xy, fragCoord); }
    if (length(iMouse.xy) > 40.0) {
        viewDir.yz *= rot(3.14*0.5-iMouse.y/iResolution.y*3.14);
        viewDir.xz *= rot(3.14-iMouse.x/iResolution.x*3.14*2.0);
    }
    
    if (uRoll != 0.0) { viewDir.xy *= rot(uRoll*0.0174533); }
    if (uLookPitch != 0.0) { viewDir.yz *= rot(uLookPitch*0.0174533); }
    if (uLookYaw != 0.0) { viewDir.xz *= rot(uLookYaw*0.0174533); }
    gLightOff = vec3(uLightX, uLightY, uLightZ);
    float t1 = iTime*speed;
    WT_ = t1;
    RN_ = randPct*0.01;
    // 乱数位相: seedRate 回/秒 のタイミングで別の乱数へ急峻に切り替わる
    {
        float k = floor(t1*seedRate);
        float e = pow(fract(t1*seedRate), 5.0);
        vec3 r1 = vec3(h31(vec3(k, 1.7, 3.1)), h31(vec3(k, 5.3, 9.7)), h31(vec3(k, 13.1, 4.3)));
        vec3 r2 = vec3(h31(vec3(k+1.0, 1.7, 3.1)), h31(vec3(k+1.0, 5.3, 9.7)), h31(vec3(k+1.0, 13.1, 4.3)));
        RP_ = (mix(r1, r2, e) - 0.5) * 2.4 * RN_;
    }
	vec3 eye = vec3(-10.0-200.0,9.0-15.0,9.0*t1);
    if (uEyeX != 0.0 || uEyeY != 0.0) { eye.xy += vec2(uEyeX, uEyeY); }
    
    mat3 viewToWorld = -viewMatrix(eye, vec3(0.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0));
    
    vec3 worldDir = viewToWorld * viewDir;
    
    float dist = shortestDistanceToSurface(eye, worldDir, MIN_DIST, MAX_DIST);
    
    if (dist > MAX_DIST - EPSILON) {
        // Didn't hit anything
        fragColor = vec4(0.0, 0.0, 0.0, 0.0);
		return;
    }
    
    // The closest point on the surface to the eyepoint along the view ray
    vjDepth = exp(-dist*0.005); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 p = eye + dist * worldDir;
    
    // Use the surface normal as the ambient color of the material
    vec3 K_a = surface_color((p));
    vec3 K_d = K_a;
    vec3 K_s = vec3(1.0, 1.0, 1.0)*uSpecTint;
    float shininess = 100.0*(uSpecSharp/100.0);
    
    vec3 color = phongIllumination(K_a, K_d, K_s, shininess, p, eye);
    
    if (uRimLight != 0.0) {
        vec3 nn = estimateNormal(p);
        color += vec3(0.6, 0.75, 1.0)*pow(1.0 - max(dot(nn, -worldDir), 0.0), 3.0)*(uRimLight/100.0)*0.6;
    }
    if (uOcclusion != 0.0) {
        vec3 nn = estimateNormal(p);
        float ao = 0.0;
        for (int k = 1; k <= 3; k++) { float h = float(k)*0.04; ao += max(h - sceneSDF(p + nn*h*20.0), 0.0)/h; }
        color *= 1.0 - (uOcclusion/100.0)*clamp(ao, 0.0, 1.0);
    }
    if (uFogDensity != 0.0) { color *= exp(-dist*(uFogDensity/100.0)*0.003); }
    if (uGrain != 0.0) {
        float gn = fract(sin(dot(fragCoord + fract(iTime)*71.0, vec2(12.9898, 78.233)))*43758.5453);
        color = max(color + (uGrain/100.0)*0.3*(gn - 0.5), 0.0);
    }
    fragColor = vec4(color, 1.0);
}`
}
,
{
  name: "Fractal Foliage 3 (WtByzw)",
  ch: ["","","",""],
  src: `// Shadertoy WtByzw "Fractal foliage 3" by jarble (common+image を単一パスへ結合)。https://www.shadertoy.com/view/WtByzw
// @param uWarpAmp 40..200 = 100 @desc 地形のうねりの大きさ (%)
// @param uWarpScale 50..200 = 100 @desc うねりの波長 (%)。大きいほどゆるやか
// @param uFoldMix 30..200 = 100 @desc 折り返しに混ぜる sin 成分の量 (%)。葉の枝分かれ方が変わる
// @param uPlanetSize 80..125 = 100 @desc 葉の塊の半径 (%)。小さいと痩せる
// @param uLayerRatio 300..800 = 300 @desc 2 層目以降の細かさの倍率 (%)。300 で元の形
// @param uSecondLayer 0..200 = 100 @desc 2 層目以降の細かい葉の強さ (%)。0 で 1 層のみ
// @param uCamPitch -100..100 = 0 @desc カメラの上下の振り。100 で約 57 度
// @param uCamRoll -300..300 = 0 @desc カメラの傾き。100 で約 57 度
// @param uFov 50..200 = 100 @desc 画角 (%)。大きいほど広角
// @param uLeafVariation 0..300 = 100 @desc 葉ごとの色のばらつき (%)
// @param uShininess 20..400 = 100 @desc ハイライトの鋭さ (%)
// @param uDomainPeriod 50..200 = 100 @desc 空間の繰り返し周期 (%)。葉の塊の並びが変わる
// @param uCenterX -60..60 = 0 @desc 視線の中心の左右 (%)
// @param uCenterY -60..60 = 0 @desc 視線の中心の上下 (%)
// @param uCamYaw -300..300 = 0 @desc カメラの左右の振り。100 で約 57 度
// @param uPathX 0..25 = 0 @desc カメラ経路の横ずれ
// @param uPathY -25..25 = 0 @desc カメラ経路の上下ずれ
// @param uPathZ -100..100 = 0 @desc カメラ経路の前後ずれ
// @param uInflate -60..40 = 0 @desc 葉の肉付き。負で痩せ、正で太る
// @param uNearClip 0..500 = 0 @desc 手前をカットする距離。上げると手前の葉が消えて奥が見える
// @param uMaxDist 25..100 = 100 @desc 見通せる最大距離 (%)。下げると奥が抜ける
// @param uLightX -100..100 = 0 @desc 光源の左右へのずれ
// @param uLightY -100..100 = 0 @desc 光源の上下へのずれ
// @param uSpecAmount 0..600 = 100 @desc ハイライトの強さ (%)
// @param uAmbientLight 0..300 = 100 @desc 環境光の強さ (%)。下げると影が深い
// @param uColorFreq 30..400 = 100 @desc 葉の色の縞の細かさ (%)
// @param uColorShift -180..180 = 0 @desc 葉の色の縞のずれ (度)
// @param uFogDist 0..300 = 0 @desc 奥ほど暗くなる霞の濃さ (%)
// @param uVignette 0..100 = 0 @desc 周辺減光 (%)
// @param uGrain 0..100 = 0 @desc 粒状のざらつき (%)
// @param uBrighten 0..100 = 50 @desc 明るさの持ち上げ (%)。暗部を中心に上げて白飛びを抑える。0 で元の暗さ
// @param uLeafColor color = #ffffff @desc 葉の色への掛け (白で元と同じ)
// @param uSpecColor color = #ffffff @desc ハイライトの色。白で元と同じ
// @param uLightColor color = #ffffff @desc 光源の色への掛け (白で元と同じ)
uniform float uWarpAmp;    // 地形のうねりの大きさ (%)
uniform float uWarpScale;  // うねりの波長 (%)。大きいほどゆるやか
uniform float uFoldMix;    // 折り返しに混ぜる sin 成分の量 (%)。葉の枝分かれ方が変わる
uniform float uPlanetSize; // 葉の塊の半径 (%)。小さいと痩せる
uniform float uLayerRatio; // 2 層目の細かさの倍率 (%)。300 で元の形
uniform float uSecondLayer; // 2 層目の細かい葉の強さ (%)。0 で 1 層のみ
uniform float uCamPitch;   // カメラの上下の振り (%)。0 で元の向き
uniform float uCamRoll;    // カメラの傾き (%)。0 で水平
uniform float uFov;        // 画角 (%)
uniform float uLeafVariation; // 葉ごとの色のばらつき (%)
uniform float uShininess;  // ハイライトの鋭さ (%)
uniform float uDomainPeriod; // 空間の繰り返し周期 (%)。葉の塊の並びが変わる
uniform float uCenterX; // 視線の中心の左右 (%)
uniform float uCenterY; // 視線の中心の上下 (%)
uniform float uCamYaw; // カメラの左右の振り (%)
uniform float uPathX; // カメラ経路の横ずれ (%)
uniform float uPathY; // カメラ経路の上下ずれ (%)
uniform float uPathZ; // カメラ経路の前後ずれ (%)
uniform float uInflate; // 葉の肉付き (%)。負で痩せ、正で太る
uniform float uNearClip; // 手前をカットする距離 (%)。手前の葉が消えて奥が見える
uniform float uMaxDist; // 見通せる最大距離 (%)。下げると奥が抜ける
uniform float uLightX; // 光源の左右へのずれ (%)
uniform float uLightY; // 光源の上下へのずれ (%)
uniform float uSpecAmount; // ハイライトの強さ (%)
uniform float uAmbientLight; // 環境光の強さ (%)。下げると影が深い
uniform float uColorFreq; // 葉の色の縞の細かさ (%)
uniform float uColorShift; // 葉の色の縞のずれ (度)
uniform float uFogDist; // 奥ほど暗くなる霞の濃さ (%)
uniform float uVignette; // 周辺減光 (%)
uniform float uGrain; // 粒状のざらつき (%)
uniform float uBrighten; // 明るさの持ち上げ (%)。0 で元の暗さ
uniform vec3 uLeafColor; // 葉の色のティント
uniform vec3 uSpecColor; // ハイライトの色のティント
uniform vec3 uLightColor; // 光源の色のティント
// マウスで視点回転 (M で iMouse 取得 ON)。based on https://www.shadertoy.com/view/4tcGDr
// @param speed 0..3 = 1 @desc カメラが進む速さ。0 で止まる
uniform float speed;
#define rot(spin) mat2(cos(spin),sin(spin),-sin(spin),cos(spin))

const int MAX_MARCHING_STEPS = 500;
const float MIN_DIST = 0.0;
const float MAX_DIST = 10000.0;
const float EPSILON = 0.001;

const float size = 1000.0;


const float scale = EPSILON*10.0; //to prevent rendering artifacts

//this is based on https://www.shadertoy.com/view/4tcGDr

/**
 * Signed distance function describing the scene.
 * 
 * Absolute value of the return value indicates the distance to the surface.
 * Sign indicates whether the point is inside or outside the surface,
 * negative indicating inside.
 */

vec3 warp(vec3 p){
    vec3 a = p.zxy;
    return sin(a+0.78539816)*707.10678;
}

float planet_surface(vec3 p){
    p = (p + warp(p/1000.0))/size;
    p = (sin(p.yzx*(cos(p)+sin(p.yxz))))*size;
    return length(p) - size;
}



vec3 warp2(vec3 p){
    vec3 a = p.zxy;
    return (sin(a)+cos(a))*500.0*(uWarpAmp/100.0);
}

float planet_surface2(vec3 p){
    p = (p + warp2(p/(1000.0*(uWarpScale/100.0))))/size;
    p = (sin(p.yzx*(cos(p)+sin(p.yxz)*(uFoldMix/100.0))))*size;
    return length(p) - size*(uPlanetSize/100.0);
}

float sceneSDF2(vec3 p) {
    p /= scale;
    float result = 0.0;
    p = sin(p/(500000.0*(uDomainPeriod/100.0)))*50000.0;
    for(float i = 1.0; i < 9.0; i *= max(uLayerRatio/100.0, 1.5)){   // 倍率が 0 や 1 以下でも必ず終わる (範囲 300〜800% では従来と同じ)
        float w = 1.0;
        if(i > 1.5){ w = uSecondLayer/100.0; }
        result += planet_surface2(p*i)/(i*i)*w;
    }
    result -= uInflate*5.0;
    return result*scale;
}

float sceneSDF(vec3 p) {
    p /= scale;


    float result = 0.0;
    p = sin(p/500000.0)*50000.0;

    for(float i = 1.0; i < 9.0; i *= 3.0){
        result += planet_surface(p*i)/(i*i);
    }
    //float result = sceneSDF1(p/1000.0+sceneSDF1(p/1000.0));
    return result*scale;
}

vec3 surface_color(vec3 p)
{
    p /= scale*500.0;
    float s0 = sceneSDF(p);
    return sin(vec3(s0+.5,s0,sceneSDF(p*10.0)))/4.0+vec3(.6,.5,.2)*1.3;
}


/**
 * Return the shortest distance from the eyepoint to the scene surface along
 * the marching direction. If no part of the surface is found between start and end,
 * return end.
 * 
 * eye: the eye point, acting as the origin of the ray
 * marchingDirection: the normalized direction to march in
 * start: the starting distance away from the eye
 * end: the max distance away from the ey to march before giving up
 */
float shortestDistanceToSurface(vec3 eye, vec3 marchingDirection, float start, float end) {
    float depth = start;
    float eps = EPSILON;
    int maxSteps = MAX_MARCHING_STEPS - 1 + int(step(-1.0, speed));
    for (int i = 0; i < maxSteps; i++) {
        float dist = sceneSDF(eye + depth * marchingDirection);
        if (dist < eps*(1.0+depth)) {
			return depth;
        }
        depth += dist;
        eps *= 1.001;
        if (depth >= end) {
            return end;
        }
    }
    return end;
}
            

/**
 * Return the normalized direction to march in from the eye point for a single pixel.
 * 
 * fieldOfView: vertical field of view in degrees
 * size: resolution of the output image
 * fragCoord: the x,y coordinate of the pixel in the output image
 */
vec3 rayDirection(float fieldOfView, vec2 size, vec2 fragCoord) {
    vec2 xy = fragCoord - size / 2.0;
    float z = size.y / tan(radians(fieldOfView) / 2.0);
    return normalize(vec3(xy, -z));
}

/**
 * Using the gradient of the SDF, estimate the normal on the surface at point p.
 */
vec3 estimateNormal(vec3 p) {
    return normalize(vec3(
        sceneSDF(vec3(p.x + EPSILON, p.y, p.z)) - sceneSDF(vec3(p.x - EPSILON, p.y, p.z)),
        sceneSDF(vec3(p.x, p.y + EPSILON, p.z)) - sceneSDF(vec3(p.x, p.y - EPSILON, p.z)),
        sceneSDF(vec3(p.x, p.y, p.z  + EPSILON)) - sceneSDF(vec3(p.x, p.y, p.z - EPSILON))
    ));
}

/**
 * Lighting contribution of a single point light source via Phong illumination.
 * 
 * The vec3 returned is the RGB color of the light's contribution.
 *
 * k_a: Ambient color
 * k_d: Diffuse color
 * k_s: Specular color
 * alpha: Shininess coefficient
 * p: position of point being lit
 * eye: the position of the camera
 * lightPos: the position of the light
 * lightIntensity: color/intensity of the light
 *
 * See https://en.wikipedia.org/wiki/Phong_reflection_model#Description
 */
vec3 phongContribForLight(vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye,
                          vec3 lightPos, vec3 lightIntensity) {
    lightPos = eye + gLightOff;
    vec3 N = estimateNormal(p);
    vec3 L = normalize(lightPos - p);
    vec3 V = normalize(eye - p);
    vec3 R = normalize(reflect(-L, N));
    
    float dotLN = dot(L, N);
    float dotRV = dot(R, V);
    
    if (dotLN < 0.0) {
        // Light not visible from this point on the surface
        return vec3(0.0, 0.0, 0.0);
    } 
    
    if (dotRV < 0.0) {
        // Light reflection in opposite direction as viewer, apply only diffuse
        // component
        return lightIntensity * (k_d * dotLN);
    }
    return lightIntensity * (k_d * dotLN + k_s * pow(dotRV, alpha));
}

/**
 * Lighting via Phong illumination.
 * 
 * The vec3 returned is the RGB color of that point after lighting is applied.
 * k_a: Ambient color
 * k_d: Diffuse color
 * k_s: Specular color
 * alpha: Shininess coefficient
 * p: position of point being lit
 * eye: the position of the camera
 *
 * See https://en.wikipedia.org/wiki/Phong_reflection_model#Description
 */
vec3 phongIllumination(vec3 k_a, vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye) {
    const vec3 ambientLight = 0.5 * vec3(1.0, 1.0, 1.0);
    vec3 color = ambientLight * k_a;
    
    vec3 light1Pos = vec3(4.0,
                          2.0,
                          4.0);
    vec3 light1Intensity = vec3(0.8);
    
    color += phongContribForLight(k_d, k_s, alpha, p, eye,
                                  light1Pos,
                                  light1Intensity);   
    return color;
}

/**
 * Return a transform matrix that will transform a ray from view space
 * to world coordinates, given the eye point, the camera target, and an up vector.
 *
 * This assumes that the center of the camera is aligned with the negative z axis in
 * view space when calculating the ray marching direction. See rayDirection.
 */
mat3 viewMatrix(vec3 eye, vec3 center, vec3 up) {
    // Based on gluLookAt man page
    vec3 f = normalize(center - eye);
    vec3 s = normalize(cross(f, up));
    vec3 u = cross(s, f);
    return mat3(s, u, -f);
}

// ---- 固有パラメータ用 (既定値では通らない) ----
vec3 surface_color2(vec3 p)
{
    p /= scale*500.0;
    float cf = uColorFreq/100.0, cs = uColorShift*0.0174533;
    return sin(vec3(sceneSDF2(p)+.5,sceneSDF2(p),sceneSDF2(p*10.0))*cf + cs)/4.0+vec3(.6,.5,.2)*1.3;
}

float shortestDistanceToSurface2(vec3 eye, vec3 marchingDirection, float start, float end) {
    float depth = start;
    float eps = EPSILON;
    for (int i = 0; i < MAX_MARCHING_STEPS; i++) {
        float dist = sceneSDF2(eye + depth * marchingDirection);
        if (dist < eps*(1.0+depth)) {
			return depth;
        }
        depth += dist;
        eps *= 1.001;
        if (depth >= end) {
            return end;
        }
    }
    return end;
}

vec3 estimateNormal2(vec3 p) {
    return normalize(vec3(
        sceneSDF2(vec3(p.x + EPSILON, p.y, p.z)) - sceneSDF2(vec3(p.x - EPSILON, p.y, p.z)),
        sceneSDF2(vec3(p.x, p.y + EPSILON, p.z)) - sceneSDF2(vec3(p.x, p.y - EPSILON, p.z)),
        sceneSDF2(vec3(p.x, p.y, p.z  + EPSILON)) - sceneSDF2(vec3(p.x, p.y, p.z - EPSILON))
    ));
}

vec3 phongContribForLight2(vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye,
                          vec3 lightPos, vec3 lightIntensity) {
    lightPos = eye + vec3(uLightX, uLightY, 0.0) * 20.0;
    vec3 N = estimateNormal2(p);
    vec3 L = normalize(lightPos - p);
    vec3 V = normalize(eye - p);
    vec3 R = normalize(reflect(-L, N));
    
    float dotLN = dot(L, N);
    float dotRV = dot(R, V);
    
    if (dotLN < 0.0) {
        // Light not visible from this point on the surface
        return vec3(0.0, 0.0, 0.0);
    } 
    
    if (dotRV < 0.0) {
        // Light reflection in opposite direction as viewer, apply only diffuse
        // component
        return lightIntensity * (k_d * dotLN);
    }
    return lightIntensity * (k_d * dotLN + k_s * (pow(dotRV, alpha*(uShininess/100.0)) * (uSpecAmount/100.0)));
}

vec3 phongIllumination2(vec3 k_a, vec3 k_d, vec3 k_s, float alpha, vec3 p, vec3 eye) {
    vec3 ambientLight = 0.5 * (uAmbientLight/100.0) * vec3(1.0, 1.0, 1.0);
    vec3 color = ambientLight * k_a;
    
    vec3 light1Pos = vec3(4.0,
                          2.0,
                          4.0);
    vec3 light1Intensity = vec3(0.8) * uLightColor;
    
    color += phongContribForLight2(k_d, k_s, alpha, p, eye,
                                  light1Pos,
                                  light1Intensity);   
    return color;
}

void mainImage2( out vec4 fragColor, in vec2 fragCoord )
{
	vec3 viewDir = rayDirection(45.0, iResolution.xy, fragCoord);
	if(uCenterX != 0.0 || uCenterY != 0.0){ viewDir = rayDirection(45.0, iResolution.xy, fragCoord - vec2(uCenterX, uCenterY) * iResolution.y / 100.0); }
	if(uFov != 100.0){ viewDir = normalize(vec3(viewDir.xy, viewDir.z*(100.0/uFov))); }
	if(uCamPitch != 0.0){ viewDir.yz *= rot(uCamPitch*0.01); }
	if(uCamRoll != 0.0){ viewDir.xy *= rot(uCamRoll*0.01); }
	if(uCamYaw != 0.0){ viewDir.xz *= rot(uCamYaw*0.01); }
        if (length(iMouse.xy) > 40.0) {
            viewDir.yz *= rot(-iMouse.y/iResolution.y*3.14+3.14*0.5);
            viewDir.xz *= rot(-iMouse.x/iResolution.x*3.14*2.0+3.14);
        }
    
	vec3 eye = vec3(50.0 + uPathX*20.0,30.0 + uPathY*20.0,iTime*100.0*speed + uPathZ*50.0);
    
    mat3 viewToWorld = -viewMatrix(eye, vec3(0.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0));
    
    vec3 worldDir = viewToWorld * viewDir;
    
    float maxD = MAX_DIST * (uMaxDist/100.0) * (uMaxDist/100.0);
    float dist = shortestDistanceToSurface2(eye, worldDir, uNearClip*2.0, maxD);
    
    if (dist > maxD - EPSILON) {
        // Didn't hit anything
        fragColor = vec4(0.0, 0.0, 0.0, 0.0);
		return;
    }
    
    // The closest point on the surface to the eyepoint along the view ray
    vjDepth = exp(-dist*0.003); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 p = eye + dist * worldDir;
    
    // Use the surface normal as the ambient color of the material
    vec3 K_a = surface_color2((p));
    K_a *= uLeafColor;
    if(uLeafVariation != 100.0){ vec3 leafBase = vec3(.6,.5,.2)*1.3; K_a = (K_a - leafBase)*(uLeafVariation/100.0) + leafBase; }
    vec3 K_d = K_a;
    vec3 K_s = uSpecColor;
    float shininess = 100.0;
    
    vec3 color = phongIllumination2(K_a, K_d, K_s, shininess, p, eye);
    if(uFogDist != 0.0){ color *= exp(-dist * uFogDist * 0.00003); }
    if(uVignette != 0.0){ vec2 vq = (fragCoord - 0.5*iResolution.xy)/iResolution.y; color *= 1.0 - (uVignette/100.0)*clamp(dot(vq,vq)*1.6, 0.0, 1.0); }
    if(uGrain != 0.0){ color += (fract(sin(dot(floor(fragCoord), vec2(12.9898,78.233)) + iTime)*43758.5453) - 0.5)*(uGrain/100.0)*0.4; }
    if(uBrighten != 0.0){ float bk = uBrighten/100.0; color = pow(max(color, 0.0), vec3(1.0/(1.0 + 0.9*bk))) * (1.0 + 0.25*bk); color = color/(1.0 + max(color - 0.85, 0.0)*0.9); }
    fragColor = vec4(color, 1.0);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    if(uWarpAmp != 100.0 || uWarpScale != 100.0 || uFoldMix != 100.0 || uPlanetSize != 100.0 || uDomainPeriod != 100.0 || uLayerRatio != 300.0 || uSecondLayer != 100.0 || uShininess != 100.0 || uFov != 100.0 || uCamPitch != 0.0 || uCamRoll != 0.0 || uLeafVariation != 100.0 || uCenterX != 0.0 || uCenterY != 0.0 || uCamYaw != 0.0 || uPathX != 0.0 || uPathY != 0.0 || uPathZ != 0.0 || uInflate != 0.0 || uNearClip != 0.0 || uMaxDist != 100.0 || uLightX != 0.0 || uLightY != 0.0 || uSpecAmount != 100.0 || uAmbientLight != 100.0 || uColorFreq != 100.0 || uColorShift != 0.0 || uFogDist != 0.0 || uVignette != 0.0 || uGrain != 0.0 || uLeafColor != vec3(1.0) || uSpecColor != vec3(1.0) || uLightColor != vec3(1.0)){ mainImage2(fragColor, fragCoord); return; }
	vec3 viewDir = rayDirection(45.0, iResolution.xy, fragCoord);
        if (length(iMouse.xy) > 40.0) {
            viewDir.yz *= rot(-iMouse.y/iResolution.y*3.14+3.14*0.5);
            viewDir.xz *= rot(-iMouse.x/iResolution.x*3.14*2.0+3.14);
        }
    
	vec3 eye = vec3(50.0,30.0,iTime*100.0*speed);
    
    mat3 viewToWorld = -viewMatrix(eye, vec3(0.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0));
    
    vec3 worldDir = viewToWorld * viewDir;
    
    float dist = shortestDistanceToSurface(eye, worldDir, MIN_DIST, MAX_DIST);
    
    if (dist > MAX_DIST - EPSILON) {
        // Didn't hit anything
        fragColor = vec4(0.0, 0.0, 0.0, 0.0);
		return;
    }
    
    // The closest point on the surface to the eyepoint along the view ray
    vjDepth = exp(-dist*0.003); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    vec3 p = eye + dist * worldDir;
    
    // Use the surface normal as the ambient color of the material
    vec3 K_a = surface_color((p));
    vec3 K_d = K_a;
    vec3 K_s = vec3(1.0, 1.0, 1.0);
    float shininess = 100.0;
    
    vec3 color = phongIllumination(K_a, K_d, K_s, shininess, p, eye);
    if(uBrighten != 0.0){ float bk = uBrighten/100.0; color = pow(max(color, 0.0), vec3(1.0/(1.0 + 0.9*bk))) * (1.0 + 0.25*bk); color = color/(1.0 + max(color - 0.85, 0.0)*0.9); }
    
    fragColor = vec4(color, 1.0);
}`
}


,
{
  name: "Chinese Dragon Head (ldV3DD)",
  ch: ["","","",""],
  src: `// Shadertoy ldV3DD "Chinese dragon head" by sben (buffer+image を単一パス化)。https://www.shadertoy.com/view/ldV3DD
// VJ 版の変更点: 格子(スキャンライン)除去 / 暗転(全黒の時間帯)を除去 /
//   黒い炎が燃え上がるように、模様が下から上へ舐めるように立ち上がって崩れる
// @param speed 0..3 = 1 @desc 動きの速さ。0 で止まる
// @param flame 0..40 = 18 @desc 炎の勢い。大きいほど舌・横揺れ・千切れ・脈動が強まる (実値は 0.01 倍)
// @param bright 50..300 = 115 @desc 明るさ (%)
// @param uHeadWidth 70..150 = 100 @desc 顔の横幅 (%)
// @param uHeadHeight 70..150 = 100 @desc 顔の縦の長さ (%)
// @param uHeadShiftX -100..100 = 0 @desc 顔の左右位置
// @param uHeadShiftY -100..100 = 0 @desc 顔の上下位置
// @param uTongueCount 40..250 = 100 @desc 炎の舌の本数 (%)
// @param uTongueHeight 0..1000 = 100 @desc 炎の舌の高さ (%)
// @param uSwayAmp 0..500 = 100 @desc 炎の横揺れの幅 (%)
// @param uTipTear 0..1500 = 100 @desc 火先の千切れ方 (%)
// @param uPulse 0..300 = 100 @desc 顔の太さの脈動 (%)
// @param uSplitGap 40..300 = 100 @desc 左右の継ぎ目の割れ (%)
// @param uSceneRotate -180..180 = 0 @desc 画面全体の回転 (度)
// @param uMirrorH 0..100 = 0 @desc 左右対称にする度合い (%)
// @param uTileCount 100..300 = 100 @desc 画面の繰り返し数 (%)。折り返しで継ぎ目なし
// @param uSwayFreq 40..250 = 100 @desc 炎の横揺れの細かさ (%)
// @param uTipTearFreq 50..200 = 100 @desc 火先の千切れの細かさ (%)
// @param uFlameLean -100..100 = 0 @desc 炎全体が上に向かって傾く量
// @param uChromaSplit 0..800 = 100 @desc 色収差のずれ幅 (%)
// @param uFlameTint color = #ffffff @desc 炎の色。掛け算 (白で元の色)
// @param uShadowColor color = #000000 @desc 暗部に敷く色
// @param uInkLevels 0..6 = 0 @desc 色の段数。0 でなめらか
// @param uVerticalFade -100..100 = 0 @desc 画面の下 (正) または上 (負) を暗くする量
// @param uVignetteAmount 0..100 = 0 @desc 周辺を暗くする量 (%)
// @param uGrainAmount 0..60 = 0 @desc 粒状ノイズの量 (%)
uniform float speed;
uniform float flame;   // 炎の勢い (deadParam 対策で >1 単位。実値 = flame*0.01)
uniform float bright;  // 明るさ (%)。原作の上限クランプが 0.35 前後で頭打ちになり全体が暗いため
uniform float uHeadWidth; // 顔の横幅 (%)
uniform float uHeadHeight; // 顔の縦の長さ (%)
uniform float uHeadShiftX; // 顔の左右位置 (%)
uniform float uHeadShiftY; // 顔の上下位置 (%)
uniform float uTongueCount; // 炎の舌の本数 (%)
uniform float uTongueHeight; // 炎の舌の高さ (%)
uniform float uSwayAmp; // 炎の横揺れの幅 (%)
uniform float uTipTear; // 火先の千切れ方 (%)
uniform float uPulse; // 顔の太さの脈動 (%)
uniform float uSplitGap; // 左右の継ぎ目の割れ (%)
uniform float uSceneRotate; // 画面全体の回転 (度)
uniform float uMirrorH; // 左右対称にする度合い (%)
uniform float uTileCount; // 画面の繰り返し数 (%)。折り返しで継ぎ目なし
uniform float uSwayFreq; // 炎の横揺れの細かさ (%)
uniform float uTipTearFreq; // 火先の千切れの細かさ (%)
uniform float uFlameLean; // 炎全体が上に向かって傾く量 (%)
uniform float uChromaSplit; // 色収差のずれ幅 (%)
uniform vec3 uFlameTint; // 炎の色 (掛け算)
uniform vec3 uShadowColor; // 暗部に敷く色
uniform float uInkLevels; // 色の段数。0 で滑らか
uniform float uVerticalFade; // 下 (+) または上 (-) を暗くする量 (%)
uniform float uVignetteAmount; // 周辺を暗くする量 (%)
uniform float uGrainAmount; // 粒状ノイズの量 (%)

// 原作 Buffer A の手続き (無改変)
vec3 dragonField(vec2 uv, float T){
    // 黒い炎: 下から上へ舐め上がる不規則な立ち上がり + 上に行くほど乱れる
    float w = flame*0.01;
    float h = 1.0 - uv.y;                                  // 下=0 上=1 の高さ
    float rise = fract(T*0.35);                            // 炎が立ち上がる周期
    // 火柱の縦方向の舌: 高さが上がるほど速く流れ、上端でちぎれる
    uv.y += w*(0.20*(uTongueHeight / 100.0)*h*h) * sin(uv.x*(9.0*(uTongueCount / 100.0)) - T*2.6);
    uv.y -= w*0.55*h*rise;                                 // 舐め上がる流れ
    uv.x += w*(0.16*(uSwayAmp / 100.0)*h) * sin(uv.y*(11.0*(uSwayFreq / 100.0)) - T*3.1 + sin(T*0.7)*2.0);
    if(uFlameLean != 0.0){ uv.x += w*uFlameLean/100.0*h; }
    // 火先の千切れ (上部だけ強く乱す)
    uv += w*0.10*(uTipTear / 100.0)*smoothstep(0.35,1.0,h)*vec2(sin(uv.y*(17.0*(uTipTearFreq / 100.0))-T*4.2), cos(uv.x*(15.0*(uTipTearFreq / 100.0))+T*3.7));
    vec2 position = uv - vec2(0.5,0.25);
    if(uHeadShiftX != 0.0 || uHeadShiftY != 0.0){ position -= vec2(uHeadShiftX, uHeadShiftY) * 0.002; }
    vec2 p2 = position - vec2(0.,0.2);
    float t = cos(sin(T)+T)*.8;
    // 炎の脈動 (揺らぎながら太く細くなる)
    float m1 = 1.0 + w*0.7*(uPulse / 100.0)*sin(T*1.7) + w*0.4*(uPulse / 100.0)*sin(T*0.53+1.1);
    float m2 = 1.0 + w*1.0*(uPulse / 100.0)*sin(T*1.3+0.8);
    position *= vec2(3.,1.5)*vec2(sign(position.x)*60.*(uHeadWidth / 100.0)*m1, 25.*(uHeadHeight / 100.0)*m2);
    position.x = 1.4-t-(cos(p2.y)+(0.5*position.x));
    position.y += t+cos(position.x)-8.;
    vec3 color = vec3(0.01);
    float a = 0.25-p2.y*0.1;
    float b = 2.3;
    vec2 p = (1.9/(position-1.5));
    for(float i=-1.0; i<5.; i++){
        float j = i*length(position+1.*p.x);
        if(mod(i,2.0)==0.){ j=0.; b-=p.x+.35+a*i*i; }
        color.g += 0.2;
        p.x = 0.1+p.x*(a-b);
        position.x *= (a*b)*cos(1./p.y+(i*j));
        position.x += 0.002*(uSplitGap / 100.0)*sign(p.x);
        position.y += (a*b)*sin(p.x+i*j);
        position.y += sin(j)*exp2(a*b);
        p.y /= 1.05*p.y-p2.y;
        p.y *= 5.5*p.x;
    }
    color.r /= p.x*position.x;
    color.b += color.r/a;
    color.g += color.b-p2.y;
    color.rgb = color.gbr/a-p2.y;
    color.r -= p.x*.1;
    // VJ: 上限から時間項 t を外し、明度が時間で沈む(暗転する)のを完全に無くす。
    // さらに上限の下限を上げて (0.35→0.62) 頭打ちを緩め、bright でゲインを掛ける。
    return clamp(color, 0., max(1./length(color), 0.62)) * (bright*0.01);
}
// 原作 Image パスの RGB チャンネルオフセット (色収差)
void mainImage( out vec4 fragColor, in vec2 fragCoord ){
    vec2 uv = fragCoord.xy / iResolution.xy;
    if(uSceneRotate != 0.0 || uMirrorH != 0.0 || uTileCount != 100.0){
        float asp = iResolution.x / iResolution.y;
        vec2 c = uv - 0.5;
        c.x *= asp;
        float ra = uSceneRotate * 0.017453293;
        c = vec2(c.x*cos(ra) - c.y*sin(ra), c.x*sin(ra) + c.y*cos(ra));
        c.x /= asp;
        uv = c + 0.5;
        uv *= uTileCount / 100.0;
        uv = 1.0 - abs(1.0 - mod(uv, 2.0));
        if(uMirrorH != 0.0){ uv.x = mix(uv.x, 1.0 - abs(2.0*uv.x - 1.0), uMirrorH/100.0); }
    }
    vec2 pixel = 2./iResolution.xy;
    if(uChromaSplit != 100.0){ pixel *= uChromaSplit / 100.0; }
    float T = iTime*speed;
    vec3 color = vec3(0.);
    color.r = dragonField(uv+pixel.xx, T).r;
    color.g = dragonField(uv+pixel.xy, T).g;
    color.b = dragonField(uv+pixel.yy, T).b;
    if(uInkLevels != 0.0){ color = floor(color * uInkLevels + 0.5) / uInkLevels; }
    if(uFlameTint != vec3(1.0)){ color *= uFlameTint; }
    if(uShadowColor != vec3(0.0)){ color += uShadowColor * (1.0 - clamp(dot(color, vec3(0.3333)), 0.0, 1.0)); }
    vec2 uv0 = fragCoord.xy / iResolution.xy;
    if(uVerticalFade != 0.0){ color *= 1.0 - abs(uVerticalFade) / 100.0 * (uVerticalFade > 0.0 ? 1.0 - uv0.y : uv0.y); }
    if(uVignetteAmount != 0.0){ vec2 q = uv0 - 0.5; color *= 1.0 - uVignetteAmount / 100.0 * clamp(dot(q, q) * 2.0, 0.0, 1.0); }
    if(uGrainAmount != 0.0){ color += (fract(sin(dot(fragCoord.xy, vec2(12.9898, 78.233)) + iTime) * 43758.5453) - 0.5) * uGrainAmount / 100.0 * 0.4; }
    fragColor = vec4(color,1.0);
}`
}
,
{
  name: "dzenflow (cdcBDj)",
  ch: ["","","",""],
  src: `// Shadertoy cdcBDj "dzenflow" by Nabuki (原作そのまま単一パス)。https://www.shadertoy.com/view/cdcBDj
// @param speed 0..3 = 1 @desc 流れの動きの速さ。0 で止まる
// @param radiusPct 2..40 = 10 @desc 尾を成す玉の半径 (%)
// @param glowPct 5..150 = 50 @desc 玉の縁のぼかし幅 (%)
// @param grain 0..30 = 10 @desc 粒ノイズによる暗がりの抜け具合。大きいほどざらつく
// @param uNoiseScale 40..250 = 100 @desc 流れ場の細かさ (%)。大きいほど細かい渦
// @param uStreakLength 30..250 = 100 @desc 光の尾の長さ (%)
// @param uStreakAngle -90..90 = 0 @desc 尾の向きを回す角度 (度)
// @param uStreakCount 3..30 = 30 @desc 尾を成す玉の数。少ないと粒が離れる
// @param uStreakBend -150..150 = 0 @desc 尾の曲がり (%)。彗星の尾のように弧を描く
// @param uTurbulence 0..100 = 0 @desc 流れ場に重ねる細かい乱れ (%)
// @param uGrainCells 30..300 = 100 @desc 粒子ノイズの細かさ (%)
// @param uStreakTaper -60..100 = 0 @desc 尾の先を細くする量 (%)。負で先ほど太く
// @param uCenterX -50..50 = 0 @desc 構図の左右位置 (%)
// @param uCenterY -50..50 = 0 @desc 構図の上下位置 (%)
// @param uRoll -90..90 = 0 @desc 画面のロール (度)
// @param uMirror 0..100 = 0 @desc 左右の鏡像 (%)。値が鏡の位置で、大きいほど右へずれる
// @param uFlowAspect 50..200 = 100 @desc 流れ場の横縦比 (%)。大きいと横に伸びる
// @param uFlowPhase -100..100 = 0 @desc 流れ場の位相のずらし (%)
// @param uFlowSharp 50..200 = 100 @desc 流れの強弱の偏り (%)。小さいと弱い流れも尾を引く
// @param uBeadJitter 0..100 = 0 @desc 玉の横ぶれ (%)
// @param uBeadSpread -60..100 = 0 @desc 尾の先ほど玉が離れる量 (%)。負で先ほど詰まる
// @param uHaloCurve 30..500 = 100 @desc 光の輪郭の立ち上がり (%)。小さいと柔らかい
// @param uTwinkle 0..300 = 100 @desc 粒のまたたきの量 (%)
// @param uBackGlow 0..100 = 0 @desc 背景のほのかな色 (%)
// @param uVignetteAmt 0..100 = 0 @desc 周辺減光 (%)
// @param uStreakTint color = #ffffff @desc 光の尾の色味。掛け算 (白で元と同じ)
// @param uBackTint color = #ffffff @desc 背景の色味。掛け算 (白で元と同じ)
uniform float uSlotIsA;   // 1=Slot A / 0=Slot B (B では背景を透過)
// @param uBgColor color = #000000 @desc 背景色。透ける部分 (Slot B で下が見える所) に敷く色
uniform vec3 uBgColor;
uniform float speed;
uniform float radiusPct;   // 0..1 だと deadParam に潰されるため % 指定
uniform float glowPct;
uniform float grain;
uniform float uNoiseScale;   // 流れ場の細かさ (%)。大きいほど細かい渦
uniform float uStreakLength; // 光の尾の長さ (%)
uniform float uStreakAngle;  // 尾の向きを回す角度 (度)
uniform float uStreakCount;  // 尾を成す玉の数。少ないと粒が離れる。既定 30
uniform float uStreakBend;   // 尾の曲がり (%)。彗星の尾のように弧を描く
uniform float uTurbulence;   // 流れ場に重ねる細かい乱れ (%)
uniform float uGrainCells;   // 粒子ノイズの細かさ (%)
uniform float uStreakTaper;  // 尾の先を細くする量 (%)。負で先ほど太く
uniform float uCenterX;      // 構図の左右位置 (%)
uniform float uCenterY;      // 構図の上下位置 (%)
uniform float uRoll;         // 画面のロール (度)
uniform float uMirror;       // 左右の鏡像 (%)。値が鏡の位置 (右へずれる)
uniform float uFlowAspect;   // 流れ場の横縦比 (%)。大きいと横に伸びる
uniform float uFlowPhase;    // 流れ場の位相のずらし (%)
uniform float uFlowSharp;    // 流れの強弱の偏り (%)。小さいと弱い流れも尾を引く
uniform float uBeadJitter;   // 玉の横ぶれ (%)
uniform float uBeadSpread;   // 尾の先ほど玉が離れる量 (%)。負で先ほど詰まる
uniform float uHaloCurve;    // 光の輪郭の立ち上がり (%)。小さいと柔らかい
uniform float uTwinkle;      // 粒のまたたきの量 (%)
uniform float uBackGlow;     // 背景のほのかな色 (%)
uniform float uVignetteAmt;  // 周辺減光 (%)
uniform vec3 uStreakTint;    // 光の尾の色味
uniform vec3 uBackTint;      // 背景の色味
const float sharpness = 30.0;
float density = 1500.0;

float hash(vec2 p)
{
  vec3 p3  = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 19.19);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 random3(vec3 c) {
  float j = 4096.0*sin(dot(c,vec3(17.0, 59.4, 15.0)));
  vec3 r;
  r.z = fract(512.0*j);
  j *= .125;
  r.x = fract(512.0*j);
  j *= .125;
  r.y = fract(512.0*j);
  return r-0.5;
}

/* skew constants for 3d simplex functions */
const float F3 =  0.3333333;
const float G3 =  0.1666667;

/* 3d simplex noise */
float simplex3d(vec3 p) {
  /* 1. find current tetrahedron T and it's four vertices */
  /* s, s+i1, s+i2, s+1.0 - absolute skewed (integer) coordinates of T vertices */
  /* x, x1, x2, x3 - unskewed coordinates of p relative to each of T vertices*/
  
  /* calculate s and x */
  vec3 s = floor(p + dot(p, vec3(F3)));
  vec3 x = p - s + dot(s, vec3(G3));
  
  /* calculate i1 and i2 */
  vec3 e = step(vec3(0.0), x - x.yzx);
  vec3 i1 = e*(1.0 - e.zxy);
  vec3 i2 = 1.0 - e.zxy*(1.0 - e);
    
  /* x1, x2, x3 */
  vec3 x1 = x - i1 + G3;
  vec3 x2 = x - i2 + 2.0*G3;
  vec3 x3 = x - 1.0 + 3.0*G3;
  
  /* 2. find four surflets and store them in d */
  vec4 w, d;
  
  /* calculate surflet weights */
  w.x = dot(x, x);
  w.y = dot(x1, x1);
  w.z = dot(x2, x2);
  w.w = dot(x3, x3);
  
  /* w fades from 0.6 at the center of the surflet to 0.0 at the margin */
  w = max(0.6 - w, 0.0);
  
  /* calculate surflet components */
  d.x = dot(random3(s), x);
  d.y = dot(random3(s + i1), x1);
  d.z = dot(random3(s + i2), x2);
  d.w = dot(random3(s + 1.0), x3);
  
  /* multiply d by w^4 */
  w *= w;
  w *= w;
  d *= w;
  
  /* 3. return the sum of the four surflets */
  return dot(d, vec4(52.0));
}

/* const matrices for 3d rotation */
const mat3 rot1 = mat3(-0.37, 0.36, 0.85,-0.14,-0.93, 0.34,0.92, 0.01,0.4);
const mat3 rot2 = mat3(-0.55,-0.39, 0.74, 0.33,-0.91,-0.24,0.77, 0.12,0.63);
const mat3 rot3 = mat3(-0.71, 0.52,-0.47,-0.08,-0.72,-0.68,-0.7,-0.45,0.56);

/* directional artifacts can be reduced by rotating each octave */
float simplex3d_fractal(vec3 m) {
  return   0.5333333*simplex3d(m*rot1)
    +0.2666667*simplex3d(2.0*m*rot2)
    +0.1333333*simplex3d(4.0*m*rot3)
    +0.0666667*simplex3d(8.0*m);
}

void mainImage(out vec4 fragColor, in vec2 _fragCoord) {
  vec2 fragCoord = _fragCoord.xy;
  float radius = radiusPct*0.01;
  float glow   = glowPct*0.01;
  vec2 p=(fragCoord.xy-.5*iResolution.xy)/min(iResolution.x,iResolution.y);
  vec2 pS = p;
  if(uCenterX != 0.0 || uCenterY != 0.0){ p -= vec2(uCenterX, uCenterY)/100.0; }
  if(uRoll != 0.0){ float rl = radians(uRoll); p = mat2(cos(rl), -sin(rl), sin(rl), cos(rl)) * p; }
  if(uMirror != 0.0){ float mc = uMirror/200.0; p.x = mc - abs(mc - p.x); }
  vec3 p3 = vec3(p*(uNoiseScale / 100.0), iTime*0.2*speed);
  if(uFlowAspect != 100.0){ p3.x *= 100.0/uFlowAspect; }
  if(uFlowPhase != 0.0){ p3.z += uFlowPhase/20.0; }
  float s3d = simplex3d(p3);
  if(uTurbulence != 0.0){ s3d += (uTurbulence / 100.0) * 0.5 * simplex3d(p3 * 2.3 + vec3(5.2, 1.3, 0.0)); }
  if(uFlowSharp != 100.0){ s3d = sign(s3d) * pow(abs(s3d), uFlowSharp/100.0); }
  vec2 sd = vec2(s3d, -s3d);
  if(uStreakAngle != 0.0){ float sa = -0.785398 + radians(uStreakAngle); sd = s3d * 1.41421356 * vec2(cos(sa), sin(sa)); }
  sd *= (uStreakLength / 100.0);
  vec3 c=vec3(0,0,0); //background color

  vec2 o;

  // layer 1 green
  // vec3 l1Col = vec3(31./255., 128./255., 76./255.);
  // float l1Inf = 0.;
  // for (float i = 1.;i<sharpness;i++) {
  //     o = vec2(s3d, -s3d)*i;
  //     l1Inf = mix(1., l1Inf, smoothstep(radius, radius+glow, length(o-p)));
  // }
  // c = mix(c, l1Col, l1Inf);

  // layer 2 blue
  vec3 l2Col = vec3(45./255., 65./255., 171./255.) * uStreakTint;
  float l2Inf = 0.;
  float ns = uStreakCount - 1.0;
  if(uStreakBend == 0.0 && uStreakTaper == 0.0 && uBeadJitter == 0.0 && uBeadSpread == 0.0){
    for (float i = 1.;i<sharpness;i++) {
      if(i <= ns){
        o = sd*i;
        l2Inf = mix(1., l2Inf, smoothstep(radius, radius+glow, length(o-p)));
      }
    }
  } else {
    float bend = uStreakBend / 100.0;
    float taper = uStreakTaper / 100.0;
    for (float i = 1.;i<sharpness;i++) {
      if(i <= ns){
        o = sd*i;
        if(uBeadSpread != 0.0){ o *= 1.0 + uBeadSpread/100.0 * 3.0 * (i / 30.0); }
        if(uBeadJitter != 0.0){ o += (hash(vec2(i, 3.7)) - 0.5) * uBeadJitter/100.0 * 0.6 * vec2(-sd.y, sd.x) / max(length(sd), 1e-4); }
        if(uStreakBend != 0.0){ o += bend * vec2(-o.y, o.x) * (i / 30.0); }
        float rr = radius;
        if(uStreakTaper != 0.0){ rr = radius * max(1.0 - taper * (i / 30.0), 0.05); }
        l2Inf = mix(1., l2Inf, smoothstep(rr, rr+glow, length(o-p)));
      }
    }
  }
  if(uHaloCurve != 100.0){ l2Inf = pow(l2Inf, uHaloCurve/100.0); }
  vjDepth = l2Inf; // 深度 (手前 1 → 奥 0)。背景 = 0、筋の濃さ = 高さ。3D FX がこれで持ち上げる
  if(uBackGlow != 0.0){ c = uBackTint * vec3(.15, .18, .36) * uBackGlow/100.0; }
  c *= uSlotIsA;
  c = mix(c, l2Col, l2Inf);

  // hash effect
  float h = hash(floor(density*(uGrainCells / 100.0)*(fragCoord/iResolution.xy)));
  c *= exp(-grain*h/max(c,1e-3))*(1.0+sin(iTime*100.0*speed*h)*(uTwinkle/100.0))/2.0+1.0;

  if(uVignetteAmt != 0.0){ vec2 vv = pS*2.0; c *= 1.0 - uVignetteAmt/100.0*clamp(dot(vv, vv)*0.4, 0.0, 1.0); }
  c += uBgColor * (1.0 - l2Inf) * uSlotIsA;
  fragColor = vec4(c, mix(l2Inf, 1.0, uSlotIsA));
}`
}
,
{
  name: "Decoders (3X2Szc)",
  ch: ["","","",""],
  src: `// Shadertoy 3X2Szc "decoders" by leroyJS (原作そのまま単一パス)。https://www.shadertoy.com/view/3X2Szc
// @param uMinWidth 50..200 = 100 @desc ブロックの最小幅 (%)。小さいほど細いブロックが増える
// @param uMaxWidth 50..200 = 100 @desc ブロックの最大幅 (%)。大きいほど太いブロックが増える
// @param uWidthWobble 0..150 = 100 @desc ブロック幅が時間で伸び縮みする振れ幅 (%)
// @param uRowShift -100..100 = 0 @desc 行ごとの横ずらし (%)。0 で元の並び
// @param uSlant -100..100 = 0 @desc ブロック内のグラデの傾き (%)。0 で水平、正負で上下の向きが変わる
// @param uGradCurve 30..300 = 100 @desc グラデの立ち上がりの指数 (%)。小さいと早く明るくなる
// @param uGradCeil 50..125 = 100 @desc 明部の頭打ちの高さ (%)。小さいと白が出ず灰色止まり
// @param uBlockGap 0..60 = 0 @desc ブロック左と下の黒い目地の幅 (%)
// @param uBands 0..16 = 0 @desc グラデの階調の段数。0 でなめらか
uniform float uMinWidth;   // ブロックの最小幅 (%)
uniform float uMaxWidth;   // ブロックの最大幅 (%)
uniform float uWidthWobble; // ブロック幅の伸び縮みの振れ幅 (%)
uniform float uRowShift;   // 行ごとの横ずらし (%)。0 で元の並び
uniform float uSlant;      // ブロック内のグラデの傾き (%)。0 で水平
uniform float uGradCurve;  // グラデの立ち上がりの指数 (%)
uniform float uGradCeil;   // 明部の頭打ちの高さ (%)
uniform float uBlockGap;   // ブロックの間の黒い目地の幅 (%)
uniform float uBands;      // グラデの階調の段数。0 でなめらか
// VJ: contrast/gain でコントラスト可変。さらにグラデ部分を内蔵の Dither Blur で溶かす
// (Post FX の Dither Blur と同じ構成 = ジッター付き 4-tap Kawase を 2 半径で平均。
//  ただしブロック内の localUV に対して掛けるので、ブロックの境界は鋭いまま残る)。
// @param speed 0..3 = 1 @desc 動きの速さ。0 で止まる (ブロック幅・グラデの流れ・明滅に掛かる)
// @param contrast 1..4 = 1.1 @desc コントラスト。大きいほど明暗がはっきりする
// @param gain 1..2.5 = 1.05 @desc 明るさの倍率。大きいほど全体が明るくなる
// @param blackPct 0..90 = 40 @desc 黒ブロックの割合 (%)。大きいほど黒いブロックが増える
// @param rows 4..24 = 10 @desc 行数。大きいほどブロックの段が細かくなる
// @param ditherPct 0..100 = 55 @desc グラデをディザで溶かす量 (%)。0 で素のグラデ
// @param uReverseBias -50..50 = 0 @desc 明暗が反転するブロックの偏り (%)。正で反転が減り、負で増える
// @param uGradOffset -50..50 = 0 @desc グラデの開始位置のずれ (%)。全ブロック共通
// @param uGradDrift 0..200 = 100 @desc グラデが左右に流れる振れ幅 (%)。0 で固定
// @param uLayoutShiftX -100..100 = 0 @desc ブロック配置の横ずらし (%)
// @param uLayoutShiftY -100..100 = 0 @desc ブロック配置の縦ずらし (%)
// @param uBlackBlockGray 0..60 = 0 @desc 黒ブロックを灰色に持ち上げる明るさ (%)
// @param uBlockBrightVar 0..70 = 0 @desc ブロックごとの明るさのばらつき (%)
// @param uBlinkAmount 0..70 = 0 @desc ブロックの明滅の深さ (%)
// @param uScanDepth 0..80 = 0 @desc ブロック内の走査線の濃さ (%)
// @param uRowGap 0..40 = 0 @desc ブロック上端の黒い目地の幅 (%)
// @param uBlockColorVar 0..100 = 0 @desc ブロックごとの色づきの量 (%)
// @param uGrainAmount 0..100 = 0 @desc 粒状ノイズの量 (%)
// @param uFrameVignette 0..100 = 0 @desc 周辺の暗がり (%)
// @param uHighColor color = #ffffff @desc 明部の色。白を指定した色に置き換える
// @param uShadowColor color = #000000 @desc 暗部の色。黒を指定した色に置き換える
uniform float speed;
uniform float contrast;
uniform float gain;
uniform float blackPct;   // 黒ブロック率 (%) — 0..1 だと deadParam に潰されるため % 指定
uniform float rows;       // 行数 — 同上 (BLOCK_HEIGHT = 1/rows)
uniform float ditherPct;  // グラデを溶かす量 (0=素のグラデ)
uniform float uReverseBias; // 明暗が反転するブロックの偏り (%)。正で反転が減り、負で増える
uniform float uGradOffset;  // グラデの開始位置のずれ (%)。全ブロック共通
uniform float uGradDrift;   // グラデが左右に流れる振れ幅 (%)
uniform float uLayoutShiftX; // ブロック配置の横ずらし (%)
uniform float uLayoutShiftY; // ブロック配置の縦ずらし (%)
uniform float uBlackBlockGray; // 黒ブロックを灰色に持ち上げる明るさ (%)
uniform float uBlockBrightVar; // ブロックごとの明るさのばらつき (%)
uniform float uBlinkAmount; // ブロックの明滅の深さ (%)
uniform float uScanDepth;   // ブロック内の走査線の濃さ (%)
uniform float uRowGap;      // ブロックの上端の黒い目地の幅 (%)
uniform float uBlockColorVar; // ブロックごとの色づきの量 (%)
uniform float uGrainAmount; // 粒状ノイズの量 (%)
uniform float uFrameVignette; // 周辺の暗がり (%)
uniform vec3 uHighColor;    // 明部の色 (ティント)
uniform vec3 uShadowColor;  // 暗部の色
// Псевдорандом на основе координат
float rand(vec2 co) {
    return fract(sin(dot(co, vec2(12.9898, 78.233)) ) * 43758.5453);
}

float getRandomByTime (vec2 id, float timeCoef) {
    return mix(0., 1., sin(iTime * timeCoef * speed + rand(id) * 200.));
}

// 原作の階調変換 (反転 → -0.1 → 0.8 でクリップ → 二乗) + VJ の contrast/gain。
// 非線形なので、ジッターしたサンプルをここに通してから平均すると階調が溶ける。
float toneOf(float g, float hasGradient, float reverse){
    if(reverse > 0.5) g = 1.0 - g;
    float b = g*hasGradient - 0.1;
    if(b > 0.8*(uGradCeil/100.0)) b = 0.8*(uGradCeil/100.0);
    float v = clamp(b*b, 0.0, 1.0);
    v = clamp((v - 0.5)*contrast + 0.5, 0.0, 1.0);
    return clamp(v*gain, 0.0, 1.0);
}

const float MIN_WIDTH = 0.08;
const float MAX_WIDTH = 0.18;

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord.xy / iResolution.xy;
    if(uLayoutShiftX != 0.0){ uv.x = fract(uv.x + uLayoutShiftX/100.0); }
    if(uLayoutShiftY != 0.0){ uv.y = fract(uv.y + uLayoutShiftY/100.0); }

    // Базовая высота блока
    

    // Считаем текущую строку по Y
    float BLOCK_HEIGHT = 1.0/max(rows,1.0);
    float rowNumber = floor(uv.y / BLOCK_HEIGHT);
    if(uRowShift != 0.0){ uv.x = fract(uv.x + rowNumber*uRowShift*0.013); }

    // Ищем начало ближайшего блока по X
    float blockWidth = 0.0;
    float leftOffsetWidth = 0.0;
    float totalRowWidth = 0.0;
    float blockX = 0.0;

    int blockRowIndex = 0; 
    bool hasBlockInfo = false;
    int i = 0;
    
    int iMax = 10;
    if(uMinWidth < 100.0 || uMaxWidth < 100.0){ iMax = 20; }
    while (i < iMax) { 
        vec2 blockID = vec2(blockRowIndex, rowNumber);
        
        float w = mix(MIN_WIDTH*(uMinWidth/100.0), MAX_WIDTH*(uMaxWidth/100.0), rand(vec2(rowNumber, float(blockRowIndex)))) + getRandomByTime(blockID , .5)/10.*(uWidthWobble/100.0);
        if(uMinWidth != 100.0 || uMaxWidth != 100.0 || uWidthWobble != 100.0){ w = max(w, 0.02); }
        
        if(hasBlockInfo == false){
            if (leftOffsetWidth + w > uv.x) {
                blockX = leftOffsetWidth;
                blockWidth = w;

                hasBlockInfo = true;

                break;
            } else {
                leftOffsetWidth += w;

                blockRowIndex++;
            }
        }
        
        totalRowWidth += w;
        
        i++;
    }
    
    if(!hasBlockInfo && (uMinWidth != 100.0 || uMaxWidth != 100.0 || uWidthWobble != 100.0)){ blockX = leftOffsetWidth; blockWidth = max(1.0 - leftOffsetWidth, 0.05); }
    // Уникальный ID блока
    vec2 currentBlockID = vec2(blockRowIndex, rowNumber);
    
    float offset = 0.5;
    
    // Локальные UV внутри блока
    vec2 localUV = vec2((uv.x - blockX ) / (blockWidth), fract(uv.y / BLOCK_HEIGHT));

    // Градиент
    float randVal = rand(currentBlockID);
    float hasGradient = step(blackPct*0.01, randVal);
    float reverse = step(0.5 - uReverseBias/100.0, rand(currentBlockID + 12.3));

    float gShift = getRandomByTime(currentBlockID * 8., .2) * getRandomByTime(currentBlockID * 0.2, .6) * (uGradDrift/100.0);
    float g0 = localUV.x + gShift;
    if(uGradCurve != 100.0){ g0 = pow(clamp(localUV.x, 0.0, 1.0), uGradCurve*0.01) + gShift; }
    if(uSlant != 0.0){ g0 += (localUV.y - 0.5)*uSlant*0.01; }
    if(uGradOffset != 0.0){ g0 += uGradOffset/100.0; }

    // ---- 内蔵 Dither Blur ----
    // Post FX 版と同じ構成 (ジッター付き 4-tap Kawase を 2 半径で平均 / 同じ指数カーブ)。
    // ただし平均するのは階調変換の *後* の値。直線グラデを線形に平均すると
    // 対称タップが打ち消し合って何も起きないため、非線形を通してから平均する。
    // ブロック内の localUV に対して掛けるので、ブロック境界は鋭いまま残る。
    float v;
    float dAmt = ditherPct*0.01;
    if(dAmt > 0.001){
        float d = (exp2(4.0*dAmt) - 1.0)/15.0;
        float r = 0.35*d;
        float acc = 0.0;
        for(int k = 0; k < 2; k++){
            float rr = r*(k == 0 ? 1.0 : 2.0);
            vec2 j = (vec2(rand(uv*713.7 + float(k)), rand(uv*331.1 + float(k) + 0.47)) - 0.5)*2.0*rr;
            acc += toneOf(g0 + j.x + j.y, hasGradient, reverse);
            acc += toneOf(g0 - j.x + j.y, hasGradient, reverse);
            acc += toneOf(g0 - j.x - j.y, hasGradient, reverse);
            acc += toneOf(g0 + j.x - j.y, hasGradient, reverse);
        }
        v = acc/8.0;
    } else {
        v = toneOf(g0, hasGradient, reverse);
    }
    if(uBands != 0.0){ v = floor(v*uBands + 0.5)/uBands; }
    if(uBlackBlockGray != 0.0 && hasGradient < 0.5){ v = max(v, uBlackBlockGray/100.0); }
    if(uBlockBrightVar != 0.0){ v *= 1.0 - (uBlockBrightVar/100.0)*rand(currentBlockID + 5.1); }
    if(uBlinkAmount != 0.0){ v *= 1.0 - (uBlinkAmount/100.0)*(0.5 + 0.5*getRandomByTime(currentBlockID*3.0, 2.0)); }
    if(uScanDepth != 0.0){ v *= 1.0 - (uScanDepth/100.0)*step(0.5, fract(localUV.y*4.0)); }
    vjDepth = clamp(v*0.7 + 0.3*randVal, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    if(uBlockGap != 0.0){ v *= step(uBlockGap*0.003, localUV.x) * step(uBlockGap*0.003, localUV.y); }
    if(uRowGap != 0.0){ v *= step(uRowGap*0.003, 1.0 - localUV.y); }
    vec3 col = vec3(v);
    if(uBlockColorVar != 0.0){ col *= mix(vec3(1.0), 0.5 + 0.5*cos(6.2832*(rand(currentBlockID + 3.7) + vec3(0.0, 0.33, 0.67))), uBlockColorVar/100.0); }
    if(uShadowColor != vec3(0.0) || uHighColor != vec3(1.0)){ col = mix(uShadowColor, uHighColor, col); }
    if(uGrainAmount != 0.0){ col = clamp(col + (rand(fragCoord*0.37 + 11.0) - 0.5)*(uGrainAmount/100.0)*0.5, 0.0, 1.0); }
    if(uFrameVignette != 0.0){ col *= 1.0 - (uFrameVignette/100.0)*smoothstep(0.08, 0.6, length(fragCoord.xy/iResolution.xy - 0.5)); }
    fragColor = vec4(col, 1.0);
}`
}
,
{
  name: "Pool Caustics (4tV3WD)",
  ch: ["","","",""],
  src: `// Shadertoy 4tV3WD "Pool Like Template" by Imsure1200q_1UWE130 (単一パス)。https://www.shadertoy.com/view/4tV3WD
// VJ: 原作はほぼ静止画のため、水面のドメインワープで揺らぎを追加 (wavePct=0 で原作同等)。
// @param speed 0..3 = 1 @desc 動きの速さ。0 で止まる
// @param wavePct 0..60 = 25 @desc 水面の揺らぎの強さ (%)。0 で原作同等の静止
// @param uRippleFreq 50..250 = 100 @desc 水面のさざ波の細かさ (%)。大きいほど波長が短い
// @param uRippleFine 0..300 = 100 @desc 細かいさざ波の強さ (%)
// @param uDriftAmt 0..300 = 100 @desc ゆっくり漂う量 (%)
// @param uShear -80..80 = 0 @desc 水面の横ずれ (%)。上下で横にずれる
// @param uFrameWarp 40..250 = 100 @desc 格子の歪みの指数 (%)
// @param uFogDensity 20..300 = 100 @desc 奥の霞の濃さ (%)。大きいほど暗く沈む
// @param uRadialShift -50..50 = 0 @desc 明暗の中心の左右ずらし (%)
// @param uRadialCurve 50..200 = 100 @desc 中心からの明暗の勾配の指数 (%)
// @param uActivity 50..200 = 100 @desc 反復の活動量 (%)
// @param uNoiseGrain 50..250 = 100 @desc 泡立ちノイズの粒の細かさ (%)
// @param uCenterX -100..100 = 0 @desc 模様の中心の左右 (%)
// @param uCenterY -100..100 = 0 @desc 模様の中心の上下 (%)
// @param uRotate -180..180 = 0 @desc 模様全体の回転 (度)
// @param uSwirl -200..200 = 0 @desc 中心からの距離に比例したねじれ (%)
// @param uMirror 0..2 = 0 @desc 鏡像。0 = なし / 1 = 左右 / 2 = 左右上下
// @param uPixelate 0..70 = 0 @desc モザイク化の粗さ (%)。0 でなし
// @param uWaveTilt -100..100 = 0 @desc 水面の揺れの上下勾配 (%)。正で上ほど大きい
// @param uBlobScale 50..300 = 100 @desc 泡の塊の大きさの細かさ (%)
// @param uSparkle 0..180 = 100 @desc きらめきノイズの強さ (%)
// @param uPosterize 0..8 = 0 @desc 階調の段数。0 でなし (2 以上で段階化)
// @param uCausticTint color = #ffffff @desc 模様の乗算ティント
// @param uWaterTint color = #ffffff @desc 水の青色の乗算ティント
uniform float speed;
uniform float wavePct;
uniform float uRippleFreq; // 水面のさざ波の細かさ (%)
uniform float uRippleFine; // 細かいさざ波の強さ (%)
uniform float uDriftAmt; // ゆっくり漂う量 (%)
uniform float uShear; // 水面の横ずれ (%)
uniform float uFrameWarp; // 格子の歪みの指数 (%)
uniform float uFogDensity; // 奥の霞の濃さ (%)
uniform float uRadialShift; // 明暗の中心の左右ずらし (%)
uniform float uRadialCurve; // 中心からの明暗の勾配の指数 (%)
uniform float uActivity; // 反復の活動量 (%)
uniform float uNoiseGrain; // 泡立ちノイズの粒の細かさ (%)
uniform float uCenterX; // 模様の中心の左右 (%)
uniform float uCenterY; // 模様の中心の上下 (%)
uniform float uRotate; // 模様全体の回転 (度)
uniform float uSwirl; // 中心からの距離に比例したねじれ (%)
uniform float uMirror; // 鏡像 (0 なし / 1 左右 / 2 左右上下)
uniform float uPixelate; // モザイク化の粗さ (%)。0 でなし
uniform float uWaveTilt; // 水面の揺れの上下勾配 (%)。正で上ほど大きい
uniform float uBlobScale; // 泡の塊の大きさの細かさ (%)
uniform float uSparkle; // きらめきノイズの強さ (%)
uniform float uPosterize; // 階調の段数。0 でなし
uniform vec3 uCausticTint; // 模様の乗算ティント
uniform vec3 uWaterTint; // 水の青色の乗算ティント
//Random Number
float rand(vec2 co){
    return fract(sin(dot(co ,vec2(12.9898,78.233))) * 43758.5453);
}
//Noise
float noise(float p){
    float fl = floor(p);
  float fc = fract(p);
    return float(mix(rand(vec2(fl)), rand(vec2(fl + 1.0)), fc));
}
//Noise 2
float noise(vec2 n) {
    const vec2 d = vec2(0.0, 1.0);
  vec2 b = floor(n), f = smoothstep(vec2(0.0), vec2(1.0), fract(n));
    return mix(mix(rand(b), rand(b + d.yx), f.x), mix(rand(b + d.xy), rand(b + d.yy), f.x), f.y);
}
//Central Development Of Shader (CDS)        -|• |
//Shader Central Processing Function (SCPF)  -|• v
//Xylem of Mental Target of Shader (XMTS)    -|•
//                                            \-/
// /-------------------------------------------/
// v
float xmts(vec2 u, vec4 gram, float t, vec3 x, float a)
{
    //Increase Activity Level For Better Performance
    a *= 3.0*(uActivity/100.0);
    //Increase Limit Of Activity Steps For Bigger And Cleaner Scene
    t += length(a);
    //Make Rhombuses
    //Corner 1
    if(vec4(u, u) == vec4(gram.xz,gram.xz)){
        gram.yw += u;}
    //Corner 2
    else if(vec4(u, u) == vec4(gram.yw,gram.yw)){
        gram.xz += u;}
    //Corner 3
    else if(vec4(u, u) == vec4(gram.xz,gram.xz)){
        gram.yw -= u;}
    //Corner 4
    else if(vec4(u, u) == vec4(gram.yw,gram.yw)){
        gram.xz -= u;}
    //Make Good Noise to make background realistic and rough (glass with rain)
    float q =mix(mix(rand(u + vec2(0.0, 0.0)),
                     rand(u + vec2(0.0, 1.0)), u.y),
                 mix(rand(u + vec2(1.0, 0.0)),
                     rand(u + vec2(1.0, 1.0)), u.y),u.x);
    //Prepare for locating scene
    x += length(q)*a+0.1;
    //if this --------------\ is increased, The Background Will Become Smoother, Depends On How You
    //Increase It.          v
    for(float i = 0.0; i < 0.1; i++)//Recommended: 40.013
    {
        //Prepare to Shape The Grid Using Gram
        vec3 p = x * 0.5 + normalize(vec3(u, 1.0)) + gram.xyz;
        //Use a raytracing technique
        float d = length(p) - 1.0;
        //something
        t += d * 0.5;
    }
    //Add fog
    float fog = 1.0/(1.0+t*t*0.1*(uFogDensity/100.0));
    //Result fog
    return fog;
    
}
//Get Gram Color For Pool Effect
vec4 getGramColor(vec2 u, float i)
{
    return vec4(length(u*2.0-1.0)-i);
}
//Get Frame 
vec3 getFrame(vec2 u, float i, vec3 rd)
{
    vec2 p = floor(u);
    vec2 f = fract(u);
    vec2 q = f*f*(-1.0+2.0*p-rd.xy);
    return length(q) + rd * i;
}
//Get Limit And Activity
vec2 getLimit_Activity(float k, float s, vec2 u)
{
    float x = max(k-min(u.x,u.y),s-min(u.x,u.y));
    float ox = (u.x+u.y)-(u.y+u.x);
    return vec2(x, ox)+vec2(k, s);
}
//Obvious. Just an UltraViolet Ray.
vec2 getUv(vec2 u)
{
    return u+(max(u.x+u.y,u.y+u.x));
}
void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
	vec2 fcx = fragCoord.xy;
    if(uPixelate != 0.0 || uMirror != 0.0 || uRotate != 0.0 || uSwirl != 0.0 || uCenterX != 0.0 || uCenterY != 0.0){
        float hu = 0.5 * iResolution.y;
        vec2 pp = fcx - 0.5 * iResolution.xy;
        if(uPixelate != 0.0){ float pc = 2.0 + uPixelate * 0.5; pp = (floor(pp / pc) + 0.5) * pc; }
        if(uMirror != 0.0){ pp.x = abs(pp.x); if(uMirror > 1.5) pp.y = abs(pp.y); }
        if(uRotate != 0.0){ float ra = radians(uRotate); float rc = cos(ra), rs = sin(ra); pp = mat2(rc, -rs, rs, rc) * pp; }
        if(uSwirl != 0.0){ float sa = length(pp) / hu * uSwirl / 100.0; float sc = cos(sa), ss = sin(sa); pp = mat2(sc, -ss, ss, sc) * pp; }
        if(uCenterX != 0.0 || uCenterY != 0.0){ pp += vec2(uCenterX, uCenterY) * hu / 50.0; }
        fcx = pp + 0.5 * iResolution.xy;
    }
	vec2 uv = fcx / iResolution.xy;
    uv = uv * 2.0-  1.0;
    uv.x *= iResolution.x / iResolution.y;
    // VJ: 水面の揺らぎ (原作はほぼ静止画のため動きを追加)
    float T = iTime*speed;
    float wv = wavePct*0.01;
    uv += wv*0.15*vec2(sin(uv.y*3.0*(uRippleFreq/100.0)+T*0.7)+0.5*(uRippleFine/100.0)*sin(uv.y*7.0*(uRippleFreq/100.0)-T*1.1),
                       sin(uv.x*3.5*(uRippleFreq/100.0)-T*0.6)+0.5*(uRippleFine/100.0)*sin(uv.x*6.0*(uRippleFreq/100.0)+T*0.9));
    uv += wv*0.05*(uDriftAmt/100.0)*vec2(sin(T*0.23), cos(T*0.19));
    if(uWaveTilt != 0.0){ float wk = wv * 0.6 * uv.y * uWaveTilt / 100.0; uv.x += wk * sin(uv.y*3.0*(uRippleFreq/100.0)+T*0.7); uv.y += wk * sin(uv.x*3.5*(uRippleFreq/100.0)-T*0.6); }
    if(uShear != 0.0){ uv.x += uv.y*uShear/100.0; }   // ゆっくり漂う
    vec2 u = getUv(uv);
    float nbl = noise(u);
    if(uBlobScale != 100.0){ nbl = noise(u*(uBlobScale/100.0)); }
    vec2 lax = getLimit_Activity(noise(u*(uNoiseGrain/100.0)), noise(u + u.x), u);
    // VJ: sqrt(負値)=NaN で画面の対角半分が黒くなるため abs を挟んで全面に模様を出す
    vec3 x = getFrame(u, length(sqrt(abs(u))), normalize(vec3(u, 1.0)));
    if(uFrameWarp != 100.0){ x = getFrame(u, length(pow(abs(u) + 1e-4, vec2(0.5*uFrameWarp/100.0))), normalize(vec3(u, 1.0))); }
    vec4 gram = getGramColor(u, max(lax.x,lax.y));
    float col = xmts(u/max(nbl,1e-3), gram, lax.x, x, lax.y);
	float rl = length(uv);
    if(uRadialShift != 0.0){ rl = length(uv - vec2(uRadialShift/50.0, 0.0)); }
    if(uRadialCurve != 100.0){ rl = pow(max(rl, 1e-4), uRadialCurve/100.0); }
	if(uSparkle != 100.0 || uCausticTint != vec3(1.0) || uWaterTint != vec3(1.0)){
        vec4 pat = vec4(col+noise(lax+T)*(uSparkle/100.0))*rl;
        vec4 wbase = vec4(-0.025,0.025,0.6,1.0);
        pat.rgb *= uCausticTint;
        wbase.rgb *= uWaterTint;
        fragColor = pat + wbase;
    } else {
	fragColor = vec4(col+noise(lax+T))*rl+vec4(-0.025,0.025,0.6,1.0);
    }
    if(uPosterize > 1.5){ fragColor.rgb = floor(fragColor.rgb * uPosterize + 0.5) / uPosterize; }
}`
}
,
{
  name: "41/49 Tower (NdVXDD)",
  ch: ["","","",""],
  kind: 'tower4149',
  src: ''
}
,
{
  name: "Infinite House Plan (3sK3zy)",
  ch: ["","","",""],
  src: `// Shadertoy 3sK3zy "Infinite House Plan" by 104 (単一パス)。https://www.shadertoy.com/view/3sK3zy
// VJ: 影(ガンマ)・ビネット・色面を除去して白背景+黒線に。かわりにディザグラデと灰色の面を追加。
// @param speed 0..3 = 1 @desc 図面が横に流れる速さ。0 で止まる
// @param greyPct 0..100 = 60 @desc ディザグラデ / 灰色面になるセルの割合 (%)
// @param uPartitions 3..13 = 13 @desc 四分割を重ねる最大の深さ
// @param uLineWidth 40..300 = 100 @desc 線の太さ (%)
// @param uSplitJitter 0..100 = 100 @desc 分割位置のばらつき (%)。0 で必ずセルの中央 = 整った四分木
// @param uMinCell 0..170 = 100 @desc 細かいセルで分割を打ち切る条件の強さ (%)。上げるとセルが粗くなる
// @param uStopBias 50..150 = 100 @desc 分割を打ち切る近さの基準 (%)。上げると浅い所で止まる
// @param uGreyTone 30..120 = 100 @desc 灰色の面の明るさ (%)
// @param uDitherShare 0..200 = 100 @desc ディザグラデの面の割合 (%)。0 でなし
// @param uDitherGrain 100..800 = 100 @desc ディザの粒の大きさ (%)。100 で 1px
// @param uSway 0..250 = 100 @desc 上下にゆれる幅 (%)。0 で水平のまま流れる
// @param uCellAspect 40..250 = 100 @desc セルの横の長さ (%)。上げると横長
// @param uVLineWeight 20..300 = 100 @desc 縦線の太さ (%)
// @param uHLineWeight 20..300 = 100 @desc 横線の太さ (%)
// @param uDeepFade 0..100 = 0 @desc 深い (細かい) セルの線の薄れ (%)。0 でなし
// @param uRoll -180..180 = 0 @desc 画面の回転 (度)
// @param uPanX -100..100 = 0 @desc 図面の左右へのずらし (%)
// @param uPanY -100..100 = 0 @desc 図面の上下へのずらし (%)
// @param uShear -100..100 = 0 @desc 行のせん断 (%)。上下で横にずれる
// @param uSeed -100..100 = 0 @desc 分割パターンの種 (%)。別の図面に切り替わる
// @param uSwayPhase -180..180 = 0 @desc 上下のゆれの位相 (度)
// @param uMirrorY 0..100 = 0 @desc 上下を折り返す位置 (%)。0 でなし
// @param uLineSharp 40..300 = 100 @desc 線の断面の鋭さ (%)。上げると芯が黒く縁がくっきり
// @param uSplitBias -40..40 = 0 @desc 分割位置の偏り (%)。セルの片側へ寄せる
// @param uGreyRange 0..200 = 100 @desc 灰色面の濃淡のばらつき (%)
// @param uGreyShare 0..200 = 100 @desc 灰色の面の割合の倍率 (%)
// @param uDitherLow 0..200 = 100 @desc ディザの暗い側の濃さ (%)。0 で真っ黒、上げると淡い
// @param uVignette 0..100 = 0 @desc 周辺減光 (%)
// @param uGrain 0..100 = 0 @desc 紙の粒状のざらつき (%)
// @param uPaperColor color = #ffffff @desc 紙の色。全体に掛けるティント
// @param uGreyColor color = #ffffff @desc 灰色の面の色のティント
// @param uDitherColor color = #ffffff @desc ディザの面の色のティント
uniform float speed;
uniform float greyPct;  // ディザグラデ/灰色面になるセルの割合
uniform float uPartitions; // 四分割を重ねる最大の深さ。既定 13
uniform float uLineWidth; // 線の太さ (%)
uniform float uSplitJitter; // 分割位置のばらつき (%)。0 で必ずセルの中央 = 整った四分木
uniform float uMinCell; // 細かいセルで分割を打ち切る条件の強さ (%)。上げるとセルが粗くなる
uniform float uStopBias; // 分割を打ち切る近さの基準 (%)。上げると浅い所で止まる
uniform float uGreyTone; // 灰色の面の明るさ (%)
uniform float uDitherShare; // ディザグラデの面の割合 (%)。0 でなし
uniform float uDitherGrain; // ディザの粒の大きさ (%)。100 = 1px
uniform float uSway; // 上下にゆれる幅 (%)。0 で水平のまま流れる
uniform float uCellAspect; // セルの横の長さ (%)。上げると横長
uniform float uVLineWeight; // 縦線の太さ (%)
uniform float uHLineWeight; // 横線の太さ (%)
uniform float uDeepFade; // 深い (細かい) セルの線の薄れ (%)。0 でなし
uniform float uRoll; // 画面の回転 (度)
uniform float uPanX; // 図面の左右へのずらし (%)
uniform float uPanY; // 図面の上下へのずらし (%)
uniform float uShear; // 行のせん断 (%)。上下で横にずれる
uniform float uSeed; // 分割パターンの種 (%)。別の図面に切り替わる
uniform float uSwayPhase; // 上下のゆれの位相 (度)
uniform float uMirrorY; // 上下を折り返す位置 (%)。0 でなし
uniform float uLineSharp; // 線の断面の鋭さ (%)。上げると芯が黒く縁がくっきり
uniform float uSplitBias; // 分割位置の偏り (%)。セルの片側へ寄せる
uniform float uGreyRange; // 灰色面の濃淡のばらつき (%)
uniform float uGreyShare; // 灰色の面の割合の倍率 (%)
uniform float uDitherLow; // ディザの暗い側の濃さ (%)。0 で真っ黒、上げると淡い
uniform float uVignette; // 周辺減光 (%)
uniform float uGrain; // 紙の粒状のざらつき (%)
uniform vec3 uPaperColor; // 紙の色のティント
uniform vec3 uGreyColor; // 灰色の面の色のティント
uniform vec3 uDitherColor; // ディザの面の色のティント
const float lineThickness = 2.5;
const float PARTITIONS = 13.;


vec4 hash42(vec2 p)
{
	vec4 p4 = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099));
    p4 += dot(p4, p4.wzxy+33.33);
    return fract((p4.xxyz+p4.yzzw)*p4.zywx);
}

void mainImage( out vec4 o, in vec2 fragCoord )
{
    float t = (iTime*speed+1e2)*.4;
    vec2 uv = fragCoord/iResolution.xy-.5;
    vec2 R = iResolution.xy;
    uv.x *= R.x / R.y;
    if(uRoll != 0.0){ float ra = uRoll * 0.0174533; uv = mat2(cos(ra), sin(ra), -sin(ra), cos(ra)) * uv; }
    if(uMirrorY != 0.0){ float ax = uMirrorY / 100.0 - .5; uv.y = abs(uv.y - ax) + ax; }
    if(uCellAspect != 100.0){ uv.x /= (uCellAspect/100.0); }
    uv.x += t*.2;
    uv.y += sin(t + uSwayPhase * 0.0174533)*.3*(uSway/100.0);
    uv.y -= .5;
    uv += vec2(uPanX, uPanY) / 100.0;
    uv.x += uSeed * 0.37;
    if(uShear != 0.0){ uv.x += uv.y * (uShear / 100.0); }

    float gp = greyPct*0.01;
    vec2 dfc = fragCoord.xy;
    if(uDitherGrain != 100.0){ dfc = floor(fragCoord.xy/(uDitherGrain/100.0)) + 0.5; }
    float dnoise = hash42(dfc).x;
    float dthr = .38*gp;
    if(uDitherShare != 100.0){ dthr = (.15 + .23*(uDitherShare/100.0))*gp; }  // 画面固定のディザノイズ

    vec2 cellUL = floor(uv);
    vec2 cellBR = cellUL + 1.;
    vec2 seed = cellUL;
    o = vec4(1);
    float hzK = 0.0, lsK = 1.0;
    for(float i = 1.; i <= PARTITIONS; ++ i) {
        if(i > floor(uPartitions + 0.5)) break;
        vec4 h = hash42(seed+1e2*(vec2(cellBR.x, cellUL.y)+10.));
        vec2 uv2 = uv;
        float wv = 100.0/uVLineWeight, wh = 100.0/uHLineWeight;
        float dl = abs(uv2.x - cellUL.x)*wv;
        dl = min(dl, length(uv2.y - cellUL.y)*wh);
        dl = min(dl, length(uv2.x - cellBR.x)*wv);
        dl = min(dl, length(uv2.y - cellBR.y)*wh);

        float ls = smoothstep(0.,lineThickness*(uLineWidth/100.0)/max(R.x,R.y),dl);
        if(uLineSharp != 100.0){ ls = pow(ls, uLineSharp / 100.0); }
        if(uDeepFade != 0.0){ ls = mix(ls, 1.0, (uDeepFade/100.0)*((i-1.)/(PARTITIONS-1.))); }
        o.rgb *= ls;
        hzK = h.z; lsK *= ls;
        if (h.w < .15*gp*(uGreyShare/100.0)) {
            // 灰色の面
            o.rgb *= vec3((0.45 + 0.4*h.z*(uGreyRange/100.0))*(uGreyTone/100.0)) * uGreyColor;
        } else if (h.w < dthr) {
            // ディザグラデ: セル内の明度勾配をノイズ閾値で2階調に割る
            vec2 cuv = clamp((uv2 - cellUL)/max(cellBR - cellUL, 1e-4), 0., 1.);
            float g = mix(cuv.x, cuv.y, step(.5, h.x));
            if(h.y < .5) g = 1.-g;
            o.rgb *= mix(vec3((0.3+0.25*h.z)*(uDitherLow/100.0)), vec3(1.0), step(dnoise, g)) * uDitherColor;
        }
        float sp = h.y;
        if(uSplitJitter != 100.0){ sp = 0.5 + (h.y - 0.5)*(uSplitJitter/100.0); }
        if(uSplitBias != 0.0){ sp = clamp(sp + uSplitBias / 100.0, 0.05, 0.95); }
        vec2 pt = mix(cellUL, cellBR, sp);

        vec2 p2 = pt - uv;
        float r = max(fract(p2.x-.5), fract(.5-p2.x));
        r = max(r, fract(.5-p2.y));
        r = max(r, fract(p2.y-.5));
        r = 1.-r;
        vec2 sz = cellBR - cellUL;
        if (pow(sz.x * sz.y, .1) < r * 1.5 * (uStopBias/100.0)) {
            break;
        }
        vec2 thresh = sin(t*2.*h.xy)*.5+.5;
        thresh *= h.zw*.3*(uMinCell/100.0);
        if (sz.x < thresh.x || sz.y < thresh.y)
            break;

        if (uv2.x < pt.x) {// descend into quadrant.
            if (uv2.y < pt.y) {
                cellBR = pt.xy;
            } else {
              	cellUL.y = pt.y;
              	cellBR.x = pt.x;
            }
        } else {
            if (uv2.y > pt.y) {
                cellUL = pt.xy;
            } else {
                cellUL.x = pt.x;
                cellBR.y = pt.y;
            }
	    }
    }

    vjDepth = clamp((0.25 + 0.5*hzK)*lsK, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
    o = clamp(o,0.,1.);
    o.rgb *= uPaperColor;
    if(uVignette != 0.0){ vec2 vq = fragCoord / R - .5; o.rgb *= 1. - (uVignette / 100.0) * clamp(dot(vq, vq) * 2.4, 0., 1.); }
    if(uGrain != 0.0){ o.rgb += (hash42(fragCoord + fract(iTime) * 100.0).x - .5) * (uGrain / 100.0) * .3 * (o.r + .2); }
    o.a = 1.;
}`
}
,
{
  name: "Decal Scaffold (7lt3DN)",
  ch: ["","","",""],
  src: `// S112 Decal Scaffold。出自は Shadertoy 7lt3DN "spqr: decal scaffold 5"
// (Fahrenheitrequited / NuSan CorrodedBeasts) の床と柱。
// 幾何は三角プレートの塊と、左と下へ伸びる針。レイマーチは使わない。
// 各プレートを三角形の交差で一発判定するので、縁が揺れず、差分法線も AO も無い。
// 名前は Decal Scaffold (7lt3DN) のまま。カタログ S112 は動かない。
// @param speed 0..3 = 1 @desc 回転の速さ。0 で止まる
// @param spike 0..2.5 = 1 @desc 針の長さの倍率。0 で針が消える
// @param fold 0..2 = 1 @desc 針の根元の広がり。小さいと中心に寄り、大きいと外へ開く
// @param spin 0..2 = 1 @desc 回転全体の速さの倍率。0 で止まる (yaw / pitch / roll に掛かる)
// @param yaw -2..2 = 1 @desc 左右軸の回転の速さ。負で逆回り
// @param pitch -2..2 = 1 @desc 前後軸の回転の速さ。負で逆回り
// @param roll -2..2 = 1 @desc 面内の回転の速さ。負で逆回り
// @param sheen 0..1.5 = 1 @desc 縁に出る油膜の虹色の強さ
// @param uBladeWide 30..200 = 100 @desc プレートの幅 (%)
// @param uBladeThin 30..400 = 100 @desc 針の根元の厚み (%)
// @param uBladeTwist 0..250 = 100 @desc 針ごとのねじれ角 (%)。0 でそろう
// @param uFaceCam 0..130 = 100 @desc 針がカメラ側へ向く度合い (%)
// @param uBladeCount 4..24 = 24 @desc 描く針の本数 (先頭から数える)
// @param uPlateLen 30..200 = 100 @desc 大きいプレート (先頭 8 本) の長さ (%)
// @param uSmallBladeLen 30..200 = 100 @desc 小さいプレート (13 本目以降) の針の長さ (%)
// @param uCamX -100..100 = 0 @desc 注視点の左右 (%)
// @param uCamY -100..100 = 0 @desc 注視点の上下 (%)
// @param uCamDist 60..160 = 100 @desc カメラの距離 (%)。小さいと近づく
// @param uFocal 60..160 = 100 @desc レンズの焦点距離 (%)。上げると望遠
// @param uCamRoll -90..90 = 0 @desc 画面のロール (度)
// @param uLightAzim -180..180 = 0 @desc 主光源の方位 (度)
// @param uFresnel 0..300 = 100 @desc 縁のフレネル光の強さ (%)
// @param uFillBlue 0..300 = 100 @desc 青いフィル光の映り込みの強さ (%)
// @param uHorizonGlow 0..300 = 100 @desc 地平線の光る帯の映り込みの強さ (%)
// @param uEnvTint color = #ffffff @desc 映り込みの乗算ティント
// @param uFresnelTint color = #ffffff @desc 縁の光の乗算ティント
uniform float speed;
uniform float spike;
uniform float fold;
uniform float spin;
uniform float yaw;
uniform float pitch;
uniform float roll;
uniform float sheen;
uniform float uBladeWide;  // プレートの幅 (%)
uniform float uBladeThin;  // 針の根元の厚み (%)
uniform float uBladeTwist; // 針ごとのねじれ角 (%)。0 でそろう
uniform float uFaceCam;    // 針がカメラ側へ向く度合い (%)
uniform float uBladeCount; // 描く針の本数 (先頭から数える)
uniform float uPlateLen;   // 大きいプレート (先頭 8 本) の長さ (%)
uniform float uSmallBladeLen; // 小さいプレートの針の長さ (%)
uniform float uCamX;       // 注視点の左右 (%)
uniform float uCamY;       // 注視点の上下 (%)
uniform float uCamDist;    // カメラの距離 (%)
uniform float uFocal;      // レンズの焦点距離 (%)。上げると望遠
uniform float uCamRoll;    // 画面のロール (度)
uniform float uLightAzim;  // 主光源の方位 (度)
uniform float uFresnel;    // 縁のフレネル光の強さ (%)
uniform float uFillBlue;   // 青いフィル光の強さ (%)
uniform float uHorizonGlow; // 地平線の光る帯の強さ (%)
uniform vec3 uEnvTint;     // 映り込みの乗算ティント
uniform vec3 uFresnelTint; // 縁の光の乗算ティント
uniform float uSlotIsA;

mat2 rot(float a){
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

float bestT;
vec3 gKey, gL;
vec3 bestN;
float bestId;
vec3 bestAxis;

void toObject(inout vec3 p, float pitch, float yaw, float roll){
  p.xy *= rot(0.10);
  p.xz *= rot(-0.18);
  p.xy *= rot(-roll);
  p.xz *= rot(-yaw);
  p.yz *= rot(-pitch);
}

void toWorld(inout vec3 p, float pitch, float yaw, float roll){
  p.yz *= rot(pitch);
  p.xz *= rot(yaw);
  p.xy *= rot(roll);
  p.xz *= rot(0.18);
  p.xy *= rot(-0.10);
}

bool sphereHit(vec3 ro, vec3 rd, vec3 c, float r){
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float h = b * b - (dot(oc, oc) - r * r);
  if(h < 0.0) return false;
  h = sqrt(h);
  if(-b + h < 0.0008) return false;
  if(-b - h > bestT) return false;
  return true;
}

void tri(vec3 ro, vec3 rd, vec3 a, vec3 b, vec3 c, float id, vec3 axis){
  vec3 e1 = b - a;
  vec3 e2 = c - a;
  vec3 pv = cross(rd, e2);
  float det = dot(e1, pv);
  if(abs(det) < 1e-7) return;
  float inv = 1.0 / det;
  vec3 tv = ro - a;
  float u = dot(tv, pv) * inv;
  if(u < 0.0 || u > 1.0) return;
  vec3 qv = cross(tv, e1);
  float v = dot(rd, qv) * inv;
  if(v < 0.0 || u + v > 1.0) return;
  float t = dot(e2, qv) * inv;
  if(t < 0.0008 || t >= bestT) return;
  vec3 n = cross(e1, e2);
  float ln = length(n);
  if(ln < 1e-8) return;
  n /= ln;
  if(dot(n, rd) > 0.0) n = -n;
  bestT = t;
  bestN = n;
  bestId = id;
  bestAxis = axis;
}

bool gBladeCustom = false;
bool gBladeAdj = false;

void bladeO(vec3 ro, vec3 rd, vec3 dir, float len, float wide, float thin, float twist, vec3 origin, float faceAmt, float id){
  if(spike < 0.001) return;
  dir = normalize(dir);
  vec3 up = abs(dir.y) < 0.82 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 x = normalize(cross(up, dir));
  vec3 y = cross(dir, x);
  float c = cos(twist), s = sin(twist);
  vec3 x2 = x * c + y * s;
  vec3 camN = normalize(vec3(-0.08, 0.12, 1.0));
  x2 = normalize(mix(x2, camN, clamp(faceAmt, 0.0, 0.80)));
  if(abs(dot(x2, dir)) > 0.96) x2 = normalize(camN + vec3(0.0, 1.0, 0.0));
  vec3 y2 = normalize(cross(dir, x2));
  x2 = normalize(cross(y2, dir));
  float grow = max(spike, 0.0);
  float spr = mix(0.70, 1.28, clamp(fold, 0.0, 2.0) * 0.5);
  origin *= spr;
  vec3 tip = origin + dir * (len * grow);
  vec3 baseC = origin - dir * 0.16;
  vec3 v1 = baseC - x2 * thin - y2 * (wide * 0.15);
  vec3 v2 = baseC + x2 * thin - y2 * (wide * 0.15);
  vec3 v3 = baseC + y2 * wide;
  vec3 cen = (tip + v1 + v2 + v3) * 0.25;
  float rad = max(length(tip - cen), max(length(v1 - cen), max(length(v2 - cen), length(v3 - cen)))) + 0.004;
  if(!sphereHit(ro, rd, cen, rad)) return;
  tri(ro, rd, v1, v2, v3, id, dir);
  tri(ro, rd, tip, v2, v1, id, dir);
  tri(ro, rd, tip, v3, v2, id, dir);
  tri(ro, rd, tip, v1, v3, id, dir);
}

void bladeC(vec3 ro, vec3 rd, vec3 dir, float len, float wide, float thin, float twist, vec3 origin, float faceAmt, float id){
  if(spike < 0.001) return;
  wide *= uBladeWide / 100.0;
  thin *= uBladeThin / 100.0;
  twist *= uBladeTwist / 100.0;
  faceAmt *= uFaceCam / 100.0;
  dir = normalize(dir);
  vec3 up = abs(dir.y) < 0.82 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 x = normalize(cross(up, dir));
  vec3 y = cross(dir, x);
  float c = cos(twist), s = sin(twist);
  vec3 x2 = x * c + y * s;
  vec3 camN = normalize(vec3(-0.08, 0.12, 1.0));
  x2 = normalize(mix(x2, camN, clamp(faceAmt, 0.0, 0.80)));
  if(abs(dot(x2, dir)) > 0.96) x2 = normalize(camN + vec3(0.0, 1.0, 0.0));
  vec3 y2 = normalize(cross(dir, x2));
  x2 = normalize(cross(y2, dir));
  float grow = max(spike, 0.0);
  float spr = mix(0.70, 1.28, clamp(fold, 0.0, 2.0) * 0.5);
  origin *= spr;
  vec3 tip = origin + dir * (len * grow);
  vec3 baseC = origin - dir * 0.16;
  vec3 v1 = baseC - x2 * thin - y2 * (wide * 0.15);
  vec3 v2 = baseC + x2 * thin - y2 * (wide * 0.15);
  vec3 v3 = baseC + y2 * wide;
  vec3 cen = (tip + v1 + v2 + v3) * 0.25;
  float rad = max(length(tip - cen), max(length(v1 - cen), max(length(v2 - cen), length(v3 - cen)))) + 0.004;
  if(!sphereHit(ro, rd, cen, rad)) return;
  tri(ro, rd, v1, v2, v3, id, dir);
  tri(ro, rd, tip, v2, v1, id, dir);
  tri(ro, rd, tip, v3, v2, id, dir);
  tri(ro, rd, tip, v1, v3, id, dir);
}

void blade(vec3 ro, vec3 rd, vec3 dir, float len, float wide, float thin, float twist, vec3 origin, float faceAmt, float id){
  if(gBladeAdj){
    if(id > uBladeCount + 0.5) return;
    if(id < 8.5) len *= uPlateLen / 100.0;
    if(id > 12.5) len *= uSmallBladeLen / 100.0;
  }
  if(gBladeCustom) bladeC(ro, rd, dir, len, wide, thin, twist, origin, faceAmt, id);
  else bladeO(ro, rd, dir, len, wide, thin, twist, origin, faceAmt, id);
}

void trace(vec3 ro, vec3 rd){
  bestT = 1e9;
  bestN = vec3(0.0, 1.0, 0.0);
  bestId = 0.0;
  bestAxis = vec3(0.0, 1.0, 0.0);
  if(!sphereHit(ro, rd, vec3(0.08, 0.02, 0.0), 2.7 * max(spike, 0.2) + 1.35)) return;
  blade(ro, rd, vec3( 0.18,  1.00,  0.12), 1.25, 0.62, 0.040, 0.20, vec3(-0.20, -0.35,  0.04), 0.62, 1.0);
  blade(ro, rd, vec3(-0.92, -0.16,  0.22), 1.55, 0.50, 0.038, 0.85, vec3( 0.42,  0.10, -0.06), 0.58, 2.0);
  blade(ro, rd, vec3( 0.10, -0.96, -0.18), 1.15, 0.55, 0.036, 1.40, vec3( 0.02,  0.38,  0.12), 0.70, 3.0);
  blade(ro, rd, vec3( 0.22,  0.16,  1.00), 1.05, 0.58, 0.034, 0.45, vec3(-0.08, -0.05, -0.32), 0.48, 4.0);
  blade(ro, rd, vec3(-0.28,  0.78,  0.42), 1.10, 0.46, 0.036, 1.10, vec3( 0.28, -0.28, -0.08), 0.55, 5.0);
  blade(ro, rd, vec3( 0.72, -0.38, -0.55), 0.95, 0.48, 0.034, 0.60, vec3(-0.22,  0.18,  0.22), 0.42, 6.0);
  blade(ro, rd, vec3(-0.55, -0.35,  0.75), 0.90, 0.42, 0.032, 1.75, vec3( 0.30,  0.16, -0.18), 0.66, 7.0);
  blade(ro, rd, vec3( 0.85,  0.48,  0.18), 0.85, 0.40, 0.034, 0.30, vec3(-0.18, -0.16,  0.06), 0.60, 8.0);
  blade(ro, rd, vec3(-1.00, -0.05,  0.06), 2.35, 0.16, 0.048, 0.15, vec3( 0.28,  0.02,  0.02), 0.72, 9.0);
  blade(ro, rd, vec3(-0.78, -0.52,  0.12), 2.05, 0.14, 0.044, 0.90, vec3( 0.22,  0.16,  0.00), 0.64, 10.0);
  blade(ro, rd, vec3(-0.22, -0.96,  0.10), 1.75, 0.12, 0.058, 0.40, vec3( 0.18,  0.22,  0.06), 0.28, 11.0);
  blade(ro, rd, vec3(-0.96,  0.24,  0.10), 1.60, 0.13, 0.046, 1.25, vec3( 0.16, -0.08,  0.08), 0.38, 12.0);
  blade(ro, rd, vec3( 0.08, -0.28,  0.96), 1.15, 0.18, 0.040, 0.70, vec3( 0.10,  0.06, -0.12), 0.46, 13.0);
  blade(ro, rd, vec3( 0.55,  0.78, -0.28), 0.72, 0.34, 0.032, 0.50, vec3(-0.06, -0.10,  0.14), 0.68, 14.0);
  blade(ro, rd, vec3(-0.40,  0.22, -0.88), 0.68, 0.30, 0.030, 1.55, vec3( 0.18,  0.04,  0.20), 0.44, 15.0);
  blade(ro, rd, vec3( 0.92, -0.12,  0.32), 0.64, 0.36, 0.030, 0.25, vec3(-0.14,  0.08, -0.08), 0.62, 16.0);
  blade(ro, rd, vec3(-0.15,  0.92,  0.35), 0.70, 0.22, 0.040, 1.05, vec3( 0.12, -0.20,  0.02), 0.34, 17.0);
  blade(ro, rd, vec3( 0.40, -0.86,  0.28), 0.66, 0.28, 0.032, 1.90, vec3(-0.04,  0.24,  0.06), 0.52, 18.0);
  blade(ro, rd, vec3(-0.66,  0.62,  0.40), 0.60, 0.26, 0.030, 0.15, vec3( 0.24, -0.12, -0.10), 0.58, 19.0);
  blade(ro, rd, vec3( 0.30,  0.25,  0.92), 0.55, 0.32, 0.028, 2.10, vec3( 0.00,  0.02, -0.16), 0.74, 20.0);
  blade(ro, rd, vec3(-0.88, -0.40, -0.22), 0.85, 0.20, 0.036, 0.75, vec3( 0.36,  0.18,  0.10), 0.50, 21.0);
  blade(ro, rd, vec3( 0.15,  0.55, -0.82), 0.62, 0.30, 0.030, 1.30, vec3( 0.06, -0.08,  0.24), 0.40, 22.0);
  blade(ro, rd, vec3( 0.68,  0.62,  0.38), 0.58, 0.24, 0.034, 0.55, vec3(-0.10, -0.14,  0.02), 0.36, 23.0);
  blade(ro, rd, vec3(-0.48, -0.78,  0.38), 0.74, 0.22, 0.034, 1.65, vec3( 0.20,  0.26, -0.06), 0.48, 24.0);
}

vec3 envMap(vec3 r){
  float y = r.y;
  vec3 sky = mix(vec3(0.030, 0.036, 0.048), vec3(0.50, 0.60, 0.74), smoothstep(-0.05, 0.50, y));
  sky = mix(sky, vec3(0.94, 0.96, 0.99), smoothstep(0.58, 1.0, y));
  vec3 key = gKey;
  sky += vec3(1.0) * pow(max(dot(r, key), 0.0), 40.0) * 1.7;
  vec3 fill = normalize(vec3(-0.80, 0.22, 0.40));
  sky += vec3(0.22, 0.38, 0.72) * pow(max(dot(r, fill), 0.0), 5.0) * 0.9 * (uFillBlue / 100.0);
  sky += vec3(0.88, 0.92, 0.98) * exp(-abs(y - 0.03) * 28.0) * (uHorizonGlow / 100.0);
  vec3 ground = vec3(0.010, 0.011, 0.014);
  float warm = pow(max(dot(r, normalize(vec3(-0.15, -1.0, 0.45))), 0.0), 4.5);
  ground += vec3(0.36, 0.20, 0.07) * warm * 0.55;
  float band = smoothstep(0.18, 0.0, abs(r.x + 0.2));
  sky = mix(sky, sky * 0.22, band * smoothstep(0.15, -0.45, y));
  return mix(ground, sky, smoothstep(-0.20, 0.08, y));
}

vec3 shade(vec3 rd, vec3 n, float id){
  vec3 r = reflect(rd, n);
  float ndv = max(dot(n, -rd), 0.0);
  float fres = pow(1.0 - ndv, 2.4);
  vec3 col = envMap(r) * uEnvTint;
  col *= 0.55 + 0.45 * ndv;
  col += vec3(0.72, 0.80, 0.92) * uFresnelTint * fres * 0.75 * (uFresnel / 100.0);
  vec3 L = gL;
  col += vec3(1.0) * pow(max(dot(r, L), 0.0), 64.0) * 0.9;
  float pick = fract(id * 1.618034);
  float filmGate = smoothstep(0.40, 0.62, pick);
  float film = sheen * fres * (0.08 + 0.55 * filmGate);
  float phase = dot(n, vec3(0.6, 1.3, 0.45)) * 0.75 + id * 0.51 + fres * 1.4;
  vec3 oil = 0.5 + 0.5 * cos(6.2831853 * (phase + vec3(0.00, 0.33, 0.67)));
  col = mix(col, col * (0.35 + oil), clamp(film, 0.0, 0.65));
  col = max(col, 0.0);
  col = col / (1.0 + col * 0.26);
  return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord){
  gKey = normalize(vec3(0.32, 0.80, 0.40));
  gL = normalize(vec3(0.38, 0.88, 0.26));
  if(uLightAzim != 0.0){ mat2 la = rot(radians(uLightAzim)); gKey.xz = la * gKey.xz; gL.xz = la * gL.xz; }
  gBladeAdj = uBladeCount < 23.5 || uPlateLen != 100.0 || uSmallBladeLen != 100.0;
  gBladeCustom = uBladeWide != 100.0 || uBladeThin != 100.0 || uBladeTwist != 100.0 || uFaceCam != 100.0;
  vec2 uv = (fragCoord.xy - 0.5 * iResolution.xy) / iResolution.y;
  uv -= iPan * (0.5 * iResolution.xy / iResolution.y);
  uv /= max(iZoom, 0.20);
  if(uCamRoll != 0.0){ uv = rot(radians(uCamRoll)) * uv; }

  // Pulled back a little from the previous close camera, with a slightly wider lens
  // so the needles sit inside the frame instead of being cropped.
  vec3 ta = vec3(0.04, -0.02, 0.00);
  if(uCamX != 0.0 || uCamY != 0.0){ ta.xy += vec2(uCamX, uCamY) / 100.0; }
  vec3 ro = ta + vec3(0.32, 0.24, 1.62) * 1.22 * (uCamDist / 100.0);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(uu * uv.x + vv * uv.y + ww * (1.05 * (uFocal / 100.0)));

  float tt = iTime * speed;
  float spn = spin;
  // Each axis is a constant rate, so the angle runs through full turns.
  // Pitch is not a nod: at 1 it keeps going past upside-down and back.
  // Rates differ so the three loops do not lock together. Negative reverses.
  float yawA = tt * 0.85 * yaw * spn;
  float pitchA = tt * 0.55 * pitch * spn;
  float rollA = tt * 0.38 * roll * spn;
  vec3 roO = ro;
  vec3 rdO = rd;
  toObject(roO, pitchA, yawA, rollA);
  toObject(rdO, pitchA, yawA, rollA);

  trace(roO, rdO);

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  if(bestT < 1e8){
    vec3 n = bestN;
    toWorld(n, pitchA, yawA, rollA);
    col = shade(rd, normalize(n), bestId);
    alpha = 1.0;
    vjDepth = clamp(1.0 - (bestT - (length(ro) - 2.0)) / 4.0, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
  }
  // Coverage stays in alpha. Shader.preprocess forces uSlotIsA to 0 and
  // composites Slot A (opaque + uBgColor) in the entrypoint.
  alpha *= 1.0 + uSlotIsA * 0.0;
  fragColor = vec4(col, alpha);
}
`
}
,
{
  name: "Lappronov Relief (mtdGDM)",
  ch: ["","","",""],
  src: `// Shadertoy mtdGDM "Animated Lappronov Fractal Shade" by goooo (単一パス)。https://www.shadertoy.com/view/mtdGDM
// VJ: 原作の height をそのまま高さ場として立体化する。この式は log2 で発散するため
// 尾根が数学的に無限に鋭い = トゲを後付けせずフラクタル自身の刃が立ち上がる。
// 視線に沿って高さ場を追跡 (parallax occlusion) するので稜線が手前を隠し、
// シルエットも尖る。幾何は低イテレーション / 色は高イテレーションで負荷を分ける。
// @param speed 0..3 = 1 @desc 動きの速さ。0 で止まる
// @param zoomPct 0..100 = 45 @desc 脈動ズームの深さ (%)
// @param driftPct 0..200 = 100 @desc ドメインが流れる量 (%)。Lissajous 状に動く
// @param reliefPct 0..100 = 65 @desc 高さ (%)。0 で平面
// @param steps 4..24 = 14 @desc 高さ場を視線に沿って追跡するステップ数。多いほど稜線の隠れ方が正確
// @param gIter 2..10 = 4 @desc 幾何用フラクタルの反復数。多いと鋭く重い
// @param cIter 4..30 = 14 @desc 色用フラクタルの反復数。多いと色が細かく重い
// @param bumpPct 0..200 = 100 @desc 法線の強さ (%)。大きいほど凹凸の陰影が強い
// @param black bool = false @desc ON で立体を黒インクの版画にする (Slot A は白地に黒、Slot B は黒のみ)
// @param uSceneAngle -180..180 = 0 @desc 画面全体の回転 (度)
// @param uMirrorX 0..100 = 0 @desc 左右対称にする度合い (%)
// @param uStretchX 70..105 = 100 @desc 模様の横幅 (%)。小さいと横に引き伸ばされる
// @param uBaseShiftX -50..50 = 0 @desc フラクタル窓の横ずらし
// @param uBaseShiftY -50..50 = 0 @desc フラクタル窓の縦ずらし
// @param uViewAngle -180..180 = 0 @desc 視線の傾く向き (度)。稜線の隠れ方が変わる
// @param uLightAzimuth -180..180 = 0 @desc 光の向きのずれ (度)
// @param uLightElevation 20..250 = 100 @desc 光の高さ (%)。小さいと低く斜めから
// @param uDiffuseAmount 0..200 = 100 @desc 拡散光の強さ (%)
// @param uAmbientLevel 0..200 = 100 @desc 環境光の量 (%)。小さいと影が深い
// @param uSpecSharp 5..300 = 100 @desc ハイライトの絞り (%)。大きいほど小さく鋭い
// @param uAOAmount 0..200 = 100 @desc 谷の陰り (AO) の強さ (%)
// @param uNormalRadius 50..400 = 100 @desc 法線を取る幅 (%)。大きいと凹凸がなめらか
// @param uPaletteDensity 70..160 = 100 @desc 色の縞の細かさ (%)
// @param uBlendCurve 40..250 = 100 @desc 2 つの色の混ざり方の曲線 (%)
// @param uValleyTint color = #ffffff @desc 谷 (立体) の色。掛け算
// @param uSpecTint color = #ffffff @desc ハイライトの色。掛け算
// @param uInkLevels 0..6 = 0 @desc 色の段数。0 で滑らか
// @param uVignetteAmount 0..100 = 0 @desc 周辺を暗くする量 (%)
// @param uGrainAmount 0..60 = 0 @desc 粒状ノイズの量 (%)
uniform float speed;
uniform float zoomPct;    // 脈動ズームの深さ
uniform float driftPct;   // ドメインが流れる量 (Lissajous)
uniform float reliefPct;  // 高さ (0=平面)
uniform float steps;      // 高さ場を追跡するステップ数
uniform float gIter;      // 幾何用フラクタル反復 (軽い)
uniform float cIter;      // 色用フラクタル反復 (原作は 30)
uniform float bumpPct;    // 法線の強さ
uniform float black;      // Black: 立体を黒インクに (Slot A=白地に黒 / Slot B=透過に黒のみ)
uniform float uSlotIsA;   // 1=Slot A / 0=Slot B (B では黒い部分を透過)
uniform float uSceneAngle; // 画面全体の回転 (度)
uniform float uMirrorX;   // 左右対称にする度合い (%)
uniform float uStretchX;  // 模様の横幅 (%)。小さいと横に引き伸ばされる
uniform float uBaseShiftX; // フラクタル窓の横ずらし
uniform float uBaseShiftY; // フラクタル窓の縦ずらし
uniform float uViewAngle; // 視線の傾く向き (度)。稜線の隠れ方が変わる
uniform float uLightAzimuth; // 光の向きのずれ (度)
uniform float uLightElevation; // 光の高さ (%)。小さいと低く斜めから
uniform float uDiffuseAmount; // 拡散光の強さ (%)
uniform float uAmbientLevel; // 環境光の量 (%)。小さいと影が深い
uniform float uSpecSharp; // ハイライトの絞り (%)
uniform float uAOAmount; // 谷の陰り (AO) の強さ (%)
uniform float uNormalRadius; // 法線を取る幅 (%)。大きいと凹凸がなめらか
uniform float uPaletteDensity; // 色の縞の細かさ (%)
uniform float uBlendCurve; // 2 つの色の混ざり方の曲線 (%)
uniform vec3 uValleyTint; // 谷 (立体) の色 (掛け算)
uniform vec3 uSpecTint; // ハイライトの色 (掛け算)
uniform float uInkLevels; // 色の段数。0 で滑らか
uniform float uVignetteAmount; // 周辺を暗くする量 (%)
uniform float uGrainAmount; // 粒状ノイズの量 (%)
// @param uBgColor color = #000000 @desc 背景の色。Slot A で敷かれ、黒モードでは紙の色 (黒のままなら白紙)
uniform vec3 uBgColor;    // Slot A の背景色 (黒モードの紙の色。黒のままなら白紙)
#define FRACTAL_SEQUENCE_LENGTH 9
int fractalSequence[] = int[FRACTAL_SEQUENCE_LENGTH](0, 0, 1, 0, 0, 0, 1, 1, 1);
float TT_;
float W_[20];        // ウェイトは 1 フレーム 1 回だけ作る (高さ場を何度も引くため)
float DEPTH_;
mat2 rot2(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }

// 原作の height。反復数を可変にして幾何用(低)と色用(高)で使い分ける。
float lapHeight(vec2 c, int ITER){
    float x = 0.5;
    float height = 0.0;
    int SEQN = int(min(float(FRACTAL_SEQUENCE_LENGTH), iResolution.y));
    for(int it = 0; it < ITER; it++){
        for(int st = 0; st < SEQN; ++st){
            x = W_[st] * c[fractalSequence[st]] * x * (1.0 - x);
            // log2(0) = -inf → NaN 汚染の元。下限でクランプする
            height += log2(max(abs(W_[st] * c[fractalSequence[st]] * (1.0 - 2.0*x)), 1e-12));
        }
    }
    return height / (float(ITER) * float(FRACTAL_SEQUENCE_LENGTH));
}

// 原作の彩色 (height から色を作る部分はそのまま)
vec3 lapColor(float height){
    vec3 colorShift = vec3(.8, .55, .00330) + TT_ * 0.74;
    vec3 color1 = cos((colorShift + 2.5 * (uPaletteDensity / 100.0) * abs(height)) * 3.14159265) * 0.5 + 0.5;
    vec3 color2 = vec3(0.5) + 0.5 * sin(vec3(0.3, 0.33, 0.3) + 2.5 * (uPaletteDensity / 100.0) * abs(height) + TT_ * 0.5);
    return (height < 0.0) ? mix(color1, color2, pow(abs(height), .625 * (uBlendCurve / 100.0))) : vec3(0.0);
}

// 高さ 0..1 (height が負の領域ほど高い = 原作で色が出る領域が山になる)
float reliefAt(vec2 c, int ITER){
    return clamp(-lapHeight(c, ITER) * 1.5, 0.0, 1.0);
}

void mainImage(out vec4 finalColor, in vec2 pixelCoordinate) {
    float tt = iTime*speed;
    TT_ = tt*0.25;   // 原作の5倍速で色とウェイトが動く
    int WN = int(min(20.0, iResolution.x));
    for(int i = 0; i < WN; i++) W_[i] = .97 + .028 * sin(float(i) + 4.001 + 0.76 * TT_);

    // 原作どおり uv は ±0.5 (c が [3,4] のカオス域に収まる。アスペクト補正すると域外=黒になる)
    vec2 uv = pixelCoordinate.xy/iResolution.xy - 0.5;
    uv = rot2(0.12*sin(tt*0.21))*uv;
    if(uSceneAngle != 0.0){ uv = rot2(uSceneAngle * 0.017453293) * uv; }
    if(uMirrorX != 0.0){ uv.x = mix(uv.x, abs(uv.x), uMirrorX / 100.0); }

    // 脈動ズーム + ドメインの流れ。窓 (base ± 0.5*sc) が常にカオス域 [3,4] の内側に
    // 収まるよう振幅を決める。外へ出ると height>=0 = 全黒になり、絵が隅に寄る。
    float zm = 1.0 + (zoomPct*0.01)*0.35*sin(tt*0.9);          // 0.65..1.35
    vec2 pan = vec2(0.08*sin(tt*0.37), 0.07*cos(tt*0.29)) * (driftPct*0.01);
    vec2 base = vec2(3.5) + pan;
    if(uBaseShiftX != 0.0 || uBaseShiftY != 0.0){ base += vec2(uBaseShiftX, uBaseShiftY) * 0.001; }
    vec2 sc = vec2(0.60*zm);
    if(uStretchX != 100.0){ sc.x *= uStretchX / 100.0; }                                    // 半幅 最大 ±0.405

    int GI = int(min(gIter, iResolution.x));
    int CI = int(min(cIter, iResolution.x));
    DEPTH_ = reliefPct*0.01*0.55;

    // 視線の傾き (ゆっくり回る = 稜線の見え方が回り込む)
    vec2 vdir = vec2(sin(tt*0.17), cos(tt*0.13));
    if(uViewAngle != 0.0){ vdir = rot2(uViewAngle * 0.017453293) * vdir; }

    // 高さ場を視線に沿って追跡 (手前の稜線が奥を隠す)
    int NS = int(min(steps, iResolution.x));
    float dt = 1.0/float(NS);
    float t = 0.0, pt = 0.0, ph = 1.0;
    vec2 hitUV = uv;
    float hitH = 0.0;
    for(int i = 0; i < NS; i++){
        t += dt;
        vec2 sp = uv + vdir*DEPTH_*t;
        float h = reliefAt(base + sp*sc, GI);
        if(h > 1.0 - t){
            // 交点を線形補間で詰める (稜線をギザギザにしない)
            float a = (1.0 - pt) - ph;
            float b = (1.0 - t) - h;
            float f = clamp(a/(a - b + 1e-6), 0.0, 1.0);
            float tf = mix(pt, t, f);
            hitUV = uv + vdir*DEPTH_*tf;
            hitH = reliefAt(base + hitUV*sc, GI);
            break;
        }
        pt = t; ph = h; hitUV = sp; hitH = h;
    }

    vjDepth = clamp(hitH, 0.0, 1.0); // 深度 (高さ場 0..1 → 3D FX がこれで持ち上げる)
    // 法線 (低イテレーションの高さ場から中央差分)
    float e = 1.6/iResolution.y;
    if(uNormalRadius != 100.0){ e *= uNormalRadius / 100.0; }
    float hx = reliefAt(base + (hitUV + vec2(e,0.0))*sc, GI) - reliefAt(base + (hitUV - vec2(e,0.0))*sc, GI);
    float hy = reliefAt(base + (hitUV + vec2(0.0,e))*sc, GI) - reliefAt(base + (hitUV - vec2(0.0,e))*sc, GI);
    float k = (bumpPct*0.01) * DEPTH_ / (2.0*e);
    vec3 n = normalize(vec3(-hx*k, -hy*k, 1.0));

    // 色はフラクタルそのまま (高イテレーションで質を出す)
    vec3 col = lapColor(lapHeight(base + hitUV*sc, CI));

    // 陰影: 回る光源 + 谷を締める AO + 稜線のハイライト
    // (対角ゲインによる偏り補正は四隅に影が出るので入れない)
    if(uValleyTint != vec3(1.0)){ col *= uValleyTint; }
    float la = tt*0.45;
    if(uLightAzimuth != 0.0){ la += uLightAzimuth * 0.017453293; }
    vec3 L = normalize(vec3(cos(la), sin(la), 0.75 * (uLightElevation / 100.0)));
    float dif = max(dot(n, L), 0.0);
    float spec = pow(max(dot(reflect(-L, n), vec3(0.0,0.0,1.0)), 0.0), 42.0 * (uSpecSharp / 100.0));
    float ao = mix(1.0, 0.55 + 0.45*hitH, 0.5 * (uAOAmount / 100.0));
    col = col * (0.55 * (uAmbientLevel / 100.0) + 0.75 * (uDiffuseAmount / 100.0) * dif) * ao;
    col += uSpecTint * spec * 0.45 * hitH;

    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    float mask = smoothstep(0.0, 0.05, lum);   // 形のマスク (Slot B の alpha)

    // Black モード: 色を捨てて黒インクの版画にする。
    // Slot A は白地に黒 (黒背景だと黒い立体が見えないため) / Slot B は黒インクのみで背景は透過。
    float bk = step(0.5, black);
    vec3 paper = (max(uBgColor.r, max(uBgColor.g, uBgColor.b)) < 0.004) ? vec3(1.0) : uBgColor;   // 黒モードの紙: 既定は白
    if(bk > 0.001){
        float ink = smoothstep(0.02, 0.45, lum);      // 稜線が明るいほど濃い黒
        vec3 onA = mix(paper, vec3(0.0), ink);
        col = mix(col, mix(vec3(0.0), onA, uSlotIsA), bk);
        mask = mix(mask, ink, bk);                     // 黒モードでは濃さ=不透明度
    } else {
        col += uBgColor * (1.0 - mask) * uSlotIsA;     // 通常モード: Slot A の背景に uBgColor を敷く
    }

    if(uInkLevels != 0.0){ col = floor(col * uInkLevels + 0.5) / uInkLevels; }
    if(uVignetteAmount != 0.0){ vec2 q = pixelCoordinate.xy / iResolution.xy - 0.5; col *= 1.0 - uVignetteAmount / 100.0 * clamp(dot(q, q) * 2.0, 0.0, 1.0); }
    if(uGrainAmount != 0.0){ col += (fract(sin(dot(pixelCoordinate.xy, vec2(12.9898, 78.233)) + iTime) * 43758.5453) - 0.5) * uGrainAmount / 100.0 * 0.4 * mask; }

    // Slot A=不透明(背景色/紙) / Slot B=背景を透過
    float a = mix(mask, 1.0, uSlotIsA);
    finalColor = vec4(col, a);
}`
}
,
{
  name: "Nouveau Tiles (3tlfRr)",
  ch: ["images/etc/cd_emblem.png","","",""],
  src: `// Shadertoy 3tlfRr "Shader Nouveau" (mathieu_h) のタイル構成を流用。
// ディスク模様のかわりに C008 (cyber ui) の中央エンブレム画像を敷き詰め、
// タイルごとにランダム回転 (スナップ) + パン + 段階ズーム。
// @param speed 0..3 = 1 @desc 動きの速さ。0 で止まる (回転・パン・ズーム段階)
// @param tiles 2..12 = 4 @desc 画面内のタイル数
// @param randPct 0..100 = 100 @desc ランダム回転の量 (%)
// @param snapPct 0..100 = 80 @desc 回転のスナップ量 (%)。100 に近いほどカクッと切り替わる
// @param black bool = false @desc ON で線を白でなく黒にする (Slot A は白地に黒、Slot B は黒のみ)
// @param uTileAspect 50..200 = 100 @desc タイルの縦横比 (%)。上げると縦に細長く
// @param uEmblemScale 50..160 = 100 @desc エンブレムの大きさ (%)
// @param uTileTwist -300..300 = 0 @desc タイル内の中心からのねじれ (%)。負で逆回り
// @param uTileMirror 0..100 = 0 @desc エンブレムの左右の鏡像 (%)
// @param uBrickShift 0..100 = 0 @desc 段ごとの横ずらし (%)。100 でレンガ積み
// @param uZoomStep 0..200 = 100 @desc 段階ズームの振れ幅 (%)。0 で固定
// @param uVignetteSize 0..400 = 100 @desc 周辺の暗がりの強さ (%)。0 で消える
// @param uLineCut 30..300 = 100 @desc 細線の抜け (%)。上げると細く淡くなる
// @param uViewShiftX -100..100 = 0 @desc 構図全体の横ずらし (%)
// @param uViewShiftY -100..100 = 0 @desc 構図全体の縦ずらし (%)
// @param uViewAngle -180..180 = 0 @desc 構図全体の回転角 (度)
// @param uPanAngle -180..180 = 0 @desc パンの向き (度)。0 で右上へ流れる
// @param uTileMirrorY 0..100 = 0 @desc エンブレムの上下の鏡像 (%)
// @param uEmblemShiftX -50..50 = 0 @desc エンブレムをタイル内で横にずらす (%)
// @param uEmblemShiftY -50..50 = 0 @desc エンブレムをタイル内で縦にずらす (%)
// @param uTileSizeJitter 0..100 = 0 @desc タイルごとのエンブレムの大小のばらつき (%)
// @param uTileDropout 0..90 = 0 @desc 空になるタイルの割合 (%)
// @param uTileOffsetJitter 0..60 = 0 @desc タイルごとの中心ずれのばらつき (%)
// @param uSnapSharp 20..300 = 100 @desc 回転スナップの急峻さ (%)。上げるとパッと切り替わる
// @param uVignetteCurve 40..300 = 100 @desc 周辺の暗がりの勾配の指数 (%)
// @param uFrameLine 0..100 = 0 @desc タイルの縁取り線の太さ (%)。0 でなし
// @param uLightColor color = #ffffff @desc 線の色。黒モードでは紙の色に掛けるティント
uniform float speed;
uniform float tiles;    // 画面内のタイル数
uniform float randPct;  // ランダム回転の量
uniform float snapPct;  // 100 に近いほど回転がカクッとスナップ
uniform float black;    // Black: 線を白ではなく黒に (Slot A=白地に黒 / Slot B=透過に黒のみ)
uniform float uSlotIsA; // 1=Slot A / 0=Slot B (B では線以外を透過)
// @param uBgColor color = #000000 @desc 背景の色。Slot A で敷かれ、黒モードでは紙の色 (黒のままなら白紙)
uniform vec3 uBgColor;  // Slot A の背景色 (黒モードの紙の色。黒のままなら白紙)
uniform float uTileAspect;   // タイルの縦横比 (%)。上げると縦に細長く
uniform float uEmblemScale;  // エンブレムの大きさ (%)
uniform float uTileTwist;    // タイル内の中心からのねじれ (%)。負で逆回り
uniform float uTileMirror;   // エンブレムの左右の鏡像 (%)
uniform float uBrickShift;   // 段ごとの横ずらし (%)。100 でレンガ積み
uniform float uZoomStep;     // 段階ズームの振れ幅 (%)。0 で固定
uniform float uVignetteSize; // 周辺の暗がりの強さ (%)。0 で消える
uniform float uLineCut;      // 細線の抜け (%)。上げると細く淡くなる
uniform float uViewShiftX;   // 構図全体の横ずらし (%)。回転と周辺の暗がりの中心も動く
uniform float uViewShiftY;   // 構図全体の縦ずらし (%)
uniform float uViewAngle;    // 構図全体の回転角 (度)
uniform float uPanAngle;     // パンの向き (度)。0 で右上へ流れる
uniform float uTileMirrorY;  // エンブレムの上下の鏡像 (%)
uniform float uEmblemShiftX; // エンブレムをタイル内で横にずらす (%)。タイルと一緒に回る
uniform float uEmblemShiftY; // エンブレムをタイル内で縦にずらす (%)
uniform float uTileSizeJitter; // タイルごとのエンブレムの大小のばらつき (%)
uniform float uTileDropout;  // 空になるタイルの割合 (%)
uniform float uTileOffsetJitter; // タイルごとの中心ずれのばらつき (%)
uniform float uSnapSharp;    // 回転スナップの急峻さ (%)。上げるとパッと切り替わる
uniform float uVignetteCurve; // 周辺の暗がりの勾配の指数 (%)
uniform float uFrameLine;    // タイルの縁取り線の太さ (%)。0 でなし
uniform vec3 uLightColor;    // 明部の色。線 (黒モードでは紙) に掛けるティント
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
mat2 rot2(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
void mainImage(out vec4 fragColor, in vec2 fragCoord){
    vec2 uv = (2.0*fragCoord - iResolution.xy)/iResolution.y;
    if(uViewShiftX != 0.0 || uViewShiftY != 0.0){ uv += vec2(uViewShiftX, uViewShiftY)/50.0; }
    if(uViewAngle != 0.0){ uv = rot2(uViewAngle*0.0174533)*uv; }
    float t = iTime*speed;
    // 全体のゆっくり回転 (原作の rotSpeed 相当)
    uv = rot2(0.08*t)*uv;
    // 段階ズーム: round(cos) で数秒ごとに 3 段階を巡回 (原作の dynZoom)
    float dz = floor(cos(t/2.5) + 0.5);
    float zoom = max(0.8 + dz*(uZoomStep/100.0), 0.35);
    // パン (原作の pan_dir/pan_speed)
    vec2 pan = vec2(1.0, 1.0)*0.2*t;
    if(uPanAngle != 0.0){ pan = rot2(uPanAngle*0.0174533)*pan; }
    vec2 w = uv*(tiles*0.5)/zoom*vec2(1.0, uTileAspect/100.0) + pan;
    if(uBrickShift != 0.0) w.x += floor(w.y)*0.5*(uBrickShift/100.0);
    vec2 cell = floor(w);
    vec2 f = fract(w) - 0.5;
    float idv = hash21(cell);
    // ランダム回転: タイルごとの連続スピン + 周期ごとにランダム角へ急峻スナップ
    float rspd = mix(0.3, 1.8, hash21(cell+7.0))*sign(hash21(cell+3.0)-0.5);
    float ph = t*1.2 + idv;
    float k = floor(ph);
    float e = pow(fract(ph), 5.0);
    if(uSnapSharp != 100.0){ e = pow(fract(ph), 5.0*(uSnapSharp/100.0)); }
    float r1 = hash21(cell + k*0.618);
    float r2 = hash21(cell + (k+1.0)*0.618);
    float snap = 6.2832*mix(r1, r2, e)*(snapPct*0.01);
    float ang = idv*6.2832 + t*rspd*0.4 + (randPct*0.01)*snap;
    vec2 p = rot2(ang)*f;
    if(uTileTwist != 0.0) p = rot2(length(f)*uTileTwist/100.0)*p;
    if(uTileMirror != 0.0) p.x = mix(p.x, abs(p.x), uTileMirror/100.0);
    if(uTileMirrorY != 0.0) p.y = mix(p.y, abs(p.y), uTileMirrorY/100.0);
    if(uTileOffsetJitter != 0.0) p += (vec2(hash21(cell+31.0), hash21(cell+41.0)) - 0.5)*(uTileOffsetJitter/100.0);
    float es = uEmblemScale/100.0;
    if(uTileSizeJitter != 0.0) es *= mix(1.0, 0.5 + hash21(cell+23.0), uTileSizeJitter/100.0);
    // エンブレム画像をタイル充填 (等倍よりわずかに拡大してセルを埋める)
    vec2 tuv = p*(0.92/es) + 0.5;
    if(uEmblemShiftX != 0.0 || uEmblemShiftY != 0.0){ tuv += vec2(uEmblemShiftX, uEmblemShiftY)/100.0; }
    vec4 tx = texture(iChannel0, clamp(tuv, 0.0, 1.0));
    float v = tx.a*dot(tx.rgb, vec3(0.299,0.587,0.114));
    // mipmap 縮小で灰色化した細線をゲインで持ち上げる (max 膨張はジャギが出るので不使用)
    v = smoothstep(0.02*(uLineCut/100.0), 0.28*(uLineCut/100.0), v);
    // 原作風ビネット
    float vin = 1.0 - dot(uv/5.0, uv/5.0)*8.0*(uVignetteSize/100.0);
    float vk = clamp(vin, 0.0, 1.0);
    if(uVignetteCurve != 100.0){ vk = pow(vk, uVignetteCurve/100.0); }
    float ink = clamp(v*vk, 0.0, 1.0);
    if(uFrameLine != 0.0){
        vec2 fe = 0.5 - abs(f);
        float wl = uFrameLine*0.0008;
        ink = max(ink, (1.0 - smoothstep(wl*0.5, wl, min(fe.x, fe.y)))*vk);
    }
    if(uTileDropout != 0.0){ ink *= step(uTileDropout/100.0, hash21(cell+11.0)); }
    vjDepth = clamp(ink*(0.35*idv + 0.65), 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる

    vec3 col;
    if(black > 0.5){
        // Black: Slot A は紙 (uBgColor。黒のままなら白) に黒線 / Slot B は黒線のみで背景は透過
        vec3 paper = (max(uBgColor.r, max(uBgColor.g, uBgColor.b)) < 0.004) ? vec3(1.0)*uLightColor : uBgColor;
        vec3 bg = mix(vec3(0.0), paper, uSlotIsA);
        col = mix(bg, vec3(0.0), ink);
    } else {
        col = vec3(ink)*uLightColor + uBgColor * (1.0 - ink) * uSlotIsA;   // Slot A の背景に uBgColor を敷く
    }
    // Slot A=不透明 / Slot B=線以外を透過 (濃さがそのまま不透明度)
    float a = mix(ink, 1.0, uSlotIsA);
    fragColor = vec4(col, a);
}`
}
,
{
  name: "Chrome Spiral Pieces (XflXzn)",
  ch: ["","","",""],
  src: `// Adapted from Shadertoy XflXzn "Colorful spirals" by IanDotVos.
// https://www.shadertoy.com/view/XflXzn
// VJ: 原作の5中心・角度鋸波・同心パルスを維持し、各色マスクを高さ場として押し出す。
//     S039 Shuriken型の厚み + 3軸回転。Slot A=黒背景、Slot B=背景を実alphaで透過。
// @param speed 0..3 = 0.7 @desc 渦と輪の動く速さ。0 で止まる
// @param spin 0..3 = 1.0 @desc 3D 回転の速さ。0 で止まる
// @param inflatePct 0..140 = 90 @desc 板の厚みの膨らみ (%)
// @param reliefPct 0..100 = 65 @desc 面の丸みの付き方 (%)。大きいほど中央が盛り上がる
// @param chromePct 0..100 = 100 @desc クロムの度合い (%)。0 でグラファイト調のつや消し
// @param satPct 0..60 = 32 @desc 色づきの彩度 (%)。0 で無彩色のクロム
// @param uRayCount 3..8 = 5 @desc 渦の腕の本数
// @param uRayWidth 50..150 = 100 @desc 腕の太さ (%)
// @param uSpiralTwist 0..180 = 100 @desc 腕の渦の巻き込み (%)。0 でまっすぐ放射
// @param uSpiralCurve 40..160 = 100 @desc 渦の巻き方の曲がり (%)
// @param uRingPitch 50..200 = 100 @desc 同心の輪の細かさ (%)
// @param uRingFill 60..300 = 100 @desc 同心の輪の帯の幅 (%)
// @param uCenterSpread 0..250 = 100 @desc 5 つの渦の中心の散らばり (%)。0 で中央に重なる
// @param uWobble 0..160 = 100 @desc 3D 回転の揺れ幅 (%)
// @param uPieces 3..5 = 5 @desc 描く渦の数 (3〜5)。手前の色から数える
// @param uCenterX -100..100 = 0 @desc 全体の左右位置 (%)
// @param uCenterY -100..100 = 0 @desc 全体の上下位置 (%)
// @param uViewRoll -180..180 = 0 @desc 画面全体の回転 (度)
// @param uEyeDistance 70..160 = 100 @desc カメラまでの距離 (%)。近いほど遠近が強い
// @param uLensZoom 60..170 = 100 @desc レンズの倍率 (%)。上げると望遠
// @param uPoseX -30..30 = 0 @desc 板の前後の傾きの基準角 (度)
// @param uPoseY -30..30 = 0 @desc 板の左右の傾きの基準角 (度)
// @param uPoseRoll -180..180 = 0 @desc 板の面内の回転の基準角 (度)
// @param uLayerGap 0..300 = 100 @desc 5 色の板の重なる間隔 (%)。0 で同一平面
// @param uSpiralPhase -100..100 = 0 @desc 渦の巻きの位相のずれ (%)
// @param uRingPhase -100..100 = 0 @desc 同心の輪の位相のずれ (%)
// @param uRingSoft 40..400 = 100 @desc 輪の縁のにじみ (%)
// @param uRelief 30..250 = 100 @desc 面の膨らみの陰影の強さ (%)
// @param uCavityDark 0..250 = 100 @desc 縁の落ち込みの暗さ (%)
// @param uLightAzimuth -180..180 = 0 @desc 光源の方位 (度)
// @param uLightElev -25..30 = 0 @desc 光源の高さ (度)
// @param uRimSharp 30..300 = 100 @desc 縁の光の鋭さ (%)。大きいほど縁に細く出る
// @param uRimGain 0..300 = 100 @desc 縁の光の強さ (%)
// @param uEnvFloor 0..500 = 100 @desc 映り込みの暗部の明るさ (%)
// @param uEnvStripe 0..400 = 100 @desc 映り込みの縦の白い帯の強さ (%)
// @param uEnvBandLow -60..60 = 0 @desc 映り込みの低い帯の高さのずれ (%)
// @param uEnvBandHigh -60..60 = 0 @desc 映り込みの高い細い帯の高さのずれ (%)
// @param uEnvTint color = #ffffff @desc 映り込む環境の色味 (掛け算のティント)
// @param uRimColor color = #ffffff @desc 縁の光の色味 (掛け算のティント)
// @param uPiece1Color color = #ffffff @desc 1 番目の渦 (紫) の色味 (掛け算のティント)
// @param uPiece2Color color = #ffffff @desc 2 番目の渦 (緑) の色味 (掛け算のティント)
// @param uPiece3Color color = #ffffff @desc 3 番目の渦 (赤) の色味 (掛け算のティント)
// @param uPiece4Color color = #ffffff @when uPieces >= 3.5 @desc 4 番目の渦 (青紫) の色味 (掛け算のティント)
// @param uPiece5Color color = #ffffff @when uPieces >= 4.5 @desc 5 番目の渦 (桃) の色味 (掛け算のティント)
uniform float speed;
uniform float spin;
uniform float inflatePct;
uniform float reliefPct;
uniform float chromePct;
uniform float satPct;
uniform float uSlotIsA;
uniform float uRayCount;     // 渦の腕の本数
uniform float uRayWidth;     // 腕の太さ (%)
uniform float uSpiralTwist;  // 腕の渦の巻き込み (%)。0 でまっすぐ放射
uniform float uSpiralCurve;  // 渦の巻き方の曲がり (%)
uniform float uRingPitch;    // 同心の輪の細かさ (%)
uniform float uRingFill;     // 同心の輪の帯の幅 (%)
uniform float uCenterSpread; // 5 つの渦の中心の散らばり (%)。0 で中央に重なる
uniform float uWobble;       // 3D 回転の揺れ幅 (%)
uniform float uPieces; // 描く渦の数 (5 つの渦のうち手前から何個か)
uniform float uCenterX; // 全体の左右位置 (%)
uniform float uCenterY; // 全体の上下位置 (%)
uniform float uViewRoll; // 画面全体の回転 (度)
uniform float uEyeDistance; // カメラまでの距離 (%)。近いほど遠近が強い
uniform float uLensZoom; // レンズの倍率 (%)。上げると望遠
uniform float uPoseX; // 板の前後の傾きの基準角 (度)
uniform float uPoseY; // 板の左右の傾きの基準角 (度)
uniform float uPoseRoll; // 板の面内の回転の基準角 (度)
uniform float uLayerGap; // 5 色の板の重なる間隔 (%)。0 で同一平面
uniform float uSpiralPhase; // 渦の巻きの位相のずれ (%)
uniform float uRingPhase; // 同心の輪の位相のずれ (%)
uniform float uRingSoft; // 輪の縁のにじみ (%)
uniform float uRelief; // 面の膨らみの陰影の強さ (%)
uniform float uCavityDark; // 縁の落ち込みの暗さ (%)
uniform float uLightAzimuth; // 光源の方位 (度)
uniform float uLightElev; // 光源の高さ (度)
uniform float uRimSharp; // 縁の光の鋭さ (%)
uniform float uRimGain; // 縁の光の強さ (%)
uniform float uEnvFloor; // 映り込みの暗部の明るさ (%)
uniform float uEnvStripe; // 映り込みの縦の白い帯の強さ (%)
uniform float uEnvBandLow; // 映り込みの低い帯の高さのずれ (%)
uniform float uEnvBandHigh; // 映り込みの高い細い帯の高さのずれ (%)
uniform vec3 uEnvTint; // 映り込む環境の色味 (掛け算のティント)
uniform vec3 uRimColor; // 縁の光の色味 (掛け算のティント)
uniform vec3 uPiece1Color; // 1 番目の渦 (紫) の色味 (掛け算のティント)
uniform vec3 uPiece2Color; // 2 番目の渦 (緑) の色味 (掛け算のティント)
uniform vec3 uPiece3Color; // 3 番目の渦 (赤) の色味 (掛け算のティント)
uniform vec3 uPiece4Color; // 4 番目の渦 (青紫) の色味 (掛け算のティント)
uniform vec3 uPiece5Color; // 5 番目の渦 (桃) の色味 (掛け算のティント)

const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;

mat2 rot2(float a){
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
}

vec3 rot3(vec3 p, vec3 a){
    p.yz = rot2(a.x)*p.yz;
    p.xz = rot2(-a.y)*p.xz;
    p.xy = rot2(a.z)*p.xy;
    return p;
}

// 原作の鋸歯状三角波をそのまま使用。
float saw_function(float x){
    float t = mod(x, 1.0);
    return max(min(1.0, min(2.0*t, -2.0*t + 2.0)), 0.0) * 2.0 - 1.0;
}

bool gCustom = false;

vec2 sourceCenter0(float id, float aspect){
    vec2 center = vec2(aspect*0.5, 0.5);
    if(id < 0.5) return center;
    if(id < 1.5) return center + vec2(0.2, 0.4);
    if(id < 2.5) return center + vec2(0.6,-0.2);
    if(id < 3.5) return center + vec2(-0.2,-0.45);
    return vec2(0.3,0.7);
}

vec2 sourceCenter(float id, float aspect){
    vec2 center = vec2(aspect*0.5, 0.5);
    if(id < 0.5) return center;
    vec2 sc;
    if(id < 1.5) sc = center + vec2(0.2, 0.4);
    else if(id < 2.5) sc = center + vec2(0.6,-0.2);
    else if(id < 3.5) sc = center + vec2(-0.2,-0.45);
    else sc = vec2(0.3,0.7);
    if(uCenterSpread != 100.0) sc = center + (sc - center)*(uCenterSpread/100.0);
    return sc;
}

float sourceOffset(float id){
    if(id < 0.5) return 0.0;
    if(id < 1.5) return 0.6;
    if(id < 2.5) return -0.4;
    if(id < 3.5) return 1.2;
    return -0.9;
}

// XflXzn本来の1色分のシェイプ。
// x=原作どおりの輪郭mask、y=輪郭を変えず中央だけを膨らませた高さ。
vec2 spiralShape0(vec2 localP, float id){
    float aspect = iResolution.x/iResolution.y;
    vec2 uv = localP + vec2(aspect*0.5,0.5);
    vec2 center = sourceCenter0(id,aspect);
    float magnitude = max(distance(uv,center),0.00001);
    vec2 fromCenter = (center-uv)/magnitude;
    float t = iTime*speed;
    float angle = atan(fromCenter.y,fromCenter.x)+PI+
        saw_function(pow(2.0*magnitude,0.5)*2.0-t*0.3+sourceOffset(id)+uSpiralPhase/100.0);

    const float slice = PI/2.5;
    const float rayWidth = 0.4;
    float modAngle = mod(angle,slice);
    float x = modAngle/(slice*rayWidth);
    float g = pow(magnitude,0.75);
    float angular = max(0.0,min(40.0*x*g,
        min(1.0-step(slice*rayWidth,modAngle),40.0*(1.0-x)*g)));
    float angularProfile = sin(PI*clamp(x,0.0,1.0))*(1.0-step(1.0,x));

    float radialPhase = mod(magnitude-t*0.7-id*0.2+uRingPhase/100.0,1.0);
    float radialAA = 0.005*(uRingSoft/100.0);
    float radial = max(
        1.0-smoothstep(0.25-radialAA,0.25+radialAA,radialPhase),
        smoothstep(1.0-radialAA,1.0,radialPhase));
    float radialProfile = sin(PI*clamp(radialPhase/0.25,0.0,1.0))
                        *(1.0-step(0.25,radialPhase));
    float mask = clamp(angular*radial,0.0,1.0);
    float profile = sqrt(max(angularProfile*radialProfile,0.0));
    float exponent = mix(1.20,0.38,clamp(reliefPct*0.01,0.0,1.0));
    return vec2(mask,pow(profile,exponent));
}

vec2 spiralShape(vec2 localP, float id){
    float aspect = iResolution.x/iResolution.y;
    vec2 uv = localP + vec2(aspect*0.5,0.5);
    vec2 center = sourceCenter(id,aspect);
    float magnitude = max(distance(uv,center),0.00001);
    vec2 fromCenter = (center-uv)/magnitude;
    float t = iTime*speed;
    float angle = atan(fromCenter.y,fromCenter.x)+PI+
        saw_function(pow(2.0*magnitude,0.5*(uSpiralCurve/100.0))*(2.0*(uSpiralTwist/100.0))-t*0.3+sourceOffset(id)+uSpiralPhase/100.0);

    float slice = PI/(float(int(uRayCount + 0.5))*0.5);
    float rayWidth = 0.4*(uRayWidth/100.0);
    float modAngle = mod(angle,slice);
    float x = modAngle/(slice*rayWidth);
    float g = pow(magnitude,0.75);
    float angular = max(0.0,min(40.0*x*g,
        min(1.0-step(slice*rayWidth,modAngle),40.0*(1.0-x)*g)));
    float angularProfile = sin(PI*clamp(x,0.0,1.0))*(1.0-step(1.0,x));

    float radialPhase = mod(magnitude*(uRingPitch/100.0)-t*0.7-id*0.2+uRingPhase/100.0,1.0);
    float ringW = 0.25*(uRingFill/100.0);
    float radialAA = 0.005*(uRingSoft/100.0);
    float radial = max(
        1.0-smoothstep(ringW-radialAA,ringW+radialAA,radialPhase),
        smoothstep(1.0-radialAA,1.0,radialPhase));
    float radialProfile = sin(PI*clamp(radialPhase/ringW,0.0,1.0))
                        *(1.0-step(ringW,radialPhase));
    float mask = clamp(angular*radial,0.0,1.0);
    float profile = sqrt(max(angularProfile*radialProfile,0.0));
    float exponent = mix(1.20,0.38,clamp(reliefPct*0.01,0.0,1.0));
    return vec2(mask,pow(profile,exponent));
}

float spiralMask(vec2 p, float id){
    if(!gCustom) return spiralShape0(p,id).x;
    return spiralShape(p,id).x;
}

float spiralHeight(vec2 p, float id){
    if(!gCustom) return spiralShape0(p,id).y;
    return spiralShape(p,id).y;
}

vec3 originalColor(float id){
    if(id < 0.5) return vec3(0.396, 0.294, 0.737);
    if(id < 1.5) return vec3(0.1411, 0.8156, 0.6823);
    if(id < 2.5) return vec3(0.8, 0.2, 0.4);
    if(id < 3.5) return vec3(0.5, 0.23, 0.8);
    return vec3(0.6, 0.3, 0.6);
}

vec3 chromeEnvironment(vec3 r){
    float horizon = smoothstep(-0.78, 0.88, r.y);
    float bandA = 1.0 - smoothstep(0.08, 0.25, abs(r.y + 0.10 + uEnvBandLow/100.0));
    float bandB = 1.0 - smoothstep(0.025, 0.10, abs(r.y - 0.56 + uEnvBandHigh/100.0));
    float vertical = pow(max(r.x*0.5 + 0.5, 0.0), 7.0);
    vec3 env = mix(vec3(0.035*(uEnvFloor/100.0)), vec3(0.70, 0.72, 0.76), horizon);
    env += vec3(0.62, 0.65, 0.70)*bandA;
    env += vec3(0.95, 0.97, 1.00)*bandB;
    env += vec3(0.28*(uEnvStripe/100.0))*vertical;
    return env;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord){
    gCustom = uRayCount != 5.0 || uRayWidth != 100.0 || uSpiralTwist != 100.0 || uSpiralCurve != 100.0 || uRingPitch != 100.0 || uRingFill != 100.0 || uCenterSpread != 100.0;
    vec2 sc = (fragCoord-0.5*iResolution.xy)/iResolution.y;
    if(uViewRoll != 0.0){ float vr = uViewRoll*0.0174532925; sc = mat2(cos(vr),sin(vr),-sin(vr),cos(vr))*sc; }
    if(uCenterX != 0.0 || uCenterY != 0.0){ sc -= vec2(uCenterX,uCenterY)*0.005; }
    float t = iTime*speed;

    // S039 Shurikenと同じ高さ場の考え方。XYに元画像、Zに厚みを与えて3D回転。
    float rt = t*spin;
    vec3 angles = vec3(0.58*(uWobble/100.0)*sin(rt*0.37)+uPoseX*0.0174532925,
                       0.68*(uWobble/100.0)*sin(rt*0.29+1.1)+uPoseY*0.0174532925,
                       rt*0.24+uPoseRoll*0.0174532925);
    vec3 right = rot3(vec3(1.0,0.0,0.0),angles);
    vec3 up = rot3(vec3(0.0,1.0,0.0),angles);
    vec3 planeNormal = rot3(vec3(0.0,0.0,1.0),angles);

    vec3 ro = vec3(0.0,0.0,4.0*(uEyeDistance/100.0));
    vec3 rd = normalize(vec3(sc,-4.0*(uLensZoom/100.0)));
    vec3 lo = vec3(dot(ro,right),dot(ro,up),dot(ro,planeNormal));
    vec3 ld = vec3(dot(rd,right),dot(rd,up),dot(rd,planeNormal));

    float thick = mix(0.020,0.29,clamp(inflatePct/140.0,0.0,1.0));
    float side = -sign(ld.z);
    float bestT = 100000.0;
    float pieceId = -1.0;
    float bestMask = 0.0;
    vec3 pos = vec3(0.0);

    // 各色を別の高さ場レイヤーとして交差判定。微小なZ差で重なっても接合しない。
    if(abs(ld.z)>0.08){
        for(int i=0;i<5;i++){ if(i < int(uPieces + 0.5)){
            float id = float(i);
            float zCenter = (id-2.0)*thick*0.17*(uLayerGap/100.0);
            float ti = (zCenter+side*thick-lo.z)/ld.z;
            vec3 p = lo+ld*ti;
            for(int j=0;j<4;j++){
                float h = spiralHeight(p.xy,id);
                float surfZ = zCenter+side*thick*h;
                ti = (surfZ-lo.z)/ld.z;
                p = lo+ld*ti;
            }
            float m = spiralMask(p.xy,id);
            if(ti>0.0 && ti<bestT && m>0.012){
                bestT = ti;
                pieceId = id;
                bestMask = m;
                pos = p;
            }
        } }
    }

    float hit = step(0.0,pieceId);
    vec3 col = vec3(0.0);
    float coverage = 0.0;

    if(hit > 0.5){
        vjDepth = clamp(1.0 - (bestT - (ro.z - 1.0)) / 2.0, 0.0, 1.0); // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる
        // 高さ場の勾配から丸く膨らんだ面の法線を作る。
        const float e = 0.0025;
        float hx = (spiralHeight(pos.xy+vec2(e,0.0),pieceId)-
                    spiralHeight(pos.xy-vec2(e,0.0),pieceId))/(2.0*e);
        float hy = (spiralHeight(pos.xy+vec2(0.0,e),pieceId)-
                    spiralHeight(pos.xy-vec2(0.0,e),pieceId))/(2.0*e);
        vec3 localN = normalize(vec3(-thick*(uRelief/100.0)*hx,-thick*(uRelief/100.0)*hy,side));
        vec3 n = normalize(localN.x*right+localN.y*up+localN.z*planeNormal);
        vec3 refl = reflect(rd, n);
        vec3 lightDir = normalize(vec3(-0.45, 0.72, 0.52));
        if(uLightAzimuth != 0.0 || uLightElev != 0.0){ float laz = atan(lightDir.x,lightDir.z)+uLightAzimuth*0.0174532925; float lel = asin(lightDir.y)+uLightElev*0.0174532925; lightDir = vec3(sin(laz)*cos(lel),sin(lel),cos(laz)*cos(lel)); }
        float diff = max(dot(n, lightDir), 0.0);
        float spec = pow(max(dot(refl, lightDir), 0.0), 72.0);
        float fresnel = pow(1.0 - max(dot(-rd, n), 0.0), 4.0*(uRimSharp/100.0));

        vec3 chrome = chromeEnvironment(refl)*uEnvTint;
        chrome *= 0.66 + 0.34*diff;
        chrome += vec3(1.0)*spec*0.80 + vec3(0.42, 0.46, 0.52)*uRimColor*fresnel*0.42*(uRimGain/100.0);

        // 原作の5色を各シェイプに固定し、低彩度の色付きクロムへ落とす。
        vec3 tint = originalColor(pieceId);
        tint *= (pieceId < 0.5 ? uPiece1Color : (pieceId < 1.5 ? uPiece2Color : (pieceId < 2.5 ? uPiece3Color : (pieceId < 3.5 ? uPiece4Color : uPiece5Color))));
        float tintLum = dot(tint, vec3(0.299, 0.587, 0.114));
        tint = mix(vec3(tintLum), tint, satPct*0.01);
        chrome = chrome*(0.55 + tint*0.72) + tint*(0.10 + 0.09*fresnel);

        vec3 graphite = vec3(0.10 + 0.48*diff + 0.58*spec);
        col = mix(graphite, chrome, chromePct*0.01);
        float dome = spiralHeight(pos.xy,pieceId);
        col *= mix(0.34*(uCavityDark/100.0),1.0,smoothstep(0.02,0.72,dome));
        col = col/(1.0 + col*0.42);
        col = pow(max(col, 0.0), vec3(0.88));

        // 元シェーダのアンチエイリアス値を輪郭alphaへ引き継ぐ。
        coverage = smoothstep(0.01,0.16,bestMask);
        col *= coverage;
    }

    // A は純黒背景を含む不透明出力、B は5色の渦巻き以外を実alphaで透過。
    fragColor = vec4(col, mix(coverage,1.0,uSlotIsA));
}`
}
,
{
  name: "Deep Chrome Twisty (MsyyRc)",
  ch: ["","","",""],
  src: `// Adapted from Shadertoy MsyyRc "Twisty" by felipunkerito.
// https://www.shadertoy.com/view/MsyyRc
// VJ: 原作の「球でくり抜いた箱」の稜を2系統の帯として再構成し、2軸で強くねじる。
//     反射床は外し、Slot A=純黒背景、Slot B=本体以外を実alphaで透過。
// @param speed 0..3 = 0.7 @desc 動きの速さ。0 で止まる
// @param twistPct 0..250 = 175 @desc ねじれの強さ (%)。大きいほど帯が深い螺旋に曲がる
// @param spin 0..3 = 0.65 @desc 3 軸タンブルの速さ。0 で回転が止まる (ねじれの揺れは残る)
// @param ribbonPct 0..100 = 56 @desc 帯の太さ (%)
// @param contrastPct 0..150 = 105 @desc コントラスト (%)。大きいほど黒締まりと白い映り込みが強い
// @param uBandA 50..300 = 150 @desc 帯 1 系統の巻き数 (%)。50 刻みで 0.5 巻きずつ変わる
// @param uBandB 50..300 = 150 @desc 帯 2 系統の巻き数 (%)。50 刻みで 0.5 巻きずつ変わる
// @param uLatWarp 0..250 = 100 @desc 帯 1 の緯度方向のよじれ (%)
// @param uBandBias 50..250 = 100 @desc 帯 2 の出にくさ (%)。大きいと帯 2 が細く減る
// @param uSphereRadius 85..118 = 100 @desc 球全体の半径 (%)
// @param uBevel 0..250 = 100 @desc 帯の縁の面取りの強さ (%)。0 で平ら
// @param uEnvPanels 1..10 = 4 @desc 映り込む環境のパネル枚数
// @param uCamDist 80..140 = 100 @desc カメラまでの距離 (%)。近いほど遠近が強い
// @param uPoseX -180..180 = 0 @desc 球の静的な傾き X (度)。回転の初期姿勢が変わる
// @param uPoseY -180..180 = 0 @desc 球の静的な傾き Y (度)
// @param uPoseZ -180..180 = 0 @desc 球の静的な傾き Z (度)
// @param uTwistAxisA 40..200 = 100 @desc 1 つ目のねじれ軸の強さ (%)。帯の曲がり方が変わる
// @param uTwistAxisB 40..200 = 100 @desc 2 つ目のねじれ軸の強さ (%)
// @param uStretchY 60..160 = 100 @desc 帯の模様の縦方向の伸縮 (%)。大きいと縦に伸びる
// @param uBandSkewA 0..200 = 100 @desc 帯 1 の斜め具合 (%)。大きいほど螺旋がきつい
// @param uBandSkewB 0..200 = 100 @desc 帯 2 の斜め具合 (%)
// @param uPhaseA -180..180 = 0 @desc 帯 1 の位置のずらし (度)
// @param uPhaseB -180..180 = 0 @desc 帯 2 の位置のずらし (度)
// @param uFov 60..160 = 100 @desc 画角 (%)。大きいほど広角で球が小さく遠近が強い
// @param uRoll -180..180 = 0 @desc カメラの回転 (度)
// @param uKeyAzimuth -180..180 = 0 @desc 主光源の方位 (度)
// @param uKeyElevation -60..60 = 0 @desc 主光源の仰角のずらし (度)
// @param uSpecSharp 30..300 = 100 @desc ハイライトの鋭さ (%)
// @param uSpecGain 0..800 = 100 @desc ハイライトの強さ (%)
// @param uRimGain 0..600 = 100 @desc 縁のフレネル光の強さ (%)
// @param uEnvBandY -100..100 = 0 @desc 映り込む白い帯の高さ (%)
// @param uEnvBandGain 0..500 = 100 @desc 映り込む白い帯の明るさ (%)
// @param uPanelGain 0..800 = 100 @desc 映り込むパネルの明るさ (%)
// @param uEdgeSoftness 50..1000 = 100 @desc 帯の縁のぼかし (%)。大きいと透明感のあるにじみ
// @param uEdgeDark 0..100 = 0 @desc 帯の縁の暗がり (%)。縁を締めて立体感を強める
// @param uGrain 0..100 = 0 @desc 金属面のざらつき (%)
// @param uSkyTint color = #ffffff @desc 環境の空 (地平線の明暗) へ掛けるティント
// @param uWhiteBandTint color = #ffffff @desc 環境の白い帯へ掛けるティント
// @param uPanelTint color = #ffffff @desc 環境のパネルへ掛けるティント
// @param uInnerTint color = #ffffff @desc 球の奥側の面へ掛けるティント
// @param uSpecTint color = #ffffff @desc ハイライトへ掛けるティント
uniform float speed;
uniform float twistPct;
uniform float spin;
uniform float ribbonPct;
uniform float contrastPct;
uniform float uBandA;        // 帯 1 系統の巻き数 (%)。50 刻みで 0.5 巻きずつ変わる
uniform float uBandB;        // 帯 2 系統の巻き数 (%)。50 刻みで 0.5 巻きずつ変わる
uniform float uLatWarp;      // 帯 1 の緯度方向のよじれ (%)
uniform float uBandBias;     // 帯 2 の出にくさ (%)。大きいと帯 2 が細く減る
uniform float uSphereRadius; // 球全体の半径 (%)
uniform float uBevel;        // 帯の縁の面取りの強さ (%)。0 で平ら
uniform float uEnvPanels;    // 映り込む環境のパネル枚数
uniform float uCamDist;      // カメラまでの距離 (%)。近いほど遠近が強い
uniform float uPoseX;        // 球の静的な傾き X (度)。回転の初期姿勢が変わる
uniform float uPoseY;        // 球の静的な傾き Y (度)
uniform float uPoseZ;        // 球の静的な傾き Z (度)
uniform float uTwistAxisA;   // 1 つ目のねじれ軸の強さ (%)。帯の曲がり方が変わる
uniform float uTwistAxisB;   // 2 つ目のねじれ軸の強さ (%)
uniform float uStretchY;     // 帯の模様の縦方向の伸縮 (%)。大きいと縦に伸びる
uniform float uBandSkewA;    // 帯 1 の斜め具合 (%)。大きいほど螺旋がきつい
uniform float uBandSkewB;    // 帯 2 の斜め具合 (%)
uniform float uPhaseA;       // 帯 1 の位置のずらし (度)
uniform float uPhaseB;       // 帯 2 の位置のずらし (度)
uniform float uFov;          // 画角 (%)。大きいほど広角で球が小さく遠近が強い
uniform float uRoll;         // カメラの回転 (度)
uniform float uKeyAzimuth;   // 主光源の方位 (度)
uniform float uKeyElevation; // 主光源の仰角のずらし (度)
uniform float uSpecSharp;    // ハイライトの鋭さ (%)
uniform float uSpecGain;     // ハイライトの強さ (%)
uniform float uRimGain;      // 縁のフレネル光の強さ (%)
uniform float uEnvBandY;     // 映り込む白い帯の高さ (%)
uniform float uEnvBandGain;  // 映り込む白い帯の明るさ (%)
uniform float uPanelGain;    // 映り込むパネルの明るさ (%)
uniform float uEdgeSoftness; // 帯の縁のぼかし (%)。大きいと透明感のあるにじみ
uniform float uEdgeDark;     // 帯の縁の暗がり (%)。縁を締めて立体感を強める
uniform float uGrain;        // 金属面のざらつき (%)
uniform vec3 uSkyTint;       // 環境の空 (地平線の明暗) へ掛けるティント
uniform vec3 uWhiteBandTint; // 環境の白い帯へ掛けるティント
uniform vec3 uPanelTint;     // 環境のパネルへ掛けるティント
uniform vec3 uInnerTint;     // 球の奥側の面へ掛けるティント
uniform vec3 uSpecTint;      // ハイライトへ掛けるティント
uniform float uSlotIsA;

const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;
vec3 gKey = normalize(vec3(-0.48,0.74,0.46));

mat2 rot2(float a){
    float c = cos(a), s = sin(a);
    return mat2(c,-s,s,c);
}

vec3 toTwistedObject(vec3 p){
    float t = iTime*speed;

    if(uPoseX != 0.0 || uPoseY != 0.0 || uPoseZ != 0.0){
        p.yz = rot2(uPoseX*0.0174533)*p.yz;
        p.xz = rot2(uPoseY*0.0174533)*p.xz;
        p.xy = rot2(uPoseZ*0.0174533)*p.xy;
    }
    // 形そのものが読める速度で3軸タンブル。Twistとは独立して止められる。
    p.xy = rot2(t*0.19*spin+0.18*sin(t*0.31))*p.xy;
    p.xz = rot2(-t*0.27*spin+0.22*cos(t*0.23))*p.xz;
    p.yz = rot2(0.31*sin(t*0.37*spin+0.7))*p.yz;

    p.y *= uStretchY/100.0;
    // 原作の twiX / twiY を強調。位置ごとに角度を変え、帯を深い螺旋へ曲げる。
    float twist = mix(0.30,6.60,clamp(twistPct/250.0,0.0,1.0));
    p.yz = rot2(p.x*twist*(0.56*(uTwistAxisA/100.0))+0.62*sin(t*0.43))*p.yz;
    p.xz = rot2(p.y*twist*(0.64*(uTwistAxisB/100.0))-0.57*cos(t*0.37+0.8))*p.xz;
    return p;
}

float ribbonField(vec3 p){
    vec3 q = toTwistedObject(p);
    float t = iTime*speed;
    float r = max(length(q),0.0001);
    float a = atan(q.z,q.x);
    float b = atan(q.y,q.z);
    float lat = asin(clamp(q.y/r,-1.0,1.0));

    // 球でくり抜かれた箱の「稜」を、交差する2系統の閉じたクロム帯として再構成。
    // 座標Twistと位相Twistを重ね、元より大きく捻れるが連続した輪郭を保つ。
    float twist = mix(0.30,6.60,clamp(twistPct/250.0,0.0,1.0));
    float d1 = abs(sin(a*(0.5*floor(uBandA/50.0+0.5))+lat*(0.72*(uLatWarp/100.0))+q.y*twist*(0.46*(uBandSkewA/100.0))+t*0.16+uPhaseA*0.0174533));
    float d2 = abs(sin(b*(0.5*floor(uBandB/50.0+0.5))-q.x*twist*(0.43*(uBandSkewB/100.0))-t*0.13+0.65+uPhaseB*0.0174533));
    return min(d1,d2*(uBandBias/100.0));
}

vec2 raySphere(vec3 ro,vec3 rd,float radius){
    float b = dot(ro,rd);
    float c = dot(ro,ro)-radius*radius;
    float h = b*b-c;
    if(h<0.0) return vec2(-1.0);
    h = sqrt(h);
    return vec2(-b-h,-b+h);
}

vec3 ribbonNormal(vec3 p,float radius,float field,float width){
    const float e = 0.0060;
    vec2 h = vec2(e,-e);
    vec3 grad =
        h.xyy*ribbonField(p+h.xyy)+
        h.yyx*ribbonField(p+h.yyx)+
        h.yxy*ribbonField(p+h.yxy)+
        h.xxx*ribbonField(p+h.xxx);
    float bevel = smoothstep(width*0.18,width,field);
    return normalize(p/radius+normalize(grad+vec3(0.0001))*(0.42*(uBevel/100.0))*bevel);
}

vec3 chromeEnvironment(vec3 r){
    float horizon = smoothstep(-0.72,0.86,r.y);
    float whiteBand = 1.0-smoothstep(0.045,0.16,abs(r.y-(0.34+uEnvBandY*0.004)));
    float lowBand = 1.0-smoothstep(0.07,0.24,abs(r.y+0.34));
    float az = atan(r.z,r.x)/TAU+0.5;
    float panels = pow(0.5+0.5*cos(az*TAU*floor(uEnvPanels+0.5)),10.0);
    float pin = pow(max(dot(r,normalize(vec3(-0.45,0.76,0.47))),0.0),72.0);

    vec3 env = vec3(mix(0.018,0.54,horizon))*uSkyTint;
    env += vec3(0.92)*(uEnvBandGain/100.0)*uWhiteBandTint*whiteBand;
    env += vec3(0.20)*lowBand;
    env += vec3(0.30)*(uPanelGain/100.0)*uPanelTint*panels*(0.35+0.65*horizon);
    env += vec3(1.0)*pin;
    return env;
}

vec3 shadeRibbon(vec3 p,vec3 rd,float radius,float field,float width){
    vec3 n = ribbonNormal(p,radius,field,width);
    // 穴越しに見える裏側も金属面として読めるよう、視線側へ法線をそろえる。
    if(dot(n,-rd)<0.0) n = -n;
    vec3 reflected = reflect(rd,n);
    vec3 key = gKey;
    vec3 halfDir = normalize(key-rd);
    float diff = max(dot(n,key),0.0);
    float spec = pow(max(dot(n,halfDir),0.0),92.0*(uSpecSharp/100.0));
    float fresnel = pow(1.0-max(dot(-rd,n),0.0),4.5);
    float facing = 0.5+0.5*n.y;
    float ridge = sqrt(max(1.0-field*field/max(width*width,0.0001),0.0));

    vec3 col = chromeEnvironment(reflected);
    col *= 0.48+0.31*diff+0.15*facing+0.06*ridge;
    col += vec3(1.0)*uSpecTint*spec*1.10*(uSpecGain/100.0);
    col += vec3(0.48)*fresnel*(uRimGain/100.0);
    if(uEdgeDark != 0.0){ col *= 1.0 - (uEdgeDark/100.0)*(1.0-ridge); }
    return col;
}

void mainImage(out vec4 fragColor,in vec2 fragCoord){
    vec2 uv = (fragCoord*2.0-iResolution.xy)/iResolution.y;
    if(uRoll != 0.0){ uv = rot2(uRoll*0.0174533)*uv; }
    if(uKeyAzimuth != 0.0 || uKeyElevation != 0.0){
        gKey.xz = rot2(uKeyAzimuth*0.0174533)*gKey.xz;
        float kh = max(length(gKey.xz),1e-4);
        float kel = atan(gKey.y,kh)+uKeyElevation*0.0174533;
        gKey = vec3(gKey.x/kh*cos(kel),sin(kel),gKey.z/kh*cos(kel));
    }
    float t = iTime*speed;

    // ごく小さく視点も揺らし、強いTwistの奥行きを見失わないようにする。
    vec3 ro = vec3(0.16*sin(t*0.17),0.12*cos(t*0.13),3.80*(uCamDist/100.0));
    vec3 target = vec3(0.0,0.02*sin(t*0.21),0.0);
    vec3 ww = normalize(target-ro);
    vec3 uu = normalize(cross(vec3(0.0,1.0,0.0),ww));
    vec3 vv = cross(ww,uu);
    vec3 rd = normalize(uv.x*uu+uv.y*vv+(2.20*(100.0/uFov))*ww);

    float radius = 1.36*(uSphereRadius/100.0);
    vec2 bound = raySphere(ro,rd,radius);
    float sphereHit = step(0.0,bound.y);
    float width = mix(0.075,0.285,clamp(ribbonPct*0.01,0.0,1.0));
    float aa = 2.7/iResolution.y*(uEdgeSoftness/100.0);
    vec3 col = vec3(0.0);
    float alpha = 0.0;

    if(sphereHit>0.5){
        vec3 nearP = ro+rd*bound.x;
        vec3 farP = ro+rd*bound.y;
        float nearField = ribbonField(nearP);
        float farField = ribbonField(farP);
        float nearMask = 1.0-smoothstep(width,width+aa,nearField);
        float farMask = 1.0-smoothstep(width,width+aa,farField);

        vec3 nearCol = shadeRibbon(nearP,rd,radius,nearField,width);
        vec3 farCol = shadeRibbon(farP,rd,radius,farField,width)*0.78*uInnerTint;
        col = nearCol*nearMask+farCol*farMask*(1.0-nearMask);
        alpha = nearMask+farMask*(1.0-nearMask);
        vjDepth = (alpha > 0.001) ? clamp(1.0 - ((nearMask > 0.5 ? bound.x : bound.y) - (length(ro) - radius)) / (2.0*radius), 0.0, 1.0) : 0.0; // 深度 (手前 1 → 奥 0)。3D FX がこれで持ち上げる

        // 無彩色を維持したままクロムの黒締まりと白い映り込みを調整。
        float c = clamp(contrastPct/100.0,0.0,1.5);
        col = (col-0.38)*c+0.38;
        col = max(col,0.0);
        col = col/(1.0+col*0.36);
        col = pow(col,vec3(0.86));
        if(uGrain != 0.0){
            float gn = fract(sin(dot(fragCoord+fract(iTime)*71.0,vec2(12.9898,78.233)))*43758.5453);
            col += (uGrain/100.0)*0.25*(gn-0.5)*alpha;
            col = max(col,0.0);
        }
    }

    // Aは純黒を含む不透明出力、Bは物体だけを残す。
    fragColor = vec4(col,mix(alpha,1.0,uSlotIsA));
}`
}
,
{
  name: "Painty (4dSBDc)",
  ch: ["","","",""],
  src: `// Shadertoy 4dSBDc "Painty" by manylegged (単一パス)。https://www.shadertoy.com/view/4dSBDc
// simplex noise: Ian McEwan / Ashima Arts (MIT)。
// VJ: 帯の流れ/歪み量/ブラシ本数を可変化。オクターブとブラシループは ANGLE 対策で uniform 依存上限。
// @param speed 0..3 = 1 @desc ノイズの流れる速さ。0 で止まる
// @param warpPct 0..60 = 10 @desc ノイズによる歪み量 (%)。原作は 10
// @param brush 2..16 = 10 @desc 重ねるブラシストローク数。多いほど筆跡がなめらかに平均される
// @param octaves 1..8 = 6 @desc ノイズのオクターブ数。多いほど細部が増えて重い
// @param uBandTop 60..90 = 75 @desc 最上段 (熱色の帯) の下端の高さ (%)
// @param uBandMid 42..58 = 50 @desc 灰色の帯の下端の高さ (%)
// @param uBandLow 10..40 = 25 @desc 紫〜赤の帯の下端の高さ (%)
// @param uKnee 10..50 = 25 @desc 最上段の黒から立ち上がる幅 (%)
// @param uTempRange 30..200 = 100 @desc 最上段の色温度の振れ幅 (%)
// @param uHueSpan 30..140 = 100 @desc 第 3 段の色相の回り幅 (%)
// @param uGreyCurve 30..300 = 100 @desc 灰色の帯のグラデの曲がり (%)。上げると暗部が広がる
// @param uWarpTilt -90..90 = 0 @desc 歪みの向き (度)。0 で斜め、±45 付近で縦・横だけに流れる
// @param uNoiseScale 30..250 = 100 @desc 歪みのうねりの細かさ (%)。上げると細かく波打つ
// @param uBrushSpread 20..400 = 100 @desc ブラシごとの揺らぎのずれ (%)。上げるほど筆跡が散る
// @param uBrushDriftX -300..300 = 0 @desc ブラシごとの横ずれ (%)。0 でなし
// @param uBrushDriftY -300..300 = 0 @desc ブラシごとの縦ずれ (%)。0 でなし
// @param uGain 30..120 = 100 @desc ノイズの細部の残り方 (%)
// @param uLacunarity 75..130 = 100 @desc ノイズの層ごとの細かくなり方 (%)
// @param uBandWave 0..30 = 0 @desc 帯の境目の波打ちの振れ幅 (%)
// @param uBandTilt -100..100 = 0 @desc 帯の境目の傾き (%)
// @param uPaletteShift -25..25 = 0 @desc グラデーションの横ずれ (%)
// @param uTempBase 300..3000 = 1000 @desc 最上段の色温度の始点 (K)。上げると黒から立ち上がる色が白寄りへ
// @param uHueSat 0..150 = 100 @desc 第 3 段の鮮やかさ (%)
// @param uHueFloor 0..90 = 50 @desc 第 3 段の暗部の持ち上げ (%)。0 で暗部は黒へ
// @param uPosterize 0..100 = 0 @desc 色の段階化 (%)。大きいほど階調が少ない
// @param uGrain 0..100 = 0 @desc 粒状ノイズの量 (%)
// @param uVignette 0..100 = 0 @desc 周辺の暗がり (%)
// @param uTopTint color = #ffffff @desc 最上段 (熱色) の色 (掛け算)
// @param uGreyTint color = #ffffff @desc 灰色の帯の色 (掛け算)
// @param uHueTint color = #ffffff @desc 第 3 段 (虹色) の色 (掛け算)
// @param uLowTint color = #ffffff @desc 最下段 (水色) の色 (掛け算)
uniform float speed;
uniform float warpPct;  // ノイズによる歪み量 (原作は 10)
uniform float brush;    // 重ねるブラシストローク数
uniform float octaves;  // fbm のオクターブ数
uniform float uBandTop; // 最上段 (熱色の帯) の下端の高さ (%)
uniform float uBandMid; // 灰色の帯の下端の高さ (%)
uniform float uBandLow; // 紫〜赤の帯の下端の高さ (%)
uniform float uKnee; // 最上段の黒から立ち上がる幅 (%)
uniform float uTempRange; // 最上段の色温度の振れ幅 (%)
uniform float uHueSpan; // 第 3 段の色相の回り幅 (%)
uniform float uGreyCurve; // 灰色の帯のグラデの曲がり (%)。上げると暗部が広がる
uniform float uWarpTilt; // 歪みの向き (度)。0 で斜め / ±45 付近で縦・横だけに流れる
uniform float uNoiseScale; // 歪みのうねりの大きさ (%)。上げると細かく波打つ
uniform float uBrushSpread; // ブラシごとの揺らぎのずれ (%)。上げるほど筆跡が散る
uniform float uBrushDriftX; // ブラシごとの横ずれ (%)。0 でなし
uniform float uBrushDriftY; // ブラシごとの縦ずれ (%)。0 でなし
uniform float uGain; // ノイズの細部の残り方 (%)
uniform float uLacunarity; // ノイズの層ごとの細かくなり方 (%)
uniform float uBandWave; // 帯の境目の波打ちの振れ幅 (%)
uniform float uBandTilt; // 帯の境目の傾き (%)
uniform float uPaletteShift; // グラデーションの横ずれ (%)
uniform float uTempBase; // 最上段の色温度の始点 (K)。上げると黒から立ち上がる色が白寄りへ
uniform float uHueSat; // 第 3 段の鮮やかさ (%)
uniform float uHueFloor; // 第 3 段の暗部の持ち上げ (%)。0 で暗部は黒へ
uniform float uPosterize; // 色の段階化 (%)。大きいほど階調が少ない
uniform float uGrain; // 粒状ノイズの量 (%)
uniform float uVignette; // 周辺の暗がり (%)
uniform vec3 uTopTint; // 最上段 (熱色) の色 (掛け算)
uniform vec3 uGreyTint; // 灰色の帯の色 (掛け算)
uniform vec3 uHueTint; // 第 3 段 (虹色) の色 (掛け算)
uniform vec3 uLowTint; // 最下段 (水色) の色 (掛け算)

vec3 mod289(vec3 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289(vec4 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x) {
    return mod289(((x*34.0)+1.0)*x);
}

vec4 taylorInvSqrt(vec4 r)
{
    return 1.79284291400159 - 0.85373472095314 * r;
}

float snoise(vec3 v)
{
    const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
    const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

    vec3 i  = floor(v + dot(v, C.yyy) );
    vec3 x0 =   v - i + dot(i, C.xxx) ;

    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min( g.xyz, l.zxy );
    vec3 i2 = max( g.xyz, l.zxy );

    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;

    i = mod289(i);
    vec4 p = permute( permute( permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                               + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
                      + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

    float n_ = 0.142857142857;
    vec3  ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_ );

    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4( x.xy, y.xy );
    vec4 b1 = vec4( x.zw, y.zw );

    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

    vec3 p0 = vec3(a0.xy,h.x);
    vec3 p1 = vec3(a0.zw,h.y);
    vec3 p2 = vec3(a1.xy,h.z);
    vec3 p3 = vec3(a1.zw,h.w);

    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                  dot(p2,x2), dot(p3,x3) ) );
}


float fractal_noise(vec3 v)
{
    float x = 0.0;
    float a = 0.5;
    int oct = int(min(octaves, iResolution.x));
    for (int i=0; i<oct; i++)
    {
        x += a * snoise(v);
        v *= 2.0*(uLacunarity/100.0);
        a *= 0.5*(uGain/100.0);
    }
    return x;
}

vec3 temp2rgb(float temp)
{
    temp /= 100.0;

    float red, green, blue;

    if (temp <= 66.0) {
        red = 255.0;
    } else {
        red = temp - 60.0;
        red = 329.698727446 * pow(red, -0.1332047592);
        red = clamp(red, 0.0, 255.0);
    }

    if (temp <= 66.0) {
        green = 99.4708025861 * log(temp) - 161.1195681661;
    } else {
        green = temp - 60.0;
        green = 288.1221695283 * pow(green, -0.0755148492);
    }
    green = clamp(green, 0.0, 255.0);

    if (temp >= 66.0) {
        blue = 255.0;
    } else if (temp <= 19.0) {
        blue = 0.0;
    } else {
        blue = temp - 10.0;
        blue = 138.5177312231 * log(blue) - 305.0447927307;
        blue = clamp(blue, 0.0, 255.0);
    }

    return vec3(red, green, blue) / 255.0;
}


float cardinal(float y0, float y1, float y2, float y3, float t, float c)
{
    float t2 = t * t;
    float t3 = t2 * t;
    float h1 = 2.0 * t3 - 3.0 * t2 + 1.0;
    float h2 = -2.0 * t3 + 3.0 * t2;
    float h3 = t3 - 2.0 * t2 + t;
    float h4 = t3 - t2;
    float m1 = c * (y2 - y0);
    float m2 = c * (y3 - y1);
    float r  = m1 * h3 + y1 * h1 + y2 * h2 + m2 * h4;
    return r;
}

vec3 cardinal(vec3 y0, vec3 y1, vec3 y2, vec3 y3, float t, float c)
{
    return vec3(cardinal(y0.x, y1.x, y2.x, y3.x, t, c),
                cardinal(y0.y, y1.y, y2.y, y3.y, t, c),
                cardinal(y0.z, y1.z, y2.z, y3.z, t, c));
}

vec3 hsv2rgb(vec3 c)
{
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

float scale(float v, float r)
{
    return (v - r) / (1.0 - r);
}

vec3 img(vec2 uv)
{
    vec3 c = vec3(0.0);
    if(uBandWave != 0.0){ uv.y += sin(uv.x * 37.6991) * uBandWave * 0.01; }
    if(uBandTilt != 0.0){ uv.y += (uv.x - 0.5) * uBandTilt * 0.01; }
    if(uPaletteShift != 0.0){ uv.x += uPaletteShift * 0.01; }
    float kn = uKnee/100.0;
    float hw = 280.0/360.0*(uHueSpan/100.0);

    if (uv.y > uBandTop/100.0)
    {
        if (uv.x < kn)
            c = cardinal(vec3(0.0), vec3(0.0), temp2rgb(1000.0), temp2rgb(2000.0), uv.x / kn, 0.0);
        else
        	c = temp2rgb(uTempBase + scale(uv.x, kn) * (5500.0*(uTempRange/100.0)));
        c *= uTopTint;
    }
    else if (uv.y > uBandMid/100.0)
    {
        c = vec3(uv.x);
        if(uGreyCurve != 100.0){ c = vec3(pow(max(uv.x, 1e-4), uGreyCurve/100.0)); }
        c *= uGreyTint;
    }
    else if (uv.y > uBandLow/100.0)
    {
        c = hsv2rgb(vec3(hw - hw * uv.x, uHueSat/100.0, (1.0 - uHueFloor/100.0) * uv.x + uHueFloor/100.0));
        if(uHueSat > 100.0){ c = max(c, vec3(0.0)); }
        c *= uHueTint;
    }
    else
    {
		c = vec3(0.0, 0.98, 1.0) * uv.x * uLowTint;
    }
    return c;
}

vec3 painty(vec2 uv, float t)
{
    vec3 a = vec3(0.0);
    int c = int(min(brush, iResolution.x));
    float w = warpPct*0.01;
    vec2 wd = vec2(1.0);
    if(uWarpTilt != 0.0){ float wa = radians(uWarpTilt); float wc = cos(wa), ws = sin(wa); wd = vec2(wc - ws, ws + wc); }
    for (int i=0; i<c; i++) {
        vec2 v = uv + w * fractal_noise(vec3(uv * (10.0*(uNoiseScale/100.0)), t - float(i) * (0.016*(uBrushSpread/100.0)))) * wd;
        if(uBrushDriftX != 0.0 || uBrushDriftY != 0.0){ v += float(i) * vec2(uBrushDriftX, uBrushDriftY) / 10000.0; }
        a += img(v);
    }
    return a / float(c);
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
	vec2 uv = fragCoord.xy / iResolution.xy;

    vec3 c = painty(uv, iTime*speed);
    if(uPosterize != 0.0){ float lv = 32.0 * exp2(-uPosterize * 0.04); c = floor(c * lv + 0.5) / lv; }
    if(uGrain != 0.0){ c += (fract(sin(dot(fragCoord.xy + iTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (uGrain / 100.0) * 0.4; }
    if(uVignette != 0.0){ vec2 vq = uv - 0.5; c *= max(1.0 - (uVignette / 100.0) * 1.2 * dot(vq, vq), 0.0); }

	fragColor = vec4(c, 1.0);
}`
}
];
