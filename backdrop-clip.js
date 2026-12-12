'use strict';
/* 落ちたとき・リロード・再起動のあいだ、Projector の画面に流す「直前の映像」(デスクトップ版だけ。desktop/backdrop.js)。
   - Projector を全画面にしている間 (/__backdrop の display)、最終画面を幅 W の H.264 に FPS でエンコードし、
     直前 SECS 秒の分を EVERY 秒ごとに mp4 にまとめて /__backdrop/clip へ送る。下敷きはこれを Ping-Pong で流す。
   - キーフレームは KEY 秒ごと。窓はキーフレームから始める。下敷きは MovieReverse (mode/video-reverse.js) で 1 秒の区間ずつ
     デコードして逆向きにも流すので、区間の長さ (MovieReverse.WINDOW) と揃える。全フレームをキーフレームにすると、
     細かい絵で指定のビットレートを大きく超え (1280 幅で 40Mbps)、エンコードも追いつかなかった。
   - エンコーダの待ちが QMAX を超えたらそのフレームは間引く (重い絵でメモリを膨らませない)。
   - ページを読み込んだあと、Projector に生の絵が出たら /__backdrop/ready を送る (下敷きのループから生の絵へ戻すきっかけ)。
   /__backdrop が無い配信 (ブラウザ版) では何もしない。 */
const BackdropClip = {
  W: 1280, FPS: 30, BITRATE: 6_000_000, SECS: 8, EVERY: 3, KEY: 1, QMAX: 8,
  _enc: null, _cfg: null, _chunks: [], _cv: null, _ctx: null,
  _lastT: 0, _lastF: -1, _t0: 0, _lastKey: -1e9, _lastSend: 0, _sending: false, _ready: false,

  async init(){
    const st = await this._status();
    if(!st || typeof VideoEncoder === 'undefined' || typeof Mediabunny === 'undefined') return;
    this._apply(st);
    setInterval(async () => { const s = await this._status(); if(s) this._apply(s); }, 2000);
    this._watchReady();
  },
  async _status(){
    try{
      const r = await fetch('/__backdrop', { cache: 'no-store' });
      if(!r.ok) return null;
      const st = await r.json();
      return st && st.ok ? st : null;
    }catch(_){ return null; }
  },
  _apply(st){
    if(st.display != null){ if(!this._enc) this._start(); }
    else if(this._enc) this._stop();
  },

  _start(){
    const src = GL.canvas;
    const w = this.W, h = Math.max(2, Math.round(w * src.height / src.width / 2) * 2);
    this._cv = document.createElement('canvas');
    this._cv.width = w; this._cv.height = h;
    this._ctx = this._cv.getContext('2d', { alpha: false });
    this._chunks = []; this._cfg = null; this._t0 = performance.now(); this._lastSend = this._t0; this._lastKey = -1e9;
    const enc = this._enc = new VideoEncoder({
      output: (chunk, meta) => {
        if(this._enc !== enc) return;
        if(meta && meta.decoderConfig) this._cfg = meta.decoderConfig;
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        this._chunks.push({ data, ts: chunk.timestamp, key: chunk.type === 'key' });
        // 直前 SECS 秒より古いものを捨てる。先頭はキーフレームに揃える (次のキーフレームが窓に入るまでは手前のものを残す)
        const keep = chunk.timestamp - this.SECS * 1e6;
        let k = 0;
        for(let i = 1; i < this._chunks.length && this._chunks[i].ts <= keep; i++) if(this._chunks[i].key) k = i;
        if(k) this._chunks.splice(0, k);
      },
      error: (e) => { console.warn('[backdrop-clip]', e); if(this._enc === enc) this._stop(); },
    });
    enc.configure({ codec: 'avc1.4d0028', width: w, height: h, bitrate: this.BITRATE, framerate: this.FPS,
      latencyMode: 'realtime', hardwareAcceleration: 'prefer-hardware', avc: { format: 'avc' } });
  },
  _stop(){
    try{ this._enc.close(); }catch(_){}
    this._enc = null; this._chunks = []; this._cfg = null; this._cv = this._ctx = null;
  },

  // app.js の tick が GL.render() の直後に呼ぶ (描画バッファが消える前に取り込む)
  frame(){
    const enc = this._enc;
    if(!enc || enc.state !== 'configured' || GL.frame === this._lastF) return;
    const t = performance.now();
    if(t - this._lastT < 1000 / this.FPS - 2) return;
    this._lastF = GL.frame; this._lastT = t;
    const src = GL.canvas;
    if(Math.abs(this._cv.height - this.W * src.height / src.width) > 2){ this._stop(); this._start(); return; }   // 画面の縦横比が変わった
    if(enc.encodeQueueSize <= this.QMAX){
      let vf = null;
      // 同解像度なら 2D Canvas 経由のコピーを省き WebGL Canvas から直接 VideoFrame を生成
      if(src.width === this._cv.width && src.height === this._cv.height){
        try{ vf = new VideoFrame(src, { timestamp: Math.round((t - this._t0) * 1000), duration: Math.round(1e6 / this.FPS) }); }catch(_){ vf = null; }
      }
      if(!vf){
        this._ctx.drawImage(src, 0, 0, this._cv.width, this._cv.height);
        vf = new VideoFrame(this._cv, { timestamp: Math.round((t - this._t0) * 1000), duration: Math.round(1e6 / this.FPS) });
      }
      const key = t - this._lastKey >= this.KEY * 1000 - 1;
      if(key) this._lastKey = t;
      enc.encode(vf, { keyFrame: key });
      vf.close();
    }
    if(t - this._lastSend >= this.EVERY * 1000) this._send();
  },

  async _send(){
    // 生の絵が出るまでは書かない (落ちたあと・リロード直後の復元途中の絵で、前の良い映像を上書きしない)
    if(!this._ready || this._sending || !this._cfg || this._chunks.length < this.FPS || !this._chunks[0].key) return;
    this._sending = true;
    this._lastSend = performance.now();
    try{
      const M = Mediabunny, chunks = this._chunks.slice(), cfg = this._cfg;
      const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
      const vs = new M.EncodedVideoPacketSource('avc');
      out.addVideoTrack(vs, { frameRate: this.FPS });
      await out.start();
      const base = chunks[0].ts;
      for(let i = 0; i < chunks.length; i++){
        const c = chunks[i], next = chunks[i + 1];
        const dur = next ? (next.ts - c.ts) / 1e6 : 1 / this.FPS;
        await vs.add(new M.EncodedPacket(c.data, c.key ? 'key' : 'delta', (c.ts - base) / 1e6, dur), i === 0 ? { decoderConfig: cfg } : undefined);
        if((i & 15) === 15) await new Promise(r => setTimeout(r, 0));   // メインスレッドのフレーム落ちを防ぐため小刻みに譲る
      }
      await out.finalize();
      await fetch('/__backdrop/clip', { method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: out.target.buffer });
    }catch(e){ console.warn('[backdrop-clip] send', e); }
    this._sending = false;
  },

  // Projector に生の絵が出たら一度だけ知らせる: Projector の窓に絵が届いていて、シェーダのコンパイル待ちが無く、
  // そこから 30 フレーム進んだ。15 秒たっても揃わなければ送る (下敷きを残し続けない)
  _watchReady(){
    const t0 = performance.now();
    let f0 = -1;
    const iv = setInterval(() => {
      const w = typeof Projector !== 'undefined' && Projector.win;
      let live = false;
      try{ const v = w && !w.closed && w.document.getElementById('v'); live = !!(v && v.videoWidth > 0 && v.srcObject); }catch(_){}
      if(!live){ f0 = -1; return; }
      if(f0 < 0) f0 = GL.frame;
      const busy = (GL._pendingCompiles && GL._pendingCompiles.length) || ['A', 'B'].some(k => { const s = GL.slots[k]; return s && s.kind === 'shader' && !s.prog; });
      if((!busy && GL.frame - f0 >= 30) || performance.now() - t0 > 15000){
        clearInterval(iv);
        this._ready = true;
        fetch('/__backdrop/ready', { method: 'POST' }).catch(() => {});
      }
    }, 300);
  },
};
BackdropClip.init();
