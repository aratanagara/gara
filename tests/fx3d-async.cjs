'use strict';
// 非同期コンパイルと準備中の素通しを、ブラウザ / GPU を使わず確かめる。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function setup(idle = true){
  const timers = [], frames = [], idles = [], errors = [];
  const ctx = vm.createContext({
    console: { ...console, error: (...a)=>errors.push(a) }, performance: { now: ()=>1000 }, Event,
    matchMedia: ()=>({ matches: false }), navigator: {}, I18n: { t: s=>s },
    document: { documentElement: {}, addEventListener(){}, querySelector(){return null;}, querySelectorAll(){return [];}, getElementById(){return null;} },
    window: { addEventListener(){}, matchMedia: ()=>({ matches: false }) },
    localStorage: { getItem(){return null;}, setItem(){}, removeItem(){} },
    setTimeout: (fn, delay)=>timers.push({ fn, delay }), clearTimeout(){}, requestAnimationFrame: fn=>frames.push(fn),
    ...(idle ? { requestIdleCallback: fn=>idles.push(fn) } : {}),
  });
  for(const file of ['mode/slicer.js', 'fx3d.js', 'fx3d-rock.js', 'fx3d-bands.js', 'fx3d-extrude.js', 'fx3d-blinds.js', 'fx3d-cubes.js',
    'fx3d-diorama.js', 'fx3d-globe.js', 'fx3d-gravity.js', 'fx3d-layers.js', 'fx3d-points.js', 'fx3d-tunnel.js', 'app.js']){
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
  }
  timers.length = frames.length = idles.length = 0;
  return { ...vm.runInContext('({GL, Fx3d, App, Slicer, Shader, RockMesh, BandMesh})', ctx), timers, frames, idles, errors };
}
function mockGL(){
  let serial = 0;
  const calls = [], programs = [];
  const gl = new Proxy({ calls, programs }, { get(o, k){
    if(k in o) return o[k];
    if(/^[A-Z_0-9]+$/.test(k)) return o[k] = ++serial;
    return o[k] = (...args)=>{
      calls.push([k, ...args]);
      if(k === 'createProgram'){ const p = { ready: false, linked: true }; programs.push(p); return p; }
      if(k.startsWith('create')) return { id: ++serial };
      if(k === 'getProgramParameter'){
        const [p, what] = args;
        if(what === gl.COMPLETION_STATUS_KHR) return p.ready;
        assert.ok(p.ready, '完了前に同期状態を照会しない');
        assert.equal(what, gl.LINK_STATUS);
        return p.linked;
      }
      if(k === 'getShaderParameter') assert.fail('シェーダ単体の完了待ちはしない');
      if(k.endsWith('InfoLog')) return 'mock error';
      if(k === 'isContextLost') return false;
      if(k === 'getParameter') return args[0] === gl.ALIASED_POINT_SIZE_RANGE ? [1, 64] : 8;
      if(k === 'checkFramebufferStatus') return gl.FRAMEBUFFER_COMPLETE;
      if(k === 'getUniformLocation') return { p: args[0], name: args[1] };
    };
  }});
  return gl;
}
const source = '#version 300 es\nprecision highp float;\nvoid main(){}';
{
  const { GL, Fx3d, errors } = setup(), gl = mockGL();
  GL.gl = gl; GL._parallelCompileExt = { COMPLETION_STATUS_KHR: gl.COMPLETION_STATUS_KHR };
  GL._compile = GL._link = GL._awaitGLComplete = ()=>assert.fail('同期ヘルパを呼ばない');
  assert.equal(Fx3d.prog(gl, 'test', source, source), Fx3d.PENDING);
  assert.equal(gl.calls.filter(c=>c[0].startsWith('get')).length, 0, '初回は発行だけ');
  for(let i = 0; i < 3; i++) assert.equal(Fx3d.prog(gl, 'test', source, source), Fx3d.PENDING);
  assert.equal(gl.programs.length, 1, '待ちの間に作り直さない');
  assert.equal(gl.calls.filter(c=>c[0] === 'getProgramParameter').length, 3, '一呼び出し一照会');
  const p = gl.programs[0]; p.ready = true;
  assert.equal(Fx3d.prog(gl, 'test', source, source), p);
  assert.equal(gl.calls.filter(c=>c[0] === 'deleteShader').length, 2);
  const count = gl.calls.length;
  assert.equal(Fx3d.prog(gl, 'test', source, source), p);
  assert.equal(gl.calls.length, count, '完了後はキャッシュだけ');
  assert.equal(Fx3d.prog(gl, 'bad', source, source), Fx3d.PENDING);
  const bad = gl.programs[1]; bad.ready = true; bad.linked = false;
  assert.equal(Fx3d.prog(gl, 'bad', source, source), null);
  assert.equal(Fx3d.prog(gl, 'bad', source, source), null);
  assert.equal(gl.programs.length, 2); assert.equal(errors.length, 1);
  assert.ok(gl.calls.some(c=>c[0] === 'deleteProgram' && c[1] === bad));
}
{
  const { GL, Fx3d } = setup(), gl = mockGL(), p = {};
  GL.gl = gl; GL._parallelCompileExt = null;
  let compiles = 0, links = 0;
  GL._compile = ()=>{ compiles++; return {}; };
  GL._link = ()=>{ links++; return p; };
  assert.equal(Fx3d.prog(gl, 'sync', source, source), p);
  assert.equal(compiles, 2); assert.equal(links, 1);
  GL._link = ()=>{ links++; return { err: 'failed' }; };
  assert.equal(Fx3d.prog(gl, 'bad', source, source), null);
  assert.equal(Fx3d.prog(gl, 'bad', source, source), null);
  assert.equal(links, 2);
}
{
  const { GL, Fx3d, App, Slicer } = setup(), gl = mockGL();
  GL.gl = gl;
  const o = { w: 640, h: 360, e: 0.8, k: 0.8, asp: 16 / 9, clock: 1, beat: 1, post: {}, dz: v=>v };
  for(const name of Object.keys(Fx3d.EXTRA)){
    Fx3d.prog = ()=>Fx3d.PENDING;
    gl.calls.length = 0;
    assert.equal(Fx3d.EXTRA[name].render(gl, o), Fx3d.PENDING, name);
    assert.equal(Fx3d.render(name, o), Fx3d.PENDING, name + ' wrapper');
    assert.equal(gl.calls.length, 0, name + ' は描画資源・GL 状態に触れない');
  }
  for(const [name, engine] of Object.entries(Fx3d.EXTRA).filter(([, e])=>e.spikes)){
    Fx3d.spikeFrame = {};
    Fx3d.prog = (gl, id)=>id.endsWith('Needle') ? Fx3d.PENDING : {};
    assert.equal(engine.render(gl, o), Fx3d.PENDING, name + ' Needle 待ち');
    assert.equal(Fx3d.ready(name), false);
    if(!['diorama', 'points'].includes(name)){
      Fx3d.prog = (gl, id)=>id.endsWith('Needle') ? Fx3d.PENDING : null;
      assert.equal(engine.render(gl, o), false, name + ' 本体失敗は従来どおり');
    }
  }
  Fx3d.spikeFrame = null;
  const ex = Fx3d.EXTRA.extrude;
  ex._rockPick = ()=>null;
  for(const id of ['extrude', 'extrudeHeight', 'extrudeDepth', 'extrudeRockBake', 'extrudeRockBg', 'extrudeRock']){
    Fx3d.prog = (gl, key)=>key === id ? Fx3d.PENDING : {};
    Fx3d.finishDepth = id === 'extrudeDepth';
    const opts = { ...o, heightOnly: id === 'extrudeHeight', post: { fx3dExtrudeMode: id.startsWith('extrudeRock') ? 'rock' : 'flat' } };
    assert.equal(ex.render(gl, opts), Fx3d.PENDING, id);
    assert.equal(Fx3d.ready('extrude', opts), false, id + ' 描画前判定');
  }
  Fx3d.prog = (gl, id)=>id === 'extrudeRockBg' ? Fx3d.PENDING : {};
  assert.equal(ex._srcOver(gl, o, 0.5), Fx3d.PENDING);
  assert.equal(ex._rockMesh(gl, o, {}, 0.1, 0, {}, false), Fx3d.PENDING);
  assert.equal(gl.calls.length, 0, '副プログラム待ちでも描画を始めない');
  assert.deepEqual(Object.keys(Fx3d._pop), [], '準備確認だけで Pop を進めない');
  Fx3d.prog = ()=>null; Fx3d.finishDepth = false;
  for(const engine of Object.values(Fx3d.EXTRA)) assert.equal(engine.render(gl, o), false, '失敗は従来どおり');
  Fx3d.prog = (gl, id)=>id === 'extrudeDepth' ? null : {};
  Fx3d.finishDepth = true;
  assert.equal(ex.programs(gl, {}).fd, false, '深度版失敗は通常版へ');
  Fx3d.prog = ()=>Fx3d.PENDING; Fx3d.spikeFrame = {};
  Slicer.gl = gl; Slicer.initialized = true; Slicer._fx = {}; Slicer.spkN = 3;
  assert.equal(Slicer.render(o), Fx3d.PENDING);
  assert.equal(Fx3d.ready('slicer'), false);
  assert.equal(Fx3d.render('slicer', o), Fx3d.PENDING);
  assert.equal(gl.calls.length, 0);
}
{
  const { GL, Fx3d, App } = setup(), gl = mockGL();
  GL.gl = gl; GL.clock = 1; GL._finalFBO = { w: 640, h: 360, tex: {}, fbo: {} };
  GL._ovSync = ()=>{ syncs++; return null; }; GL._ovDim = ()=>dims++;
  GL._fx3dBgUnder = ()=>{}; GL._fx3dOverProgram = ()=>true; GL._fx3dOverProg = {};
  GL.foldStackProg = {};
  let syncs = 0, dims = 0, rendered = 0;
  const proj = { tag: 'previous depth' };
  Fx3d.EXTRA.layer = { programs: ()=>({ pr: {} }), render: ()=>{ rendered++; Fx3d.finishProj = proj; return true; } };
  Fx3d.EXTRA.cubes = { programs: ()=>({ pr: Fx3d.PENDING }), render: ()=>assert.fail('準備中は呼ばない'), ov: true, foldHook: true, spikes: true };
  function run(post){
    App.post = { ...App.postFactoryDefaults(), fx3dStack: 'chain', ...post };
    Fx3d.effE = Object.fromEntries(Fx3d.ORDER.map(n=>[n, +App.post[Fx3d.KEY[n]] || 0]));
    Fx3d.popEnv = ()=>1; gl.calls.length = 0; dims = syncs = rendered = 0;
    GL._apply3dFx(App.post, false);
  }
  run({ fx3dCubes: 0.8, fx3dFinishOutline: 0.5 });
  assert.equal(gl.calls.length, 0, '全段準備中なら FBO・色・深度に触れない');
  assert.equal(syncs, 0); assert.equal(dims, 0); assert.equal(GL._fx3dFinT, null);
  run({ fx3dLayer: 0.8, fx3dCubes: 0.8, fx3dFinishOutline: 0.5 });
  assert.equal(rendered, 1); assert.equal(dims, 1); assert.equal(syncs, 0);
  assert.equal(GL._fx3dFinT.proj, proj, '準備中の後段は前段の Finish を消さない');
  assert.equal(gl.calls.filter(c=>c[0] === 'clear' && c[1] === gl.DEPTH_BUFFER_BIT).length, 1);
  run({ fx3dCubes: 0.8, origami: 0.5 });
  assert.equal(GL._fx3dNeedleTaken, false); assert.equal(GL._fx3dPostFold, null);
  assert.equal(Fx3d.spikeFrame, null); assert.equal(Fx3d.shapeFrame, null); assert.equal(Fx3d.finishDepth, false);
  run({}); assert.equal(gl.calls.length, 0, '量 0 は従来どおり全段を飛ばす');
}
{
  const {GL, Fx3d, Shader, RockMesh, BandMesh} = setup(), gl = mockGL();
  GL.gl = gl; GL._parallelCompileExt = {COMPLETION_STATUS_KHR:gl.COMPLETION_STATUS_KHR};
  Shader.preprocess = src=>({code:src});
  const slot = {kind:'shader', src:source, prog:{}};
  const ex = Fx3d.EXTRA.extrude, post = {fx3dExtrude:1, fx3dExtrudeMode:'rock', fx3dStack:'chain'};
  const extPrograms = [];
  Fx3d.prog = (_, id)=>{ extPrograms.push(id); return {}; };
  Fx3d.preparePreset({...post, fx3dFinishAO:0.5});
  assert.ok(extPrograms.includes('extrudeDepth'));
  Fx3d.preparePreset({...post, fx3dStack:'build', fx3dCubes:0.7});
  assert.ok(extPrograms.includes('extrudeHeight'));
  assert.equal(gl.programs.length, 0, 'ホバー中は出力中のスロットのメッシュを替えない');
  for(const [engine, bands, count] of [[RockMesh,false,9], [BandMesh,true,1]]){
    ex._rockPick = ()=>({sl:slot, bands});
    const before = gl.programs.length;
    assert.equal(Fx3d.ready('extrude', {post}), false);
    assert.equal(gl.programs.length - before, count);
    assert.equal(Fx3d.ready('extrude', {post}), false);
    assert.equal(gl.programs.length - before, count);
    const previous = gl.programs.slice(before);
    slot.src += ' ';
    assert.equal(Fx3d.ready('extrude', {post}), false);
    assert.ok(previous.every(p=>gl.calls.some(c=>c[0] === 'deleteProgram' && c[1] === p)));
    for(const p of gl.programs.slice(before + count)) p.ready = true;
    assert.equal(Fx3d.ready('extrude', {post}), true);
    assert.ok(bands ? engine._cache.mesh : engine._cache.center && engine._cache.ball.mesh);
  }
  GL._linkDeferred('testVisualProg', source, source);
  const job = GL._initProgPending[0]; GL._pollInitProgs();
  assert.equal(GL.testVisualProg, null);
  job.prog.ready = true; GL._pollInitProgs();
  assert.equal(GL.testVisualProg, job.prog);
  assert.ok([job.vs, job.fs].every(s=>gl.calls.some(c=>c[0]==='deleteShader' && c[1]===s)));
}
for(const idle of [true, false]){
  const { GL, Fx3d, timers, frames, idles } = setup(idle), gl = mockGL();
  GL.gl = gl; GL._parallelCompileExt = {};
  const compiled = new Set(), polled = [];
  Fx3d.prog = (gl, id)=>{ polled.push(id); if(compiled.has(id)) return {}; compiled.add(id); return Fx3d.PENDING; };
  Fx3d.warmup(); Fx3d.warmup();
  assert.equal(timers.length, 1); assert.equal(timers[0].delay, 4000);
  timers.shift().fn();
  GL._initProgPending = [{}];
  frames.shift()(); (idle ? idles.shift() : timers.shift().fn)();
  assert.equal(compiled.size, 0, '起動時コンパイルが済むまで待つ');
  GL._initProgPending = [];
  for(let i = 0; frames.length && i < 30; i++){
    const before = compiled.size;
    frames.shift()(); (idle ? idles.shift() : timers.shift().fn)();
    assert.ok(compiled.size - before <= 1, '一フレームに一プログラムまで');
  }
  assert.equal(compiled.size, 9); assert.equal(frames.length, 0);
  assert.equal(polled.length, 18, '各既定プログラムを完了までポーリング');
  assert.deepEqual(Object.keys(Fx3d._pop), []);
  assert.ok(gl.calls.every(c=>c[0] === 'isContextLost'), '先読みは描画しない');
}
console.log('PASS: async issue/poll/cache/failure, sync fallback, all engine/Needle/Extrude/Slicer pending paths, Finish/Overscan/zero routing, idle warmup');
