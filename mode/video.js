var _glULoc = (typeof globalThis !== 'undefined' && globalThis._glULoc) || (globalThis._glULoc = (gl, p, n) => { if(!p) return null; let m = p._uLocMap; if(!m) m = p._uLocMap = new Map(); let l = m.get(n); if(l === undefined){ l = gl.getUniformLocation(p, n); m.set(n, l); } return l; });
'use strict';
/* Movie engine — mp4 / webm / mov などのループ素材を全画面再生する Slot kind。
   - drag-drop もしくは <input type=file> で読み込み
   - 常にループ再生 (loop=true)
   - cover / contain / stretch のフィットモード
   - 再生レート可変, ミュート切替
   - App.userPan / App.userZoom (cursor keys, < >) に対応
*/

const Movie = {
  initialized:false, gl:null,
  prog:null, locs:null, vbo:null,
  library:[],   // [{url, name}, ...] — movies/ フォルダから自動列挙
  _fullCacheEnabled:false, // Load ON 中は復号済み要素をセッション中ずっと保持
  _elCache:{},      // slotKey|url → videoEl (デコード済み要素のキャッシュ → 再選択で即再生)
  _elCacheKeys:[],  // LRU順
  _warmVideos: new Map(),  // URL → 先読み中または先頭フレームで待機する要素
  _nextCacheId: 0,
  _blobUrlBySrc:{}, // Cache API から取り出した Blob URL (同じ動画は再利用)
  // スロット毎の状態 (tex / videoEl / src / fileName / loaded / P / _lastSubBeat)
  // 旧コードからの互換のため、デフォルトのアクセサは現アクティブスロットへ転送
  _slots:{},
  LAYOUT_DEFAULTS:Object.freeze({
    columns:1, rows:1, gapX:0, gapY:0, offsetX:0, offsetY:0,
    cellSize:100, rowShift:0, colShift:0, cellRotate:0, flipAlt:0,
    scrollX:0, scrollY:0, timeOffset:0,
  }),
  _newSlotState(){
    return {
      tex:null, videoEl:null, src:null, fileName:'', loaded:false,
      P:{
        rate:1.0,
        fit:'auto',           // 'auto' | 'cover' | 'contain' | 'stretch'
        rotate:0,             // 画面の回転 (deg)
        mirror:0,             // 折り返し: 0=なし / 1=左右 / 2=上下 / 3=両方
        tile:100,             // 敷き詰め数 (%。200 = 2×2)
        ...this.LAYOUT_DEFAULTS,
        aspect:100,           // 横の伸縮 (%)
        wave:0,               // 波打ち (%)
        waveFreq:6,           // 波の本数 (画面あたり)
        vignette:0,           // 周辺の暗さ (%)
        bars:0,               // 上下の黒帯 (%)
      },
      // 再生方向は矢印キー (App.timeDir) で制御。beat モードの拍ジャンプは常時 ON (1 beat)。
      _bShiftBeats:0, _bShiftSec:0,
      _lastSubBeat:-1,
      _lastFrameT:0,          // dt 計算用
      // 逆再生: <video> を止め、MovieReverse (WebCodecs) がデコードした区間のフレームを出す
      _dir:'forward',         // 'forward' | 'reverse'
      _rev:null,              // MovieReverse (いまの動画のもの。動画を替えたら作り直す)
      _revT:0,                // 逆再生中の時刻 (videoEl.currentTime と同じ基準)
      _revFrame:null,         // 最後に出した逆再生のフレーム {tex, w, h, t}
      _fwdSeek:false,         // 逆→順の切替で <video> を _revT へ seek 中 (終わるまで _revFrame を出し続ける)
      _lastSeekAt:0,
    };
  },
  _slot(key){
    const k = key || (typeof App !== 'undefined' ? App.activeSlot : 'A');
    if(!this._slots[k]) this._slots[k] = this._newSlotState();
    const s = this._slots[k];
    if(!s._cacheId) s._cacheId = ++this._nextCacheId;   // A/B 交換後も要素は元のスロット状態に属する
    // gl が後から有効になった場合でもテクスチャを補完生成。
    // (init 前に Movie.P 等でスロットが空生成されると tex=null のまま render で黒くなるのを防ぐ)
    if(this.gl && !s.tex){
      const gl = this.gl;
      const mk = ()=>{
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,0,0,255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        return t;
      };
      s.tex = mk();
    }
    return s;
  },
  // 旧 API 互換: 現アクティブスロットの値を取り出す getter
  get P()         { return this._slot().P; },
  get videoEl()   { return this._slot().videoEl; },
  get loaded()    { return this._slot().loaded; },
  get fileName()  { return this._slot().fileName; },
  get src()       { return this._slot().src; },
  get tex()       { return this._slot().tex; },

  VS:`
attribute vec2 a_pos;
varying vec2 v_uv;
void main(){
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0., 1.);
}`,
  FS:`
precision mediump float;
uniform sampler2D u_tex;
uniform vec2  u_viewSize;
uniform vec2  u_vidSize;
uniform int   u_fit;     // 0=cover, 1=contain, 2=stretch
uniform vec2  u_pan;     // NDC
uniform float u_zoom;
uniform float u_fx;      // 0 = 効果なし (従来の経路)
uniform vec4  u_fx1;     // x=回転(rad) y=折り返し z=敷き詰め数 w=横の伸縮
uniform vec4  u_fx2;     // x=波の振れ幅 y=波の本数 z=周辺の暗さ w=黒帯
uniform float u_time;
uniform float u_layout;      // 既定値では格子の計算を一切通らない
uniform highp vec4 u_grid;   // columns, rows, gapX, gapY (Tile 適用後の座標)
uniform highp vec4 u_cell;   // offsetX, offsetY, cellSize, cellRotate(rad)
uniform highp vec4 u_stagger; // rowShift, colShift, flipAlt, timeOffset (UV 代用)
varying vec2 v_uv;
void main(){
  vec2 uv = v_uv;
  if(u_fx > 0.5){   // 画面に対する変形 (回転 → 横の伸縮 → 波 → 折り返し → 敷き詰め)
    highp float asp = u_viewSize.x / max(u_viewSize.y, 1.0);
    highp vec2 p = uv - 0.5;
    if(u_fx1.x != 0.0){
      p.x *= asp;
      highp float c = cos(u_fx1.x), s = sin(u_fx1.x);
      p = vec2(c*p.x - s*p.y, s*p.x + c*p.y);
      p.x /= asp;
    }
    p.x /= u_fx1.w;
    if(u_fx2.x > 0.0) p += u_fx2.x * 0.06 * vec2(sin(p.y * u_fx2.y * 6.2831853 + u_time * 1.7), sin(p.x * u_fx2.y * 6.2831853 + u_time * 1.3));
    float m = u_fx1.y;
    if(m > 0.5 && m != 2.0) p.x = -abs(p.x);
    if(m > 1.5) p.y = -abs(p.y);
    if(u_fx1.z > 1.0) p = fract(p * u_fx1.z + 0.5) - 0.5;
    uv = p + 0.5;
  }
  vec2 cellView = u_viewSize;
  vec2 cellUVShift = vec2(0.0);
  if(u_layout > 0.5){
    highp vec2 count = u_grid.xy;
    highp vec2 frame = 1.0 / count - u_grid.zw;
    if(frame.x <= 0.0 || frame.y <= 0.0){ gl_FragColor = vec4(0.0); return; }
    highp vec2 q = (uv - u_cell.xy) * count;
    highp vec2 size = frame * u_cell.z;
    highp float asp = u_viewSize.x / max(u_viewSize.y, 1.0);
    highp float c = cos(u_cell.w), s = sin(u_cell.w);
    bool found = false;
    // 偶奇 4 組を独立に探す。Row / Col を同時にずらしてもセルを途中で分断しない。
    // 枠でクリップするので、大きさ 100% 超・回転でも隣の Gap を塗りつぶさない。
    for(int row = 0; row < 2; row++){
      for(int col = 0; col < 2; col++){
        highp vec2 parity = vec2(float(col), float(row));
        highp vec2 shift = vec2(float(row) * u_stagger.x, float(col) * u_stagger.y);
        highp vec2 id = 2.0 * floor((q - shift - 0.5 - parity) * 0.5 + 0.5) + parity;
        highp vec2 p = (q - id - 0.5 - shift) / count;
        if(any(greaterThan(abs(p), frame * 0.5))) continue;
        p.x *= asp;
        p = vec2(c*p.x - s*p.y, s*p.x + c*p.y);
        p.x /= asp;
        p /= size;
        if(any(greaterThan(abs(p), vec2(0.5)))) continue;
        if(u_stagger.z > 0.5 && mod(id.x + id.y, 2.0) > 0.5) p.x = -p.x;
        uv = p + 0.5;
        // 同じフレームをセルごとに違う UV で読む。再生時刻・デコーダは増やさない。
        highp float cellId = mod(id.x, count.x) + mod(id.y, count.y) * count.x;
        cellUVShift = fract(cellId * vec2(0.618034, 0.381966)) * u_stagger.w;
        found = true;
      }
    }
    if(!found){ gl_FragColor = vec4(0.0); return; }
    cellView *= size;
  }
  if(u_fit != 2 && u_vidSize.x > 0.5 && u_vidSize.y > 0.5){
    float va = u_viewSize.x / max(u_viewSize.y, 1.0);
    if(u_layout > 0.5) va = cellView.x / max(cellView.y, 0.001);
    float ta = u_vidSize.x  / max(u_vidSize.y,  1.0);
    vec2 s = vec2(1.0);
    if(u_fit == 0){
      // cover: 画面いっぱい (background-size: cover 相当)。短辺を viewport に合わせて長辺を切る
      s = (va > ta) ? vec2(1.0, va/ta) : vec2(ta/va, 1.0);
    } else {
      // contain: 全体表示 (background-size: contain 相当)。長辺を viewport に合わせて余白は黒
      s = (va > ta) ? vec2(ta/va, 1.0) : vec2(1.0, va/ta);
    }
    uv = (uv - 0.5) / s + 0.5;
  }
  // user pan/zoom
  float z = max(0.001, u_zoom);
  uv = (uv - 0.5) / z + 0.5 + u_pan * 0.5;
  // contain は余白を黒、cover/stretch はラップ
  if(u_fit == 1){
    if(uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0){
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }
  } else {
    uv = fract(uv);
  }
  if(u_layout > 0.5 && u_stagger.w > 0.0) uv = fract(uv + cellUVShift);
  vec4 col = texture2D(u_tex, uv);
  if(u_fx > 0.5){
    vec2 q = v_uv - 0.5;
    if(u_fx2.z > 0.0) col.rgb *= 1.0 - u_fx2.z * smoothstep(0.35, 1.0, length(q) * 1.4142136);
    if(u_fx2.w > 0.0 && abs(q.y) > 0.5 * (1.0 - u_fx2.w)) col.rgb = vec3(0.0);
  }
  gl_FragColor = col;
}`,

  init(gl){
    if(this.initialized) return true;
    if(!GL.movieProg) return false;
    this.gl = gl;
    this.PDefaults = JSON.parse(JSON.stringify(this.P));
    this.prog = GL.movieProg;

    this.locs = {
      pos:      gl.getAttribLocation(this.prog, 'a_pos'),
      tex:      _glULoc(gl, this.prog, 'u_tex'),
      viewSize: _glULoc(gl, this.prog, 'u_viewSize'),
      vidSize:  _glULoc(gl, this.prog, 'u_vidSize'),
      fit:      _glULoc(gl, this.prog, 'u_fit'),
      pan:      _glULoc(gl, this.prog, 'u_pan'),
      zoom:     _glULoc(gl, this.prog, 'u_zoom'),
      fx:       _glULoc(gl, this.prog, 'u_fx'),
      fx1:      _glULoc(gl, this.prog, 'u_fx1'),
      fx2:      _glULoc(gl, this.prog, 'u_fx2'),
      time:     _glULoc(gl, this.prog, 'u_time'),
      layout:   _glULoc(gl, this.prog, 'u_layout'),
      grid:     _glULoc(gl, this.prog, 'u_grid'),
      cell:     _glULoc(gl, this.prog, 'u_cell'),
      stagger:  _glULoc(gl, this.prog, 'u_stagger'),
    };
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);

    // 各スロット用の状態は _slot() で遅延生成
    this.initialized = true;
    // 旧方式 (順再生中に溜めたフレームの永続保存) の IndexedDB を消す。数百 MB〜GB 残っていることがある
    try{ if(typeof indexedDB !== 'undefined') indexedDB.deleteDatabase('vj-video-buffers'); }catch(e){}
    return true;
  },

  // 動画要素を新規生成 (設定共通)
  _makeEl(){
    const v = document.createElement('video');
    v.loop = true;
    v.muted = true;   // 常時ミュート
    v.playsInline = true;
    v.autoplay = false;   // 選択時に保存された速度で再生する
    v.crossOrigin = 'anonymous';
    v.preload = 'auto';
    return v;
  },
  _resetPlaybackState(s, resetShift=true){
    s._dir = 'forward';
    s._revT = 0;
    s._revFrame = null;
    s._fwdSeek = false;
    s._lastSubBeat = -1;
    s._lastFrameT = 0;
    s._lastUploadT = undefined;
    s._lastSeekAt = 0;
    if(resetShift){ s._bShiftBeats = 0; s._bShiftSec = 0; }
  },
  _setNativePlayback(s, rate){
    if(!s.videoEl) return;
    const n = Number(rate);
    s._ratePaused = isFinite(n) && Math.abs(n) < 0.0001;
    if(s._ratePaused){
      try{ s.videoEl.pause(); }catch(e){}
      return;
    }
    const r = Math.min(16, Math.max(0.0625, Math.abs(isFinite(n) ? n : 1)));   // Chrome は 16 超で NotSupportedError
    if(s.videoEl.playbackRate !== r) s.videoEl.playbackRate = r;
    if(s.videoEl.paused) s.videoEl.play().catch(()=>{});
  },
  // ネイティブ再生してよいか (逆再生中は自前デコードなので止める / 速度 0 は止める)
  nativePlayOk(slotKey){
    const s = this._slots[slotKey];
    return !!s && s._dir !== 'reverse' && !s._ratePaused;
  },
  // 逆再生のデコーダはいまの動画の分だけ持つ。動画を替えた・消したら捨てる
  _dropRev(s){
    if(s._rev){ s._rev.dispose(); s._rev = null; }
    s._revFrame = null;
  },
  _ensureRev(s){
    const src = s.videoEl && (s.videoEl.currentSrc || s.videoEl.src);
    if(!src || !this.gl || typeof MovieReverse === 'undefined') return null;
    if(s._rev && s._rev.mediaSrc === src) return s._rev;
    this._dropRev(s);
    // movies/ の動画は先読み (startPreload / Load) と同じ Cache Storage から読む。blob (取り込み動画・ドロップ) はそのまま
    const url = s.src;
    const local = !url || /^(blob:|data:)/.test(src) || (typeof MediaStore !== 'undefined' && MediaStore.isDropVideo(url));
    s._rev = new MovieReverse(this.gl, src, local ? ()=>fetch(src) : ()=>this.cacheRaw(url));
    return s._rev;
  },
  // どのスロットにも映っていない <video> を止める (スロットを替えても play() のまま要素キャッシュに残り、裏でデコードし続けていた)。
  // GL._resSweep から 2 秒ごとに呼ぶ。動画でなくなったスロットは逆再生のデコーダも捨てる。スロットに戻ったときは loadUrl / _setNativePlayback がまた play() する。先読み中の _warmVideos は触らない
  pauseIdle(cancelLoads = false){
    const live = new Set();
    for(const k in this._slots){
      const s = this._slots[k];
      if(s && s.videoEl && typeof GL !== 'undefined' && GL.slots[k] && GL.slots[k].kind === 'video') live.add(s.videoEl);
      else if(s){
        if(cancelLoads) s._loadReq = (s._loadReq || 0) + 1;
        if(s.videoEl && !s.videoEl.paused) s.videoEl.pause();
        if(s._rev) this._dropRev(s);
      }   // 逆再生のデコーダとフレームも捨てる (戻って ← を押せば _ensureRev が作り直す)
    }
    for(const v of Object.values(this._elCache)){
      if(v && !live.has(v) && !v.paused){ try{ v.pause(); }catch(e){} }
    }
  },
  // 要素キャッシュを上限まで間引く (現在表示中の要素は残す)
  _trimElCache(){
    const LIMIT = this._fullCacheEnabled ? Infinity : 6;
    // どのスロットからも参照中の要素は破壊しない。以前は「処理中スロット (s)」の要素しか
    // 守っておらず、もう一方のスロットで再生中の動画が追い出し時に unload されて
    // 凍結→黒転していた (プリセット/動画を切り替えているうちに動画が読まれなくなる再発バグの正体)。
    const inUse = new Set();
    for(const k in this._slots){ const el = this._slots[k] && this._slots[k].videoEl; if(el) inUse.add(el); }
    let guard = this._elCacheKeys.length;
    while(this._elCacheKeys.length > LIMIT && guard-- > 0){
      const old = this._elCacheKeys.shift();
      const ov = this._elCache[old];
      if(ov && inUse.has(ov)){ this._elCacheKeys.push(old); continue; }   // 使用中 → 最新扱いで温存
      if(ov){ try{ ov.pause(); ov.removeAttribute('src'); ov.load(); }catch(e){} }
      delete this._elCache[old];
    }
  },
  setFullCacheEnabled(on){
    this._fullCacheEnabled = !!on;
    if(!this._fullCacheEnabled){
      for(const url of this._warmVideos.keys()) this._releaseWarm(url);
      this._trimElCache();
    }
  },
  _assetUrl(url){
    url = String(url || '').replace(/(^|\/)videos\//, '$1movies/');   // 旧パス互換: videos/ → movies/
    if(typeof App !== 'undefined' && App._versionedAssetUrl) return App._versionedAssetUrl(url);
    return url;
  },
  _assetCacheName(){
    if(typeof App !== 'undefined' && App._assetCacheName) return App._assetCacheName();
    return 'vj-assets-dev';
  },
  _canUseAssetCache(){
    return !!(typeof App !== 'undefined' && App._canUseAssetCache && App._canUseAssetCache());
  },
  async cacheRaw(url){
    if(!url) return null;
    if(typeof App !== 'undefined' && App.cacheAsset) return App.cacheAsset(url);
    return fetch(this._assetUrl(url), {cache:'force-cache'});
  },
  async cacheLibrary(list, onProgress){
    const movies = Array.isArray(list) ? list : await this.scanFolder();
    const total = movies ? movies.length : 0;
    let done = 0;
    for(const item of movies || []){
      if(onProgress) onProgress(item, done, total);
      try{
        const res = await this.cacheRaw(item.url);
        if(!res || !res.ok) throw new Error(`HTTP ${res ? res.status : 0}`);
      }catch(e){
        console.warn('video raw cache failed:', item.url, e);
      }
      done++;
      if(onProgress) onProgress(item, done, total);
    }
    return done;
  },
  _videoSource(url){
    if(MediaStore.isDropVideo(url)) return MediaImport.videoSrc(url);
    const direct = this._assetUrl(url);
    if(this._blobUrlBySrc[direct]) return this._blobUrlBySrc[direct];
    if(!this._canUseAssetCache()) return direct;
    // 通常のオンライン再生は Range で始め、大きなキャッシュ全体の Blob 化を最初のフレームで待たない。
    if(!this._fullCacheEnabled && navigator.onLine !== false) return direct;
    return this._cachedObjectUrl(url).then(hit=>hit || direct);
  },
  _releaseWarm(url, take = false){
    const w = this._warmVideos.get(url);
    if(!w) return null;
    this._warmVideos.delete(url);
    w.finish();
    if(w.el && !take){
      w.el.removeAttribute('src'); w.el.load();
    }
    return w.el;
  },
  // ホバー / プリセット呼出からデコードを先に始める。選択が追い付いた場合は読み込み中の要素も引き継ぐ。
  prepareUrl(url, slotKey){
    if(!url) return;
    url = url.replace(/(^|\/)videos\//, '$1movies/');
    const slot = this._slots[slotKey || (typeof App !== 'undefined' && App.activeSlot) || 'A'];
    if(slot && this._elCache[slot._cacheId + '|' + url]) return;
    const existing = this._warmVideos.get(url);
    if(existing) return existing.ready;
    if(!this._fullCacheEnabled && this._warmVideos.size >= 2) this._releaseWarm(this._warmVideos.keys().next().value);
    const source = this._videoSource(url);
    let resolve, timer;
    const w = {source, el:null, ready:new Promise(r=>{ resolve = r; }), finish:()=>{
      clearTimeout(timer);
      if(w.el){ w.el.removeEventListener('loadeddata', loaded); w.el.removeEventListener('error', failed); }
      resolve();
    }};
    const loaded = ()=>w.finish();
    const failed = ()=>{ if(this._warmVideos.get(url) === w) this._releaseWarm(url); };
    this._warmVideos.set(url, w);
    timer = setTimeout(failed, 15000);
    const open = src=>{
      if(this._warmVideos.get(url) !== w) return;
      if(!src){ failed(); return; }
      const v = w.el = this._makeEl();
      v.addEventListener('loadeddata', loaded);
      v.addEventListener('error', failed);
      v.src = src;
      v.load();
    };
    if(typeof source === 'string') open(source);
    else Promise.resolve(source).then(open).catch(failed);
    return w.ready;
  },
  async prewarmLibrary(list, onProgress){
    const movies = Array.isArray(list) ? list : await this.scanFolder();
    let next = 0, done = 0;
    const worker = async ()=>{
      while(this._fullCacheEnabled && next < movies.length){
        const item = movies[next++];
        await this.prepareUrl(item.url);
        done++;
        if(onProgress) onProgress(item, done, movies.length);
      }
    };
    await Promise.all(Array.from({length:Math.min(2, movies.length)}, worker));
    return done;
  },
  async _cachedObjectUrl(url){
    if(!url || /^(blob:|data:|mediastream:)/.test(url)) return null;
    if(!this._canUseAssetCache()) return null;
    try{
      const reqUrl = this._assetUrl(url);
      if(this._blobUrlBySrc[reqUrl]) return this._blobUrlBySrc[reqUrl];
      const cache = await caches.open(this._assetCacheName());
      const hit = await cache.match(reqUrl);
      if(!hit) return null;
      const blob = await hit.blob();
      if(this._blobUrlBySrc[reqUrl]) return this._blobUrlBySrc[reqUrl];   // await 中に同じ動画が先に作っていたらそれを使う (二重に作らない)
      const objUrl = URL.createObjectURL(blob);
      this._blobUrlBySrc[reqUrl] = objUrl;
      return objUrl;
    }catch(e){
      return null;
    }
  },
  // 起動後アイドル時に動画を1つずつプリフェッチ(HTTPキャッシュ)→ 選択時に高速ロード・再利用
  _preloadStarted:false,
  startPreload(){
    if(typeof App !== 'undefined' && App._isLocalOrigin()) return;   // ディスク配信は Range で必要な分だけ読む
    if(this._preloadStarted) return; this._preloadStarted = true;
    this.scanFolder().then(movies=>{
      if(!movies || !movies.length) return;
      let i = 0;
      const next = ()=>{
        if(i >= movies.length) return;
        const url = movies[i++].url;
        // force-cache: 既にキャッシュにあれば再取得しない。完了/失敗どちらでも次へ。
        this.cacheRaw(url).catch(()=>{}).finally(()=>{ this._preloadCount=(this._preloadCount||0)+1; setTimeout(next, 2000); });
      };
      const kick = ()=> setTimeout(next, 500);
      if(typeof requestIdleCallback === 'function') requestIdleCallback(kick, {timeout:4000}); else kick();
    }).catch(()=>{});
  },

  async loadUrl(url, name, slotKey){
    if(!url) return;
    // 旧パス互換: videos/ → movies/ (フォルダ改名前に保存されたプリセット/状態を救済)
    url = url.replace(/(^|\/)videos\//, '$1movies/');
    const s = this._slot(slotKey);
    const req = (s._loadReq || 0) + 1;
    s._loadReq = req;
    s.src = url;
    s.fileName = name || url.split('/').pop() || '';
    let key, v, mediaSrc;
    for(;;){
      key = s._cacheId + '|' + url;
      v = this._elCache[key];
      if(v) break;   // デコード済みなら Blob / IndexedDB を開かずに切り替える
      const warm = this._warmVideos.get(url);
      if(warm && warm.el){ v = this._releaseWarm(url, true); break; }
      const source = warm ? warm.source : this._videoSource(url);
      mediaSrc = typeof source === 'string' ? source : await source;
      if(s._loadReq !== req) return;
      if(mediaSrc){
        v = this._releaseWarm(url, true);
        break;
      }
      // 別端末から来た取り込み動画は movies/ に同名の素材があれば再生する。
      const fname = url.slice(url.indexOf('/') + 1);
      const hit = MediaStore.isDropVideo(url) && (await this.scanFolder()).find(m=>m.name === fname);
      if(s._loadReq !== req) return;
      if(hit){ url = s.src = hit.url; continue; }
      console.warn('video: 取り込み動画が保存にありません', url);
      if(s.videoEl) s.videoEl.pause();
      s.videoEl = null; s.loaded = false;
      this._dropRev(s);
      return;
    }
    if(s.videoEl && s.videoEl !== v) s.videoEl.pause();
    if(!v){ v = this._makeEl(); v.src = mediaSrc; }
    else if(v.currentTime > 0){ try{ v.currentTime = 0; }catch(_){} }
    s.videoEl = v;
    this._watchLoaded(s, v);
    this._watchLoad(s, v, url, key, req);
    this._setNativePlayback(s, s.P.rate);
    const i = this._elCacheKeys.indexOf(key);
    if(i >= 0) this._elCacheKeys.splice(i, 1);
    this._elCache[key] = v; this._elCacheKeys.push(key);
    this._trimElCache();
    this._dropRev(s);
    this._resetPlaybackState(s);
  },

  // 読み込み失敗 (会場の弱い Wi-Fi など) で黒のまま沈黙しないよう、間を置いて読み直す。
  // 1 回目は端末にある動画も試し、2 回目以降はサーバーへ再要求する。
  // それでも駄目なら要素をキャッシュから外し、次の選択で新しい要素を作らせる
  _watchLoad(s, v, url, key, req){
    const delays = [1000, 3000, 8000];
    let tries = 0;
    v.onerror = ()=>{
      if(s._loadReq !== req || s.videoEl !== v) return;
      if(tries >= delays.length){
        console.warn('video load failed:', url, v.error && v.error.code);
        if(this._elCache[key] === v){ delete this._elCache[key]; const i = this._elCacheKeys.indexOf(key); if(i >= 0) this._elCacheKeys.splice(i, 1); }
        return;
      }
      const delay = delays[tries++];
      setTimeout(async ()=>{
        if(s._loadReq !== req || s.videoEl !== v) return;
        const direct = this._assetUrl(url);
        if(tries === 1 && !MediaStore.isDropVideo(url) && !this._blobUrlBySrc[direct]){
          const cached = await this._cachedObjectUrl(url);
          if(s._loadReq !== req || s.videoEl !== v) return;
          if(cached) v.src = cached;   // 回線が切れたら保存済みの動画に戻れる
        } else if(tries > 1 && !MediaStore.isDropVideo(url)){
          const blobUrl = this._blobUrlBySrc[direct];
          if(blobUrl){ try{ URL.revokeObjectURL(blobUrl); }catch(_){} delete this._blobUrlBySrc[direct]; }
          v.src = direct + (direct.includes('?') ? '&' : '?') + 'retry=' + Date.now();
        }
        try{ v.load(); }catch(_){}
        this._setNativePlayback(s, s.P.rate);
        console.warn('video load retry', tries, url);
      }, delay);
    };
  },

  // video/ フォルダから .mp4 / .webm / .mov / .m4v / .ogv を列挙
  // 1) ディレクトリリスティング → autoindex から href を抽出
  // 2) フォールバック: video/manifest.json (["a.mp4", ...] or {files:[...]})
  async scanFolder(dir){
    // 公開版に配布しない素材フォルダは探さない。取り込んだ動画は MediaImport が管理する。
    if(typeof Account !== 'undefined' && !Account.available()) return [];
    const exts = '(?:mp4|webm|mov|m4v|ogv|ogg)';
    // dir 未指定なら movies / videos / video の順で試す(素材フォルダは movies/)
    const candidates = dir ? [dir] : ['movies','videos','video'];
    for(const d of candidates){
      const list = [];
      // (1) dir/ を fetch — index.php(JSON) / autoindex(HTML) / manifest.json のどれでも対応
      try{
        const r = await fetch(d+'/', {cache:'no-cache'});
        if(r.ok){
          const text = await r.text();
          const ct = r.headers.get('Content-Type') || '';
          if(ct.includes('json') || text.trim().startsWith('[') || text.trim().startsWith('{')){
            // JSON 配列 (index.php または manifest.json 相当)
            try{
              const data = JSON.parse(text);
              const files = Array.isArray(data) ? data : (data.files || []);
              for(const f of files) list.push({url: d+'/'+f, name: f});
            }catch(e){}
          } else {
            // autoindex HTML
            const re = new RegExp('href="([^"]+\\.'+exts+')"', 'gi');
            const set = new Set();
            let m;
            while((m = re.exec(text))){
              let h = m[1];
              if(h === '../' || h.startsWith('?') || h.startsWith('#')) continue;
              const fn = h.split('?')[0].split('#')[0].split('/').pop();
              if(fn) set.add(fn);
            }
            for(const fn of [...set].sort()) list.push({url: d+'/'+fn, name: fn});
          }
        }
      }catch(e){}
      // (2) フォールバック: manifest.json
      if(list.length === 0){
        try{
          const r = await fetch(d+'/manifest.json', {cache:'no-cache'});
          if(r.ok){
            const data = await r.json();
            const files = Array.isArray(data) ? data : (data.files || []);
            for(const f of files) list.push({url: d+'/'+f, name: f});
          }
        }catch(e){}
      }
      if(list.length > 0){
        this.library = list;
        this.libraryDir = d;
        return list;
      }
    }
    this.library = [];
    this.libraryDir = null;
    return [];
  },

  // s.loaded (= 描画にアップロードしてよい) を要素の状態に合わせる。シーク中の要素は readyState が一時的に 1 へ落ち、
  // loadeddata は最初の 1 回しか来ないので、シーク中に同じ動画を読み直すと loaded が false のまま映像が止まっていた
  // (クラッシュ復帰の再読み込みで同じ動画を 2 回読むときなど)。canplay / seeked でも戻す
  _watchLoaded(s, v){
    if(s._unwatchLoaded) s._unwatchLoaded();
    s.loaded = v.readyState >= 2;
    if(s.loaded) return;
    const on = ()=>{ if(s.videoEl === v && v.readyState >= 2){ s.loaded = true; s._unwatchLoaded(); } };
    s._unwatchLoaded = ()=>{ for(const e of ['loadeddata', 'canplay', 'seeked']) v.removeEventListener(e, on); s._unwatchLoaded = null; };
    for(const e of ['loadeddata', 'canplay', 'seeked']) v.addEventListener(e, on);
  },
  // 取り込み動画を消したとき: その URL の要素を捨て、表示中のスロットを空にする
  forgetUrl(url){
    this._releaseWarm(url);
    for(const key of this._elCacheKeys.filter(k => k.slice(k.indexOf('|') + 1) === url)){
      const v = this._elCache[key];
      if(v){ try{ v.pause(); v.removeAttribute('src'); v.load(); }catch(e){} }
      delete this._elCache[key];
      this._elCacheKeys.splice(this._elCacheKeys.indexOf(key), 1);
    }
    for(const k in this._slots){
      const s = this._slots[k];
      if(!s || s.src !== url) continue;
      s._loadReq = (s._loadReq || 0) + 1;
      s.src = null; s.fileName = ''; s.videoEl = null; s.loaded = false;
      this._dropRev(s);
      this._resetPlaybackState(s);
    }
  },
  loadFile(file, slotKey){
    if(!file) return;
    const s = this._slot(slotKey);
    s._loadReq = (s._loadReq || 0) + 1;
    if(s.videoEl) s.videoEl.pause();
    if(s.src && s.src.startsWith('blob:')) URL.revokeObjectURL(s.src);
    const url = URL.createObjectURL(file);
    const v = this._makeEl();   // ドロップファイルはキャッシュせず新規要素
    v.src = url;
    s.videoEl = v;
    s.src = url;
    s.fileName = file.name || '';
    this._watchLoaded(s, v);
    this._dropRev(s);
    this._resetPlaybackState(s);
    this._setNativePlayback(s, s.P.rate);
  },

  setRate(r, slotKey){
    const s = this._slot(slotKey);
    s.P.rate = r;
    if(s._dir !== 'reverse') this._setNativePlayback(s, r);
  },
  setFit(f, slotKey){
    if(['auto','cover','contain','stretch'].indexOf(f) < 0) return;
    this._slot(slotKey).P.fit = f;
  },
  togglePlay(slotKey){
    const s = this._slot(slotKey);
    if(!s.videoEl) return;
    if(s.videoEl.paused) s.videoEl.play().catch(()=>{});
    else s.videoEl.pause();
  },

  // UI と旧プリセットの両方を扱う。deadParam は % / 度を単位変換する前に適用する。
  _layoutUniforms(P, beat=0, clock=0, beatMode='drone'){
    const dz = v => (typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : (Math.abs(v) < 0.1 ? 0 : v);
    const value = (k, lo, hi) => Math.max(lo, Math.min(hi, dz(Number.isFinite(P[k]) ? P[k] : this.LAYOUT_DEFAULTS[k])));
    const columns = Math.round(value('columns', 1, 16)), rows = Math.round(value('rows', 1, 16));
    const gapX = value('gapX', 0, 50) / 100, gapY = value('gapY', 0, 50) / 100;
    const offsetX = value('offsetX', -100, 100) / 100, offsetY = value('offsetY', -100, 100) / 100;
    const size = value('cellSize', 10, 200) / 100, rotate = value('cellRotate', -180, 180);
    const rowShift = value('rowShift', -100, 100) / 100, colShift = value('colShift', -100, 100) / 100;
    const flipAlt = Math.round(value('flipAlt', 0, 1));
    const scrollX = value('scrollX', -1, 1), scrollY = value('scrollY', -1, 1), timeOffset = value('timeOffset', 0, 1);
    const enabled = columns !== 1 || rows !== 1 || gapX !== 0 || gapY !== 0 || offsetX !== 0 || offsetY !== 0
      || size !== 1 || rotate !== 0 || rowShift !== 0 || colShift !== 0 || flipAlt !== 0 || scrollX !== 0 || scrollY !== 0 || timeOffset !== 0;
    const t = beatMode === 'beat' ? Math.floor(beat) : clock;
    const tile = Math.max(1, (Number.isFinite(P.tile) ? dz(P.tile) : 100) / 100);
    // 偶奇と UV ずらしの両方が同じになる周期へ収め、長時間再生の精度を保つ。
    const wrap = (v, n) => v % (n % 2 ? 2 : 1);
    return {
      enabled:enabled ? 1 : 0,
      grid:[columns, rows, gapX * tile, gapY * tile],
      cell:[wrap((offsetX + scrollX * t) * tile, columns), wrap((offsetY + scrollY * t) * tile, rows), size, rotate * Math.PI / 180],
      stagger:[rowShift, colShift, flipAlt, timeOffset],
    };
  },

  render({fbo, w, h, slotKey, clock}){
    if(!this.initialized) return;
    const gl = this.gl;
    const s = this._slot(slotKey);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT);

    // 逆再生中 (と、逆→順の切替で <video> が seek を終えるまで) は MovieReverse のフレームを出す
    let revTex = null;
    if((s._dir === 'reverse' || s._fwdSeek) && s._revFrame){
      revTex = s._revFrame.tex;
      s._texVw = s._revFrame.w; s._texVh = s._revFrame.h;
    } else if(s.videoEl && s.loaded && s.videoEl.readyState >= 2 && s.videoEl.videoWidth > 0){
      // テクスチャに実際に上がったフレームのサイズ (アス比計算用)。videoEl.videoWidth は新動画のメタデータ取得直後に
      // 切り替わるが、テクスチャ更新は readyState>=2 からなので、実 upload と同期して _texVw/_texVh を更新する。
      // currentTime が変わったときだけアップロード (毎フレーム同じフレームを送らない)
      const ct = s.videoEl.currentTime;
      if(s._lastUploadT !== ct){
        s._lastUploadT = ct;
        gl.bindTexture(gl.TEXTURE_2D, s.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        try{
          const vw = s.videoEl.videoWidth, vh = s.videoEl.videoHeight;
          if(vw > 0 && vh > 0 && s._texAllocW === vw && s._texAllocH === vh){
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, s.videoEl);
          } else {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.videoEl);
            s._texAllocW = vw; s._texAllocH = vh;
          }
          s._texVw = vw;
          s._texVh = vh;
        }catch(e){ /* CORS or not ready */ }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      }
    }

    gl.useProgram(this.prog);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.enableVertexAttribArray(this.locs.pos);
    gl.vertexAttribPointer(this.locs.pos, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, revTex || s.tex);   // 逆再生中はデコード済みのテクスチャを直接バインド (アップロード不要)
    gl.uniform1i(this.locs.tex, 0);
    gl.uniform2f(this.locs.viewSize, w, h);
    // アス比は「現在テクスチャに載っているフレーム」のサイズで計算。
    // videoEl.videoWidth は新動画メタデータ確定で先に切り替わるため使わない。
    const vw = s._texVw || 1;
    const vh = s._texVh || 1;
    gl.uniform2f(this.locs.vidSize, vw, vh);
    // 描画対象スロットの pan/zoom を直接参照 (active と異なる場合も正しく反映)。
    // ズームアウト(<1)は内部適用せず base 描画にする → 合成段で画面全体をミラータイル化する
    // (自前でズームアウトすると黒縁付きの縮小映像がタイル化されて崩れるため)。
    let pan = {x:0,y:0}, zoom = 1.0, uz = 1.0;
    if(typeof GL !== 'undefined' && GL.slots && slotKey){
      const sl = GL.slots[slotKey];
      if(sl){
        uz = (sl.userZoom != null) ? sl.userZoom : 1.0;
        zoom = Math.max(1.0, uz);
        if(sl.userPan && uz >= 1.0) pan = sl.userPan;
      }
    } else if(typeof App !== 'undefined'){
      uz = App.userZoom == null ? 1.0 : App.userZoom;
      zoom = Math.max(1.0, uz);
      if(uz >= 1.0) pan = App.userPan;
    }
    let fitMode = s.P.fit;
    if(fitMode === 'auto') fitMode = (vh >= vw) ? 'contain' : 'cover';   // 縦長+正方形は contain (cover だと正方動画が横長に切れる)
    if(uz < 1.0) fitMode = 'cover';   // ミラータイル時は画面いっぱいに埋めて黒帯(継ぎ目)をなくす (shader と同じ見た目に)
    gl.uniform1i(this.locs.fit, fitMode === 'contain' ? 1 : (fitMode === 'stretch' ? 2 : 0));
    gl.uniform2f(this.locs.pan, pan.x, pan.y);
    gl.uniform1f(this.locs.zoom, zoom);
    {
      const dz = (v)=> (typeof App !== 'undefined' && App.deadParam) ? App.deadParam(v) : v;
      const P = s.P;
      const rot = dz(P.rotate), mir = Math.round(dz(P.mirror)), tile = Math.max(1, dz(P.tile) / 100), asp = dz(P.aspect) / 100;
      const wave = dz(P.wave) / 100, vig = dz(P.vignette) / 100, bars = dz(P.bars) / 100;
      const on = (rot !== 0 || mir !== 0 || tile !== 1 || asp !== 1 || wave !== 0 || vig !== 0 || bars !== 0) ? 1 : 0;
      const sl = (typeof GL !== 'undefined' && GL.slots) ? GL.slots[slotKey] : null;
      const layout = this._layoutUniforms(P, s._layoutBeat || 0,
        Number.isFinite(clock) ? clock : ((sl && sl._clock) || 0), s._layoutBeatMode);
      gl.uniform1f(this.locs.layout, layout.enabled);
      if(layout.enabled){
        gl.uniform4f(this.locs.grid, ...layout.grid);
        gl.uniform4f(this.locs.cell, ...layout.cell);
        gl.uniform4f(this.locs.stagger, ...layout.stagger);
      }
      gl.uniform1f(this.locs.fx, on);
      if(on){
        gl.uniform4f(this.locs.fx1, rot * Math.PI / 180, mir, tile, asp);
        gl.uniform4f(this.locs.fx2, wave, dz(P.waveFreq), vig, bars);
        gl.uniform1f(this.locs.time, (sl && typeof sl._clock === 'number') ? sl._clock : 0);
      }
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  },

  clear(slotKey){
    const s = this._slot(slotKey);
    if(s.videoEl){ try{ s.videoEl.currentTime = 0; }catch(e){} }
    this._resetPlaybackState(s);
  },

  // 毎フレーム呼ぶ:
  //   - 矢印キー (App.timeDir) で再生方向制御 (→=forward / ←=reverse)
  //   - beat モードのとき、拍に合わせてランダム位置へ seek (常時 ON, 1 beat)
  // Keep the applied offset with this movie, in beats AND actual seconds. A BPM
  // change alone must never seek. Turning OFF removes exactly the applied seconds.
  _applyBeatShift(s, beats, beatMode){
    if(beatMode === 'beat'){ s._bShiftBeats = 0; s._bShiftSec = 0; return; }
    const dur = s.videoEl && s.videoEl.duration;
    if(!s.loaded || !Number.isFinite(dur) || dur <= 0.1) return;
    const had = s._bShiftBeats || 0;
    if(beats === had) return;
    const sec = s._bShiftSec || 0;
    const delta = beats === 0 ? -sec : (beats - had) * 60 / Math.max(20, BPM.bpm);
    const wrap = t => ((t % dur) + dur) % dur;
    try{
      if(s._dir === 'reverse') s._revT = wrap(s._revT + delta);
      else s.videoEl.currentTime = wrap(s.videoEl.currentTime + delta);
      s._bShiftBeats = beats;
      s._bShiftSec = sec + delta;
    }catch(e){}
  },
  update(beatCount, beatMode, slotKey, shiftBeats=0){
    const s = this._slot(slotKey);
    s._layoutBeat = beatCount;
    s._layoutBeatMode = beatMode;
    if(!s.videoEl || !s.loaded) return;
    const v = s.videoEl;
    const now = performance.now();
    const dt = s._lastFrameT ? Math.min(0.1, (now - s._lastFrameT) / 1000) : 1/60;
    s._lastFrameT = now;
    const sp = ((typeof App !== 'undefined' && App.speed) ? App.speed : 1.0)
             * ((typeof App !== 'undefined' && App._audioSpeedMul) ? App._audioSpeedMul : 1.0);   // Audio Transport の速度変調
    const effRate = (s.P.rate || 1) * sp;
    // 再生方向は矢印 (App.timeDir) だけで決まる。逆再生のデコーダが使えない (WebCodecs 非対応・壊れた動画) ときは順再生のまま
    const rev = (typeof App !== 'undefined' && App.timeDir === -1) ? this._ensureRev(s) : null;
    if(rev && !rev.failed){
      if(s._dir !== 'reverse'){
        // いま表示している位置から遡る。最初の区間がデコードできるまでは止めた <video> の絵を出す (_revFrame = null)
        s._dir = 'reverse';
        s._fwdSeek = false;
        s._revFrame = null;
        s._revT = Number.isFinite(v.currentTime) ? v.currentTime : 0;
      }
      if(!v.paused){ try{ v.pause(); }catch(e){} }
      if(rev.ready){
        rev.request(s._revT);
        const f = rev.frameAt(s._revT);
        // 時計はフレームが出ている間だけ進める (デコードが追いつくまでは止めて待つ = 飛ばない)
        if(f){
          s._revFrame = f;
          const D = rev.dur;
          s._revT -= Math.abs(effRate) * dt;
          if(s._revT < 0) s._revT = ((s._revT % D) + D) % D;   // 先頭まで来たら末尾へ折り返す
          rev.request(s._revT);
        } else if(rev.emptyAt(s._revT)){
          // 区間のデコードが 0 フレームだったら、その区間を飛ばして前の区間へ (毎フレーム 1 区間ずつ進むだけ)
          const D = rev.dur;
          s._revT = Math.floor(s._revT / MovieReverse.WINDOW) * MovieReverse.WINDOW - 1e-3;
          if(s._revT < 0) s._revT = ((s._revT % D) + D) % D;
          rev.request(s._revT);
        }
      }
    } else {
      if(s._dir === 'reverse'){
        // 最後に出した逆再生のフレームの位置から順再生を再開。seek が終わるまではそのフレームを出し続ける
        s._dir = 'forward';
        if(s._revFrame){
          try{ v.currentTime = s._revFrame.t; s._fwdSeek = true; }catch(e){}
        }
      }
      if(s._fwdSeek && !v.seeking && v.readyState >= 2) s._fwdSeek = false;
      this._setNativePlayback(s, effRate);
    }
    this._applyBeatShift(s, shiftBeats, beatMode);

    // beat モード: 拍ごとに動画の全範囲のランダムな位置へ飛ぶ (順 = <video> を seek / 逆 = _revT を動かし、そこから遡る)
    if(beatMode !== 'beat'){ s._lastSubBeat = -1; return; }
    const sb = Math.floor(beatCount);
    if(s._lastSubBeat < 0){ s._lastSubBeat = sb; return; }
    if(sb === s._lastSubBeat) return;
    s._lastSubBeat = sb;
    const dur = (s._dir === 'reverse' && rev && rev.ready) ? rev.dur : v.duration;
    if(!isFinite(dur) || dur <= 0.1) return;
    const tMin = 0.05, tMax = Math.max(0.1, dur - 0.05);
    // 現在位置から minHop 秒以内には飛ばない (見た目の変わらない近距離ジャンプを抑止)。範囲の 1/4 (上限 1.5 秒)
    const range = Math.max(0.1, tMax - tMin);
    const minHop = Math.min(1.5, range * 0.25);
    const cur = (s._dir === 'reverse') ? s._revT : v.currentTime;
    let t = tMin + Math.random() * range;
    for(let tries = 0; tries < 8 && Math.abs(t - cur) < minHop; tries++) t = tMin + Math.random() * range;
    if(Math.abs(t - cur) < minHop){
      t = cur + minHop * (Math.random() < 0.5 ? -1 : 1);
      if(t < tMin) t = cur + minHop;
      if(t > tMax) t = cur - minHop;
      t = Math.max(tMin, Math.min(tMax, t));
    }
    if(s._dir === 'reverse'){
      s._revT = t;
      if(rev && rev.ready) rev.request(t);
    } else {
      if(v.seeking) return;
      try{ v.currentTime = t; s._lastSeekAt = now; }catch(e){}
      this._setNativePlayback(s, effRate);
    }
  },
};

// パネルのホバー説明とグレー表示 (UI.bindEngineHints)
Movie.PARAM_HELP = {
  fit:'動画の収め方。Auto は縦長 Contain / 横長 Cover',
  rate:'動画の再生速度の倍率 (全体 Speed に掛かる)',
  rotate:'画面の回転 (度)',
  mirror:'折り返し: 左右 / 上下 / 両方',
  tile:'敷き詰め数 (%。200 で 2×2)',
  columns:'格子の列数 (1〜16)。Tile は格子全体の繰り返し倍率',
  rows:'格子の行数 (1〜16)。Tile は格子全体の繰り返し倍率',
  gapX:'横の間隔 (画面幅の %)。隙間は透明。セル幅以上で非表示',
  gapY:'縦の間隔 (画面高さの %)。隙間は透明。セル高さ以上で非表示',
  offsetX:'格子全体の横位置 (画面幅の %、正で右へ、繰り返し)',
  offsetY:'格子全体の縦位置 (画面高さの %、正で上へ、繰り返し)',
  cellSize:'1 枚の大きさ (%)。100 を超える部分はセル枠で切り取る',
  rowShift:'奇数行の横ずらし (セル幅の %)。レンガ積み',
  colShift:'奇数列の縦ずらし (セル高さの %)。レンガ積み',
  cellRotate:'セル枠内で 1 枚ずつ回転 (度)。枠外は切り取る',
  flipAlt:'1 枚おきに左右反転 (0=なし / 1=反転)',
  scrollX:'格子の横移動速度 (画面幅 / 拍、Drone は画面幅 / 秒)。Beat は拍ごとに移動',
  scrollY:'格子の縦移動速度 (画面高さ / 拍、Drone は画面高さ / 秒)。Beat は拍ごとに移動',
  timeOffset:'タイルごとの UV ずらし (0〜1)。再生時刻は変えず、同じ絵の横・縦位置をずらす',
  aspect:'画面の横の伸縮 (%)',
  wave:'画面の波打ちの振れ幅',
  waveFreq:'波の本数 (画面あたり)',
  vignette:'周辺の暗さ',
  bars:'上下の黒帯 (レターボックス) の太さ',
};
Movie.PARAM_NEEDS = {waveFreq:'wave'};
