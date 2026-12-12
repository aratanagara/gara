/* ================= Image (kind:'image') =================
 * images/ 傘下のフォルダを1枚ずつ全画面表示するスライドショー Slot kind。
 *   - フォルダは images/folders.json で列挙 (各フォルダの manifest.json = 画像ファイル一覧)。
 *   - Slot A/B で別々の状態 (フォルダ / 画像 / 順序 / fit) を持つ (Movie._slots と同方式)。
 *     UI (ImageMode.P) は常にアクティブスロットの状態を指す。
 *   - beat モード時は everyBeats 拍ごとに次の画像へ。C キー押下でも送り (App 側から advance)。
 *     order='single' は自動送りなし = 単一画像の固定表示 (Prev/Next で選ぶ)。
 *   - 表示は contain (全体表示・余白は透明)。
 * ==================================================================== */
/* 取り込んだ画像 / 動画のブラウザ内保存 (IndexedDB)。サーバーへは上げない。
 *   画像 = 'gara.images' / 'folders': 1 フォルダ = 1 レコード {dir, name, single, images:[名前], blobs:[Blob], t}
 *   動画 = 'gara.videos' / 'videos': 1 本 = 1 レコード {id, name, blob, t} (id = '(drop)v<id>/<名前>'。スロットの割り当てとして state に残る)
 *   1 レコード 1 トランザクションなので、容量超過 (QuotaExceededError) なら何も書かれない。
 *   保存するのは本番 (vj.aratanagara.com) と手元の配信 (開発用) だけ = enabled()。ほかの配信 (公開版 github.io など) はセッション限り。
 *   アプリ版 (desktop/server.js) は保存先がファイル (images/drop/ ・ movies/) なのでここを通らない。 */
const MediaStore = {
  PROD_HOST: 'vj.aratanagara.com',
  VIDEO_PREFIX: '(drop)v',
  // 手元 (localhost / LAN) の配信。アプリ版の取り込みサーバーもここでだけ動く
  isLocalHost(h){
    return h === 'localhost' || h === '::1' || h === '[::1]' || /\.local$/.test(h) || /\.localhost$/.test(h)
      || /^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
  },
  // ブラウザに保存してよい配信か。localStorage 'vj.mediaPersist' = 'on' / 'off' で上書きできる (検証用)
  enabled(host){
    let o = null;
    try{ o = localStorage.getItem('vj.mediaPersist'); }catch(e){}
    if(o === 'on') return true;
    if(o === 'off') return false;
    const h = host == null ? location.hostname : host;
    return h === this.PROD_HOST || this.isLocalHost(h);
  },
  isDropVideo(url){ return typeof url === 'string' && url.startsWith(this.VIDEO_PREFIX); },
  _store(dbName, storeName, keyPath){
    return {
      _db: null,
      open(){
        return this._db || (this._db = new Promise((res, rej)=>{
          if(typeof indexedDB === 'undefined'){ rej(new Error('IndexedDB unavailable')); return; }
          let r;
          try{ r = indexedDB.open(dbName, 1); }catch(e){ rej(e); return; }
          r.onupgradeneeded = ()=>r.result.createObjectStore(storeName, {keyPath});
          r.onsuccess = ()=>res(r.result);
          r.onerror = r.onblocked = ()=>rej(r.error || new Error('IndexedDB open failed'));
        }).catch(e=>{ this._db = null; throw e; }));
      },
      async _tx(mode, fn){
        const db = await this.open();
        return new Promise((res, rej)=>{
          const tx = db.transaction(storeName, mode);
          const out = fn(tx.objectStore(storeName));
          tx.oncomplete = ()=>res(out && out.result);
          tx.onerror = tx.onabort = ()=>rej(tx.error || new Error('IndexedDB transaction failed'));
        });
      },
      all(){ return this._tx('readonly', st => st.getAll()).then(a => a || []); },
      put(rec){ return this._tx('readwrite', st => st.put(rec)); },
      remove(key){ return this._tx('readwrite', st => st.delete(key)); }
    };
  },
  // 保存失敗の理由を利用者向けの文にする
  reason(e){
    if(e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''))) return I18n.t('ブラウザの保存容量が足りません');
    return I18n.t('このブラウザでは保存できません (プライベートモードなど)');
  }
};
MediaStore.images = MediaStore._store('gara.images', 'folders', 'dir');
MediaStore.videos = MediaStore._store('gara.videos', 'videos', 'id');

const ImageMode = {
  initialized: false,
  gl: null,
  DEFAULTS: {
    folder: '',          // 選択中フォルダ dir (例 'images/photo')
    order: 'seq',        // seq | random | single (single=自動送りなしの単一画像固定)
    everyBeats: 4,       // beat モードで何拍ごとに送るか
    fit: 'contain',      // contain | cover | drone
    outside: 'clear',    // 画像の外: clear (従来) | mirror (上下左右に反転した画像を並べる)
    image: '',           // 現在の画像名 (single の復元用。送りのたび更新)
    transBeats: -1,      // 切替トランジション: -1=Trans 連動 / 0=カット / n=拍数 (startPresetTrans)
    transStyle: -1,      // 切替演出: -1=Style 連動 (App.transStyle) / 0=なし (素の Crossfade) / 1..=各演出
    rotate: 0,           // 画像の回転 (度)
    sway: 0,             // 回転の揺れ幅 (度)
    skewX: 0,            // 横の傾き (度)
    skewY: 0,            // 縦の傾き (度)
    keystone: 0,         // 台形ゆがみ (%)。+ で上が狭く / - で下が狭く
    stretch: 100,        // 横幅の比率 (%)
    mirror: 0,           // 鏡像: 0=なし / 1=左右 / 2=上下 / 3=左右+上下
    tiles: 0,            // 敷き詰め: 1 辺に足す枚数 (0=1 枚のまま)
    tileMirror: false,   // 敷き詰めを交互に裏返す
    kaleido: 0,          // 万華鏡の分割数 (0=なし)
    bulge: 0,            // 樽型 / 糸巻き型のゆがみ (%)
    twirl: 0,            // 中心のねじれ (度)
    waveAmp: 0,          // 波ゆがみの振れ幅 (%)
    waveCount: 5,        // 波ゆがみの山の数
    pixelate: 0,         // モザイクの粗さ (%)
    chroma: 0,           // 色ずれ (RGB の分離幅 %)
    chromaAngle: 0,      // 色ずれの向き (度)
    corner: 0,           // 画像の角丸 (%)
    edgeFade: 0,         // 画像の縁のぼかし (%)
    droneBase: 118,      // Drone の基本ズーム (%)
    droneDepth: 100,     // Drone の寄り引きの振れ幅 (%)
    droneDrift: 100,     // Drone の漂いの大きさ (%)
    droneAmount: 75,     // Drone モードの動きの量・速さの総量 (0 で従来どおり)
    droneEase: 70,       // Drone のポーズ間の移動のイージング (0=なめらか / 100=素早く動いて長く留まる)
    droneVar: 50,        // Drone のばらつき (区間の長さ・送りの間隔・振れ幅)
    droneEvery: 6,       // Drone モードの自動送りの平均間隔 (秒。0 = 拍 (Every Beats) で送る)
    droneTrans: 'random',// Drone の自動送りの切替演出: random | fade | slide | zoom | spin | cut | off (drone モードでは画像を自動で替えない)
    droneSync: 'drone',  // Drone のカメラを拍に合わせる: off | drone (drone モードで) | both (beat モードでもカメラを動かす)
    droneBeats: 2,       // 拍に合わせるとき、何拍ごとに次のポーズへ移るか
    fadeMs: 350          // 画像切替の内蔵クロスフェード (ms)
  },
  PDefaults: null,

  // スロット別状態
  S: { A: null, B: null },
  _mk(key){
    return {
      key: key === 'B' ? 'B' : 'A',
      P: JSON.parse(JSON.stringify(this.DEFAULTS)),
      list: [], names: [], idx: 0,
      texReady: false, nextAdvanceBeat: null, loadToken: 0,
      texA: null, texB: null, curTex: null, prevTex: null,
      curSize: [1,1], prevSize: [1,1],
      mixT: 1, fadeStart: 0,
      transKind: 0, transDir: [1, 0], fadeDurOv: null,      // Drone 自動送りの切替演出 (0=fade 1=slide 2=zoom 3=spin)
      seedCur: null, seedPrev: null, kickStart: null,
      droneLast: null, droneAcc: 0, droneGoal: 0, droneSec: 0,   // Drone の秒送り (GL.clock の経過)
      camLast: null, camAcc: 0, camLen: 3, camA: null, camB: null  // Drone カメラのポーズ補間
    };
  },
  _uiKey(){ return (typeof App !== 'undefined' && App.activeSlot === 'B') ? 'B' : 'A'; },
  _slot(key){
    key = key === 'B' ? 'B' : 'A';
    if(!this.S[key]) this.S[key] = this._mk(key);
    const st = this.S[key];
    if(this.gl && !st.texA) this._ensureTex(st);
    return st;
  },
  // UI / 状態保存はアクティブスロットの P を見る (従来の ImageMode.P 互換)
  get P(){ return this._slot(this._uiKey()).P; },

  folders: [],           // [{name, dir, count, images:[...]}] (全スロット共有)

  VS: `#version 300 es
in vec2 a_pos; out vec2 v_uv;
void main(){ v_uv = a_pos*0.5+0.5; gl_Position = vec4(a_pos,0.0,1.0); }`,
  FS: `#version 300 es
precision highp float;
in vec2 v_uv; out vec4 frag;
uniform sampler2D u_tex;      // 現在の画像
uniform sampler2D u_texPrev;  // 直前の画像 (切替クロスフェード用)
uniform vec2 u_viewSize;
uniform vec2 u_imgSize;
uniform vec2 u_imgSizePrev;
uniform int  u_fit;      // 0=contain, 1=cover, 2=drone (cover ベースでゆっくり寄り引き + 浮遊パン)
uniform float u_time;    // drone 用の時間 (GL.clock = Space フリーズ/逆再生に追従)
uniform float u_seed;    // 画像ごとの位相ずらし
uniform float u_mixT;    // 0=prev .. 1=cur
uniform float u_rot;     // 回転 (rad)
uniform float u_sway;    // 回転の揺れ幅 (rad)
uniform vec2  u_skew;    // 傾き (tan)
uniform float u_key;     // 台形ゆがみ
uniform float u_stretch; // 横幅の比率
uniform int   u_mirror;  // 鏡像
uniform float u_tiles;   // 敷き詰め枚数
uniform float u_tileMirror;
uniform float u_kal;     // 万華鏡の分割数
uniform float u_bulge, u_twirl; // 樽 / ねじれ (rad)
uniform vec2  u_wave;    // 波の振れ幅 / 山の数
uniform float u_pix;     // モザイクのコマの大きさ (画面の高さ比)
uniform vec2  u_chroma;  // 色ずれの向きと幅 (uv)
uniform float u_corner, u_edgeFade;
uniform vec3  u_drone;   // 基本ズーム / 寄り引き / 漂い
uniform float u_clip;    // 1=画像の外を透明にする
uniform int   u_outside; // 画像の外: 0=従来 (透明 / 端を伸ばす) 1=上下左右に反転した画像を並べる (鏡像の繰り返し)
uniform int   u_droneMode;   // 1=drone モード (0 のとき下の Drone 拡張は一切通らない)
uniform float u_droneAmt;    // 動きの量 (0..1)
uniform float u_droneKick;   // 画像が替わった直後の押し込み (1→0)
uniform float u_seedPrev;    // 直前の画像の位相
uniform float u_camA, u_camB;// カメラのズームのポーズ (0..1)
uniform float u_camE;        // ポーズ A→B の進み (イージング済み)
uniform vec2  u_tour;        // 画像を一巡する経路の現在位置 (-1..1。1 = 余白いっぱい)
uniform int   u_transKind;   // 切替演出: 0=fade 1=slide 2=zoom 3=spin
uniform vec2  u_transDir;    // slide の方向
float g_seed = 0.0;          // 画像ごとの位相 (cur / prev で切り替える)
float g_kick = 0.0;
// drone 時だけ時間を歪めて速く・緩急をつける (量 0 / beat モードでは u_time のまま)
float droneT(){
  if(u_droneMode != 1) return u_time;
  float a = u_droneAmt;
  return u_time * (1.0 + 1.2 * a) + a * (4.0 * sin(u_time * 0.17 + g_seed) + 2.0 * sin(u_time * 0.061 + g_seed * 1.9));
}
// Fit=Drone の基本ズーム: 1 以上は cover を保つ (従来)、1 未満 (Drone Zoom が -) は引いて余白を透明にする
float droneZ(float T){
  float z = u_drone.x + (0.16 * u_drone.y) * sin(T * 0.32 + g_seed);
  return (u_drone.x >= 1.0) ? max(z, 1.0) : max(z, 0.05);
}
// xf = (拡大, 回転 rad, 移動 x, 移動 y): 画像全体を動かす追加の uv 変換 (切替演出用。単位元は (1,0,0,0))
vec4 sampleAt(sampler2D tex, vec2 imgSize, vec2 off, vec4 xf){
  vec2 uv = v_uv + off;
  float va = u_viewSize.x / max(u_viewSize.y, 1.0);
  if(xf.x != 1.0 || xf.y != 0.0 || xf.z != 0.0 || xf.w != 0.0){
    vec2 xp = (uv - 0.5 - xf.zw) * vec2(va, 1.0);
    float xc = cos(xf.y), xs = sin(xf.y);
    xp = vec2(xc * xp.x + xs * xp.y, -xs * xp.x + xc * xp.y) / xf.x;
    uv = xp / vec2(va, 1.0) + 0.5;
    if(uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  }
  uv.y = 1.0 - uv.y;     // 画像は上下反転でアップロードされるので戻す
  if(u_pix > 0.0){
    vec2 cell = vec2(u_pix / va, u_pix);
    uv = (floor(uv / cell) + 0.5) * cell;
  }
  if(u_wave.x != 0.0 || u_bulge != 0.0 || u_twirl != 0.0 || u_kal > 1.5 || u_mirror != 0
     || u_rot != 0.0 || u_sway != 0.0 || u_skew.x != 0.0 || u_skew.y != 0.0 || u_key != 0.0 || u_stretch != 1.0){
    vec2 p = (uv - 0.5) * vec2(va, 1.0);
    if(u_wave.x != 0.0){
      float k = u_wave.y * 6.2831853;
      p += u_wave.x * vec2(sin(p.y * k + u_time * 1.3), sin(p.x * k * 0.6 + u_time * 1.1 + 1.7));
    }
    if(u_mirror != 0){
      if(u_mirror == 1 || u_mirror == 3) p.x = abs(p.x);
      if(u_mirror == 2 || u_mirror == 3) p.y = abs(p.y);
    }
    if(u_kal > 1.5){
      float seg = 6.2831853 / floor(u_kal + 0.5);
      float a = atan(p.y, p.x);
      a = abs(mod(a, seg) - seg * 0.5);
      p = length(p) * vec2(cos(a), sin(a));
    }
    if(u_bulge != 0.0) p *= 1.0 + u_bulge * dot(p, p);
    if(u_twirl != 0.0){
      float tw = u_twirl * (1.0 - smoothstep(0.0, 1.0, length(p)));
      float cs = cos(tw), sn = sin(tw);
      p = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);
    }
    float ang = u_rot + u_sway * sin(u_time * 0.7 + g_seed);
    if(ang != 0.0){
      float cs = cos(ang), sn = sin(ang);
      p = vec2(cs * p.x + sn * p.y, -sn * p.x + cs * p.y);
    }
    p = vec2(p.x + p.y * u_skew.x, p.y + p.x * u_skew.y);
    if(u_key != 0.0) p.x /= 1.0 + 2.0 * u_key * p.y;
    p.x /= u_stretch;
    uv = p / vec2(va, 1.0) + 0.5;
  }
  if(u_tiles > 1.0){
    uv *= u_tiles;
    uv = (u_tileMirror > 0.5) ? 1.0 - abs(1.0 - mod(uv, 2.0)) : fract(uv);
  }
  float edgeA = 1.0;
  if(imgSize.x > 0.5 && imgSize.y > 0.5){
    float ta = imgSize.x  / max(imgSize.y,  1.0);
    vec2 s = (u_fit >= 1) ? ((va > ta) ? vec2(1.0, va/ta) : vec2(ta/va, 1.0))
                          : ((va > ta) ? vec2(ta/va, 1.0) : vec2(1.0, va/ta));
    uv = (uv - 0.5) / s + 0.5;
    float T = droneT();
    if(u_droneMode == 1 && u_droneAmt > 0.0){
      // drone カメラ: ズームはポーズ A→B へイージングで移り、パンは画像を一巡する経路 (u_tour) をたどる。傾きは付けない。
      // contain / cover / drone すべてに重ねる。cover / drone は画像の外が出ないよう、最小ズームとパンの余白を計算して抑える
      float a = u_droneAmt;
      vec2 isoK = vec2(ta, 1.0), lim = 0.5 * isoK;
      float z1 = (u_fit == 2) ? droneZ(T) : 1.0;
      vec2 H = 0.5 * isoK / s;                       // 視野の半幅 (画像の縦を 1 とした等方座標)
      float zt = (1.0 + 1.1 * a * mix(u_camA, u_camB, u_camE)) * (1.0 + 0.45 * a * g_kick) * z1;   // ズームが主役: a=1 で 1.0〜2.1 倍 (+ 切替直後の押し込み)
      if(u_fit == 1 || (u_fit == 2 && u_drone.x >= 1.0)) zt = max(zt, max(H.x / lim.x, H.y / lim.y));
      // 経路の幅: 寄りは画像の外が出ない余白いっぱい、引き (contain / Drone Zoom が -) は画像が画面からはみ出さない範囲
      vec2 Pd = u_tour * abs(lim - H / zt) * u_drone.z;
      uv = ((uv - 0.5) * isoK / zt + Pd) / isoK + 0.5;
    } else if(u_fit == 2){
      // ドローン風: ~20 秒周期でズームし、余白の範囲でリサージュに漂う (Drone Zoom が 0 以上なら cover を維持)
      float z = droneZ(T);
      vec2 m = ((u_drone.x >= 1.0) ? vec2(0.5 * (1.0 - 1.0 / z)) : abs(0.5 / (s * z) - 0.5)) * u_drone.z;   // 引きは縦横それぞれの余白
      uv = (uv - 0.5) / z + 0.5
         + m * vec2(sin(T * 0.23 + g_seed * 1.7), cos(T * 0.19 + g_seed * 2.3));
    }
    if(u_outside == 1) uv = 1.0 - abs(1.0 - mod(uv, 2.0));   // Outside = Mirror: 隣は上下左右に反転した画像
    if(u_corner > 0.0 || u_edgeFade > 0.0){
      vec2 hf = vec2(ta, 1.0) * 0.5;
      float rr = u_corner * 0.5;
      vec2 q = abs((uv - 0.5) * vec2(ta, 1.0)) - hf + rr;
      float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
      float w = max(fwidth(sd) * 0.75, 1e-5);
      edgeA = (u_edgeFade > 0.0) ? smoothstep(0.0, u_edgeFade * 0.5, -sd) : smoothstep(-w, w, -sd);
    }
  }
  if((u_fit == 0 || u_clip > 0.5 || (u_fit == 2 && u_drone.x < 1.0)) && (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0)) return vec4(0.0);   // contain の余白は透明
  vec4 c = texture(tex, clamp(uv, 0.0, 1.0));
  c *= edgeA;
  return c;
}
vec4 sampleFit(sampler2D tex, vec2 imgSize, vec4 xf){
  if(u_chroma.y == 0.0 && u_chroma.x == 0.0) return sampleAt(tex, imgSize, vec2(0.0), xf);
  vec4 c0 = sampleAt(tex, imgSize, vec2(0.0), xf);
  vec4 cr = sampleAt(tex, imgSize, u_chroma, xf);
  vec4 cb = sampleAt(tex, imgSize, -u_chroma, xf);
  return vec4(cr.r, c0.g, cb.b, max(max(cr.a, c0.a), cb.a));
}
vec4 overA(vec4 top, vec4 bot){   // straight alpha の over
  float a = top.a + bot.a * (1.0 - top.a);
  return vec4((top.rgb * top.a + bot.rgb * bot.a * (1.0 - top.a)) / max(a, 1e-5), a);
}
void main(){
  const vec4 ID = vec4(1.0, 0.0, 0.0, 0.0);
  g_seed = u_seed; g_kick = u_droneKick;
  if(u_droneMode == 1 && u_transKind != 0 && u_mixT < 0.999){
    // drone の自動送り: prev / cur を座標をずらして合成 (cur が来る側・prev が出ていく側)
    float t = clamp(u_mixT, 0.0, 1.0);
    vec4 xc = ID, xp = ID;
    if(u_transKind == 1){ xc.zw = u_transDir * (1.0 - t); xp.zw = -u_transDir * t; }
    else if(u_transKind == 2){ xc.x = 1.0 + 1.6 * (1.0 - t); xp.x = 1.0 + 1.0 * t; }
    else { xc.x = mix(0.35, 1.0, t); xc.y = (1.0 - t) * 1.5708; }
    vec4 cu = sampleFit(u_tex, u_imgSize, xc);
    g_seed = u_seedPrev; g_kick = 0.0;
    vec4 pv = sampleFit(u_texPrev, u_imgSizePrev, xp);
    if(u_transKind == 2) frag = mix(pv, cu, t);
    else {
      if(u_transKind == 3){ cu.a *= min(1.0, t * 3.0); pv.a *= 1.0 - t; }
      frag = overA(cu, pv);
    }
    return;
  }
  vec4 cur = sampleFit(u_tex, u_imgSize, ID);
  if(u_mixT >= 0.999){ frag = cur; return; }
  if(u_droneMode == 1){ g_seed = u_seedPrev; g_kick = 0.0; }
  vec4 prev = sampleFit(u_texPrev, u_imgSizePrev, ID);
  frag = mix(prev, cur, clamp(u_mixT, 0.0, 1.0));
}`,

  init(gl){
    if(this.initialized) return true;
    this.gl = gl;

    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, this.VS); gl.compileShader(vs);
    if(!__glReady(gl, vs, false)){ console.error('ImageMode vs:', gl.getShaderInfoLog(vs)); return false; }
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, this.FS); gl.compileShader(fs);
    if(!__glReady(gl, fs, false)){ console.error('ImageMode fs:', gl.getShaderInfoLog(fs)); return false; }
    this.prog = gl.createProgram();
    gl.attachShader(this.prog, vs); gl.attachShader(this.prog, fs); gl.linkProgram(this.prog);
    if(!__glReady(gl, this.prog, true)){ console.error('ImageMode link:', gl.getProgramInfoLog(this.prog)); return false; }
    this.locPos = gl.getAttribLocation(this.prog, 'a_pos');
    this.locTex = gl.getUniformLocation(this.prog, 'u_tex');
    this.locTexPrev = gl.getUniformLocation(this.prog, 'u_texPrev');
    this.locView = gl.getUniformLocation(this.prog, 'u_viewSize');
    this.locImg = gl.getUniformLocation(this.prog, 'u_imgSize');
    this.locImgPrev = gl.getUniformLocation(this.prog, 'u_imgSizePrev');
    this.locFit = gl.getUniformLocation(this.prog, 'u_fit');
    this.locTime = gl.getUniformLocation(this.prog, 'u_time');
    this.locSeed = gl.getUniformLocation(this.prog, 'u_seed');
    this.locMixT = gl.getUniformLocation(this.prog, 'u_mixT');
    this.loc = {};
    for(const n of ['u_rot', 'u_sway', 'u_skew', 'u_key', 'u_stretch', 'u_mirror', 'u_tiles', 'u_tileMirror', 'u_kal', 'u_bulge', 'u_twirl',
                    'u_wave', 'u_pix', 'u_chroma', 'u_corner', 'u_edgeFade', 'u_drone', 'u_clip', 'u_outside',
                    'u_droneMode', 'u_droneAmt', 'u_droneKick', 'u_seedPrev', 'u_camA', 'u_camB', 'u_camE', 'u_tour', 'u_transKind', 'u_transDir']) this.loc[n] = gl.getUniformLocation(this.prog, n);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    this._fadeDur = 0.35;

    this.initialized = true;
    this.loadFolderIndex();
    return true;
  },

  // ピンポン2枚: 切替時に旧画像(prevTex)→新画像(curTex)をクロスフェード (スロット別)
  _ensureTex(st){
    const gl = this.gl;
    const mkTex = ()=>{
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,0]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    st.texA = mkTex(); st.texB = mkTex();
    st.curTex = st.texA; st.prevTex = st.texB;
  },

  // images/folders.json を読む (キャッシュバスト)。force=true で再取得 (ローカル取り込み直後)
  async loadFolderIndex(force){
    if(this.folders.length && !force) return this.folders;
    if(typeof Account === 'undefined' || Account.available()) try{
      const r = await fetch('images/folders.json?t=' + Date.now(), { cache:'no-store' });
      if(r.ok){
        const d = await r.json();
        // 再取得時もセッション限りのドロップフォルダ (blob URL) は残す
        if(Array.isArray(d)) this.folders = this.folders.filter(f => f && f._urls).concat(d);
      }
    }catch(e){ console.warn('ImageMode: folders.json load failed', e); }
    await this._restoreStored();
    // 一覧より先に state 復元で P.folder が入っていたスロットへ再適用 (復元値を優先)
    for(const key of ['A', 'B']){
      const st = this.S[key];
      if(st && !st._deferredFolder && st.P.folder && !st.list.length && this._folderByDir(st.P.folder)) this.setFolder(st.P.folder, key, {noSaved:true, noTrans:true});
    }
    if(typeof UI !== 'undefined' && UI.refreshImageMode) UI.refreshImageMode();
    return this.folders;
  },

  _folderByDir(dir){ return this.folders.find(f => f.dir === dir) || null; },

  // ブラウザ内に保存するドロップフォルダ (blob URL。dir は保存した id で、スロットの割り当てとして state に残る)
  DROP_DIR: '(drop)',
  _dropId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
  _toDropFolder(dir, name, single, names, blobs){
    return {name, dir, count:names.length, images:names, _urls:blobs.map(b => URL.createObjectURL(b)), single, _blobs:blobs};
  },
  // Optional folderName keeps the selected directory's name. 保存に失敗したら「(臨時)」を付けてセッション限りで残す
  addDroppedFiles(files, asFolder, folderName){
    const list = Array.from(files || []).filter(file => file && !file.name.startsWith('.')
      && (/^image\//.test(file.type || '') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)));
    if(!list.length) return '';
    const dir = this.DROP_DIR + this._dropId();
    const base = folderName || (asFolder ? I18n.t('ドロップ') : list[0].name);
    let label = base;
    for(let n = 2; this.folders.some(f => f.name === label || f.name === label + I18n.t(' (臨時)')); n++) label = base + '-' + n;
    const names = [];
    for(const file of list){
      let name = file.name;
      const dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
      for(let n = 2; names.includes(name); n++) name = stem + '-' + n + ext;
      names.push(name);
    }
    const f = this._toDropFolder(dir, label, !asFolder, names, list);
    this.folders.unshift(f);
    this._persist(f);
    this.setFolder(f.dir);
    return f.dir;
  },

  // 保存しない配信ではセッション限り (臨時の印もエラーも出さない)。
  //   IndexedDB が無い環境は await より前に (同期で) 臨時扱いにする。続けてドロップしたときの名前の重複判定に間に合わせるため
  async _persist(f){
    if(!MediaStore.enabled()){ f._unsaved = true; return; }
    if(typeof indexedDB === 'undefined') return this._markUnsaved(f, new Error('IndexedDB unavailable'));
    try{ await MediaStore.images.put({dir:f.dir, name:f.name, single:f.single, images:f.images, blobs:f._blobs, t:Date.now()}); }
    catch(e){ this._markUnsaved(f, e); }
  },
  _markUnsaved(f, e){
    console.warn('ImageMode: 保存失敗', e);
    f._unsaved = true; f.name += I18n.t(' (臨時)');
    if(typeof toast === 'function') toast(I18n.t('保存できません (このセッション限り): ') + MediaStore.reason(e));
    if(typeof UI !== 'undefined' && UI.refreshImageMode) UI.refreshImageMode();
  },

  // 保存済みのフォルダを一覧へ戻す (1 回だけ)。読めなくても起動は止めない
  _restored: false,
  async _restoreStored(){
    if(this._restored) return;
    this._restored = true;
    if(!MediaStore.enabled()) return;
    let recs;
    try{ recs = await MediaStore.images.all(); }catch(e){ console.warn('ImageMode: 保存済みの画像を読めません', e); return; }
    recs.sort((a, b) => (a.t || 0) - (b.t || 0));
    for(const r of recs){
      if(!r || !r.dir || !Array.isArray(r.blobs) || !r.blobs.length || this._folderByDir(r.dir)) continue;
      this.folders.unshift(this._toDropFolder(r.dir, r.name, !!r.single, r.images, r.blobs));
    }
  },

  imageURL(folder, name){
    return (folder.single ? folder.dir : folder.dir + '/' + name).split('/').map(encodeURIComponent).join('/');
  },

  // Source の Clear: スロットを空にする (一覧が空のスロットは透明に描く)。保存値・フォルダの一覧には触れない
  clearSource(key){
    const st = this._slot(key || this._uiKey());
    st.loadToken++;
    st.P.folder = ''; st.P.image = '';
    st.list = []; st.names = []; st.idx = 0;
    st.texReady = false; st.nextAdvanceBeat = null;
    if(typeof UI !== 'undefined' && UI.refreshImageMode) UI.refreshImageMode();
  },

  // Clear live references only; saved presets/defaults remain compatible and untouched.
  forgetFolder(dir){
    const f = this._folderByDir(dir);
    this.folders = this.folders.filter(f => f.dir !== dir);
    for(const key of ['A', 'B']){
      const st = this.S[key];
      if(!st || st.P.folder !== dir) continue;
      st.loadToken++;
      st.P.folder = ''; st.P.image = '';
      st.list = []; st.names = []; st.idx = 0;
      st.texReady = false; st.nextAdvanceBeat = null;
    }
    if(f && f._urls) for(const url of f._urls) URL.revokeObjectURL(url);
  },

  // 保存からも消す (× ボタン)。失敗したら例外を投げる (一覧には残す)
  async deleteStored(dir){
    const f = this._folderByDir(dir);
    if(f && !f._unsaved){
      try{ await MediaStore.images.remove(dir); }catch(e){ throw new Error(MediaStore.reason(e)); }
    }
    this.forgetFolder(dir);
  },

  // フォルダ内の特定の画像を選んで表示 (ローカル取り込み直後に、取り込んだ 1 枚を出す)
  showImage(dir, name, key){
    const st = this._slot(key || this._uiKey());
    st.P.image = name || '';
    this.setFolder(dir, key);
  },

  // 見出しと欄の Save / Reset の対象 (全フォルダで 1 組 = C009 の保存値 vj.def.image。2026-11-30 にフォルダごとの保存をやめて統合)
  FOLDER_KEYS: ['order', 'everyBeats', 'fit', 'outside', 'transBeats', 'transStyle', 'rotate', 'sway', 'skewX', 'skewY', 'keystone', 'stretch', 'mirror', 'tiles', 'tileMirror', 'kaleido', 'bulge', 'twirl', 'waveAmp', 'waveCount', 'pixelate', 'chroma', 'chromaAngle', 'corner', 'edgeFade', 'droneBase', 'droneDepth', 'droneDrift', 'droneAmount', 'droneEase', 'droneVar', 'droneEvery', 'droneTrans', 'droneSync', 'droneBeats', 'fadeMs'],

  // 全フォルダ共通の値 (見出しの Save。folder / image も入る)。保存が無ければ null
  DEF_KEY: 'vj.def.image',
  savedDefault(){
    let d = null;
    try{ d = JSON.parse(localStorage.getItem(this.DEF_KEY) || 'null'); }catch(e){}
    return (d && typeof d === 'object') ? d : null;
  },
  // FOLDER_KEYS の全体の値: Default Save の値 (型が合うものだけ)、無ければ初期値
  defaultValues(){
    const d = this.savedDefault() || {}, out = {};
    for(const k of this.FOLDER_KEYS) out[k] = (d[k] !== undefined && typeof d[k] === typeof this.PDefaults[k]) ? d[k] : this.PDefaults[k];
    return out;
  },

  // フォルダを選択 → 画像 URL 配列を構築して先頭 (P.image があればその画像) を表示
  //   opts.noSaved: 保存値を当てない (プリセット/state 復元 = 復元値を優先)
  setFolder(dir, key, opts){
    const st = this._slot(key || this._uiKey());
    st._deferredFolder = false;
    const f = this._folderByDir(dir);
    if(!f){ st.P.folder = ''; st.list = []; st.names = []; return; }
    st.P.folder = dir;
    if(!(opts && opts.noSaved)){
      // どのフォルダも全体の値 (C009 の保存値)。前のフォルダの値を残さない
      const src = this.defaultValues();
      for(const k of this.FOLDER_KEYS) st.P[k] = src[k];
    }
    st.names = (f.images || []).slice();
    // single エントリ (images/ 直下の 1 枚もの) は dir 自体がファイルパス
    st.list = f._urls ? f._urls.slice() : st.names.map(name => this.imageURL(f, name));
    st.idx = 0;
    st.nextAdvanceBeat = null;
    if(st.P.image){
      const i = st.names.indexOf(st.P.image);
      if(i >= 0) st.idx = i;
    }
    if(st.P.order === 'random' && !st.P.image) st.idx = Math.floor(Math.random() * Math.max(1, st.list.length));
    this._loadCurrent(st, opts && opts.noTrans);
    if(typeof UI !== 'undefined' && UI.refreshImageMode) UI.refreshImageMode();
  },

  // プリセット/state 復元。新形式 {A:P, B:P} はスロット別に、旧形式 (単一 P) は両スロットへ適用
  applyState(d, slots){
    if(!d || typeof d !== 'object') return;
    const perSlot = (d.A || d.B) ? d : null;
    for(const key of ['A', 'B']){
      const src = perSlot ? perSlot[key] : d;
      if(!src || typeof src !== 'object') continue;
      const st = this._slot(key);
      const before = { folder: st.P.folder, image: st.P.image };
      Object.assign(st.P, JSON.parse(JSON.stringify(src)));
      // 同一フォルダ・同一画像ならリスト再構築も画像リロードもしない
      // (プリセット呼出のたびに再読込するとちらつき + トランジション二重発火になる)
      const unchanged = st.P.folder === before.folder && st.P.image === before.image && st.list.length > 0;
      // フォルダ一覧が未ロード (起動直後の state 復元) なら P を保持したままにする
      // → loadFolderIndex 完了時に再適用される
      // noSaved: 復元値を優先 / noTrans: プリセット側のトランジションに任せる (二重発火防止)
      if(!unchanged || st._deferredFolder){
        ++st.loadToken;
        st._deferredFolder = !!(st.P.folder && slots?.[key] && slots[key].kind !== 'image');
        if(st._deferredFolder || !st.P.folder){ st.list = []; st.names = []; st.idx = 0; st.blank = true; }
        else if(this._folderByDir(st.P.folder)) this.setFolder(st.P.folder, key, {noSaved:true, noTrans:true});
      }
    }
  },

  _dz(v){ return (typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v; },
  _droneAmt(st){ return Math.max(0, this._dz(st.P.droneAmount)) / 100; },
  _droneVar(st){ return Math.max(0, this._dz(st.P.droneVar)) / 100; },
  _fadeSec(st){ return (typeof st.P.fadeMs === 'number') ? Math.max(0, this._dz(st.P.fadeMs)) / 1000 : this._fadeDur; },
  // 画像ごとの位相ずらし (スロット別)
  _seedOf(st){ return (st.idx * 2.399 + (st.key === 'B' ? 1.234 : 0)) % 6.2832; },
  DRONE_TRANS: ['fade', 'slide', 'zoom', 'spin', 'cut'],
  // random は毎回選び直す (cut は低めの確率)
  _pickDroneTrans(v){
    if(this.DRONE_TRANS.includes(v)) return v;
    const w = [3, 3, 3, 3, 1];
    let r = Math.random() * 13;
    for(let i = 0; i < w.length; i++){ r -= w[i]; if(r < 0) return this.DRONE_TRANS[i]; }
    return 'fade';
  },
  // 自動送りの間隔 (秒): 平均 sec、Var で 0〜±60% 揺らぐ
  _droneInterval(sec, v){ return sec * (1 + 0.6 * v * (Math.random() * 2 - 1)); },
  // ズームのポーズ (0..1): 寄りと浅い寄りを交互に。浅い側も 0 にしないのは、一巡の経路が動ける余白を残すため。振れ幅は Var で 0=毎回最大 .. 1=0〜最大
  _camPose(k, v){
    const m = 1 - v * Math.random();
    return k % 2 ? m : 0.4 * m;
  },
  // 画像を一巡する経路: いまの位置から始まり、画像のまわりをランダムな 5 点で一周して戻る閉じた経路 (向きもランダム)。
  // 戻る点 = 始まりの点なので、次の画像の経路へ途切れずにつながる
  _tourNew(st){
    const n = 5, p0 = st.tourPos || [0, 0], dir = Math.random() < 0.5 ? -1 : 1;
    const a0 = Math.hypot(p0[0], p0[1]) > 0.05 ? Math.atan2(p0[1], p0[0]) : Math.random() * 6.2832;
    const pts = [p0];
    for(let i = 1; i < n; i++){
      const ang = a0 + dir * 6.2832 * (i - 0.5 + 0.5 * (Math.random() - 0.5)) / (n - 1), r = 0.6 + 0.4 * Math.random();   // 4 点で 45°〜315° を回る
      pts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
    }
    st.tourPts = pts; st.tourN = st.loadN;
  },
  // 閉じた Catmull-Rom (p = 0..1 で一周)
  _tourAt(pts, p){
    const n = pts.length, f = (((p % 1) + 1) % 1) * n, i = Math.floor(f), t = f - i;
    const P = k => pts[((i + k) % n + n) % n];
    const t2 = t * t, t3 = t2 * t;
    const c = (a, b, c2, d) => 0.5 * (2 * b + (c2 - a) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (3 * b - a - 3 * c2 + d) * t3);
    const A = P(-1), B = P(0), C = P(1), D = P(2);
    return [c(A[0], B[0], C[0], D[0]), c(A[1], B[1], C[1], D[1])];
  },
  // 一巡の進み (0..1): 次の切り替えまでの進み具合。切り替えが無い (single) ときは一定の周期で回る
  _tourProgress(st, amt){
    const cl = v => Math.min(1, Math.max(0, v));
    if(st.droneLast != null && st.droneGoal > 0) return cl(st.droneAcc / st.droneGoal);
    if(st.nextAdvanceBeat != null && typeof st._beat === 'number'){
      const every = Math.max(1, st.P.everyBeats | 0);
      return cl(1 - (st.nextAdvanceBeat - st._beat) / every);
    }
    const lap = 24 / (1 + amt), p = (this._clock() / lap) % 1;
    if(st.tourFree != null && p < st.tourFree) st.tourN = -1;   // 一周したら経路を引き直す
    st.tourFree = p;
    return p;
  },
  // 区間の長さ (秒): 量が大きいほど短い (2.5〜4 秒) + Var の揺らぎ
  _camLen(a, v){ return Math.max(0.8, 4 / (1 + 0.6 * a) * (1 + 0.6 * v * (Math.random() * 2 - 1))); },
  // 強いほど「素早く動いて長く留まる」。どの強さでも両端の速度は 0 (区間の境目で跳ばない)
  _ease(u, e){
    const mv = 1 - 0.55 * e, x = Math.min(1, Math.max(0, (u - (1 - mv) / 2) / mv));
    const sm = x * x * (3 - 2 * x), q = x < 0.5 ? 16 * Math.pow(x, 5) : 1 - Math.pow(-2 * x + 2, 5) / 2;
    return sm + (q - sm) * e;
  },
  // GL.clock の経過 (絶対値。Space で止まり、逆再生でも進む) でカメラの区間を進め、ポーズ A / B と進み具合を返す
  // Drone のカメラを動かすか: drone モード、または Drone Sync = both (beat モードでも)
  _camOn(st){ return typeof App !== 'undefined' && (App.beatMode === 'drone' || st.P.droneSync === 'both'); },
  _beatSync(st){ return st.P.droneSync === 'drone' || st.P.droneSync === 'both'; },
  // 拍に合わせたポーズ移動: 区間 (Drone Beats 拍) の頭で動き出し、Ease が強いほど早く着いて留まる。両端の速度は 0
  _easeHit(u, e){
    const x = Math.min(1, Math.max(0, u / (1 - 0.85 * e)));
    return x * x * x * (x * (6 * x - 15) + 10);
  },
  _camTickBeat(st, beat, e, v){
    const nb = Math.max(0.25, +st.P.droneBeats || 2), q = beat / nb, seg = Math.floor(q);
    if(st.camA == null || st.camSeg == null){ if(st.camA == null) st.camA = 0; st.camB = this._camPose(1, v); st.camK = 1; st.camSeg = seg; }
    if(seg !== st.camSeg){ st.camSeg = seg; st.camA = st.camB; st.camK++; st.camB = this._camPose(st.camK, v); }
    st.camLast = null;
    return this._easeHit(q - seg, e);
  },
  _camTick(st, clk, a, e, v){
    st.camSeg = null;
    if(st.camA == null){ st.camA = 0; st.camB = this._camPose(1, v); st.camAcc = 0; st.camLen = this._camLen(a, v); st.camK = 1; }
    if(st.camLast != null){
      st.camAcc += Math.min(Math.abs(clk - st.camLast), 1);
      let n = 0;
      while(st.camAcc >= st.camLen && n++ < 8){
        st.camAcc -= st.camLen; st.camA = st.camB; st.camK++;
        st.camB = this._camPose(st.camK, v); st.camLen = this._camLen(a, v);
      }
    }
    st.camLast = clk;
    return this._ease(Math.min(1, st.camAcc / st.camLen), e);
  },
  _clock(){ return (typeof GL !== 'undefined' && typeof GL.clock === 'number') ? GL.clock : this._now(); },

  _now(){ return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; },

  // noTrans: プリセット/state 復元からの読込 → 全画面トランジションを発火しない
  //   (プリセット側のトランジションと二重になるため。内蔵クロスフェードのみでつなぐ)
  _loadCurrent(st, noTrans, droneAuto){
    const url = st.list[st.idx];
    if(!url || !this.gl) return;
    st.P.image = st.names[st.idx] || '';
    const token = ++st.loadToken;
    // プリセット / state 復元 (noTrans) では、新しい画像が届くまで前の画像 (別のフォルダ・前回の残り) を映さない (2026-12-01 永良さん指摘: 一瞬別の画像が映る)
    if(noTrans) st.blank = true;
    const img = new Image();
    img.decoding = 'async';
    img.onload = ()=>{
      if(token !== st.loadToken || !this.initialized) return;
      const gl = this.gl;
      if(!st.texA) this._ensureTex(st);
      // 旧画像を prev に退避し、新画像を空いている方のテクスチャへアップロード → フェード開始
      const target = st.prevTex;                 // 描画に使っていない方
      st.prevTex = st.curTex; st.prevSize = st.curSize;
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      try{
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        st.curTex = target;
        st.curSize = [img.naturalWidth || 1, img.naturalHeight || 1];
        st.texReady = true;
        const drone = typeof App !== 'undefined' && App.beatMode === 'drone';
        st.seedPrev = st.seedCur; st.seedCur = this._seedOf(st); st.loadN = (st.loadN || 0) + 1;
        if(st.seedPrev == null) st.seedPrev = st.seedCur;
        st.transKind = 0; st.fadeDurOv = null;
        const wasBlank = !!st.blank; st.blank = false;
        // Transition: P.transBeats で選択 (-1=グローバル Trans 連動 / 0=カット / n=拍数指定)。
        // 拍数 > 0 なら VJ 標準の presetTrans (Style 適用)、それ以外はシェーダ内の簡易クロスフェード。
        const own = (typeof st.P.transBeats === 'number') ? st.P.transBeats : -1;
        const beats = own >= 0 ? own : ((typeof App !== 'undefined') ? (App.transBeats || 0) : 0);
        const first = !(st.prevSize[0] > 1) || wasBlank;   // 隠していた間の前の画像からはフェードしない
        if(this._camOn(st) && !first) st.kickStart = this._now();  // 切替直後のズームの押し込み
        if(droneAuto && drone && !first){
          // drone の自動送り: 拍で長さが決まる presetTrans は使わず、シェーダ内で prev / cur を合成する
          const kind = this._pickDroneTrans(st.P.droneTrans);
          if(kind === 'cut') st.mixT = 1;
          else {
            st.transKind = ['fade', 'slide', 'zoom', 'spin'].indexOf(kind);
            st.transDir = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
            st.fadeDurOv = Math.max(this._fadeSec(st), (400 + 800 * this._droneAmt(st)) / 1000);
            st.fadeStart = this._now();
            st.mixT = 0;
          }
        } else if(!first && !noTrans && beats > 0 && typeof GL !== 'undefined' && GL.startPresetTrans){
          st.mixT = 1;                                     // 内部フェードは使わない
          const style = (typeof st.P.transStyle === 'number' && st.P.transStyle >= 0) ? st.P.transStyle : ((typeof App !== 'undefined') ? (App.transStyle || 0) : 0);
          GL.startPresetTrans(beats, style);
        } else if(!first && own === 0){
          st.mixT = 1;                                     // カット: 即時切替
        } else {
          st.fadeStart = this._now();
          st.mixT = first ? 1 : 0;                         // 初回(prev 未設定)はフェードなし
        }
      }catch(e){ st.texReady = false; }
      if(typeof UI !== 'undefined' && UI.refreshImageMode) UI.refreshImageMode();
    };
    img.onerror = ()=>{};
    img.src = url;
  },

  // 次の画像へ (C キー / beat 送り / UI ボタン)。key 省略時はアクティブスロット
  advance(dir, key, auto){
    const st = this._slot(key || this._uiKey());
    const n = st.list.length;
    if(!n) return;
    if(st.P.order === 'random'){
      let i = Math.floor(Math.random() * n);
      if(n > 1 && i === st.idx) i = (i + 1) % n;
      st.idx = i;
    } else {
      st.idx = ((st.idx + (dir < 0 ? -1 : 1)) % n + n) % n;
    }
    this._loadCurrent(st, false, !!auto);
  },

  currentInfo(key){
    const st = this._slot(key || this._uiKey());
    const n = st.list.length;
    if(!n) return { n:0, idx:0, name:'' };
    return { n, idx: st.idx, name: st.names[st.idx] || '' };
  },

  // 毎フレーム (スロット描画から): beat モードなら everyBeats 拍ごとに送る。single は送りなし
  update(beat, beatMode, key){
    if(!this.initialized) return;
    const st = this._slot(key);
    st._beat = beat;                                   // Drone のカメラを拍に合わせる (render で使う)
    if(!st.list.length) return;
    if(!beatMode || st.P.order === 'single' || (beatMode === 'drone' && st.P.droneTrans === 'off')){ st.nextAdvanceBeat = null; st.droneLast = null; return; }   // single と、drone モードの Drone Switch = Off は自動送りなし
    // drone モードで Drone Every > 0: 拍ではなく GL.clock の経過秒で送る (拍の状態は戻ったときに再同期)
    const sec = beatMode === 'drone' ? Math.max(0, +st.P.droneEvery || 0) : 0;
    if(sec > 0){
      st.nextAdvanceBeat = null;
      const clk = this._clock(), v = this._droneVar(st);
      if(st.droneLast == null || st.droneSec !== sec){
        st.droneLast = clk; st.droneAcc = 0; st.droneSec = sec; st.droneGoal = this._droneInterval(sec, v);
        return;
      }
      st.droneAcc += Math.min(Math.abs(clk - st.droneLast), 1);
      st.droneLast = clk;
      // Drone Sync: 間隔が来たら、次の拍の頭で送る
      const bi = Math.floor(beat), crossed = st._droneBeatI != null && bi !== st._droneBeatI;
      st._droneBeatI = bi;
      if(st.droneAcc >= st.droneGoal && (!this._beatSync(st) || crossed)){
        st.droneAcc = 0; st.droneGoal = this._droneInterval(sec, v);
        this.advance(1, key, true);
      }
      return;
    }
    st.droneLast = null;
    const every = Math.max(1, st.P.everyBeats | 0);
    if(st.nextAdvanceBeat == null){
      st.nextAdvanceBeat = Math.ceil((beat + 0.0001) / every) * every;
      return;
    }
    if(beat >= st.nextAdvanceBeat){
      st.nextAdvanceBeat += every;
      // 拍が大きく跳んだ場合 (クロックリセット / 逆再生からの復帰等) は再同期して
      // 1 枚だけ送る。差分を毎フレーム消化すると連続送りで一周してしまう
      if(beat >= st.nextAdvanceBeat) st.nextAdvanceBeat = Math.ceil((beat + 0.0001) / every) * every;
      this.advance(1, key);
    }
  },

  render(opts){
    if(!this.initialized) return;
    const gl = this.gl, { fbo, w, h } = opts;
    const key = opts.slot === 'B' ? 'B' : 'A';
    const st = this._slot(key);
    if(st._deferredFolder && this._folderByDir(st.P.folder)) this.setFolder(st.P.folder,key,{noSaved:true,noTrans:true});
    const dz = (v)=> (typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v;
    // クロスフェード進行 (smoothstep)
    const drone = typeof App !== 'undefined' && App.beatMode === 'drone';
    if(st.mixT < 1){
      const fd = (drone && st.fadeDurOv != null) ? st.fadeDurOv : this._fadeSec(st);
      const u = fd > 0 ? (this._now() - st.fadeStart) / fd : 1;
      st.mixT = u >= 1 ? 1 : Math.max(0, u*u*(3 - 2*u));
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if(!st.list.length || st.blank){ gl.bindFramebuffer(gl.FRAMEBUFFER, null); return; }
    if(!st.texA) this._ensureTex(st);
    gl.useProgram(this.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, st.curTex);
    gl.uniform1i(this.locTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, st.prevTex);
    gl.uniform1i(this.locTexPrev, 1);
    gl.uniform2f(this.locView, w, h);
    gl.uniform2f(this.locImg, st.curSize[0], st.curSize[1]);
    gl.uniform2f(this.locImgPrev, st.prevSize[0], st.prevSize[1]);
    gl.uniform1i(this.locFit, st.P.fit === 'drone' ? 2 : (st.P.fit === 'cover' ? 1 : 0));
    gl.uniform1f(this.locTime, (typeof GL !== 'undefined' && typeof GL.clock === 'number') ? GL.clock : this._now());
    const cam = this._camOn(st);
    gl.uniform1f(this.locSeed, (cam && st.seedCur != null) ? st.seedCur : (st.idx * 2.399 + (key === 'B' ? 1.234 : 0)) % 6.2832);
    gl.uniform1f(this.locMixT, st.mixT);
    {
      const P = st.P, L = this.loc, RAD = Math.PI / 180;
      const rot = dz(P.rotate) * RAD, sway = dz(P.sway) * RAD, skx = dz(P.skewX), sky = dz(P.skewY), key = dz(P.keystone) / 100;
      const str = dz(P.stretch) / 100, mir = Math.round(dz(P.mirror)), kal = Math.round(dz(P.kaleido));
      const bul = dz(P.bulge) / 100, twi = dz(P.twirl) * RAD, wav = dz(P.waveAmp) / 100;
      gl.uniform1f(L.u_rot, rot);
      gl.uniform1f(L.u_sway, sway);
      gl.uniform2f(L.u_skew, Math.tan(skx * RAD), Math.tan(sky * RAD));
      gl.uniform1f(L.u_key, key);
      gl.uniform1f(L.u_stretch, str);
      gl.uniform1i(L.u_mirror, mir);
      gl.uniform1f(L.u_tiles, 1 + Math.round(dz(P.tiles)));
      gl.uniform1f(L.u_tileMirror, P.tileMirror ? 1 : 0);
      gl.uniform1f(L.u_kal, kal);
      gl.uniform1f(L.u_bulge, bul);
      gl.uniform1f(L.u_twirl, twi);
      gl.uniform2f(L.u_wave, wav, Math.round(dz(P.waveCount)));
      gl.uniform1f(L.u_pix, dz(P.pixelate) / 100 * 0.12);
      const ca = dz(P.chromaAngle) * RAD, cm = dz(P.chroma) / 100 * 0.05, va = w / Math.max(h, 1);
      gl.uniform2f(L.u_chroma, cm * Math.cos(ca) / va, cm * Math.sin(ca));
      gl.uniform1f(L.u_corner, dz(P.corner) / 100);
      gl.uniform1f(L.u_edgeFade, dz(P.edgeFade) / 100);
      gl.uniform3f(L.u_drone, dz(P.droneBase) / 100, dz(P.droneDepth) / 100, dz(P.droneDrift) / 100);
      gl.uniform1i(L.u_outside, P.outside === 'mirror' ? 1 : 0);
      gl.uniform1i(L.u_droneMode, cam ? 1 : 0);
      if(cam){
        const amt = this._droneAmt(st), ease = Math.max(0, dz(P.droneEase)) / 100;
        const sync = this._beatSync(st) && typeof st._beat === 'number';
        const ce = amt > 0 ? (sync ? this._camTickBeat(st, st._beat, ease, this._droneVar(st)) : this._camTick(st, this._clock(), amt, ease, this._droneVar(st))) : 0;
        const ca2 = st.camA || 0, cb2 = st.camB != null ? st.camB : ca2;
        const tp = this._tourProgress(st, amt);
        if(st.tourPts == null || st.tourN !== st.loadN) this._tourNew(st);
        st.tourPos = this._tourAt(st.tourPts, tp);
        let kick = 0;
        if(st.kickStart != null){ const x = Math.max(0, 1 - (this._now() - st.kickStart) / 1.6); kick = x * x * (3 - 2 * x); }
        if(sync){ const f = st._beat - Math.floor(st._beat); kick = Math.max(kick, 0.35 * Math.pow(1 - f, 3)); }   // 拍ごとの軽い押し込み
        gl.uniform1f(L.u_droneAmt, amt);
        gl.uniform1f(L.u_droneKick, kick);
        gl.uniform1f(L.u_seedPrev, st.seedPrev != null ? st.seedPrev : this._seedOf(st));
        gl.uniform1f(L.u_camA, ca2);
        gl.uniform1f(L.u_camB, cb2);
        gl.uniform2f(L.u_tour, st.tourPos[0], st.tourPos[1]);
        gl.uniform1f(L.u_camE, ce);
        gl.uniform1i(L.u_transKind, st.transKind | 0);
        gl.uniform2f(L.u_transDir, st.transDir[0], st.transDir[1]);
      } else {
        gl.uniform1i(L.u_transKind, 0);
        st.camLast = null; st.camSeg = null;
      }
      gl.uniform1f(L.u_clip, (rot || sway || skx || sky || key || str !== 1 || mir || kal > 1 || bul || twi || wav) ? 1 : 0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.enableVertexAttribArray(this.locPos);
    gl.vertexAttribPointer(this.locPos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
};
// PDefaults はスクリプト読込時に確定する (state 復元が init より先に走っても汚染されないように)
ImageMode.PDefaults = JSON.parse(JSON.stringify(ImageMode.DEFAULTS));
if(typeof window !== 'undefined') window.ImageMode = ImageMode;

// パネルのホバー説明とグレー表示 (UI.bindEngineHints)
ImageMode.PARAM_HELP = {
  order:'Sequential / Random は自動送り、Single は固定',
  everyBeats:'BEAT モードで何拍ごとに次の画像へ送るか',
  fit:'Contain 全体 / Cover 全面 / Drone 寄り引き',
  outside:'画像の外。Clear = 透明 (従来) / Mirror = 上下左右に反転した画像を並べる',
  transBeats:'画像切替の長さ。連動は Timing の Trans',
  transStyle:'画像切替の演出。連動は Timing の Style',
  rotate:'画像の回転 (度)。外側は透明',
  sway:'回転の揺れ幅 (度)。左右にゆっくり揺れる',
  skewX:'画像の横の傾き (度)',
  skewY:'画像の縦の傾き (度)',
  keystone:'台形ゆがみ。+ で上が狭く、- で下が狭く',
  stretch:'画像の横幅の比率 (%)',
  mirror:'中心線で折り返す鏡像',
  tiles:'敷き詰め: 1 辺に足す枚数 (0 で 1 枚)',
  tileMirror:'敷き詰めを交互に裏返す (継ぎ目がつながる)',
  kaleido:'万華鏡の分割数 (0 でなし)',
  bulge:'樽型 / 糸巻き型のゆがみ (%)',
  twirl:'中心のねじれ (度)',
  waveAmp:'波ゆがみの振れ幅 (%)',
  waveCount:'波ゆがみの山の数',
  pixelate:'モザイクの粗さ (%)',
  chroma:'色ずれ (RGB の分離幅 %)',
  chromaAngle:'色ずれの向き (度)',
  corner:'画像の角丸 (%)。外側は透明',
  edgeFade:'画像の縁のぼかし (%)。外側は透明',
  droneBase:'Drone の基本ズーム。0.0 で等倍、+ で寄り (1.0 で 1.6 倍)、- で引き (-1.0 で 0.4 倍、余白は透明)',
  droneDepth:'Drone の寄り引きの振れ幅 (%)',
  droneDrift:'Drone の漂いの大きさ (%)',
  droneAmount:'Drone モードの動き (ズーム・画像を一巡するパン) の量と速さ。0 で従来どおり',
  droneEase:'Drone のポーズ間の移動のイージング。0 でなめらか、1 で素早く動いて長く留まる',
  droneVar:'Drone のばらつき。区間の長さ・送りの間隔・振れ幅。0 で毎回同じ',
  droneEvery:'Drone モードの自動送りの平均間隔 (秒)。Beat は Every Beats の拍で送る',
  droneTrans:'Drone の自動送りで画像が替わるときの演出。Random は毎回選ぶ / Off = Drone 中は画像を自動で替えない',
  droneSync:'Drone のカメラを拍に合わせる。Drone = drone モードで / Drone+Beat = beat モードでもカメラを動かす / Off = 拍に依らない',
  droneBeats:'拍に合わせるとき、何拍ごとに次のポーズへ移るか',
  fadeMs:'画像切替の内蔵クロスフェードの長さ (ms)',
};
// Drone の項目は別ブロック (Save / Reset はその欄の項目だけ、見出しと同じ全体の保存値へ = UI.saveImageHeader(keys))
ImageMode.PARAM_GROUPS = [['Slideshow', ['everyBeats', 'order', 'transBeats', 'transStyle', 'fadeMs', 'manual']], ['Drone', ['droneBase', 'droneDepth', 'droneDrift', 'droneAmount', 'droneEase', 'droneVar', 'droneSync', 'droneBeats', 'droneEvery', 'droneTrans']]];
ImageMode.PARAM_NEEDS = {tileMirror:'tiles', waveCount:'waveAmp', chromaAngle:'chroma'};
ImageMode.paramOn = function(key){
  const P = this.P;
  if(key === 'everyBeats' && P.order === 'single') return false;
  if((key === 'droneBase' || key === 'droneDepth' || key === 'droneDrift') && P.fit !== 'drone') return false;
  if(key === 'droneAmount' || key === 'droneEase' || key === 'droneVar' || key === 'droneSync' || key === 'droneBeats'){
    if(typeof App !== 'undefined' && App.beatMode !== 'drone' && P.droneSync !== 'both' && key !== 'droneSync') return false;
    if(key === 'droneBeats' && P.droneSync === 'off') return false;
  }
  if(key === 'droneEvery' || key === 'droneTrans'){
    if(typeof App !== 'undefined' && App.beatMode !== 'drone') return false;
    if(key === 'droneEvery' && P.droneTrans === 'off') return false;
  }
  if(key === 'transStyle' && P.transBeats === 0) return false;
  if(key === 'fadeMs' && P.transBeats > 0) return false;
  return true;
};
