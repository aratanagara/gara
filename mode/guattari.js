'use strict';
/* CARTOGRAPHIE SCHIZOANALYTIQUE engine — vj の Code (kind:'guattari')。フェリックス・ガタリのダイアグラムの試作 (synomare、2026-12-05 の v11 を移植)。
   「図が絵を動かす」: 四つの区域 (F 流れ / Φ 機械状門 / T 実存的領土 / U 非物体的宇宙) に素材を注ぎ、図の矢印を速度場にしてフィードバックで移流する。
   - 8 拍ごとの出来事 (4 種を順に): 1973 年の行列 (升目ごとに反転・粗く・斜線・鏡・E⇅C・行ずらし) / 機械状門の流線 (速度場に沿う LIC) /
     カオスモーズ (四つの縮小写像の和で画面を自分に写す反復関数系。1/4 拍ごとに幾何的な分割の規則が替わる) / 相空間 φ (Clifford の写像で画面を折る)。
   - 記号と語は 2 拍ごとに替わる規則で置く (格子 / Pc のまわりの軌道 / 矢印に沿う流れ / セル・オートマトン / リサジュー)。移るときは L 字の道筋。
   - 図 (十字の軸・矢印・感覚の三角形・Pc・相空間の枠・行列・見出し) は Canvas2D で描き、最後のパスで重ねる。
   - 素材の場は 1280×720 で 30 Hz の一定の刻みで進める (フレームレートに依らない)。図と最後のパスは出力の解像度。
   記号は 有馬「『分裂分析的地図作成法』における四機能素の研究」に出てくるもの。区域の配置は試作の配置 (原典の図版では未確認)。
   書体は端末にあれば DIN Next / Neue Haas Grotesk / Maison Neue Mono / 游ゴシック / 游明朝 (同梱しない。無ければ Helvetica・等幅に落ちる)。
   IF: init(gl) / update() / render({fbo,w,h,slot,beat,clock,opaque}) / P / PDefaults / SPECS */
const Guattari = (()=>{
const W = 1280, H = 720, ASP = W / H;   // 図の論理座標 (出力の大きさへ拡大して描く)
const SW = 1280, SH = 720;              // 素材の場の解像度
const FONTS = {
  MONO: '"Maison Neue Mono","MaisonNeue-Mono",ui-monospace,Menlo,Consolas,monospace',
  DIN: '"DIN Next LT Pro","DINNextLTPro-Regular","Helvetica Neue",Helvetica,Arial,sans-serif',
  DINL: '"DIN Next LT Pro UltraLight","DINNextLTPro-UltraLight","Helvetica Neue",Helvetica,Arial,sans-serif',
  HAASL: '"Neue Haas Grotesk Display Std","NHaasGroteskDSStd-35XLt","Helvetica Neue",Helvetica,Arial,sans-serif',
};
const YUGO = '"YuGothic","Yu Gothic","yu-gothic-pr6n","Hiragino Sans",sans-serif';
const YUMIN = '"YuMincho","Yu Mincho","yu-mincho-pr6n","Hiragino Mincho ProN",serif';
let SEED = 0, EVON = true;
function rng(seed){ let a = (seed + SEED * 7919) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const ease2 = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const fr = x => x - Math.floor(x);
// 量子化した時間: 1/n 拍ごとに進み、各段の頭 d 拍で滑らかに移る
const qstep = (b, n, d) => { const s = Math.floor(b * n); return s + ease((b * n - s) / (d * n)); };
const MEMOS = [];
function memo(fn){ const m = new Map(); MEMOS.push(m); return (...a) => { const k = a.join('|'); if(m.has(k)) return m.get(k); if(m.size > 64) m.clear(); const v = fn(...a); m.set(k, v); return v; }; }
const clearMemos = () => MEMOS.forEach(m => m.clear());

// ---------- 入れ子の図 (8 拍ごとに 1 段寄る) ----------
const C0 = [ASP / 2, 0.5];
const QOFF = [[-.25, -.25], [-.25, .25], [.25, -.25], [.25, .25]];
const zoomAt = memo(B => {
  const e = Math.floor(B / 8), f = B - e * 8;
  const q = Math.floor(rng(300 + e)() * 4), q2 = Math.floor(rng(301 + e)() * 4);
  const z = f > 6.5 ? ease2((f - 6.5) / 1.5) : 0;
  const s = Math.pow(2, z);
  const Z = [C0[0] + QOFF[q][0] * ASP, C0[1] + QOFF[q][1]];
  const ctr = [C0[0] + (Z[0] - C0[0]) * z, C0[1] + (Z[1] - C0[1]) * z];
  return { e, q, q2, z, s, Z, ctr };
});
const tf = (zm, p) => [C0[0] + (p[0] - zm.ctr[0]) * zm.s, C0[1] + (p[1] - zm.ctr[1]) * zm.s];
const ZN = ['F', 'P', 'T', 'U'], ZLAB = { F: 'F', P: 'Φ', T: 'T', U: 'U' }, ZIDX = { F: 0, P: 1, T: 2, U: 3 };
function zoneCenter(z, lvl = 0, base = C0, size = 1){ const o = QOFF[ZIDX[z]]; return [base[0] + o[0] * ASP * size, base[1] + o[1] * size]; }
const pcAt = memo(B => {
  const n = Math.floor(B / 4), f = ease((B - n * 4) / 0.6);
  const p = k => { const r = rng(1000 + k); return [ASP * (0.2 + 0.6 * r()), 0.2 + 0.6 * r()]; };
  const a = p(n - 1), b = p(n); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
});
const arrowsAt = memo(B => {
  const zm = zoomAt(B), out = [];
  for(let k = Math.floor(B) - 2; k <= Math.floor(B); k++){
    if(k < 0) continue;
    const r = rng(77 + k * 13);
    for(let j = 0; j < 4; j++){
      const age = B - k - j * 0.06; if(age < 0 || age > 2.5) continue;
      const za = ZN[Math.floor(r() * 4)]; let zb = ZN[Math.floor(r() * 4)]; if(zb === za) zb = ZN[(ZN.indexOf(za) + 1 + Math.floor(r() * 3)) % 4];
      const nest = r() < 0.35 ? 0.5 : 1;
      const base = nest < 1 ? zm.Z : C0;
      const jit = z => { const c = zoneCenter(z, 0, base, nest); return tf(zm, [c[0] + (r() - 0.5) * 0.5 * nest, c[1] + (r() - 0.5) * 0.3 * nest]); };
      const fromPc = r() < 0.3;
      const a = fromPc ? pcAt(k) : jit(za), b = jit(zb);
      const grow = ease(age / 0.25), life = age < 2 ? 1 : 1 - (age - 2) / 0.5;
      out.push({ a, b, grow, s: life * (0.7 + 0.6 * r()), from: fromPc ? 'Pc' : ZLAB[za], to: ZLAB[zb], v: r(), bend: (r() - 0.5) * 0.3, nest });
    }
  }
  return out.slice(-16);
});
function matrixAt(B){
  const n = Math.floor(B / 4), f = B - n * 4; if(f < 1 || f > 3) return null;
  const r = rng(500 + n); const w = 0.55 + 0.3 * r(), h = 0.38 + 0.2 * r();
  return { x: (ASP - w) * r(), y: 0.08 + (0.84 - h) * r(), w, h, on: clamp(Math.min(f - 1, 3 - f) * 6, 0, 1), ops: [0, 1, 2, 3, 4, 5].map(() => Math.floor(r() * 4)) };
}
function trianglesAt(B, pc){
  const rot = B * 0.35, R1 = 0.17 + 0.03 * Math.sin(B * 1.3), R2 = 0.14;
  const off = [0.08 * Math.cos(B * .5), 0.05 * Math.sin(B * .7)];
  const tri = (c, R, a0) => [0, 1, 2].map(i => [c[0] + Math.cos(a0 + i * 2.094) * R, c[1] + Math.sin(a0 + i * 2.094) * R]);
  const A = tri([pc[0] - off[0], pc[1] - off[1]], R1, rot + Math.PI / 2), E = tri([pc[0] + off[0], pc[1] + off[1]], R2, -rot - Math.PI / 2);
  const open = clamp(Math.sin((B % 4) / 4 * Math.PI) * 1.4, 0, 1);
  return { A, E, seam: [A[2], E[1]], open };
}
const attractor = memo(B => {
  const n = Math.floor(B), f = ease((B - n) / 0.5); const r0 = rng(900 + n), r1 = rng(901 + n);
  const c0 = [-1.7 + r0() * .4, 1.3 + r0() * .4, -0.1 + r0() * .4, -1.2 + r0() * .4], c1 = [-1.7 + r1() * .4, 1.3 + r1() * .4, -0.1 + r1() * .4, -1.2 + r1() * .4];
  const [a, b, c, d] = c0.map((v, i) => v + (c1[i] - v) * f);
  const pts = []; let x = .1, y = .1;
  for(let i = 0; i < 2600; i++){ const nx = Math.sin(a * y) + c * Math.cos(a * x), ny = Math.sin(b * x) + d * Math.cos(b * y); x = nx; y = ny; if(i > 20) pts.push(x, y); }
  return { pts, coef: [a, b, c, d] };
});

// ---------- 8 拍ごとの出来事 ----------
const EVN = ['MATRICE 1973 — EXPRESSION / CONTENU', 'PHYLUM MACHINIQUE — LIGNES DE CHAMP', 'CHAOSMOSE — X = ∪ wᵢ(X)', 'ESPACE DE PHASE φ — ATTRACTEUR'];
function evEnv(u){ return Math.min(ease(u / .12), 1 - clamp((u - .75) / .25, 0, 1)); }
function evAt(B){ if(!EVON) return null; const x = B + 1.5, k = Math.floor(x / 8), u = (x - 8 * k) / 2; if(k < 1 || u >= 1 || u < 0) return null; return { k, type: (k - 1) % 4, u, env: evEnv(u) }; }
function evEnvK(B, k){ const u = (B + 1.5 - 8 * k) / 2; return u < 0 || u >= 1 ? 0 : evEnv(u); }
// 行列の罫 (半拍ごとに位置が替わる): [列 1, 列 2, 行]
function gridAt(B, k){ const st = Math.floor(B * 2), f = ease((B * 2 - st) / .35);
  const g = s => { const r = rng(700 + k * 31 + s); return [ASP * (.22 + .16 * r()), ASP * (.56 + .18 * r()), .36 + .26 * r()]; };
  const a = g(st - 1), b = g(st); return a.map((v, i) => v + (b[i] - v) * f); }
function cellsAt(k, u){ const r = rng(710 + k); const order = [0, 1, 2, 3, 4, 5].sort(() => r() - .5), ops = [0, 1, 2, 3, 4, 5].sort(() => r() - .5);
  const rank = []; order.forEach((c, i) => rank[c] = i);
  const on = [0, 1, 2, 3, 4, 5].map(c => (u * 9 > rank[c] + .5 && !(u > .78 && (u - .78) * 30 > rank[c])) ? 1 : 0);
  return { on, ops, rank }; }
const OPN = ['INVERSION', 'PIXEL', 'HACHURE', 'MIROIR', 'TRANSPOSITION E ⇅ C', 'GLISSEMENT'];
const PANEL = [24, H / 2 - 81, 230, 170];
function attBox(env){ const e = ease2(env); return PANEL.map((v, i) => v + ([0, 0, W, H][i] - v) * e); }
const attFor = B => { const ev = evAt(B); return attractor(ev && ev.type === 3 ? Math.floor(B * 4) / 4 + ease(fr(B * 4) / .5) * .25 : B); };
const toP = q => [q[0] / W * ASP, 1 - q[1] / H];
const P = (p) => [p[0] / ASP * W, H - p[1] * H];

// ---------- 記号と語: 規則で置く ----------
const GLYPHS = ['Pc', 'φ₁ ⊂ φ₂', 'θ₁  θ₂  …  θn', 'δ', 'Ec ⟷ CΦ', 'mts · sts · fts', 'me · se · fe', 'P.d.C.', 'F → Φ', 'T ⇄ U', '∫', '∞', 'Φ ∩ U', 'v → ∞',
  'déterritorialisation', 'ritournelle', 'transversalité', 'chaosmose', 'plus-value machinique', 'hypercomplexité', 'hétérogenèse', 'processualité',
  '脱領土化', 'リトルネロ', '横断性', '超複雑', '機械状剰余価値', '決定可能性の無限速度', '相曲面', '異質生成', 'プロセッション', 'リセッション', '偶然性の点'];
const NG = 48;
const NK = ['grid', 'orbit', 'stream', 'ca', 'liss'];
const KN = { grid: 'GRILLE — DÉCALAGE PAR RANG', orbit: 'ORBITES — Pc', stream: 'FLUX — LE LONG DES VECTEURS', ca: 'AUTOMATE CELLULAIRE', liss: 'LISSAJOUS', ev0: 'MATRICE', ev1: 'AXES', ev2: 'SOMMETS IFS', ev3: 'ITÉRÉS φ' };
// 規則の並び: 8 拍ごとに 4 つ (拍 .5 / 2.5 / 4.5 の規則と、6.5 の出来事の構造)。試作では 40 拍分だったのを果てなく続ける
const SOFF = [.5, 2.5, 4.5];
function segAt(n){
  const k = Math.floor(n / 4), j = n % 4;
  if(j < 3){ const r = rng(1300 + n * 7); return { s: n === 0 ? -1 : 8 * k + SOFF[j], kind: NK[n % 5], idx: n, prm: [r(), r(), r(), r()] }; }
  return { s: 8 * k + 6.5, kind: EVON ? 'ev' + (k % 4) : NK[n % 5], k: k + 1, idx: n, prm: EVON ? [0, 0, 0, 0] : (r => [r(), r(), r(), r()])(rng(1300 + n * 7)) };
}
const segIdx = B => { let n = Math.max(0, 4 * Math.floor(B / 8) - 4); while(segAt(n + 1).s <= B) n++; return n; };
const RULES = [90, 30, 110, 150, 45];
const LISS = [[3, 2], [5, 4], [3, 4], [5, 6], [2, 3]];
const GX0 = .42, GXW = ASP - .5;
const caAt = memo((idx, B) => { const seg = segAt(idx), rule = RULES[Math.floor(seg.prm[0] * 5)], r = rng(1400 + idx);
  const g = 5 + Math.floor((B - Math.max(seg.s, 0)) * 2), rows = [Array.from({ length: 16 }, (_, c) => c === 8 || r() < .18 ? 1 : 0)];
  for(let i = 1; i <= g; i++){ const p = rows[i - 1]; rows.push(p.map((_, c) => (rule >> ((p[(c + 15) % 16] << 2) | (p[c] << 1) | p[(c + 1) % 16])) & 1)); }
  const f = ease(fr((B - Math.max(seg.s, 0)) * 2) / .3), alive = [], dead = [];
  for(let j = 0; j < 6; j++){ const G = g - j, y = .14 + (j - (1 - f)) * .13; rows[G].forEach((v, c) => (v ? alive : dead).push([GX0 + c * GXW / 16, y, G])); }
  return { rule, alive, dead, g, f, rows }; });
function bez(a, t){ const A = P(a.a), Bp = P(a.b); const ex = A[0] + (Bp[0] - A[0]) * a.grow, ey = A[1] + (Bp[1] - A[1]) * a.grow;
  const mx = (A[0] + ex) / 2 - (ey - A[1]) * a.bend, my = (A[1] + ey) / 2 + (ex - A[0]) * a.bend;
  const u = 1 - t; return toP([u * u * A[0] + 2 * u * t * mx + t * t * ex, u * u * A[1] + 2 * u * t * my + t * t * ey]); }
// 出来事 1 (機械状門) の速度場
function velJS(p, arrows, pc, rad, swirl){ let vx = 0, vy = 0;
  for(const a of arrows){ const e = [a.a[0] + (a.b[0] - a.a[0]) * a.grow, a.a[1] + (a.b[1] - a.a[1]) * a.grow]; const abx = e[0] - a.a[0], aby = e[1] - a.a[1], L = Math.max(Math.hypot(abx, aby), 1e-3);
    const h = clamp(((p[0] - a.a[0]) * abx + (p[1] - a.a[1]) * aby) / (L * L), 0, 1), dx = p[0] - a.a[0] - abx * h, dy = p[1] - a.a[1] - aby * h, w = Math.exp(-(dx * dx + dy * dy) / .0018) * a.s * .9 * (.4 + .6 * h); vx += abx / L * w; vy += aby / L * w; }
  const dx = p[0] - pc[0], dy = p[1] - pc[1], r = Math.hypot(dx, dy), g1 = rad * Math.exp(-r * r / .06) / (r + .02), g2 = swirl * Math.exp(-r * r / .03) / (r + .06);
  return [vx + dx * g1 - dy * g2, vy + dy * g1 + dx * g2]; }
const kickRad = B => (Math.floor(B) % 2 ? -1 : 1) * .5 * Math.exp(-(B % 1) * 5);
// 出来事 2: カオスモーズ。四つの機能素 F Φ T U をそれぞれ縮小写像 wᵢ にし、画面そのものを w₁ ∪ … ∪ w₄ で自分に写す (反復関数系のフィードバック)。
// 分裂の規則 (1/4 拍ごとに次へ、頭 30% で滑らかに移る)。各写像 = [中心 x (画面幅の割合), 中心 y, 横の縮尺 (負 = 鏡像), 縦の縮尺, 回転]
const IFS_L = ['F', 'Φ', 'T', 'U'];
const IFS_RULES = [
  { n: 'PARTITION 2 × 2', m: [[.25, .25, .5, .5, 0], [.25, .75, .5, .5, 0], [.75, .25, .5, .5, 0], [.75, .75, .5, .5, 0]] },
  { n: 'COLONNES 4 × 1', m: [[.125, .5, .25, 1, 0], [.375, .5, -.25, 1, 0], [.625, .5, .25, 1, 0], [.875, .5, -.25, 1, 0]] },
  { n: 'MIROIRS 2 × 2', m: [[.25, .25, -.5, .5, 0], [.25, .75, .5, .5, Math.PI], [.75, .25, .5, .5, Math.PI], [.75, .75, -.5, .5, 0]] },
  { n: 'RANGS 1 × 4', m: [[.5, .125, 1, .25, 0], [.5, .375, -1, .25, 0], [.5, .625, 1, .25, 0], [.5, .875, -1, .25, 0]] },
  { n: 'COINS 1/3 — POUSSIÈRE', m: [[1 / 6, 1 / 6, 1 / 3, 1 / 3, 0], [1 / 6, 5 / 6, 1 / 3, 1 / 3, 0], [5 / 6, 1 / 6, 1 / 3, 1 / 3, 0], [5 / 6, 5 / 6, 1 / 3, 1 / 3, 0]] },
  { n: 'CASCADE 1/2 · 1/4 · 1/8', m: [[.25, .5, .5, 1, 0], [.75, .75, .5, .5, 0], [.625, .25, .25, .5, 0], [.875, .25, -.25, .5, 0]] },
  { n: 'DIAGONALE 1/2', m: [[.25, .75, .5, .5, 0], [.75, .25, .5, .5, 0], [.5, .5, .5, .5, 0], [.25, .25, -.5, -.5, 0]] },
];
function ifsRule(B){ const q = B * 4, st = Math.floor(q), e = ease2(clamp((q - st) / .3, 0, 1)); return { a: IFS_RULES[((st - 1) % 7 + 7) % 7], b: IFS_RULES[(st % 7 + 7) % 7], e }; }
function ifsAt(B, k){ const { a, b, e } = ifsRule(B + k * 3);
  return [0, 1, 2, 3].map(i => { const A = a.m[i], Bm = b.m[i], L = j => A[j] + (Bm[j] - A[j]) * e; return { c: [L(0) * ASP, L(1)], sx: L(2), sy: L(3), th: L(4) }; }); }
const ifsMap = (w, p) => { const dx = (p[0] - ASP / 2) * w.sx, dy = (p[1] - .5) * w.sy, c = Math.cos(w.th), sn = Math.sin(w.th); return [w.c[0] + c * dx - sn * dy, w.c[1] + sn * dx + c * dy]; };
function tgt(idx, i, B){
  const seg = segAt(idx), bt = B - Math.max(seg.s, 0);
  switch(seg.kind){
    case 'grid': { const c = i % 8, r = Math.floor(i / 8), dir = r % 2 ? -1 : 1, sp = 1 + (r % 3);
      const cc = ((c + qstep(bt, 1, .2) * dir * sp) % 8 + 8) % 8; return [GX0 + cc * GXW / 8, .86 - r * .145, 1]; }
    case 'orbit': { const pc = pcAt(B), k = i % 4, j = Math.floor(i / 4), R = .075 + .07 * k;
      const ang = Math.PI * 2 * j / 12 + qstep(bt, 2, .12) * (k % 2 ? -1 : 1) * (k + 1) * Math.PI * 2 / 24; return [pc[0] + Math.cos(ang) * R, pc[1] + Math.sin(ang) * R, 1]; }
    case 'stream': { const ar = arrowsAt(B); if(!ar.length) return [GX0, .5, 0]; const a = ar[i % ar.length], m = Math.floor(i / ar.length);
      const t = fr(m / 3 + qstep(B, 4, .08) / 16); const q = bez(a, t); return [q[0], q[1], clamp(a.s, 0, 1)]; }
    case 'ca': { const ca = caAt(idx, B); const q = i < ca.alive.length ? ca.alive[i] : ca.dead[i % Math.max(1, ca.dead.length)]; return [q[0], q[1], i < ca.alive.length ? 1 : 0]; }
    case 'liss': { const [a, b] = LISS[Math.floor(seg.prm[0] * 5)], th = Math.PI * 2 * i / NG + qstep(bt, 4, .08) * Math.PI * 2 / 48;
      return [ASP * .6 + .55 * Math.sin(a * th + seg.prm[1] * 3), .5 + .36 * Math.sin(b * th), 1]; }
    case 'ev0': { const g = gridAt(B, seg.k), ci = i % 6, cx = ci % 3, cy = Math.floor(ci / 3), row = Math.floor(i / 6);
      const x0 = [0, g[0], g[1]][cx], top = cy === 0 ? 1 : g[2], h = cy === 0 ? 1 - g[2] : g[2];
      return [x0 + .03, top - .1 - row * (h - .14) / 8, 1]; }
    case 'ev1': { const ar = arrowsAt(B), pc = pcAt(B), c = i % 8, r = Math.floor(i / 8); let q = [.16 + c * (ASP - .32) / 7, .14 + r * .145];
      const n = Math.floor(qstep(B, 4, .1)) % 16 + 4; for(let t = 0; t < n; t++){ const v = velJS(q, ar, pc, kickRad(B), .25), l = Math.hypot(v[0], v[1]); if(l < 1e-3) break; q = [q[0] + v[0] / l * .012, q[1] + v[1] / l * .012]; }
      return [clamp(q[0], .02, ASP - .1), clamp(q[1], .03, .97), 1]; }
    case 'ev2': { const ws = ifsAt(B, seg.k), a = i % 4, b = Math.floor(i / 4) % 4, n = Math.floor(i / 16), q0 = [[ASP * .5, .5], [ASP * .2, .8], [ASP * .8, .2]][n];
      const q = ifsMap(ws[a], ifsMap(ws[b], q0)); return [clamp(q[0], .02, ASP - .1), clamp(q[1], .03, .97), 1]; }
    case 'ev3': { const at = attFor(B), box = attBox(evEnvK(B, seg.k)), n = at.pts.length / 2, j = (i * 53) % n;
      const q = toP([box[0] + box[2] / 2 + at.pts[j * 2] * box[2] * .2, box[1] + box[3] / 2 + at.pts[j * 2 + 1] * box[3] * .2]); return [q[0], q[1], 1]; }
  }
  return [GX0, .5, 0];
}
function glyphsAt(B){
  const idx = segIdx(B), seg = segAt(idx), out = [];
  for(let i = 0; i < NG; i++){
    const to = tgt(idx, i, B);
    const from = idx > 0 ? tgt(idx - 1, i, seg.s) : (r => [r() * ASP, r(), 0])(rng(50 + i));
    const delay = ((i * 7) % 12) * .03, u = clamp((B - seg.s - delay) / .5, 0, 1);
    const xFirst = i % 2 === 0;
    // L 字の道筋: 先に一方の軸、次にもう一方
    const k1 = ease(clamp(2 * u, 0, 1)), k2 = ease(clamp(2 * u - 1, 0, 1));
    const pos = xFirst ? [from[0] + (to[0] - from[0]) * k1, from[1] + (to[1] - from[1]) * k2] : [from[0] + (to[0] - from[0]) * k2, from[1] + (to[1] - from[1]) * k1];
    const corner = xFirst ? [to[0], from[1]] : [from[0], to[1]];
    out.push({ p: pos, from, corner, u, a: from[2] + (to[2] - from[2]) * u, g: GLYPHS[(i * 7 + seg.idx * 5) % GLYPHS.length], i });
  }
  return { idx, seg, list: out };
}

// ---------- シェーダー ----------
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const COMMON = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T, B, ASPR;
out vec4 o;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
`;
// 素材の場 (r = 素材、g = 強く引かれた所 = 赤、b = 版ずれの残像)。図の矢印と Pc の場で移流し、拍の区域に素材を注ぐ
const SIM = COMMON + `
uniform sampler2D prev; uniform sampler2D attT;
uniform vec4 uA[16]; uniform float uS[16]; uniform int nA;
uniform vec2 uPc; uniform float uRad, uSwirl, uInj, uKick, uAttInj;
uniform vec4 uZone; uniform float uZs; uniform vec4 uIfs[4]; uniform float uIfsTh[4]; uniform float uIfsOn;
vec2 vel(vec2 p){
  vec2 v = vec2(0.);
  for(int i = 0; i < 16; i++){ if(i >= nA) break;
    vec2 a = uA[i].xy, b = uA[i].zw, ab = b - a; float L = max(length(ab), 1e-3);
    float h = clamp(dot(p - a, ab) / (L * L), 0., 1.); float d = length(p - a - ab * h);
    v += ab / L * exp(-d * d / .0018) * uS[i] * (.4 + .6 * h); }
  vec2 dp = p - uPc; float r = length(dp);
  v += dp / (r + .02) * uRad * exp(-r * r / .06);
  v += vec2(-dp.y, dp.x) / (r + .06) * uSwirl * exp(-r * r / .03);
  return v;
}
float matterAt(vec2 p, vec2 c, float k){
  vec2 q = (p - c) / k; float m = 0.;
  if(q.x < 0. && q.y < 0.){ float row = floor(p.y * 110. / k); m = step(.8, fract(p.y * 110. / k)) * step(.52, n2(vec2(p.x * 9. / k - T * (2.5 + h1(row) * 3.), row))); }
  else if(q.x < 0.){ vec2 g = fract(p * 28. / k) - .5; m = step(max(abs(g.x), abs(g.y)), .34) * step(min(abs(g.x), abs(g.y)), .035) * step(.5, h2(floor(p * 28. / k) + floor(T * 2.))); }
  else if(q.y < 0.){ vec2 tc = c + vec2(ASPR * .25, -.23) * k; float r = length(p - tc) / k; m = step(.88, fract(r * 30. - T * .8)) * step(r, .2) * step(.05, r); }
  else { vec2 cell = floor(p * 70. / k); float hh = h2(cell); m = step(.975, hh) * (.6 + .4 * sin(T * 6. + hh * 50.)); }
  return m;
}
void main(){
  vec2 uv = gl_FragCoord.xy / R; vec2 p = uv * vec2(ASPR, 1.);
  vec2 v = vel(p);
  vec2 q = p - v * (1. / 30.);
  vec2 quv = q / vec2(ASPR, 1.);
  vec4 pr = texture(prev, quv);
  if(uIfsOn > 0.){ float best = 0., red = 0.;   // 画面を四つの縮小写像の和で自分に写す
    for(int i = 0; i < 4; i++){ vec4 M = uIfs[i]; vec2 d = p - M.xy; float c = cos(-uIfsTh[i]), s = sin(-uIfsTh[i]); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y) / M.zw;
      vec2 q2 = vec2(ASPR * .5, .5) + d;
      if(q2.x > 0. && q2.x < ASPR && q2.y > 0. && q2.y < 1.){ vec4 t = texture(prev, q2 / vec2(ASPR, 1.)); best = max(best, i == 1 ? (1. - smoothstep(.25, .45, t.r)) * .62 : t.r); red = max(red, i == 1 ? t.r : t.g * .92); } }
    pr.r = mix(pr.r, max(best, pr.r * .3), uIfsOn); pr.g = mix(pr.g, red, uIfsOn); }
  float m = matterAt(p, uZone.xy, uZs);
  vec2 di = abs(p - uZone.zw) / vec2(ASPR, 1.);
  if(max(di.x, di.y) < .25 * uZs) m = max(m * .4, matterAt(p, uZone.zw, .5 * uZs));
  float zi = (p.x < uZone.x ? 0. : 2.) + (p.y < uZone.y ? 0. : 1.);
  float inj = uInj * (zi == mod(floor(B), 4.) ? .45 + .55 * uKick : .3);
  m *= inj;
  m = max(m, texture(attT, uv).r * uAttInj);   // アトラクターの点の雲が素材を注ぐ
  float spd = length(v);
  vec4 nw;
  nw.r = max(pr.r * mix(.978, 1., uIfsOn), m);
  nw.g = max(pr.g * mix(.9, 1., uIfsOn), smoothstep(.45, 1.1, spd) * step(.45, pr.r));
  nw.b = max(pr.b * .93, smoothstep(.9, 2., spd) * step(.3, pr.r));
  nw.a = 1.;
  o = nw;
}`;
// 出来事 1 の速度場 (半解像度のテクスチャに書き、LIC はそれを読むだけ。積分の中で毎歩計算すると Intel UHD でコンテキストを失った)
const VELP = COMMON + `
uniform vec4 uA[16]; uniform float uS[16]; uniform int nA; uniform float uRad, uSwirl; uniform vec2 uPc;
vec2 velS(vec2 p){ vec2 v = vec2(0.);
  for(int i = 0; i < 16; i++){ if(i >= nA) break; vec2 a = uA[i].xy, b = uA[i].zw, ab = b - a; float L = max(length(ab), 1e-3);
    float h = clamp(dot(p - a, ab) / (L * L), 0., 1.); float d = length(p - a - ab * h); v += ab / L * exp(-d * d / .0018) * uS[i] * (.4 + .6 * h); }
  vec2 dp = p - uPc; float r = length(dp); v += dp / (r + .02) * uRad * exp(-r * r / .06) + vec2(-dp.y, dp.x) / (r + .06) * uSwirl * exp(-r * r / .03);
  float e = .01, n0 = n2(p * 3.1 + T * .15), nx = n2((p + vec2(e, 0.)) * 3.1 + T * .15), ny = n2((p + vec2(0., e)) * 3.1 + T * .15);
  return v + vec2(ny - n0, -(nx - n0)) / e * .05; }
void main(){ vec2 p = gl_FragCoord.xy / R * vec2(ASPR, 1.); o = vec4(velS(p), 0., 1.); }`;
// 見せる: 素材の場を白黒 + 赤にし、出来事で画面を変換し、図 (Canvas2D) を重ねる。f は 1280×720 の論理の画素
const SHOW = COMMON + `
uniform float uLS;
uniform sampler2D field; uniform sampler2D attT; uniform sampler2D velT; uniform sampler2D ovT;
uniform vec4 uMat; uniform float uMatOn; uniform float uOps[6];
uniform float uKick;
uniform vec4 uSeam; uniform float uSeamOpen;
uniform vec2 uPc;
uniform float uEv, uEnv; uniform vec4 uBox, uCoef; uniform float uIter, uRedPh;
uniform vec3 uGrid; uniform float uCellOn[6]; uniform float uCellOp[6];
uniform vec3 uDark, uLight, uRed; uniform float uDiag, uGrain;
float bayer(vec2 f){ vec2 i = mod(floor(f), 4.); return (mod(i.x + i.y * 4. + floor(i.x / 2.) * 7., 16.)) / 16.; }
void main(){
  vec2 f = gl_FragCoord.xy * uLS, uv = f / R; vec2 p = uv * vec2(ASPR, 1.);
  vec2 su = uv; float op = -1.;
  vec2 sa = uSeam.xy, sb = uSeam.zw, sd = normalize(sb - sa);
  float ds = seg(p, sa, sb);
  if(uSeamOpen > 0. && ds < .06){ float side = sign(dot(p - sa, vec2(-sd.y, sd.x))); float k = (1. - ds / .06) * uSeamOpen;   // fts と se の裂け目
    su += vec2(sd.x / ASPR, sd.y) * side * k * .06 * (.5 + h1(floor(dot(p - sa, sd) * 40.) + floor(T * 8.))); }
  vec2 gq = floor(p * 18.); if(length(p - uPc) < .22 && h2(gq + floor(T * 12.)) < .25 * uKick) su += (vec2(h2(gq), h2(gq + 3.)) - .5) * .05;
  if(uMatOn > 0. && p.x > uMat.x && p.x < uMat.x + uMat.z && p.y > uMat.y && p.y < uMat.y + uMat.w){
    vec2 lc = (p - uMat.xy) / uMat.zw; int ci = int(floor(lc.x * 3.)) + 3 * int(floor(lc.y * 2.)); op = uOps[ci];
    if(op == 1.){ su = (floor(f / 14.) * 14. + 7.) / R; } }
  // ---- 8 拍ごとの出来事 ----
  float eop = -1.;
  if(uEv == 0. && uEnv > 0.){   // 行列: 升目ごとに作用
    int cx = p.x < uGrid.x ? 0 : (p.x < uGrid.y ? 1 : 2), cy = p.y >= uGrid.z ? 0 : 1, ci = cx + 3 * cy;
    float x0 = cx == 0 ? 0. : (cx == 1 ? uGrid.x : uGrid.y), x1 = cx == 0 ? uGrid.x : (cx == 1 ? uGrid.y : ASPR);
    float y0 = cy == 0 ? uGrid.z : 0., y1 = cy == 0 ? 1. : uGrid.z;
    if(uCellOn[ci] > .5){ eop = uCellOp[ci]; vec2 lc = (p - vec2(x0, y0)) / vec2(x1 - x0, y1 - y0);
      if(eop == 1.) su = (floor(f / 20.) * 20. + 10.) / R;
      else if(eop == 3.) su = vec2(x1 - (p.x - x0), p.y) / vec2(ASPR, 1.);
      else if(eop == 4.){ float oy0 = cy == 0 ? 0. : uGrid.z, oy1 = cy == 0 ? uGrid.z : 1.; su = vec2(p.x, oy0 + lc.y * (oy1 - oy0)) / vec2(ASPR, 1.); }
      else if(eop == 5.) su.x += (h1(floor(f.y / 7.) + floor(T * 20.)) - .5) * .14; } }
  float licM = -1., licV = 0., evRed = 0.;
  if(uEv == 2. && uEnv > 0.) su = uv;   // カオスモーズは素材の場の側 (反復関数系) で起きる。ここではずらさない
  if(uEv == 1. && uEnv > 0.){   // 機械状門: 図の速度場の流線に沿って素材を積分する。流れる向きに脈が走る
    float acc = 0., ws = 0.;
    for(int sg = 0; sg < 2; sg++){ vec2 q = p; float dir = sg == 0 ? 1. : -1.;
      for(int i = 0; i < 22; i++){ vec2 v = texture(velT, q / vec2(ASPR, 1.)).xy; float l = length(v); q += dir * v / max(l, 1e-4) * .0078 * uEnv;
        float wg = .5 + .5 * sin(float(i) * .6 * dir + T * 22.); acc += texture(field, q / vec2(ASPR, 1.)).r * wg; ws += wg; } }
    licM = acc / max(ws, 1e-3); licV = length(texture(velT, uv).xy); }
  float att = 0.;
  if(uEv == 3. && uEnv > 0.){ vec2 px = 2. / R; att = texture(attT, uv).r; float ax = texture(attT, uv + vec2(px.x, 0.)).r - texture(attT, uv - vec2(px.x, 0.)).r, ay = texture(attT, uv + vec2(0., px.y)).r - texture(attT, uv - vec2(0., px.y)).r;
    su += vec2(ax, ay) * .02 * uEnv;
    // 枠の中の画面そのものを、アトラクターの写像で折り返す (相空間の座標へ写し、Clifford の写像を uIter 回、画面へ戻す)
    vec2 sp = vec2(uv.x * R.x, (1. - uv.y) * R.y), bc = uBox.xy + uBox.zw * .5;
    if(uEnv > .35 && all(greaterThan(sp, uBox.xy)) && all(lessThan(sp, uBox.xy + uBox.zw))){
      vec2 ph = (sp - bc) / (uBox.zw * .2);
      for(int i = 0; i < 3; i++){ if(float(i) >= uIter) break; ph = vec2(sin(uCoef.x * ph.y) + uCoef.z * cos(uCoef.x * ph.x), sin(uCoef.y * ph.x) + uCoef.w * cos(uCoef.y * ph.y)); }
      vec2 np = bc + ph * uBox.zw * .2; su = vec2(np.x / R.x, 1. - np.y / R.y); } }
  vec4 F = texture(field, su);
  float m = F.r;
  if(licM >= 0.){ float cl = step(.62, fract(licM * 9. - T * 1.5)) * smoothstep(.015, .06, licM);   // 流線に沿う等値線
    m = mix(m, cl * .5 + smoothstep(.3, .6, licM) * .5, uEnv); evRed = smoothstep(.7, 1.6, licV) * step(.3, m) * uEnv; }
  float w = smoothstep(.3, .38, m);
  float half_ = step(bayer(f), smoothstep(.08, .3, m) * .5) * (1. - w) * .2;
  float lum = .02 + .92 * (w + half_);
  if(op == 0.) lum = 1. - lum;
  else if(op == 2.){ float hl = step(.55, fract((f.x - f.y) / 6.)); lum = mix(.02, .94, hl * step(.1, m)); }
  if(eop == 0.) lum = 1. - lum;
  else if(eop == 2.){ float hl = step(.5, fract((f.x + f.y) / 5.)); lum = mix(lum, .94 * hl, .85); }
  lum = mix(lum, 1. - lum, step(.3, att) * uEnv);
  vec3 col = mix(uDark, uLight, lum);
  col = mix(col, uRed, step(.3, att) * uEnv * uRedPh);
  float ghost = smoothstep(.3, .38, texture(field, su - vec2(.006 + .01 * uKick, .003) * F.b).r) * F.b;   // 速く引かれた所に赤の版が遅れて刷られる
  col = mix(col, uRed, max(smoothstep(.4, .7, F.g) * w, ghost * (1. - w) * .9));
  col = mix(col, uRed, evRed);
  col += (h2(f + T) - .5) * .035 * uGrain;
  vec4 ov = texture(ovT, gl_FragCoord.xy / (R / uLS));
  col = mix(col, ov.rgb, ov.a * uDiag);
  o = vec4(col, 1.);
}`;

let G = null, X = null, AC = null;
let RED = '#ff2914', WH = '#f1f0eb';
const css = (c) => `rgb(${Math.round(clamp(c[0], 0, 1) * 255)},${Math.round(clamp(c[1], 0, 1) * 255)},${Math.round(clamp(c[2], 0, 1) * 255)})`;

// ---------- 図 (Canvas2D の重ね。論理座標 1280×720 で描き、出力の大きさへ拡大) ----------
function arrowHead(x, y, ang, s){ X.beginPath(); X.moveTo(x, y); X.lineTo(x - Math.cos(ang - .35) * s, y - Math.sin(ang - .35) * s); X.lineTo(x - Math.cos(ang + .35) * s, y - Math.sin(ang + .35) * s); X.closePath(); X.fill(); }
const NAMES = { F: ['F', 'FLUX', '流れ'], P: ['Φ', 'PHYLUM MACHINIQUE', '機械状門'], T: ['T', 'TERRITOIRES EXISTENTIELS', '実存的領土'], U: ['U', 'UNIVERS INCORPORELS', '非物体的宇宙'] };
function drawCross(c, k, alpha, level){
  if(k < 0.08 || alpha <= 0) return;
  const [cx, cy] = P(c), hw = W * k / 2, hh = H * k / 2;
  X.globalAlpha = alpha; X.strokeStyle = WH; X.fillStyle = WH; X.lineWidth = 1;
  X.beginPath(); X.moveTo(cx - hw, cy + .5); X.lineTo(cx + hw, cy + .5); X.moveTo(cx + .5, cy - hh); X.lineTo(cx + .5, cy + hh); X.stroke();
  if(level > 0) X.strokeRect(cx - hw + .5, cy - hh + .5, hw * 2, hh * 2);
  const st = 16 * k; if(st > 3) for(let x = -hw; x <= hw; x += st){ const big = Math.round(x / st) % 8 === 0; X.beginPath(); X.moveTo(cx + x, cy - (big ? 9 : 4) * Math.min(1, k * 1.5)); X.lineTo(cx + x, cy + (big ? 9 : 4) * Math.min(1, k * 1.5)); X.stroke();
    if(big && k > .45 && Math.abs(x) > 20) { X.font = `400 9px ${FONTS.MONO}`; X.textAlign = 'center'; X.fillText((x / H / k).toFixed(3), cx + x, cy + 22); } }
  if(st > 3) for(let y = -hh; y <= hh; y += st){ const big = Math.round(y / st) % 8 === 0; X.beginPath(); X.moveTo(cx - (big ? 9 : 4) * Math.min(1, k * 1.5), cy + y); X.lineTo(cx + (big ? 9 : 4) * Math.min(1, k * 1.5), cy + y); X.stroke(); }
  for(const z of ZN){ const left = z === 'F' || z === 'P', top = z === 'P' || z === 'U';
    const x = cx + (left ? -hw + 28 * k : hw - 28 * k), y = cy + (top ? -hh + 30 * k : hh - 28 * k);
    X.textAlign = left ? 'left' : 'right'; X.textBaseline = top ? 'top' : 'bottom';
    X.font = `400 ${150 * k}px ${FONTS.HAASL}`; X.fillText(NAMES[z][0], x - (left ? 8 : -8) * k, y + (top ? -18 : 26) * k);
    if(k > 0.35){ X.font = `400 ${Math.max(8, 11 * k)}px ${FONTS.DIN}`; X.fillText(NAMES[z][1], x, top ? y + 140 * k : y - 150 * k);
      X.font = `300 ${Math.max(8, 11 * k)}px ${YUGO}`; X.fillText(NAMES[z][2], x, top ? y + 156 * k : y - 166 * k); } }
  X.textBaseline = 'alphabetic'; X.globalAlpha = 1;
}
// 記号の並びの骨組み (規則が見えるように薄く)
function drawStructure(Gs, B, alpha){
  const seg = Gs.seg; X.globalAlpha = alpha; X.strokeStyle = WH; X.fillStyle = WH; X.lineWidth = 1;
  X.font = `400 9px ${FONTS.MONO}`; X.textAlign = 'left';
  if(seg.kind === 'grid'){ for(let r = 0; r < 6; r++){ const y = H - (.86 - r * .145) * H; for(let c = 0; c < 8; c++){ const x = (GX0 + c * GXW / 8) / ASP * W; X.fillRect(x - 3, y, 7, 1); X.fillRect(x, y - 3, 1, 7); }
      const dir = r % 2 ? -1 : 1, sp = 1 + (r % 3); X.fillText(`${dir > 0 ? '→' : '←'} ×${sp}`, GX0 / ASP * W - 44, y + 3); } }
  else if(seg.kind === 'orbit'){ const [px, py] = P(pcAt(B)); for(let k = 0; k < 4; k++){ const R = (.075 + .07 * k) * H; X.beginPath(); X.arc(px, py, R, 0, 7); X.stroke();
      for(let j = 0; j < 12; j++){ const a = Math.PI * 2 * j / 12; X.fillRect(px + Math.cos(a) * R - 1, py - Math.sin(a) * R - 1, 2, 2); }
      X.fillText(`${k % 2 ? '−' : '+'}${k + 1}/24`, px + R + 4, py - 3); } }
  else if(seg.kind === 'ca'){ const ca = caAt(Gs.idx, B), cw = GXW / 16 / ASP * W;
    for(const q of ca.alive){ const [x, y] = P(q); X.globalAlpha = alpha * .9; X.strokeRect(x - 2.5, y - cw * .35, cw - 3, cw * .55); }
    X.globalAlpha = alpha; X.fillText(`RULE ${ca.rule}  ·  GÉNÉRATION ${String(ca.g).padStart(3, '0')}`, GX0 / ASP * W, H - .05 * H); }
  else if(seg.kind === 'liss'){ const [a, b] = LISS[Math.floor(seg.prm[0] * 5)]; X.beginPath();
    for(let s = 0; s <= 400; s++){ const th = Math.PI * 2 * s / 400; const q = P([ASP * .6 + .55 * Math.sin(a * th + seg.prm[1] * 3), .5 + .36 * Math.sin(b * th)]); s ? X.lineTo(q[0], q[1]) : X.moveTo(q[0], q[1]); }
    X.stroke(); X.fillText(`x = sin ${a}θ   y = sin ${b}θ`, W * .55, H * .07); }
  X.globalAlpha = 1;
}
function drawEvent(ev, B){
  const e = ev.env; X.lineWidth = 1;
  if(ev.type === 0){ const g = gridAt(B, ev.k), cs = cellsAt(ev.k, ev.u); const x1 = g[0] / ASP * W, x2 = g[1] / ASP * W, yr = (1 - g[2]) * H, gr = ease(ev.u / .2);
    X.globalAlpha = e; X.strokeStyle = WH; X.lineWidth = 1.5;
    X.beginPath(); X.moveTo(x1, 0); X.lineTo(x1, H * gr); X.moveTo(x2, H); X.lineTo(x2, H * (1 - gr)); X.moveTo(0, yr); X.lineTo(W * gr, yr); X.stroke();
    X.fillStyle = WH; X.font = `400 30px ${FONTS.HAASL}`; X.textAlign = 'left';
    [['MATIÈRE', 0], ['SUBSTANCE', x1], ['FORME', x2]].forEach(([t, x]) => X.fillText(t, x + 14, 40));
    X.font = `400 12px ${FONTS.DIN}`; X.save(); X.translate(W - 14, yr / 2); X.rotate(Math.PI / 2); X.textAlign = 'center'; X.fillText('EXPRESSION', 0, 0); X.restore();
    X.save(); X.translate(W - 14, (yr + H) / 2); X.rotate(Math.PI / 2); X.textAlign = 'center'; X.fillText('CONTENU', 0, 0); X.restore();
    const cx = [0, x1, x2, W], cy = [0, yr, H];
    for(let ci = 0; ci < 6; ci++){ const c = ci % 3, r = Math.floor(ci / 3); if(!cs.on[ci]) continue;
      X.strokeStyle = RED; X.lineWidth = 2; X.strokeRect(cx[c] + 3, cy[r] + 3, cx[c + 1] - cx[c] - 6, cy[r + 1] - cy[r] - 6);
      X.fillStyle = RED; X.font = `400 11px ${FONTS.MONO}`; X.textAlign = 'right';
      X.fillText(`${['E', 'C'][r]}·${['M', 'S', 'F'][c]}  ${String(cs.rank[ci] + 1).padStart(2, '0')}/06  ${OPN[cs.ops[ci]]}`, cx[c + 1] - 14, cy[r + 1] - 14); }
    X.globalAlpha = 1; }
  if(ev.type === 1){ const ar = arrowsAt(B), pc = pcAt(B), rad = kickRad(B);
    // 速度場の矢羽根 (32 × 18)。速い所は赤く長く
    X.globalAlpha = e; X.lineWidth = 1;
    for(let j = 0; j < 18; j++) for(let i = 0; i < 32; i++){ const q = [(i + .5) / 32 * ASP, (j + .5) / 18], v = velJS(q, ar, pc, rad, .25), l = Math.hypot(v[0], v[1]); if(l < .03) { const [x, y] = P(q); X.fillStyle = WH; X.fillRect(x - .5, y - .5, 1.5, 1.5); continue; }
      const len = Math.min(26, 6 + l * 22), [x, y] = P(q), ang = Math.atan2(-v[1], v[0]); X.strokeStyle = l > .7 ? RED : WH; X.fillStyle = X.strokeStyle;
      X.beginPath(); X.moveTo(x, y); X.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); X.stroke(); arrowHead(x + Math.cos(ang) * len, y + Math.sin(ang) * len, ang, 4); }
    X.fillStyle = WH; X.font = `400 64px ${FONTS.HAASL}`; X.textAlign = 'left'; X.fillText('Φ', 300, H - 40);
    X.font = `400 12px ${FONTS.MONO}`; X.fillText('x(t + dt) = x(t) + v(x) dt      L(x) = ∫ m(x(s)) w(s) ds   s ∈ [−26, 26]', 360, H - 64);
    X.fillText(`|v|max ${(ar.length ? Math.max(...ar.map(a => a.s)) : 0).toFixed(3)}   VECTEURS ${String(ar.length).padStart(2, '0')}   Pc ${pc[0].toFixed(3)} / ${pc[1].toFixed(3)}`, 360, H - 46);
    X.globalAlpha = 1; }
  if(ev.type === 2){ const ws = ifsAt(B, ev.k), RECT = [[0, 0], [ASP, 0], [ASP, 1], [0, 1]]; X.globalAlpha = e;
    const poly = (pts, col, lw, dash) => { X.strokeStyle = col; X.lineWidth = lw; if(dash) X.setLineDash(dash); X.beginPath(); pts.forEach((q, i) => { const s2 = P(q); i ? X.lineTo(s2[0], s2[1]) : X.moveTo(s2[0], s2[1]); }); X.closePath(); X.stroke(); X.setLineDash([]); };
    // 3 段: wᵢ∘wⱼ∘wₖ (64)、2 段: wᵢ∘wⱼ (16)、1 段: wᵢ (4)
    for(let a = 0; a < 4; a++) for(let b = 0; b < 4; b++) for(let c = 0; c < 4; c++){ X.globalAlpha = e * .28; poly(RECT.map(q => ifsMap(ws[a], ifsMap(ws[b], ifsMap(ws[c], q)))), a === 1 ? RED : WH, 1); }
    for(let a = 0; a < 4; a++) for(let b = 0; b < 4; b++){ X.globalAlpha = e * .6; poly(RECT.map(q => ifsMap(ws[a], ifsMap(ws[b], q))), a === 1 ? RED : WH, 1); }
    X.globalAlpha = e;
    ws.forEach((w, i) => { const pts = RECT.map(q => ifsMap(w, q)); poly(pts, i === 1 ? RED : WH, 2);
      // 画面の四隅から像の四隅への写しの線
      X.globalAlpha = e * .35; X.strokeStyle = i === 1 ? RED : WH; X.lineWidth = 1; X.setLineDash([2, 5]); RECT.forEach((q, j) => { const a2 = P(q), b2 = P(pts[j]); X.beginPath(); X.moveTo(a2[0], a2[1]); X.lineTo(b2[0], b2[1]); X.stroke(); }); X.setLineDash([]); X.globalAlpha = e;
      const cc = P(ifsMap(w, [ASP / 2, .5])); X.fillStyle = i === 1 ? RED : WH; X.font = `400 ${Math.max(1, Math.round(150 * Math.min(Math.abs(w.sx), Math.abs(w.sy))))}px ${FONTS.HAASL}`; X.textAlign = 'center'; X.textBaseline = 'middle';
      X.save(); X.translate(cc[0], cc[1]); X.rotate(-w.th); X.fillText(IFS_L[i], 0, 0); X.restore(); X.textBaseline = 'alphabetic'; });
    // 係数の表
    const tx = 300, ty = H - 150; X.fillStyle = 'rgba(5,5,5,.86)'; X.fillRect(tx - 14, ty - 58, 470, 150);
    X.fillStyle = WH; X.font = `400 34px ${FONTS.HAASL}`; X.textAlign = 'left'; X.fillText('X = w₁(X) ∪ w₂(X) ∪ w₃(X) ∪ w₄(X)', tx, ty - 22);
    X.font = `400 11px ${FONTS.MONO}`; X.fillText(`wᵢ(x) = cᵢ + R(θᵢ) Sᵢ (x − c)      ${ifsRule(B + ev.k * 3).b.n}`, tx, ty + 2);
    ws.forEach((w, i) => { X.fillStyle = i === 1 ? RED : WH; X.fillText(`${w.sx.toFixed(3).padStart(7)} ${w.sy.toFixed(3).padStart(7)}  ${w.th.toFixed(3).padStart(6)}   ${w.c[0].toFixed(3)} / ${w.c[1].toFixed(3)}`, tx + 150, ty + 22 + i * 16); X.fillText(IFS_L[i], tx, ty + 22 + i * 16); });
    X.globalAlpha = 1; }
  if(ev.type === 3){ const bx = attBox(e); X.globalAlpha = e; X.strokeStyle = RED; X.lineWidth = 1;
    for(let k = 0; k <= 20; k++){ const x = bx[0] + bx[2] * k / 20, y = bx[1] + bx[3] * k / 20; X.beginPath(); X.moveTo(x, bx[1] + bx[3] / 2 - 4); X.lineTo(x, bx[1] + bx[3] / 2 + 4); X.moveTo(bx[0] + bx[2] / 2 - 4, y); X.lineTo(bx[0] + bx[2] / 2 + 4, y); X.stroke(); }
    const at = attFor(B); X.fillStyle = WH; X.font = `400 ${Math.round(11 + 30 * e)}px ${FONTS.HAASL}`; X.textAlign = 'left';
    X.fillText(`a ${at.coef[0].toFixed(3)}   b ${at.coef[1].toFixed(3)}   c ${at.coef[2].toFixed(3)}   d ${at.coef[3].toFixed(3)}`, bx[0] + 24, bx[1] + bx[3] - 24);
    X.font = `400 12px ${FONTS.MONO}`; X.fillText('xₙ₊₁ = sin(a yₙ) + c cos(a xₙ)    yₙ₊₁ = sin(b xₙ) + d cos(b yₙ)', bx[0] + 24, bx[1] + 30);
    X.globalAlpha = 1; }
}
function drawOverlay(B, zm, arrows, pc, mat, ev, tris, att, Gs){
  X.clearRect(0, 0, W, H);
  const dim = ev ? 1 - ev.env * .75 : 1;
  drawCross(tf(zm, C0), zm.s, (1 - clamp((zm.s - 1.6) / .4, 0, 1) * .85) * dim, 0);
  const c1 = zm.Z, c2 = [c1[0] + QOFF[zm.q2][0] * ASP * .5, c1[1] + QOFF[zm.q2][1] * .5];
  drawCross(tf(zm, c1), .5 * zm.s, .9 * dim, 1);
  drawCross(tf(zm, c2), .25 * zm.s, .75 * dim, 2);
  for(const a of arrows){ if(a.s <= 0) continue;
    const A = P(a.a), Bp = P(a.b); const ex = A[0] + (Bp[0] - A[0]) * a.grow, ey = A[1] + (Bp[1] - A[1]) * a.grow;
    X.globalAlpha = clamp(a.s, 0, 1) * dim; X.strokeStyle = RED; X.fillStyle = RED; X.lineWidth = a.nest < 1 ? 1 : 1.6;
    const mx = (A[0] + ex) / 2 - (ey - A[1]) * a.bend, my = (A[1] + ey) / 2 + (ex - A[0]) * a.bend;
    if(a.nest < 1) X.setLineDash([4, 3]);
    X.beginPath(); X.moveTo(A[0], A[1]); X.quadraticCurveTo(mx, my, ex, ey); X.stroke(); X.setLineDash([]);
    X.beginPath(); X.arc(A[0], A[1], 3, 0, 7); X.fill();
    if(a.grow > .98){ arrowHead(ex, ey, Math.atan2(ey - my, ex - mx), a.nest < 1 ? 7 : 11);
      X.font = `400 10px ${FONTS.MONO}`; X.textAlign = 'left'; X.fillStyle = WH;
      X.fillText(`${a.from}→${a.to}  ${a.v.toFixed(3)}`, mx + 6, my - 6); } }
  X.globalAlpha = dim;
  const triPath = (pts) => { X.beginPath(); pts.forEach((q, i) => { const s = P(q); i ? X.lineTo(s[0], s[1]) : X.moveTo(s[0], s[1]); }); X.closePath(); X.stroke(); };
  X.strokeStyle = WH; X.lineWidth = 1; triPath(tris.A); X.setLineDash([2, 4]); triPath(tris.E); X.setLineDash([]);
  X.font = `italic 400 13px ${YUMIN}`; X.fillStyle = WH; X.textAlign = 'center';
  ['mts', 'sts', 'fts'].forEach((t, i) => { const s = P(tris.A[i]); X.fillText(t, s[0], s[1] - 8); X.beginPath(); X.arc(s[0], s[1], 2.5, 0, 7); X.fill(); });
  ['me', 'se', 'fe'].forEach((t, i) => { const s = P(tris.E[i]); X.fillText(t, s[0], s[1] + 18); X.beginPath(); X.arc(s[0], s[1], 2.5, 0, 7); X.fill(); });
  if(tris.open > .05){ const a = P(tris.seam[0]), b = P(tris.seam[1]); X.strokeStyle = RED; X.lineWidth = 1 + 2 * tris.open; X.setLineDash([6, 4]); X.beginPath(); X.moveTo(a[0], a[1]); X.lineTo(b[0], b[1]); X.stroke(); X.setLineDash([]);
    X.font = `400 10px ${FONTS.MONO}`; X.fillStyle = RED; X.textAlign = 'left'; X.fillText(`fts / se  — décrochage ${tris.open.toFixed(2)}`, (a[0] + b[0]) / 2 + 10, (a[1] + b[1]) / 2); }
  X.globalAlpha = 1;
  const [px, py] = P(pc); X.strokeStyle = RED; X.lineWidth = 1;
  X.beginPath(); X.moveTo(px - 22, py); X.lineTo(px + 22, py); X.moveTo(px, py - 22); X.lineTo(px, py + 22); X.stroke();
  X.beginPath(); X.arc(px, py, 9 + 5 * Math.exp(-(B % 1) * 6), 0, 7); X.stroke();
  X.font = `400 11px ${FONTS.MONO}`; X.fillStyle = RED; X.textAlign = 'left'; X.fillText(`Pc  ${pc[0].toFixed(3)} / ${pc[1].toFixed(3)}`, px + 14, py - 12);
  X.fillText(Math.floor(B) % 2 ? 'RÉCESSION ←' : 'PROCESSION →', px + 14, py + 22);
  // 相空間 φ の枠 (出来事 3 では全面へ開く)
  { const bx = ev && ev.type === 3 ? attBox(ev.env) : PANEL, [x0, y0, bw, bh] = bx; X.strokeStyle = WH; X.lineWidth = 1; X.strokeRect(x0 + .5, y0 + .5, bw, bh);
    if(!(ev && ev.type === 3)){ X.fillStyle = 'rgba(5,5,5,.35)'; X.fillRect(x0 + 1, y0 + 1, bw - 1, bh - 1); }
    X.fillStyle = WH; const sz = bw > 600 ? 2 : 1; for(let i = 0; i < att.pts.length; i += 2){ const x = x0 + bw / 2 + att.pts[i] * bw * .2, y = y0 + bh / 2 + att.pts[i + 1] * bh * .2; X.fillRect(x, y, sz, sz); }
    X.font = `400 9px ${FONTS.MONO}`; X.textAlign = 'left'; X.fillText('φ — ESPACE DE PHASE', x0 + 6, y0 + 12);
    X.fillText(att.coef.map(v => v.toFixed(3)).join('  '), x0 + 6, y0 + bh - 6); }
  if(mat && !ev){ X.globalAlpha = mat.on; const [x0, y1] = P([mat.x, mat.y]); const [x1, y0] = P([mat.x + mat.w, mat.y + mat.h]);
    X.strokeStyle = WH; X.lineWidth = 1; X.strokeRect(x0 + .5, y0 + .5, x1 - x0, y1 - y0);
    for(let i = 1; i < 3; i++){ const x = x0 + (x1 - x0) * i / 3; X.beginPath(); X.moveTo(x + .5, y0); X.lineTo(x + .5, y1); X.stroke(); }
    X.beginPath(); X.moveTo(x0, (y0 + y1) / 2 + .5); X.lineTo(x1, (y0 + y1) / 2 + .5); X.stroke();
    X.font = `400 10px ${FONTS.DIN}`; X.fillStyle = WH; X.textAlign = 'center';
    ['MATIÈRE', 'SUBSTANCE', 'FORME'].forEach((t, i) => X.fillText(t, x0 + (x1 - x0) * (i + .5) / 3, y0 - 8));
    X.save(); X.translate(x0 - 10, (y0 * 3 + y1) / 4); X.rotate(-Math.PI / 2); X.fillText('EXPRESSION', 0, 0); X.restore();
    X.save(); X.translate(x0 - 10, (y0 + y1 * 3) / 4); X.rotate(-Math.PI / 2); X.fillText('CONTENU', 0, 0); X.restore();
    const opn = ['INV', 'GRAIN', 'HATCH', '—']; X.textAlign = 'left'; X.font = `400 9px ${FONTS.MONO}`;
    mat.ops.forEach((op, ci) => { const c = ci % 3, r = Math.floor(ci / 3); X.fillText(`${opn[op]} ${String(ci).padStart(2, '0')}`, x0 + (x1 - x0) * c / 3 + 6, y1 - (y1 - y0) * r / 2 - 6); });
    X.globalAlpha = 1; }
  if(ev) drawEvent(ev, B);
  // 記号と語 (規則の骨組み + L 字の道筋)
  const seg = Gs.seg; if(!seg.kind.startsWith('ev')) drawStructure(Gs, B, .32 * ease((B - seg.s) / .5));
  for(const g of Gs.list){ if(g.a <= .01) continue; const [sx, sy] = P(g.p), moving = g.u < 1;
    if(moving && g.u > 0){ const a = P(g.from), c = P(g.corner); X.globalAlpha = .55 * g.a; X.strokeStyle = RED; X.lineWidth = 1; X.beginPath(); X.moveTo(a[0], a[1]);
      if(g.u > .5) X.lineTo(c[0], c[1]); X.lineTo(sx, sy); X.stroke(); }
    X.globalAlpha = g.a; X.fillStyle = moving ? RED : WH; X.fillRect(sx - 2, sy - 2, 4, 4);
    const jp = /[぀-鿿]/.test(g.g), sym = /[φθδΦ∫∞⟷⇄→∩]|Pc|mts|me ·|P\.d\.C/.test(g.g), size = 11 + ((g.i * 5) % 3) * 3;
    if((seg.kind === 'liss' || seg.kind === 'orbit' || seg.kind === 'ev2' || seg.kind === 'ev3') && g.i % 2 && !moving){ X.font = `400 8px ${FONTS.MONO}`; X.fillText(String(g.i).padStart(2, '0'), sx + 5, sy + 3); continue; }
    X.textAlign = 'left'; X.font = jp ? `300 ${size}px ${YUGO}` : (sym ? `italic 400 ${size + 2}px ${YUMIN}` : `400 ${size}px ${FONTS.DIN}`); X.fillText(g.g, sx + 6, sy - 4);
    X.font = `400 8px ${FONTS.MONO}`; X.fillText(String(g.i).padStart(2, '0'), sx + 6, sy + 9); }
  X.globalAlpha = 1;
  X.font = `400 10px ${FONTS.MONO}`; X.fillStyle = WH; X.textAlign = 'right';
  const lines = ['CARTOGRAPHIE SCHIZOANALYTIQUE', `NIVEAU ${String(zm.e).padStart(2, '0')} · ×${zm.s.toFixed(3)}`, `BEAT ${B.toFixed(2).padStart(6, '0')}`, `VECTEURS ${String(arrows.length).padStart(2, '0')}`,
    `SÉRIE ${String(seg.idx).padStart(2, '0')} — ${KN[seg.kind]}`, ev ? 'FONCTION DIAGRAMMATIQUE — ' + EVN[ev.type] : 'FONCTION EXPRESSIVE'];
  lines.forEach((t, i) => X.fillText(t, W - 24, H / 2 - 50 + i * 14));
}

// ---------- GL ----------
function compile(fs){
  const gl = G, p = gl.createProgram();
  for(const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]){ const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if(!gl.getShaderParameter(sh, gl.COMPILE_STATUS)){ console.warn('[Guattari]', gl.getShaderInfoLog(sh)); return null; } gl.attachShader(p, sh); }
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  if(!gl.getProgramParameter(p, gl.LINK_STATUS)){ console.warn('[Guattari]', gl.getProgramInfoLog(p)); return null; }
  p._u = new Map();
  return p;
}
const U = (p, n) => { let l = p._u.get(n); if(l === undefined){ l = G.getUniformLocation(p, n); p._u.set(n, l); } return l; };
function texParams(gl, filt){ for(const [k, v] of [[gl.TEXTURE_MIN_FILTER, filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
function makeFbo(w, h, float){
  const gl = G, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if(float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  texParams(gl, gl.LINEAR);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null);
  return { t, f, ok };
}

return {
  gl:null, initialized:false, ok:false, progs:null, vao:null,
  P:{
    seed:0,       // 配置の種 (矢印・Pc・行列・規則の並び)
    events:1,     // 8 拍ごとの出来事 (行列 / 流線 / カオスモーズ / 相空間)
    diagram:1,    // 図 (軸・矢印・三角形・記号と語・見出し) の濃さ
    matter:1,     // 区域に注ぐ素材の量
    grain:1,      // 粒子のノイズ
    dark:[0, 0, 0],
    light:[1, 1, 1],
    line:[0.945, 0.941, 0.922],
    red:[1, 0.161, 0.078],
  },
  SPECS:[
    ['Seed',    'seed',    0, 99, 'int',  'Look'],
    ['Events',  'events',  [[0, 'Off'], [1, 'On']], 'norand', 'sel', 'Look'],
    ['Diagram', 'diagram', 0, 1,  'unit', 'Look'],
    ['Matter',  'matter',  0, 2,  'mul',  'Look'],
    ['Grain',   'grain',   0, 2,  'mul',  'Look'],
  ],
  COLORS:[['Dark', 'dark'], ['Light', 'light'], ['Line', 'line'], ['Red', 'red']],
  PARAM_HELP:{
    seed:'配置の種 (矢印・Pc・行列・記号の規則の並び)',
    events:'8 拍ごとの出来事 (1973 年の行列 / 機械状門の流線 / カオスモーズ / 相空間 φ) を起こす',
    diagram:'図 (十字の軸・矢印・感覚の三角形・Pc・相空間の枠・記号と語・見出し) の濃さ。0 で絵だけ',
    matter:'四つの区域 (F Φ T U) に注ぐ素材の量',
    grain:'粒子のノイズの強さ',
    dark:'地 (暗い側) の色', light:'素材 (明るい側) の色', line:'図の線と文字の色', red:'赤 (引かれた素材・矢印・Pc・Φ の写し)',
  },
  init(gl){
    if(this.initialized) return;
    this.gl = G = gl; this.initialized = true;
    const float = !!gl.getExtension('EXT_color_buffer_float');
    this.progs = { sim: compile(SIM), vel: compile(VELP), show: compile(SHOW) };
    if(!this.progs.sim || !this.progs.vel || !this.progs.show){ this.ok = false; return; }
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    let A = makeFbo(SW, SH, float), Bf = makeFbo(SW, SH, float);
    if(float && (!A.ok || !Bf.ok)){ A = makeFbo(SW, SH, false); Bf = makeFbo(SW, SH, false); }
    this.fA = A; this.fB = Bf;
    this.velF = makeFbo(SW / 2, SH / 2, float && A.ok);
    // アトラクターの点の雲 (出来事 3) と図の重ね
    const ac = document.createElement('canvas'); ac.width = W / 2; ac.height = H / 2; AC = ac.getContext('2d'); this._ac = ac;
    const ov = document.createElement('canvas'); ov.width = W; ov.height = H; X = ov.getContext('2d'); this._ov = ov;
    this.attTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.attTex); texParams(gl, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.ovTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ovTex); texParams(gl, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.bindTexture(gl.TEXTURE_2D, null);
    this._attDirty = true; this._simT = null; this._seed = null; this._ev = null;
    for(const f of [`400 20px ${FONTS.MONO}`, `400 20px ${FONTS.DIN}`, `400 20px ${FONTS.HAASL}`, `300 12px ${YUGO}`, `italic 400 12px ${YUMIN}`])
      try{ document.fonts.load(f, 'FΦTU0流れφθ'); }catch(_){}
    this.ok = true;
  },
  update(){},
  _upload(tex, canvas){
    const gl = this.gl;
    const pf = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), pa = gl.getParameter(gl.UNPACK_ALIGNMENT), pp = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, pf); gl.pixelStorei(gl.UNPACK_ALIGNMENT, pa); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pp);
  },
  render(opts){
    const gl = this.gl;
    if(!this.initialized || !this.ok || !opts.fbo) return;
    const Pm = this.P, D = this.PDefaults, col = (k)=>Array.isArray(Pm[k]) ? Pm[k] : D[k];
    const dz = (v)=>(typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v;
    const num = (k, lo, hi)=>{ const v = Number(dz(Pm[k])); return Number.isFinite(v) ? clamp(v, lo, hi) : D[k]; };
    const seed = Math.round(Pm.seed || 0), evOn = !(Pm.events < 0.5);
    if(seed !== this._seed || evOn !== this._ev){ SEED = seed; EVON = evOn; this._seed = seed; this._ev = evOn; clearMemos(); }
    RED = css(col('red')); WH = css(col('line'));
    const clock = (opts.clock != null) ? opts.clock : performance.now() / 1000;
    const beatMode = (typeof App !== 'undefined' && App.beatMode === 'beat') && opts.beat != null;
    const B = Math.max(0, beatMode ? opts.beat : clock * 2);
    const t = clock;
    const zm = zoomAt(B), arrows = arrowsAt(B), pc = pcAt(B), ev = evAt(B), mat = matrixAt(B), tris = trianglesAt(B, pc);
    const kick = Math.exp(-(B % 1) * 5), rad = (Math.floor(B) % 2 ? -1 : 1) * 0.5 * kick;
    const att = attFor(B);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(this.vao);
    // アトラクターの点の雲 (出来事 3)
    if(ev && ev.type === 3){ const bx = attBox(ev.env); AC.fillStyle = '#000'; AC.fillRect(0, 0, W / 2, H / 2); AC.fillStyle = '#fff';
      const s = Math.max(1, Math.round(ev.env * 4));
      for(let k = 0; k < att.pts.length; k += 2) AC.fillRect((bx[0] + bx[2] / 2 + att.pts[k] * bx[2] * .2) / 2, (bx[1] + bx[3] / 2 + att.pts[k + 1] * bx[3] * .2) / 2, s, s);
      this._upload(this.attTex, this._ac); this._attDirty = true; }
    else if(this._attDirty){ AC.fillStyle = '#000'; AC.fillRect(0, 0, W / 2, H / 2); this._upload(this.attTex, this._ac); this._attDirty = false; }
    const av = new Float32Array(64), sv = new Float32Array(16);
    arrows.forEach((a, k) => { const e = [a.a[0] + (a.b[0] - a.a[0]) * a.grow, a.a[1] + (a.b[1] - a.a[1]) * a.grow]; av.set([a.a[0], a.a[1], e[0], e[1]], k * 4); sv[k] = a.s * 0.9; });
    // ---- 素材の場: 30 Hz の一定の刻み (1 回の描画で最大 2 刻み) ----
    if(this._simT == null || t < this._simT - 0.5 || t - this._simT > 1) this._simT = t - 1 / 30;
    let steps = Math.min(2, Math.floor((t - this._simT) * 30));
    if(steps > 0){ this._simT += steps / 30; if(t - this._simT > 1 / 15) this._simT = t; }
    const pS = this.progs.sim;
    for(let s = 0; s < steps; s++){
      gl.useProgram(pS); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fB.f); gl.viewport(0, 0, SW, SH);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fA.t); gl.uniform1i(U(pS, 'prev'), 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.attTex); gl.uniform1i(U(pS, 'attT'), 1);
      gl.uniform2f(U(pS, 'R'), SW, SH); gl.uniform1f(U(pS, 'T'), t); gl.uniform1f(U(pS, 'B'), B); gl.uniform1f(U(pS, 'ASPR'), ASP);
      gl.uniform4fv(U(pS, 'uA'), av); gl.uniform1fv(U(pS, 'uS'), sv); gl.uniform1i(U(pS, 'nA'), arrows.length);
      gl.uniform2f(U(pS, 'uPc'), pc[0], pc[1]); gl.uniform1f(U(pS, 'uRad'), rad); gl.uniform1f(U(pS, 'uSwirl'), 0.25);
      gl.uniform1f(U(pS, 'uAttInj'), ev && ev.type === 3 ? ev.env * 1.2 : 0);
      gl.uniform1f(U(pS, 'uInj'), num('matter', 0, 2)); gl.uniform1f(U(pS, 'uKick'), kick);
      { const on = ev && ev.type === 2 ? ev.env : 0, ws = ifsAt(B, ev ? ev.k : 0); gl.uniform1f(U(pS, 'uIfsOn'), on);
        gl.uniform4fv(U(pS, 'uIfs'), new Float32Array(ws.flatMap(w => [w.c[0], w.c[1], w.sx, w.sy]))); gl.uniform1fv(U(pS, 'uIfsTh'), new Float32Array(ws.map(w => w.th))); }
      const z0 = tf(zm, C0), z1 = tf(zm, zm.Z); gl.uniform4f(U(pS, 'uZone'), z0[0], z0[1], z1[0], z1[1]); gl.uniform1f(U(pS, 'uZs'), zm.s);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [this.fA, this.fB] = [this.fB, this.fA];
    }
    // ---- 出来事 1 の速度場 ----
    if(ev && ev.type === 1){ const pV = this.progs.vel; gl.useProgram(pV); gl.bindFramebuffer(gl.FRAMEBUFFER, this.velF.f); gl.viewport(0, 0, SW / 2, SH / 2);
      gl.uniform2f(U(pV, 'R'), SW / 2, SH / 2); gl.uniform1f(U(pV, 'T'), t); gl.uniform1f(U(pV, 'ASPR'), ASP);
      gl.uniform4fv(U(pV, 'uA'), av); gl.uniform1fv(U(pV, 'uS'), sv); gl.uniform1i(U(pV, 'nA'), arrows.length); gl.uniform1f(U(pV, 'uRad'), rad); gl.uniform1f(U(pV, 'uSwirl'), .25); gl.uniform2f(U(pV, 'uPc'), pc[0], pc[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3); }
    // ---- 図 (出力の大きさで描く。2048 を超える出力では縮めて描き、拡大して重ねる) ----
    const diag = num('diagram', 0, 1);
    if(diag > 0.001){
      const k = Math.min(1, 2048 / Math.max(opts.w, opts.h)), ow = Math.max(1, Math.round(opts.w * k)), oh = Math.max(1, Math.round(opts.h * k));
      if(this._ov.width !== ow || this._ov.height !== oh){ this._ov.width = ow; this._ov.height = oh; }
      X.setTransform(ow / W, 0, 0, oh / H, 0, 0);
      drawOverlay(B, zm, arrows, pc, mat, ev, tris, att, glyphsAt(B));
      X.setTransform(1, 0, 0, 1, 0, 0);
      this._upload(this.ovTex, this._ov);
    }
    // ---- 見せる ----
    const pD = this.progs.show;
    gl.useProgram(pD); gl.bindFramebuffer(gl.FRAMEBUFFER, opts.fbo); gl.viewport(0, 0, opts.w, opts.h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fA.t); gl.uniform1i(U(pD, 'field'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.attTex); gl.uniform1i(U(pD, 'attT'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.velF.t); gl.uniform1i(U(pD, 'velT'), 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.ovTex); gl.uniform1i(U(pD, 'ovT'), 3);
    gl.uniform2f(U(pD, 'R'), W, H); gl.uniform1f(U(pD, 'uLS'), W / opts.w); gl.uniform1f(U(pD, 'T'), t); gl.uniform1f(U(pD, 'B'), B); gl.uniform1f(U(pD, 'ASPR'), ASP);
    const matOn = mat && !ev;
    gl.uniform4f(U(pD, 'uMat'), matOn ? mat.x : 0, matOn ? mat.y : 0, matOn ? mat.w : 0, matOn ? mat.h : 0); gl.uniform1f(U(pD, 'uMatOn'), matOn ? mat.on : 0);
    gl.uniform1fv(U(pD, 'uOps'), new Float32Array(matOn ? mat.ops : [3, 3, 3, 3, 3, 3]));
    gl.uniform1f(U(pD, 'uKick'), kick);
    gl.uniform4f(U(pD, 'uSeam'), tris.seam[0][0], tris.seam[0][1], tris.seam[1][0], tris.seam[1][1]); gl.uniform1f(U(pD, 'uSeamOpen'), ev ? tris.open * (1 - ev.env) : tris.open);
    gl.uniform2f(U(pD, 'uPc'), pc[0], pc[1]);
    gl.uniform1f(U(pD, 'uEv'), ev ? ev.type : -1); gl.uniform1f(U(pD, 'uEnv'), ev ? ev.env : 0);
    if(ev && ev.type === 0){ const g = gridAt(B, ev.k), cs = cellsAt(ev.k, ev.u); gl.uniform3f(U(pD, 'uGrid'), g[0], g[1], g[2]); gl.uniform1fv(U(pD, 'uCellOn'), new Float32Array(cs.on)); gl.uniform1fv(U(pD, 'uCellOp'), new Float32Array(cs.ops)); }
    else { gl.uniform3f(U(pD, 'uGrid'), 0, 0, 0); gl.uniform1fv(U(pD, 'uCellOn'), new Float32Array(6)); }
    if(ev && ev.type === 3){ const bx = attBox(ev.env); gl.uniform4f(U(pD, 'uBox'), bx[0], bx[1], bx[2], bx[3]); gl.uniform4fv(U(pD, 'uCoef'), new Float32Array(att.coef));
      gl.uniform1f(U(pD, 'uIter'), 1 + Math.floor(ev.u * 4) % 3); gl.uniform1f(U(pD, 'uRedPh'), Math.floor(B * 4) % 2); }
    gl.uniform3fv(U(pD, 'uDark'), col('dark')); gl.uniform3fv(U(pD, 'uLight'), col('light')); gl.uniform3fv(U(pD, 'uRed'), col('red'));
    gl.uniform1f(U(pD, 'uDiag'), diag); gl.uniform1f(U(pD, 'uGrain'), num('grain', 0, 2));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    for(let i = 3; i >= 0; i--){ gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
};
})();
Guattari.PDefaults = JSON.parse(JSON.stringify(Guattari.P));
Guattari.PARAM_GROUPS = [['Look', ['seed', 'events', 'diagram', 'matter', 'grain']], ['Color', ['dark', 'light', 'line', 'red']]];
