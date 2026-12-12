// =====================================================
// bg_spikeball  (H48)
//   Source : Shadertoy "Triplanar Displacement Mapping"
//            https://www.shadertoy.com/view/3dlGWH  (Matthew Arcus, 2018)
//   改変: 元はテクスチャ変位だがチャンネル未接続。変位を手続きノイズの「棘」に置換し、
//         棘の高さを音声(uFFT の低〜中域)で駆動 → 音に反応して棘が伸びる。
//         表面を強烈なクローム化 / cosineGradient(uCosGrad)対応 / 背景透過(bgAlpha)。
//   iTime,iResolution → time,resolution / bgZoom・bgCamPx でズーム/パン。
//   ヘルパは sb_ で名前空間化。
// =====================================================
// @material

float sb_amp;   // 棘の振幅(bg_spikeball で音声から設定する可変グローバル)
float sb_core;  // 核(球)の半径(音が大きいほど縮めて棘の塊に埋もれさせる)

vec3 sb_hash3(vec3 p){
  p = vec3(dot(p, vec3(127.1,311.7,74.7)),
           dot(p, vec3(269.5,183.3,246.1)),
           dot(p, vec3(113.5,271.9,124.6)));
  return fract(sin(p)*43758.5453);
}

// @param uDensity 40..250 = 100.0 @desc 棘 (結晶) の数の密度 (%)
// @param uSharp 40..250 = 100.0 @desc 棘の鋭さ (%)。大きいほど細く尖る
// @param uSpike 0..125 = 100.0 @desc 棘の伸びる量 (%)。音量に掛かる
// @param uCore 40..200 = 100.0 @desc 中心の核の大きさ (%)
// @param uContrast 30..250 = 100.0 @desc コントラスト (ガンマ、%)。大きいほど暗部が締まる
// @param uScale 40..130 = 100.0 @desc 物体全体の大きさ (%)
// @param uAngle -180..180 = 0.0 @desc 棘の格子の向き (度)
// @param uSteps 100..240 = 240.0 @desc レイマーチの反復回数。下げると軽いが、遠景や細部が欠ける
// @param uCoreSquash 50..180 = 100 @desc 核の縦方向の長さ (%)。下げると平たく、上げると縦長
// @param uCoreCube 0..100 = 0 @desc 核を角張った立方体へ寄せる量 (%)
// @param uCoreLump 0..100 = 0 @desc 核の表面のでこぼこ (%)
// @param uCoreRibs 0..100 = 0 @desc 核に刻む横縞の溝 (%)
// @param uCoreSpiral 0..100 = 0 @desc 核に刻む螺旋の溝 (%)
// @param uCoreWaist -50..50 = 0 @desc 核のくびれ (負) と腹の膨らみ (正) (%)
// @param uCoreEgg -50..50 = 0 @desc 核を卵形にする量 (%)。正で上が尖り、負で下が尖る
// @param uCamDist 70..150 = 100 @desc カメラまでの距離 (%)。小さいと寄り
// @param uFocal 60..150 = 100 @desc 画角の絞り (%)。大きいと望遠
// @param uCamElev -60..60 = 0 @desc カメラの俯角・仰角のずらし (度)
// @param uCamTiltSwing 0..300 = 100 @desc カメラの上下の振れ幅 (%)
// @param uCamRoll -180..180 = 0 @desc 画面のロール (度)
// @param uMirror 0..100 = 0 @desc 右側を左側の鏡像にする度合い (%)。100 で完全な左右対称
// @param uLightAz -180..180 = 0 @desc 光源の方位 (度)
// @param uChromeBase 40..160 = 100 @desc クロームが環境を映す強さ (%)
// @param uFresAmt 0..800 = 100 @desc 縁の反射 (フレネル) の強さ (%)
// @param uEnvRot -180..180 = 0 @desc 映り込む環境の向き (度)
// @param uEnvBand 0..300 = 100 @desc 環境の水平な白い帯の強さ (%)
// @param uEnvBandWidth 40..250 = 100 @desc 環境の白い帯の細さ (%)。大きいほど細い
// @param uEnvSides 0..400 = 100 @desc 環境の横の反射帯の強さ (%)
// @param uEnvSideCount 1..9 = 3 @desc 環境の横の反射帯の本数
// @param uEdgeDark 0..100 = 0 @desc 輪郭を暗く落とす度合い (%)
// @param uIdleSpike 0..20 = 0 @desc 無音でも伸ばしておく棘の量 (%)
// @param uSkyColor color = #ffffff @desc 環境の空の色味 (ティント)
// @param uFloorColor color = #ffffff @desc 環境の暗い床の色味 (ティント)
// @param uBandColor color = #ffffff @desc 環境の白い帯の色味 (ティント)
// @param uSpecColor color = #ffffff @desc ハイライトの色味 (ティント)
// @param uRimColor color = #ffffff @desc 縁の反射の色味 (ティント)
uniform float uDensity;   // 棘 (結晶) の数の密度 (%)
uniform float uSharp;   // 棘の鋭さ (%。大きいほど細く尖る)
uniform float uSpike;   // 棘の伸びる量 (%)
uniform float uCore;   // 中心の核の大きさ (%)
uniform float uContrast;   // コントラスト (ガンマ) (%)
uniform float uScale;   // 物体全体の大きさ (%)
uniform float uAngle;   // 向き (度。固定角でずらす)
uniform float uSteps;   // レイマーチの反復回数 (下げると軽いが、遠景や細部が欠ける)
uniform float uCoreSquash;   // 核の縦方向の長さ (%)。下げると平たく、上げると縦長
uniform float uCoreCube;   // 核を角張った立方体へ寄せる量 (%)
uniform float uCoreLump;   // 核の表面のでこぼこ (%)
uniform float uCoreRibs;   // 核に刻む横縞の溝 (%)
uniform float uCoreSpiral;   // 核に刻む螺旋の溝 (%)
uniform float uCoreWaist;   // 核のくびれ (負) / 腹の膨らみ (正) (%)
uniform float uCoreEgg;   // 核を卵形にする量 (%)。正で上が尖り、負で下が尖る
uniform float uCamDist;   // カメラまでの距離 (%)。小さいと寄り
uniform float uFocal;   // 画角の絞り (%)。大きいと望遠
uniform float uCamElev;   // カメラの俯角・仰角のずらし (度)
uniform float uCamTiltSwing;   // カメラの上下の振れ幅 (%)
uniform float uCamRoll;   // 画面のロール (度)
uniform float uMirror;   // 右側を左側の鏡像にする度合い (%)。100 で完全な左右対称
uniform float uLightAz;   // 光源の方位 (度)
uniform float uChromeBase;   // クロームが環境を映す強さ (%)
uniform float uFresAmt;   // 縁の反射 (フレネル) の強さ (%)
uniform float uEnvRot;   // 映り込む環境の向き (度)
uniform float uEnvBand;   // 環境の水平な白い帯の強さ (%)
uniform float uEnvBandWidth;   // 環境の白い帯の細さ (%)。大きいと細い
uniform float uEnvSides;   // 環境の横の反射帯の強さ (%)
uniform float uEnvSideCount;   // 環境の横の反射帯の本数
uniform float uEdgeDark;   // 輪郭を暗く落とす度合い (%)
uniform float uIdleSpike;   // 無音でも伸ばしておく棘の量 (%)
uniform vec3 uSkyColor;   // 環境の空の色 (ティント)
uniform vec3 uFloorColor;   // 環境の暗い床の色 (ティント)
uniform vec3 uBandColor;   // 環境の白い帯の色 (ティント)
uniform vec3 uSpecColor;   // ハイライトの色 (ティント)
uniform vec3 uRimColor;   // 縁の反射の色 (ティント)

// 方向 n に対する突起(棘)高さ。各セルに円錐状の鋭い棘を立て、位置/高さ/有無をランダム化(非一様)。
float sb_disp(vec3 n){
  // ゆっくり回転する格子
  float a = time*0.22 + radians(uAngle);
  float ca = cos(a), sa = sin(a);
  n.xz = mat2(ca, -sa, sa, ca) * n.xz;
  vec3 q = n * 7.5 * (uDensity / 100.0);                        // 太く大きめの結晶(少なめ)
  vec3 cell = floor(q + 0.5);              // 最寄りセル
  vec3 rnd  = sb_hash3(cell);              // セルごとの乱数 0..1
  vec3 center = cell + (rnd - 0.5) * 0.25; // 結晶位置をセル内でジッター
  vec3 d = abs(q - center);
  float l1 = d.x + d.y + d.z;              // L1(八面体)距離 = 角張った結晶ファセット
  float spike = pow(clamp(1.0 - l1*0.8*(uSharp / 100.0), 0.0, 1.0), 1.2);   // 太く鋭利な結晶(根本太く先尖り)
  float hgt = mix(0.12, 1.5, pow(rnd.x*rnd.y, 0.5));       // 長さの不揃い(短いチビ〜長い棘まで大きくばらつく)
  // アタックを拾うたびに各結晶ごとの係数が変わる(iAudioSeed が onset で更新)→ バラバラに伸縮
  float pc = mix(0.4, 1.8, fract(rnd.z + iAudioSeed*1.37));
  float needle = spike * hgt * pc;
  // 谷を一様な地で埋める → 滑らかな核を出さず結晶が密に覆う。
  return (0.4 + 0.7*needle) * sb_amp;
}

bool sb_custom = false;

float sb_mapC(vec3 p){
  float sc = uScale / 100.0;
  float lp = length(p);
  if(uCoreSquash != 100.0 || uCoreWaist != 0.0 || uCoreEgg != 0.0){
    vec3 q = p;
    if(uCoreSquash != 100.0) q.y *= 100.0 / uCoreSquash;
    if(uCoreWaist != 0.0) q.xz *= 1.0 + (uCoreWaist / 100.0) * cos(q.y * 4.0);
    if(uCoreEgg != 0.0) q.y *= 1.0 + (uCoreEgg / 200.0) * sign(q.y);
    lp = length(q);
  }
  if(uCoreCube != 0.0){ vec3 q2 = p * p; lp = mix(lp, sqrt(sqrt(dot(q2, q2))), uCoreCube / 100.0); }
  if(uCoreLump != 0.0) lp -= (uCoreLump / 100.0) * 0.12 * sin(p.x*9.0) * sin(p.y*9.0) * sin(p.z*9.0);
  if(uCoreRibs != 0.0) lp -= (uCoreRibs / 100.0) * 0.08 * sin(p.y*30.0);
  if(uCoreSpiral != 0.0) lp -= (uCoreSpiral / 100.0) * 0.08 * sin(p.y*24.0 + atan(p.z, p.x)*3.0);
  return (lp / sc - sb_core - sb_disp(normalize(p))) * sc;   // 小さい核を放射状に変位 → ウニ
}

float sb_map(vec3 p){
  if(sb_custom) return sb_mapC(p);
  float sc = uScale / 100.0;
  return (length(p) / sc - sb_core - sb_disp(normalize(p))) * sc;   // 小さい核を放射状に変位 → ウニ
}

vec3 sb_normal(vec3 p){
  vec2 e = vec2(0.005, 0.0);
  return normalize(vec3(
    sb_map(p+e.xyy) - sb_map(p-e.xyy),
    sb_map(p+e.yxy) - sb_map(p-e.yxy),
    sb_map(p+e.yyx) - sb_map(p-e.yyx)));
}

// 変位 SDF は Lipschitz>1 なので表面近くは慎重にステップ。t0..tmax の帯のみ行進。
// 棘の細い先端を取りこぼさないよう near ステップを小さめに。
float sb_trace(vec3 ro, vec3 rd, float t, float tmax){
  float limit = (1.7*sb_amp + 0.12) * (uScale / 100.0);
  for(int i=0;i<240;i++){
    if(i >= int(uSteps + 0.5)) break;
    float d = sb_map(ro + rd*t);
    if(d < 0.0012) return t;
    d = (d > limit) ? (d - limit + 0.10) : (0.2*d);
    t += d;
    if(t > tmax) break;
  }
  return -1.0;
}

// クロームが映す疑似環境(銀)。高コントラストなスタジオ鏡像で強烈クロームに。
vec3 sb_env(vec3 d){
  if(uEnvRot != 0.0){ float er = radians(uEnvRot), ec = cos(er), es = sin(er); d.xz = mat2(ec, -es, es, ec) * d.xz; }
  float up = d.y*0.5 + 0.5;
  float az = atan(d.x, d.z);
  if(uEnvBand != 100.0 || uEnvBandWidth != 100.0 || uEnvSides != 100.0 || uEnvSideCount != 3.0){
    vec3 c = mix(vec3(0.015,0.02,0.03) * uFloorColor, vec3(0.50,0.55,0.68) * uSkyColor, smoothstep(0.0, 0.6, up));
    c += uBandColor * pow(max(1.0 - abs(d.y)*(3.5 * (uEnvBandWidth / 100.0)), 0.0), 3.0) * (uEnvBand / 100.0);
    c += vec3(0.75) * pow(max(d.y, 0.0), 6.0);
    c += vec3(0.5) * (uEnvSides / 100.0) * pow(max(cos(az*uEnvSideCount), 0.0), 16.0);
    return c;
  }
  // 暗い床 → 中明の空 の高コントラスト基調
  vec3 c = mix(vec3(0.015,0.02,0.03) * uFloorColor, vec3(0.50,0.55,0.68) * uSkyColor, smoothstep(0.0, 0.6, up));
  // 水平線の鋭い白帯(鏡面の芯)
  c += uBandColor * pow(max(1.0 - abs(d.y)*3.5, 0.0), 3.0) * 1.0;
  // 天頂のソフトライト
  c += vec3(0.75) * pow(max(d.y, 0.0), 6.0);
  // 横の鋭い反射帯(複数本)
  c += vec3(0.5) * pow(max(cos(az*3.0), 0.0), 16.0);
  return c;
}

// cosineGradient(uCosGrad)で銀をカラー化(明暗=クローム階調は保つ)
vec3 sb_cosgrad(vec3 grey){
  if(abs(uCosGrad) < 0.0001) return grey;
  float cgInv = uCosGrad < 0.0 ? 0.5 : 0.0;
  float ct = fract(dot(grey, vec3(0.6, 0.8, 1.0)) + time*0.03);
  vec3 cosCol = cosGradColor(ct + cgInv);
  float lum = dot(grey, vec3(0.299,0.587,0.114));
  cosCol *= 0.5 + lum;
  return mix(grey, clamp(cosCol, 0.0, 1.0), abs(uCosGrad));
}

vec3 bg_spikeball(vec2 fc){
  vec2 I = (fc - resolution*0.5) / max(bgZoom, 0.001) + resolution*0.5 + bgCamPx;
  vec2 uv = (2.0*I - resolution.xy) / resolution.y;
  if(uMirror != 0.0){ float ax = (resolution.x / resolution.y) * (1.0 - uMirror / 100.0); uv.x = ax - abs(uv.x - ax); }
  if(uCamRoll != 0.0){ float rr = radians(uCamRoll), rc = cos(rr), rs = sin(rr); uv = mat2(rc, rs, -rs, rc) * uv; }

  // 音声で棘の高さを駆動。iAudio は音域(Band)+アタック(Attack)で整形済み。
  // デッドゾーン(0.02)以下=完全に棘ゼロ → ほぼ無音時は滑らかなクローム球で休憩。
  float lvl = max(clamp(iAudio, 0.0, 1.0) - 0.02, 0.0);
  if(uIdleSpike != 0.0){ lvl = max(lvl, (uIdleSpike / 100.0) * 0.3); }
  sb_amp = 3.2 * lvl * (uSpike / 100.0);                          // もっと伸縮(H44超えの長い棘)
  sb_core = (0.45 - 0.30 * clamp(lvl*1.6, 0.0, 1.0)) * (uCore / 100.0);  // 大音量で核が縮む → 滑らかな球が見えず棘の塊に

  // 自動回転カメラ
  float ca = time*0.25, cb = 0.5 + 0.25*sin(time*0.13)*(uCamTiltSwing / 100.0);
  if(uCamElev != 0.0){ cb += radians(uCamElev); }
  vec3 ro = vec3(0.0, 0.0, -3.2 * (uCamDist / 100.0));
  vec3 rd = normalize(vec3(uv, 1.7 * (uFocal / 100.0)));
  mat2 rx = mat2(cos(cb), -sin(cb), sin(cb), cos(cb));
  mat2 ry = mat2(cos(ca), -sin(ca), sin(ca), cos(ca));
  ro.yz = rx*ro.yz; rd.yz = rx*rd.yz;
  ro.xz = ry*ro.xz; rd.xz = ry*rd.xz;

  sb_custom = (uCoreSquash != 100.0 || uCoreWaist != 0.0 || uCoreEgg != 0.0 || uCoreCube != 0.0 || uCoreLump != 0.0 || uCoreRibs != 0.0 || uCoreSpiral != 0.0);
  vec3 col = vec3(0.0);
  bgAlpha = 0.0;           // 背景は透過(重ねられる)

  // バウンディング球(中心原点, 半径 1+最大棘高+余白)で早期棄却 & 行進帯を限定
  float R = (sb_core + 1.7*sb_amp + 0.15) * (uScale / 100.0);
  if(uCoreSquash != 100.0) R *= max(1.0, uCoreSquash / 100.0);
  if(uCoreWaist != 0.0) R *= 1.0 / (1.0 - abs(uCoreWaist) / 100.0);
  if(uCoreEgg != 0.0) R *= 1.0 / (1.0 - abs(uCoreEgg) / 200.0);
  if(uCoreCube != 0.0) R += sb_core * 0.32 * (uCoreCube / 100.0) * (uScale / 100.0);
  R += (0.12 * (uCoreLump / 100.0) + 0.08 * (uCoreRibs / 100.0) + 0.08 * (uCoreSpiral / 100.0)) * (uScale / 100.0);
  float bdot = dot(ro, rd);
  float cc = dot(ro, ro) - R*R;
  float h = bdot*bdot - cc;
  if(h > 0.0){
    float sh = sqrt(h);
    float t0 = max(-bdot - sh, 0.0);
    float t1 = -bdot + sh;
    float t = sb_trace(ro, rd, t0, t1);
    if(t > 0.0){
      bgAlpha = 1.0;                                // 被写体は不透明
      vjDepth = clamp(1.0 - (t - (length(ro) - R)) / (2.0 * R), 0.0, 1.0);   // 深度 (球の手前 1 → 奥 0)。折り系が紙をこれで持ち上げる
      vec3 p = ro + rd*t;
      vec3 nor = sb_normal(p);
      vec3 rr = reflect(rd, nor);
      vec3 env = sb_env(rr);                          // 完全鏡面(クローム=環境をそのまま映す)
      float fres = pow(1.0 - max(dot(nor, -rd), 0.0), 5.0);
      vec3 lig = normalize(vec3(1.0, 0.85, -0.6));
      if(uLightAz != 0.0){
        float la = radians(uLightAz), lc = cos(la), ls = sin(la);
        vec3 lv = vec3(1.0, 0.85, -0.6);
        lig = normalize(vec3(lc * lv.x - ls * lv.z, lv.y, ls * lv.x + lc * lv.z));
      }
      float spe = pow(max(dot(nor, normalize(lig - rd)), 0.0), 120.0);
      col = env * ((0.85 * (uChromeBase / 100.0)) + (0.6 * (uFresAmt / 100.0))*fres * uRimColor) + spe*uSpecColor*2.2;   // 強烈クローム + 鋭いハイライト
      if(uMat > 0.0 && uMatAmt > 0.0){
        float a = time*0.22 + radians(uAngle), ca = cos(a), sa = sin(a);
        mat3 w2l = mat3(ca,0,-sa, 0,1,0, sa,0,ca) / (uScale / 100.0);
        col = vjMaterial(col, w2l*p, nor, -rd, normalize(w2l*nor), transpose(w2l));
      }
      if(uEdgeDark != 0.0){ col *= 1.0 - (uEdgeDark / 100.0) * pow(1.0 - max(dot(nor, -rd), 0.0), 2.0); }
      col = sb_cosgrad(col);
    }
  }

  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545 * (uContrast / 100.0)));    // gamma(高輝度はクリップしてクッキリ)
  return col;
}
