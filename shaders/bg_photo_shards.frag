// =====================================================
// bg_photo_shards — Photo Shards
//   写真を多角形 (三角・歪んだ四角・細長い刃) に切り取った破片が、回りながら宙を舞う。
//   破片は奥から手前へ数層 (uPsLayers) のジッターグリッドに 1 枚ずつ置き、画素ごとに近傍 3×3 の升だけを見る。
//   層ごとに流れる速さが違い (視差)、手前の層ほど大きい。ピントの合う層から離れるほど縁と絵がぼける (uPsDof)。
//   1 枚ごとに画面内の回転 (spin) と、面内の軸まわりの宙返り (tilt) を持ち、宙返りで細く潰れて裏返る。
//   裏面には写真の別の所が写る。面の向きで明るさが変わり、光源に向いた瞬間に白く光る (uPsGloss)。
//   絵: iChannel0〜3 の写真 (shaders/manifest.json の ch で images/photo/ の 4 枚を束ねる) から破片ごとに
//       1 枚を選び、ランダムな位置を切り抜く。写真が読めない配信では、白・黒・青のなめらかな反射の絵を手続きで作る。
//   反り (uPsBend): 破片の縁が弓なりに曲がり、法線も長手方向に傾く。金属 (uPsMetal): 法線で引く写り込みとヘアライン。
//   差し色: 一部の破片は写真の代わりに平塗りの色 (uPsAccentColor、既定は赤)・黒・白になる。
//   拍: 拍ごとに宙返りが一段進み、音 (iAudio) で破片が少し大きくなる (uPsKick)。
//   背景は黒で返し bgAlpha = 破片のカバレッジ。背景色 uBgColor の既定は白 (@bgdefault)。深度 vjDepth は手前の層ほど 1。
//   bgZoom / bgCamPx でズームとパン。ヘルパは ps_ で名前空間化。
// =====================================================

// @bgdefault #ffffff
// @group Flight
// @param uPsSpeed   0..300    = 100.0 @desc 破片が流れる速さ (%)。0 で流れが止まる
// @param uPsWind    -180..180 = 25.0  @desc 流れる向き (度)
// @param uPsTumble  0..300    = 100.0 @desc 破片の回転・宙返りの速さ (%)。0 で向きが止まる
// @param uPsTumbleVar 0..200  = 100.0 @desc 宙返りの速さの破片ごとのばらつき (%)。0 で全部同じ速さ
// @param uPsDrift   0..200    = 100.0 @desc 破片ごとの漂いの量 (%)
// @param uPsKick    0..200    = 60.0  @desc 拍で宙返りが進む量と、音で破片がふくらむ量 (%)

// @group Shards
// @param uPsLayers  1..6      = 5.0   @desc 奥から手前へ重ねる層の数。多いほど密で重い
// @param uPsScale   40..250   = 100.0 @desc 破片の大きさ (%)
// @param uPsSizeVar 0..150    = 100.0 @desc 大きさのばらつき (%)。0 で全部同じ大きさ、上げるほど小さな破片が混ざる
// @param uPsDensity 10..100   = 80.0  @desc 升ごとに破片が置かれる割合 (%)
// @param uPsSliver  0..100    = 60.0  @desc 細長い刃の破片の割合と細さ (%)。0 で三角と四角だけ
// @param uPsBend    0..200    = 100.0 @desc 破片の反り (%)。縁が弓なりに曲がり、面の光り方が場所で変わる。0 で平ら
// @param uPsDof     0..200    = 100.0 @desc 手前と奥の破片のぼけ (%)。0 で全部くっきり
// @param uPsSeed    0..100    = 0.0   @desc 乱数の種。値を変えると別の配置になる

// @group Surface
// @param uPsPhoto   0..100    = 100.0 @desc 写真の量 (%)。0 で手続きの反射の絵だけ
// @param uPsCrop    20..300   = 100.0 @desc 破片に写る写真の範囲 (%)。上げると広く写る
// @param uPsSmear   0..200    = 100.0 @desc 絵が破片の長手方向へ流れるブレの量 (%)
// @param uPsGloss   0..200    = 100.0 @desc 面の向きによる明暗と白い光り (%)
// @param uPsBrightVar 0..100  = 0.0   @desc 明るさの破片ごとのばらつき (%)。0 で従来どおり
// @param uPsMetal   0..100    = 60.0  @desc 金属の質感 (%)。周りの写り込みとヘアラインの筋が乗る。0 で写真そのまま
// @param uPsAccent  0..100    = 12.0  @desc 平塗りの差し色になる破片の割合 (%)
// @param uPsAccentColor color = #ff1418 @desc 差し色
// @param uPsEdge    0..200    = 100.0 @desc 破片の縁に出る青緑の線 (%)
uniform float uPsSpeed;
uniform float uPsWind;
uniform float uPsTumble;
uniform float uPsTumbleVar;
uniform float uPsDrift;
uniform float uPsKick;
uniform float uPsLayers;
uniform float uPsScale;
uniform float uPsSizeVar;
uniform float uPsDensity;
uniform float uPsSliver;
uniform float uPsBend;
uniform float uPsDof;
uniform float uPsSeed;
uniform float uPsPhoto;
uniform float uPsCrop;
uniform float uPsSmear;
uniform float uPsGloss;
uniform float uPsBrightVar;
uniform float uPsMetal;
uniform float uPsAccent;
uniform vec3  uPsAccentColor;
uniform float uPsEdge;

const float PS_TAU = 6.28318530718;

vec4 ps_h4(vec2 p, float s){
  vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099) + s * 0.1373);
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}

mat2 ps_rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// 単位円に内接する凸多角形 (三角 / 四角) の符号付き距離 (内側が負)
float ps_poly(vec2 p, vec4 hv, float tri){
  float n = (tri > 0.5) ? 3.0 : 4.0;
  vec4 a = (vec4(0.0, 1.0, 2.0, 3.0) + (hv - 0.5) * 0.8) / n * PS_TAU;
  vec2 v0 = vec2(cos(a.x), sin(a.x));
  vec2 v1 = vec2(cos(a.y), sin(a.y));
  vec2 v2 = vec2(cos(a.z), sin(a.z));
  vec2 v3 = (tri > 0.5) ? v0 : vec2(cos(a.w), sin(a.w));
  vec2 e = v1 - v0;
  float sd = dot(p - v0, normalize(vec2(e.y, -e.x)));
  e = v2 - v1;
  sd = max(sd, dot(p - v1, normalize(vec2(e.y, -e.x))));
  e = v3 - v2;
  sd = max(sd, dot(p - v2, normalize(vec2(e.y, -e.x))));
  if(tri < 0.5){
    e = v0 - v3;
    sd = max(sd, dot(p - v3, normalize(vec2(e.y, -e.x))));
  }
  return sd;
}

// 手続きの絵: 白・黒・青のなめらかな反射
vec3 ps_proc(vec2 uv, float s){
  float a = sin(uv.x * 4.0 + 2.0 * sin(uv.y * 3.0 + s * PS_TAU));
  float b = sin(uv.y * 5.0 - 1.5 * sin(uv.x * 2.0 + s * 9.0));
  float l = smoothstep(-0.6, 0.6, a * b + 0.3 * a);
  vec3 c = mix(vec3(0.02, 0.03, 0.08), vec3(0.95, 0.97, 1.0), l);
  c = mix(c, vec3(0.10, 0.25, 0.70), smoothstep(0.3, 0.9, b) * 0.35 * (1.0 - l));
  float st = smoothstep(0.90, 1.0, sin(uv.x * 17.0 + s * 30.0) * 0.5 + 0.5) * step(0.7, s);
  return mix(c, vec3(1.0, 0.10, 0.50), st * 0.8);
}

vec3 ps_tex(int k, vec2 uv, float lod){
  uv = abs(fract(uv * 0.5) * 2.0 - 1.0);
  if(k == 1) return textureLod(iChannel1, uv, lod).rgb;
  if(k == 2) return textureLod(iChannel2, uv, lod).rgb;
  if(k == 3) return textureLod(iChannel3, uv, lod).rgb;
  return textureLod(iChannel0, uv, lod).rgb;
}

// 破片 1 枚の色。pl = 破片の面上の座標 (升の単位)、sdpx = 縁までの距離 (px、内側が負)
vec3 ps_shade(vec2 id, float ls, vec2 pl, float sdpx, float ct, float spin, float bd, float pxCell, float blur){
  vec4 h3 = ps_h4(id + 13.7, ls + 5.0);
  float back = step(ct, 0.0);
  vec3 col;
  float acc = uPsAccent * 0.01;
  float flat_ = 0.0;
  if(h3.x < acc){
    col = uPsAccentColor * (0.82 + 0.3 * pl.y);
    flat_ = 1.0;
  }else if(h3.x < acc + (1.0 - acc) * 0.10){
    col = vec3(0.02, 0.02, 0.04);
  }else if(h3.x < acc + (1.0 - acc) * 0.17){
    col = vec3(0.96);
  }else{
    vec2 base = h3.yz + back * 0.37;
    float crop = uPsCrop * 0.006;
    vec2 d = pl * crop;
    vec2 sm = vec2(uPsSmear * 0.0004 * (1.0 + blur * 0.08), 0.0);
    int k = int(h3.w * 4.0);
    if(iChannelResolution[k].x < 2.0) k = 0;
    vec2 ts = iChannelResolution[k].xy;
    vec3 pr = (ps_proc(base * 3.0 + d * 4.0 - sm * 20.0, h3.w) + ps_proc(base * 3.0 + d * 4.0 + sm * 20.0, h3.w)) * 0.5;
    if(ts.x >= 2.0 && uPsPhoto > 0.0){
      vec2 asp = vec2(ts.y / ts.x, 1.0);
      vec2 uv = base + d * asp;
      float lod = log2(max(crop * ts.y / max(pxCell, 1.0), 1.0)) + log2(1.0 + blur * 0.5);
      vec3 ph = ps_tex(k, uv, lod) * 0.5;
      if(uPsSmear > 0.0){
        ph = ph * 0.8 + (ps_tex(k, uv - sm * asp, lod) + ps_tex(k, uv + sm * asp, lod)) * 0.3;
      }else ph *= 2.0;
      col = mix(pr, ph, uPsPhoto * 0.01);
    }else col = pr;
  }
  // 面の向き: 法線 = (軸に直交する向き × sin, cos)
  float g = uPsGloss * 0.01;
  float st = sqrt(max(1.0 - ct * ct, 0.0));
  vec2 ax = ps_rot(spin) * vec2(0.0, 1.0);
  vec3 n = vec3(ax * st * (h3.y > 0.5 ? 1.0 : -1.0), abs(ct));
  // 反り: 面の長手方向に法線を傾ける (光りが帯になって面を走る)
  if(bd != 0.0) n = normalize(n + vec3(ps_rot(spin) * vec2(1.0, 0.0) * bd * pl.x * 5.0, 0.0));
  // 金属: 法線で引く周りの写り込み (白・黒・青の帯) とヘアライン
  float mt = uPsMetal * 0.01 * (1.0 - 0.7 * flat_);
  if(mt > 0.0){
    vec3 rf = reflect(vec3(0.0, 0.0, -1.0), n);
    vec3 env = ps_proc(rf.xy * 1.6 + h3.yz * 4.0 + pl * 0.25, h3.z * 0.6);
    float hl = 0.5 + 0.5 * sin(pl.y * 260.0 + 3.0 * sin(pl.y * 41.0 + h3.w * 9.0));
    env *= 0.86 + 0.28 * hl;
    col = mix(col, col * (0.35 + 1.5 * env) + env * 0.22, mt);
  }
  vec3 lt = normalize(vec3(0.35, 0.55, 0.76));
  float dif = max(dot(n, lt), 0.0);
  float spec = pow(max(dot(n, normalize(lt + vec3(0.0, 0.0, 1.0))), 0.0), 40.0);
  col *= mix(1.0, 0.45 + 0.75 * dif + 0.18 * pl.y, g * (1.0 - 0.5 * flat_));
  col += g * spec * 0.9 * (1.0 - 0.6 * flat_);
  if(uPsBrightVar > 0.0) col *= 1.0 + (ps_h4(id + 29.1, ls + 7.0).x - 0.5) * 1.6 * uPsBrightVar * 0.01;   // 明るさのばらつき
  // 縁の青緑の線
  float ed = smoothstep(-2.5 - blur * 0.5, 0.0, sdpx) * uPsEdge * 0.007;
  col = mix(col, vec3(0.04, 0.30, 0.55) + 0.25 * h3.z, clamp(ed, 0.0, 1.0));
  return clamp(col, 0.0, 1.0);
}

vec3 bg_photo_shards(vec2 fc){
  float b = getBeat();
  float zm = max(bgZoom, 0.001);
  vec2 q = ((fc - 0.5 * resolution) / zm + bgCamPx) / resolution.y;
  float pxU = resolution.y * zm;

  float kick = uPsKick * 0.01;
  float tum = time * uPsTumble * 0.01;
  if(!isFree() && kick > 0.0){
    float fb = fract(max(b, 0.0));
    float ez = 1.0 - (1.0 - fb) * (1.0 - fb) * (1.0 - fb) * (1.0 - fb);
    tum += kick * (floor(max(b, 0.0)) + ez) * 0.6;
  }
  float swell = 1.0 + 0.18 * kick * clamp(iAudio, 0.0, 1.0);
  float wa = radians(uPsWind);
  vec2 wind = vec2(cos(wa), sin(wa)) * time * uPsSpeed * 0.01;
  float dens = uPsDensity * 0.01;
  float sliv = uPsSliver * 0.01;
  float drift = uPsDrift * 0.01;
  float sc = uPsScale * 0.01;
  float dof = uPsDof * 0.01 * resolution.y / 1080.0;

  int nL = int(clamp(uPsLayers, 1.0, 6.0) + 0.5);
  vec3 col = vec3(0.0);
  float T = 1.0;
  float dep = 0.0;
  for(int L = 0; L < nL; L++){
    // 手前の層から順に (L = 0 が最前面)
    float f = 1.0 - (float(L) + 0.5) / float(nL);
    float ls = float(nL - 1 - L) * 17.0 + uPsSeed * 3.1;
    float cs = mix(0.20, 0.80, f * f) * sc;
    vec2 gp = (q + wind * mix(0.03, 0.26, f) + ls * 0.731) / cs;
    vec2 ci = floor(gp);
    vec2 cf = gp - ci;
    float pxCell = cs * pxU;
    float blur = dof * pow(abs(f - 0.5) * 2.0, 1.6) * 16.0;

    vec4 A1 = vec4(0.0), B1 = vec4(0.0), A2 = vec4(0.0), B2 = vec4(0.0);
    vec2 I1 = vec2(0.0), I2 = vec2(0.0);
    float p1 = -1.0, p2 = -1.0;
    for(int j = -1; j <= 1; j++){
      for(int i = -1; i <= 1; i++){
        vec2 o = vec2(float(i), float(j));
        vec2 id = ci + o;
        vec4 h = ps_h4(id, ls);
        if(h.x > dens) continue;
        vec4 h2 = ps_h4(id + 71.3, ls + 2.0);
        vec2 ctr = o + 0.5 + (h.yz - 0.5) * 0.6
                 + 0.12 * drift * vec2(sin(time * (0.3 + h2.x) + h.w * PS_TAU), cos(time * (0.25 + h2.y) + h.z * PS_TAU));
        float spin = h2.x * PS_TAU + tum * (h2.y - 0.5) * 0.7;
        float tilt = h2.z * PS_TAU + tum * (0.8 + (h2.w - 0.5) * 0.9 * uPsTumbleVar * 0.01);   // 100% = 従来 (0.35〜1.25)
        float ct = cos(tilt);
        float fs = (ct < 0.0 ? -1.0 : 1.0) * max(abs(ct), 0.07);
        vec2 p = ps_rot(-spin) * (cf - ctr);
        p.y /= fs;
        float r = mix(max(1.0 - 0.65 * uPsSizeVar * 0.01, 0.06), 1.0, h.w) * swell;   // 100% = 従来 (0.35〜1.0)
        float isSl = step(fract(h2.w * 7.31), sliv * 0.75);
        float ay = mix(1.0, mix(0.5, 0.12, sliv), isSl);
        vec2 lp = p / (r * vec2(1.0, ay));
        float bd = uPsBend * 0.01 * (h.z - 0.5) * 0.8;
        lp.y += bd * (lp.x * lp.x - 0.35);
        if(dot(lp, lp) > 2.2) continue;
        float sd = ps_poly(lp, ps_h4(id + 3.3, ls + 9.0), step(h2.y, 0.55));
        float sdpx = sd * r * ay * abs(fs) * pxCell;
        float w = 0.75 + blur;
        float a = smoothstep(w, -w, sdpx);
        if(a < 0.003) continue;
        float pr = fract(h.x * 91.7 + h.y * 13.1);
        vec4 An = vec4(p * vec2(1.0, 1.0), a, sdpx);
        vec4 Bn = vec4(ct, spin, bd, 0.0);
        if(pr > p1){
          p2 = p1; A2 = A1; B2 = B1; I2 = I1;
          p1 = pr; A1 = An; B1 = Bn; I1 = id;
        }else if(pr > p2){
          p2 = pr; A2 = An; B2 = Bn; I2 = id;
        }
      }
    }
    if(p1 < 0.0) continue;
    vec3 c1 = ps_shade(I1, ls, A1.xy, A1.w, B1.x, B1.y, B1.z, pxCell, blur);
    float aL = A1.z;
    vec3 cL = c1 * A1.z;
    if(p2 >= 0.0 && A1.z < 0.995){
      vec3 c2 = ps_shade(I2, ls, A2.xy, A2.w, B2.x, B2.y, B2.z, pxCell, blur);
      cL += c2 * A2.z * (1.0 - A1.z);
      aL += A2.z * (1.0 - A1.z);
    }
    col += T * cL;
    dep += T * aL * mix(0.25, 1.0, f);
    T *= 1.0 - aL;
    if(T < 0.01) break;
  }
  bgAlpha = 1.0 - T;
  vjDepth = dep;
  return col;
}
