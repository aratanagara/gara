// Run: node --test tests/postfx-droste.cjs. No browser or dependencies required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function method(name) {
  const begin = source.indexOf(`  ${name}(`);
  assert.ok(begin >= 0, name);
  return source.slice(begin, source.indexOf('\n  },', begin) + 4);
}
const App = vm.runInNewContext(`({${method('deadParam')}})`);
const draw = vm.runInNewContext(`({${method('_applyDrostePost')}})`, {App, GL: {_uLoc: (_, key) => key}})._applyDrostePost;
function run(raw, safe = false, phase = 0) {
  App.post = raw;
  const uniforms = {};
  const host = {
    drosteProg: {}, _drostePhase: phase,
    gl: {getUniformLocation: (_, key) => key, uniform1f: (key, value) => uniforms[key] = value},
    _runFinalPost: (_, key, setup) => { assert.equal(key, '_drosteTmp'); setup({}); },
  };
  draw.call(host, {droste: App.deadParam(raw.droste)}, safe);
  return uniforms;
}
test('bypass, safety, continuous dead-zone onset and full Amount', () => {
  for (const droste of [0, 0.05, 0.099, 0.1]) {
    const u = run({droste});
    assert.ok(!u.droste || u.droste < 1e-14);
  }
  assert.deepEqual(run({droste: 1}, true), {});
  assert.ok(run({droste: 0.100001}).droste < 0.000002);
  assert.equal(run({droste: 1}).droste, 1);
});
test('old presets get usable settings; phase survives stopping; inputs are bounded', () => {
  const u = run({droste: 1}, false, 0.625);
  assert.equal(u.drosteScale, 6);
  assert.equal(u.drosteStrands, 1);
  assert.equal(u.drosteSpin, 0.625);
  assert.equal(u.drosteCx, 0);
  const v = run({droste:1, drosteScale:100, drosteStrands:2.7, drosteCx:NaN, drosteCy:Infinity});
  assert.equal(v.drosteScale,16);
  assert.equal(v.drosteStrands,3);
  assert.equal(v.drosteCx,0);
  assert.equal(v.drosteCy,0);
});
test('phase advances once per render, freezes at Spin=0, wraps without losing continuity', () => {
  const code = source.slice(source.indexOf('    const drosteSpeed ='), source.indexOf('    // BOLTZMANN / Pollock は動画'));
  const advance = vm.runInNewContext(`(function(realDt){${code}})`, {App, BPM:{bpm:120}});
  App.speed=1; App.beatScale=1; App.beatMode='beat';
  const state = {_drostePhase:0.9};
  App.post={drosteSpin:1}; advance.call(state,0.1);
  assert.ok(Math.abs(state._drostePhase-0.1)<1e-12);
  App.post.drosteSpin=0; advance.call(state,0.1);
  assert.ok(Math.abs(state._drostePhase-0.1)<1e-12);
  App.post.drosteSpin=1; advance.call(state,0);
  assert.ok(Math.abs(state._drostePhase-0.1)<1e-12);
});
const mul = ([a,b],[c,d]) => [a*c-b*d,a*d+b*c];
const inverse = ([a,b]) => [a/(a*a+b*b),-b/(a*a+b*b)];
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-10, `${a} != ${b}`);
// Evaluate the exact scalar expressions declared in GLSL, then check lattice
// invariants and the paper's independently published numerical period.
const shader = source.match(/_linkDeferred\('drosteProg', `([\s\S]*?)`\);/)[1];
function forward(r,n) {
  const L=Math.log(r), T=2*Math.PI*n;
  const expr=shader.match(/vec2 A = vec2\(([^,]+), ([^)]+)\) \/ \(([^)]+)\);/);
  assert.ok(expr);
  return expr.slice(1,3).map(e => Function('T','L',`return (${e}) / (${expr[3]})`)(T,L));
}
test('paper period, inverse sampling and n-sheet angular seam close on the source lattice', () => {
  const a=forward(256,1), gamma=mul(a,[Math.log(256),0]);
  assert.ok(Math.abs(Math.exp(gamma[0])-22.5836845286)<1e-9);
  assert.ok(Math.abs(gamma[1]*180/Math.PI-157.6255960832)<1e-9);
  for (const r of [2,4,6,8,16]) for (const n of [1,2,3]) {
    const a=forward(r,n), b=inverse(a), id=mul(a,b);
    close(id[0],1); close(id[1],0);
    const cut=mul(b,[0,2*Math.PI*n]);
    close(cut[0],Math.log(r)); close(cut[1],2*Math.PI*n);
    const period=mul(b,mul(a,[Math.log(r),0]));
    close(period[0],Math.log(r)); close(period[1],0);
  }
});
test('all six settings participate in defaults, MIDI, sliders and group Save/Reset', () => {
  const keys=['droste','drosteScale','drosteSpin','drosteStrands','drosteCx','drosteCy'];
  const group=source.match(/glitch: +\[([^\]]+)\]/)[1];
  for (const key of keys) {
    const id='px'+key[0].toUpperCase()+key.slice(1);
    assert.equal((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1);
    assert.match(source,new RegExp(`slid\\('${id}','${key}'`));
    assert.match(source,new RegExp(`set\\('${id}', p\\.${key}`));
    assert.match(source,new RegExp(`${key}:\\[[^\\]]+\\]`));
    assert.match(source,new RegExp(`${key}:'Droste`));
    assert.ok(group.includes(`'${key}'`));
    assert.equal((shader.match(new RegExp(`^uniform float ${key};$`,'gm'))||[]).length,1);
    assert.equal((source.match(new RegExp(`\\b${key}:\\d+(?:\\.\\d+)?[,\\n]`,'g'))||[]).length, key==='drosteStrands'?3:2);
  }
  assert.match(source,/POST_AMOUNT_KEYS: new Set\([\s\S]*?'droste'/);
  assert.ok(source.indexOf('this._applyDrostePost(p, safe)') < source.indexOf('this._applyTwistPost(p, safe)'));
  assert.doesNotMatch(shader,/\bfor\s*\(/);
});
