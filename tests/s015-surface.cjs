'use strict';
// Source / CPU checks only. No browser, GPU, network, build or git writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const app = read('app.js');
const normalize = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '');
const hash = src => crypto.createHash('sha256').update(src).digest('hex');
const plain = value => JSON.parse(JSON.stringify(value));
const ctx = vm.createContext({});
// Exercise the production parser and rounding code, without starting the app.
vm.runInContext((app.includes('const TonePatterns = {') ? app.slice(app.indexOf('const TonePatterns = {'), app.indexOf('};', app.indexOf('const TonePatterns = {')) + 2) + '\n' : '') +
  app.slice(app.indexOf('const ParamValues = {'), app.indexOf('const Prefs = {')) +
  app.slice(app.indexOf('const Shader = {'), app.indexOf('const Audio = {')), ctx);
vm.runInContext(read('presets.js'), ctx);
const {Shader, PRESETS} = vm.runInContext('({Shader, PRESETS})', ctx);
const preset = PRESETS.find(p => p.name === 'Alien Neurons Glitch (ctsyDj)');
assert.ok(preset);
assert.equal(JSON.parse(read('shaders/sids.json')).S015, preset.name);
const src = preset.src, processed = Shader.preprocess(src);
const params = plain(processed.params);
const byName = Object.fromEntries(params.map(p => [p.name, p]));
assert.equal(Object.keys(byName).length, params.length, 'no duplicate params');

// Filled from b2224ed, not from the edited shader. Existing descriptions also stay
// intact; only @when applicability metadata may change.
const legacyParamHash = '340aeae33e618d31e73873eddb65ef80e2638941757c37daec5920999fc56163';
const legacyShaderHash = '0fa7af5cfe60243003107556dd39e0b0b633fe06615de50f6c013fd90a98cda7';
const newParams = {
  uSurfType: [0, 6, 0, null],
  uSurfDetail: [0, 200, 100, 'multi'],
  uCrackDepth: [0, 200, 0, 0], uCrackAlign: [0, 100, 0, 0],
  uRockRough: [0, 100, 0, 0], uIceScatter: [0, 150, 0, 0], uFrost: [0, 100, 0, 0],
  uCrystalSize: [25, 300, 100, 1], uCrystalEdge: [0, 100, 65, 1], uCrystalShine: [0, 200, 100, 1],
  uScaleSize: [25, 300, 100, 2], uScaleRound: [0, 100, 60, 2], uScaleOverlap: [0, 100, 40, 2],
  uVeinDensity: [25, 300, 100, 3], uVeinFlow: [0, 200, 100, 3], uVeinGlow: [0, 200, 60, 3],
  uLavaHeat: [0, 300, 100, 4], uLavaCrust: [0, 100, 65, 4], uLavaScale: [25, 300, 100, 4],
  uMetalBrush: [0, 200, 100, 5], uMetalDent: [0, 100, 45, 5], uMetalAniso: [0, 100, 70, 5],
  uOrganicSize: [25, 300, 100, 6], uOrganicSpots: [0, 100, 55, 6], uOrganicWet: [0, 200, 100, 6],
};
const declared = [...src.matchAll(/^\/\/\s*@param\s+(\w+)[^\n]*/gm)];
assert.equal(declared.length, 46 + 25);
const oldLines = declared.filter(m => !newParams[m[1]]).map(m => m[0].replace(/\s+@when\s+.*$/, ''));
assert.equal(oldLines.length, 46);
assert.equal(hash(oldLines.join('\n')), legacyParamHash, 'all 46 original declarations preserved');

const deadMatch = app.match(/  deadParam\(v\)\{([\s\S]*?)\n  \},/);
assert.ok(deadMatch);
const App = {deadParam: new Function('v', deadMatch[1])};
const names = params.map(p => p.name);
for(const [name, [min, max, def, kind]] of Object.entries(newParams)){
  const p = byName[name];
  assert.deepEqual([p.min, p.max, p.defaultValue], [min, max, def], name);
  assert.ok(max > 1, name + ' avoids tiny 0..1 range');
  assert.equal((src.match(new RegExp('uniform float ' + name + ';', 'g')) || []).length, 1, name);
  assert.ok((src.match(new RegExp('\\b' + name + '\\b', 'g')) || []).length >= 3, name + ' used');
  if(kind === 'multi'){
    const w = 'Math.floor(App.deadParam(uSurfType) + 0.5)';
    assert.equal(p.when, [1,2,5,6].map(k => `${w} == ${k}`).join(' || '));
    const enabled = new Function('App', ...names, `return (${p.when});`);
    for(const type of [0,1,2,3,4,5,6]){
      const values = params.map(q => q.name === 'uSurfType' ? type : q.value);
      assert.equal(enabled(App, ...values), [1,2,5,6].includes(type), 'uSurfDetail @when type ' + type);
    }
  } else if(kind !== null){
    assert.equal(p.when, `Math.floor(App.deadParam(uSurfType) + 0.5) == ${kind}`);
    const enabled = new Function('App', ...names, `return (${p.when});`);
    // Include dead-zone and half-step boundaries so the grey state tracks GLSL,
    // including the non-linear 0..1 part of App.deadParam.
    for(const type of [0, .09, .1, .49, .5, .54, .55, 1, 1.49, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6]){
      const values = params.map(p => p.name === 'uSurfType' ? type : p.value);
      assert.equal(enabled(App, ...values), Math.floor(App.deadParam(type) + .5) === kind, name + ' @when');
    }
  }
}
for(const line of src.split('\n')){
  assert.ok((line.match(/@param\b/g) || []).length <= 1, 'one param per line');
  if(/^\s*uniform\b/.test(line)) assert.match(line, /^uniform\s+(?:float|vec3)\s+\w+;\s*(?:\/\/.*)?$/, 'one uniform per line');
}
for(const p of params.filter(p => p.when)){
  const fn = new Function('App', ...names, `return (${p.when});`);
  for(let type = 0; type <= 6; type++){
    assert.equal(typeof fn(App, ...params.map(q => q.name === 'uSurfType' ? type : q.value)), 'boolean');
  }
}
for(const name of ['uCellScale', 'uCrackFlare', 'uCrackWidth', 'uCrackSharp']){
  assert.equal(byName[name].when, 'Math.floor(App.deadParam(uSurfType) + 0.5) == 0');
}

function blockEnd(text, open){
  assert.equal(text[open], '{');
  let depth = 1, end = open + 1;
  while(depth && end < text.length){ if(text[end] === '{') depth++; if(text[end] === '}') depth--; end++; }
  assert.equal(depth, 0, 'balanced braces');
  return end;
}
function functionSource(text, name){
  const m = new RegExp('(?:float|vec[234]|void|mat2)\\s+' + name + '\\([^)]*\\)\\s*\\{').exec(text);
  assert.ok(m, name);
  return text.slice(m.index, blockEnd(text, text.indexOf('{', m.index)));
}
function foldIf(text, condition, takeThen){
  const key = 'if(' + condition + ')', start = text.indexOf(key);
  assert.ok(start >= 0, key);
  const open = text.indexOf('{', start), end = blockEnd(text, open);
  const next = /^\s*else\s*\{/.exec(text.slice(end));
  let finish = end, alternative = '';
  if(next){ const eo = end + next[0].lastIndexOf('{'); finish = blockEnd(text, eo); alternative = text.slice(eo+1, finish-1); }
  return text.slice(0,start) + (takeThen ? text.slice(open+1,end-1) : alternative) + text.slice(finish);
}
function replaceOnce(text, from, to){
  assert.equal(text.split(from).length, 2, 'unique source anchor: ' + from);
  return text.replace(from, to);
}

// New textures stay outside all repeated distance / normal calculations.
for(const name of ['sdGyroid', 'Transform', 'glitchP', 'GetDist', 'GetNormal', 'RayMarch']){
  assert.doesNotMatch(functionSource(src, name), /uSurfType|SurfacePattern|SurfaceMaterial|uSurfDetail|SurfBold|uCrackDepth|uFrost|uIceScatter/);
}
assert.equal((src.match(/SurfaceMaterial\(/g) || []).length, 2, 'one hit-only material call');
const loops = [...src.matchAll(/for\s*\(([^)]*)\)/g)];
assert.equal(loops.length, 1, 'no added material loops');
assert.equal(loops[0][1], 'int i=0;i<marchSteps;i++');
assert.match(src, /#define MAX_STEPS 64/);
assert.match(src, /int marchSteps = int\(min\(float\(MAX_STEPS\), float\(MAX_STEPS\) \+ iResolution\.x\*0\.0\)\);/);

// Fold only the *new* defaults plus Slot A. All original params remain symbolic,
// so parity also covers old saved presets with non-default original values.
let reduced = src;
for(const name of ['SurfacePattern', 'SurfaceMaterial', 'SurfBold']) reduced = replaceOnce(reduced, functionSource(reduced, name), '');
reduced = foldIf(reduced, 'uSurfType >= 0.5', false);
for(const name of ['uCrackAlign','uCrackDepth','uRockRough','uIceScatter','uFrost']) reduced = foldIf(reduced, name + ' != 0.0', false);
reduced = replaceOnce(reduced, 'vec3 crackP = p;', '');
reduced = replaceOnce(reduced, 'sdGyroid(crackP,', 'sdGyroid(p,');
for(const name of [...Object.keys(newParams), 'uSlotIsA']) reduced = replaceOnce(reduced, 'uniform float ' + name + ';', '');
reduced = replaceOnce(reduced, ', out float hit)', ')');
reduced = replaceOnce(reduced, 'hit = 0.0;', '');
reduced = replaceOnce(reduced, 'if(abs(dS)<SURF_DIST && dO<MAX_DIST){ hit = 1.0; }', '');
reduced = replaceOnce(reduced, 'int marchSteps = int(min(float(MAX_STEPS), float(MAX_STEPS) + iResolution.x*0.0));', '');
reduced = replaceOnce(reduced, 'i<marchSteps', 'i<MAX_STEPS');
reduced = replaceOnce(reduced, 'float hit;', '');
reduced = replaceOnce(reduced, 'RayMarch(ro, rd, hit)', 'RayMarch(ro, rd)');
reduced = replaceOnce(reduced, 'bool showSky = uSlotIsAReal > 0.5;', '');
reduced = replaceOnce(reduced, 'float coverage = hit*(1.0-smoothstep(0., 7.*(uFogReach/100.0), d));', '');
reduced = replaceOnce(reduced, 'if(d<MAX_DIST && (showSky || hit > 0.5))', 'if(d<MAX_DIST)');
reduced = foldIf(reduced, 'showSky', true);
reduced = foldIf(reduced, '!showSky', false);
reduced = replaceOnce(reduced, 'fragColor = vec4(col, coverage);', 'fragColor = vec4(col, 1.0);');
assert.equal(hash(normalize(reduced)), legacyShaderHash, 'entire default Slot A shader equals b2224ed after folding only new defaults');

// Exercise the actual generated entrypoint: real alpha in the shader, opaque A
// only in the wrapper, auto black background color, no chroma/luma key.
assert.equal((processed.code.match(/uniform float uSlotIsAReal;/g) || []).length, 1);
assert.match(processed.code, /const float uSlotIsA = 0\.0;/);
assert.match(processed.code, /c\.rgb \+= uBgColor \* \(1\.0 - _bgA\);/);
assert.match(processed.code, /c\.a = \(uSlotIsAReal > 0\.5\) \? 1\.0 : _bgA;/);
assert.deepEqual(byName.uBgColor.defaultValue, [0,0,0]);
assert.doesNotMatch(src, /\buBgColor\b|@mattealpha|uniform float uSlotIsAReal/);
assert.match(src, /if\(!showSky\)\{ col \*= coverage; \}/);
assert.match(src, /fragColor = vec4\(col, coverage\);/);
assert.match(src, /if\(d<MAX_DIST && \(showSky \|\| hit > 0\.5\)\)/);

// Run the scalar ray-march source with controlled distance fields. Merely
// exhausting 64 iterations below MAX_DIST must not produce a false object.
const march = functionSource(src,'RayMarch');
const marchJS = march.slice(march.indexOf('{')+1, -1)
  .replace(/\b(?:float|int)\s+/g, 'let ').replace(/vec3 p = ro \+ rd\*dO;/, 'let p = dO;')
  .replace(/\bfloat\(/g, '(').replace(/\bint\(/g, 'Math.trunc(')
  .replace(/\bmin\(/g, 'Math.min(').replace(/\babs\(/g, 'Math.abs(')
  .replace('return dO;', 'return {d:dO,hit};');
const trace = new Function('GetDist','iResolution', 'MAX_STEPS','MAX_DIST','SURF_DIST', 'let hit; ' + marchJS);
assert.equal(trace(()=>.02,{x:1920},64,100,.001).hit, 0, 'unconverged ray has no coverage');
assert.equal(trace(()=>200,{x:1920},64,100,.001).hit, 0, 'missed ray has no coverage');
assert.equal(trace(()=>.0005,{x:1920},64,100,.001).hit, 1, 'converged ray has coverage');
assert.equal(trace(()=>-.0005,{x:1920},64,100,.001).hit, 1, 'surface seen from inside');
const smoothstep = (a,b,x) => {const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t);};
const coverageExpr = /float coverage = ([^;]+);/.exec(src)[1];
const alpha = new Function('hit','d','uFogReach','smoothstep', 'return '+coverageExpr);
for(const reach of [50,100,300]){
  const far = 7*reach/100;
  assert.equal(alpha(0,0,reach,smoothstep),0);
  assert.equal(alpha(1,0,reach,smoothstep),1, 'near white surfaces stay opaque');
  assert.equal(alpha(1,far/2,reach,smoothstep),.5);
  assert.equal(alpha(1,far,reach,smoothstep),0);
  assert.equal(alpha(1,100,reach,smoothstep),0);
}
assert.doesNotMatch(coverageExpr, /col|Tint|dif|dot|max/);
// Premultiply after grain as well: a miss remains black even with nonzero grain.
for(const color of [0,1,10,-.1]) assert.equal(Math.abs(color*alpha(0,0,100,smoothstep)),0);
assert.ok(src.indexOf('if(!showSky)') > src.indexOf('if(uGrainAmt'));
console.log('PASS: S015 46 legacy + 25 new params (incl. uSurfDetail), @when/dead zone, hit/fog alpha, automatic background wrapper, 64-step bound, full default Slot A source parity');
