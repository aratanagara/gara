'use strict';
// Exercise the real parser and Params builders without a browser, network or GPU.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..'), read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const html = read('index.html'), elements = new Map();
class Element {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.events = {};
    this.className = ''; this.textContent = ''; this.isConnected = true; this._html = '';
    const names = () => this.className.split(' ').filter(Boolean);
    this.classList = {
      add: (...k) => { this.className = [...new Set([...names(), ...k])].join(' '); },
      remove: (...k) => { this.className = names().filter(x => !k.includes(x)).join(' '); },
      toggle() {}, contains: k => names().includes(k), [Symbol.iterator]: () => names()[Symbol.iterator](),
    };
  }
  set innerHTML(value) { this.children = []; this._html = String(value); }
  get innerHTML() { return this._html; }
  setAttribute(k, v) { this[k] = String(v); }
  appendChild(el) { el.remove(); this.children.push(el); el.parentElement = this; return el; }
  after(el) { el.remove(); const parent = this.parentElement; parent.children.splice(parent.children.indexOf(this) + 1, 0, el); el.parentElement = parent; }
  remove() { const parent = this.parentElement; if(parent) parent.children.splice(parent.children.indexOf(this), 1); this.parentElement = null; }
  closest(selector) {
    const hit = selector.split(',').some(q => { q = q.trim(); return q.startsWith('.') && this.classList.contains(q.slice(1)); });
    return hit ? this : this.parentElement ? this.parentElement.closest(selector) : null;
  }
  addEventListener(type, fn) { (this.events[type] ||= []).push(fn); }
  dispatchEvent(event) { for(const fn of this.events[event.type] || []) fn(event); }
  querySelector(selector) {
    if(/label/.test(selector)) return this.children.find(el => el.tagName === 'LABEL');
    const all = this.querySelectorAll('*'), pkey = selector.match(/^\[data-pkey="(.+)"\]$/);
    if(pkey) return all.find(el => el.dataset.pkey === pkey[1]) || null;
    if(selector.startsWith('.')) return all.find(el => el.classList.contains(selector.slice(1))) || null;
    return null;
  }
  querySelectorAll(selector) {
    const all = this.children.flatMap(el => [el, ...el.querySelectorAll('*')]);
    if(selector === '*') return all;
    if(selector === '[data-pkey]') return all.filter(el => el.dataset.pkey);
    return [];
  }
  removeAttribute() {}
}
const side = new Element(), top = new Element(), saveButton = new Element('button');
top.className = 'section imgconstruct-mode'; saveButton.className = 'saveDefBtn'; saveButton.dataset.kind = 'imgconstruct';
top.appendChild(saveButton); side.appendChild(top);
const document = {
  documentElement: {}, body: new Element('body'), addEventListener() {}, dispatchEvent() {},
  querySelector: selector => elements.get(selector) || null,
  querySelectorAll: selector => selector === '.vj-block' ? side.children.filter(el => el.classList.contains('vj-block')) : [],
  getElementById: id => elements.get('#' + id) || null, createElement: tag => new Element(tag),
};
const ctx = vm.createContext({
  console, document, window: {addEventListener() {}, matchMedia: () => ({matches: false})},
  navigator: {language: 'ja-JP'}, matchMedia: () => ({matches: false}), performance: {now: () => 0},
  requestAnimationFrame() {}, setTimeout() {}, clearTimeout() {},
  localStorage: {getItem: () => null, setItem() {}},
  CustomEvent: class { constructor(type) { this.type = type; } },
});
vm.runInContext(read('i18n.js'), ctx, {filename: 'i18n.js'});
ctx.I18n = ctx.window.I18n;
for(const [, file] of html.matchAll(/<script src="([^"?]+)(?:\?[^\"]*)?"/g)) {
  if(file === 'presets.js' || file.startsWith('mode/') || file.startsWith('shaders/') || file === 'overlay.js' || file === 'app.js')
    vm.runInContext(read(file), ctx, {filename: file});
}
const {Shader, UI, App, GL, ImageConstruct: E} = vm.runInContext('({Shader,UI,App,GL,ImageConstruct})', ctx);
UI._initParamTip = () => {};
const fx = html.slice(html.indexOf('<h3>3D '), html.indexOf('<h3>Pattern'));
const fxHeads = [...fx.matchAll(/<h4[^>]*>(.*?)<\/h4>/g)].map(m => m[1].replace(/&amp;/g, '&'));
assert.deepEqual(fxHeads, ['Height', 'Partition', 'Relief', 'Shape', 'Copies & Field', 'Finish', 'Settings']);
assert.equal((fx.match(/<hr class="param-group-divider">/g) || []).length, 6);
assert.equal((fx.match(/<hr class="param-group-divider">\s*<h4/g) || []).length, 6);
assert.match(read('style.css'), /\.param-group-divider\{border:0;border-top:1px solid var\(--line\);/);
// Captured from 0f44b93: all 3D rows, IDs, ranges and action buttons are unchanged (Finish の行は後から足したので除く)。
//   値の行の初期表示の文字 (.val の中身) は単位の表示 (docs/PARAM_UNITS.md) で変わるので比べない
const fxRows = fx.split('\n').filter(l => !/pxFx3dFinish/.test(l)).join('\n').replace(/<h4[^>]*>Finish<\/h4>\n?/, '').replace(/^[ \t]*<hr class="param-group-divider">\r?\n/gm, '')
  .replace(/<h4[^>]*>.*?<\/h4>/g, '').replace(/^\s*$/gm, '').replace(/(<div class="val" id="\w+">)[^<]*(<\/div>)/g, '$1$2');
assert.equal(hash(fxRows), '278c83800f032c3ccb2b58e94f1eda689e42aea2986f7b48417d0d90607134df');

const imageGroups = {
  Source: ['folder', 'look', 'lookVals', 'lookAuto', 'lookEvery'],
  Layout: ['pattern', 'angleSys', 'cvSnap', 'cvMirror', 'cvAngle', 'cvSpread', 'cvOffX', 'cvOffY'],
  Projection: ['projection', 'faces', 'depth'],
  Images: ['count', 'size', 'sizeVar', 'aspect', 'aspectVar', 'contrast', 'padding', 'frame', 'fit', 'mat'],
  Hero: ['heroScale', 'heroVar'],
  Variation: ['angleVar', 'positionVar'],
  Shapes: ['shapesOn', 'shapesAmount', 'shapesDensity', 'shapesWidth', 'shapesColor', 'shapesSet', 'shapesPlace', 'shapesSize', 'shapesSnap', 'shapesAngleVar', 'shapesLayer'],
  Color: ['bg', 'paper', 'frameColor'],
  Timing: ['timing', 'noteWrite', 'noteHold'],
  Animation: ['appear', 'appearTime', 'shapesAppear', 'shapesAppearTime'],
};
const shaderGroups = {
  Motion: ['uSpeed', 'uDrift', 'uTurn', 'uMorph', 'uKick'],
  Generation: ['uRegen', 'uVary', 'uZoomIn', 'uZoomOut', 'uSeed'],
  Composition: ['uAlign', 'uCluster', 'uDensity', 'uScale', 'uGap', 'uCenterX', 'uCenterY', 'uRotate', 'uMirrorX', 'uMirrorY', 'uBarrel'],
  Layout: ['uLayout', 'uAngleSys', 'uSnap', 'uStructure', 'uLineWidth'],
  Shards: ['uShardLong', 'uShardThin', 'uTriShare', 'uShearMul', 'uCellJitter', 'uMidDens', 'uSmallDens'],
  Hero: ['uHeroSize', 'uHeroThick', 'uHeroSpread'],
  Pattern: ['uTexScale', 'uTexTurn', 'uPatternLock', 'uGrain'],
  Color: ['uGround', 'uAccentShift', 'uShardSat', 'uShardTint'],
};
function panelGroups(panel) {
  const groups = {}; let group;
  for(const child of panel.children) {
    if(child.tagName === 'H4') {
      group = child.textContent;
      assert.ok(!Object.hasOwn(groups, group), 'no duplicate heading: ' + group);
      groups[group] = [];
    }
    if(child.dataset.pkey) {
      assert.ok(group, 'row has a heading: ' + child.dataset.pkey);
      groups[group].push(child.dataset.pkey);
    }
  }
  return groups;
}
function checkDividers(panel, expected) {
  const lines = panel.children.filter(el => el.tagName === 'HR');
  assert.equal(lines.length, expected);
  for(const line of lines) {
    assert.equal(line.className, 'param-group-divider');
    assert.equal(panel.children[panel.children.indexOf(line) + 1].tagName, 'H4');
  }
}
const imagePanel = new Element(); elements.set('#imgconstructParams', imagePanel); top.appendChild(imagePanel);
const shaderPanel = new Element(); elements.set('#params', shaderPanel);
elements.set('#shaderParamsSec', new Element());
const factory = plain(E.P);
const shard = read('shaders/bg_shard_collage.frag');
const parsed = Shader.preprocess(shard).params;
// The existing depth UI injects u3DMode ahead of the 44 authored @param rows.
assert.equal(parsed[0].name, 'u3DMode'); assert.ok(!Object.hasOwn(parsed[0], 'group'));
const params = parsed.filter(p => p.name !== 'u3DMode');
assert.equal(params.length, 44);
assert.equal(new Set(params.map(p => p.name)).size, 44);
assert.deepEqual(plain(params.map(p => p.name)), Object.values(shaderGroups).flat());
for(const [group, names] of Object.entries(shaderGroups))
  assert.deepEqual(plain(params.filter(p => p.group === group).map(p => p.name)), names);
// Golden directive lines include names, ranges/defaults, @when and @desc, including bool/color.
assert.equal(hash(shard.split('\n').filter(line => /^\/\/ @param /.test(line)).sort().join('\n')),
  '28be9583087849e52a0424d0f42ec265346bd8209fcf4d5cb7e1f9457a465a36');
// Every non-directive, nonblank line is unchanged: no shader rendering code edits.
assert.equal(hash(shard.split('\n').filter(line => !/^\/\/ @(?:param|group)\b/.test(line) && line.trim()).join('\n')),
  'cca3b5156522fb9a8a5bbd5eb4973224e5e131ec1f6223685550611d91f6f7d5');
const ungrouped = Shader.preprocess(shard.replace(/^\/\/ @group .*\n/gm, '')).params.filter(p => p.name !== 'u3DMode');
assert.deepEqual(plain(params.map(({group, ...p}) => p)), plain(ungrouped));
assert.ok(ungrouped.every(p => !Object.hasOwn(p, 'group')));
for(const file of fs.readdirSync(path.join(root, 'shaders')).filter(file => file.endsWith('.frag'))) {
  const src = read('shaders/' + file);
  if(!/^\s*\/\/\s*@group\b/m.test(src))
    assert.ok(Shader.preprocess(src).params.every(p => !Object.hasOwn(p, 'group')), file + ' stays ungrouped');
}
const mixed = Shader.preprocess([
  '// @param uBefore 0..1 = 0.5',
  '  // @group Test & More  ',
  '// @param uBool bool = true @when uBefore > 0 @desc Switch',
  '// @param uInvalid bad-spec',
  '// @param uColor color = #ff0080 @desc Color @when uBool > 0.5',
  '// @group Last',
  '// @param uFloat -5..5 = 2 @desc Keep @group inline in the description',
].join('\r\n')).params;
assert.deepEqual(plain(mixed.map(p => p.group || null)), [null, 'Test & More', 'Test & More', 'Last']);
assert.equal(mixed[1].when, 'uBefore > 0'); assert.equal(mixed[2].desc, 'Color');
assert.equal(mixed[3].desc, 'Keep @group inline in the description');

App.activeSlot = 'A'; GL.slots = {A: {kind: 'shader', params}};
for(const language of ['ja', 'en', 'ja']) {
  ctx.I18n.setLanguage(language);
  for(const title of [...fxHeads, ...Object.keys(imageGroups), ...Object.keys(shaderGroups)])
    assert.equal(ctx.I18n.t(title), title, 'headings remain English in ' + language);
  UI.refreshImageConstructParams();
  // 3 ブロック: 元のブロック (Source / Layout / Projection)、見出し Images のブロック (Images〜Timing の 6 群)、見出し Animation のブロック。小見出しと横線も一緒に移る
  const blocks = side.children.filter(el => el.classList.contains('vj-block'));
  assert.equal(blocks.length, 2); assert.equal(side.children.indexOf(blocks[0]), side.children.indexOf(top) + 1); assert.equal(side.children.indexOf(blocks[1]), side.children.indexOf(top) + 2);
  const lower = blocks[0].children[1], anim = blocks[1].children[1];
  assert.match(blocks[1].children[0].innerHTML, /^Animation <span/);
  for(const action of ['save', 'reset', 'rand']) assert.match(blocks[1].children[0].innerHTML, new RegExp(action + 'DefBtn" data-kind="block:imgconstruct:Animation"'));
  assert.match(blocks[0].children[0].innerHTML, /^Images <span/);
  for(const action of ['save', 'reset', 'rand']) assert.match(blocks[0].children[0].innerHTML, new RegExp(action + 'DefBtn" data-kind="block:imgconstruct:Images"'));
  assert.deepEqual(plain(E.PARAM_GROUPS), [['Images', Object.values(imageGroups).slice(3, 9).flat()], ['Animation', imageGroups.Animation]]);
  const upperGroups = panelGroups(imagePanel), lowerGroups = panelGroups(lower), animGroups = panelGroups(anim);
  assert.deepEqual(upperGroups, Object.fromEntries(Object.entries(imageGroups).slice(0, 3)));
  assert.deepEqual(lowerGroups, Object.fromEntries(Object.entries(imageGroups).slice(3, 9)));
  assert.deepEqual(animGroups, {Animation: imageGroups.Animation});
  assert.deepEqual({...upperGroups, ...lowerGroups, ...animGroups}, imageGroups);
  checkDividers(imagePanel, 2); checkDividers(lower, 5);
  assert.equal(imagePanel.children.find(el => el.tagName === 'H4').textContent, 'Source');
  assert.equal(lower.children[0].tagName, 'H4'); assert.equal(lower.children[0].textContent, 'Images');
  assert.deepEqual(imagePanel.children.filter(el => el.tagName === 'H4').map(el => el.textContent), ['Source', 'Layout', 'Projection']);
  assert.deepEqual(lower.children.filter(el => el.tagName === 'H4').map(el => el.textContent), ['Images', 'Hero', 'Variation', 'Shapes', 'Color', 'Timing']);
  assert.equal(imagePanel.children.at(-1).className, 'help', 'load status stays with Source');
  const keys = [...imagePanel.children, ...lower.children, ...anim.children].filter(el => el.dataset.pkey).map(el => el.dataset.pkey);
  assert.equal(keys.length, 51); assert.equal(new Set(keys).size, keys.length);
  // depth3D is an engine flag without a UI row; all 51 controls are covered.
  assert.deepEqual([...keys].sort(), Object.keys(factory).filter(key => key !== 'depth3D').sort());
  assert.deepEqual(plain(E.P), factory, 'building UI does not change saved parameters');
  UI.refreshParams();
  assert.deepEqual(panelGroups(shaderPanel), shaderGroups); checkDividers(shaderPanel, 7);
  assert.equal(shaderPanel.children.filter(el => el.dataset.pkey).length, 44);
}
const snap = shaderPanel.children.find(el => el.dataset.pkey === 'uSnap');
assert.equal(shaderPanel._paramIsOn('uSnap'), true);
params.find(p => p.name === 'uLayout').value = 10;
assert.equal(shaderPanel._paramIsOn('uSnap'), false, '@when still follows the live parameter values');
assert.equal(snap.children[1].dataset.midiKey, 'A:uSnap');
assert.equal(snap.children[0].dataset.help, params.find(p => p.name === 'uSnap').desc);
GL.slots.A.params = ungrouped;
UI.refreshParams();
assert.equal(shaderPanel.children.length, 44, 'ungrouped UI is still rows only');
assert.ok(shaderPanel.children.every(el => el.className === 'par'));
// Generated common parameters precede S122 and must not acquire its first group.
const wrapped = Shader.preprocess(App._buildStandaloneBgShader({}, {func: 'bg_shard_collage'}, '', shard)).params;
assert.ok(wrapped.filter(p => !p.group).length > 0);
assert.equal(wrapped.filter(p => p.group).length, 44);
GL.slots.A.params = wrapped; UI.refreshParams(); checkDividers(shaderPanel, 8);
GL.slots.A.kind = 'imgconstruct'; UI.refreshParams();
assert.equal(elements.get('#shaderParamsSec').style.display, 'none');
assert.equal(shaderPanel.children.length, 0);
console.log('settings-groups: 3D 6 groups / Image Construct 10 groups in 3 blocks (3 + 6 + 1), 51 rows / S122 8 groups, 44 params; compatibility and UI checks passed');
