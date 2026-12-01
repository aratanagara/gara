'use strict';
// Source / CPU checks only. No browser, GPU, network, build or git writes.
// S097 City Maker (lscGz2): Fold (天井・左右の壁の逆さ都市) を足しても、uFold = 0 の経路は元のまま。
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
vm.runInContext((app.includes('const TonePatterns = {') ? app.slice(app.indexOf('const TonePatterns = {'), app.indexOf('};', app.indexOf('const TonePatterns = {')) + 2) + '\n' : '') +
  app.slice(app.indexOf('const ParamValues = {'), app.indexOf('const Prefs = {')) +
  app.slice(app.indexOf('const Shader = {'), app.indexOf('const Audio = {')), ctx);
vm.runInContext(read('presets.js'), ctx);
const {Shader, PRESETS} = vm.runInContext('({Shader, PRESETS})', ctx);
const preset = PRESETS.find(p => p.name === 'City Maker (lscGz2)');
assert.ok(preset);
assert.equal(JSON.parse(read('shaders/sids.json')).S097, preset.name);
const src = preset.src, processed = Shader.preprocess(src);
const params = plain(processed.params);
const byName = Object.fromEntries(params.map(p => [p.name, p]));
assert.equal(Object.keys(byName).length, params.length, 'no duplicate params');

// 元 (HEAD 前の 669033d) から取った値。既存 29 の @param 宣言・distCity の中身・color() の fold 0 経路が不変。
const legacyParamHash = '8c9b967a1eac98625554a4727c41547f2dc67cca1f6cc09b34b3555983b5e4e9';
const legacyDistHash = 'c658c19153a8151fda1c39af05160177bdb96c620deaddd2e95f973ff460c1ba';
const legacyColorHash = '1657bbb1e5de72377402f82b293ffefeee16096406dd4d954bce7e889cedb3ed';
const newParams = {
  uFold: [0, 100, 0], uFoldHeight: [40, 300, 100], uFoldWalls: [0, 100, 0],
  uFoldBend: [0, 100, 0], uFoldShift: [0, 100, 0],
};
const declared = [...src.matchAll(/^\/\/\s*@param\s+(\w+)[^\n]*/gm)];
assert.equal(declared.length, 29 + 5);
const oldLines = declared.filter(m => !newParams[m[1]]).map(m => m[0]);
assert.equal(oldLines.length, 29);
assert.equal(hash(oldLines.join('\n')), legacyParamHash, 'existing @param declarations unchanged');
for(const [name, [min, max, def]] of Object.entries(newParams)){
  const p = byName[name];
  assert.deepEqual([p.min, p.max, p.defaultValue], [min, max, def], name);
  assert.ok(max > 1, name + ' avoids tiny 0..1 range');
  assert.equal((src.match(new RegExp('uniform float ' + name + ';', 'g')) || []).length, 1, name);
  assert.ok((src.match(new RegExp('\\b' + name + '\\b', 'g')) || []).length >= 3, name + ' used');
}
for(const line of src.split('\n')){
  assert.ok((line.match(/@param\b/g) || []).length <= 1, 'one param per line');
  if(/^\s*uniform\b/.test(line)) assert.match(line, /^uniform\s+(?:float|vec3)\s+\w+;\s*(?:\/\/.*)?$/, 'one uniform per line');
}

function blockEnd(text, open){
  assert.equal(text[open], '{');
  let depth = 1, end = open + 1;
  while(depth && end < text.length){ if(text[end] === '{') depth++; if(text[end] === '}') depth--; end++; }
  assert.equal(depth, 0, 'balanced braces');
  return end;
}
function fnSource(text, header){
  const i = text.indexOf(header);
  assert.ok(i >= 0, header);
  return text.slice(i, blockEnd(text, text.indexOf('{', i)));
}

// distCity は元の dist と同じ。dist は uFold <= 0 で distCity をそのまま返す。
assert.equal(hash(normalize(fnSource(src, 'C distCity(vec3 p){').replace('distCity', 'dist'))), legacyDistHash);
assert.match(fnSource(src, 'C dist(vec3 p){'), /if\(uFold <= 0\.0\) return distCity\(p\);/);

// color(): uFold > 0 の分岐と霧を外し、else 側 (= uFold 0 の経路) を戻すと元の color() と一致する。
let color = fnSource(src, 'vec3 color(vec3 p, vec3 v){');
const startKey = '    vec3 n = vec3(0,1,0);\n    if(uFold > 0.0){';
const s0 = color.indexOf(startKey);
assert.ok(s0 >= 0);
const ifOpen = color.indexOf('{', s0 + 'vec3 n = vec3(0,1,0);'.length);
const ifEnd = blockEnd(color, ifOpen);
const elseM = /^\s*else\s*\{/.exec(color.slice(ifEnd));
assert.ok(elseM);
const elseOpen = ifEnd + elseM[0].lastIndexOf('{'), elseEnd = blockEnd(color, elseOpen);
color = color.slice(0, s0) + '    vec3 n;' + color.slice(elseOpen + 1, elseEnd - 1) + color.slice(elseEnd);
const fogLine = /\n\s*if\(uFold > 0\.0 && c\.t != -1\)\{[^\n]*\}\n/;
assert.match(color, fogLine);
color = color.replace(fogLine, '\n');
color = color.replace('vec3 n;', 'vec3 n;').replace(/vec3 n;\s*n = normal\(pos\);/, 'vec3 n = normal(pos);');
assert.equal(hash(normalize(color)), legacyColorHash, 'uFold 0 path of color() equals original');

// 新しい処理は uFold > 0 の外側の分岐にある (sampleImage / color)
const sampleImage = fnSource(src, 'vec4 sampleImage(vec2 coord){');
assert.match(sampleImage, /if\(uFold > 0\.0\)\{\s*float fa = /);
assert.match(sampleImage, /if\(uFold > 0\.0\)\{ objA \*= 1\.0 - gFog; \}/);

// 天井・壁は境界ボックスで早期に飛ばす
const dFold = fnSource(src, 'C distFold(vec3 p){');
assert.match(dFold, /if\(yc > gMaxT\)/);
assert.equal((dFold.match(/if\(wu > gMaxT\)/g) || []).length, 2);

// GLSL ES 3.0 の予約語を識別子に使わない
const reserved = ('attribute const uniform varying coherent volatile restrict readonly writeonly atomic_uint layout centroid flat smooth noperspective patch sample break continue do for while switch case default if else subroutine in out inout float int void bool true false invariant discard return mat2 mat3 mat4 vec2 vec3 vec4 ivec2 ivec3 ivec4 bvec2 bvec3 bvec4 uint uvec2 uvec3 uvec4 lowp mediump highp precision sampler2D struct common partition active asm class union enum typedef template this resource goto inline noinline public static extern external interface long short double half fixed unsigned superp input output hvec2 hvec3 hvec4 dvec2 dvec3 dvec4 fvec2 fvec3 fvec4 sampler3D filter image1D image2D image3D sizeof cast namespace using buffer shared precise').split(/\s+/);
const keep = new Set(['attribute', 'const', 'uniform', 'break', 'continue', 'for', 'if', 'else', 'float', 'int', 'void', 'bool', 'true', 'false', 'return', 'mat2', 'mat3', 'vec2', 'vec3', 'vec4', 'struct', 'in', 'out', 'inout']);
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const used = new Set(code.match(/\b[A-Za-z_]\w*\b/g));
for(const w of reserved){
  if(keep.has(w)) continue;
  assert.ok(!used.has(w), 'reserved word used: ' + w);
}

// 定数 for は元と同じ 2 本だけ (80 反復の march と 5 反復の ao)。増やさない。
const loops = [...src.matchAll(/for\s*\(([^)]*)\)/g)].map(m => m[1].replace(/\s+/g, ''));
assert.deepEqual(loops, ['floati=1.;i<6.;i++', 'inti=0;i<80;i++']);

console.log('s097-fold: ok');
