'use strict';
/* 本文 — 長い文章を打つ visual (Glitch Type の Source / Novel FX・Novel / SpaceType / Ugomeki / Chrome Type の Typing) が共有する本文の一覧と読み込み。
   公開版 gara にも同期する共有用。本文そのものは presets/ に置く = 公開版には同期されない (無い配信では読めず、各 visual は既定の文に落ちる)。
   キーは VJ_WORDSETS (mode/wordsets.js。公開版には同期しない) と同じ (Glitch Type のティッカーが概念語を読む)。星の王子さまの本文は wordsets.js が VJ_TEXTS に足す */
const VJ_TEXTS = (typeof Account !== 'undefined' && !Account.available()) ? {} : {
  land:{ label:'Nick Land', url:'presets/glitchtype-land.md' },
  higuchi:{ label:'Executing Init and Fini', url:'presets/glitchtype-higuchi.md' },
};
// 本文の読み込み (1 回だけ fetch して段落の配列で持つ)。get = 読み込み済みなら段落の配列 (読めなければ [])、読み込み中は null (読み込みを始める)
const VJText = {
  _cache:{}, _req:{},
  // Forms-B の独立形と形の数 (1=非接続、2=右接続、4=両接続)。順は独立/語末/語頭/語中。
  _arabicForms:{
    'ء':[0xFE80,1], 'آ':[0xFE81,2], 'أ':[0xFE83,2], 'ؤ':[0xFE85,2], 'إ':[0xFE87,2],
    'ئ':[0xFE89,4], 'ا':[0xFE8D,2], 'ب':[0xFE8F,4], 'ة':[0xFE93,2], 'ت':[0xFE95,4],
    'ث':[0xFE99,4], 'ج':[0xFE9D,4], 'ح':[0xFEA1,4], 'خ':[0xFEA5,4], 'د':[0xFEA9,2],
    'ذ':[0xFEAB,2], 'ر':[0xFEAD,2], 'ز':[0xFEAF,2], 'س':[0xFEB1,4], 'ش':[0xFEB5,4],
    'ص':[0xFEB9,4], 'ض':[0xFEBD,4], 'ط':[0xFEC1,4], 'ظ':[0xFEC5,4], 'ع':[0xFEC9,4],
    'غ':[0xFECD,4], 'ف':[0xFED1,4], 'ق':[0xFED5,4], 'ك':[0xFED9,4], 'ل':[0xFEDD,4],
    'م':[0xFEE1,4], 'ن':[0xFEE5,4], 'ه':[0xFEE9,4], 'و':[0xFEED,2], 'ى':[0xFEEF,2], 'ي':[0xFEF1,4],
  },
  // 1 字ずつ左→右へ置く visual 専用。行/文を読み込むときだけ呼び、行全体の fillText には渡さない。
  // ハラカート U+064B–0652 は除去。標準アラビア文字 + ラーム・アリフを接続形にして表示順へ。
  // 簡易 bidi: 英数字・記号の連なり (内部の空白も含む) は塊のまま移す。完全な Unicode bidi ではない。
  visualRTL(line){
    const arabic = /(?=\p{Script=Arabic})\p{Letter}/u;
    if(!arabic.test(line)) return line;
    const forms = this._arabicForms, lig = {'آ':0xFEF5, 'أ':0xFEF7, 'إ':0xFEF9, 'ا':0xFEFB};
    return line.split(/(\r\n|[\r\n])/).map(part=>{
      if(!arabic.test(part)) return part;
      const chars = Array.from(part.replace(/[\u064B-\u0652]/g, '')), units = [];
      for(let i=0;i<chars.length;i++){
        const ch = chars[i];
        if(ch === 'ل' && lig[chars[i+1]]) units.push({ch, f:[lig[chars[++i]],2]});
        else units.push({ch, f:forms[ch]});
      }
      const joinsNext = u=>u && (u.ch === 'ـ' || (u.f && u.f[1] === 4));
      const joinsPrev = u=>u && (u.ch === 'ـ' || (u.f && u.f[1] > 1));
      const runs = []; let ltr = '';
      const flush = ()=>{
        if(!ltr) return;
        // 外側の空白は RTL の区切り、LTR 内部の空白・記号はその順のまま。
        runs.push(...ltr.match(/^\s+|\S(?:[\s\S]*\S)?|\s+$/g)); ltr = '';
      };
      units.forEach((u, i)=>{
        let ch = u.ch;
        if(u.f){
          const prev = joinsNext(units[i-1]) && joinsPrev(u);
          const next = joinsNext(u) && joinsPrev(units[i+1]);
          ch = String.fromCharCode(u.f[0] + (next ? (prev ? 3 : 2) : (prev ? 1 : 0)));
        }
        if(arabic.test(ch) || /[ـ،؛؟]/.test(ch)){ flush(); runs.push(ch); }
        else ltr += ch;
      });
      flush();
      return runs.reverse().join('');
    }).join('');
  },
  options(){ return Object.keys(VJ_TEXTS).map(k=>[k, VJ_TEXTS[k].label]); },
  get(key){
    if(!VJ_TEXTS[key]) return [];
    if(this._cache[key]) return this._cache[key];
    this.load(key);
    return null;
  },
  load(key){
    if(!VJ_TEXTS[key]) return Promise.resolve([]);
    if(this._cache[key]) return Promise.resolve(this._cache[key]);
    if(!this._req[key]) this._req[key] = fetch(VJ_TEXTS[key].url + '?v=' + Date.now()).then(r=>r.ok ? r.text() : '')
      .then(t=>(this._cache[key] = this.lines(t)))
      .catch(e=>{ console.warn('[VJText] ' + key, e); return (this._cache[key] = []); });
    return this._req[key];
  },
  // 文の区切り: 句点・疑問符・感嘆符・… の後 (続く約物と閉じ括弧はその文に付ける)
  _SENT:/(?<=[。！？؟!?.…])(?![。！？؟!?.…」』）〉"»])\s*/,
  // 文の切り出しで片方だけ残った括弧 (「』など) を外す
  _brackets(s){
    for(const [o, c] of [['「', '」'], ['『', '』'], ['（', '）'], ['〈', '〉'], ['"', '"'], ['«', '»']]){
      const no = s.split(o).length - 1, nc = s.split(c).length - 1;
      if(o === c ? no % 2 : no !== nc) s = s.split(o).join('').split(c).join('');
    }
    return s.trim();
  },
  // 本文から続いた数文を抜き出す (文ごとに改行。合わせて max 字まで、少なくとも 1 文)。読み込み中・本文なしは null
  excerpt(key, max){
    const L = this.get(key);
    if(!L || !L.length) return null;
    // 書き出しの 1 文が max の 1.5 倍より長い箇所は避ける (20 回引いて無ければそのまま)
    let i0 = 0;
    for(let t=0;t<20;t++){
      i0 = Math.floor(Math.random()*L.length);
      const first = L[i0].split(VJText._SENT)[0] || '';
      if(first.length <= max*1.5) break;
    }
    const out = [];
    let n = 0;
    for(let k=0;k<L.length;k++){
      for(let s of L[(i0 + k) % L.length].split(VJText._SENT)){
        s = this._brackets(s);
        if(!s) continue;
        if(out.length && n + s.length > max) return out.join('\n');
        out.push(s); n += s.length;
      }
    }
    return out.join('\n');
  },
  // 本文を文に分け、max 字以下の文だけを並べる (Chrome Type の Typing など短い文字列を打つ visual 用)。同じ配列を返す。読み込み中は null
  sentences(key, max){
    const L = this.get(key);
    if(!L) return null;
    const ck = key + '|' + max;
    this._sent = this._sent || {};
    if(!this._sent[ck]){
      const out = [];
      for(const para of L) for(let s of para.split(VJText._SENT)){
        s = this._brackets(s.replace(/^[-–—]\s*/, ''));
        if(s.length >= 2 && s.length <= max) out.push(s);
      }
      this._sent[ck] = out;
    }
    return this._sent[ck];
  },
  // md の選択欄 (SpaceType / Ugomeki) の一覧: 既定の文 + 本文ごとに 1 件 (book)。本文の件は読むたびに別の箇所を max 字ほど抜き出す (読み込み中は既定の文)。
  //   Random と自動送りは book を引かない (選んだときだけ。選んでいる間の自動送りは同じ本文の別の箇所へ)
  mdList(builtin, max){
    const list = [{ name:'(builtin)', text:builtin }];
    for(const [k, label] of this.options()) list.push({ name:label, book:true, get text(){ return VJText.excerpt(k, max) || builtin; } });
    return list;
  },
  // Random で引く md の番号 (book を除く。直前と同じものは避ける)
  mdPick(list, last){
    const pool = list.map((s, i)=>i).filter(i=>!list[i].book);
    if(!pool.length) return 0;
    let i = pool[Math.floor(Math.random()*pool.length)];
    if(pool.length > 1 && i === last) i = pool[(pool.indexOf(i) + 1) % pool.length];
    return i;
  },
  // 文章を段落に分ける。Markdown を貼ってもよい: 見出しの # と引用の > は外し、記号だけの行は捨て、Notes / References 以降 (注) は読まない
  lines(txt){
    const out = [];
    for(let s of String(txt || '').split('\n')){
      s = s.trim();
      if(/^#{1,6}\s*(notes?|references?|bibliography|注|参考文献)\s*$/i.test(s)) break;
      s = s.replace(/^#{1,6}\s+/, '').replace(/^(>\s?)+/, '').trim();
      if(!s || s.length < 2 || /^[\W_]{1,3}$/.test(s)) continue;
      out.push(s);
    }
    return out;
  },
};
