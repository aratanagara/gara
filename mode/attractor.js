'use strict';
/* STRANGE ATTRACTORS engine — vj の Code (kind:'attractor')。
   元ネタ: 「Nine kinds of chaos」(cosmosarcive) の図版。9 種のストレンジアトラクタ
   (Lorenz / Chen / Lü / Rössler / Chua / Dadras / Thomas / Halvorsen / Aizawa) の軌跡を、FUDE と同じ毛筆 (InkBrush) で描く。
   - 軌道: 同じ出発点から 2 つの粒 A / B を出し、B だけ少しずらす (カオスなので分かれていく)。周期 (Cycle 拍) の頭で出発し、
     先頭が進むにつれて尾が伸び、最後に尾が先頭へ縮んで消える。次の周期は出発点を少し変える。
     積分 (RK4) は周期ごとに 1 回だけ行い、各ステップを 3 次エルミートで分割した点列を持つ。毎フレームは回転・投影・切り出しだけ。
   - 筆: 粒の軌跡 1 本 = 筆の 1 画 (先頭 = 書き出し、尾 = はらい)。太さ・はらい・かすれ・にじみは FUDE と同じ値で動く。
     平筆のリボン: 軌道の曲がる向き (フレネルの法線。周期の中で向きを連続させる) を筆の幅の向きにとり、画面に対して寝るほど細く、
     裏を向くと淡くなる (Ribbon / Back Tone)。毛の筋は軌跡に貼り付けてあり、尾が縮んでも流れない。
   - 2 粒のあいだには膜を張る (Membrane)。粒 B と膜は淡墨 (Ink 2) 寄り (B Tone)。
   - 3D: カメラが軌跡のまわりを回る (Spin = 16 拍で 1 周 × 値) / 見下ろす (Tilt X) / 振る (Tilt Y) / 遠近 (Persp)。奥ほど細く淡い (Depth)。
   - Grid で 3×3 に 9 種を並べる (図版と同じ並び)。
   IF: init(gl) / update() / render({fbo,w,h,slot,beat,clock,opaque}) / restart() / P / PDefaults */

// 物理座標の中心 / 外接半径 / 刻み / 出発点 / おおよそのリアプノフ指数
const ATR_NAMES = ['Lorenz', 'Chen', 'Lü', 'Rössler', 'Chua', 'Dadras', 'Thomas', 'Halvorsen', 'Aizawa'];
const ATR_C = [[0.214, 0.203, 24.107], [-0.494, 0.268, 26.857], [-0.401, -0.584, 22.015], [1.163, -1.473, 11.35], [0, 0, 0],
               [-0.396, -2.04, 0.954], [-0.034, -0.008, -0.017], [-3.469, -3.472, -3.475], [-0.006, 0.037, 0.741]];
const ATR_R = [32.3, 37.0, 32.1, 15.7, 4.2, 23.8, 4.7, 13.1, 1.52];
const ATR_DT = [0.05, 0.016, 0.02, 0.15, 0.04, 0.022, 0.4, 0.025, 0.05];
const ATR_X0 = [[-4.505, -7.758, 13.374], [-8.134, -8.957, 22.965], [2.663, 0.326, 23.648], [-1.876, 2.889, 0.478], [1.909, 0.111, -2.365],
                [8.028, 1.482, 4.312], [-0.124, -3.613, -2.511], [-9.196, -5.621, 3.164], [0.134, -0.301, 1.347]];
const ATR_LAM = [0.85, 2.0, 1.2, 0.07, 0.3, 0.3, 0.04, 0.54, 0.08];
const ATR_SUB = 4;          // 1 ステップの分割数 (Grid では 2)
const ATR_EM = 0.5;         // 正規化した軌跡 (外接半径 1) → 筆の座標 (em。1 em = セルの高さの 0.84)

function atrF(o, x, y, z, id){
  switch(id){
    case 0: o[0] = 10*(y - x); o[1] = x*(28 - z) - y; o[2] = x*y - 2.6666667*z; break;               // Lorenz
    case 1: o[0] = 35*(y - x); o[1] = -7*x - x*z + 28*y; o[2] = x*y - 3*z; break;                     // Chen
    case 2: o[0] = 36*(y - x); o[1] = -x*z + 20*y; o[2] = x*y - 3*z; break;                           // Lü
    case 3: o[0] = -y - z; o[1] = x + 0.2*y; o[2] = 0.2 + z*(x - 5.7); break;                          // Rössler
    case 4: { const f = -0.7142857*x - 0.2142857*(Math.abs(x + 1) - Math.abs(x - 1));                  // Chua (double scroll)
              o[0] = 15.6*(y - x - f); o[1] = x - y + z; o[2] = -28*y; break; }
    case 5: o[0] = y - 3*x + 2.7*y*z; o[1] = 1.7*y - x*z + z; o[2] = 2*x*y - 9*z; break;              // Dadras
    case 6: o[0] = Math.sin(y) - 0.18*x; o[1] = Math.sin(z) - 0.18*y; o[2] = Math.sin(x) - 0.18*z; break;   // Thomas
    case 7: o[0] = -1.4*x - 4*y - 4*z - y*y; o[1] = -1.4*y - 4*z - 4*x - z*z; o[2] = -1.4*z - 4*x - 4*y - x*x; break;   // Halvorsen
    default: { const z3 = z*z*z/3;                                                                       // Aizawa
              o[0] = (z - 0.7)*x - 3.5*y; o[1] = 3.5*x + (z - 0.7)*y;
              o[2] = 0.6 + 0.95*z - z3 - (x*x + y*y)*(1 + 0.25*z) + 0.1*z*x*x*x; }
  }
  return o;
}

const Attractor = {
  gl:null, initialized:false,
  strokeProg:null, memProg:null, compProg:null,
  vao:null, vbo:null, ibo:null, indexCount:0,
  memVAO:null, memVBO:null, memIBO:null, memCount:0,
  emptyVAO:null,
  inkFBO:null, inkTex:null, inkW:0, inkH:0,
  startTime:0,
  _vt:[{ id:0, st:null, mul:null }], _orbits:new Map(), _btOff:0, _restart:false, _bleedPick:0, _seg:null,
  _bufs:{}, _V:null, _I:null,

  // ── パラメータ。筆・毛・墨・紙・色・動きは FUDE と同じ名前・意味 (InkBrush)。数値は uniform に渡す直前に App.deadParam を通す ──
  P:{
    ...InkBrush.defaults(),
    // 軌跡の筆に合わせた既定 (FUDE の 1 文字より細く長い線)
    width:0.25, fontWidth:0, nib:0, entry:0.4, taperIn:0.3, taperOut:8, taperPow:1.4, harai:1, tome:0.6, corner:0.2,
    pressure:0.45, wobble:0.05, kasure:0.8, dryStart:0.35, refill:1, bleed:0.15, pool:0.12, overlap:0.2,
    attractor:0,      // アトラクタの種類 (ATR_NAMES の番号。Grid では無効)
    auto:0,           // 1 = 周期ごとに次の種類へ進める
    grid:0,           // 1 = 3×3 に 9 種を並べる
    cellColor:0,      // 1 = Grid の 9 マスを別々の色にする
    cycle:16,         // 1 周期の長さ (拍)
    steps:240,        // 周期の積分ステップ数 (Grid では 6 割)
    trail:85,         // 尾の長さ (周期の何 % ぶん)
    diverge:70,       // 2 粒が大きく分かれる位置 (周期の何 %)
    seed:0,           // 出発点のずらし方
    ribbon:0.85,      // 平筆のリボン: 面が画面に寝るほど細くなる量
    twist:0,          // リボンのねじれの追加 (周期の中での回転数)
    backTone:0.5,     // リボンの裏の淡さ
    toneB:0.45,       // 粒 B の濃さ (低いほど Ink 2 へ寄る)
    membrane:0.35,    // 2 粒のあいだの膜の濃さ
    memGrain:4,       // 膜の地のきめ (大きいほど細かい)
    memStyle:0,       // 膜のテクスチャ 0=筋 (毛の筋で刷く) / 1=薄膜 (なめらか + 干渉の縞) / 2=無地
    depthFx:0.6,      // 奥ほど細く淡くする量
    tilt3dX:24, tilt3dY:0, spin3d:0.25, persp3d:0.55,
    zoom:1, posX:0, posY:0, rotate:0,
  },

  // 毛筆の欄 (InkBrush.uiGroups) の前に並べる Attractor の欄 (FUDE の Params と同じ形)
  uiGroups(){
    const f2 = v=>v.toFixed(2), int = v=>String(Math.round(v)), deg = ParamValues.deg, pct = v=>Math.round(v)+'%', beats = v=>v.toFixed(0)+'b';
    return [
      ['Attractor', [
        {sel:true, label:'Attractor', key:'attractor', opts:ATR_NAMES.concat(['Random'])},
        {sel:true, label:'Auto',      key:'auto',      opts:['Off', '周期ごとに次へ']},
        {sel:true, label:'Grid',      key:'grid',      opts:['Off (1 種)', '3×3 (9 種)']},
        {sel:true, label:'Cell Color', key:'cellColor', opts:['Off (同じ色)', 'On (9 色)']},
        ['Cycle',     'cycle',     4,    64,  1,    beats],
        ['Seed',      'seed',      0,    99,  1,    int],
      ]],
      ['Trail', [
        ['Trail',     'trail',     5,    100, 1,    pct],
        ['Steps',     'steps',     60,   400, 1,    int],
        ['Diverge',   'diverge',   20,   100, 1,    pct],
      ]],
      ['Ribbon', [
        ['Ribbon',    'ribbon',    0,    1,   0.02, f2],
        ['Twist',     'twist',     -4,   4,   0.05, f2],
        ['Back Tone', 'backTone',  0,    1,   0.02, f2],
        ['B Tone',    'toneB',     0,    1,   0.02, f2],
        ['Membrane',  'membrane',  0,    1,   0.02, f2],
        {sel:true, label:'Mem Style', key:'memStyle', opts:['筋', '薄膜', '無地']},
        ['Mem Grain', 'memGrain',  1,    16,  0.1,  f2],
        ['Depth',     'depthFx',   0,    1,   0.02, f2],
      ]],
      ['3D', [
        ['Tilt X',    'tilt3dX',   -90,  90,  0.01, deg],
        ['Tilt Y',    'tilt3dY',   -180, 180, 0.01, deg],
        ['Spin',      'spin3d',    -4,   4,   0.05, f2],
        ['Persp',     'persp3d',   0,    1,   0.01, f2],
      ]],
      ['Transform', [
        ['Zoom',      'zoom',      0.1,  4,   0.01, f2],
        ['Pos X',     'posX',      -1,   1,   0.01, f2],
        ['Pos Y',     'posY',      -1,   1,   0.01, f2],
        ['Rotate',    'rotate',    -180, 180, 0.01, deg],
      ]],
    ];
  },
  NO_DEAD:{ cycle:1, memGrain:1, steps:1, trail:1, diverge:1, seed:1, twist:1, tilt3dX:1, tilt3dY:1, spin3d:1, zoom:1, posX:1, posY:1, rotate:1 },
  NO_RAND:{ cellColor:1, memStyle:1, attractor:1, auto:1, grid:1, hold:1, colorMode:1, paperABg:1 },

  _rng(seed){ return InkBrush.rng(seed); },
  // Grid 3×3: 9 種の並びを周期ごとに入れ替える (周期と Seed で決まる)
  _gridOrder(seg){
    const sd = Math.round(this.P.seed || 0), ord = [0,1,2,3,4,5,6,7,8];
    for(let i=8; i>0; i--){ const x = Math.sin((seg*9 + i)*12.9898 + sd*78.233)*43758.5453, j = Math.floor((x - Math.floor(x))*(i + 1)); const t = ord[i]; ord[i] = ord[j]; ord[j] = t; }
    return ord;
  },
  // Attractor = Random: 周期ごとに種類を選び直す。周期と Seed で決まる (Hold や巻き戻しでも同じ並び) ので、直前の周期と同じ種類は避ける
  _randomId(seg){
    const sd = Math.round(this.P.seed || 0);
    const h = s=>{ const x = Math.sin(s*12.9898 + sd*78.233)*43758.5453; return Math.floor((x - Math.floor(x))*9); };
    const a = h(seg);
    return a === h(seg - 1) ? (a + 1) % 9 : a;
  },
  _colors(){
    // Color = セットからランダム / 完全ランダム は、周期ごとに色を選び直す (Seed に周期の番号を足して引く)
    const cm = Math.round(this.P.colorMode || 0);
    let src = this;
    if(cm >= 2){
      const sh = this._colShim || (this._colShim = { _rng:s=>this._rng(s) });
      sh.P = Object.assign({}, this.P, { seed:Math.round(this.P.seed || 0) + (this._seg || 0)*101 });
      // 紙を Background に合わせるときは、その紙の明るさを鍵にして、紙と明暗が反対の (読める) 墨のセット / 配色から選ぶ
      const aBg = Math.round(this.P.paperABg || 0) === 1 && typeof App !== 'undefined' && App.parseHexRgb ? App.parseHexRgb(App.slotABg) : null;
      sh._paperLock = aBg || this._paperLock;
      src = sh;
    }
    const col = InkBrush.colorBase(src);
    if(!(Math.round(this.P.paperABg || 0) === 1 && typeof App !== 'undefined' && App.parseHexRgb)) return col;
    return { ink:col.ink, ink2:col.ink2, paper:App.parseHexRgb(App.slotABg) };   // Background = None (透過) は黒
  },
  // Cell Color: 9 マスの墨の色 (ord のマス順ではなく画面のマス順)。Color がランダムのときは周期ごとに選び直す
  _cellInks(paper){
    const cm = Math.round(this.P.colorMode || 0), seed = Math.round(this.P.seed || 0) + 3301 + (cm >= 2 ? (this._seg || 0)*101 : 0);
    const key = seed + '|' + paper.join(',');
    if(this._cellKey === key) return this._cell;
    const list = InkBrush.distinctInks(paper, 9, this._rng(seed));
    this._cell = { ink:new Float32Array(list.flatMap(c=>c.ink)), ink2:new Float32Array(list.flatMap(c=>c.ink2)) };
    this._cellKey = key;
    return this._cell;
  },
  restart(){ this._restart = true; },

  init(gl){
    if(this.initialized) return;
    this.gl = gl;
    this.startTime = performance.now()/1000;
    // 置き場所: p (em、y 上向き) を回してセルの中心 (ch.xy = 画面の中心からの px) へ置く
    const PLACE = `
uniform vec2  uRes, uPos;
uniform float uScale, uRot;
vec4 place(vec2 p, vec3 ch){
  float c = cos(uRot), s = sin(uRot);
  vec2 q = vec2(c*p.x - s*p.y, s*p.x + c*p.y)*uScale + ch.xy + uPos*uRes*0.5;
  return vec4(q/(uRes*0.5), 0.0, 1.0);
}
// 画面の 3×3 のマスの番号 (左上 0、右下 8)。c = セルの中心 (画面の中心からの px)
float cellOf(vec2 c){ return clamp(floor(c.x/(uRes.x/3.0) + 1.5), 0.0, 2.0) + 3.0*clamp(floor(1.5 - c.y/(uRes.y/3.0)), 0.0, 2.0); }`;
    // Cell Color: 墨の FBO の 2 枚目 (R8) に「濃さの段 × 9 + マスの番号」を MAX で書く (重なりは濃い方のマス)
    const CELL_OUT = (a)=> `\n  fragC = vec4(${a} > 0.004 ? (floor(1.0 + clamp(${a}, 0.0, 1.0)*26.99)*9.0 + vCell)/255.0 : 0.0, 0.0, 0.0, 1.0);`;
    const MRT_OUT = 'layout(location=0) out vec4 frag;\nlayout(location=1) out vec4 fragC;';
    // aH = (軌跡に貼り付いた距離, -, 濃さ (表裏・奥行き・粒), -)
    const X = {
      decl:'\nin vec4 aH;',
      vout:'\nout float vSa, vShade;\nflat out float vCell;',
      vassign:'\n  vSa = aH.x; vShade = aH.z; vCell = cellOf(aD.xy);',
      fin:'\nin float vSa, vShade;\nflat in float vCell;',
      sW:'vSa/(uW0*vSize)',
      tone:'\n  tone *= vShade;',
    };
    const memVS = `#version 300 es
precision highp float;
in vec2 aPos;
in vec4 aM;      // 古さ (0 = 先頭), A 側 0 / B 側 1, 軌跡の距離, 濃さ
in vec2 aCh;
out float vAge, vSide, vSa, vShade;
flat out float vCell;
${PLACE}
void main(){
  vAge = aM.x; vSide = aM.y; vSa = aM.z; vShade = aM.w; vCell = cellOf(aCh);
  gl_Position = place(aPos, vec3(aCh, 0.0));
}`;
    const memFS = `#version 300 es
precision highp float;
in float vAge, vSide, vSa, vShade;
flat in float vCell;
uniform float uMem, uW0, uBristles, uBoilOff, uFlowT, uMemTone, uGrain, uStyle;
${MRT_OUT}
${InkBrush.NOISE}
void main(){
  // 2 本の筋のあいだを、軌跡に沿った毛の筋で薄く刷く。先頭は濃く、尾ほど淡い
  // きめ (uGrain) で筋の細かさを上げ、2 段目のノイズで細かな地を足す
  vec2 q = vec2(vSide*uBristles*0.7*uGrain + uBoilOff, vSa*uGrain/(uW0*9.0) + uFlowT);
  float b = 0.6*vn(q) + 0.4*vn(q*2.3 + vec2(7.1, 3.7));
  if(uStyle > 1.5) b = 0.75;                                   // 無地
  else if(uStyle > 0.5){                                       // 薄膜: ゆっくり揺れる厚みに沿って、細い干渉の縞が流れる
    vec2 r = vec2(vSide*1.3 + uBoilOff*0.2, vSa/(uW0*40.0) + uFlowT*0.3);
    float th = vn(r) + 0.5*vn(r*2.1 + vec2(3.3, 1.9));
    float fringe = 0.5 + 0.5*cos(6.2832*th*uGrain*0.9);
    b = 0.45 + 0.4*fringe*fringe;
  }
  float edge = smoothstep(0.0, 0.12, vSide)*smoothstep(1.0, 0.88, vSide);
  float a = uMem*(1.0 - vAge)*(0.35 + 0.65*b)*(0.55 + 0.45*edge)*0.55;
  if(a <= 0.003) discard;
  frag = vec4(a, a*uMemTone*vShade, 0.0, a*0.25);${CELL_OUT('a')}
}`;
    const link = InkBrush.linker(gl, 'Attractor');
    const strokeFS = InkBrush.strokeFS(X)
      .replace('out vec4 frag;', MRT_OUT)
      .replace('frag = vec4(a, a*tone, a*pool, a*0.25);', 'frag = vec4(a, a*tone, a*pool, a*0.25);' + CELL_OUT('a'));
    if(strokeFS.indexOf('fragC =') < 0) console.warn('[Attractor] Cell Color: 筆のシェーダの差し替え先が見つからない');
    this.strokeProg = link(InkBrush.strokeVS(PLACE, X), strokeFS, 'stroke');
    this.memProg = link(memVS, memFS, 'membrane');
    // 合成は FUDE と共通。Grid の Cell Color のときだけ、軌跡ごとのマス (筆が書いたマスの番号) で墨の色を差し替える
    // (画面のマスで塗り分けると、マスからはみ出した軌跡が隣のマスの色になる)。にじみで外へ出た所は周りの番号を拾う
    const compFS = InkBrush.compFS
      .replace('uniform vec3  uInk, uInk2, uPaper;', 'uniform vec3  uInk, uInk2, uPaper;\nuniform float uCellCol;\nuniform vec3  uInkC[9], uInk2C[9];\nuniform sampler2D uCell;')
      .replace('out vec4 frag;', `out vec4 frag;
float cellV(vec2 q){ return floor(texture(uCell, q).r*255.0 + 0.5); }
int cellAt(vec2 uv){
  float v = cellV(uv);
  if(v < 9.0){
    vec2 asp = vec2(uRes.x/uRes.y, 1.0);
    float R = max(uBleed*0.03*uBleedR*uGrow, 3.0/uRes.y);
    for(int i=0; i<12; i++){
      float ang = float(i)*2.39996, rr = sqrt((float(i)+0.5)/12.0);
      v = max(v, cellV(uv + vec2(cos(ang), sin(ang))*rr*R/asp));
    }
  }
  if(v >= 9.0) return int(mod(v, 9.0));
  return int(clamp(floor(uv.x*3.0), 0.0, 2.0) + 3.0*clamp(floor((1.0 - uv.y)*3.0), 0.0, 2.0));
}`)
      .replace('vec3 ink = mix(uInk2, uInk, dark);', `vec3 inkA = uInk, inkB = uInk2;
  if(uCellCol > 0.5 && a > 0.001){ int ci = cellAt(uv); inkA = uInkC[ci]; inkB = uInk2C[ci]; }
  vec3 ink = mix(inkB, inkA, dark);`);
    if(compFS.indexOf('cellAt(uv)') < 0) console.warn('[Attractor] Cell Color: 合成シェーダの差し替え先が見つからない');
    this.compProg = link(InkBrush.compVS, compFS, 'comp');

    this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); this.ibo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    InkBrush.bindStroke(gl, this.strokeProg, true);
    this.memVAO = gl.createVertexArray(); this.memVBO = gl.createBuffer(); this.memIBO = gl.createBuffer();
    gl.bindVertexArray(this.memVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.memVBO);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.memIBO);
    for(const [n, size, off] of [['aPos',2,0],['aM',4,2],['aCh',2,6]]){
      const loc = gl.getAttribLocation(this.memProg, n);
      if(loc < 0) continue;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 8*4, off*4);
    }
    gl.bindVertexArray(null);
    this.emptyVAO = gl.createVertexArray();
    this.initialized = true;
  },
  update(){},

  // ── 軌道: 周期 seg・種類 id ごとに 1 回だけ積分して、分割した点列 (位置・接線・リボンの向き・距離) を持つ ──
  _orbit(id, seg, N, sub){
    const P = this.P, key = [id, seg, N, sub, Math.round(P.diverge), Math.round(P.seed || 0), (+P.twist || 0).toFixed(2)].join('|');
    let o = this._orbits.get(key);
    if(o) return o;
    const dt = ATR_DT[id], R = ATR_R[id], C = ATR_C[id];
    const h = n=>{ const v = Math.sin(n*12.9898)*43758.5453; return v - Math.floor(v); };
    const sd = Math.round(P.seed || 0)*31.7;
    const jit = [0, 1, 2].map(k=> h(seg*[3.7, 5.3, 7.1][k] + id*[11, 13, 17][k] + k + sd) - 0.5);
    const pA = ATR_X0[id].map((v, k)=> v + jit[k]*0.04*R);
    const sep = Math.min(Math.exp(-ATR_LAM[id]*dt*N*Math.max(0.2, (+P.diverge || 70)*0.01)), 0.15);   // 離しすぎると Chua は吸引域から出る
    const pB = pA.map(v=> v + 0.57735*sep*R);
    const M = N*sub + 1;
    const make = (p0)=>{
      // RK4 で N ステップ (位置と速度を節点に持つ)
      const pos = new Float64Array((N + 1)*3), vel = new Float64Array((N + 1)*3);
      const k1 = [0,0,0], k2 = [0,0,0], k3 = [0,0,0], k4 = [0,0,0];
      let x = p0[0], y = p0[1], z = p0[2];
      for(let i=0; i<=N; i++){
        atrF(k1, x, y, z, id);
        pos[i*3] = x; pos[i*3+1] = y; pos[i*3+2] = z;
        vel[i*3] = k1[0]; vel[i*3+1] = k1[1]; vel[i*3+2] = k1[2];
        if(i === N) break;
        atrF(k2, x + 0.5*dt*k1[0], y + 0.5*dt*k1[1], z + 0.5*dt*k1[2], id);
        atrF(k3, x + 0.5*dt*k2[0], y + 0.5*dt*k2[1], z + 0.5*dt*k2[2], id);
        atrF(k4, x + dt*k3[0], y + dt*k3[1], z + dt*k3[2], id);
        x += dt/6*(k1[0] + 2*k2[0] + 2*k3[0] + k4[0]);
        y += dt/6*(k1[1] + 2*k2[1] + 2*k3[1] + k4[1]);
        z += dt/6*(k1[2] + 2*k2[2] + 2*k3[2] + k4[2]);
        if(!isFinite(x + y + z)){ x = pos[i*3]; y = pos[i*3+1]; z = pos[i*3+2]; }   // 発散したらその場に留める
      }
      // 節点のリボンの向き = 曲がる向き (加速度の接線直交成分)。向きは前の節点から連続させ、なめらかにする
      const nrm = new Float64Array((N + 1)*3);
      let px = 0, py = 0, pz = 1;
      for(let i=0; i<=N; i++){
        const a = Math.max(0, i - 1), b = Math.min(N, i + 1);
        const tx = vel[i*3], ty = vel[i*3+1], tz = vel[i*3+2], tt = tx*tx + ty*ty + tz*tz || 1;
        const ax = vel[b*3] - vel[a*3], ay = vel[b*3+1] - vel[a*3+1], az = vel[b*3+2] - vel[a*3+2];
        const d = (ax*tx + ay*ty + az*tz)/tt;
        let nx = ax - tx*d, ny = ay - ty*d, nz = az - tz*d, nl = Math.hypot(nx, ny, nz);
        if(nl < 1e-6*Math.sqrt(ax*ax + ay*ay + az*az + 1e-12) || nl < 1e-12){ nx = ty; ny = -tx; nz = 0; nl = Math.hypot(nx, ny) || 1; }   // 曲がりが無い所は水平
        nx /= nl; ny /= nl; nz /= nl;
        if(i > 0 && nx*px + ny*py + nz*pz < 0){ nx = -nx; ny = -ny; nz = -nz; }
        nrm[i*3] = nx; nrm[i*3+1] = ny; nrm[i*3+2] = nz; px = nx; py = ny; pz = nz;
      }
      for(let pass=0; pass<3; pass++){
        const q = nrm.slice();
        for(let i=1; i<N; i++) for(let k=0; k<3; k++) nrm[i*3+k] = (q[(i-1)*3+k] + 2*q[i*3+k] + q[(i+1)*3+k])/4;
      }
      // 分割: 位置は 3 次エルミート、リボンの向きは線形 + 接線に直交化。座標は中心を引いて外接半径 1 に正規化
      const P3 = new Float32Array(M*3), T3 = new Float32Array(M*3), N3 = new Float32Array(M*3), S = new Float32Array(M);
      const tw = (+P.twist || 0)*Math.PI*2;
      let acc = 0, j = 0;
      for(let i=0; i<N || (i === N && j < M); i++){
        const i1 = Math.min(N, i + 1), last = i === N;
        for(let u=0; u<(last ? 1 : sub); u++){
          const t = u/sub, t2 = t*t, t3 = t2*t;
          const h00 = 2*t3 - 3*t2 + 1, h10 = t3 - 2*t2 + t, h01 = -2*t3 + 3*t2, h11 = t3 - t2;
          const d00 = 6*t2 - 6*t, d10 = 3*t2 - 4*t + 1, d01 = -6*t2 + 6*t, d11 = 3*t2 - 2*t;
          let tx = 0, ty = 0, tz = 0, nx = 0, ny = 0, nz = 0;
          for(let k=0; k<3; k++){
            const p0 = pos[i*3+k], p1 = pos[i1*3+k], m0 = dt*vel[i*3+k], m1 = dt*vel[i1*3+k];
            P3[j*3+k] = ((h00*p0 + h10*m0 + h01*p1 + h11*m1) - C[k])/R;
            const tv = d00*p0 + d10*m0 + d01*p1 + d11*m1;
            if(k === 0) tx = tv; else if(k === 1) ty = tv; else tz = tv;
            const nv = nrm[i*3+k]*(1 - t) + nrm[i1*3+k]*t;
            if(k === 0) nx = nv; else if(k === 1) ny = nv; else nz = nv;
          }
          const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
          const dn = nx*tx + ny*ty + nz*tz; nx -= tx*dn; ny -= ty*dn; nz -= tz*dn;
          const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
          if(tw){   // ねじれの追加: 接線のまわりに回す
            const ang = tw*j/(M - 1), c = Math.cos(ang), s = Math.sin(ang);
            const bx = ty*nz - tz*ny, by = tz*nx - tx*nz, bz = tx*ny - ty*nx;
            nx = nx*c + bx*s; ny = ny*c + by*s; nz = nz*c + bz*s;
          }
          T3[j*3] = tx; T3[j*3+1] = ty; T3[j*3+2] = tz;
          N3[j*3] = nx; N3[j*3+1] = ny; N3[j*3+2] = nz;
          if(j > 0) acc += Math.hypot(P3[j*3] - P3[j*3-3], P3[j*3+1] - P3[j*3-2], P3[j*3+2] - P3[j*3-1]);
          S[j] = acc*ATR_EM;
          j++;
        }
      }
      return { P3, T3, N3, S };
    };
    o = { A:make(pA), B:make(pB), M, sub };
    if(this._orbits.size > 24) this._orbits.delete(this._orbits.keys().next().value);
    this._orbits.set(key, o);
    return o;
  },

  render(opts){
    const gl = this.gl;
    if(!this.initialized || !this.strokeProg) return;
    const P = this.P;
    const dz = (v)=> (typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v;
    const w = opts.w, h = opts.h;
    const hold = Math.round(P.hold || 0) === 1;
    const clock = hold ? Math.max(0, +P.phase || 0) : ((opts.clock != null) ? opts.clock : (performance.now()/1000 - this.startTime));
    const bpm = (typeof BPM !== 'undefined' && BPM.bpm) ? BPM.bpm : 120;
    const beatMode = !hold && (typeof App !== 'undefined' && App.beatMode === 'beat');
    const beat = (beatMode && opts.beat != null) ? opts.beat : clock*bpm/60;     // 実際の拍
    const bt = beatMode ? beat : clock*6*(bpm/120);                               // FUDE と同じ筆の時計 (Flow / Boil)
    if(this._restart){ this._restart = false; this._btOff = beat; this._segOff = (this._segOff || 0) + 1; }
    // 拍が 1 フレームで周期より大きく戻った (beat → drone の切替など) ら、そこを起点に取り直す。少しずつ戻る (← の逆再生) ときは取り直さず、周期を後ろ向きにたどる
    //   (毎フレーム取り直すと軌跡の長さが 0 のまま何も描かれなかった)
    { const per0 = Math.max(1, +P.cycle || 16), pb = this._prevBeat; this._prevBeat = beat;
      if(beat < this._btOff && (pb == null || pb - beat > per0)) this._btOff = beat; }
    const fb = bt - Math.floor(bt);
    const kick = beatMode ? Math.pow(1 - fb, 4) : 0.5 + 0.5*Math.sin(bt*0.3);
    const audioReact = (typeof Audio !== 'undefined' && Audio.react) ? Math.max(0, Math.min(1, Audio.react)) : 0;
    const au = audioReact*dz(P.audio);
    const pulse = dz(P.pulse);

    // 周期と種類
    const grid = Math.round(P.grid || 0) === 1;
    const per = Math.max(1, +P.cycle || 16);
    let bl = hold ? beat : beat - this._btOff;   // Hold は Phase の時刻そのまま。逆再生では負になる (floor / 端数で前の周期をたどる)
    // Draw Freeze 中に周期の頭から始めた (読み込み・Clear) ときは、軌跡が伸びきった時点の形で止める (頭のままだと長さ 0 で何も描かれない)
    if(!hold && Math.abs(bl) < 1e-6 && typeof App !== 'undefined' && App._drawFrozen) bl = per*0.85;
    const seg = Math.floor(bl/per) + (this._segOff || 0), ph = bl/per - Math.floor(bl/per);
    if(seg !== this._seg){ this._seg = seg; if(Math.round(P.bleedStyle || 0) === 2) this._bleedPick = Math.random() < 0.5 ? 0 : 1; }
    const sub = grid ? 2 : ATR_SUB;
    const N = Math.max(10, Math.round((+P.steps || 240)*(grid ? 0.6 : 1)));
    const head = Math.min(ph/0.88, 1)*N;
    const drain = ph < 0.88 ? 0 : (t=>t*t*(3 - 2*t))((ph - 0.88)/0.12);
    const L = Math.max(N*Math.max(0.05, (+P.trail || 85)*0.01)*(1 - drain), 0);
    const k0 = Math.max(head - L, 0);

    // カメラ: z 軸のまわりを周回し、Tilt X で見下ろす
    const d2r = Math.PI/180;
    const yaw = (+P.tilt3dY || 0)*d2r + (+P.spin3d || 0)*bt/16*Math.PI*2 + 0.6, tl = (+P.tilt3dX || 0)*d2r;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tl), st = Math.sin(tl);
    const rx = [cy, -sy, 0], uy = [st*sy, st*cy, ct], fd = [ct*sy, ct*cy, -st];
    const D = 24 + (3 - 24)*Math.max(0, Math.min(1, +P.persp3d || 0)), F = D*0.95;
    const ribbon = dz(P.ribbon), backT = Math.max(0, Math.min(1, +P.backTone || 0)), toneB = Math.max(0, Math.min(1, +P.toneB || 0));
    const depthFx = dz(P.depthFx), mem = dz(P.membrane);

    // セル (Grid は 3×3。9 種を周期ごとにランダムに並べる)
    const cells = [];
    if(grid){ const ord = this._gridOrder(seg); for(let r=0; r<3; r++) for(let c=0; c<3; c++) cells.push({ id:ord[r*3 + c], cx:(c - 1)*w/3, cy:(1 - r)*h/3 }); }
    else if(Math.round(P.attractor || 0) === 9) cells.push({ id:this._randomId(seg), cx:0, cy:0 });
    else cells.push({ id:((Math.round(P.attractor || 0) + (Math.round(P.auto || 0) === 1 ? seg : 0)) % 9 + 9) % 9, cx:0, cy:0 });
    const cellH = grid ? h/3 : h;

    // 点列 (先頭 → 尾) を作る
    const strokes = [], memV = [], memI = [];
    const show = head >= 0.05 && L >= 0.05;
    if(show) cells.forEach((cell, ci)=>{
      const o = this._orbit(cell.id, seg, N, sub);
      const jHead = head*sub, jTail = k0*sub;
      const j1 = Math.min(o.M - 1, Math.ceil(jHead)), j0 = Math.max(0, Math.floor(jTail));
      const pick = (arr, j, t)=>{   // 端数の所は線形に混ぜる
        const a = Math.floor(j), b = Math.min(o.M - 1, a + 1), f = j - a;
        return t ? [arr[a*3]*(1-f) + arr[b*3]*f, arr[a*3+1]*(1-f) + arr[b*3+1]*f, arr[a*3+2]*(1-f) + arr[b*3+2]*f] : arr[a]*(1-f) + arr[b]*f;
      };
      const proj = (q)=>{
        const dp = D + q[0]*fd[0] + q[1]*fd[1] + q[2]*fd[2];
        const k = F/Math.max(dp, 0.3);
        return [(q[0]*rx[0] + q[1]*rx[1] + q[2]*rx[2])*k*ATR_EM, (q[0]*uy[0] + q[1]*uy[1] + q[2]*uy[2])*k*ATR_EM, dp];
      };
      const line = (orb, isB)=>{
        const pts = [], sa = [], shade = [];
        const idx = [jHead];
        for(let j=Math.floor(jHead); j>jTail; j--) if(j < jHead && j > j0 - 1) idx.push(j);
        idx.push(jTail);
        for(const j of idx){
          const q = pick(orb.P3, j, true), T = pick(orb.T3, j, true), n = pick(orb.N3, j, true);
          const pr = proj(q);
          // リボン: 法線の画面での成分 (接線に直交する分) = 見かけの幅、面の向き = 表裏
          const nvx = n[0]*rx[0] + n[1]*rx[1] + n[2]*rx[2], nvy = n[0]*uy[0] + n[1]*uy[1] + n[2]*uy[2];
          let tvx = T[0]*rx[0] + T[1]*rx[1] + T[2]*rx[2], tvy = T[0]*uy[0] + T[1]*uy[1] + T[2]*uy[2];
          const tvl = Math.hypot(tvx, tvy) || 1; tvx /= tvl; tvy /= tvl;
          const perp = Math.abs(nvx*tvy - nvy*tvx);
          const bx = T[1]*n[2] - T[2]*n[1], by = T[2]*n[0] - T[0]*n[2], bz = T[0]*n[1] - T[1]*n[0];
          const face = bx*fd[0] + by*fd[1] + bz*fd[2];
          const front = Math.min(1, Math.max(0, (face + 0.2)/0.4)), sm = front*front*(3 - 2*front);
          const sc = D/pr[2], dn = Math.min(1, Math.max(0, (pr[2] - (D - 1))/2));
          const wfac = (1 + (0.12 + 1.5*perp - 1)*ribbon)*(1 + (Math.pow(sc, 1.5) - 1)*depthFx);
          let sh = (1 - backT*(1 - sm))*(1 - depthFx*0.55*dn);
          if(isB) sh *= toneB;
          pts.push([pr[0], pr[1], 0.035, Math.max(0.05, wfac)]);
          sa.push(pick(orb.S, j, false)); shade.push(sh);
        }
        if(pts.length < 2) return null;
        const sv = new Float32Array(pts.length); let acc = 0;
        for(let i=1; i<pts.length; i++){ acc += Math.hypot(pts[i][0] - pts[i-1][0], pts[i][1] - pts[i-1][1]); sv[i] = acc; }
        return { pts, sv, sa, shade, len:Math.max(acc, 1e-4) };
      };
      const LA = line(o.A, false), LB = line(o.B, true);
      for(const [Ln, k] of [[LA, 0], [LB, 1]]){
        if(!Ln) continue;
        strokes.push({ pts:Ln.pts, sv:Ln.sv, len:Ln.len, rand:((cell.id*7 + k*3 + seg*13) % 17)/17, t0:0, t1:1, kind:1,
          cx:cell.cx, cy:cell.cy, crand:cell.id/9, wm:1, dm:1, tm:1, vid:0, ci, g0:0, g1:1,
          win:Ln.sa, winLen:0, shade:Ln.shade });
      }
      // 膜: 同じ時刻の A と B を結ぶ帯
      if(mem > 0 && LA && LB && LA.pts.length === LB.pts.length){
        const n = LA.pts.length, base = memV.length/8;
        for(let i=0; i<n; i++){
          const age = i/(n - 1), s = (LA.sa[i] + LB.sa[i])*0.5, sh = Math.min(LA.shade[i], 1);
          memV.push(LA.pts[i][0], LA.pts[i][1], age, 0, s, sh, cell.cx, cell.cy);
          memV.push(LB.pts[i][0], LB.pts[i][1], age, 1, s, sh, cell.cx, cell.cy);
        }
        for(let i=0; i<n-1; i++){ const a = base + i*2; memI.push(a, a+1, a+2, a+1, a+3, a+2); }
      }
    });

    // 頂点 (入れ物を使い回す)。筆の速さの基準 = 画の平均の長さの逆数 (平均の速さ = 1)
    this._spdK = strokes.length ? strokes.length/strokes.reduce((a, s)=> a + s.len, 0) : 1;
    if(strokes.length){
      const E = InkBrush.emitStrokes(strokes, { tAcc:1, em:150, aH:true, V:this._V, I:this._I });
      this._V = E.V; this._I = E.I;
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, E.V.subarray(0, E.nv), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, E.I.subarray(0, E.ni), gl.DYNAMIC_DRAW);
      gl.bindVertexArray(null);
      this.indexCount = E.ni;
    } else this.indexCount = 0;
    if(memI.length){
      gl.bindVertexArray(this.memVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.memVBO);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(memV), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.memIBO);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(memI), gl.DYNAMIC_DRAW);
      gl.bindVertexArray(null);
      this.memCount = memI.length;
    } else this.memCount = 0;

    // 墨の FBO へ
    const col = this._colors();
    const ink = col.ink || [0,0,0], ink2 = col.ink2 || ink, paper = App.bgOf(col.paper) || [1,1,1];
    const opaque = (opts.opaque !== false);
    const W0 = 0.03*dz(P.width);
    const bleed = dz(P.bleed);
    const taps = bleed > 0 ? Math.max(4, Math.min(12, Math.round(+P.bleedTaps || 8))) : 0;
    const boilStep = beatMode ? Math.floor(bt) : Math.floor(clock*Math.max(1, +P.boilRate || 1));
    const boilOff = dz(P.boil)*40*(Math.abs(Math.sin(boilStep*12.9898)*43758.5453) % 1);
    InkBrush.ensureInk(this, gl, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.inkFBO);
    const cellCol = grid && Math.round(P.cellColor || 0) === 1;
    if(cellCol && (!this.cellTex || this._cellW !== w || this._cellH !== h)){
      if(this.cellTex) gl.deleteTexture(this.cellTex);
      this.cellTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.cellTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
      for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindTexture(gl.TEXTURE_2D, null);
      this._cellW = w; this._cellH = h;
    }
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, cellCol ? this.cellTex : null, 0);
    gl.drawBuffers(cellCol ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0]);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(false);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const U = (p, n)=> (p._u[n] !== undefined) ? p._u[n] : (p._u[n] = gl.getUniformLocation(p, n));
    const setPlace = (p)=>{
      gl.uniform2f(U(p,'uRes'), w, h);
      gl.uniform2f(U(p,'uPos'), +P.posX || 0, +P.posY || 0);
      gl.uniform1f(U(p,'uScale'), cellH*0.84*Math.max(0.05, +P.zoom || 1));
      gl.uniform1f(U(p,'uRot'), -(+P.rotate || 0)*d2r);
    };
    if(this.indexCount > 0 || this.memCount > 0){
      gl.enable(gl.BLEND);
      gl.blendEquationSeparate(gl.MAX, gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE);
      if(this.memCount > 0){
        const mp = this.memProg;
        gl.useProgram(mp);
        setPlace(mp);
        gl.uniform1f(U(mp,'uMem'), mem); gl.uniform1f(U(mp,'uW0'), W0); gl.uniform1f(U(mp,'uBristles'), Math.max(1, +P.bristles || 1));
        gl.uniform1f(U(mp,'uBoilOff'), boilOff); gl.uniform1f(U(mp,'uFlowT'), (+P.flow || 0)*bt*0.1); gl.uniform1f(U(mp,'uMemTone'), toneB*0.8); gl.uniform1f(U(mp,'uGrain'), Math.max(1, +P.memGrain || 1)); gl.uniform1f(U(mp,'uStyle'), Math.round(P.memStyle || 0));
        gl.bindVertexArray(this.memVAO);
        gl.drawElements(gl.TRIANGLES, this.memCount, gl.UNSIGNED_INT, 0);
      }
      if(this.indexCount > 0){
        const sp = this.strokeProg;
        gl.useProgram(sp);
        setPlace(sp);
        InkBrush.setStroke(gl, sp, U, P, { dz, W0, spdK:this._spdK, breath:kick*pulse*0.22 + au*0.3, reveal:1, shown:0, frac:1, gone:0, unit:0,
          vt:this._vt, val:(v, k)=>P[k], boilOff, bt, bufs:this._bufs });
        gl.bindVertexArray(this.vao);
        gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
      }
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
    }

    // 合成
    gl.bindFramebuffer(gl.FRAMEBUFFER, opts.fbo || null);
    gl.viewport(0, 0, w, h);
    const kd = (typeof GL !== 'undefined' && GL.kindKeepsDepth && opts.fbo) ? GL.kindKeepsDepth(opts.fbo) : false;
    this.depthInfo = { near:0.05, far:200, cam:0.5, R:0.4, linear:true };   // 墨 = 一定の深度 0.5 (紙は 1 = 外れ)
    if(kd){
      gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS);
    }
    const cp = this.compProg;
    gl.useProgram(cp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.inkTex);
    gl.uniform1i(U(cp,'uTex'), 0);
    gl.uniform2f(U(cp,'uRes'), w, h);
    gl.uniform3fv(U(cp,'uInk'), ink); gl.uniform3fv(U(cp,'uInk2'), ink2); gl.uniform3fv(U(cp,'uPaper'), paper);
    gl.uniform1f(U(cp,'uCellCol'), cellCol ? 1 : 0);
    if(cellCol){
      const cc = this._cellInks(paper); gl.uniform3fv(U(cp,'uInkC'), cc.ink); gl.uniform3fv(U(cp,'uInk2C'), cc.ink2);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.cellTex); gl.uniform1i(U(cp,'uCell'), 2); gl.activeTexture(gl.TEXTURE0);
    }
    const gb = Math.max(0, +P.bleedGrow || 0);   // にじみは周期の頭から gb 拍で広がりきる
    const bst = Math.round(P.bleedStyle || 0);
    InkBrush.setComp(gl, cp, U, P, { dz, bleed, taps, opaque, kd, fade:1, dry:0, bleedLive:true,
      grow: gb > 0 ? 0.15 + 0.85*Math.max(0, Math.min(1, ph*per/gb)) : 1,
      bleedStyle: bst === 2 ? this._bleedPick : bst });
    gl.uniform1i(U(cp,'uSheet'), 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(U(cp,'uSheetOn'), 0); gl.uniform1f(U(cp,'uLive'), 1); gl.uniform1f(U(cp,'uViewRot'), 0);
    gl.bindVertexArray(this.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if(cellCol){ gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); }
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
};

// PDefaults はスクリプト読込時に確定させる (init より先に state 復元が走るため)
Attractor.PDefaults = JSON.parse(JSON.stringify(Attractor.P));
Attractor.NAMES = ATR_NAMES;
Attractor.PARAM_HELP = {
  ...InkBrush.HELP,
  attractor:'アトラクタの種類 (Grid が Off のとき)。Random は周期ごとに種類を選び直す (直前と同じ種類は避ける。並びは Seed で変わる)',
  auto:'周期ごとに次の種類へ進める',
  grid:'3×3 に 9 種を並べる (並びは周期ごとにランダム)',
  cellColor:'Grid の 9 マスを、互いに違う色にする (紙の明るさに合わせて読める色。Color がランダムのときは周期ごとに選び直す)',
  cycle:'1 周期の長さ (拍)。周期の頭で 2 粒が重なって出発し、先頭が進んで分かれていく',
  seed:'周期ごとの出発点のずらし方',
  trail:'尾の長さ (周期の何 % ぶんを描くか)',
  steps:'周期の積分ステップ数。下げると軽いが軌跡が粗く短い (Grid では 6 割)',
  diverge:'2 粒が大きく分かれる位置 (周期の何 %)。小さいほど早く分かれる',
  ribbon:'平筆のリボン。筆の幅の向きを軌道の曲がる向きにとり、面が画面に寝るほど細く、正面で太くする。0 で一定の太さ',
  twist:'リボンのねじれの追加 (周期の中での回転数)',
  backTone:'リボンの裏を向いた所の淡さ',
  toneB:'粒 B (ずらした粒) の濃さ。低いほど Ink 2 (淡墨) に寄る',
  membrane:'2 粒のあいだの膜の濃さ。分かれるほど広がる',
  memGrain:'膜の地のきめ。筋では筋の細かさ、薄膜では干渉の縞の細かさ (無地では効かない)',
  memStyle:'膜のテクスチャ。筋 = 毛の筋で刷いた地 / 薄膜 = なめらかな膜に細い干渉の縞 / 無地',
  depthFx:'奥ほど細く淡くする量',
  tilt3dX:'3D: 見下ろす角度 (度)',
  tilt3dY:'3D: 左右の振り (度)',
  spin3d:'3D: カメラが軌跡のまわりを回る速さ。16 拍 (drone では 16 秒) で 1 周 × この値',
  persp3d:'3D: 遠近の強さ',
  zoom:'拡大',
  posX:'横位置',
  posY:'縦位置',
  rotate:'回転 (度)',
};
Attractor.PARAM_NEEDS = { ...InkBrush.NEEDS };
Attractor.paramOn = function(key){
  const P = this.P, r = k=> Math.round(P[k] || 0);
  if(key === 'attractor' && r('grid') === 1) return false;
  if(key === 'cellColor' && r('grid') !== 1) return false;
  if((key === 'memGrain' || key === 'memStyle') && !(Math.abs(P.membrane) >= 0.1)) return false;
  if(key === 'memGrain' && r('memStyle') === 2) return false;
  if(key === 'auto' && (r('grid') === 1 || r('attractor') === 9)) return false;   // Random は自分で周期ごとに選び直す
  return InkBrush.paramOn(P, key, k=> !(Math.abs(P[k]) >= 0.1));
};
