// =====================================================
// bg_particle_spectrum — Particle Spectrum
//   粒子でできたスペクトラムアナライザ。地面はなく中空に浮かぶ。無音のときは水平に敷いた薄い
//   じゅうたん (板)。音量 (ps_lv) が上がるほど板が厚く背の高い雲の塊に膨らみ、上面はスペクトル
//   (横 = 周波数、左が低音、対数。奥ほど周波数方向にぼかす) の形に盛り上がる。
//   空間そのものを入れ子の正弦波 3 段で歪ませ (domain warp)、塊を折り返し・巻き・張り出させる。
//   歪み・表面のふくらみ・飛び散り・流れの速さはどれも音量で強まり、拍でも進む。
//   カメラは塊の中心のまわりを公転する。
//   描き方: 空間を立方体の升に切り、升ごとに 1 粒を置く (位置・大きさ・有無は乱数)。
//   レイは先に板の密度を見ながら板の手前まで粗く進め (空の部分を飛ばす)、そこから 3D DDA で升を
//   1 つずつ辿り、塊の中にある粒だけを手前から重ねる。不透明になったら打ち切る。
//   陰影 = 上面の法線 (下半分は下向き) による拡散光 + 塊の表面からの深さによる遮蔽 (奥の粒ほど暗い)。
//   背景は透過 (bgAlpha = 粒の被覆)。
// =====================================================

// @material

// @param uHeight 0..250 = 100 @desc 音量に対する山の高さ (%)
// @param uThick 20..300 = 100 @desc じゅうたんの厚み (%)
// @param uSmooth 0..300 = 100 @desc スペクトルのなめらかさ (%)。上げると山がなだらか
// @param uBackBlur 0..300 = 100 @desc 奥ほど山をなだらかにする量 (%)
// @param uFluff 0..250 = 100 @desc 板の表面のふくらみ・うねり (%)。音量でさらに強まる
// @param uWarp 0..250 = 100 @desc 板全体の大きなうねり・折れ (%)。音量でさらに強まる
// @param uKick 0..200 = 60 @desc beat モードで拍ごとにうねりを膨らませる量 (%)
// @param uFlow 0..300 = 100 @desc うねりの流れる速さ (%)
// @param uSpray 0..250 = 100 @desc 板の外へ飛び散る粒の量 (%)
// @param uDensity 40..200 = 100 @desc 粒の細かさ (%)。上げると粒が小さく密になり重くなる
// @param uSize 30..100 = 55 @desc 粒の大きさ (升に対する %)
// @param uFill 20..100 = 80 @desc 升に粒がある割合 (%)
// @param uDepthZ 20..200 = 100 @desc じゅうたんの奥行き (%)
// @param uWidth 50..150 = 100 @desc じゅうたんの横幅 (%)
// @param uScaleY 25..400 = 100 @desc 塊全体の縦の倍率 (%)。上げると縦長、下げると平たい
// @param uSteps 40..220 = 100 @desc 粒をたどる最大の升の数。下げると軽いが奥が透ける
// @param uShadow 0..200 = 100 @desc 奥の粒を暗くする量 (%)
// @param uLightAz -180..180 = -40 @desc 光源の方位 (度)
// @param uLightEl 10..90 = 55 @desc 光源の高さ (度)
// @param uCamYaw -180..180 = -18 @desc カメラの水平の向き (度)。公転の起点
// @param uOrbit -60..60 = 10 @desc カメラが板のまわりを公転する速さ (度/秒)。負で逆回り
// @param uCamElev -10..70 = 22 @desc カメラの見下ろす角度 (度)
// @param uCamDist 60..200 = 100 @desc カメラまでの距離 (%)。小さいと寄り
// @param uColor color = #ecebf4 @desc 粒の色
// @param uShadeColor color = #2a2c3a @desc 陰の色
uniform float uHeight;    // 音量に対する山の高さ (%)
uniform float uThick;     // じゅうたんの厚み (%)
uniform float uSmooth;    // スペクトルのなめらかさ (%)
uniform float uBackBlur;  // 奥ほど山をなだらかにする量 (%)
uniform float uFluff;     // 表面のふくらみ・うねり (%)
uniform float uWarp;      // 板全体の大きなうねり・折れ (%)
uniform float uKick;      // 拍ごとのうねりの膨らみ (%)
uniform float uFlow;      // うねりの流れる速さ (%)
uniform float uSpray;     // 飛び散る粒の量 (%)
uniform float uDensity;   // 粒の細かさ (%)
uniform float uSize;      // 粒の大きさ (%)
uniform float uFill;      // 升に粒がある割合 (%)
uniform float uDepthZ;    // じゅうたんの奥行き (%)
uniform float uWidth;     // じゅうたんの横幅 (%)
uniform float uScaleY;    // 塊全体の縦の倍率 (%)
uniform float uSteps;     // 最大の升の数
uniform float uShadow;    // 奥の粒を暗くする量 (%)
uniform float uLightAz;   // 光源の方位 (度)
uniform float uLightEl;   // 光源の高さ (度)
uniform float uCamYaw;    // カメラの水平の向き (度)
uniform float uOrbit;     // 公転の速さ (度/秒)
uniform float uCamElev;   // カメラの見下ろす角度 (度)
uniform float uCamDist;   // カメラまでの距離 (%)
uniform vec3 uColor;      // 粒の色
uniform vec3 uShadeColor; // 陰の色

const float PS_BASE = -0.3;    // 無音のときの板の中心の高さ
float ps_lv;     // 音量 0..1 (iAudio とスペクトルの平均の大きい方)
float ps_botY;   // 塊の底の高さ
float ps_W;      // 板の半幅
float ps_D;      // 板の半奥行き
float ps_T;      // 板の半分の厚み (音量で厚くなる)
float ps_fl;     // 表面のふくらみの強さ (音量で強まる)
float ps_wa;     // 大きなうねりの強さ (音量で強まる)
float ps_flowT;  // うねりの時間
float ps_sy;     // 塊全体の縦の倍率 (PS_BASE を中心に伸び縮み)
float ps_rel;    // ps_density が見た点の、塊の中での高さ (0 = 底, 1 = 上面。歪ませた後の座標)

float ps_hash1(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
vec3 ps_hash3(vec3 p){
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453);
}
float ps_noise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ps_hash1(i), ps_hash1(i + vec3(1,0,0)), f.x),
                 mix(ps_hash1(i + vec3(0,1,0)), ps_hash1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(ps_hash1(i + vec3(0,0,1)), ps_hash1(i + vec3(1,0,1)), f.x),
                 mix(ps_hash1(i + vec3(0,1,1)), ps_hash1(i + vec3(1,1,1)), f.x), f.y), f.z);
}

// 周波数 f (0..1、対数) のスペクトル。w = 周波数方向のぼかし幅 (f 単位)。3 タップ。
float ps_fft(float f){
  float bin = 1.5 * pow(200.0, clamp(f, 0.0, 1.0));   // 1.5 .. 300 bin
  return texture(uFFT, vec2((bin + 0.5) / 512.0, 0.25)).r;
}
float ps_spec(float f, float w){
  return (ps_fft(f - w * 1.5) + 2.0 * ps_fft(f) + ps_fft(f + w * 1.5)) * 0.25;
}

// 塊の上面の高さ (x, z) = スペクトルの形
float ps_top(vec2 xz){
  float zn = clamp(xz.y / ps_D, -1.0, 1.0);           // -1 = 手前, 1 = 奥
  float back = zn * 0.5 + 0.5;
  float f = clamp(xz.x / ps_W * 0.5 + 0.5, 0.0, 1.0);
  float w = (0.012 + 0.03 * back * (uBackBlur / 100.0)) * (uSmooth / 100.0) + 0.002;
  f += (ps_noise(vec3(xz * 2.2, ps_flowT * 0.5)) - 0.5) * 0.06 * (uFluff / 100.0);
  float s = ps_spec(f, w);
  s = pow(s, 1.4) * (1.0 - 0.35 * back);
  return PS_BASE + ps_T + 1.0 * s * (uHeight / 100.0);
}

// 塊の内側ほど正。top には上面の高さを返す。
float ps_density(vec3 p, out float top){
  // 空間を大きく歪ませる → 塊が折れ・張り出し・巻く (入れ子の正弦波 3 段。ノイズより軽い)
  float T = ps_flowT;
  p.y = PS_BASE + (p.y - PS_BASE) / ps_sy;
  p += ps_wa * 0.17 * vec3(sin(p.z * 1.9 + T * 0.7 + sin(p.y * 2.3 - T * 0.5)),
                          sin(p.x * 1.6 - T * 0.6 + sin(p.z * 2.1 + T * 0.4)),
                          sin(p.y * 2.2 + T * 0.5 + sin(p.x * 1.7 + T * 0.3)));
  p += ps_wa * 0.13 * sin(p.zxy * 3.7 + vec3(T * 0.9, -T * 0.8, T * 0.7));
  p += ps_wa * 0.08 * sin(p.yzx * 7.9 + vec3(-T * 1.7, T * 1.5, T * 1.9));
  top = ps_top(p.xz);
  ps_rel = (p.y - ps_botY) / max(top - ps_botY, 1e-3);
  float fl = ps_fl;
  // 細かい渦・盛り上がり (3 段)。窪みは下の遮蔽で暗くなる
  vec3 q = p * 3.2 + vec3(0.0, -ps_flowT * 1.1, ps_flowT * 0.6);
  float n = ps_noise(q) * 0.55 + ps_noise(q * 2.3 + 7.1) * 0.3 + ps_noise(q * 5.1 - 3.7) * 0.15;
  float d = min(top - p.y, p.y - ps_botY) + (n - 0.5) * 0.34 * fl;
  // 横・奥の縁をノイズで崩す
  float ex = abs(p.x) - ps_W + (n - 0.5) * 0.25 * fl;
  float ez = abs(p.z) - ps_D + (n - 0.5) * 0.25 * fl;
  d = min(d, -ex * 0.8);
  d = min(d, -ez * 0.8);
  return d;
}

vec3 bg_particle_spectrum(vec2 fc){
  vec2 I = (fc - resolution * 0.5) / max(bgZoom, 0.001) + resolution * 0.5 + bgCamPx;
  vec2 uv = (2.0 * I - resolution.xy) / resolution.y;

  ps_W = 1.55 * (uWidth / 100.0);
  ps_sy = uScaleY / 100.0;
  ps_D = 0.55 * (uDepthZ / 100.0);
  // 音量 = iAudio (アタックで整形) とスペクトルの平均 (持続する音) の大きい方
  float avg = 0.0;
  for(int k = 0; k < 6; k++) avg += ps_fft(0.05 + float(k) * 0.15);
  ps_lv = clamp(max(iAudio, avg / 6.0 * 1.8), 0.0, 1.0);
  // 拍を参照する (getBeat) ので、beat モードでも時刻が拍ごとに飛ばない (公転カメラが瞬間移動しない)
  float bt = getBeat();
  ps_flowT = (time * 1.5 + bt * 0.25) * (uFlow / 100.0);   // 拍でも流れが進む
  ps_T = 0.09 * (uThick / 100.0) * (1.0 + 3.5 * ps_lv);    // 音が鳴るほど厚い塊に
  ps_botY = PS_BASE - ps_T - 0.1 * ps_lv;
  ps_fl = (uFluff / 100.0) * (0.25 + 1.3 * ps_lv);         // 大きい音ほど表面が膨らむ
  ps_wa = 1.1 * (uWarp / 100.0) * (0.04 + 1.3 * ps_lv);    // 無音ではほぼ平ら、大きい音ほど激しくうねる
  if(!isFree()) ps_wa *= 1.0 + 0.5 * (uKick / 100.0) * pow(1.0 - fract(bt), 2.0);

  // カメラ (板の中心のまわりを公転する斜め見下ろし。高さもゆっくり上下)
  float yaw = radians(uCamYaw) + radians(uOrbit) * time;
  float el = radians(uCamElev) + 0.07 * sin(time * 0.13);
  float sy = sin(yaw);
  float dist = 3.8 * (uCamDist / 100.0) * (1.0 + 0.3 * sy * sy);   // 板の長辺が手前を向く (真横から見る) ときは少し引く
  vec3 ta = vec3(0.0, -0.05, 0.0);
  vec3 ro = ta + dist * vec3(sin(yaw) * cos(el), sin(el), -cos(yaw) * cos(el));
  vec3 cw = normalize(ta - ro);
  vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));
  vec3 cv = cross(cu, cw);
  vec3 rd = normalize(uv.x * cu + uv.y * cv + 2.0 * cw);

  bgAlpha = 0.0;
  vec3 col = vec3(0.0);

  // 外接箱との交差
  float fl = ps_fl;
  float wpad = 0.38 * ps_wa;   // 歪みで動く最大の距離 (0.17 + 0.13 + 0.08)
  float pad = ps_T + 0.2 * fl + 0.06 + 0.12 * (uSpray / 100.0) + wpad;
  float topMax = PS_BASE + ps_T + 1.0 * (uHeight / 100.0) + pad;
  vec3 bmin = vec3(-ps_W - 0.15 * fl - wpad, PS_BASE + (ps_botY - pad - PS_BASE) * ps_sy, -ps_D - 0.15 * fl - wpad);
  vec3 bmax = vec3( ps_W + 0.15 * fl + wpad, PS_BASE + (topMax - PS_BASE) * ps_sy,          ps_D + 0.15 * fl + wpad);
  vec3 ird = 1.0 / (rd + sign(rd) * 1e-6 + vec3(1e-7));
  vec3 t0 = (bmin - ro) * ird, t1 = (bmax - ro) * ird;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float tIn = max(max(tn.x, tn.y), max(tn.z, 0.0));
  float tOut = min(min(tf.x, tf.y), tf.z);
  if(tIn >= tOut) return col;

  // 空の部分を飛ばす: 板の外 (密度が負) にいる間は、外れ具合に応じて粗く進む
  float sprayH = (0.02 + 0.1 * ps_lv) * (uSpray / 100.0) + 0.015;   // 大きい音ほど遠くまで飛び散る
  float t = tIn;
  for(int i = 0; i < 64; i++){
    float top0;
    float d = ps_density(ro + rd * t, top0);
    if(d > -sprayH - 0.03 || t > tOut) break;
    t += clamp(-d * 0.45 * min(ps_sy, 1.0), 0.012, 0.2);
  }
  if(t > tOut) return col;
  t = max(t - 0.02, tIn);

  // 3D DDA
  float c = 2.0 * 1.55 / (190.0 * (uDensity / 100.0));    // 升の一辺
  vec3 p0 = ro + rd * t;
  vec3 cell = floor(p0 / c);
  vec3 stp = sign(rd);
  vec3 tDelta = abs(c * ird);
  vec3 tMax = ((cell + max(stp, 0.0)) * c - ro) * ird;
  float rad = c * 0.5 * (uSize / 100.0);
  float fill = uFill / 100.0;
  float spray = uSpray / 100.0;
  vec3 lig = normalize(vec3(cos(radians(uLightEl)) * sin(radians(uLightAz)), sin(radians(uLightEl)), -cos(radians(uLightEl)) * cos(radians(uLightAz))));
  float acc = 0.0;
  float tSurf = -1.0;   // 最初に板の中へ入った升の距離 (粒の隙間も含めた面の深度)
  // Material-only begin
  vec3 psMatPos, psMatNormal;
  float psMatHit, psMatCover;
  if(uMat > 0.0 && uMatAmt > 0.0){
    psMatHit = 0.0; psMatCover = 0.0;
  }
  // Material-only end
  int nSteps = int(uSteps + 0.5);
  for(int i = 0; i < 220; i++){
    if(i >= nSteps || acc > 0.985 || t > tOut) break;
    vec3 h = ps_hash3(cell);
    if(h.z < fill){
      vec3 q = (cell + 0.5 + (fract(h.yzx * 7.31) - 0.5) * 0.85) * c;   // 格子が見えないよう大きく揺らす (縁で欠けるのは粒が小さいので目立たない)
      float top;
      float dens = ps_density(q, top);
      float rel = ps_rel;
      if(tSurf < 0.0 && dens > 0.0) tSurf = t;
      // 外側の粒は確率で残す (飛び散り)
      float keep = dens > 0.0 ? 1.0 : step(-dens, sprayH * h.x * h.x) * step(0.5, spray + h.y * 0.5) * (1.0 - smoothstep(0.0, sprayH, -dens));
      if(keep > 0.0){
        vec3 oq = q - ro;
        float along = dot(oq, rd);
        float dperp = length(oq - rd * along);
        float r = rad * (0.6 + 0.6 * h.y) * (dens > 0.0 ? 1.0 : 0.7);
        float px = 1.2 * along / (resolution.y * 1.0);     // 画素 1 つ分の世界での幅 (おおよそ)
        float a = 1.0 - smoothstep(r - px, r + px, dperp);
        if(a > 0.0){
          // 法線 = 上面の勾配 (前進差分)。塊の下側の粒は下向き。上向きと下向きの明るさを塊の中の高さでなだらかに繋ぐ (真ん中で切り替えると境目が線になる)。窪みの暗さは下の遮蔽が受け持つ
          float e = 0.05;
          vec3 nor = normalize(vec3(top - ps_top(q.xz + vec2(e, 0.0)), e, top - ps_top(q.xz + vec2(0.0, e))));
          vec3 jit = (h - 0.5) * 0.7;                    // 粒ごとのばらつき
          float dif = mix(clamp(dot(normalize(jit - nor), lig), 0.0, 1.0), clamp(dot(normalize(jit + nor), lig), 0.0, 1.0), smoothstep(0.15, 0.85, rel));
          float occ = exp(-max(dens, 0.0) * 9.0 * (uShadow / 100.0));   // 塊の表面から奥の粒ほど暗い
          float sh = (0.5 + 0.7 * dif) * mix(1.0, occ, 0.8);
          vec3 pc = mix(uShadeColor, uColor, clamp(sh, 0.0, 1.0)) * (0.9 + 0.2 * h.x);
          // Material-only begin
          if(uMat > 0.0 && uMatAmt > 0.0 && psMatHit < 0.5){
            // The particle lattice is stationary; the camera moves around it.
            psMatPos = q;
            vec3 matN = jit + nor * (2.0 * smoothstep(0.15, 0.85, rel) - 1.0);
            psMatNormal = dot(matN, matN) > 1e-6 ? normalize(matN) : nor;
            psMatHit = 1.0;
          }
          // Material-only end
          // Accumulate geometric AA separately from the legacy 0.95 particle opacity.
          if(uMat > 0.0 && uMatAmt > 0.0) psMatCover += (1.0 - psMatCover) * a;
          a *= 0.95;
          col += (1.0 - acc) * a * pc;
          acc += (1.0 - acc) * a;
        }
      }
    }
    if(tMax.x < tMax.y){
      if(tMax.x < tMax.z){ cell.x += stp.x; t = tMax.x; tMax.x += tDelta.x; }
      else               { cell.z += stp.z; t = tMax.z; tMax.z += tDelta.z; }
    } else {
      if(tMax.y < tMax.z){ cell.y += stp.y; t = tMax.y; tMax.y += tDelta.y; }
      else               { cell.z += stp.z; t = tMax.z; tMax.z += tDelta.z; }
    }
  }

  bgAlpha = clamp(acc, 0.0, 1.0);
  // 深度 (3D FX 用)。板の中心 (= 公転の中心) を 0.5 とし、手前ほど 1。粒の隙間も板の面として埋める
  if(tSurf > 0.0) vjDepth = clamp(0.5 - (tSurf - dist) / 4.4, 0.02, 1.0);
  // Material-only begin
  if(uMat > 0.0 && uMatAmt > 0.0 && acc > 0.0){
    // Shade the frontmost visible layer once, preserving the accumulated coverage.
    col = vjMaterial(col / acc, psMatPos, psMatNormal, -rd, psMatCover, acc / psMatCover) * acc;
  }
  // Material-only end
  return col;
}
