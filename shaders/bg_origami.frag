// =====================================================
// bg_origami  (H38)
//   Source : Shadertoy "Origami Toggles" https://www.shadertoy.com/view/4dXXzS
//            (c) Hazel Quantock 2014 (CC BY-NC-SA 3.0)。折り紙状 IFS フラクタルのレイマーチ。
//   改変: キーボードトグルを全 ON 固定 / テクスチャ(iChannel0-2)を手続きノイズ化 /
//         カメラを中心(原点注視)に固定してゆっくり公転。
//   iTime,iResolution → time,resolution / bgZoom・bgCamPx でズーム/パン。
//   ヘルパは og_ で名前空間化。
// =====================================================

// @material

// 全トグル ON 固定(元はキーボード入力)
bool og_Toggle(){ return true; }

// 手続きノイズ(元はテクスチャ参照)
float og_hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float og_vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = og_hash(i), b = og_hash(i+vec2(1,0));
  float c = og_hash(i+vec2(0,1)), d = og_hash(i+vec2(1,1));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float og_fbm(vec2 p){ return og_vnoise(p)*0.5 + og_vnoise(p*2.0+7.0)*0.3 + og_vnoise(p*4.0-3.0)*0.2; }

vec3 og_tetOffset = vec3(-0.1);

// @param uDetail   3..9 = 9.0 @desc 折りの反復回数。下げると軽くなるが形が粗くなる
// @param uFolds    40..120 = 100.0 @desc 折りの縮み方 (%)。小さいほど折りごとの幅が急に縮む
// @param uThick    40..200 = 100.0 @desc 紙の厚み (%)
// @param uContrast 50..200 = 100.0 @desc 明るさの持ち上げ (%)。大きいほど全体が明るくなる
// @param uScale 50..150 = 100.0 @desc 物体全体の大きさ (%)
// @param uAngle -180..180 = 0.0 @desc 物体を縦軸まわりに回す角度 (度)
// @param uSteps 40..60 = 60.0 @desc レイマーチのステップ数。下げると軽くなるが遠景や細部が欠ける
// @param uMirrorX bool = false @desc ON で左右 (X) を鏡映にして対称にする
// @param uMirrorY bool = false @desc ON で上下 (Y) を鏡映にして対称にする
// @param uOcta  bool = false @desc ON で部品を四面体から八面体に変える
// @param uSpread  20..200 = 100.0 @desc 最初の折りの幅 (%)
// @param uOffset  -200..300 = 100.0 @desc 四面体を折り目からずらす量 (%)
// @param uFoldRot -180..180 = 0.0 @desc 折りの回転のずらし (度)
// @param uLightYaw -180..180 = 0 @desc 光源の方位 (度)
// @param uLightElev -20..85 = 32 @desc 光源の仰角 (度)。既定 32 が従来の向き
// @param uShadowFill 0..100 = 0 @desc 影の部分へ回り込む光の量 (%)。0 で濃い影
// @param uGrainAmt 0..300 = 100 @desc 紙のざらつき (繊維ムラ) の強さ (%)
// @param uGrainScale 20..400 = 100 @desc 紙のざらつきの細かさ (%)
// @param uReflect 0..250 = 100 @desc 空の映り込み (フレネル反射) の強さ (%)
// @param uAmbientAmt 0..250 = 100 @desc 環境光 (影の底上げ) の量 (%)
// @param uCreaseDark 0..300 = 100 @desc 折り目・凹みの陰の濃さ (%)
// @param uAoReach 40..300 = 100 @desc 折り目の陰が届く距離 (%)
// @param uVignette 0..100 = 0 @desc 周辺減光 (%)
// @param uLensZoom 60..200 = 100 @desc 画角 (%)。大きいほど拡大
// @param uCamAzim -180..180 = 0 @desc カメラの公転位置のずらし (度)
// @param uCamElev -70..70 = 0 @desc カメラの高さ角のずらし (度)
// @param uRoll -180..180 = 0 @desc 画面のロール角 (度)
// @param uLightTint color = #ffffff @desc 光源の色味 (掛け算)
// @param uFrontTint color = #ffffff @desc 紙の表側の色味 (掛け算)
// @param uBackSideTint color = #ffffff @desc 紙の裏側の色味 (掛け算)
// @param uSkyTint color = #ffffff @desc 映り込む空の色味 (掛け算)
uniform float uDetail; // 折りの反復回数 (下げると軽く、形が粗くなる)
uniform float uFolds; // 折りの縮み方 (%)
uniform float uThick; // 紙の厚み (%)
uniform float uContrast; // コントラスト (%。大きいほど暗く締まる)
uniform float uScale; // 物体全体の大きさ (%)
uniform float uAngle; // 向き (度。固定角でずらす)
uniform float uSteps; // レイマーチのステップ数 (下げると軽く、遠景や細部が欠ける)
uniform float uMirrorX; // 左右 (X) の鏡映で対称にする
uniform float uMirrorY; // 上下 (Y) の鏡映で対称にする
uniform float uOcta; // 部品を四面体から八面体に
uniform float uSpread; // 最初の折りの幅 (%)
uniform float uOffset; // 四面体を折り目からずらす量 (%)
uniform float uFoldRot; // 折りの回転のずらし (度)
uniform float uLightYaw; // 光源の方位 (度)
uniform float uLightElev; // 光源の仰角 (度)。既定 32 が従来の向き
uniform float uShadowFill; // 影の部分へ回り込む光の量 (%)。0 で濃い影
uniform float uGrainAmt; // 紙のざらつき (繊維ムラ) の強さ (%)
uniform float uGrainScale; // ざらつきの細かさ (%)
uniform float uReflect; // 空の映り込み (フレネル反射) の強さ (%)
uniform float uAmbientAmt; // 環境光 (影の底上げ) の量 (%)
uniform float uCreaseDark; // 折り目・凹みの陰の濃さ (%)
uniform float uAoReach; // 陰が届く距離 (%)
uniform float uVignette; // 周辺減光 (%)
uniform float uLensZoom; // 画角 (%)。大きいほど拡大
uniform float uCamAzim; // カメラの公転位置のずらし (度)
uniform float uCamElev; // カメラの高さ角のずらし (度)
uniform float uRoll; // 画面のロール角 (度)
uniform vec3 uLightTint; // 光源に掛ける色
uniform vec3 uFrontTint; // 紙の表側に掛ける色
uniform vec3 uBackSideTint; // 紙の裏側に掛ける色
uniform vec3 uSkyTint; // 映り込む空に掛ける色

vec3 og_Transform(vec3 p){
  const float phi = 1.61803398875;
  // 折りをゆっくり「等速」で動かす(線形)。元の (T±sin(T)) は速度が 0〜2倍に脈打ち、
  // 折りが急加速する瞬間に abs 折りが“パチン”と切り替わってがたついていた。等速なら滑らか。
  float T = time * 0.5;
  float a0 = 0.2*phi*T;
  float a1 = 0.05*phi*phi*T;
  float c0 = cos(a0); vec2 s0 = vec2(1,-1)*sin(a0);
  float c1 = cos(a1); vec2 s1 = vec2(1,-1)*sin(a1);
  // 折りの回転のずらしは a0 に足さず、ループの外で回転を合成する
  // (a0 の式に触れると既定でも丸めが変わり、折りで増幅される。ループ内に足すと毎回の計算が増えて重い)
  if(uFoldRot != 0.0){
    float rr = radians(uFoldRot), sa = sin(a0);
    float cc = c0*cos(rr) - sa*sin(rr);
    sa = sa*cos(rr) + c0*sin(rr);
    c0 = cc; s0 = vec2(1,-1)*sa;
  }
  const int n = 9;
  float o = uSpread / 100.0;
  // 鏡映は折りの前に原点の面で 1 回だけ (ループ内で毎回折ると 1 割ほど重くなる)。
  // Z も足して 3 軸とも折ると、物体が負の側にいる時刻に消える (2 割弱) ので X と Y だけ
  if(uMirrorX > 0.5) p.x = abs(p.x);
  if(uMirrorY > 0.5) p.y = abs(p.y);
  for(int i=0; i<n; i++){
    if(i >= int(uDetail + 0.5)) break;
    p.x = abs(p.x + o) - o;
    p.xy = p.xy*c0 + p.yx*s0;
    p.xz = p.xz*c1 + p.zx*s1;
    o = o*0.75*(uFolds / 100.0);
  }
  return p;
}

float og_DistanceField(vec3 pos){
  float sc = uScale / 100.0;
  float ca = cos(radians(uAngle)), sa = sin(radians(uAngle));
  pos.xz = vec2(ca*pos.x - sa*pos.z, sa*pos.x + ca*pos.z);
  vec3 p = og_Transform(pos / sc);
  // tetrahedra
  p -= og_tetOffset * (uOffset / 100.0);
  float tet = max(max(p.x+p.y+p.z, -p.x-p.y+p.z), max(p.x-p.y-p.z, -p.x+p.y-p.z));
  // 八面体 = 残り 4 面も足す (|x|+|y|+|z|)
  if(uOcta > 0.5) tet = max(tet, max(max(-p.x-p.y-p.z, p.x+p.y-p.z), max(-p.x+p.y+p.z, p.x-p.y+p.z)));
  return (tet/sqrt(3.0) - 0.2*(uThick / 100.0)) * sc;
}

// Material-only begin
// Carry the exact local fold frame; unlike finite differences it stays invertible at creases.
vec3 og_materialPos(vec3 p, out mat3 nm){
  float a = radians(uAngle), c = cos(a), s = sin(a);
  mat3 j = mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c) / (uScale / 100.0);
  p.xz = vec2(c*p.x - s*p.z, s*p.x + c*p.z);
  p /= uScale / 100.0;
  const float phi = 1.61803398875;
  float T = time*0.5;
  float a0 = 0.2*phi*T, a1 = 0.05*phi*phi*T;
  float c0 = cos(a0), c1 = cos(a1);
  vec2 s0 = vec2(1.0, -1.0)*sin(a0), s1 = vec2(1.0, -1.0)*sin(a1);
  if(uFoldRot != 0.0){
    float rr = radians(uFoldRot), sa = sin(a0);
    float cc = c0*cos(rr) - sa*sin(rr);
    sa = sa*cos(rr) + c0*sin(rr);
    c0 = cc; s0 = vec2(1.0, -1.0)*sa;
  }
  mat3 r0 = mat3(c0, s0.y, 0.0, s0.x, c0, 0.0, 0.0, 0.0, 1.0);
  mat3 r1 = mat3(c1, 0.0, s1.y, 0.0, 1.0, 0.0, s1.x, 0.0, c1);
  if(uMirrorX > 0.5){
    mat3 f = mat3(p.x >= 0.0 ? 1.0 : -1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0);
    p.x = abs(p.x); j = f*j;
  }
  if(uMirrorY > 0.5){
    mat3 f = mat3(1.0, 0.0, 0.0, 0.0, p.y >= 0.0 ? 1.0 : -1.0, 0.0, 0.0, 0.0, 1.0);
    p.y = abs(p.y); j = f*j;
  }
  float o = uSpread / 100.0;
  for(int i=0; i<9; i++){
    if(i >= int(uDetail + 0.5)) break;
    mat3 f = mat3(p.x + o >= 0.0 ? 1.0 : -1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0);
    p.x = abs(p.x + o) - o;
    p.xy = p.xy*c0 + p.yx*s0;
    p.xz = p.xz*c1 + p.zx*s1;
    j = r1*r0*f*j;
    o = o*0.75*(uFolds / 100.0);
  }
  nm = transpose(j);
  return p - og_tetOffset * (uOffset / 100.0);
}
// Material-only end
vec3 og_Sky(vec3 ray){
  return mix(vec3(0.8) * uSkyTint, vec3(0.0), exp2(-(1.0/max(ray.y, 0.01))*vec3(0.4, 0.6, 1.0)));
}

vec3 og_Shade(vec3 pos, vec3 ray, vec3 normal, vec3 lightDir, vec3 lightCol, float distance){
  vec3 uv = og_Transform(pos);
  float grain = og_fbm(uv.xy*5.0*(uGrainScale / 100.0));

  vec3 ambient = (uAmbientAmt / 100.0) * mix(vec3(0.54,0.56,0.59), vec3(0.68), (-normal.y*0.5+0.5));   // さらに明るく中立に(白い紙: 影が暗い青にならない)
  float aoRange = distance/(10.0 * (uAoReach / 100.0));
  float occlusion = max(0.0, 1.0 - og_DistanceField(pos + normal*aoRange)/aoRange);
  occlusion = exp2(-2.0 * (uCreaseDark / 100.0)*pow(occlusion, 2.0));
  occlusion *= mix(1.0 - 0.5 * (uGrainAmt / 100.0), 1.0, pow(grain, 0.2));
  ambient *= occlusion;

  float ndotl = max(0.0, dot(normal, lightDir));
  float lightCut = smoothstep(0.0, 0.1, ndotl);
  vec3 light = lightCol*ndotl + ambient;

  float specularity = grain;
  vec3 h = normalize(lightDir - ray);
  float specPower = exp2(1.0 + 1.0*specularity);
  vec3 specular = lightCol*pow(max(0.0, dot(normal, h))*lightCut, specPower)*specPower/32.0;

  vec3 rray = reflect(ray, normal);
  vec3 reflection = og_Sky(rray);
  reflection *= occlusion;
  occlusion = max(0.0, 1.0 - og_DistanceField(pos + rray*aoRange)/(aoRange*dot(rray, normal)));
  occlusion = exp2(-2.0*pow(occlusion, 2.0));
  reflection *= occlusion;

  float fresnel = pow(1.0 + dot(normal, ray), 5.0);
  fresnel = mix(mix(0.0, 0.05, specularity), 0.8, fresnel);
  fresnel = min(fresnel * (uReflect / 100.0), 1.0);

  uv -= og_tetOffset * (uOffset / 100.0);
  vec3 uv2 = uv;
  if(uv2.x + uv2.z < 0.0) uv2.xz = -uv2.zx;
  if(uv2.z < uv2.x) uv2.x = uv2.z;
  float side = uv2.x + uv2.y;

  // 無地の白い折り紙(裏表で僅かな濃淡のみ、印刷模様なし)
  vec3 albedo = mix(vec3(0.97) * uBackSideTint, vec3(1.0) * uFrontTint, step(0.0, side));   // 白い紙(裏表の濃淡を最小に)

  vec3 result = light*albedo;
  result = mix(result, reflection, fresnel);
  result += specular;
  return result;
}

float og_traceStart = 0.1;
float og_traceEnd = 20.0;
float og_Trace(vec3 pos, vec3 ray, int nSteps){
  float t = og_traceStart, h;
  for(int i=0; i<60; i++){
    if(i >= nSteps) break;
    h = og_DistanceField(pos + t*ray);
    if(h < 0.001 || t > og_traceEnd) break;
    t = t + h;
  }
  if(t > og_traceEnd) return 0.0;
  return t;
}

float og_TraceMin(vec3 pos, vec3 ray){
  float Min = og_traceEnd, t = og_traceStart, h;
  for(int i=0; i<60; i++){
    h = og_DistanceField(pos + t*ray);
    Min = min(h, Min);
    if(t > og_traceEnd) break;
    t = t + max(h, 0.1);
  }
  return Min;
}

vec3 og_Normal(vec3 pos, vec3 ray, float distance){
  vec2 d = vec2(-1,1) * 0.5 * distance / resolution.x;
  vec3 p0 = pos+d.xxx, p1 = pos+d.xyy, p2 = pos+d.yxy, p3 = pos+d.yyx;
  float f0 = og_DistanceField(p0), f1 = og_DistanceField(p1);
  float f2 = og_DistanceField(p2), f3 = og_DistanceField(p3);
  vec3 grad = p0*f0 + p1*f1 + p2*f2 + p3*f3 - pos*(f0+f1+f2+f3);
  float gdr = dot(grad, ray);
  grad -= max(0.0, gdr)*ray;
  return normalize(grad);
}

vec3 og_Ray(float zoom, vec2 fragCoord){
  return vec3(fragCoord.xy - resolution.xy*0.5, resolution.x*zoom);
}

vec3 og_Rotate(inout vec3 v, vec2 a){
  vec4 cs = vec4(cos(a.x), sin(a.x), cos(a.y), sin(a.y));
  v.yz = v.yz*cs.x + v.zy*cs.y*vec2(-1,1);
  v.xz = v.xz*cs.z + v.zx*cs.w*vec2(1,-1);
  vec3 p;
  p.xz = vec2(-cs.w, -cs.z)*cs.x;
  p.y = cs.y;
  return p;
}

void og_BarrelDistortion(inout vec3 ray, float degree){
  ray.z /= degree;
  ray.z = (ray.z*ray.z - dot(ray.xy, ray.xy));
  ray.z = degree*sqrt(ray.z);
}

vec3 og_LensFlare(vec3 ray, vec3 light, float lightVisible, float sky, vec2 fragCoord){
  vec2 dirtuv = fragCoord.xy/resolution.x;
  float dirt = 1.0 - og_fbm(dirtuv*4.0);
  float l = (dot(light, ray)*0.5 + 0.5);
  return (((pow(l,30.0)+0.1)*dirt*0.1 + 1.0*pow(l,200.0))*lightVisible + sky*1.0*pow(l,5000.0))*vec3(1.05,1.0,0.95);
}

vec3 bg_origami(vec2 fc){
  vec2 I = (fc - resolution*0.5) / max(bgZoom, 0.001) + resolution*0.5 + bgCamPx;

  // カメラ空間レイ(バレル歪み込み)。zoom を上げて折り紙で画面を満たす(中心ズレを目立たなくする)
  if(uRoll != 0.0){
    float rl = radians(uRoll);
    vec2 Ic = I - resolution * 0.5;
    I = resolution * 0.5 + mat2(cos(rl), sin(rl), -sin(rl), cos(rl)) * Ic;
  }
  vec3 cray = og_Ray(4.5 * (uLensZoom / 100.0), I);
  og_BarrelDistortion(cray, 0.5);
  cray = normalize(cray);
  vec3 localRay = cray;

  // ランダムな軌道で原点を周回(無理数比のサインを重ねて疑似ランダム化)。距離もゆらがせる。
  float T = time;
  float az = T*0.12 + sin(T*0.047)*1.10 + sin(T*0.0193)*0.70;
  float el = -0.20 + sin(T*0.031)*0.55 + sin(T*0.017)*0.35;
  if(uCamAzim != 0.0) az += radians(uCamAzim);
  if(uCamElev != 0.0) el += radians(uCamElev);
  vec2 ang = vec2(el, az);
  vec3 d = vec3(0.0, 0.0, 1.0);
  vec3 camDir = og_Rotate(d, ang);
  float dist = 7.0 + 2.0*sin(T*0.026);
  vec3 pos = dist * camDir;
  // 折り幅・ずらし・全体の大きさを上げると物体がカメラを飲み込むことがある (中から見ると法線が壊れて真っ黒)。
  // カメラが中か、レイの開始点 (og_traceStart) より表面に近いときだけ外側へ押し出す。
  // 既定の設定ではカメラと表面の距離は 0.28 以上なので何もしない。
  // 上限は uniform 依存にする (定数だと ANGLE が距離関数ごと 16 回展開して重くなる)
  for(int k=0; k<int(min(uSteps, 16.0)); k++){
    float dc = og_DistanceField(pos);
    if(dc >= 0.15) break;
    pos += camDir * max(0.2 - dc, 0.5);
  }

  // 注視点は原点固定(塊を無理に追わない=ガタつき防止)。ズームで画面を満たすため中心ズレは目立たない。
  vec3 target = vec3(0.0);

  // lookAt 基底でカメラ空間レイをワールドへ(上方向は y 固定でロールを安定化)
  vec3 fwd = normalize(target - pos);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 upv = cross(fwd, right);
  vec3 ray = normalize(cray.x*right + cray.y*upv + cray.z*fwd);

  vec3 col;
  vec3 lightDir = normalize(vec3(3,2,-1));
  if(uLightElev != 32.0 || uLightYaw != 0.0){
    float lyaw = radians(uLightYaw) + atan(3.0, -1.0);
    float lel = radians(uLightElev);
    lightDir = vec3(cos(lel) * sin(lyaw), sin(lel), cos(lel) * cos(lyaw));
  }

  float t = og_Trace(pos, ray, int(uSteps + 0.5));
  if(t > 0.0){
    vec3 p = pos + ray*t;
    float s = og_Trace(p, lightDir, 60);          // shadow
    vec3 n = og_Normal(p, ray, t);
    vec3 lcol = (s>0.0)?vec3(0):vec3(1.1,1.0,0.9) * uLightTint;
    if(s > 0.0 && uShadowFill != 0.0) lcol = vec3(1.1,1.0,0.9) * uLightTint * (uShadowFill / 100.0) * 0.7;
    col = og_Shade(p, ray, n, lightDir, lcol, t);
    // Material-only begin
    if(uMat > 0.0 && uMatAmt > 0.0){
      mat3 nm;
      vec3 lp = og_materialPos(p, nm);
      col = vjMaterial(col, lp, n, -ray, normalize(inverse(nm)*n), nm);
    }
    // Material-only end
    float f = 1000.0;
    col = mix(vec3(0.8), col, exp2(-t*vec3(0.4,0.6,1.0)/f));
  } else {
    col = vec3(0.0);                          // 背景は黒 (entrypoint が uBgColor で塗る)
  }
  bgAlpha = (t > 0.0) ? 1.0 : 0.0;            // 折り紙=不透明 / 空=透明
  { float ogR = 2.5 * (uScale / 100.0); vjDepth = (t > 0.0) ? clamp(1.0 - (t - (length(pos) - ogR)) / (2.0 * ogR), 0.0, 1.0) : 0.0; }   // 深度 (手前 1 → 奥・空 0)

  // レンズフレア
  float sun = og_TraceMin(pos, lightDir);
  col += og_LensFlare(ray, lightDir, smoothstep(-0.04, 0.1, sun), step(t, 0.0), I);
  // ビネット
  col *= smoothstep(0.5, 0.0, dot(localRay.xy, localRay.xy));
  if(uVignette != 0.0){
    vec2 vq = fc / resolution.xy - 0.5;
    col *= 1.0 - (uVignette / 100.0) * smoothstep(0.25, 0.8, length(vq));
  }
  // 明部圧縮(ブルーム代替)
  vec3 c = (col - 1.0);
  c = sqrt(c*c + 0.05);
  col = mix(col, 1.0 - c, 0.48);

  return pow(col, vec3(1.0/(2.2 * (uContrast / 100.0))));
}
