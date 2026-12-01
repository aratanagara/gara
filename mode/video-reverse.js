'use strict';
/* Movie の逆再生デコーダ (WebCodecs / mediabunny)。
   <video> は順方向にしか速く進めない (逆方向の seek は毎回キーフレームからデコードし直す) ので、
   逆再生は動画を WINDOW 秒の区間に分け、区間ごとに自前でデコードしてテクスチャに持つ。
   - 表示中の区間と、その 1 つ前 (逆再生で次に来る区間) だけを持つ。それ以外は解放する
   - 区間のデコードは 1 本ずつ。いま要る区間を優先し、要らなくなった区間のデコードは打ち切る
   - 時刻 t は <video>.currentTime と同じ基準 (トラックの先頭のタイムスタンプを 0 とする)
   - frameAt(t) は t の区間がデコード済みのときだけフレームを返す。呼び出し側は null の間は時計を止める
     (フレームが無いまま時刻だけ進めると、追いついたときに表示が飛ぶ) */
class MovieReverse {
  // load = 動画ファイルの Response を返す関数 (先読み済みの Cache Storage を使い、同じ動画を二度ダウンロードしない)
  constructor(gl, mediaSrc, load){
    this.gl = gl;
    this.mediaSrc = mediaSrc;
    this._load = load;
    this.ready = false;
    this.failed = false;
    this.dur = 0;
    this._wins = new Map();   // 区間番号 → {frames:[{t, tex}], ready}
    this._want = [];          // デコードしたい区間番号 (先頭ほど優先)
    this._decoding = -1;
    this._gen = 0;            // _want を差し替えるたびに増やす (古いデコードの打ち切り判定)
    this._pool = [];          // 使い回すテクスチャ (w × h 固定)
    this._shown = null;       // 最後に frameAt で返したテクスチャ (表示中。区間を捨てても使い回さない)
    this._orphan = null;      // 捨てた区間にあった表示中のテクスチャ。表示が替わったら _pool へ戻す
    this._disposed = false;
    this._open();
  }
  static WINDOW = 1.0;      // 区間の長さ (秒)。scripts/compress-videos.sh のキーフレーム間隔と揃える
  static MAX_DIM = 960;     // テクスチャの長辺の上限 (区間 2 つで 960×540 × 60 枚 ≈ 125MB)

  async _open(){
    try{
      const M = window.Mediabunny;
      if(!M || typeof VideoDecoder === 'undefined') throw new Error('WebCodecs unavailable');
      const res = await this._load();
      if(!res || !res.ok) throw new Error('fetch failed ' + (res ? res.status : 0));
      const blob = await res.blob();
      if(this._disposed) return;
      this.input = new M.Input({formats:M.ALL_FORMATS, source:new M.BlobSource(blob)});
      const track = await this.input.getPrimaryVideoTrack();
      if(!track || !(await track.canDecode())) throw new Error('video track not decodable');
      this.t0 = await track.getFirstTimestamp();
      this.dur = (await track.computeDuration()) - this.t0;
      const vw = track.displayWidth, vh = track.displayHeight;
      const k = Math.min(1, MovieReverse.MAX_DIM / Math.max(vw, vh));
      this.w = Math.max(1, Math.round(vw * k));
      this.h = Math.max(1, Math.round(vh * k));
      this.sink = new M.VideoSampleSink(track);
      if(this._disposed) return;
      this.ready = true;
      this._pump();
    }catch(e){
      this.failed = true;
      console.warn('Movie reverse: decoder unavailable', this.mediaSrc, e);
    }
  }

  get count(){ return Math.max(1, Math.ceil(this.dur / MovieReverse.WINDOW - 1e-6)); }
  _index(t){ return Math.max(0, Math.min(this.count - 1, Math.floor(t / MovieReverse.WINDOW))); }

  // t の区間と、次に進む向き (dir = -1 逆 / 1 順) の隣の区間を確保する。ほかの区間は解放する。
  //   端の先は、bounce = false ならループの折り返し先 (逆再生で先頭なら末尾)、true なら向きを変えた側 (Ping-Pong。desktop/backdrop.html)
  request(t, dir = -1, bounce = false){
    if(!this.ready) return;
    const i = this._index(t), n = this.count;
    let j = i + (dir < 0 ? -1 : 1);
    if(j < 0 || j >= n) j = bounce ? i - (dir < 0 ? -1 : 1) : (j + n) % n;
    const want = (j === i || j < 0 || j >= n) ? [i] : [i, j];
    if(want.length === this._want.length && want.every((v, j) => v === this._want[j])) return;
    this._want = want;
    this._gen++;
    for(const [j, w] of this._wins){
      if(want.includes(j)) continue;
      this._free(w);
      this._wins.delete(j);
    }
    this._pump();
  }

  // t の区間がデコード済みでフレームが 0 のとき true (呼び出し側が次の区間へ飛ばす)
  emptyAt(t){
    if(!this.ready) return false;
    const w = this._wins.get(this._index(t));
    return !!(w && w.ready && !w.frames.length);
  }
  // t の区間がデコード済みなら、t 以前で最も近いフレーム (区間の先頭より前なら区間の最初のフレーム)
  frameAt(t){
    if(!this.ready) return null;
    const w = this._wins.get(this._index(t));
    if(!w || !w.ready || !w.frames.length) return null;
    const fs = w.frames;
    let lo = 0, hi = fs.length - 1;
    while(lo < hi){
      const mid = (lo + hi + 1) >> 1;
      if(fs[mid].t <= t + 1e-4) lo = mid; else hi = mid - 1;
    }
    const tex = fs[lo].tex;
    if(tex !== this._shown){
      if(this._orphan){ this._pool.push(this._orphan); this._orphan = null; }
      this._shown = tex;
    }
    return {tex, w:this.w, h:this.h, t:fs[lo].t};
  }

  async _pump(){
    if(this._decoding >= 0 || this._disposed || !this.ready) return;
    const i = this._want.find(j => !this._wins.has(j));
    if(i === undefined) return;
    const gen = this._gen;
    const win = {frames:[], ready:false};
    this._wins.set(i, win);
    this._decoding = i;
    const W = MovieReverse.WINDOW;
    const a = i * W, b = Math.min(this.dur, (i + 1) * W);
    try{
      for await (const sample of this.sink.samples(this.t0 + a, this.t0 + b)){
        // 区間が要らなくなった (拍ジャンプなどで _want から外れた) ら打ち切る。break で iterator も閉じる
        const stale = this._disposed || (gen !== this._gen && !this._want.includes(i));
        if(!stale) this._upload(win, sample);
        sample.close();
        if(stale) break;
      }
      win.ready = true;
    }catch(e){
      console.warn('Movie reverse: decode failed', i, e);
      win.ready = true;   // 壊れた区間で止まり続けないよう、取れたフレームだけで先へ進む
    }
    this._decoding = -1;
    if(this._disposed){
      this._free(win);
      for(const t of this._pool) this.gl.deleteTexture(t);
      this._pool = [];
      return;
    }
    if(this._wins.get(i) !== win) this._free(win);   // デコード中に外れてまた要るようになった区間: 一覧から切り離された方は誰も解放しない
    else if(!this._want.includes(i)){
      this._free(win);
      this._wins.delete(i);
    }
    this._pump();
  }

  _upload(win, sample){
    const gl = this.gl;
    const frame = sample.toVideoFrame();
    try{
      const tex = this._pool.pop() || this._newTex();
      const sw = frame.displayWidth, sh = frame.displayHeight;
      // 順再生の <video> と同じ向き (UNPACK_FLIP_Y) で上げる。縮小が要るときは原寸を一時テクスチャに上げて GPU で縮める
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      if(sw === this.w && sh === this.h){
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, frame);
      } else {
        if(!this._src) this._src = this._newTex(0, 0);
        gl.bindTexture(gl.TEXTURE_2D, this._src);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
        if(!this._rfb){ this._rfb = gl.createFramebuffer(); this._dfb = gl.createFramebuffer(); }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this._rfb);
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this._src, 0);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this._dfb);
        gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.blitFramebuffer(0, 0, sw, sh, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      win.frames.push({t:sample.timestamp - this.t0, tex});
    } finally {
      frame.close();   // VideoFrame を持ち続けるとハードウェアデコーダが止まる
    }
  }

  _newTex(w = this.w, h = this.h){
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if(w && h) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  // 区間のテクスチャを _pool へ戻す。表示中のもの (拍ジャンプで次の区間を待つ間も出し続ける) は戻さずに取っておく
  _free(win){
    for(const f of win.frames){
      if(f.tex === this._shown) this._orphan = f.tex;
      else this._pool.push(f.tex);
    }
    win.frames = [];
  }

  dispose(){
    this._disposed = true;
    this._gen++;
    this._want = [];
    const gl = this.gl;
    for(const w of this._wins.values()) this._free(w);
    this._wins.clear();
    if(this._decoding < 0){
      for(const t of this._pool) gl.deleteTexture(t);
      this._pool = [];
    }
    if(this._orphan){ gl.deleteTexture(this._orphan); this._orphan = null; }
    if(this._src){ gl.deleteTexture(this._src); this._src = null; }
    if(this._rfb){ gl.deleteFramebuffer(this._rfb); gl.deleteFramebuffer(this._dfb); this._rfb = this._dfb = null; }
    try{ if(this.input) this.input.dispose(); }catch(e){}
  }
}
