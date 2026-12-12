'use strict';
/* InkBrush — 毛筆の筆・墨・紙の共通部分。FUDE (mode/fude.js) と Strange Attractors (mode/attractor.js) が使う。
   - 幾何: 骨格 1 本 = リボン 1 本。太さ・テーパー・はらいは頂点シェーダ (strokeVS) で計算するのでライブに動く。emitStrokes が点列から頂点を作る。
   - 墨: リボンを専用 FBO (R=被覆 / G=濃さ / B=墨溜まり / A=重なり) へ MAX 合成で描き、compFS が にじみ・紙の目・艶 を足して出力する
   - 呼び側ごとの差は、strokeVS(place, X) / strokeFS(X) の差し込み (X のキー。何も渡さなければ FUDE と同じソース) と、頂点の追加属性 aH で吸収する
*/
const INK_VARIANTS = 8;        // 筆の組の数 (uVT / uVF の配列の長さ)
// 配色のセット (FUDE / Attractor 共通): [名前, 濃い墨, 淡い墨, 紙]
const INK_COLORS = [
  ['墨と和紙',   '#09090b', '#4d4d54', '#ede8db'],
  ['墨と白',     '#0e0e10', '#5a5a60', '#fafaf7'],
  ['白と墨',     '#f4f1ea', '#a09d96', '#0b0b0d'],
  ['朱と生成り', '#c8321e', '#e8856f', '#f1e9d8'],
  ['藍と白',     '#15306b', '#6c83b8', '#f2f2ee'],
  ['金と黒',     '#d9b562', '#7d6530', '#0c0b09'],
  ['紅と墨',     '#e0263f', '#7d1224', '#0d0a0b'],
  ['緑青と砂',   '#1f6f64', '#6ea69b', '#e9dfc8'],
  ['紫と銀',     '#4b2a86', '#9a86c8', '#e6e4ea'],
  ['蛍光と黒',   '#d7ff2e', '#6f8a12', '#0a0a0a'],
  ['桃と藍',     '#ff7aa8', '#b24a75', '#131b3c'],
].map(([name, ink, ink2, paper])=>{
  const rgb = h=>[1,3,5].map(i=>parseInt(h.slice(i, i+2), 16)/255);
  return { name, ink:rgb(ink), ink2:rgb(ink2), paper:rgb(paper) };
});
const inkHsl = (h, s, l)=>{
  const f = n=>{ const k = (n + h*12) % 12; return l - s*Math.min(l, 1-l)*Math.max(-1, Math.min(k-3, 9-k, 1)); };
  return [f(0), f(8), f(4)];
};

const inkContrast = (a, b)=>{
  const lum = c=>c.reduce((sum, v, i)=> sum + [0.2126, 0.7152, 0.0722][i]*(v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4)), 0);
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05)/(Math.min(x, y) + 0.05);
};
const inkIsLight = c=> inkContrast(c, [0, 0, 0]) >= inkContrast(c, [1, 1, 1]);
const INK_NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y);
}`;
const INK_PD = {
    width:1.15,       // 筆の太さ
    fontWidth:0.35,   // 元の書体の太さをどれだけ引き継ぐか
    nib:0.6,          // 筆の向きによる太細 (明朝の縦太横細)
    nibAngle:-35,     // 筆の向き (°)
    pressure:0.7,     // 筆圧のゆらぎ
    pressFreq:4,      // 筆圧のゆらぎの細かさ
    entry:0.7,        // 打ち込みのふくらみ
    taperIn:1.2,      // 書き出しの細り (筆幅の倍数)
    taperOut:3,       // はらいの長さ (筆幅の倍数)
    taperPow:1.1,     // はらいの細り方
    harai:1,          // はらいの強さ (0 で全部止め)
    tome:0.35,        // 止めのふくらみ
    corner:0.3,       // 曲がり角の溜め
    wobble:0.2,       // 手ぶれ
    wobbleFreq:5,     // 手ぶれの細かさ
    bristles:18,      // 毛の本数
    streak:9,         // 筋の長さ (筆幅の倍数)
    bristleContrast:1.4, // 筋のコントラスト
    kasure:1.0,       // かすれ
    dryStart:0.2,     // かすれ始める位置 (墨の残量)
    speedDry:0.7,     // 曲がり角はかすれにくい (筆が遅い)
    refill:2,         // 墨継ぎの間隔 (画数)
    splay:0.5,        // 毛先の割れ
    rough:0.3,        // 縁の荒れ
    edgeSoft:0,       // 線の縁のぼけ
    bristleLean:0,    // 毛の筋の傾き (線に対して斜めの筋)
    fineHair:38,      // 細い毛の筋の割合 (%)
    rimDry:40,        // 線の縁のかすれやすさ (%)
    density:0.9,      // 墨の濃さ (低いと Ink 2 へ寄る = 淡墨)
    tone:0.35,        // 濃淡のむら
    pool:0.5,         // 墨溜まり
    overlap:0.4,      // 線が交わる所の濃さ
    bleed:0.2,        // にじみ
    bleedScale:14,    // にじみの模様の細かさ
    bleedFiber:0.5,   // 紙の繊維に沿う度合い
    bleedTaps:8,      // にじみのサンプル数 (負荷)
    sheen:0,          // 濡れた墨の艶
    sheenAngle:129.8, // 艶の光の向き (°)
    sheenPower:6,     // 艶の締まり (大きいほど細く鋭い)
    inkGamma:1,       // 墨の濃淡のカーブ (1 より大きいと淡い部分が増える)
    edgeRing:0,       // 縁だけ濃く残す (中が抜けて輪郭になる)
    bleedHalo:100,    // にじみの滲み出し (%)
    bleedStyle:0,     // にじみ方: 0=Soft (周りをぼかす) / 1=Ink (輪郭のシルエットを紙の繊維でゆがめて外へ広げる) / 2=Random (書くたびに Soft か Ink)
    bleedRadius:1,    // にじみの届く範囲の倍率
    bleedVar:0,       // にじみのばらつき (場所ごとに広がり・濃さが変わる)
    bleedSpeed:0,     // 筆が遅い所ほどにじむ (角・打ち込み・止め・遅い画)
    bleedPress:0,     // 筆圧で太った所ほどにじむ
    bleedInk:0,       // 墨の濃い所ほどにじむ
    bleedGrow:0,      // 書き始めからこの拍数で広がりきる (0 = すぐ)
    speedSense:1,     // 筆の遅さの感度 (Speed Bleed / Speed Width 共通)
    speedWidth:0,     // 筆が速いほど太細の差を小さくする
    speedWidthCurve:1, // Speed Width の効き方 (大きいほど速い所だけに効く)
    speedWidthVar:0,  // Speed Width の画ごとのばらつき
    grain:0.3,        // 紙の目
    grainSize:100,    // 紙の目の粗さ (%)
    paperMottle:0,    // 紙の雲むら (低周波の濃淡)
    paperVignette:0,  // 紙の四隅の焼け
    paperAlpha:0,     // Slot B での紙の不透明度
    colorMode:0,      // 0=指定色 (Ink / Ink 2 / Paper) / 1=セットから選ぶ / 2=セットからランダム / 3=完全ランダム
    colorSet:0,       // colorMode=1 のセットの番号
    paperABg:0,       // 1 = 紙の色を Slot A の背景色 (Background) に合わせる (字の色は Color のまま)
    ink:[0.035, 0.035, 0.045],    // 濃い墨の色
    ink2:[0.3, 0.3, 0.33],        // 淡い墨の色
    paper:[0.93, 0.91, 0.86],     // 紙の色。Slot A では背景に敷く
    flow:0,           // 毛の筋が線に沿って流れる
    boil:0,           // コマごとに毛を引き直す (手描きのガタつき)
    boilRate:8,       // 引き直しの回数 / 秒 (beat モードでは拍ごと)
    pulse:0.25,       // 拍で筆が太る / 飛沫が跳ねる
    audio:1.0,        // 音の効き
    hold:0,           // 1=静止 (Phase の時刻で固定)
    phase:0,          // Hold 時の時刻 (秒)
};
const INK_HELP = {
  width:'筆の太さ',
  fontWidth:'元の書体の太さをどれだけ引き継ぐか',
  nib:'筆の向きによる太細 (明朝の縦太横細)',
  nibAngle:'筆の向き (度)',
  pressure:'筆圧のゆらぎ',
  pressFreq:'筆圧のゆらぎの細かさ',
  entry:'打ち込みのふくらみ',
  taperIn:'書き出しの細り (筆幅の倍数)',
  taperOut:'はらいの長さ (筆幅の倍数)',
  taperPow:'はらいの細り方',
  harai:'はらいの強さ。0 で全部止め',
  tome:'止めのふくらみ',
  corner:'曲がり角の溜め',
  wobble:'手ぶれ',
  wobbleFreq:'手ぶれの細かさ',
  edgeSoft:'線の縁のぼけ',
  bristles:'毛の本数',
  streak:'筋の長さ (筆幅の倍数)',
  bristleContrast:'筋のコントラスト',
  kasure:'かすれの量',
  dryStart:'かすれ始める位置 (墨の残量)',
  speedDry:'曲がり角でのかすれにくさ (筆が遅い)',
  refill:'墨継ぎの間隔 (画数)',
  splay:'毛先の割れ',
  rough:'縁の荒れ',
  bristleLean:'毛の筋の傾き。線に対して斜めの筋',
  fineHair:'細い毛の筋の割合',
  rimDry:'線の縁のかすれやすさ',
  density:'墨の濃さ。低いと Ink 2 へ寄る淡墨',
  tone:'濃淡のむら',
  pool:'墨溜まり',
  overlap:'線が交わる所の濃さ',
  bleed:'にじみの量',
  bleedScale:'にじみの模様の細かさ',
  bleedFiber:'にじみが紙の繊維に沿う度合い',
  bleedTaps:'にじみのサンプル数 (負荷)',
  sheen:'濡れた墨の艶',
  sheenAngle:'艶の光の向き (度)',
  sheenPower:'艶の締まり。大きいほど細く鋭い',
  inkGamma:'墨の濃淡のカーブ。大きいと淡い部分が増える',
  edgeRing:'縁だけ濃く残す。中が抜けて輪郭になる',
  bleedHalo:'にじみの滲み出し',
  bleedStyle:'にじみ方。Soft = 周りをぼかす / Ink = 輪郭のシルエットそのものを紙の繊維でゆがめて外へ広げる / Random = 書くたびに Soft か Ink',
  bleedRadius:'にじみの届く範囲の倍率',
  bleedVar:'にじみのばらつき。場所ごとに広がりと濃さが変わる',
  bleedSpeed:'筆が遅い所ほどにじむ (角・打ち込み・止め・遅い画)',
  bleedPress:'筆圧で太った所ほどにじむ',
  bleedInk:'墨の濃い所ほどにじむ',
  bleedGrow:'書き始めからこの拍数で広がりきる (0 = すぐ)',
  speedSense:'筆の遅さの感度 (Speed Bleed / Speed Width 共通)',
  speedWidth:'筆が速いほど太細の差 (筆圧・打ち込み・止め・角) を小さくする',
  speedWidthCurve:'Speed Width の効き方。大きいほど速い所だけに効く',
  speedWidthVar:'Speed Width の画ごとのばらつき',
  grain:'紙の目',
  grainSize:'紙の目の粗さ',
  paperMottle:'紙の雲むら (低周波の濃淡)',
  paperVignette:'紙の四隅の焼け',
  paperAlpha:'Slot B での紙の不透明度',
  flow:'毛の筋が線に沿って流れる量。負で逆向き',
  boil:'コマごとに毛を引き直す量 (手描きのガタつき)',
  boilRate:'毛を引き直す回数 / 秒。beat モードでは拍ごと',
  pulse:'拍で筆が太る / 飛沫が跳ねる量',
  audio:'音の効き',
  hold:'静止。Phase の時刻で固定',
  phase:'Hold 時に固定する時刻 (秒)',
  colorMode:'色の決め方。指定色 / セット / セットからランダム / 完全ランダム',
  colorSet:'Color が「セットから選ぶ」のときのセット',
  paperABg:'紙の色。Background に合わせると Slot A の背景色 (Params の Background) を紙に使い、字の色は Color の設定のまま',
  ink:'濃い墨の色',
  ink2:'淡い墨の色。Density が低いほど寄る',
  paper:'紙の色。Slot A では背景に敷く',
};
const InkBrush = {
  // 筆・毛・墨・紙・色・動きの既定 (FUDE と同じ名前・意味。呼び側が自分の値を上に重ねる)
  defaults(){ return JSON.parse(JSON.stringify(INK_PD)); },
  HELP: INK_HELP,
  NEEDS: {boilRate:'boil', bleedScale:'bleed', bleedFiber:'bleed', bleedTaps:'bleed', bleedHalo:'bleed', bleedStyle:'bleed', bleedRadius:'bleed', bleedVar:'bleed', bleedSpeed:'bleed', bleedPress:'bleed', bleedInk:'bleed', bleedGrow:'bleed', sheenAngle:'sheen', sheenPower:'sheen', grainSize:'grain'},
  COLORS: INK_COLORS,
  // Params の欄 (FUDE / Attractor 共通)。[ラベル, キー, 最小, 最大, 刻み, 表示] / {sel:true, label, key, opts}。表示は UI を組むときに作る (ParamValues を使う)
  uiGroups(){
    const f2 = v=>v.toFixed(2), f1 = v=>v.toFixed(2), int = v=>String(Math.round(v)), deg = ParamValues.deg, beats = v=>v.toFixed(1)+'b';
    return {
      Brush:[
        ['Width',     'width',     0.1,  4,   0.01, f2],
        ['Font Width','fontWidth', 0,    1,   0.02, f2],
        ['Nib',       'nib',       0,    1,   0.02, f2],
        ['Nib Angle', 'nibAngle',  -90,  90,  0.01,    deg],
        ['Pressure',  'pressure',  0,    1,   0.02, f2],
        ['Press Freq','pressFreq', 0.5,  20,  0.1,  f1],
        ['Entry',     'entry',     0,    2,   0.02, f2],
        ['Taper In',  'taperIn',   0,    4,   0.02, f2],
        ['Taper Out', 'taperOut',  0.2,  10,  0.05, f2],
        ['Taper Pow', 'taperPow',  0.3,  3,   0.02, f2],
        ['Harai',     'harai',     0,    1,   0.02, f2],
        ['Tome',      'tome',      0,    1.5, 0.02, f2],
        ['Corner',    'corner',    0,    2,   0.02, f2],
        ['Wobble',    'wobble',    0,    2,   0.02, f2],
        ['Wobble Freq','wobbleFreq',0.5, 30,  0.1,  f1],
        ['Edge Soft', 'edgeSoft',  0,    1,   0.02, f2],
        ['Speed Width','speedWidth',0,   1,   0.02, f2],
        ['Speed Width Curve','speedWidthCurve',0.2,4,0.05, f2],
        ['Speed Width Var','speedWidthVar',0,1, 0.02, f2],
        ['Speed Sense','speedSense',0,   3,   0.05, f2],
      ],
      Bristle:[
        ['Bristles',  'bristles',  2,    60,  1,    int],
        ['Streak',    'streak',    0.5,  40,  0.1,  f1],
        ['Contrast',  'bristleContrast', 0.2, 3, 0.02, f2],
        ['Kasure',    'kasure',    0,    1.2, 0.02, f2],
        ['Dry Start', 'dryStart',  0,    0.95,0.01, f2],
        ['Speed Dry', 'speedDry',  0,    1,   0.02, f2],
        ['Refill',    'refill',    1,    12,  1,    int],
        ['Splay',     'splay',     0,    1,   0.02, f2],
        ['Rough',     'rough',     0,    1,   0.02, f2],
        ['Bristle Lean','bristleLean',-2, 2,  0.02, f2],
        ['Fine Hair', 'fineHair',  0,    100, 0.01,    ParamValues.pct],
        ['Rim Dry',   'rimDry',    0,    150, 0.01,    ParamValues.ratio],
      ],
      Ink:[
        ['Density',   'density',   0,    1,   0.02, f2],
        ['Tone',      'tone',      0,    1,   0.02, f2],
        ['Pool',      'pool',      0,    1,   0.02, f2],
        ['Overlap',   'overlap',   0,    1,   0.02, f2],
        ['Ink Gamma', 'inkGamma',  0.4,  3,   0.02, f2],
        ['Edge Ring', 'edgeRing',  0,    1,   0.02, f2],
      ],
      Bleed:[
        ['Bleed',     'bleed',     0,    1,   0.02, f2],
        {sel:true, label:'Bleed Style', key:'bleedStyle', opts:['Soft (ぼかし)', 'Ink (輪郭のシルエットをにじませる)', 'Random (書くたびに Soft / Ink)']},
        ['Bleed Scale','bleedScale',1,   60,  0.5,  f1],
        ['Bleed Fiber','bleedFiber',0,   1,   0.02, f2],
        ['Bleed Taps','bleedTaps', 4,    12,  1,    int],
        ['Bleed Halo','bleedHalo', 0,    200, 0.01,    ParamValues.ratio],
        ['Bleed Radius','bleedRadius',0.2, 3,   0.02, f2],
        ['Bleed Var', 'bleedVar',  0,    1,   0.02, f2],
        ['Speed Bleed','bleedSpeed',0,   1,   0.02, f2],
        ['Press Bleed','bleedPress',0,   1,   0.02, f2],
        ['Ink Bleed', 'bleedInk',  0,    1,   0.02, f2],
        ['Bleed Grow','bleedGrow', 0,    16,  0.25, beats],
      ],
      Sheen:[
        ['Sheen',     'sheen',     0,    1,   0.02, f2],
        ['Sheen Angle','sheenAngle',-180,180,0.01,    deg],
        ['Sheen Power','sheenPower',1,   30,  0.5,  f1],
      ],
      Paper:[
        ['Grain',     'grain',     0,    1,   0.02, f2],
        ['Grain Size','grainSize', 20,   400, 0.01,    ParamValues.ratio],
        ['Paper Mottle','paperMottle',0, 1,   0.02, f2],
        ['Paper Vignette','paperVignette',0,1,0.02, f2],
        ['Paper Alpha','paperAlpha',0,   1,   0.02, f2],
      ],
      Motion:[
        ['Flow',      'flow',      -2,   2,   0.02, f2],
        ['Boil',      'boil',      0,    1,   0.02, f2],
        ['Boil Rate', 'boilRate',  1,    24,  1,    int],
        ['Pulse',     'pulse',     0,    1,   0.02, f2],
        ['Audio',     'audio',     0,    2,   0.02, f2],
        {sel:true, label:'Hold (静止)', key:'hold', opts:['動く', '静止 (Phase の時刻で固定)']},
        ['Phase',     'phase',     0,    120, 0.1,  v=>v.toFixed(2)+'s'],
      ],
      Color:[
        {sel:true, label:'Color',     key:'colorMode', opts:['指定色 (Ink / Paper)', 'セットから選ぶ', 'セットからランダム', '完全ランダム']},
        {sel:true, label:'Color Set', key:'colorSet',  opts:INK_COLORS.map(c=>c.name)},
        {sel:true, label:'Paper Color', key:'paperABg', opts:['Paper / セットの色', 'Background に合わせる']},
      ],
    };
  },
  // デッドゾーンを表示しない (0 が既定でない・刻みの決まった) キー
  NO_DEAD: { nibAngle:1, pressFreq:1, wobbleFreq:1, bristles:1, streak:1, bristleContrast:1, dryStart:1, refill:1, bleedScale:1, bleedTaps:1, flow:1, boilRate:1, phase:1, taperPow:1, fineHair:1, rimDry:1, sheenAngle:1, sheenPower:1, inkGamma:1, bleedHalo:1, grainSize:1, bleedRadius:1, bleedVar:1, bleedSpeed:1, bleedPress:1, bleedInk:1, bleedGrow:1, speedWidth:1, speedWidthCurve:1, speedWidthVar:1, speedSense:1 },
  // Random Params で引き直す欄
  RANDOM_GROUPS: ['Brush', 'Bristle', 'Ink', 'Bleed', 'Sheen'],
  // 欄の行を出すか (呼び側の paramOn の共通部分)。weak(k) = その値が実質 0 か
  paramOn(P, key, weak){
    const r = k=> Math.round(P[k] || 0);
    if(key === 'phase' && r('hold') !== 1) return false;
    if(key === 'colorSet' && r('colorMode') !== 1) return false;
    if((key === 'ink' || key === 'ink2' || key === 'paper') && r('colorMode') !== 0) return false;
    if(key === 'paper' && r('paperABg') === 1) return false;
    if(key === 'pressFreq' && weak('pressure')) return false;
    if(key === 'wobbleFreq' && weak('wobble')) return false;
    if((key === 'dryStart' || key === 'speedDry' || key === 'refill' || key === 'rimDry') && weak('kasure')) return false;
    return true;
  },
  rng(seed){ let s = (seed|0) * 2654435761 >>> 0 || 1; return ()=>{ s ^= s<<13; s>>>=0; s ^= s>>>17; s ^= s<<5; s>>>=0; return s/4294967296; }; },
  NOISE: INK_NOISE,
  // X: 差し込み (decl/vars/vout/vassign = 頂点シェーダ、fin/tone/overS/overL/sW = フラグメント、s/len/sn = テーパーの基準)
  strokeVS(PLACE, X){
    X = X || {};
    return `#version 300 es
precision highp float;
in vec2 aPos;
in vec2 aTan;
in vec4 aA;      // side, s, len, r
in vec4 aB;      // rand, t0, t1, idx
in vec3 aC;      // curv, endKind, cap
in vec3 aD;      // charX, charY, charRand
in vec4 aE;      // 1 画の個性: 太さ, かすれ, テーパーの長さ (倍率), 筆の組の番号
in float aF;     // 文字の番号
in vec2 aG;      // 1 文字の中での書き順の時間 (0..1)${X.decl||''}
uniform vec4  uVT[${INK_VARIANTS*5}];     // 筆の組 × 5 vec4
uniform float uW0, uPressF, uWobbleF, uBreath, uReveal, uShown, uFrac, uGone;
uniform float uSpdK, uSpdSense, uSpdW, uSpdWC, uSpdWV;   // 筆の速さ: 平均の速さの逆数, 感度, Speed Width, その効き方, ばらつき
uniform int   uUnit;
out float vS, vLen, vV, vW, vRand, vKind, vCurv, vIdx, vSLim, vDry, vGone, vSize, vSlow, vSwell;${X.vout||''}
flat out int vId;
vec4 T0, T1, T2, T3, T4;
#define uFontW    T0.x
#define uNib      T0.y
#define uNibAng   T0.z
#define uPress    T0.w
#define uEntry    T1.x
#define uTaperIn  T1.y
#define uTaperOut T1.z
#define uTaperPow T1.w
#define uHarai    T2.x
#define uTome     T2.y
#define uCorner   T2.z
#define uWobble   T2.w
#define uRough    T3.y
#define uSplay    T3.z
${InkBrush.NOISE}
${PLACE}
float ease(float t){
  int   type = int(T4.x + 0.5);
  float p = T4.y;
  if(type == 1) return pow(t, p);
  if(type == 2) return 1.0 - pow(1.0-t, p);
  if(type == 3) return t < 0.5 ? 0.5*pow(2.0*t, p) : 1.0 - 0.5*pow(2.0-2.0*t, p);
  if(type == 4) return t < 0.5 ? 0.5*(1.0 - pow(1.0-2.0*t, p)) : 0.5 + 0.5*pow(2.0*t-1.0, p);
  return t;
}
void main(){
  vId = int(aE.w + 0.5);
  T0 = uVT[vId*5]; T1 = uVT[vId*5+1]; T2 = uVT[vId*5+2]; T3 = uVT[vId*5+3]; T4 = uVT[vId*5+4];
  float side = aA.x, s = aA.y, len = aA.z, r = aA.w;${X.vars||''}
  float rnd = aB.x, kind = aC.y, curv = aC.x, cap = aC.z;
  float W = aE.x < 0.0 ? -aE.x : uW0 * T3.x * aE.x * mix(1.0, clamp(r/0.035, 0.3, 3.0), uFontW);   // 負 = 絶対の半幅 (Canvas の筆の要素)
  float ang = atan(aTan.y, aTan.x);
  W *= mix(1.0, 0.25 + 1.5*abs(sin(ang - uNibAng)), uNib);
  float sN = s/max(aE.z, 0.05);      // 字の大きさで割った距離 (大きい字でもゆらぎの見え方を変えない)
  float md = 1.0;   // 太細の差 (筆圧・打ち込み・止め・角)。Speed Width で速い所ほど 1 に寄せる
  md *= 1.0 + uPress*(vn(vec2(sN*uPressF + rnd*91.0, rnd*7.0)) - 0.5)*1.4;
  // 打ち込み
  float e = ${X.sn||'sN'}/(uW0*2.2);
  md *= 1.0 + uEntry*exp(-e*e);
  // 書き出しの細り
  float tIn = uTaperIn*uW0*aE.z;
  if(tIn > 1e-4) W *= 0.35 + 0.65*smoothstep(0.0, min(tIn, ${X.len||'len'}*0.5), ${X.s||'s'});
  // はらい / 止め
  float rem = max(0.0, ${X.len||'len'} - ${X.s||'s'});
  float h = kind*uHarai;
  float tOut = min(uTaperOut*uW0*aE.z*(1.0 + 2.0*h), ${X.len||'len'}*0.85);
  W *= mix(1.0, pow(clamp(rem/max(tOut,1e-4), 0.0, 1.0), uTaperPow), h);
  float q = rem/(uW0*2.0*max(aE.z, 0.05));
  md *= 1.0 + uTome*(1.0-h)*exp(-q*q);
  md *= 1.0 + uCorner*curv;
  // 筆の遅さ: 画の速さ (平均 = 1) と、角・打ち込み・止めの溜め
  float spd = len/max(aB.z - aB.y, 1e-5)*uSpdK;
  float dwell = max(curv, max(exp(-e*e)*0.8, (1.0 - h)*exp(-q*q)));
  vSlow = clamp(0.5 + (0.75 - spd*(1.0 - 0.75*dwell))*uSpdSense, 0.0, 1.0);
  vSwell = clamp((md - 1.0)*2.0, 0.0, 1.0);
  if(uSpdW > 0.0){
    float kf = uSpdW*pow(1.0 - vSlow, max(uSpdWC, 0.05))*(1.0 + (fract(rnd*43.758) - 0.5)*2.0*uSpdWV);
    md = mix(md, 1.0, clamp(kf, 0.0, 1.0));
  }
  W *= md;
  W *= 1.0 + uBreath;
  W = max(W, 0.0025);

  float ext = 1.2 + 0.6*uRough + 0.8*uSplay;
  vec2 nrm = vec2(-aTan.y, aTan.x);
  vec2 p = aPos + nrm*(vn(vec2(sN*uWobbleF + rnd*37.0, rnd*3.0)) - 0.5)*uWobble*0.03*aE.z;
  p += nrm*side*W*ext + aTan*cap*W*ext;

  float rev = (uReveal - aB.y)/max(aB.z - aB.y, 1e-5);
  if(uUnit > 0){
    // uShown 個目の単位を uFrac まで書く。手前は全部、先はまだ出さない
    float d = (uUnit == 1 ? aB.w : aF) - (uShown - 1.0);
    rev = d < -0.5 ? 2.0 : d > 0.5 ? -1.0 : uUnit == 1 ? uFrac : (uFrac - aG.x)/max(aG.y - aG.x, 1e-5);
  }
  vSLim = rev >= 1.0 ? 1e6 : ease(max(rev, 0.0))*len;
  vS = s + cap*W*ext; vLen = len; vV = side*W*ext; vW = W;${X.vassign||''}
  vRand = rnd; vKind = kind; vCurv = curv; vIdx = aB.w; vDry = aE.y; vSize = max(aE.z, 0.05);
  // uGone 個目までの単位は消えた。次の 1 個が消えている途中
  vGone = uUnit > 0 ? clamp((uUnit == 1 ? aB.w : aF) + 1.0 - uGone, 0.0, 1.0) : 1.0;
  gl_Position = (rev <= 0.0 || vGone <= 0.0) ? vec4(2.0, 2.0, 2.0, 1.0) : place(p, aD);
}`;
  },
  strokeFS(X){
    X = X || {};
    return `#version 300 es
precision highp float;
in float vS, vLen, vV, vW, vRand, vKind, vCurv, vIdx, vSLim, vDry, vGone, vSize, vSlow, vSwell;${X.fin||''}
flat in int vId;
uniform float uSlowPool, uSwellPool;   // にじみ: 遅い所・筆圧で太った所の墨溜まりを足す
uniform vec4  uVF[${INK_VARIANTS*2}];     // 筆の組 × 2 vec4
uniform float uW0, uBristles, uStreak, uBContrast, uRefill;
#define uKasure   F0.x
#define uDryStart F0.y
#define uSpeedDry F0.z
#define uSplay    F0.w
#define uRough    F1.x
uniform float uTone, uPool, uFlowT, uBoilOff, uSoft, uLean, uFine, uRim;
out vec4 frag;
${InkBrush.NOISE}
void main(){
  vec4 F0 = uVF[vId*2], F1 = uVF[vId*2+1];
  float x = vV/vW;
  float s = clamp(vS, 0.0, vLen);
  float L = vLen;
  float u = s/L;
  float sW = ${X.sW||'s/(uW0*vSize)'};   // 毛の筋・縁・むらのノイズの座標 (X.sW = 軌跡に貼り付いた座標)
  float rnd = vRand*61.0;
  // 形: 両端は丸いキャップ。縁は進行方向のノイズで荒らす
  float over = max(0.0, max(-${X.overS||'vS'}, ${X.overS||'vS'} - ${X.overL||'vLen'}))/vW;
  float edge = 1.0 - uRough*0.4*vn(vec2(sW*1.1 + rnd, x > 0.0 ? 3.0 : 9.0));
  float tailTip = max(0.0, vS - vSLim)/vW;
  float r = length(vec2(x, max(over, tailTip)))/edge;
  float aa = clamp(fwidth(r), 0.02, 0.35) + uSoft*0.6;
  float mask = 1.0 - smoothstep(1.0 - aa, 1.0 + aa*0.5, r);
  if(mask <= 0.0) discard;

  // 毛の筋: 太さ方向に細かく、進行方向に長いノイズ
  float bid = x*uBristles*0.5 + rnd + uBoilOff;
  float ys  = sW/uStreak + uFlowT + rnd*0.37 + x*uLean;
  float b = mix(vn(vec2(bid, ys)), vn(vec2(bid*2.7 + 5.0, ys*1.7 + 9.0)), uFine);
  b = clamp((b - 0.5)*uBContrast + 0.5, 0.0, 1.0);

  // 墨の残量: uRefill 画ごとに墨を継ぐ
  float inkT = (mod(vIdx, uRefill) + u)/uRefill;
  inkT += 0.14*(vn(vec2(sW*0.25, vRand*9.0)) - 0.5);
  float dry = uKasure*vDry*smoothstep(uDryStart, 1.0, inkT);
  dry *= 1.0 - uSpeedDry*smoothstep(0.1, 0.7, vCurv);
  dry += uKasure*uRim*smoothstep(0.5, 1.0, abs(x))*smoothstep(uDryStart*0.6, 1.0, inkT);
  dry = min(dry, 0.8);                               // どれだけ乾いても筋は残す (線が消えると字にならない)
  float t = dry*1.15 - 0.22;
  float cov = smoothstep(t - 0.05, t + 0.07, b);

  // 毛先の割れ: 線の終わりに向かって毛束に分かれる
  float split = uSplay*smoothstep(0.55, 1.0, u)*(0.4 + 0.6*vKind);
  float tuft = vn(vec2(x*2.6 + rnd*1.3, sW*0.05));
  cov *= smoothstep(split*0.75 - 0.12, split*0.75 + 0.06, tuft*1.15);

  float a = mask*cov*vGone;
  float tone = 1.0 - uTone*(vn(vec2(sW*0.14 + rnd, x*0.7))*0.75 + 0.25*inkT);
  tone *= 1.0 - uTone*1.1*(1.0 - b);${X.tone||''}
  float rem = (L - s)/vW;
  float pool = uPool*clamp(smoothstep(0.65, 1.0, abs(x))*0.55 + vCurv*0.7 + exp(-rem*0.45)*(1.0 - vKind), 0.0, 1.0);
  pool = min(1.0, pool + uSlowPool*vSlow + uSwellPool*vSwell);
  frag = vec4(a, a*tone, a*pool, a*0.25);
}`;
  },
  compVS: `#version 300 es
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  vUv = p;
  gl_Position = vec4(p*2.0-1.0, 0.0, 1.0);
}`,
  compFS: `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2  uRes;
uniform vec3  uInk, uInk2, uPaper;
uniform float uDensity, uOverlap, uBleed, uBleedS, uFiber, uGrain, uSheen, uFade, uOpaque, uPaperAlpha;
uniform float uSheenAng, uSheenPow, uGamma, uRing, uHalo, uGrainS, uMottle, uVig;
uniform float uDepthOut;   // 1 = 墨のある所だけ一定の深度を書く (紙 = 外れ)
uniform sampler2D uSheet;  // Canvas: 焼き付けた書き置き (premultiplied)
uniform float uSheetOn, uLive, uDry;
uniform float uViewRot;   // Canvas: Rotate で画面全体 (紙の上の書き置きと書いている途中の墨) を中心まわりに回す (rad)
uniform float uBleedR, uBleedVar, uBleedPool, uBleedInk, uGrow, uBleedStyle;   // にじみの範囲・ばらつき・墨溜まり・墨の濃さ・広がりの進み   // uLive = 0 で書いている途中の墨を出さない (焼き付けたあと)
uniform int   uTaps;
out vec4 frag;
${INK_NOISE}
void main(){
  vec2 uv = vUv;
  float inside = 1.0;
  if(uViewRot != 0.0){
    vec2 ar = vec2(uRes.x/uRes.y, 1.0), q = (vUv - 0.5)*ar;
    float c = cos(uViewRot), sn = sin(uViewRot);
    uv = vec2(c*q.x - sn*q.y, sn*q.x + c*q.y)/ar + 0.5;
    inside = step(0.0, uv.x)*step(uv.x, 1.0)*step(0.0, uv.y)*step(uv.y, 1.0);   // 回して画面の外になった所は紙だけ
  }
  vec4 t = texture(uTex, uv)*inside;
  float a = t.r, tone = t.g, pool = t.b, over = t.a;
  vec2 asp = vec2(uRes.x/uRes.y, 1.0);
  vec2 p = uv*asp;
  if(uBleedStyle > 0.5 && uBleed > 0.0){
    // Ink: 輪郭のシルエットを変える。大きなうねりと紙の繊維の細かい毛羽で墨の縁をずらし、外へ広がった分だけ足す (中は削らない)
    float R = uBleed*0.016*uBleedR*uGrow;
    if(uBleedVar > 0.0) R *= max(0.1, 1.0 + uBleedVar*(vn(p*1.7 + 23.0)*2.0 - 1.0)*0.9);
    // ノイズの格子を斜めに回して何段か重ねる (縦横にそろうと輪郭が角張る)
    mat2 r1 = mat2(0.8, 0.6, -0.6, 0.8), r2 = mat2(0.28, 0.96, -0.96, 0.28);
    vec2 pa = r1*p*uBleedS*1.2;
    vec2 w1 = vec2(0.55*vn(pa) + 0.3*vn(r2*pa*2.03 + 1.7) + 0.15*vn(r1*pa*4.1 + 5.3),
                   0.55*vn(pa + 7.0) + 0.3*vn(r2*pa*2.03 + 9.1) + 0.15*vn(r1*pa*4.1 + 2.9)) - 0.5;
    vec2 qa = r2*p*uBleedS*7.0, qb = r1*p*uBleedS*7.0;
    vec2 w2 = vec2(0.6*vn(vec2(qa.x*0.35, qa.y*2.2) + 3.0) + 0.4*vn(qb*1.7 + 4.0),
                   0.6*vn(vec2(qb.x*2.2, qb.y*0.35) + 13.0) + 0.4*vn(qa*1.7 + 8.0)) - 0.5;
    vec2 off = (w1*1.8 + w2*(0.6 + 1.4*uFiber))*R/asp;
    vec4 t2 = texture(uTex, uv + off);
    float k = uBleedPool*clamp(t2.b/max(t2.r, 0.02), 0.0, 1.0)*2.0;   // 墨溜まり (遅い所・筆圧) はさらに遠くまで
    if(uBleedInk > 0.0) k += uBleedInk*clamp(t2.g/max(t2.r, 0.02), 0.0, 1.0)*1.5;
    if(k > 0.0) t2 = max(t2, texture(uTex, uv + off*(1.0 + k)));
    t2 *= uHalo;
    t = max(t, t2);
    a = t.r; tone = t.g; pool = t.b; over = t.a;
  }
  if(uTaps > 0 && uBleedStyle < 0.5){
    // にじみ: 紙の繊維ノイズでゆがめて周囲の墨を集める
    float R = uBleed*0.022*uBleedR*uGrow;
    float bv = 1.0;
    if(uBleedVar > 0.0){ bv = max(0.0, 1.0 + uBleedVar*(vn(p*1.7 + 23.0)*2.0 - 1.0)*0.9); R *= max(0.1, bv); }
    vec2 wv = vec2(vn(p*uBleedS), vn(p*uBleedS + 17.0)) - 0.5;
    wv += (vec2(vn(p*uBleedS*vec2(5.0, 0.7)), vn(p*uBleedS*vec2(0.7, 5.0))) - 0.5)*uFiber;
    float sum = 0.0;
    for(int i=0; i<uTaps; i++){
      float ang = float(i)*2.39996, rr = sqrt((float(i)+0.5)/float(uTaps));
      vec2 o = (vec2(cos(ang), sin(ang))*rr + wv*1.2)*R/asp;
      vec4 tt = texture(uTex, uv + o);
      float wgt = tt.r;
      if(uBleedInk > 0.0) wgt *= mix(1.0, clamp(tt.g/max(tt.r, 0.02), 0.0, 1.0)*1.6, uBleedInk);
      sum += wgt + uBleedPool*tt.b*1.5;
    }
    sum /= float(uTaps);
    float fib = vn(p*uBleedS*3.0)*0.5 + 0.5;
    float halo = smoothstep(0.12, 0.62, sum*fib*1.4);
    float wet = max(a, min(1.0, halo*0.82*uHalo*min(bv, 2.0)));
    tone += (wet - a)*0.72;
    a = wet;
  }
  float tooth = vn(p*uRes.y*0.33*uGrainS)*0.6 + vn(p*uRes.y*0.11*uGrainS + 3.0)*0.4;
  float dryEdge = 1.0 - smoothstep(0.55, 1.0, a);
  a *= 1.0 - uGrain*smoothstep(0.42, 0.78, tooth)*(0.4 + 0.6*dryEdge);
  if(uDry > 0.0) a *= 1.0 - uDry*smoothstep(0.3, 0.7, tooth)*(0.5 + 0.5*dryEdge);   // Canvas の筆の要素のかすれ

  float dark = clamp(uDensity*(a > 0.001 ? clamp(tone/max(t.r, 0.02), 0.0, 1.0) : 1.0) + pool*0.6 + over*uOverlap, 0.0, 1.0);
  if(uGamma != 1.0) dark = pow(dark, uGamma);
  if(uRing > 0.0){
    float rp = uRes.y/180.0;
    vec2 q = rp/uRes;
    float nb = 0.25*(texture(uTex, uv + vec2(q.x, 0.0)).r + texture(uTex, uv - vec2(q.x, 0.0)).r + texture(uTex, uv + vec2(0.0, q.y)).r + texture(uTex, uv - vec2(0.0, q.y)).r);
    float ring = clamp((t.r - nb)*3.0, 0.0, 1.0);
    dark *= mix(1.0, 0.2 + 0.8*ring, uRing);
  }
  vec3 ink = mix(uInk2, uInk, dark);
  if(uSheen > 0.0){
    vec2 px = 2.0/uRes;
    float gx = texture(uTex, uv + vec2(px.x, 0.0)).r - texture(uTex, uv - vec2(px.x, 0.0)).r;
    float gy = texture(uTex, uv + vec2(0.0, px.y)).r - texture(uTex, uv - vec2(0.0, px.y)).r;
    ink += uSheen*0.5*pow(clamp(dot(normalize(vec3(gx, gy, 0.6)), normalize(vec3(cos(uSheenAng), sin(uSheenAng), 0.6/0.7810250))), 0.0, 1.0), uSheenPow);
  }
  a = clamp(a, 0.0, 1.0)*uFade*uLive;
  vec3 paper = uPaper*(1.0 - uGrain*0.07*(tooth - 0.5));
  if(uMottle > 0.0) paper *= 1.0 - uMottle*0.3*(vn(p*3.0 + 41.0)*0.65 + vn(p*7.5 + 13.0)*0.35);
  if(uVig > 0.0){ vec2 vc = uv*2.0 - 1.0; paper *= 1.0 - uVig*0.55*smoothstep(0.35, 1.5, length(vc)); }
  vec4 S = uSheetOn > 0.5 ? texture(uSheet, uv)*inside : vec4(0.0);   // 紙の上の書き置き → その上に書いている途中の墨
  if(uOpaque > 0.5){ frag = vec4(mix(paper*(1.0 - S.a) + S.rgb, ink, a), 1.0); }
  else {
    float bo = S.a + uPaperAlpha*(1.0 - S.a);
    vec3  bp = S.rgb + uPaperAlpha*paper*(1.0 - S.a);
    float o = a + bo*(1.0 - a);
    vec3  c = (a*ink + (1.0 - a)*bp)/max(o, 1e-5);
    frag = vec4(c, o);
  }
  gl_FragDepth = (uDepthOut > 0.5 && max(a, S.a) > 0.12) ? 0.5 : 1.0;
}`,
  // シェーダのコンパイル / リンク。ログの頭は tag
  linker(gl, tag){
    return (vsrc, fsrc, name)=>{
      const sh = (type, src)=>{
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('['+tag+'] '+name+' shader:', gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vsrc));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fsrc));
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('['+tag+'] '+name+' link:', gl.getProgramInfoLog(p));
      p._u = {};
      return p;
    };
  },
  // 墨の FBO (owner の inkFBO / inkTex / inkW / inkH)
  ensureInk(o, gl, w, h){
    if(o.inkFBO && o.inkW === w && o.inkH === h) return;
    if(o.inkTex) gl.deleteTexture(o.inkTex);
    if(!o.inkFBO) o.inkFBO = gl.createFramebuffer();
    o.inkTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, o.inkTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.inkFBO);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.inkTex, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    o.inkW = w; o.inkH = h;
  },
  // 筆の uniform (置き場所の uniform は含まない)。o = { dz, W0, spdK, breath, reveal, shown, frac, gone, unit, vt (筆の組), val (組, キー → 値), boilOff, bt, bufs }
  setStroke(gl, sp, U, P, o){
    const dz = o.dz;
    const f = (n, v)=> gl.uniform1f(U(sp,n), v);
    f('uW0', o.W0); f('uPressF', +P.pressFreq||1); f('uWobbleF', +P.wobbleFreq||1);
    f('uSpdK', o.spdK || 1); f('uSpdSense', Math.max(0, +(P.speedSense ?? 1)));
    f('uSpdW', Math.max(0, Math.min(1, +P.speedWidth || 0))); f('uSpdWC', Math.max(0.05, +(P.speedWidthCurve ?? 1))); f('uSpdWV', Math.max(0, +P.speedWidthVar || 0));
    f('uSlowPool', Math.max(0, +P.bleedSpeed || 0)); f('uSwellPool', Math.max(0, +P.bleedPress || 0));
    f('uBreath', o.breath); f('uReveal', o.reveal); f('uShown', o.shown); f('uFrac', o.frac); f('uGone', o.gone);
    gl.uniform1i(U(sp,'uUnit'), o.unit);
    // 筆の組: スライダーをライブに効かせるため毎フレーム詰める
    const VT = o.bufs.vt || (o.bufs.vt = new Float32Array(INK_VARIANTS*20));
    const VF = o.bufs.vf || (o.bufs.vf = new Float32Array(INK_VARIANTS*8));
    o.vt.forEach((v, i)=>{
      const val = k=> dz(o.val(v, k));
      const nibOff = (v.mul && v.mul.nibOff) || 0;
      VT.set([ val('fontWidth'), val('nib'), ((+o.val(v,'nibAngle')||0) + nibOff)*Math.PI/180, val('pressure'),
               val('entry'), val('taperIn')*2.0, val('taperOut')*2.0, Math.max(0.1, +o.val(v,'taperPow')||1),
               val('harai'), val('tome'), val('corner'), val('wobble'),
               val('width')/Math.max(dz(P.width), 0.01), val('rough'), val('splay'), 0,
               Math.round(o.val(v,'ease')||0), Math.max(1, +o.val(v,'easePow')||1), 0, 0 ], i*20);
      VF.set([ val('kasure'), Math.min(0.98, +o.val(v,'dryStart')||0), val('speedDry'), val('splay'),
               val('rough'), 0, 0, 0 ], i*8);
    });
    gl.uniform4fv(U(sp,'uVT'), VT);
    gl.uniform4fv(U(sp,'uVF'), VF);
    f('uBristles', Math.max(1, +P.bristles||1)); f('uStreak', Math.max(0.1, +P.streak||1)); f('uBContrast', +P.bristleContrast||1);
    f('uRefill', Math.max(1, Math.round(+P.refill||1)));
    f('uTone', dz(P.tone)); f('uPool', dz(P.pool));
    f('uSoft', dz(P.edgeSoft)); f('uLean', dz(P.bristleLean));
    f('uFine', Math.max(0, Math.min(100, +P.fineHair))/100); f('uRim', Math.max(0, +P.rimDry)/100);
    f('uFlowT', (+P.flow||0)*o.bt*0.1); f('uBoilOff', o.boilOff);
  },
  // 合成の uniform (紙の焼き付け・Canvas の uniform は含まない)。o = { dz, bleed, taps, fade, dry, opaque, grow, bleedStyle, kd, bleedLive }
  setComp(gl, cp, U, P, o){
  const dz = o.dz;
  const c = (n, v)=> gl.uniform1f(U(cp,n), v);
  c('uDensity', dz(P.density)); c('uOverlap', dz(P.overlap)); c('uBleed', o.bleed); c('uBleedS', Math.max(0.5, +P.bleedScale||1));
  c('uFiber', dz(P.bleedFiber)); c('uGrain', dz(P.grain)); c('uSheen', dz(P.sheen)); c('uFade', o.fade);
  c('uDry', o.dry);
  c('uOpaque', o.opaque ? 1 : 0); c('uPaperAlpha', dz(P.paperAlpha));
  c('uSheenAng', (+P.sheenAngle||0)*Math.PI/180); c('uSheenPow', Math.max(1, +P.sheenPower||1)); c('uGamma', Math.max(0.1, +P.inkGamma||1));
  c('uGrow', o.grow);
  c('uBleedStyle', o.bleedStyle);   // Random は書くたび (nextSet) に引いた方
  // uBleedR / uBleedVar は FUDE 以来ここで設定していない (0 のまま)。o.bleedLive で本来の値を入れる (Attractor)
  if(o.bleedLive){ c('uBleedR', Math.max(0.05, +(P.bleedRadius ?? 1))); c('uBleedVar', Math.max(0, +P.bleedVar || 0)); }
  c('uBleedPool', Math.max(0, Math.max(+P.bleedSpeed || 0, +P.bleedPress || 0))); c('uBleedInk', Math.max(0, +P.bleedInk || 0));
  c('uRing', dz(P.edgeRing)); c('uHalo', Math.max(0, +P.bleedHalo)/100); c('uGrainS', Math.max(0.1, +P.grainSize)/100);
  c('uMottle', dz(P.paperMottle)); c('uVig', dz(P.paperVignette));
  gl.uniform1i(U(cp,'uTaps'), o.taps);
  c('uDepthOut', o.kd ? 1 : 0);
  },
  // 点列のリボン (strokes = [{ pts:[[x, y, r, 太さの倍率?]…], len, rand, t0, t1, kind, cx, cy, crand, wm, dm, tm, vid, ci, g0, g1 }]) を頂点 (V) と三角形の添字 (I) にする。
  //   o = { ox, oy (引く原点), tAcc (t0 / t1 を割る), em (曲率の尺度), aH (追加の属性を付ける。stroke に win / winLen / shade が要る), V / I (入れ物の使い回し) }。
  //   stroke の sv / dmv / shade / win は点ごとの値 (距離・かすれ・濃さ・テーパーの基準の距離)。戻り値の nv / ni が実際に使った量
  emitStrokes(strokes, o){
    const ox = o.ox || 0, oy = o.oy || 0, tAcc = o.tAcc || 1, em = o.em || 150, FLOATS = o.aH ? 29 : 25;
    let nv = 0, ni = 0;
    for(const s of strokes){ const m=s.pts.length + 2; nv += m*2; ni += (m-1)*6; }
    const V = o.V && o.V.length >= nv*FLOATS ? o.V : new Float32Array(nv*FLOATS), I = o.I && o.I.length >= ni ? o.I : new Uint32Array(ni);
    let vi = 0, ii = 0, base = 0;
    strokes.forEach((s, idx)=>{
      const pts = s.pts, n = pts.length;
      // 接線
      const tan = new Float32Array(n*2);
      for(let i=0;i<n;i++){
        const a=pts[Math.max(0,i-2)], b=pts[Math.min(n-1,i+2)];
        const dx=b[0]-a[0], dy=b[1]-a[1], m=Math.hypot(dx,dy)||1;
        tan[i*2]=dx/m; tan[i*2+1]=dy/m;
      }
      // 曲率 (0..1 に丸めて、なだらかにする)
      let curv = new Float32Array(n);
      for(let i=1;i<n-1;i++){
        const c = tan[(i-1)*2]*tan[(i+1)*2] + tan[(i-1)*2+1]*tan[(i+1)*2+1];
        const ang = Math.acos(Math.max(-1,Math.min(1,c)));
        curv[i] = Math.min(1, ang/(2*2/em) / 22);
      }
      for(let pass=0; pass<4; pass++){
        const q = curv.slice();
        for(let i=1;i<n-1;i++) q[i] = (curv[i-1]+2*curv[i]+curv[i+1])/4;
        curv = q;
      }
      const put = (i, cap, sv)=>{
        const p = pts[i];
        for(const side of [-1,1]){
          V[vi++]=p[0]-ox; V[vi++]=p[1]-oy;
          V[vi++]=tan[i*2]; V[vi++]=tan[i*2+1];
          V[vi++]=side; V[vi++]=s.sv ? s.sv[i] : sv; V[vi++]=s.len; V[vi++]=p[2];
          V[vi++]=s.rand; V[vi++]=s.t0/tAcc; V[vi++]=s.t1/tAcc; V[vi++]=idx;
          V[vi++]=curv[i]; V[vi++]=s.kind; V[vi++]=cap;
          V[vi++]=s.cx-ox; V[vi++]=s.cy-oy; V[vi++]=s.crand;
          V[vi++]=s.wm*(p[3]===undefined ? 1 : p[3]); V[vi++]=s.dmv ? s.dmv[i] : s.dm; V[vi++]=s.tm; V[vi++]=s.vid; V[vi++]=s.ci; V[vi++]=s.g0; V[vi++]=s.g1;
          if(o.aH){ V[vi++]=s.win[i]; V[vi++]=s.winLen; V[vi++]=s.shade[i]; V[vi++]=0; }
        }
      };
      put(0, -1, 0);
      let acc = 0;
      for(let i=0;i<n;i++){
        if(i>0) acc += Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]);
        put(i, 0, acc);
      }
      put(n-1, 1, s.len);
      const m = n + 2;
      for(let i=0;i<m-1;i++){
        const a=base+i*2;
        I[ii++]=a; I[ii++]=a+1; I[ii++]=a+2; I[ii++]=a+1; I[ii++]=a+3; I[ii++]=a+2;
      }
      base += m*2;
    });
    return { V, I, nv:vi, ni:ii, stride:FLOATS };
  },
  // 頂点の属性の並び (aH は emitStrokes の aH を付けたとき)
  bindStroke(gl, prog, aH){
    const stride = aH ? 29 : 25;
    const list = [['aPos',2,0],['aTan',2,2],['aA',4,4],['aB',4,8],['aC',3,12],['aD',3,15],['aE',4,18],['aF',1,22],['aG',2,23]];
    if(aH) list.push(['aH',4,25]);
    for(const [n, size, off] of list){
      const loc = gl.getAttribLocation(prog, n);
      if(loc < 0) continue;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride*4, off*4);
    }
  },
  // いま使う色 (o の P / seed / _rng / _paperLock / _col を使う)
  colorBase(o){
    const P = o.P, mode = Math.round(P.colorMode || 0);
    if(!mode) return P.paper === App.BG_DEFAULT ? { ink:P.ink, ink2:P.ink2, paper:App.bgOf(P.paper) } : P;   // 紙の Default = Background の色
    if(mode === 1) return INK_COLORS[Math.max(0, Math.min(INK_COLORS.length-1, Math.round(P.colorSet || 0)))];
    // Canvas では紙の色を最初のページで決めて保つ (_paperLock)。字の色は、紙と明暗が同じ側のセット / 配色から選ぶ (紙に溶けない)
    const lock = o._paperLock, lockLight = lock ? inkIsLight(lock) : null;
    const seed = Math.round(P.seed || 0), key = mode + '|' + seed + '|' + (lock ? lock.join(',') : '');
    if(o._colKey === key) return o._col;
    const r = o._rng(seed + 1201);
    if(mode === 2){
      const pool = lock ? INK_COLORS.filter(c=>inkIsLight(c.paper) === lockLight) : INK_COLORS;
      const c = pool[Math.floor(r()*pool.length)];
      o._col = lock ? { ink:c.ink, ink2:c.ink2, paper:lock } : c;
    }
    else {
      // 明るい紙 + 濃い字 か、暗い紙 + 明るい字 のどちらか (明るさの差で読める状態を保つ)
      const hue = r(), lightPaper0 = r() < 0.5, lightPaper = lock ? lockLight : lightPaper0, pHue = r() < 0.5 ? hue : (hue + 0.5 + (r()-0.5)*0.3) % 1;
      const paper = lock || (lightPaper ? inkHsl(pHue, 0.15 + r()*0.45, 0.84 + r()*0.1) : inkHsl(pHue, 0.2 + r()*0.5, 0.05 + r()*0.08));
      const sat = 0.45 + r()*0.5;
      let lit = lightPaper ? 0.12 + r()*0.22 : 0.68 + r()*0.22, ink = inkHsl(hue, sat, lit);
      // 黄色は同じ明度でも明るいので、実際のコントラストが 4.5 に届くまで字の明度を離す
      for(let i=0; i<12 && inkContrast(ink, paper) < 4.5; i++){
        lit = lightPaper ? lit*0.82 : lit + (1 - lit)*0.25;
        ink = inkHsl(hue, sat, lit);
      }
      o._col = { ink, ink2:ink.map((v, i)=> v*0.6 + paper[i]*0.4), paper };
    }
    o._colKey = key;
    return o._col;
  },
  // 互いに違う色を n 個 (色相を等間隔にずらして並びを混ぜる。字の明度は紙と読める側へ離す)。r = 乱数
  distinctInks(paper, n, r){
    const light = inkIsLight(paper), h0 = r(), out = [];
    for(let i=0; i<n; i++){
      const hue = (h0 + i/n + (r()-0.5)*0.4/n) % 1, sat = 0.55 + r()*0.4;
      let lit = light ? 0.3 + r()*0.12 : 0.6 + r()*0.15, ink = inkHsl(hue, sat, lit);
      for(let k=0; k<12 && inkContrast(ink, paper) < 4.5; k++){
        lit = light ? lit*0.85 : lit + (1 - lit)*0.25;
        ink = inkHsl(hue, sat, lit);
      }
      out.push({ ink, ink2:ink.map((v, j)=> v*0.6 + paper[j]*0.4) });
    }
    for(let i=n-1; i>0; i--){ const j = Math.floor(r()*(i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t; }
    return out;
  },
};
