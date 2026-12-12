// Shadertoy NXf3WB "m@ndelbaum" (desisn.com, CC BY-NC 4.0)
// Source : https://www.shadertoy.com/view/NXf3WB
// Mandelbrot ベースの 3D ライティング。音声反応(bass/mids/highs)は除去し 0 固定。
// @material
#define MB_MAX_ITER 48

// @param uPalShift -100..100 = 0.0 @desc 素材パレットの位相のずれ (%)。色の組み合わせが変わる
uniform float uPalShift;   // 素材パレットの位相のずれ (%)

vec4 mb_getMaterial(float id, float tm){
  float t = fract(id*0.6180339 + tm*0.05);
  if(uPalShift != 0.0) t = fract(t + uPalShift * 0.01);
  vec4 c1 = vec4(0.85,0.05,0.10,0.9);
  vec4 c2 = vec4(0.05,0.20,0.70,0.8);
  vec4 c3 = vec4(1.00,0.75,0.05,1.0);
  vec4 c4 = vec4(0.05,0.05,0.08,0.6);
  vec4 c5 = vec4(0.95,0.95,0.92,0.3);
  float p = t*5.0;
  float idx = floor(p);
  float f = smoothstep(0.0,1.0,fract(p));
  if(idx==0.0) return mix(c1,c2,f);
  if(idx==1.0) return mix(c2,c3,f);
  if(idx==2.0) return mix(c3,c4,f);
  if(idx==3.0) return mix(c4,c5,f);
  return mix(c5,c1,f);
}

// @param uDetail 28..48  = 48.0 @desc 反復回数。下げると軽くなるが縁の描き込みが減る
// @param uThick  0..250   = 100.0 @when uCross > 0.5 || uSlant > 0.5 || uSingle > 0.5 @desc 波線の太さ (%)
// @param uGlow   25..300  = 100.0 @desc ライト全体の強さ (%)
// @param uGloss  60..300  = 100.0 @desc ハイライトの鋭さ (%)。上げるほど小さく鋭くなる
// @param uVignette 0..300 = 100.0 @desc 周辺減光 (%)
// @param uAngle -180..180 = 0.0 @desc 図全体の回転 (度)
// @param uCross  bool = true @desc ON で十字に交わる波線が出る
// @param uSlant  bool = true @desc ON で斜めに交わる波線が出る
// @param uTri    bool = true @desc ON で三角が出る
// @param uSingle bool = true @desc ON で 1 本の波線が出る
// @param uFill   bool = true @desc ON で発散しない内部 (ミニ・マンデルブロ) を単色で埋める。OFF で内部にも模様
// @param uWaveAmp  0..300 = 100.0 @when uCross > 0.5 || uSlant > 0.5 || uSingle > 0.5 @desc 波線の揺れ幅 (%)。0 で直線
// @param uWaveFreq 25..300 = 100.0 @when uCross > 0.5 || uSlant > 0.5 || uSingle > 0.5 @desc 波線の細かさ (%)。上げると波が細かくなる
// @param uTriSize  30..200 = 100.0 @when uTri > 0.5 @desc 三角の大きさ (%)
// @param uReach    30..300 = 100.0 @when uCross > 0.5 || uSlant > 0.5 || uSingle > 0.5 @desc 波線が伸びる範囲 (%)
uniform float uDetail;    // 反復回数 (下げると軽く、縁の描き込みが減る)
uniform float uThick;     // 曲線の太さ (%)
uniform float uGlow;      // ライトの強さ (%)
uniform float uGloss;     // ハイライトの鋭さ (%。上げるほど小さく鋭い)
uniform float uVignette;  // 周辺減光 (%)
uniform float uAngle; // 向き (度。固定角でずらす)
uniform float uCross;    // 十字に交わる波線の有無
uniform float uSlant;    // 斜めに交わる波線の有無
uniform float uTri;      // 三角の有無
uniform float uSingle;   // 1 本の波線の有無
uniform float uFill;     // 発散しない内部 (ミニ・マンデルブロ) を単色で埋める (OFF = 内部にも模様)
uniform float uWaveAmp;  // 波線の揺れ幅 (%) (0 = 直線)
uniform float uWaveFreq; // 波線の細かさ (%)
uniform float uTriSize;  // 三角の大きさ (%)
uniform float uReach;    // 線が伸びる範囲 (%)
// @param uKeyYaw -180..180 = 0.0 @desc 主光源の方位 (度)
// @param uKeyPitch -40..40 = 0.0 @desc 主光源の高さの振り (度)。正で正面寄り、負で寝かせて当てる
// @param uFillYaw -180..180 = 0.0 @desc 補助光の方位 (度)
// @param uFillLevel 0..400 = 100.0 @desc 補助光 (青) の強さ (%)
// @param uSpecLevel 0..300 = 100.0 @desc 鏡面ハイライトの強さ (%)
// @param uRimLevel 0..400 = 100.0 @desc リムライト (縁の光) の強さ (%)
// @param uRimSharp 1..10 = 4.0 @desc リムライトの絞り。大きいほど縁だけが光る
// @param uAmbientLevel 0..400 = 100.0 @desc 環境光の量 (%)
// @param uAoDepth 40..250 = 100.0 @desc 凹みの暗さの効き (%)。大きいほど明るい範囲が広がる
// @param uReliefDepth 30..300 = 100.0 @desc 凹凸の深さ (%)。大きいほど法線が傾いて陰影が強まる
// @param uGrainLevel 0..500 = 100.0 @desc 粒子ノイズの量 (%)
// @param uSplitTone 0..600 = 100.0 @desc 主光源が当たる側の赤みと、影側の青みの振り (%)
// @param uPanX -100..100 = 0.0 @desc 注目点の左右のずらし (%)。拡大率に追従する
// @param uPanY -100..100 = 0.0 @desc 注目点の上下のずらし (%)。拡大率に追従する
// @param uMirror 0..100 = 0.0 @desc 左右の鏡像の折り返し位置 (%)。50 で中央、0 で無効に近い
// @param uKeyColor color = #ffffff @desc 主光源の色 (掛け算)
// @param uFillColor color = #ffffff @desc 補助光の色 (掛け算)
// @param uRimColor color = #ffffff @desc リムライトの色 (掛け算)
// @param uAmbientColor color = #ffffff @desc 環境光の色 (掛け算)
uniform float uKeyYaw;     // 主光源の方位 (度)
uniform float uKeyPitch;   // 主光源の高さの振り (度)
uniform float uFillYaw;    // 補助光の方位 (度)
uniform float uFillLevel;  // 補助光 (青) の強さ (%)
uniform float uSpecLevel;  // 鏡面ハイライトの強さ (%)
uniform float uRimLevel;   // リムライトの強さ (%)
uniform float uRimSharp;   // リムライトの絞り (大きいほど縁だけ)
uniform float uAmbientLevel; // 環境光の量 (%)
uniform float uAoDepth;    // 凹みの暗さの効き (%。大きいほど暗い範囲が広い)
uniform float uReliefDepth; // 凹凸の深さ (%。大きいほど法線が傾く)
uniform float uGrainLevel; // 粒子ノイズの量 (%)
uniform float uSplitTone;  // 主光源側の赤み・影側の青みの振り (%)
uniform float uPanX;       // 注目点の左右のずらし (%。拡大率に追従)
uniform float uPanY;       // 注目点の上下のずらし (%。拡大率に追従)
uniform float uMirror;     // 左右の鏡像の折り返し位置 (%)
uniform vec3 uKeyColor;    // 主光源の色
uniform vec3 uFillColor;   // 補助光の色
uniform vec3 uRimColor;    // リムライトの色
uniform vec3 uAmbientColor; // 環境光の色

vec2 mb_mapScene(vec2 p, vec2 targetC, float zoom, float tm){
  vec2 c = targetC + p*zoom;
  vec2 z = vec2(0.0);
  float minDist = 1e10, matID = 0.0, shapeHeight = 0.0, smoothIter = 0.0;
  bool escaped = false;
  for(int i=0;i<MB_MAX_ITER;i++){
    if(i >= int(uDetail + 0.5)) break;
    z = mat2(z, -z.y, z.x) * z + c;
    float r = dot(z,z);
    if(r > 256.0){ smoothIter = float(i) - log2(log2(r)) + 4.0; escaped = true; break; }
    if(length(z) > 0.01 && length(z) < 4.0){
      float fi = float(i);
      vec2 localZ = z - vec2(sin(fi*7.3), cos(fi*11.1));
      float ang = fi*2.3;
      localZ *= mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
      float d = 1e10, h = 0.0, m = 0.0;
      float type = fract(sin(fi*37.7)*437.5);
      float wa = uWaveAmp / 100.0, wf = uWaveFreq / 100.0, rr = uReach / 100.0;
      if(type < 0.6){
        if(uCross > 0.5){
          float c1 = localZ.y - 0.18*wa*sin(localZ.x*3.5*wf + fi*2.1);
          float c2 = localZ.x - 0.18*wa*sin(localZ.y*3.5*wf + fi*1.3);
          float curve = min(abs(c1), abs(c2));
          float taper = 0.030 * (uThick / 100.0) * smoothstep(0.30*rr, 0.05*rr, length(localZ));
          d = curve - taper; h = 1.0; m = fi*0.3;
        }
      } else if(type < 0.8){
        if(uSlant > 0.5){
          float c1 = localZ.y*0.9 + localZ.x*0.3 - 0.16*wa*sin(localZ.x*4.2*wf + fi*1.9);
          float c2 = localZ.x*0.9 - localZ.y*0.3 - 0.16*wa*sin(localZ.y*4.2*wf - fi*1.1);
          float curve = min(abs(c1), abs(c2));
          float taper = 0.028 * (uThick / 100.0) * smoothstep(0.28*rr, 0.05*rr, length(localZ));
          d = curve - taper; h = 0.9; m = fi*0.2;
        }
      } else if(type < 0.92){
        if(uTri > 0.5){
          localZ.y = -localZ.y;
          d = max(abs(localZ.x)*0.866 - localZ.y*0.5, localZ.y) - 0.15*(uTriSize / 100.0); h = 0.4; m = fi*0.5;
        }
      } else {
        if(uSingle > 0.5){
          float c1 = localZ.y - 0.18*wa*sin(localZ.x*3.0*wf + fi*1.7);
          float curve = abs(c1);
          float taper = 0.030 * (uThick / 100.0) * smoothstep(0.30*rr, 0.05*rr, length(localZ));
          d = curve - taper; h = 0.8; m = fi*0.4;
        }
      }
      if(d < minDist){ minDist = d; shapeHeight = h; matID = m; }
    }
  }
  float bevel = clamp(0.015*(zoom*30.0), 0.002, 0.05);
  float physicalHeight = shapeHeight * smoothstep(bevel, 0.0, minDist);
  // 発散しなかった点(ミニ・マンデルブロ内部)はトラップを無視して単色で塗り、穴=レンコンを消す
  if(!escaped && uFill > 0.5) return vec2(float(MB_MAX_ITER)*0.015, 0.0);
  float bgHeight = smoothIter * 0.015;
  if(physicalHeight < 0.01){ physicalHeight = bgHeight; matID = 0.0; }
  return vec2(physicalHeight, matID);
}

vec3 mb_calcNormal(vec2 p, vec2 targetC, float zoom, float tm, float hC){
  vec2 e = vec2(0.002*zoom, 0.0);
  float hX = mb_mapScene(p+e.xy, targetC, zoom, tm).x;
  float hY = mb_mapScene(p+e.yx, targetC, zoom, tm).x;
  return normalize(vec3(hC-hX, hC-hY, e.x*20.0/(uReliefDepth / 100.0)));
}

vec2 mb_target(float idx){
  if(idx < 1.0) return vec2(-0.74364388,  0.13182590);
  if(idx < 2.0) return vec2(-0.745428,    0.113009);
  if(idx < 3.0) return vec2(-0.16070135,  1.0375665);
  if(idx < 4.0) return vec2( 0.00164372, -0.82246763);
  if(idx < 5.0) return vec2(-0.235125,    0.827215);
  return vec2(-1.25066, 0.02012);
}

vec3 bg_mandelbaum(vec2 fc){
  float T = getBeat();
  vec2 uv = (fc - 0.5*resolution.xy)/resolution.y;

  vec2 target;
  float zoom, angle;
  if(isFree()){
    // free: 4拍周期でターゲットを切替えつつ滑らかに潜る
    float period = 4.0;
    float cyc = floor(T / period);
    float sel = floor(fract(sin(cyc*91.345)*4731.7) * 6.0);
    target = mb_target(sel);
    float tz = mod(T, period);
    zoom = 1.5 / exp(tz*1.4);
    angle = T*0.1;
  } else {
    // beat: 拍ごとにターゲット/ズーム/角度をジャンプ
    float blk = floor(T);
    float sel = floor(hash21(vec2(blk, 13.1)) * 6.0);
    target = mb_target(sel);
    float rz = hash21(vec2(blk, 27.7));
    float frac = fract(T);
    zoom = (1.2 / exp(rz * 4.5)) / exp(frac * 1.4);
    angle = (hash21(vec2(blk, 41.3)) - 0.5) * 2.0 * 3.14159265 + frac * 0.3;
  }
  target += bgCamPx/resolution.y * 0.05;
  zoom /= bgZoom;
  angle += radians(uAngle);
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  vec2 p = uv * rot;
  if(uMirror != 0.0) p.x = abs(p.x + (uMirror - 50.0) * 0.01) - (uMirror - 50.0) * 0.01;
  if(uPanX != 0.0 || uPanY != 0.0) target += vec2(uPanX, uPanY) * 0.01 * zoom;

  vec2 sceneData = mb_mapScene(p, target, zoom, T);
  float height = sceneData.x;
  float matID = sceneData.y;
  vjDepth = clamp(height, 0.0, 1.0);   // 深度 (高さ場。高い所ほど手前)

  vec3 normal = mb_calcNormal(p, target, zoom, T, height);
  vec4 mtl = mb_getMaterial(matID, T);
  vec3 albedo = mtl.rgb;
  float gloss = mtl.a;

  vec3 lightDir1 = normalize(vec3(0.8,0.8,1.0));
  if(uKeyYaw != 0.0 || uKeyPitch != 0.0){
    lightDir1.xy = mat2(cos(radians(uKeyYaw)), sin(radians(uKeyYaw)), -sin(radians(uKeyYaw)), cos(radians(uKeyYaw))) * lightDir1.xy;
    lightDir1.z += tan(radians(uKeyPitch)) * length(lightDir1.xy);
    lightDir1 = normalize(lightDir1);
  }
  vec3 lightCol1 = vec3(1.0,0.9,0.7)*1.2*(uGlow / 100.0);
  lightCol1 *= uKeyColor;
  vec3 lightDir2 = normalize(vec3(-0.8,-0.6,0.5));
  if(uFillYaw != 0.0){
    lightDir2.xy = mat2(cos(radians(uFillYaw)), sin(radians(uFillYaw)), -sin(radians(uFillYaw)), cos(radians(uFillYaw))) * lightDir2.xy;
    lightDir2 = normalize(lightDir2);
  }
  vec3 lightCol2 = vec3(0.2,0.4,0.8)*0.6*(uGlow / 100.0)*(uFillLevel / 100.0);
  lightCol2 *= uFillColor;
  vec3 viewDir = vec3(0.0,0.0,1.0);

  float dif1 = max(dot(normal,lightDir1),0.0);
  float dif2 = max(dot(normal,lightDir2),0.0);
  vec3 half1 = normalize(lightDir1+viewDir);
  float spec1 = pow(max(dot(normal,half1),0.0), 64.0*gloss*(uGloss / 100.0))*gloss*2.0*(uSpecLevel / 100.0);
  vec3 half2 = normalize(lightDir2+viewDir);
  float spec2 = pow(max(dot(normal,half2),0.0), 32.0*gloss*(uGloss / 100.0))*gloss*0.5*(uSpecLevel / 100.0);
  float fresnel = pow(1.0-max(dot(normal,viewDir),0.0), uRimSharp);
  vec3 rimLight = vec3(1.0,0.9,0.8)*fresnel*gloss*0.8*(uRimLevel / 100.0)*uRimColor;
  float ao = clamp(height*2.5*(uAoDepth / 100.0), 0.1, 1.0);
  vec3 ambient = albedo*0.15*(uAmbientLevel / 100.0)*uAmbientColor;

  vec3 finalCol = ambient*ao;
  finalCol += albedo*(dif1*lightCol1 + dif2*lightCol2)*ao;
  finalCol += spec1*lightCol1 + spec2*lightCol2;
  finalCol += rimLight*ao;

  if(uMat > 0.0 && uMatAmt > 0.0){
    // Complex-plane coordinates keep the pattern fixed while the camera pans/zooms.
    vec3 lp = vec3(target + p*zoom, height * (uReliefDepth / 100.0) / 20.0);
    mat3 nm = mat3(zoom, 0.0, 0.0, 0.0, zoom, 0.0, 0.0, 0.0, 1.0);
    vec3 ln = normalize(vec3(normal.xy / zoom, normal.z));
    finalCol = vjMaterial(finalCol, lp, normal, viewDir, ln, nm);
  }

  finalCol += finalCol*finalCol*0.3;

  finalCol.r += dif1*0.05*(uSplitTone / 100.0)*albedo.r;
  finalCol.b -= dif1*0.05*(uSplitTone / 100.0)*albedo.b;

  finalCol = (finalCol*(2.51*finalCol+0.03))/(finalCol*(2.43*finalCol+0.59)+0.14);

  float grain = fract(sin(dot(fc, vec2(12.9898,78.233)))*43758.5453);
  finalCol -= grain*0.03*(uGrainLevel / 100.0);

  vec2 vUv = fc/resolution.xy;
  finalCol *= pow(16.0*vUv.x*vUv.y*(1.0-vUv.x)*(1.0-vUv.y), max(0.15 * (uVignette / 100.0), 1e-4));

  return clamp(finalCol, 0.0, 1.0);
}
