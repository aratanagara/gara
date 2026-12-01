'use strict';
/* 追加の書体 (端末にインストールされた書体 = ライセンス上リポジトリに同梱しない + Adobe Fonts の kit wvw5vyd) の共通リスト。
   書体を選べる所 (MT_FONTS を使う Ugomeki / SpaceType / Glitch Type / Chrome Type、SYM TYPE、Fude、Novel の Fluid、Type Deformer) が読む。
   - vjLocalFonts() = アプリ版 (Electron) はこの端末にあるものと kit のもの (web)。ブラウザ版は kit のもの (web) だけ (localStorage vj.localFonts = on / off で端末の書体の扱いを上書き)
   - VJ_LOCAL_FONTS = 全件 (SYM TYPE は従来どおり、無い端末でも (local) として並べて Aratana で描く)
   - web = kit にもある書体。端末の書体を先に、kit の書体をその後に並べる (游は端末に入っていれば、かな 90% の端末の書体で描く。kit の游は 90% にできない)
   - リュウミン R・游ゴシック・游明朝は、かな / カナだけ仮想ボディの 90% に縮めた別名の書体 ("VJ Ryumin R" など) を @font-face (local() + size-adjust) で作って使う。
     有無は元の書体名 (probe) で見る (別名の書体は読み込むまで字幅が変わらないため)。kit のリュウミンは L だけなので、リュウミン R は端末の書体のみ
   - かな 90% は Canvas で組む所用 (描く側が全角の送りを 1 字分に固定して等幅にする = SYM TYPE / Glitch Type)。DOM で組む所 (Type Deformer) は送りも縮んで等幅にならないので、dom (元の書体 = 100%) を使う
   1 件 = { id, name, ff (CSS の family。代わりの書体は使う側が足す), dom (DOM で組む所の family。無ければ ff), probe (有無を見る family。無ければ ff), serif, web } */
const VJ_KANA_RANGE = 'U+3041-309F,U+30A0-30FF,U+31F0-31FF,U+FF66-FF9F';
// かな 90% の別名の書体 [family, [[weight, local() の名前…]…]]
const VJ_KANA90_FACES = [
  ['VJ Ryumin R', [[400, ['RyuminPr6N-Regular', 'A-OTF Ryumin Pr6N R-KL', 'RyuminPro-Regular', 'A-OTF Ryumin Pro R-KL', 'RyuminPr6-Regular']]]],
  ['VJ Yu Gothic', [[400, ['YuGo-Medium', 'YuGothic-Medium', 'Yu Gothic Medium', 'YuGothic-Regular', 'Yu Gothic Regular']], [700, ['YuGo-Bold', 'YuGothic-Bold', 'Yu Gothic Bold']]]],
  ['VJ Yu Mincho', [[400, ['YuMin-Medium', 'YuMincho-Regular', 'Yu Mincho Regular', 'YuMincho Medium']], [700, ['YuMin-Demibold', 'YuMincho-Demibold', 'Yu Mincho Demibold']]]],
];
// 縦だけ伸ばした書体 [family, id]。ローカルの配信 (desktop/server.js の /__localfont/<id>.otf = desktop/fontstretch.js) が端末の書体から作る。
//   FFCairo = 字の上端をリュウミンの漢字の上端に揃える。本番などローカル以外の配信では読まない (元の書体へ落ちる)
const VJ_STRETCH_FACES = [['VJ FFCairo', 'ffcairo']];
const VJ_LOCAL_FONTS = [
  { id:'ryumin',      name:'リュウミン',        ff:'"VJ Ryumin R"', dom:'"A-OTF Ryumin Pr6N","A-OTF Ryumin Pro","A-OTF Ryumin Pr6","a-otf-ryumin-pr6n"', probe:'"A-OTF Ryumin Pr6N","A-OTF Ryumin Pro","A-OTF Ryumin Pr6"', serif:true },
  { id:'tsukushic',   name:'筑紫Cオールド明朝',   ff:'"FOT-TsukuCOldMin Pr6 R","FOT-筑紫Cオールド明朝 Pr6 R","FOT-TsukuCOldMin Pr6"', serif:true },
  { id:'yugo',        name:'游ゴシック',          ff:'"VJ Yu Gothic","yu-gothic-pr6n"', dom:'"YuGothic","Yu Gothic","yu-gothic-pr6n"', probe:'"YuGothic","Yu Gothic"', web:true },
  { id:'yumin',       name:'游明朝',              ff:'"VJ Yu Mincho","yu-mincho-pr6n"', dom:'"YuMincho","Yu Mincho","yu-mincho-pr6n"', probe:'"YuMincho","Yu Mincho"', serif:true, web:true },
  { id:'agaramond',   name:'Garamond',  ff:'"Adobe Garamond Pro","adobe-garamond-pro","Garamond"', serif:true, web:true },
  { id:'caslon',      name:'Caslon',    ff:'"Adobe Caslon Pro","adobe-caslon-pro","Big Caslon"', serif:true, web:true },
  { id:'futura',      name:'Futura',           ff:'"futura-pt","Futura PT"', web:true },
  { id:'ffcairo',     name:'FFCairo',             ff:'"VJ FFCairo","FFCairo"', probe:'"FFCairo"', serif:true },   // VJ FFCairo = 縦に伸ばした FFCairo (VJ_STRETCH_FACES)
  { id:'tanpearl',    name:'TAN Pearl',           ff:'"TAN - PEARL"', serif:true },
  { id:'tangrandeur', name:'TAN Grandeur',        ff:'"TAN - GRANDEUR"', serif:true },
  { id:'tanmeringue', name:'TAN Meringue',        ff:'"TAN - MERINGUE"', serif:true },
  { id:'tanwhistling',name:'TAN Whistling',       ff:'"TAN - WHISTLING"', serif:true },
];

(function(){
  if(typeof document === 'undefined') return;
  const css = [];
  for(const [fam, faces] of VJ_KANA90_FACES){
    for(const [w, names] of faces){
      const src = names.map(n=>'local("' + n + '")').join(',');
      // 後に書いた face が先に引かれるので、かな (90%) を全体の後に置く
      css.push('@font-face{font-family:"' + fam + '";font-weight:' + w + ';src:' + src + ';}');
      css.push('@font-face{font-family:"' + fam + '";font-weight:' + w + ';src:' + src + ';unicode-range:' + VJ_KANA_RANGE + ';size-adjust:90%;}');
    }
  }
  if(/^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname))
    for(const [fam, id] of VJ_STRETCH_FACES) css.push('@font-face{font-family:"' + fam + '";src:url("/__localfont/' + id + '.otf") format("opentype");}');
  const st = document.createElement('style');
  st.textContent = css.join('\n');
  (document.head || document.documentElement).appendChild(st);
})();

// この端末にある書体か: 汎用書体 2 種と字の形が変わるかで見る (document.fonts.check はローカル書体で常に true を返すため)
function vjHasFont(fam){
  const c = vjHasFont._c || (vjHasFont._c = document.createElement('canvas').getContext('2d'));
  const s = '永あアAgQ0';
  for(const g of ['monospace', 'serif']){
    c.font = '48px ' + g; const w0 = c.measureText(s).width;
    c.font = '48px ' + fam + ',' + g; if(Math.abs(c.measureText(s).width - w0) > 0.5) return true;
  }
  return false;
}

function vjLocalFonts(){
  if(vjLocalFonts._list) return vjLocalFonts._list;
  let on = /Electron/i.test(navigator.userAgent || '');
  try{ const o = localStorage.getItem('vj.localFonts'); if(o === 'on') on = true; else if(o === 'off') on = false; }catch(_){}
  const list = VJ_LOCAL_FONTS.filter(f=>f.web || (on && vjHasFont(f.probe || f.ff)));   // kit の書体は読み込み前でも並べる (無ければ使う側の代わりの書体に落ちる)
  // かな 90% の別名の書体は使う前に読み込んでおく (Canvas は読み込み前だと代わりの書体で描く)
  if(document.fonts) for(const f of list) if(f.probe && vjHasFont(f.probe)){ document.fonts.load('48px ' + f.ff, '永あア').catch(()=>{}); document.fonts.load('700 48px ' + f.ff, '永あア').catch(()=>{}); }
  return (vjLocalFonts._list = list);
}
// 元の一覧に同じ名前の書体があるものを除いた追加分 (選択肢に同じ名前を 2 つ並べない)
function vjExtraFonts(names){ const has = new Set(names); return vjLocalFonts().filter(f=>!has.has(f.name)); }
