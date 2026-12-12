// =====================================================
// bg_patchsdf  (H43)
//   Source : Shadertoy "Fast Bilinear Patch SDF (Fork)" https://www.shadertoy.com/view/W3GXR3
//            (Forked from Inigo Quilez)。変形する立方体(bilinear patch 6面)のレイマーチ。
//   改変: 背景を真っ黒に(床・影・グリッドテクスチャを撤去)、表面をクローム(銀の環境反射)に。
//   iTime,iResolution → time,resolution / bgZoom・bgCamPx でズーム/パン。
//   ヘルパは bp_ で名前空間化(求解は METHOD 2=最小二乗のみ採用)。
// =====================================================
// @material

vec3 bp_barycentric(vec3 p0, vec3 p1, vec3 p2, vec3 p3, vec2 uv){
  float u1 = 1.0 - uv.x, v1 = 1.0 - uv.y;
  return p0*u1*v1 + p1*uv.x*v1 + p2*uv.x*uv.y + p3*uv.y*u1;
}

vec3 bp_sdBilinearPatch(vec3 p, vec3 p0, vec3 p1, vec3 p2, vec3 p3){
  vec3 A = p1-p0, B = p3-p0, C = p2-p3-p1+p0;
  vec2 uv = vec2(0.5);
  for(int i=0; i<3; i++){
    vec3 dPdu = A + uv.y*C;
    vec3 dPdv = B + uv.x*C;
    float m = -dot(dPdu, dPdv);
    mat2 metric = mat2(dot(dPdv,dPdv), m, m, dot(dPdu,dPdu));
    float det = determinant(metric);
    if(abs(det) < 1e-6) break;
    vec3 dEdp = bp_barycentric(p0,p1,p2,p3,uv) - p;
    vec2 dEduv = vec2(dot(dPdu,dEdp), dot(dPdv,dEdp));
    if(dot(dEduv,dEduv) < 1e-6) break;
    uv = clamp(uv - dEduv*metric/det, 0.0, 1.0);
  }
  return vec3(length(bp_barycentric(p0,p1,p2,p3,uv) - p), uv);
}

// @param uWarp     0..200  = 100.0 @desc 立方体が時間で歪む量 (%)。0 で歪まない
// @param uRound    20..300 = 100.0 @desc 角の丸み・厚み (%)。大きいほど面が太く丸くなる
// @param uGlow     25..250 = 100.0 @desc 全体の明るさ (ゲイン %)
// @param uContrast 50..200 = 100.0 @desc ガンマ (%)。上げると暗部が沈み、下げると持ち上がる
// @param uScale 50..120 = 100.0 @desc 立方体全体の大きさ (%)
// @param uAngle -180..180 = 0.0 @desc 立方体の水平方向の向き (度。縦軸まわりの回転)
// @param uTilt -90..90 = 0.0 @desc 立方体の前後の傾き (度)
// @param uSteps 128..256 = 256.0 @desc レイマーチのステップ数。下げると軽く、尽きた光線は当たり扱いで縁が荒れる
uniform float uWarp;      // 立方体の歪み量 (%)
uniform float uRound;     // 角の丸み・厚み (%)
uniform float uGlow;      // 明るさ (ゲイン %)
uniform float uContrast;  // ガンマ (%。上げると暗部が沈む)
uniform float uScale; // 立方体全体の大きさ (%)
uniform float uAngle; // 立方体の向き (度。固定角でずらす)
uniform float uTilt; // 立方体の傾き (度。固定角)
uniform float uSteps; // レイマーチのステップ数 (下げると軽く、尽きた光線は当たり扱いで縁が荒れる)
// @param uBoxW 50..115 = 100 @desc 立方体の幅 (%)
// @param uBoxH 50..115 = 100 @desc 立方体の高さ (%)
// @param uBoxD 50..115 = 100 @desc 立方体の奥行き (%)
// @param uTaper -60..60 = 0 @desc 上すぼまり・下すぼまり (%)。正で上が狭く、負で逆
// @param uSkew -100..100 = 0 @desc 横ずれ (平行四辺形化) (%)
// @param uCubeTwist -90..90 = 0 @desc 縦軸まわりのねじれ (度)
// @param uSaddle -60..60 = 0 @desc 面の鞍状のたわみ (%)。負で逆向き
// @param uSwayXZ 0..200 = 100 @desc 水平方向のよじれの量 (%)
// @param uSwayYZ 0..200 = 100 @desc 前後方向のよじれの量 (%)
// @param uEnvTop 0..300 = 100 @desc 上向きの面に映る天頂の光の強さ (%)
// @param uFaceRefl 20..180 = 100 @desc 正面向きの面の反射量 (%)
// @param uEnvBands 1..6 = 2 @desc 反射する横帯の本数
uniform float uBoxW;      // 立方体の幅 (%)
uniform float uBoxH;      // 立方体の高さ (%)
uniform float uBoxD;      // 立方体の奥行き (%)
uniform float uTaper;     // 上すぼまり・下すぼまり (%)。0 = なし / 負で逆
uniform float uSkew;      // 横ずれ (平行四辺形化) (%)
uniform float uCubeTwist; // 縦軸まわりのねじれ (度)
uniform float uSaddle;    // 面の鞍状のたわみ (%)。0 = なし / 負で逆
uniform float uSwayXZ;    // 水平方向のよじれ量 (%)
uniform float uSwayYZ;    // 前後方向のよじれ量 (%)
uniform float uEnvTop;    // 上向きの面に映る天頂の光の強さ (%)
uniform float uFaceRefl;  // 正面向きの面の反射量 (%)
uniform float uEnvBands;  // 反射する横帯の数
// @param uWedge -60..60 = 0 @desc 奥行きでの幅の変化 (%)。正で奥が狭いくさび形
// @param uSkewZ -100..100 = 0 @desc 前後方向のずれ (%)
// @param uVertJitter 0..100 = 0 @desc 頂点のばらつき (%)。結晶のような不揃いな立方体になる
// @param uBreath 0..40 = 0 @desc 立方体全体の膨らみ縮みの振れ幅 (%)
// @param uSwayPhase 0..300 = 0 @desc 頂点ごとのよじれの位相のずれ (%)
// @param uRoll -180..180 = 0 @desc 画面全体の回転 (度)
// @param uShiftX -100..100 = 0 @desc 画面の左右の位置 (%)
// @param uShiftY -100..100 = 0 @desc 画面の上下の位置 (%)
// @param uLightYaw -180..180 = 0 @desc ハイライト光源の水平回転 (度)
// @param uLightHeight -200..300 = 100 @desc ハイライト光源の高さ (%)
// @param uSpecPower 4..300 = 100 @desc ハイライトの絞り (%)。大きいほど小さく鋭い
// @param uFresnelPower 30..250 = 100 @desc 縁の反射の絞り (%)。大きいほど縁に細く出る
// @param uFogDepth 0..400 = 100 @desc 奥ほど暗くなる量 (%)
// @param uHorizonShift -30..30 = 0 @desc 環境の暗から明への切り替わりの高さ (%)
// @param uBandSharp 4..300 = 100 @desc 反射する横帯の鋭さ (%)
// @param uBandAmount 0..400 = 100 @desc 反射する横帯の強さ (%)
// @param uBandPhase -180..180 = 0 @desc 反射する横帯の回り込み (度)
// @param uEdgeLine 0..100 = 0 @desc 面の継ぎ目 (立方体の辺) の暗い線の濃さ (%)
// @param uEdgeGlow 0..100 = 0 @desc 面の継ぎ目の光る線の強さ (%)
// @param uTopColor color = #ffffff @desc 上向きの面の色味
// @param uBottomColor color = #ffffff @desc 下向きの面の色味
// @param uSpecColor color = #ffffff @desc ハイライトの色味
// @param uBandColor color = #ffffff @desc 反射する横帯の色味
// @param uEnvGroundColor color = #ffffff @desc 環境の暗い側の色味
// @param uEnvSkyColor color = #ffffff @desc 環境の明るい側の色味
uniform float uWedge;     // 奥行きでの幅の変化 (%)。0 = なし / 正で奥が狭いくさび形
uniform float uSkewZ;     // 前後方向のずれ (%)
uniform float uVertJitter; // 頂点のばらつき (%)。結晶のような不揃いな立方体
uniform float uBreath;    // 立方体全体の膨らみ縮みの振れ幅 (%)
uniform float uSwayPhase; // 頂点ごとのよじれの位相のずれ (%)
uniform float uRoll;      // 画面の回転 (度)
uniform float uShiftX;    // 画面の左右の位置 (%)
uniform float uShiftY;    // 画面の上下の位置 (%)
uniform float uLightYaw;  // ハイライト光源の水平回転 (度)
uniform float uLightHeight; // ハイライト光源の高さ (%)
uniform float uSpecPower; // ハイライトの絞り (%)。大きいほど小さく鋭い
uniform float uFresnelPower; // 縁の反射の絞り (%)。大きいほど縁に細く出る
uniform float uFogDepth;  // 奥ほど暗くなる量 (%)
uniform float uHorizonShift; // 環境の暗→明の切り替わりの高さ (%)
uniform float uBandSharp; // 反射する横帯の鋭さ (%)
uniform float uBandAmount; // 反射する横帯の強さ (%)
uniform float uBandPhase; // 反射する横帯の回り込み (度)
uniform float uEdgeLine;  // 面の継ぎ目 (立方体の辺) の暗い線の濃さ (%)
uniform float uEdgeGlow;  // 面の継ぎ目の光る線の強さ (%)
uniform vec3 uTopColor; // 上向きの面のティント
uniform vec3 uBottomColor; // 下向きの面のティント
uniform vec3 uSpecColor; // ハイライトのティント
uniform vec3 uBandColor; // 反射する横帯のティント
uniform vec3 uEnvGroundColor; // 環境の暗い側のティント
uniform vec3 uEnvSkyColor; // 環境の明るい側のティント

vec3 bp_verts[8];
const float BP_ROUND = 0.03;

vec3 bp_map(vec3 p){
  vec3 res = vec3(length(p - bp_verts[0]), 0.0, 0.0);
  vec3 tmp;
  tmp = bp_sdBilinearPatch(p, bp_verts[0], bp_verts[2], bp_verts[3], bp_verts[1]); if(tmp.x<res.x) res=tmp;
  tmp = bp_sdBilinearPatch(p, bp_verts[7], bp_verts[6], bp_verts[4], bp_verts[5]); if(tmp.x<res.x) res=tmp;
  tmp = bp_sdBilinearPatch(p, bp_verts[0], bp_verts[1], bp_verts[5], bp_verts[4]); if(tmp.x<res.x) res=tmp;
  tmp = bp_sdBilinearPatch(p, bp_verts[2], bp_verts[6], bp_verts[7], bp_verts[3]); if(tmp.x<res.x) res=tmp;
  tmp = bp_sdBilinearPatch(p, bp_verts[0], bp_verts[4], bp_verts[6], bp_verts[2]); if(tmp.x<res.x) res=tmp;
  tmp = bp_sdBilinearPatch(p, bp_verts[1], bp_verts[3], bp_verts[7], bp_verts[5]); if(tmp.x<res.x) res=tmp;
  res.x -= BP_ROUND * (uRound / 100.0);
  return res;
}

vec2 bp_iSphere(vec3 ro, vec3 rd, vec4 sph){
  vec3 oc = ro - sph.xyz;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - sph.w*sph.w;
  float h = b*b - c;
  if(h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b-h, -b+h);
}

int bp_raycast(vec3 ro, vec3 rd, out vec3 oUVT){
  float tmin = 2.0, tmax = 5.0;
  vec2 uv = vec2(0.0);
  vec2 bs = bp_iSphere(ro, rd, vec4(0.0, 0.0, 0.0, sqrt(3.0)*max(uScale / 100.0, 1.0)+BP_ROUND*max(uRound / 100.0, 1.0)));
  if(bs.y > 0.0){
    tmin = max(tmin, bs.x);
    tmax = min(tmax, bs.y);
    float t = tmin;
    for(int i=0; i<256; i++){
      if(i >= int(uSteps + 0.5)) break;
      vec3 pos = ro + t*rd;
      vec3 duv = bp_map(pos);
      uv = duv.yz;
      if(duv.x < 0.001) break;
      t += duv.x;
      if(t > tmax) break;
    }
    if(t < tmax){ oUVT = vec3(uv, t); return 2; }
  }
  return 0;
}

vec3 bp_calcNormal(vec3 pos){
  vec3 n = vec3(0.0);
  for(int i=0; i<4; i++){
    vec3 e = 0.5773*(2.0*vec3((((i+3)>>1)&1), ((i>>1)&1), (i&1)) - 1.0);
    n += e*bp_map(pos + 0.001*e).x;
  }
  return normalize(n);
}

vec2 bp_rot(vec2 p, float an){
  return mat2(cos(an), sin(an), -sin(an), cos(an)) * p;
}

// Material-only: map the nearest deformed patch back to the original cube face.
// Its tangent basis carries pattern gradients through vertex motion and rotation.
vec3 bp_materialVertex(int i){
  return vec3((ivec3(i) >> ivec3(0,1,2)) & 1) * 2.0 - 1.0;
}
void bp_materialFrame(vec3 p, out vec3 lp, out mat3 nm){
  const ivec4 faces[6] = ivec4[6](ivec4(0,2,3,1), ivec4(7,6,4,5),
    ivec4(0,1,5,4), ivec4(2,6,7,3), ivec4(0,4,6,2), ivec4(1,3,7,5));
  float best = 1e20;
  ivec4 face = faces[0];
  vec2 uv = vec2(0.5);
  for(int i=0; i<6; i++){
    ivec4 f = faces[i];
    vec3 duv = bp_sdBilinearPatch(p, bp_verts[f.x], bp_verts[f.y], bp_verts[f.z], bp_verts[f.w]);
    if(duv.x < best){ best = duv.x; face = f; uv = duv.yz; }
  }
  vec3 a = bp_verts[face.x], b = bp_verts[face.y], c = bp_verts[face.z], d = bp_verts[face.w];
  vec3 la = bp_materialVertex(face.x), lb = bp_materialVertex(face.y);
  vec3 lc = bp_materialVertex(face.z), ld = bp_materialVertex(face.w);
  vec3 tu = mix(b-a, c-d, uv.y), tv = mix(d-a, c-b, uv.x);
  vec3 lu = lb-la, lv = ld-la;
  vec3 wn = cross(tu, tv);
  if(dot(wn, wn) > 1e-10){
    mat3 w2l = mat3(lu, lv, normalize(cross(lu, lv))) *
      inverse(mat3(tu, tv, normalize(wn) * (uScale / 100.0)));
    lp = bp_barycentric(la, lb, lc, ld, uv) + w2l*(p - bp_barycentric(a, b, c, d, uv));
    nm = transpose(w2l);
  } else {
    // A collapsed face has no tangent frame; retain the cube's rigid object frame.
    float spin = 4.0 + radians(uAngle) + time*1.0*6.2831/15.0;
    mat3 w2l = mat3(1.0);
    for(int i=0; i<3; i++){
      vec3 axis = w2l[i];
      axis.yz = bp_rot(axis.yz, -radians(uTilt));
      axis.xz = bp_rot(axis.xz, -spin);
      w2l[i] = axis / (uScale / 100.0) / (vec3(uBoxW, uBoxH, uBoxD) / 100.0);
    }
    lp = w2l*p;
    nm = transpose(w2l);
  }
}

// クロームが映す疑似環境(銀)
vec3 bp_env(vec3 d){
  float up = d.y*0.5 + 0.5;
  vec3 c = mix(vec3(0.06, 0.07, 0.09) * uEnvGroundColor, vec3(0.93, 0.95, 1.0) * uEnvSkyColor, smoothstep(0.0 + uHorizonShift / 100.0, 0.9 + uHorizonShift / 100.0, up));
  c += vec3(0.6) * pow(max(d.y, 0.0), 5.0) * (uEnvTop / 100.0);             // 天頂のソフトライト
  float az = atan(d.x, d.z);
  c += vec3(0.3) * uBandColor * (uBandAmount / 100.0) * pow(max(cos(az*float(int(uEnvBands + 0.5)) + radians(uBandPhase)), 0.0), 8.0 * (uBandSharp / 100.0));     // 横の反射帯
  return c;
}

vec3 bg_patchsdf(vec2 fc){
  vec2 I = (fc - resolution*0.5) / max(bgZoom, 0.001) + resolution*0.5 + bgCamPx;
  vec2 uv = (2.0*I - resolution.xy) / resolution.y;
  if(uRoll != 0.0) uv = bp_rot(uv, radians(uRoll));
  if(uShiftX != 0.0 || uShiftY != 0.0) uv -= vec2(uShiftX * 0.02, uShiftY * 0.007);

  vec3 ro = vec3(0.0, 0.0, 4.0);
  vec3 rd = normalize(vec3(uv, -2.0));

  // 頂点変形(立方体を時間で歪ませる)
  float amp = 1.5 * (uWarp / 100.0) * smoothstep(0.0, 0.2, 0.5 - 0.5*cos(6.2831*time/15.0));
  for(int i=0; i<8; i++){
    vec3 p = vec3((ivec3(i) >> ivec3(0,1,2)) & 1) * 2.0 - 1.0;
    p *= (uScale / 100.0);
    p *= vec3(uBoxW, uBoxH, uBoxD) / 100.0;
    if(uTaper != 0.0){ p.xz *= 1.0 - uTaper / 100.0 * (p.y * 0.5 + 0.5); }
    if(uSkew != 0.0){ p.x += p.y * uSkew / 100.0; }
    if(uWedge != 0.0){ p.x *= 1.0 - uWedge / 100.0 * (p.z * 0.5 + 0.5); }
    if(uSkewZ != 0.0){ p.z += p.y * uSkewZ / 100.0; }
    if(uVertJitter != 0.0){ float fi = float(i); p += vec3(sin(fi * 12.9898), sin(fi * 78.233 + 1.7), sin(fi * 37.719 + 4.1)) * (uVertJitter / 100.0 * 0.35); }
    if(uBreath != 0.0){ p *= 1.0 + uBreath / 100.0 * sin(time * 2.0 * 6.2831 / 15.0); }
    if(uSaddle != 0.0){ p.y += p.x * p.z * uSaddle / 100.0; }
    if(uCubeTwist != 0.0){ p.xz = bp_rot(p.xz, p.y * radians(uCubeTwist)); }
    p.xz = bp_rot(p.xz,  amp*cos(time*3.0*6.2831/15.0 + p.y + 0.0 + float(i) * uSwayPhase * 0.02)/2.0 * (uSwayXZ / 100.0));
    p.yz = bp_rot(p.yz, -amp*cos(time*1.0*6.2831/15.0 + p.x + 2.0 + float(i) * uSwayPhase * 0.03)/1.0 * (uSwayYZ / 100.0));
    p.xz = bp_rot(p.xz,  4.0 + radians(uAngle) + time*1.0*6.2831/15.0);
    p.yz = bp_rot(p.yz, radians(uTilt));
    bp_verts[i] = p;
  }

  vec3 col = vec3(0.0);
  bgAlpha = 0.0;                                         // 背景は透明
  vec3 uvt;
  int obj = bp_raycast(ro, rd, uvt);
  if(obj > 0){
    bgAlpha = 1.0;                                       // 被写体は不透明
    float t = uvt.z;
    { float bpR = 1.75 * max(uScale / 100.0, 0.3); vjDepth = clamp(1.0 - (t - (length(ro) - bpR)) / (2.0 * bpR), 0.0, 1.0); }   // 深度 (立方体の手前 1 → 奥 0)。折り系・3D FX が紙をこれで持ち上げる
    vec3 pos = ro + t*rd;
    vec3 nor = bp_calcNormal(pos);
    // クローム: 環境反射 + フレネル + 鋭いハイライト(テクスチャを置換)
    vec3 rr = reflect(rd, nor);
    vec3 env = bp_env(rr);
    float fres = pow(1.0 - max(dot(nor, -rd), 0.0), 4.0 * (uFresnelPower / 100.0));
    vec3 lig = normalize(vec3(6.0, 5.0, -1.0));
    if(uLightYaw != 0.0 || uLightHeight != 100.0){
      lig = vec3(6.0, 5.0 * uLightHeight / 100.0, -1.0);
      lig.xz = bp_rot(lig.xz, radians(uLightYaw));
      lig = normalize(lig);
    }
    float spe = pow(max(dot(nor, normalize(lig - rd)), 0.0), 60.0 * (uSpecPower / 100.0));
    col = mix(env*0.55*(uFaceRefl / 100.0), env, fres) + spe*uSpecColor*1.6;
    if(uTopColor != vec3(1.0)) col *= mix(vec3(1.0), uTopColor, smoothstep(0.1, 0.9, nor.y));
    if(uBottomColor != vec3(1.0)) col *= mix(vec3(1.0), uBottomColor, smoothstep(0.1, 0.9, -nor.y));
    if(uMat > 0.0 && uMatAmt > 0.0){
      vec3 lp; mat3 nm;
      bp_materialFrame(pos, lp, nm);
      col = vjMaterial(col, lp, nor, -rd, normalize(inverse(nm)*nor), nm);
    }
    if(uEdgeLine != 0.0 || uEdgeGlow != 0.0){
      float eg = min(min(uvt.x, 1.0 - uvt.x), min(uvt.y, 1.0 - uvt.y));
      float el = 1.0 - smoothstep(0.0, 0.04, eg);
      col *= 1.0 - el * uEdgeLine / 100.0;
      col += vec3(el * uEdgeGlow / 100.0 * 0.8);
    }
    col *= exp2(-t*0.1*(uFogDepth / 100.0));
  }

  col = col*(2.0 * (uGlow / 100.0))/(1.0 + col);                // gain
  col = pow(max(col, 0.0), vec3(0.4545 * (uContrast / 100.0)));   // gamma
  return col;
}
