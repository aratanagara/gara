'use strict';
// IMAGE モードの Drone 拡張 (Drone Amount / Ease / Var / Every / Switch)。ブラウザ・GPU 不要。
// ImageMode を vm に読み込み、update() / advance() / _loadCurrent() / render() の分岐を確かめる (GL 呼び出しは記録だけ)。
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const KEYS = ['droneAmount', 'droneEase', 'droneVar', 'droneEvery', 'droneTrans'];
const IDS = { droneAmount: 'imgDroneAmount', droneEase: 'imgDroneEase', droneVar: 'imgDroneVar', droneEvery: 'imgDroneEvery', droneTrans: 'imgDroneTrans' };

const mk = () => {
  const ctx = vm.createContext({
    console, performance: { now: () => 1000 }, I18n: { t: s => s }, localStorage: { getItem: () => null, setItem() {} },
    App: { beatMode: 'beat', deadParam: v => (Math.abs(v) < 0.1 ? 0 : v) },
    GL: { clock: 0, calls: [], startPresetTrans(...a) { this.calls.push(a); } },
    Image: class { set src(v) { this.url = v; } }, window: {}, document: {},
  });
  vm.runInContext(read('mode/image.js'), ctx, { filename: 'mode/image.js' });
  const IM = vm.runInContext('ImageMode', ctx);
  IM.initialized = true;
  const st = IM._slot('A');
  st.list = ['a', 'b', 'c']; st.names = ['a', 'b', 'c'];
  const adv = []; IM.advance = (dir, key, auto) => adv.push([dir, key, !!auto]);
  return { ctx, IM, st, adv };
};

// 1. 静的: 新キーが DEFAULTS / FOLDER_KEYS / PARAM_HELP / index.html / i18n / app.js に揃っている
{
  const { IM } = mk(), html = read('index.html'), app = read('app.js'), i18n = read('i18n.js');
  const exp = { droneAmount: 75, droneEase: 70, droneVar: 50, droneEvery: 6, droneTrans: 'random' };
  for (const k of KEYS) {
    assert.equal(IM.DEFAULTS[k], exp[k], k + ' default');
    assert.ok(IM.FOLDER_KEYS.includes(k), k + ' in FOLDER_KEYS');
    assert.ok(IM.PARAM_HELP[k], k + ' help');
    assert.ok(i18n.includes('"' + IM.PARAM_HELP[k] + '": ['), k + ' English help');
    assert.ok(html.includes('data-pkey="' + k + '"') && html.includes('id="' + IDS[k] + '"'), k + ' row');
    assert.ok(app.includes("'" + IDS[k] + "'") || app.includes("'#" + IDS[k] + "'"), k + ' in app.js');
  }
  for (const [k, label] of [['droneAmount', 'Drone Amount'], ['droneEase', 'Drone Ease'], ['droneVar', 'Drone Var'], ['droneEvery', 'Drone Every'], ['droneTrans', 'Drone Switch']])
    assert.ok(html.includes(`data-pkey="${k}"><label>${label}</label>`), label);
  for (const old of ['droneBase', 'droneDepth', 'droneDrift']) assert.ok(IM.FOLDER_KEYS.includes(old));
  assert.equal(IM.DEFAULTS.droneBase, 118); assert.equal(IM.DEFAULTS.droneDepth, 100); assert.equal(IM.DEFAULTS.droneDrift, 100);
  for (const l of ['Drone Zoom', 'Drone Depth', 'Drone Drift']) assert.ok(html.includes('<label>' + l + '</label>'));
  const ver = f => html.match(new RegExp('<script src="' + f.replace('.', '\\.') + '\\?v=(\\d+)"'))[1];
  assert.ok(+ver('mode/image.js') > 1795771755 && +ver('app.js') > 1795771755 && +ver('i18n.js') > 1795785311, '?v bumped');
}

// 2. paramOn: 新 5 項目は drone モード以外でグレー / droneEvery 0 で Switch もグレー / 既存の条件は不変
{
  const { IM, ctx } = mk();
  for (const k of KEYS) assert.equal(IM.paramOn(k), false, k + ' gray in beat');
  ctx.App.beatMode = 'drone';
  for (const k of KEYS) assert.equal(IM.paramOn(k), true, k + ' on in drone');
  IM.P.droneEvery = 0; assert.equal(IM.paramOn('droneTrans'), false); assert.equal(IM.paramOn('droneEvery'), true);
  assert.equal(IM.paramOn('droneBase'), false); IM.P.fit = 'drone'; assert.equal(IM.paramOn('droneBase'), true);
}

// 3. update(): beat は従来どおり拍送り / drone は GL.clock の経過秒 / droneEvery=0 は拍 / single は送らない
{
  const { IM, st, adv, ctx } = mk();
  st.P.everyBeats = 4; st.P.droneVar = 0;
  IM.update(0, 'beat', 'A'); assert.equal(st.nextAdvanceBeat, 4);
  IM.update(3.9, 'beat', 'A'); assert.equal(adv.length, 0);
  IM.update(4.0, 'beat', 'A'); assert.deepEqual(adv, [[1, 'A', false]]);
  assert.equal(st.nextAdvanceBeat, 8);
  // drone + droneEvery > 0: 拍は無視し、clock の経過秒で送る (Var 0 → 間隔は正確に 6 秒)
  adv.length = 0; st.P.droneEvery = 6; st.P.droneVar = 0; st.P.droneSync = 'off';   // 拍に依らない秒送り
  ctx.GL.clock = 100; IM.update(8, 'drone', 'A'); assert.equal(st.nextAdvanceBeat, null);
  for (let t = 100.5; t < 105.9; t += 0.5) { ctx.GL.clock = t; IM.update(100, 'drone', 'A'); }
  assert.equal(adv.length, 0, '6 秒未満は送らない (拍が進んでも)');
  ctx.GL.clock = 106; IM.update(100, 'drone', 'A'); assert.deepEqual(adv, [[1, 'A', true]]);
  // Space フリーズ (clock 不変) では進まない / 逆再生は経過の絶対値で数える
  adv.length = 0;
  for (let i = 0; i < 50; i++) IM.update(i, 'drone', 'A'); assert.equal(adv.length, 0);
  for (let t = 105.5; t > 100; t -= 0.5) { ctx.GL.clock = t; IM.update(0, 'drone', 'A'); }
  assert.equal(adv.length, 0); ctx.GL.clock = 99.9; IM.update(0, 'drone', 'A'); assert.equal(adv.length, 1, '逆再生でも 6 秒で送る');
  // Var で間隔が ±60% の範囲で揺らぐ
  const lo = IM._droneInterval(6, 1), hi = (() => { vm.runInContext('Math.random = () => 1', ctx); return IM._droneInterval(6, 1); })();
  assert.ok(lo >= 6 * 0.4 - 1e-9 && hi <= 6 * 1.6 + 1e-9 && IM._droneInterval(6, 0) === 6);
  // beat に戻ると拍送りを再同期
  IM.update(20, 'beat', 'A'); assert.equal(st.nextAdvanceBeat, 24); assert.equal(st.droneLast, null);
  // droneEvery = 0 は drone でも従来どおり everyBeats 拍
  adv.length = 0; st.nextAdvanceBeat = null; st.P.droneEvery = 0;
  IM.update(1, 'drone', 'A'); IM.update(4, 'drone', 'A'); assert.deepEqual(adv, [[1, 'A', false]]);
  // single は送らない
  adv.length = 0; st.P.order = 'single'; st.P.droneEvery = 6;
  for (let i = 0; i < 20; i++) { ctx.GL.clock = 500 + i * 1; IM.update(i * 4, 'drone', 'A'); IM.update(i * 4, 'beat', 'A'); }
  assert.equal(adv.length, 0);
}

// 4. _loadCurrent: drone 自動送りは startPresetTrans を呼ばない。手動・beat 送りは従来どおり呼ぶ
{
  const run = (mode, auto, droneTrans = 'fade') => {
    const { IM, st, ctx } = mk();
    IM.gl = { createTexture: () => ({}), bindTexture() {}, texImage2D() {}, texParameteri() {}, pixelStorei() {}, TEXTURE_2D: 1 };
    ctx.App.beatMode = mode; ctx.App.transBeats = 2; ctx.App.transStyle = 0;
    st.P.droneTrans = droneTrans; st.P.transBeats = -1;
    st.prevSize = [100, 100]; st.curSize = [100, 100];
    let img; ctx.Image = class { set src(v) { img = this; } };
    IM._ensureTex(st);
    IM._loadCurrent(st, false, auto); img.naturalWidth = 200; img.naturalHeight = 100; img.onload();
    return { st, calls: ctx.GL.calls };
  };
  let r = run('drone', true, 'slide');
  assert.equal(r.calls.length, 0, 'drone 自動送りで startPresetTrans を呼ばない');
  assert.equal(r.st.transKind, 1); assert.ok(r.st.fadeDurOv >= 0.4 + 0.8 * 0.75 - 1e-9); assert.equal(r.st.mixT, 0);
  r = run('drone', true, 'cut'); assert.equal(r.st.mixT, 1); assert.equal(r.calls.length, 0);
  r = run('drone', false); assert.equal(r.calls.length, 1, '手動送り (drone) は従来どおり');
  r = run('beat', true); assert.equal(r.calls.length, 1, 'beat は auto を無視して従来どおり');
  r = run('beat', false); assert.equal(r.calls.length, 1); assert.equal(r.st.transKind, 0); assert.equal(r.st.fadeDurOv, null);
  const { IM } = mk(); const seen = new Set(); for (let i = 0; i < 400; i++) seen.add(IM._pickDroneTrans('random'));
  assert.deepEqual([...seen].sort(), ['cut', 'fade', 'slide', 'spin', 'zoom']);
}

// 5. カメラのポーズ補間: 連続 (区間の境目で位置が跳ばない) / イージングは両端で速度 0 / Var 0 で毎回同じ
{
  const { IM, st } = mk();
  for (const e of [0, 0.5, 1]) {
    assert.equal(IM._ease(0, e), 0); assert.ok(Math.abs(IM._ease(1, e) - 1) < 1e-12);
    let prev = 0; for (let i = 1; i <= 100; i++) { const v = IM._ease(i / 100, e); assert.ok(v >= prev - 1e-12); prev = v; }
    assert.ok(IM._ease(0.01, e) < 0.01 && 1 - IM._ease(0.99, e) < 0.01, '両端は緩やか');
  }
  assert.ok(IM._ease(0.25, 1) < IM._ease(0.25, 0), '強いほど立ち上がりが遅い (長く留まる)');
  let last = null, clk = 0;
  for (let i = 0; i < 12000; i++) {
    clk += 1 / 60;
    const e = IM._camTick(st, clk, 1, 0.7, 0.5);
    const pose = st.camA.map((a, j) => a + (st.camB[j] - a) * e);
    if (last) for (let j = 0; j < 4; j++) assert.ok(Math.abs(pose[j] - last[j]) < 0.15, 'ポーズが跳ばない');
    last = pose;
    for (const p of [...st.camA, ...st.camB]) assert.ok(Math.abs(p) <= 1 + 1e-9);
  }
  assert.ok(st.camK > 20, '区間が進む');
  const a = IM._camPose(1, 0), b = IM._camPose(3, 0);
  assert.equal(a[0], 1); assert.equal(Math.hypot(a[2], a[3]).toFixed(6), '1.000000'); assert.equal(Math.abs(a[1]), 1);
  assert.equal(IM._camLen(1, 0), IM._camLen(1, 0)); assert.ok(IM._camLen(1, 0) >= 2 && IM._camLen(0, 0) <= 4 + 1e-9);
  void b;
}

// 6. render(): beat モードは drone 用 uniform に触れず u_droneMode = 0 / drone は量・ポーズ・演出を渡す / 量 0 は量 0
{
  const make = () => {
    const x = mk(), calls = [];
    x.IM.gl = new Proxy({}, { get(o, k) { if (k in o) return o[k]; if (k === k.toUpperCase()) return 1; return (...a) => { calls.push([k, ...a]); return k.startsWith('get') ? k + ':' + a[1] : undefined; }; } });
    x.IM.loc = new Proxy({}, { get: (o, k) => k });
    x.IM._ensureTex(x.st); x.st.curSize = [200, 100]; x.st.prevSize = [100, 100];
    x.calls = calls; return x;
  };
  const uni = (calls, n) => calls.filter(c => c[1] === n && /^uniform/.test(c[0]));
  let { IM, ctx, calls } = make();
  IM.render({ fbo: {}, w: 800, h: 600, slot: 'A' });
  assert.equal(uni(calls, 'u_droneMode')[0][2], 0); assert.equal(uni(calls, 'u_transKind')[0][2], 0); assert.equal(uni(calls, 'u_droneAmt').length, 0);
  ({ IM, ctx, calls } = make()); ctx.App.beatMode = 'drone';
  IM.render({ fbo: {}, w: 800, h: 600, slot: 'A' });
  assert.equal(uni(calls, 'u_droneMode')[0][2], 1); assert.equal(uni(calls, 'u_droneAmt')[0][2], 0.75);
  assert.equal(uni(calls, 'u_camA').length, 1); assert.equal(uni(calls, 'u_camB').length, 1);
  ({ IM, ctx, calls } = make()); ctx.App.beatMode = 'drone'; IM.P.droneAmount = 0.05;
  IM.render({ fbo: {}, w: 800, h: 600, slot: 'A' });
  assert.equal(uni(calls, 'u_droneAmt')[0][2], 0, 'デッドゾーンで量 0');
}

// 7. シェーダ: beat 用の分岐ガード / 宣言
{
  const { IM } = mk(), fs = IM.FS;
  assert.match(fs, /uniform int\s+u_droneMode/); assert.match(fs, /u_droneMode == 1 && u_droneAmt > 0\.0/);
  assert.match(fs, /u_droneMode == 1 && u_transKind != 0/); assert.match(fs, /float droneT\(\)/);
  assert.match(fs, /if\(u_droneMode != 1\) return u_time;/);
  assert.match(fs, /vec4 sampleAt\(sampler2D tex, vec2 imgSize, vec2 off, vec4 xf\)/);
  assert.equal((fs.match(/texture\(/g) || []).length, 1, 'テクスチャ読みは sampleAt の 1 箇所のまま');
  assert.doesNotMatch(fs, /for\s*\(|while\s*\(/, 'ループ追加なし');
  assert.doesNotMatch(fs, /\bu_seed\b[^;]*\bsin/, 'sway / drone は g_seed 経由');
}
console.log('image-drone: ok');

// Drone Sync: 間隔が来たら次の拍の頭で送る / カメラのポーズは Drone Beats 拍ごと (拍の頭で動き出す)
{
  const { IM, st, adv, ctx } = mk();
  st.P.droneEvery = 2; st.P.droneVar = 0; st.P.droneSync = 'drone';
  for (let t = 10; t <= 12.501; t += 0.1) { ctx.GL.clock = t; IM.update(0.2 + (t - 10) * 0.16, 'drone', 'A'); }
  assert.equal(adv.length, 0, '間隔は来ても拍の頭まで待つ');
  ctx.GL.clock = 12.6; IM.update(1.05, 'drone', 'A'); assert.equal(adv.length, 1, '拍の頭で送る');
  st.P.droneBeats = 2; st.camA = null; st.camSeg = null;
  const e0 = IM._camTickBeat(st, 4.0, 0.7, 0), B0 = st.camB;
  assert.equal(e0, 0); assert.ok(IM._camTickBeat(st, 4.5, 0.7, 0) > 0.5, '区間の頭で素早く動く');
  assert.equal(IM._camTickBeat(st, 5.9, 0.7, 0), 1, 'Ease が強いと区間の後半は留まる');
  IM._camTickBeat(st, 6.01, 0.7, 0); assert.equal(st.camA, B0, '次の区間は前のポーズから (跳ばない)');
  assert.equal(IM._camOn(st), false, 'beat モード + Sync = drone ではカメラを動かさない'); st.P.droneSync = 'both'; assert.equal(IM._camOn(st), true, 'Drone+Beat なら beat モードでも動かす');
}
console.log('image-drone: sync ok');

// Outside = Mirror: 画像の外に上下左右反転した画像を並べる (既定は従来の Clear)
{
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), i18n = fs.readFileSync(path.join(root, 'i18n.js'), 'utf8'), src = fs.readFileSync(path.join(root, 'mode/image.js'), 'utf8');
  const { IM } = mk();
  assert.equal(IM.DEFAULTS.outside, 'clear'); assert.ok(IM.FOLDER_KEYS.includes('outside'));
  assert.ok(/data-pkey="outside"[^]*?id="imgOutside"[^]*?value="mirror"/.test(html));
  assert.ok(i18n.includes('"' + IM.PARAM_HELP.outside + '": ['));
  assert.ok(src.includes('if(u_outside == 1) uv = 1.0 - abs(1.0 - mod(uv, 2.0));'));
}
console.log('image-drone: outside ok');
