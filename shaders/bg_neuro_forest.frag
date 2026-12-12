// =====================================================
// bg_neuro_forest — Neuro Forest
//   コネクトームのビューア (Neuroglancer) の 3D 表示の雰囲気を、データを使わずに手続きで作る。
//   立方体の格子の各マスに神経細胞が 1 つずつあり、細胞体から樹状突起が 3 本 → 6 本 → 12 本と枝分かれして伸びる。
//   細胞は 1 つずつ別の色 (セグメンテーションの色分け)。カメラは立方体のまわりをゆっくり回る。
//   uLife 拍ごとに枝が根元から伸び直す (細胞ごとに少しずつ遅れる。拍が無ければ秒)。
//   Layout = 多胞体では、4 次元の立方体の 2 つの胞に、神経 (と 3 枚の断面の板) と、神経ごとのセグメントを塗った面を置き、
//   XW・YW・ZW 平面で回して 3 次元へ透視で投影する。回すと 2 つの胞の内外が入れ替わり続ける。各神経からは、面の上の
//   自分のセグメントまで軸索が伸び、両端を胞に固定するので入れ替わりの間もつながったまま (uPoly / uPolySpin / uAxon)。
//   軸索はうねりながら細くなる管で、数珠状のふくらみ・途中の側枝・先端で分かれる終末の枝とふくらみを持つ。
//   Layout = 4 分割では、左上 XY・右上 XZ・左下 YZ の断面 (電子顕微鏡の灰色に細胞の色を重ね、ほかの断面の位置を
//   軸の色の十字線で出す) と右下の 3D を並べる。3D の側には 3 枚の断面の位置を軸の色 (X 赤 / Y 緑 / Z 青) の枠で出す。
//   断面の平面 (Z) が立方体を奥から手前へ走り、平面の所では枝の切り口が光る。平面そのものは電子顕微鏡の
//   ざらついた灰色の膜で、切った所は細胞の色で塗る (uSheet)。立方体の枠は細い線 (uBox)。
//   拍 (getBeat) と音 (iAudio) で枝が太り、光が強まる (uKick)。
//   Slot B に置くと、神経・膜・枠の外は透過する。Slot A では暗い地。
//   形と配置は乱数から作っていて、実データやトレースではない。
//   bgZoom / bgCamPx でズームとパン。
// =====================================================
// @material

// @param uSpeed  0..300  = 100.0 @desc カメラが回る速さ (%)。0 で止まる
// @param uTilt   -80..80 = 25.0 @desc カメラの見下ろす角度 (度)
// @param uDist   50..300 = 100.0 @desc カメラの距離 (%)。下げると寄る
// @param uGridN  1..3    = 2.0 @desc 格子の大きさ (四捨五入で整数。1 = 3×3×3、2 = 5×5×5、3 = 7×7×7 の細胞)
// @param uReach  30..150 = 100.0 @desc 枝の長さ (%)
// @param uThick  30..300 = 100.0 @desc 枝の太さ (%)
// @param uBody   0..100  = 0.0 @desc 神経の肉付き (%)。0 = 細く長い枝、100 = 太い枝と大きな細胞体 (最初の版の姿)。軸索の太さも一緒に変わる
// @param uWobble 0..200  = 100.0 @desc 枝のうねり (%)。0 でまっすぐ
// @param uLife   1..32   = 8.0 @desc 枝が伸び直す間隔。拍があれば拍、無ければ秒
// @param uGrow   0..100  = 60.0 @desc 間隔のうち、枝が伸びていく割合 (%)。0 でいつも伸びきった姿
// @param uSweep  1..64   = 16.0 @desc 断面の平面が立方体を 1 往路で横切る間隔。拍があれば拍、無ければ秒
// @param uSlice  0..200  = 100.0 @desc 断面の平面の所で、枝の切り口が光る強さ (%)。0 でなし
// @param uSheet  0..100  = 60.0 @desc 断面の平面 (電子顕微鏡の膜と切り口の色) の濃さ (%)。0 でなし
// @param uBox    0..100  = 50.0 @desc 立方体の枠の線の濃さ (%)。0 でなし
// @param uGlow   0..200  = 30.0 @desc 枝のまわりの淡い光 (%)。0 でなし
// @param uSat    0..100  = 85.0 @desc 細胞の色の鮮やかさ (%)
// @param uKick   0..200  = 60.0 @desc 拍や音で枝が太り、光が強まる量 (%)
// @param uSeed   0..100  = 0.0 @desc 形と色のシード。値を変えると別の森になる
// @param uFill   0..100  = 45.0 @when Math.floor(uLayout + 0.5) >= 1 @desc 4 分割の断面: 細胞のなわばりの塗り分けの濃さ (%)。0 で電顕の灰色だけ
// @param uLayout 0..2    = 1.0 @options 3D|4 分割|多胞体 @desc 画面の分け方。4 分割 = 左上 XY・右上 XZ・左下 YZ の断面と右下の 3D (コネクトームのビューアの並び)。多胞体 = 4 次元の立方体の投影のように、内側の立方体に神経、外側の立方体の面に断面を貼って 1 つの空間に重ねる
// @param uPoly   0..100  = 70.0 @when Math.floor(uLayout + 0.5) >= 2 @desc 多胞体: 断面の胞の面 (神経ごとのセグメント) の濃さ (%)
// @param uPolySpin 0..300 = 100.0 @when Math.floor(uLayout + 0.5) >= 2 @desc 多胞体: XW・YW・ZW 平面で回る速さ (%)。回ると神経の胞と断面の胞の内外が入れ替わり続ける。0 で止まる
// @param uFaceStyle 0..1 = 0.0 @options 電顕|バイオパンク @when Math.floor(uLayout + 0.5) >= 2 @desc 多胞体: 外側の胞の面の描き方。電顕 = 電子顕微鏡の断面らしく、バイオパンク = 黒地にネオンの細胞・発光する膜・脈打つ葉脈・波紋を出す核
// @param uBump   0..100  = 60.0 @when Math.floor(uLayout + 0.5) >= 2 @desc 多胞体: 外側の面のセルがブロックとして浮き沈みする高さ (%)。拍ごとに新しい高さへ移る。0 で平ら
// @param uAxon   0..100  = 55.0 @when Math.floor(uLayout + 0.5) >= 2 @desc 多胞体: 神経から断面の胞の面の自分のセグメントへ伸びる軸索の濃さ (%)。0 でなし
uniform float uSpeed;   // カメラが回る速さ (%)
uniform float uTilt;    // カメラの見下ろす角度 (度)
uniform float uDist;    // カメラの距離 (%)
uniform float uGridN;   // 格子の大きさ (1〜3)
uniform float uReach;   // 枝の長さ (%)
uniform float uThick;   // 枝の太さ (%)
uniform float uBody;    // 神経の肉付き (%)
uniform float uWobble;  // 枝のうねり (%)
uniform float uLife;    // 枝が伸び直す間隔 (拍 / 秒)
uniform float uGrow;    // 間隔のうち伸びていく割合 (%)
uniform float uSweep;   // 断面の平面が横切る間隔 (拍 / 秒)
uniform float uSlice;   // 切り口の光 (%)
uniform float uSheet;   // 断面の平面の濃さ (%)
uniform float uBox;     // 枠の線の濃さ (%)
uniform float uGlow;    // 淡い光 (%)
uniform float uSat;     // 色の鮮やかさ (%)
uniform float uKick;    // 拍 / 音の効き (%)
uniform float uSeed;    // シード
uniform float uLayout;  // 0 = 3D だけ / 1 = 4 分割
uniform float uFill;    // 断面のなわばりの塗り分け (%)
uniform float uPoly;    // 多胞体: 外側の面の濃さ (%)
uniform float uPolySpin; // 多胞体: 4 次元の回転の速さ (%)
uniform float uAxon;    // 多胞体: 軸索の濃さ (%)
uniform float uBump;    // 多胞体: セルのブロックの浮き沈み (%)
uniform float uFaceStyle;   // 多胞体: 外側の面の描き方 (0 = 電顕, 1 = バイオパンク)

#define NF_CELL 2.0      // 格子の 1 マスの大きさ

float nf_h1(float n){ return fract(sin(n) * 43758.5453123); }
vec3  nf_h3(float n){ return fract(sin(vec3(n, n + 1.7, n + 3.1)) * vec3(43758.5453, 22578.1459, 19642.3490)); }
vec3  nf_hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
float nf_n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = nf_h1(dot(i, vec2(1.0, 57.0))), b = nf_h1(dot(i + vec2(1.0, 0.0), vec2(1.0, 57.0)));
  float c = nf_h1(dot(i + vec2(0.0, 1.0), vec2(1.0, 57.0))), d = nf_h1(dot(i + vec2(1.0), vec2(1.0, 57.0)));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }

float nfSeed, nfG, nfThick, nfReachK, nfWob, nfBody;   // nfBody = 肉付き 0..1
float nfCellKey;   // map が最後に当たったマスの番号 (色に使う)
float nfNd;        // map が最後に測った神経そのものまでの距離 (マスの境界の上限を含まない。光に使う)

float nf_cellKey(vec3 id){ return dot(id + 7.0, vec3(1.0, 17.0, 289.0)) + nfSeed * 131.0; }

float nf_seg(vec3 p, vec3 a, vec3 b, float ra, float rb){
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float nf_smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float nf_grow(float g, float lv){ float x = clamp(g * 3.0 - lv, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }

// 神経の距離。N = 格子の半分の数。枝は貯めずに、その場で 3 → 6 → 12 本を作って測る
float nf_map(vec3 p, float N){
  vec3 id = clamp(floor(p / NF_CELL + 0.5), vec3(-N), vec3(N));
  vec3 q = p - id * NF_CELL;
  float key = nf_cellKey(id);
  nfCellKey = key;
  // マスの境界までの距離 (隣のマスの中身を飛び越さないための上限)
  vec3 e = 0.5 * NF_CELL - abs(q);
  float wall = all(lessThan(abs(p), vec3(NF_CELL * (N + 0.5)))) ? max(min(e.x, min(e.y, e.z)), 0.0) + 0.05 : 1e3;
  vec3 soma = (nf_h3(key * 1.13) - 0.5) * 0.5;
  float L0 = mix(0.42, 0.36, nfBody) * nfReachK;
  float rough = length(q - soma) - L0 * 2.4 - 0.1;   // 枝の届く範囲の外なら測らない
  nfNd = rough;
  if(rough > 0.1) return min(rough, wall);
  if(nfWob > 0.0) q += nfWob * (0.03 * sin(q.yzx * 8.0 + key) + 0.012 * sin(q.zxy * 23.0 + key * 1.7));   // 大きなうねりに細かな曲がりを重ねる
  float g = clamp(nfG * 1.35 - nf_h1(key * 5.3) * 0.35, 0.0, 1.0);   // 細胞ごとに少し遅れて伸びる
  float g0 = nf_grow(g, 0.0), g1 = nf_grow(g, 1.0), g2 = nf_grow(g, 2.0);
  float r0 = mix(0.032, 0.05, nfBody) * nfThick;
  float d = length(q - soma) - mix(0.075 + 0.035 * nf_h1(key * 3.7), 0.11 + 0.05 * nf_h1(key * 3.7), nfBody) * nfThick;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    vec3 d0 = normalize(nf_h3(key * 0.71 + fi * 9.13) - 0.5 + vec3(0.0, 1e-3, 0.0));
    vec3 b0 = soma + d0 * L0 * (0.75 + 0.5 * nf_h1(key + fi * 2.9)) * g0;
    d = nf_smin(d, nf_seg(q, soma, b0, r0, r0 * 0.6), 0.03);
    if(g1 <= 0.0 || length(q - b0) - L0 * 1.3 > d) continue;
    for(int j = 0; j < 2; j++){
      float fj = fi * 2.0 + float(j) + 3.0;
      vec3 d1 = normalize(d0 + (nf_h3(key * 0.71 + fj * 9.13) - 0.5) * 1.5);
      vec3 b1 = b0 + d1 * L0 * 0.7 * (0.75 + 0.5 * nf_h1(key + fj * 2.9)) * g1;
      d = nf_smin(d, nf_seg(q, b0, b1, r0 * 0.6, r0 * 0.38), 0.02);
      if(g2 <= 0.0 || length(q - b1) - L0 * 0.6 > d) continue;
      for(int k = 0; k < 2; k++){
        float fk = (fj - 3.0) * 2.0 + float(k) + 9.0;
        vec3 d2 = normalize(d1 + (nf_h3(key * 0.71 + fk * 9.13) - 0.5) * 1.6);
        vec3 b2 = b1 + d2 * L0 * 0.5 * (0.75 + 0.5 * nf_h1(key + fk * 2.9)) * g2;
        d = min(d, nf_seg(q, b1, b2, r0 * 0.38, r0 * 0.2));
      }
    }
  }
  nfNd = d;
  return min(d, wall);
}

vec3 nf_normal(vec3 p, float N){
  vec2 k = vec2(0.0015, -0.0015);
  return normalize(k.xyy * nf_map(p + k.xyy, N) + k.yyx * nf_map(p + k.yyx, N) + k.yxy * nf_map(p + k.yxy, N) + k.xxx * nf_map(p + k.xxx, N));
}

vec3 nf_cellCol(float key){
  float h = nf_h1(key * 0.37 + 0.11);
  return nf_hsv(h, clamp(uSat * 0.01, 0.0, 1.0), 0.95);
}

// 光線と線分の最短距離
float nf_rayLine(vec3 ro, vec3 rd, vec3 a, vec3 b, float tMax){
  vec3 ba = b - a, oa = ro - a;
  float bb = dot(ba, ba), rb = dot(rd, ba), ro2 = dot(rd, oa), bo = dot(ba, oa);
  float den = bb - rb * rb;
  float s = clamp((bo - rb * ro2) / max(den, 1e-6), 0.0, 1.0);   // 線分のうち、光線にいちばん近い所の割合
  vec3 c = a + ba * s;
  float t = max(dot(c - ro, rd), 0.0);
  if(t > tMax) return 1e3;
  return length(ro + rd * t - c) / max(t, 0.1);   // 画面上の太さが一定になるよう距離で割る
}

float nfN, nfBh, nfKick, nfClock;   // nfClock = 拍の時計 (拍が無ければ秒)
vec3  nfPl;        // 3 枚の断面の位置 (x = YZ 面, y = XZ 面, z = XY 面)
const vec3 NF_AXC[3] = vec3[3](vec3(1.0, 0.32, 0.3), vec3(0.35, 1.0, 0.4), vec3(0.35, 0.55, 1.0));   // 面の色 (法線の軸 X 赤 / Y 緑 / Z 青)

float nf_tri(float x){ return 1.0 - abs(2.0 * fract(x) - 1.0); }
// 軸 a の成分を v に、残り 2 つを順に u, w にした点
vec3 nf_pt(int a, float v, float u, float w){ return a == 0 ? vec3(v, u, w) : (a == 1 ? vec3(u, v, w) : vec3(u, w, v)); }
float nf_em(vec2 q){ return 0.45 * nf_n2(q * 18.0) + 0.3 * nf_n2(q * 55.0 + 3.0) + 0.25 * nf_n2(q * 4.0 + 9.0); }   // 電子顕微鏡のざらつき

vec4 nf_slice(vec2 q, int ax, float px);
vec4 nf_poly(vec3 ro, vec3 rd, float D);
mat4  nfR4;        // 多胞体: 4 次元の回転 (XW・YW・ZW)

// 3D の絵 (rgb, alpha)。planes = 3 枚の断面の位置を軸の色の枠で出す。poly = 多胞体 (外側の立方体の面に断面を貼る)
vec4 nf_view3d(vec2 uv, bool planes, bool poly){
  float N = nfN, bh = nfBh, zs = nfPl.z;
  float ang = time * max(uSpeed, 0.0) * 0.01 * 0.12 + nfSeed;
  float tl = radians(clamp(uTilt, -89.0, 89.0));
  float D = bh * (poly ? 7.0 : (planes ? 5.4 : 4.2)) * max(uDist, 1.0) * 0.01;
  vec3 ro = D * vec3(cos(tl) * sin(ang), sin(tl), cos(tl) * cos(ang));
  vec3 fw = normalize(-ro), rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0))), up = cross(rt, fw);
  vec3 rd = normalize(fw * 1.6 + uv.x * rt + uv.y * up);
  if(poly) return nf_poly(ro, rd, D);

  // 立方体に入る所から出る所まで
  vec3 inv = 1.0 / (rd + 1e-6 * sign(rd) + vec3(1e-7));
  vec3 t0 = (-vec3(bh) - ro) * inv, t1 = (vec3(bh) - ro) * inv;
  vec3 tmn = min(t0, t1), tmx = max(t0, t1);
  float tIn = max(max(tmn.x, tmn.y), max(tmn.z, 0.0)), tOut = min(min(tmx.x, tmx.y), tmx.z);

  vec3 col = vec3(0.0);
  float alpha = 0.0, tHit = 1e9, hitKey = 0.0;
  vec3 glow = vec3(0.0);
  bool hit = false;
  if(tOut > tIn){
    float t = tIn;
    int STEPS = 110 + int(uSeed * 0.0);   // 上限は uniform 依存 (ANGLE の強制展開よけ)
    for(int i = 0; i < STEPS; i++){
      vec3 p = ro + rd * t;
      float d = nf_map(p, N);
      if(nfNd < 0.0015 * t){ hit = true; tHit = t; hitKey = nfCellKey; break; }   // 当たりは神経そのものの距離で見る (マスの境界の上限では当たらない)
      float dt = max(d * 0.85, 0.002);
      // 光は進んだ長さで重みを付ける (マスの境界で細かく刻んだ所に溜まらないように)
      if(uGlow > 0.0 && nfNd < 0.25) glow += nf_cellCol(nfCellKey) * exp(-max(nfNd, 0.0) * 18.0) * min(dt, 0.1) * 0.25;
      t += dt;
      if(t > tOut) break;
    }
  }
  if(hit){
    vec3 p = ro + rd * tHit;
    vec3 n = nf_normal(p, N);
    vec3 base = nf_cellCol(hitKey);
    vec3 L = normalize(vec3(0.5, 0.8, 0.3));
    float diff = clamp(dot(n, L), 0.0, 1.0);
    float rim = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
    float spec = pow(clamp(dot(reflect(-L, n), -rd), 0.0, 1.0), 24.0);
    col = base * (0.22 + 0.78 * diff) + rim * base * 0.5 + spec * 0.35;
    // Material-only begin
    if(uMat > 0.0 && uMatAmt > 0.0){
      // The neural lattice is stationary; only the camera orbits it.
      col = vjMaterial(col, p, n, -rd);
    }
    // Material-only end
    // 断面の平面の所で切り口が光る
    if(uSlice > 0.0){
      float band = exp(-pow((p.z - zs) / 0.06, 2.0));
      col += (base * 1.6 + 0.5) * band * uSlice * 0.01;
    }
    col *= 1.0 + nfKick * 0.4;
    col = mix(col, col * 0.35, clamp((tHit - D * 0.7) / (D * 1.2), 0.0, 1.0));   // 奥ほど沈む
    alpha = vjMaterialAlpha(1.0); // Resolve only the neuron, before sheets/glow/frames.
    vjDepth = clamp(1.0 - (tHit - (D - bh * 1.8)) / (bh * 3.6), 0.0, 1.0);
  }
  col += glow * uGlow * 0.01 * (1.0 + nfKick);
  alpha = max(alpha, clamp(dot(glow * uGlow * 0.01, vec3(0.33)) * 2.0, 0.0, 1.0));

  // 断面の平面 (電子顕微鏡の膜 + 切った所は細胞の色)
  if(uSheet > 0.0 && abs(rd.z) > 1e-4){
    float tp = (zs - ro.z) / rd.z;
    vec3 pp = ro + rd * tp;
    if(tp > 0.0 && tp < tHit && max(abs(pp.x), abs(pp.y)) < bh){
      float em = nf_em(pp.xy);
      vec3 sc = vec3(0.2 + 0.55 * em);
      float a = uSheet * 0.01 * 0.6;
      nf_map(pp, N);
      float ds = nfNd;
      float inCell = 1.0 - smoothstep(-0.004, 0.006, ds);
      vec3 cc = nf_cellCol(nfCellKey);
      sc = mix(sc, cc * (0.75 + 0.5 * em), inCell);
      a = mix(a, min(1.0, uSheet * 0.01 * 1.6), inCell);
      sc += cc * (1.0 - smoothstep(0.0, 0.02, abs(ds))) * 0.8;   // 切り口の縁
      col = mix(col, sc, a);
      alpha = alpha + a * (1.0 - alpha);
    }
  }

  // 立方体の枠 (と、4 分割のときは 3 枚の断面の位置の枠)
  if(uBox > 0.0 || planes){
    float w = 0.0;
    vec3 pc = vec3(0.0);
    float pw = 0.0;
    int EDGES = (planes ? 24 : 12) + int(uSeed * 0.0);
    for(int i = 0; i < EDGES; i++){
      int grp = i / 4, k = i - grp * 4;
      vec3 a, b;
      if(grp < 3){   // 立方体の辺 (軸 grp に平行な 4 本)
        vec2 sg = vec2(k & 1, k >> 1) * 2.0 - 1.0;
        a = nf_pt(grp, -bh, sg.x * bh, sg.y * bh); b = nf_pt(grp, bh, sg.x * bh, sg.y * bh);
      } else {       // 断面の枠 (法線の軸 grp - 3)
        int ax = grp - 3;
        float v = nfPl[ax], sgn = (k & 1) == 0 ? -bh : bh;
        if(k < 2){ a = nf_pt(ax, v, -bh, sgn); b = nf_pt(ax, v, bh, sgn); }
        else     { a = nf_pt(ax, v, sgn, -bh); b = nf_pt(ax, v, sgn, bh); }
      }
      float dl = nf_rayLine(ro, rd, a, b, tHit);
      float l = 1.0 - smoothstep(0.0012, 0.0028, dl / max(bgZoom, 0.001));
      if(grp < 3) w = max(w, l);
      else if(l > pw){ pw = l; pc = NF_AXC[grp - 3]; }
    }
    float lineA = w * uBox * 0.01 * 0.7;
    col = mix(col, vec3(0.75, 0.8, 0.85), lineA);
    alpha = alpha + lineA * (1.0 - alpha);
    col = mix(col, pc, pw * 0.9);
    alpha = alpha + pw * 0.9 * (1.0 - alpha);
  }
  return vec4(col, alpha);
}

// 細胞のなわばり (いちばん近い細胞体のマス)。x = その番号、y = 2 番目に近い細胞との差 (境界で 0)
vec2 nf_terr(vec3 p){
  vec3 w = p + 0.9 * (vec3(nf_n2(p.yz * 1.3), nf_n2(p.zx * 1.3 + 5.0), nf_n2(p.xy * 1.3 + 9.0)) - 0.5)
            + 0.25 * (vec3(nf_n2(p.yz * 4.1), nf_n2(p.zx * 4.1 + 2.0), nf_n2(p.xy * 4.1 + 7.0)) - 0.5);   // 境界をうねらせる
  vec3 c0 = floor(w / NF_CELL + 0.5);
  float d1 = 1e9, d2 = 1e9, best = 0.0;
  for(int i = 0; i < 27; i++){
    vec3 id = clamp(c0 + vec3(i % 3, (i / 3) % 3, i / 9) - 1.0, vec3(-nfN), vec3(nfN));
    float key = nf_cellKey(id);
    float d = length(w - (id * NF_CELL + (nf_h3(key * 2.31) - 0.5) * 1.4));   // なわばりの中心は格子から大きくずらす (格子に見えないように)
    if(key == best) continue;   // 端で同じマスを 2 度数えない
    if(d < d1){ d2 = d1; d1 = d; best = key; } else if(d < d2) d2 = d;
  }
  return vec2(best, d2 - d1);
}

// 断面のパネル (rgb, alpha)。ax = 法線の軸 (0 = YZ, 1 = XZ, 2 = XY)。q = 面の上の位置、px = 1 画素の長さ
vec4 nf_slice(vec2 q, int ax, float px){
  float bh = nfBh;
  if(max(abs(q.x), abs(q.y)) > bh) return vec4(0.0);
  vec3 p = nf_pt(ax, nfPl[ax], q.x, q.y);
  float em = nf_em(q + float(ax) * 17.0);
  vec3 col = vec3(0.16 + 0.6 * em);
  // なわばりを淡く塗り分け、境界は暗い線 (コネクトームのセグメンテーションのように画面を埋める)
  if(uFill > 0.0){
    vec2 tr = nf_terr(p);
    col = mix(col, mix(col, nf_cellCol(tr.x), 0.75), uFill * 0.01);
    col *= mix(1.0, 0.35, (1.0 - smoothstep(0.0, 3.0 * px, tr.y)) * min(uFill * 0.02, 1.0));
  }
  nf_map(p, nfN);
  float ds = nfNd;
  vec3 cc = nf_cellCol(nfCellKey);
  float inCell = 1.0 - smoothstep(0.03 - px, 0.03 + px, ds);   // 枝の切り口 (少し太らせて見えやすく)
  col = mix(col, cc * 1.2 + 0.25, inCell);
  col = mix(col, vec3(1.0), (1.0 - smoothstep(0.0, 2.0 * px, abs(ds - 0.03))) * 0.7);   // 切り口の輪郭
  // ほかの 2 枚の断面の位置 (十字線)。面の上の u, w の軸 = 残りの軸の順
  int au = ax == 0 ? 1 : 0, aw = ax == 2 ? 1 : 2;
  float lu = 1.0 - smoothstep(0.6 * px, 1.6 * px, abs(q.x - nfPl[au]));
  float lw = 1.0 - smoothstep(0.6 * px, 1.6 * px, abs(q.y - nfPl[aw]));
  col = mix(col, NF_AXC[au], lu * 0.85);
  col = mix(col, NF_AXC[aw], lw * 0.85);
  // パネルの縁は自分の面の色
  float e = bh - max(abs(q.x), abs(q.y));
  col = mix(col, NF_AXC[ax], (1.0 - smoothstep(px, 2.5 * px, e)) * 0.9);
  return vec4(col, 1.0);
}

// ---- 多胞体 (4 次元の立方体) ----
// 4 次元の立方体のうち、w = -1 の胞 (A) に神経、w = +1 の胞 (B) の面に断面のなわばりを置く。nfR4 で XW・YW・ZW 平面に回し、
// 4 次元から 3 次元へ透視で投影する (投影の中心は w = NF_S)。回すと投影の上で A と B の内外が入れ替わり続ける。
// 胞の上の点 u (各成分 -1..1) は 4 次元の点 nfR4 * (u, w0) で、投影は射影変換なので、3 次元の直線は胞の座標でも直線になる。
// なので光線を胞の座標へ写して、そこで神経の距離をそのまま測ったり、面との交わりを取ったりする。
const float NF_S = 4.0;
vec3 nf_p4(vec4 P){ return P.xyz * (NF_S / (NF_S - P.w)); }
vec3 nf_cellX(vec3 u, float w0){ return nf_p4(nfR4 * vec4(u, w0)) * nfBh; }   // 胞の座標 → 3 次元の位置
// 3 次元の位置 → 胞の座標 (投影の逆。X * (S - P.w) = S * P.xyz を u について解く)
vec3 nf_cellU(vec3 x, float w0){
  vec3 X = x / nfBh;
  vec4 c = nfR4[3] * w0;
  mat3 A = mat3(NF_S * nfR4[0].xyz + X * nfR4[0].w, NF_S * nfR4[1].xyz + X * nfR4[1].w, NF_S * nfR4[2].xyz + X * nfR4[2].w);
  return inverse(A) * (X * (NF_S - c.w) - NF_S * c.xyz);
}
// 光線を胞の座標の直線 (u0 + e * λ、e は単位) にし、立方体 [-1, 1]^3 との出入り (λ と面の軸) を求める
void nf_cellRay(vec3 ro, vec3 rd, float D, float w0, out vec3 u0, out vec3 e, out vec4 io){
  u0 = nf_cellU(ro, w0);
  e = normalize(nf_cellU(ro + rd * D, w0) - u0);
  vec3 inv = 1.0 / (e + 1e-6 * sign(e) + vec3(1e-7));
  vec3 t0 = (-1.0 - u0) * inv, t1 = (1.0 - u0) * inv;
  vec3 tmn = min(t0, t1), tmx = max(t0, t1);
  float ln = max(max(tmn.x, tmn.y), tmn.z), lf = min(min(tmx.x, tmx.y), tmx.z);
  float an = tmn.x >= tmn.y && tmn.x >= tmn.z ? 0.0 : (tmn.y >= tmn.z ? 1.0 : 2.0);
  float af = tmx.x <= tmx.y && tmx.x <= tmx.z ? 0.0 : (tmx.y <= tmx.z ? 1.0 : 2.0);
  io = vec4(ln, lf, an, af);
}
// 神経の細胞体 (胞 A の座標を nfBh 倍した位置) と、それに対応する胞 B の面の上のセグメントの中心 (細胞体を立方体の表面へ放射状に押し出した点)。
// セグメントと軸索を持つのは格子の外周の層の神経だけ (内側の神経の中心は表面で外周の神経と重なるので)
vec3 nf_soma(vec3 id){ return id * NF_CELL + (nf_h3(nf_cellKey(id) * 1.13) - 0.5) * 0.5; }
vec3 nf_site(vec3 id){ vec3 sp = nf_soma(id); float m = max(abs(sp.x), max(abs(sp.y), abs(sp.z))); return sp / max(m, 1e-3) * nfBh; }
// 胞 B の面のなわばり (セグメントの中心がいちばん近い神経)。x = 番号、y = 2 番目との差 (境界で 0)、z = 中心までの距離。
// 境界は 2 段のうねりで、くねった細胞の形にする
vec3 nf_terrS(vec3 f){
  vec3 c0 = clamp(floor(f / NF_CELL + 0.5), vec3(-nfN), vec3(nfN));
  vec3 w = f + 0.7 * (vec3(nf_n2(f.yz * 1.1), nf_n2(f.zx * 1.1 + 5.0), nf_n2(f.xy * 1.1 + 9.0)) - 0.5)
             + 0.22 * (vec3(nf_n2(f.yz * 3.7 + 1.0), nf_n2(f.zx * 3.7 + 6.0), nf_n2(f.xy * 3.7 + 3.0)) - 0.5);
  float d1 = 1e9, d2 = 1e9, best = -1.0, dc = 1e9;
  for(int i = 0; i < 27; i++){
    vec3 id = clamp(c0 + vec3(i % 3, (i / 3) % 3, i / 9) - 1.0, vec3(-nfN), vec3(nfN));
    if(max(abs(id.x), max(abs(id.y), abs(id.z))) < nfN - 0.5) continue;   // セグメントを持つのは外周の層の神経だけ
    float key = nf_cellKey(id);
    if(key == best) continue;
    vec3 st = nf_site(id);
    float d = length(w - st);
    if(d < d1){ d2 = d1; d1 = d; best = key; dc = length(f - st); } else if(d < d2) d2 = d;
  }
  return vec3(best, d2 - d1, dc);
}
// 細胞の中の小器官 (ずらした格子に 1 つずつ、出るかは乱数)。x = 暗さ、y = 明るさ
vec2 nf_organelle(vec2 q, float px){
  vec2 r = vec2(0.0);
  // ミトコンドリア: 細長い楕円、二重の膜の縁と、長い向きに直交するひだ (クリステ)
  for(int L = 0; L < 2; L++){
    float cs = L == 0 ? 1.15 : 1.6;
    vec2 g = (q + float(L) * vec2(3.7, 1.9)) / cs;
    vec2 id = floor(g), lc = (fract(g) - 0.5) * cs;
    vec3 h = nf_h3(dot(id, vec2(7.13, 3.71)) + float(L) * 11.0);
    if(h.x > 0.4) continue;
    float an = h.y * 6.2832;
    vec2 ax = vec2(cos(an), sin(an));
    float len = 0.36 + 0.24 * h.z, wid = 0.12 + 0.05 * h.x;
    vec2 o = lc - (h.yz - 0.5) * (cs * 0.5 - len - 0.05) * 2.0;
    vec2 e = vec2(dot(o, ax), dot(o, vec2(-ax.y, ax.x)));
    e.y += 0.04 * sin(e.x * 6.0 + h.z * 9.0);   // 少し曲げる
    float d = length(e / vec2(len, wid)) - 1.0;
    float dd = d * wid;   // おおよその距離
    float rim = 1.0 - smoothstep(0.012, 0.012 + 1.2 * px, abs(dd + 0.02));
    float inside = 1.0 - smoothstep(-px, px, dd);
    float cris = pow(0.5 + 0.5 * sin(e.x * 38.0 + 3.0 * sin(e.y * 20.0) + h.z * 6.0), 4.0) * (1.0 - smoothstep(-0.06, -0.02, dd));
    r.x = max(r.x, max(rim * 0.8, inside * (0.18 + 0.5 * cris * (1.0 - smoothstep(0.03, 0.07, px)))));
  }
  // 小胞: 小さな輪 (膜は暗く、中は明るい)。集まって出る所と出ない所がある
  float pool = smoothstep(0.45, 0.75, nf_n2(q * 0.55 + 4.0));
  vec2 g = q / 0.17;
  vec2 id = floor(g), lc = (fract(g) - 0.5) * 0.17;
  vec3 h = nf_h3(dot(id, vec2(5.31, 9.17)) + 2.0);
  if(h.x < pool * 0.8){
    float rr = 0.032 + 0.016 * h.y;
    float d = length(lc - (h.yz - 0.5) * 0.07) - rr;
    float vis = 1.0 - smoothstep(0.03, 0.06, px);
    r.x = max(r.x, (1.0 - smoothstep(0.008, 0.008 + px, abs(d))) * 0.5 * vis);
    r.y = max(r.y, (1.0 - smoothstep(-px, px, d + 0.01)) * 0.12 * vis);
  }
  return r;
}
// バイオパンクの面: 黒地に、膜のきわから内側へにじむネオンの細胞、芯の白い発光膜、拍で脈打つ葉脈、波紋を出す核、
// 薄いハーフトーンと六角の格子
vec4 nf_faceBio(vec3 f, int ax, float px){
  vec2 q0 = ax == 0 ? f.yz : (ax == 1 ? f.xz : f.xy);
  vec2 q = q0 + float(ax) * 17.0;
  vec3 tr = nf_terrS(f);
  float m = tr.y;
  // ネオンの色は 4 色から (酸っぱい緑・マゼンタ・シアン・琥珀)
  float hk = nf_h1(tr.x * 3.3);
  vec3 neon = hk < 0.3 ? vec3(0.55, 1.0, 0.15) : (hk < 0.55 ? vec3(1.0, 0.15, 0.75) : (hk < 0.8 ? vec3(0.1, 0.9, 1.0) : vec3(1.0, 0.65, 0.1)));
  float beat = 1.0 + nfKick * 1.5;
  vec3 col = vec3(0.012, 0.015, 0.02);
  // 細胞の内側へにじむ光 (膜のきわほど明るい) と、中心へ向かう暗がり
  col += neon * (0.55 * exp(-m * 5.0) + 0.08) * (0.6 + 0.4 * beat);
  // ハーフトーン: 細胞の色の点、大きさは細胞のむらで変わる
  float fb = 0.6 * nf_n2(q * 1.4) + 0.4 * nf_n2(q * 3.3 + 4.0);
  vec2 hg = fract(q * 6.0) - 0.5;
  float dotr = 0.12 + 0.3 * fb * smoothstep(0.05, 0.6, m);
  col += neon * 0.25 * (1.0 - smoothstep(dotr - 0.08, dotr + 0.08, length(hg))) * (1.0 - smoothstep(0.03, 0.08, px));
  // 六角の格子 (細い線)
  vec2 hq = q * 2.2;
  vec2 hr = vec2(1.0, 1.732);
  vec2 ha = mod(hq, hr) - hr * 0.5, hb = mod(hq - hr * 0.5, hr) - hr * 0.5;
  vec2 hh = dot(ha, ha) < dot(hb, hb) ? ha : hb;
  float hx = 0.5 - max(abs(hh.x), dot(abs(hh), normalize(vec2(1.0, 1.732))));
  col += neon * 0.18 * (1.0 - smoothstep(0.0, 0.02 + px * 2.2, hx)) * smoothstep(0.1, 0.4, m);
  // 葉脈: うねった筋が光り、拍で根元から先へ脈が走る
  float vn = nf_n2(q * 1.6 + 2.0 * vec2(nf_n2(q * 0.7), nf_n2(q * 0.7 + 3.0)));
  float vein = pow(1.0 - abs(2.0 * vn - 1.0), 14.0);
  float pulse = 0.5 + 0.5 * sin(vn * 40.0 - nfClock * 6.0);
  col += mix(neon, vec3(1.0), 0.35) * vein * (0.5 + 0.9 * pulse) * beat * smoothstep(0.06, 0.25, m);
  // 細胞膜: 芯の白い発光線とにじみ
  float mw = max(0.03, 0.7 * px);
  float core = 1.0 - smoothstep(mw * 0.5, mw * 1.3, m);
  col += neon * exp(-m / (mw * 4.0)) * 0.9 * beat;
  col = mix(col, vec3(1.0, 0.98, 0.95), core * 0.85);
  // 核: 同心円の波紋を出す
  float rings = pow(0.5 + 0.5 * sin(tr.z * 28.0 - nfClock * 5.0), 8.0) * exp(-tr.z * 2.2) * smoothstep(0.1, 0.3, m + 0.2);
  col += neon * rings * 0.9 * beat;
  float nuc = 1.0 - smoothstep(0.12, 0.12 + 2.0 * px, tr.z);
  float nucR = 1.0 - smoothstep(0.012, 0.012 + 1.2 * px, abs(tr.z - 0.2));
  col = mix(col, vec3(1.0), nuc);
  col = mix(col, neon * 1.5, nucR);
  // 面の縁は軸の色
  float e = nfBh - max(abs(q0.x), abs(q0.y));
  col = mix(col, NF_AXC[ax], (1.0 - smoothstep(px, 2.5 * px, e)) * 0.9);
  return vec4(col, 1.0);
}
// 胞 B の面の絵 (rgb, alpha)。f = 面の上の位置 (nfBh 倍)、ax = 面の法線の軸。
// 電子顕微鏡の断面に寄せる: ざらついた灰色の細胞質、二重の細胞膜の境界、ミトコンドリアと小胞、その上に細胞の色を透かして重ねる
vec4 nf_face(vec3 f, int ax, float px){
  if(uFaceStyle > 0.5) return nf_faceBio(f, ax, px);
  vec2 q = ax == 0 ? f.yz : (ax == 1 ? f.xz : f.xy);
  q += float(ax) * 17.0;
  // 細胞質: 大きなむら + 細かな粒
  float fb = 0.5 * nf_n2(q * 1.3) + 0.3 * nf_n2(q * 3.1 + 2.0) + 0.2 * nf_n2(q * 7.3 + 5.0);
  float sp = nf_n2(q * 23.0) * (1.0 - smoothstep(0.02, 0.06, px));
  float fi = 1.0 - abs(2.0 * nf_n2(q * vec2(5.0, 1.7) + fb * 2.5) - 1.0);   // 細い繊維のすじ (細胞骨格)
  float gray = 0.44 + 0.2 * fb + 0.1 * (sp - 0.5) - 0.07 * pow(fi, 6.0);
  vec3 tr = nf_terrS(f);
  float m = tr.y;
  // 細胞の内側ほど少し明るく、膜の近くは暗く沈む
  gray *= 0.8 + 0.2 * smoothstep(0.0, 0.7, m);
  // 小器官 (膜から離れた所だけ)
  vec2 og = nf_organelle(q, px) * smoothstep(0.08, 0.2, m);
  gray = gray * (1.0 - og.x * 0.75) + og.y;
  // 二重の細胞膜: 隣の細胞との間の明るい隙間を、暗い膜 2 本がはさむ
  float mw = max(0.03, 0.8 * px);
  float mem = exp(-pow((m - mw * 1.6) / mw, 2.0)) + 0.55 * exp(-pow((m - mw * 3.6) / (mw * 0.9), 2.0));
  float gap = 1.0 - smoothstep(mw * 0.4, mw * 1.0, m);
  gray = mix(gray, 0.12, clamp(mem, 0.0, 1.0) * 0.9);
  gray = mix(gray, 0.62, gap * 0.6);
  // 細胞の色は透かして重ねる (灰色の濃淡を残す)
  vec3 cc = nf_cellCol(tr.x);
  float tint = clamp(uFill * 0.01 + 0.15, 0.0, 1.0) * smoothstep(mw * 0.5, mw * 4.0, m);
  vec3 col = gray * mix(vec3(1.0), cc * 1.25 + 0.2, tint * 0.5);
  // 軸索がつながる所 (シナプス): 暗い縁の中に明るい点
  float ring = 1.0 - smoothstep(0.01, 0.01 + 1.2 * px, abs(tr.z - 0.14));
  float sock = 1.0 - smoothstep(0.1, 0.1 + 2.0 * px, tr.z);
  col = mix(col, vec3(0.08), ring * 0.8);
  col = mix(col, cc * 1.3 + 0.35, sock);
  vec2 qe = ax == 0 ? f.yz : (ax == 1 ? f.xz : f.xy);
  float e = nfBh - max(abs(qe.x), abs(qe.y));
  col = mix(col, NF_AXC[ax], (1.0 - smoothstep(px, 2.5 * px, e)) * 0.9);
  return vec4(col, 1.0);
}

// 光線と線分の最も近い所。x = 3 次元での距離、y = 光線の上の奥行き、z = 線分の上の割合
vec3 nf_rseg(vec3 ro, vec3 rd, vec3 a, vec3 b){
  vec3 ba = b - a, oa = ro - a;
  float bb = dot(ba, ba), rb = dot(rd, ba);
  float sg = bb < 1e-10 ? 0.0 : clamp((dot(ba, oa) - rb * dot(rd, oa)) / max(bb - rb * rb, 1e-6), 0.0, 1.0);
  vec3 c = a + ba * sg;
  float t = max(dot(c - ro, rd), 0.1);
  return vec3(length(ro + rd * t - c), t, sg);
}

// セルのブロックの高さ (胞の座標、外向きが正)。拍ごとに新しい乱数の高さへなめらかに移る
float nf_blockH(float key){
  float amp = uBump * 0.01 * 0.12;
  float b = floor(nfClock), fr = smoothstep(0.0, 0.4, fract(nfClock));
  float h0 = nf_h1(key * 1.7 + b * 7.31) * 2.0 - 1.0, h1 = nf_h1(key * 1.7 + (b + 1.0) * 7.31) * 2.0 - 1.0;
  return amp * mix(h0, h1, fr);
}

vec4 nf_poly(vec3 ro, vec3 rd, float D){
  float N = nfN, bh = nfBh;
  float lt[8];
  vec4 lc[8];
  int n = 0;

  // 胞 A: 神経を胞の座標で測る
  vec3 u0, e; vec4 io;
  nf_cellRay(ro, rd, D, -1.0, u0, e, io);
  float lamHit = 1e9;
  vec3 glow = vec3(0.0);
  if(io.y > max(io.x, 0.0)){
    float lam = max(io.x, 0.0);
    int STEPS = 110 + int(uSeed * 0.0);
    for(int i = 0; i < STEPS; i++){
      vec3 q = (u0 + e * lam) * bh;
      float d = nf_map(q, N);
      if(nfNd < 0.02){ lamHit = lam; break; }
      float dq = max(d * 0.85, 0.002);
      if(uGlow > 0.0 && nfNd < 0.25) glow += nf_cellCol(nfCellKey) * exp(-max(nfNd, 0.0) * 18.0) * min(dq, 0.1) * 0.25;
      lam += dq / bh;
      if(lam > io.y) break;
    }
  }
  float tHit = 1e9;
  if(lamHit < 1e8){
    vec3 uh = u0 + e * lamHit;
    float key = nfCellKey;
    vec3 xh = nf_cellX(uh, -1.0);
    tHit = dot(xh - ro, rd);
    vec3 nn = nf_normal(uh * bh, N);
    vec3 base = nf_cellCol(key);
    vec3 L = normalize(vec3(0.5, 0.8, 0.3));
    float diff = clamp(dot(nn, L), 0.0, 1.0);
    float rim = pow(1.0 - clamp(abs(dot(nn, e)), 0.0, 1.0), 3.0);
    vec3 col = base * (0.25 + 0.75 * diff) + rim * base * 0.5;
    // Material-only begin
    if(uMat > 0.0 && uMatAmt > 0.0){
      // Differentiate the 4D projection: local neuron coordinates -> world.
      vec4 mp4 = nfR4 * vec4(uh, -1.0);
      float den = NF_S - mp4.w;
      mat3 jac = mat3(nfR4[0].xyz * den + mp4.xyz * nfR4[0].w,
                      nfR4[1].xyz * den + mp4.xyz * nfR4[1].w,
                      nfR4[2].xyz * den + mp4.xyz * nfR4[2].w) * (NF_S / (den * den));
      mat3 nm = mat3(1.0);
      vec3 mn = nn, mv = -e;
      // At a collapsed projection use the finite local N/V pair together.
      if(abs(determinant(jac)) > 0.000001){
        nm = transpose(inverse(jac));
        mn = normalize(nm * nn);
        mv = -rd;
      }
      col = vjMaterial(col, uh * bh, mn, mv, nn, nm);
    }
    // Material-only end
    col *= 1.0 + nfKick * 0.4;
    lt[n] = tHit; lc[n] = vec4(col, vjMaterialAlpha(1.0)); n++;
    vjDepth = clamp(1.0 - (tHit - (D - bh * 2.5)) / (bh * 5.0), 0.0, 1.0);
  }
  float ga = dot(glow * uGlow * 0.01, vec3(0.33)) * 2.0;
  if(ga > 0.002){ lt[n] = min(tHit, D) - 0.01; lc[n] = vec4(glow * uGlow * 0.01 / max(ga, 1e-3) * (1.0 + nfKick), clamp(ga, 0.0, 1.0)); n++; }

  // 胞 A の中の 3 枚の断面の板
  if(uSheet > 0.0 && io.y > max(io.x, 0.0)) for(int a = 0; a < 3; a++){
    if(abs(e[a]) < 1e-5) continue;
    float lam = (nfPl[a] / bh - u0[a]) / e[a];
    if(lam < max(io.x, 0.0) || lam > io.y || lam > lamHit) continue;
    vec3 u = u0 + e * lam;
    vec2 q = (a == 0 ? u.yz : (a == 1 ? u.xz : u.xy)) * bh;
    float tp = dot(nf_cellX(u, -1.0) - ro, rd);
    vec4 sl = nf_slice(q, a, tp * 0.0015);
    lt[n] = tp; lc[n] = vec4(sl.rgb, sl.a * uSheet * 0.01 * 0.7); n++;
  }

  // 胞 B: 手前と奥の面に、神経ごとのセグメント
  vec3 v0, eb; vec4 iob;
  nf_cellRay(ro, rd, D, 1.0, v0, eb, iob);
  if(uPoly > 0.0 && iob.y > max(iob.x, 0.0)) for(int f = 0; f < 2; f++){
    float lam = f == 0 ? iob.x : iob.y;
    if(lam <= 0.0) continue;
    int a = int(f == 0 ? iob.z : iob.w);
    vec3 u = v0 + eb * lam;
    float tt = dot(nf_cellX(u, 1.0) - ro, rd);
    float shade = 1.0;
    if(uBump > 0.0){
      // セルのブロックの浮き沈み: 見る向きに合わせて天面をずらして描き (視差)、ずらした先が別のセルなら段差の側面として暗くする
      float sgn = u[a] > 0.0 ? 1.0 : -1.0;
      float k0 = nf_terrS(u * bh).x;
      float h0 = nf_blockH(k0);
      float en = eb[a];
      vec3 u1 = u + eb * clamp(sgn * h0 / (sign(en) * max(abs(en), 0.2)), -0.4, 0.4);
      u1[a] = sgn;
      float k1 = nf_terrS(u1 * bh).x;
      float h1 = nf_blockH(k1);
      float amp = uBump * 0.01 * 0.12;
      shade = 0.8 + 0.45 * h0 / max(amp, 1e-4);   // 高いブロックほど明るい
      if(k1 != k0) shade = 0.3 + 0.2 * clamp((h1 - h0) / max(amp, 1e-4), -1.0, 1.0);   // 段差の側面
      else u = u1;
    }
    vec4 sl = nf_face(u * bh, a, tt * 0.0015);
    sl.rgb *= shade;
    lt[n] = tt; lc[n] = vec4(sl.rgb, sl.a * uPoly * 0.01 * (f == 0 ? 0.3 : 0.85)); n++;
  }

  // 軸索: 神経の細胞体 (胞 A) から胞 B の面の自分のセグメントまで。両端を胞に固定するので、回して内外が入れ替わってもつながったまま。
  // 形は本物の軸索に寄せる: うねりながら細くなる管、数珠状のふくらみ (バリコシティ)、途中の側枝、先端で分かれる終末の枝とふくらみ
  if(uAxon > 0.0){
    float m = 2.0 * N + 1.0;
    int CNT = int(m * m * m + 0.5);
    float bestW = 0.0, bestT = 1e9;
    vec3 bestC = vec3(0.0);
    for(int i = 0; i < CNT; i++){
      float fi = float(i);
      vec3 id = vec3(mod(fi, m), mod(floor(fi / m), m), floor(fi / (m * m))) - N;
      if(max(abs(id.x), max(abs(id.y), abs(id.z))) < N - 0.5) continue;   // 軸索を出すのは外周の層の神経 (面にセグメントを持つもの) だけ
      float key = nf_cellKey(id);
      float g = clamp(nfG * 1.35 - nf_h1(key * 5.3) * 0.35, 0.0, 1.0);
      if(g <= 0.0) continue;
      vec3 xa = nf_cellX(nf_soma(id) / bh, -1.0), xb = nf_cellX(nf_site(id) / bh, 1.0);
      vec3 ax = xb - xa;
      float L = length(ax);
      if(L < 1e-3) continue;
      vec3 dir = ax / L;
      float amp = 0.07 * L;
      vec3 cr = nf_rseg(ro, rd, xa, xb);
      float pxw = cr.y * 0.0011 / max(bgZoom, 0.001);   // その奥行きでの 1 画素の長さ
      if(cr.x > amp * 1.15 + 0.16 * L + 0.06 + 3.0 * pxw) continue;   // 遠い軸索は細かく測らない
      bool nearMain = cr.x < amp * 1.15 + 0.05 + 2.0 * pxw;
      vec3 n1 = normalize(cross(dir, abs(dir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), n2 = cross(dir, n1);
      vec3 ph = nf_h3(key * 3.17) * 6.2832;
      float rA = mix(0.03, 0.05, nfBody) * nfThick, rB = mix(0.012, 0.022, nfBody) * nfThick;
      // 本線 (6 つの区間)。うねりは両端で 0 にして、細胞体とセグメントの位置はずらさない
      vec3 pPrev = xa;
      float sPrev = 0.0;
      if(nearMain) for(int k = 1; k <= 6; k++){
        float sk = float(k) / 6.0 * g;
        float env = sin(3.14159 * sk);
        vec3 pk = xa + ax * sk + env * amp * (n1 * (0.6 * sin(sk * 6.3 + ph.x) + 0.4 * sin(sk * 15.1 + ph.y)) + n2 * (0.6 * sin(sk * 5.1 + ph.z) + 0.4 * sin(sk * 13.7 + ph.x)));
        vec3 rs = nf_rseg(ro, rd, pPrev, pk);
        float sv = mix(sPrev, sk, rs.z);
        float bead = pow(max(0.0, sin(sv * L * 7.0 + ph.y)), 10.0);   // 数珠状のふくらみ
        float r = max(mix(rA, rB, sv) * (1.0 + 0.9 * bead), 0.6 * pxw);
        float cov = 1.0 - smoothstep(r - 0.5 * pxw, r + 0.5 * pxw, rs.x);
        if(cov > bestW + 0.05 || (cov > 0.5 && rs.y < bestT)){
          float sh = sqrt(max(0.0, 1.0 - rs.x * rs.x / (r * r)));
          bestW = cov; bestT = rs.y; bestC = nf_cellCol(key) * (0.35 + 0.8 * sh) + pow(sh, 8.0) * 0.3;
        }
        pPrev = pk; sPrev = sk;
      }
      // 途中の側枝 (本線の 4 割の所から、ゆるく曲がって 2 区間)
      if(g > 0.4){
        float s0 = 0.4;
        vec3 p0 = xa + ax * s0 + sin(3.14159 * s0) * amp * (n1 * (0.6 * sin(s0 * 6.3 + ph.x) + 0.4 * sin(s0 * 15.1 + ph.y)) + n2 * (0.6 * sin(s0 * 5.1 + ph.z) + 0.4 * sin(s0 * 13.7 + ph.x)));
        float side = ph.z > 3.14 ? 1.0 : -1.0;
        float cl = 0.16 * L * clamp((g - 0.4) / 0.4, 0.0, 1.0);
        if(nf_rseg(ro, rd, p0, p0).x < cl + 0.05 + 2.0 * pxw){
        vec3 p1 = p0 + normalize(dir * 0.7 + n1 * side * 0.8 + n2 * 0.3) * cl * 0.55;
        vec3 p2 = p1 + normalize(dir * 0.9 + n1 * side * 0.3 - n2 * 0.4) * cl * 0.45;
        for(int k = 0; k < 2; k++){
          vec3 rs = k == 0 ? nf_rseg(ro, rd, p0, p1) : nf_rseg(ro, rd, p1, p2);
          float r = max(rB * (k == 0 ? 0.9 : 0.6), 0.5 * pxw);
          float cov = 1.0 - smoothstep(r - 0.5 * pxw, r + 0.5 * pxw, rs.x);
          if(cov > bestW + 0.05 || (cov > 0.5 && rs.y < bestT)){
            float sh = sqrt(max(0.0, 1.0 - rs.x * rs.x / (r * r)));
            bestW = cov; bestT = rs.y; bestC = nf_cellCol(key) * (0.35 + 0.8 * sh);
          }
        }
        }
      }
      // 終末の枝: 先端から 3 本に分かれ、それぞれの先に小さなふくらみ (シナプスの終末)
      if(g > 0.85 && nf_rseg(ro, rd, xb, xb).x < 0.07 * L + 0.06 + 2.0 * pxw){
        float tg = clamp((g - 0.85) / 0.15, 0.0, 1.0);
        for(int k = 0; k < 3; k++){
          vec3 rr = nf_h3(key * 1.91 + float(k) * 4.7) - 0.5;
          vec3 tip = xb + normalize(-dir * 0.25 + n1 * rr.x * 2.0 + n2 * rr.y * 2.0) * (0.035 + 0.03 * rr.z) * L * tg;
          vec3 rs = nf_rseg(ro, rd, xb, tip);
          float r = max(rB * 0.55, 0.45 * pxw);
          float cov = 1.0 - smoothstep(r - 0.5 * pxw, r + 0.5 * pxw, rs.x);
          vec3 bt = nf_rseg(ro, rd, tip, tip);
          float rb2 = max(rB * 1.8, 0.9 * pxw);
          float cb = 1.0 - smoothstep(rb2 - 0.5 * pxw, rb2 + 0.5 * pxw, bt.x);
          if(cb > cov){ cov = cb; rs = bt; r = rb2; }
          if(cov > bestW + 0.05 || (cov > 0.5 && rs.y < bestT)){
            float sh = sqrt(max(0.0, 1.0 - rs.x * rs.x / (r * r)));
            bestW = cov; bestT = rs.y; bestC = nf_cellCol(key) * (0.45 + 0.8 * sh) + pow(sh, 6.0) * 0.35;
          }
        }
      }
    }
    if(bestW > 0.0){ lt[n] = bestT; lc[n] = vec4(bestC * (1.0 + nfKick * 0.6), bestW * uAxon * 0.01); n++; }
  }

  // 手前から順に並べて重ねる
  for(int i = 0; i < 7; i++) for(int j = 0; j < 7; j++){
    if(j + 1 < n && lt[j + 1] < lt[j]){ float tq = lt[j]; lt[j] = lt[j + 1]; lt[j + 1] = tq; vec4 cq = lc[j]; lc[j] = lc[j + 1]; lc[j + 1] = cq; }
  }
  vec3 acc = vec3(0.0);
  float aa = 0.0;
  for(int i = 0; i < 8; i++){
    if(i >= n) break;
    acc += (1.0 - aa) * lc[i].a * lc[i].rgb;
    aa += (1.0 - aa) * lc[i].a;
  }

  // 4 次元の立方体の 32 本の辺 (向きの色: X 赤 / Y 緑 / Z 青 / W = 胞 A と B をつなぐ辺は白)
  float lw = 0.0;
  vec3 lcol = vec3(0.0);
  int E = 64 + int(uSeed * 0.0);
  for(int i = 0; i < E; i++){
    int v = i / 4, dim = i - v * 4;
    if(((v >> dim) & 1) == 1) continue;
    vec4 c4 = vec4(v & 1, (v >> 1) & 1, (v >> 2) & 1, (v >> 3) & 1) * 2.0 - 1.0;
    vec4 c5 = c4; c5[dim] = 1.0;
    vec3 a = nf_p4(nfR4 * c4) * bh, b = nf_p4(nfR4 * c5) * bh;
    float dl = nf_rayLine(ro, rd, a, b, 1e9);
    float l = 1.0 - smoothstep(0.0012, 0.0028, dl / max(bgZoom, 0.001));
    if(l > lw){ lw = l; lcol = dim == 3 ? vec3(0.9) : NF_AXC[dim]; }
  }
  float la = lw * max(uBox, 30.0) * 0.01 * 0.85;
  acc = acc * (1.0 - la) + lcol * la;
  aa = aa * (1.0 - la) + la;
  return vec4(acc / max(aa, 1e-4), aa);
}

vec3 bg_neuro_forest(vec2 fc){
  float bt = getBeat();
  bool isFr = isFree();
  float clk = isFr ? time : bt;
  float pulse = isFr ? 0.0 : pow(1.0 - fract(bt), 3.0);
  pulse = max(pulse, clamp(iAudio, 0.0, 1.0));
  nfKick = pulse * max(uKick, 0.0) * 0.01;
  nfClock = clk;

  nfSeed = floor(max(uSeed, 0.0) + 0.5);
  nfThick = max(uThick, 1.0) * 0.01 * (1.0 + nfKick * 0.35);
  nfBody = clamp(uBody * 0.01, 0.0, 1.0);
  nfReachK = max(uReach, 1.0) * 0.01;
  nfWob = max(uWobble, 0.0) * 0.01;
  float life = max(uLife, 0.5);
  float gw = clamp(uGrow * 0.01, 0.0, 1.0);
  nfG = gw <= 0.001 ? 1.0 : clamp(fract(clk / life) / gw, 0.0, 1.0);
  nfN = clamp(floor(uGridN + 0.5), 1.0, 3.0);
  nfBh = NF_CELL * (nfN + 0.5);   // 立方体の半分の大きさ
  // 3 枚の断面は立方体を行き来する (互いに位相をずらす)
  float sw = 2.0 * max(uSweep, 0.5);
  nfPl = vec3(mix(-nfBh, nfBh, nf_tri(clk / sw + 0.66)), mix(-nfBh, nfBh, nf_tri(clk / sw + 0.33)), mix(nfBh, -nfBh, nf_tri(clk / sw)));

  // 多胞体: XW・YW・ZW 平面の回転 (速さを互いにずらし、内外の入れ替わりが同じ形で繰り返さないように)
  float ps = max(uPolySpin, 0.0) * 0.01;
  vec3 a4 = time * ps * vec3(0.23, 0.17, 0.13) + vec3(0.6, 1.7, 2.9) + nfSeed;
  vec3 c4 = cos(a4), s4 = sin(a4);
  mat4 rxw = mat4(c4.x, 0.0, 0.0, s4.x,  0.0, 1.0, 0.0, 0.0,  0.0, 0.0, 1.0, 0.0,  -s4.x, 0.0, 0.0, c4.x);
  mat4 ryw = mat4(1.0, 0.0, 0.0, 0.0,  0.0, c4.y, 0.0, s4.y,  0.0, 0.0, 1.0, 0.0,  0.0, -s4.y, 0.0, c4.y);
  mat4 rzw = mat4(1.0, 0.0, 0.0, 0.0,  0.0, 1.0, 0.0, 0.0,  0.0, 0.0, c4.z, s4.z,  0.0, 0.0, -s4.z, c4.z);
  nfR4 = rxw * ryw * rzw;

  float zm = max(bgZoom, 0.001);
  vec4 r;
  vec2 uv;
  float lay = floor(uLayout + 0.5);
  if(lay != 1.0){
    uv = (fc - 0.5 * resolution) / max(resolution.y, 1.0);
    uv = uv / zm + bgCamPx / max(resolution.y, 1.0);
    r = nf_view3d(uv, false, lay >= 2.0);
  } else {
    // 4 分割: 左上 XY / 右上 XZ / 左下 YZ / 右下 3D
    vec2 hres = 0.5 * resolution;
    vec2 qd = step(hres, fc);
    vec2 loc = fc - qd * hres;
    uv = (loc - 0.5 * hres) / max(hres.y, 1.0);
    uv = uv / zm + bgCamPx / max(hres.y, 1.0);
    if(qd.x > 0.5 && qd.y < 0.5) r = nf_view3d(uv, true, false);
    else {
      int ax = qd.y > 0.5 ? (qd.x < 0.5 ? 2 : 1) : 0;
      float sc = nfBh * 2.3;
      r = nf_slice(uv * sc, ax, sc / max(hres.y, 1.0) / zm);
    }
    // パネルの仕切り
    float sep = 1.0 - smoothstep(0.5, 1.5, min(abs(fc.x - hres.x), abs(fc.y - hres.y)));
    r = vec4(mix(r.rgb, vec3(0.35), sep), max(r.a, sep));
  }

  // Slot A は暗い地 (Slot B では透過)
  vec3 bg = vec3(0.012, 0.014, 0.02) + 0.02 * (1.0 - length(uv));
  float k = max(uSlotIsA, uFx3dMatte);
  bgAlpha = max(r.a, uFx3dMatte);
  return clamp(mix(bg * k, r.rgb, r.a), 0.0, 1.0);
}
