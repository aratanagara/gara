// 端末にインストールされた書体を縦だけ伸ばして配る (GET /__localfont/<id>.otf。desktop/server.js から呼ぶ)。
//   CFF の Top DICT の FontMatrix だけを書き換える (字形・字幅・GSUB / GPOS はそのまま)。書体はリポジトリに同梱しない (ライセンス) ので、
//   端末の書体フォルダから読んでその場で作る。CID 書体 (FDArray を持つもの) と TrueType 書体は扱わない。
//   FFCairo: 字の上端 (約 796/1000) をリュウミンの漢字の上端 (約 840/1000) に揃える = ベースラインを基準に縦 840/796 倍
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const STRETCH = {
  ffcairo: { re: /^ffcairo\.otf$/i, sy: 840 / 796 },
};

function fontDirs(){
  const home = os.homedir();
  if(process.platform === 'darwin') return [path.join(home, 'Library/Fonts'), '/Library/Fonts'];
  if(process.platform === 'win32') return [path.join(process.env.LOCALAPPDATA || '', 'Microsoft/Windows/Fonts'), path.join(process.env.WINDIR || 'C:/Windows', 'Fonts')];
  return [path.join(home, '.local/share/fonts'), path.join(home, '.fonts'), '/usr/share/fonts', '/usr/local/share/fonts'];
}

function findFont(re){
  for(const dir of fontDirs()){
    let names;
    try{ names = fs.readdirSync(dir); }catch(_){ continue; }
    const n = names.find(x => re.test(x));
    if(n) return path.join(dir, n);
  }
  return null;
}

// ---- CFF ----
function readIndex(b, off){
  const count = b.readUInt16BE(off);
  if(count === 0) return { start: off, end: off + 2, items: [] };
  const os_ = b[off + 2], base = off + 3 + (count + 1) * os_ - 1;
  const at = i => { let v = 0; for(let k = 0; k < os_; k++) v = v * 256 + b[off + 3 + i * os_ + k]; return v; };
  const items = [];
  for(let i = 0; i < count; i++) items.push(b.subarray(base + at(i), base + at(i + 1)));
  return { start: off, end: base + at(count), items };
}
function makeIndex(items){
  const total = items.reduce((s, x) => s + x.length, 0) + 1;
  const osz = total < 0x100 ? 1 : total < 0x10000 ? 2 : total < 0x1000000 ? 3 : 4;
  const head = Buffer.alloc(3 + (items.length + 1) * osz);
  head.writeUInt16BE(items.length, 0); head[2] = osz;
  let o = 1;
  for(let i = 0; i <= items.length; i++){
    for(let k = 0; k < osz; k++) head[3 + i * osz + k] = (o >>> (8 * (osz - 1 - k))) & 0xff;
    if(i < items.length) o += items[i].length;
  }
  return Buffer.concat([head, ...items]);
}
// DICT → [{ op ('17' / '12 7'), vals, raw (演算子までのバイト列) }]
function parseDict(d){
  const out = []; let vals = [], s = 0, i = 0;
  while(i < d.length){
    const b0 = d[i];
    if(b0 <= 21){
      const op = b0 === 12 ? '12 ' + d[i + 1] : String(b0);
      i += b0 === 12 ? 2 : 1;
      out.push({ op, vals, raw: d.subarray(s, i) }); vals = []; s = i;
    } else if(b0 === 28){ vals.push(d.readInt16BE(i + 1)); i += 3; }
    else if(b0 === 29){ vals.push(d.readInt32BE(i + 1)); i += 5; }
    else if(b0 === 30){
      let str = ''; i++;
      for(let end = false; !end; i++){
        for(const n of [d[i] >> 4, d[i] & 15]){
          if(n === 15){ end = true; break; }
          str += n < 10 ? n : n === 10 ? '.' : n === 11 ? 'E' : n === 12 ? 'E-' : n === 14 ? '-' : '';
        }
      }
      vals.push(parseFloat(str));
    }
    else if(b0 >= 32 && b0 <= 246){ vals.push(b0 - 139); i++; }
    else if(b0 >= 247 && b0 <= 250){ vals.push((b0 - 247) * 256 + d[i + 1] + 108); i += 2; }
    else if(b0 >= 251 && b0 <= 254){ vals.push(-(b0 - 251) * 256 - d[i + 1] - 108); i += 2; }
    else i++;
  }
  return out;
}
const encInt = v => { const b = Buffer.alloc(5); b[0] = 29; b.writeInt32BE(v, 1); return b; };
function encReal(v){
  const s = Number(v.toPrecision(10)).toString().toUpperCase().replace('E+', 'E');
  const nib = [];
  for(let i = 0; i < s.length; i++){
    const c = s[i];
    if(c >= '0' && c <= '9') nib.push(+c);
    else if(c === '.') nib.push(10);
    else if(c === '-') nib.push(14);
    else if(c === 'E'){ if(s[i + 1] === '-'){ nib.push(12); i++; } else nib.push(11); }
  }
  nib.push(15); if(nib.length & 1) nib.push(15);
  const b = [30];
  for(let i = 0; i < nib.length; i += 2) b.push(nib[i] << 4 | nib[i + 1]);
  return Buffer.from(b);
}
const opBytes = op => Buffer.from(op.split(' ').map(Number));

function stretchCFF(cff, sy){
  const hdr = cff[2];
  const names = readIndex(cff, hdr);
  const top = readIndex(cff, names.end);
  if(top.items.length !== 1) return null;
  const ents = parseDict(top.items[0]);
  if(ents.some(e => e.op === '12 36')) return null;   // CID 書体は扱わない
  const fm = (ents.find(e => e.op === '12 7') || { vals: [0.001, 0, 0, 0.001, 0, 0] }).vals.slice();
  fm[1] *= sy; fm[3] *= sy; fm[5] *= sy;   // y' = (b·x + d·y + f) を sy 倍
  const build = delta => {
    const parts = [];
    for(const e of ents){
      if(e.op === '12 7') continue;
      const v = e.vals;
      if(e.op === '17' || e.op === '12 37' || (e.op === '15' && v[0] > 2) || (e.op === '16' && v[0] > 1)) parts.push(encInt(v[0] + delta), opBytes(e.op));
      else if(e.op === '18') parts.push(encInt(v[0]), encInt(v[1] + delta), opBytes(e.op));
      else parts.push(e.raw);
    }
    parts.push(...fm.map(encReal), opBytes('12 7'));
    return makeIndex([Buffer.concat(parts)]);
  };
  const delta = build(0).length - (top.end - top.start);   // オフセットは 5 バイト固定で書くので、ずれの量を足しても長さは変わらない
  return Buffer.concat([cff.subarray(0, top.start), build(delta), cff.subarray(top.end)]);
}

// ---- sfnt ----
function checksum(b){ let s = 0; for(let i = 0; i < b.length; i += 4) s = (s + ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3])) >>> 0; return s; }
function pad4(b){ return b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - b.length % 4)]) : b; }

function stretchFont(buf, sy){
  const n = buf.readUInt16BE(4), recs = [];
  for(let i = 0; i < n; i++){
    const o = 12 + i * 16;
    recs.push({ tag: buf.toString('latin1', o, o + 4), data: buf.subarray(buf.readUInt32BE(o + 8), buf.readUInt32BE(o + 8) + buf.readUInt32BE(o + 12)) });
  }
  const cff = recs.find(r => r.tag === 'CFF ');
  if(!cff) return null;
  const nc = stretchCFF(cff.data, sy);
  if(!nc) return null;
  cff.data = nc;
  const head = recs.find(r => r.tag === 'head');
  if(head){ head.data = Buffer.from(head.data); head.data.writeUInt32BE(0, 8); }   // checkSumAdjustment は最後に入れ直す
  const dir = Buffer.alloc(12 + n * 16);
  buf.copy(dir, 0, 0, 12);
  let off = dir.length;
  const bodies = recs.map((r, i) => {
    const p = pad4(r.data), o = 12 + i * 16;
    dir.write(r.tag, o, 'latin1');
    dir.writeUInt32BE(checksum(p), o + 4); dir.writeUInt32BE(off, o + 8); dir.writeUInt32BE(r.data.length, o + 12);
    r.off = off; off += p.length;
    return p;
  });
  const out = Buffer.concat([dir, ...bodies]);
  if(head) out.writeUInt32BE((0xB1B0AFBA - checksum(out)) >>> 0, head.off + 8);
  return out;
}

const cache = {};
// id の書体を伸ばしたもの (Buffer)。端末に無い・扱えない書体は null
function stretchedFont(id){
  if(id in cache) return cache[id];
  const def = STRETCH[id];
  let out = null;
  if(def){
    const file = findFont(def.re);
    if(file){ try{ out = stretchFont(fs.readFileSync(file), def.sy); }catch(e){ console.log('[fontstretch]', id, e.message); } }
  }
  return (cache[id] = out);
}

module.exports = { stretchedFont };
