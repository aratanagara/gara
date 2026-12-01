'use strict';
// presets/store.php の簡易静的検査 (PHP が無い環境用): 文字列・コメントを除いて {} () [] の対応を確かめる。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'presets', 'store.php'), 'utf8');
const stack = [], pairs = {')': '(', ']': '[', '}': '{'};
let line = 1;
for(let i = 0; i < src.length; i++) {
  const c = src[i], n = src[i + 1];
  if(c === '\n') { line++; continue; }
  if(c === '/' && n === '/' || c === '#') { while(i < src.length && src[i] !== '\n') i++; line++; continue; }
  if(c === '/' && n === '*') { const e = src.indexOf('*/', i + 2); assert.ok(e >= 0, 'comment not closed'); for(const ch of src.slice(i, e)) if(ch === '\n') line++; i = e + 1; continue; }
  if(c === "'" || c === '"') {
    i++;
    while(i < src.length && src[i] !== c) { if(src[i] === '\\') i++; if(src[i] === '\n') line++; i++; }
    continue;
  }
  if('([{'.includes(c)) stack.push([c, line]);
  else if(')]}'.includes(c)) { const t = stack.pop(); assert.ok(t && t[0] === pairs[c], 'unbalanced ' + c + ' at line ' + line); }
}
assert.equal(stack.length, 0, 'unclosed ' + JSON.stringify(stack));
console.log('php-balance ok');
