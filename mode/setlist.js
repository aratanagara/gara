'use strict';

// セットリスト練習。音源・メモは端末の IndexedDB だけに保存する。
// 再生用の要素 / Context / stream は曲替えや Audio 入力の切替でも使い続ける。
const Setlist = {
  data: {title:'', memo:'', items:[], showVideo:false},
  tracks: new Map(),
  index: -1,
  el: null,
  ctx: null,
  _source: null,
  _dest: null,
  _monitor: null,
  _volume: 1,
  _url: '',
  _loadedTrack: null,
  _running: false,
  _runToken: 0,
  _timerElapsed: 0,
  _timerStart: 0,
  _writes: Promise.resolve(),
  _manualTracks: new Set(),
  _ready: false,

  _id(){ return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); },
  _item(type='song', title=''){
    return {id:this._id(), type, title, trackId:null, url:'', bpm:0, memo:'', artist:'', sec:0, marks:[]};
  },
  current(){ return this.data.items[this.index] || null; },
  // URL が入っている曲は URL を優先し、取り込んだ音源ファイルは使わない。
  _track(item=this.current()){ return item && item.type === 'song' && !this._ext(item) ? this.tracks.get(item.trackId) : null; },
  // YouTube / Spotify の URL → {kind:'yt', id, start} / {kind:'sp', uri}。対応外は null。
  parseUrl(url){
    const s = String(url || '').trim();
    if(!s) return null;
    let m = /^spotify:(track|episode):([A-Za-z0-9]+)$/.exec(s);
    if(m) return {kind:'sp', uri:'spotify:' + m[1] + ':' + m[2]};
    let u;
    try{ u = new URL(/^[a-z]+:\/\//i.test(s) ? s : 'https://' + s); }catch(e){ return null; }
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    m = /^\/(?:intl-[a-z-]+\/)?(track|episode)\/([A-Za-z0-9]+)/.exec(u.pathname);
    if(host === 'open.spotify.com' && m) return {kind:'sp', uri:'spotify:' + m[1] + ':' + m[2]};
    // SoundCloud の曲 (soundcloud.com/<アーティスト>/<曲>。プレイリスト sets/ と短縮 URL は除く)。#t=1:23 の開始位置も読む
    if(host === 'soundcloud.com'){
      const p = u.pathname.split('/').filter(Boolean);
      if(p.length !== 2 || /^(sets|likes|tracks|reposts|albums|popular-tracks|discover|search|you|stations)$/.test(p[1])) return null;
      const tm = /^t=(?:(\d+):)?(\d+):(\d+)$/.exec(u.hash.slice(1)) || [];
      return {kind:'sc', url:'https://soundcloud.com/' + p.join('/'), start:(+tm[1] || 0) * 3600 + (+tm[2] || 0) * 60 + (+tm[3] || 0)};
    }
    let id = '';
    if(host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if(host === 'youtube.com' || host === 'youtube-nocookie.com'){
      id = u.searchParams.get('v') || (/^\/(?:shorts|embed|live|v)\/([^/?#]+)/.exec(u.pathname) || [])[1] || '';
    }
    if(!/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
    const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
    const tm = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
    const start = tm ? (+tm[1] || 0) * 3600 + (+tm[2] || 0) * 60 + (+tm[3] || 0) : 0;
    return {kind:'yt', id, start};
  },
  _ext(item=this.current()){ return item && item.type === 'song' ? this.parseUrl(item.url) : null; },
  _text(key){ return I18n.t(key); },
  _node(tag, cls='', text){
    const el = document.createElement(tag);
    if(cls) el.className = cls;
    if(text != null) el.textContent = text;
    return el;
  },
  _button(text, fn, cls=''){
    const b = this._node('button', cls, this._text(text));
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  },
  _row(label, input){
    const row = this._node('div', 'row');
    const lab = this._node('label', '', this._text(label));
    if(!input.id) input.id = 'set-' + this._id();
    lab.htmlFor = input.id;
    row.append(lab, input);
    return row;
  },
  _input(type, value, fn){
    const input = this._node('input');
    input.type = type;
    input.value = value;
    input.addEventListener('input', ()=>fn(input.value, input));
    return input;
  },
  _option(select, value, name){
    const opt = this._node('option', '', name);
    opt.value = value;
    select.append(opt);
  },
  _time(t, decimals=false){
    t = Number.isFinite(t) ? Math.max(0, t) : 0;
    if(decimals) t = Math.round(t * 1000) / 1000;
    const whole = Math.floor(t);
    const fraction = decimals ? (t - whole).toFixed(3).slice(1).replace(/0+$/, '').replace(/\.$/, '') : '';
    return String(Math.floor(whole / 60)).padStart(2, '0') + ':' + String(whole % 60).padStart(2, '0') + fraction;
  },
  _parseTime(value){
    const s = value.trim();
    if(/^\d+(?:\.\d+)?$/.test(s)) return Number(s);
    const m = /^(\d+):([0-5]?\d(?:\.\d+)?)$/.exec(s);
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  },

  normalize(name){
    return String(name).normalize('NFKD').replace(/\p{M}/gu, '').replace(/[Øø]/g, 'o').toLowerCase()
      .replace(/\.(wav|wave|mp3|m4a|aac|aif|aiff|flac|ogg|oga|opus|webm|mp4)$/i, '')
      .replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]/g, '')
      .replace(/^\s*(?:m\d+\.\s*|\d+(?:\.\s*|\s+))/i, '')
      .replace(/[^\p{L}\p{N}]/gu, '');
  },
  _candidates(item){
    const key = this.normalize(item.title);
    if(!key) return [];
    const hits = [...this.tracks.values()].filter(t=>this.normalize(t.name).includes(key));
    const exact = hits.filter(t=>this.normalize(t.name) === key);
    return exact.length ? exact : hits;
  },
  _assign(){
    for(const item of this.data.items){
      if(item.type !== 'song' || this._manualTracks.has(item.id) || this._ext(item)) continue;
      const matches = this._candidates(item);
      item.trackId = matches.length === 1 ? matches[0].id : null;
    }
  },

  async init(){
    if(this.el || !$('#setlistPane')) return;
    this.pane = $('#setlistPane');
    // 公開版 (Account なし) では連携欄を出さない。URL の埋め込み再生はそのまま使える。
    const musicAvailable = typeof MusicLink !== 'undefined' && MusicLink.available();
    for(const id of ['setYtLinkRow', 'setSpLinkRow']) if($('#' + id)) $('#' + id).style.display = musicAvailable ? '' : 'none';
    if(typeof MusicLink !== 'undefined') MusicLink.initSettings();
    // Settings の Show Video (YouTube の動画を映す。既定は音だけ)。値はプレイリストのデータ (data.showVideo) に持つ。
    $('#setShowVideo')?.addEventListener('change', e=>{
      this.data.showVideo = e.target.checked;
      if(this._ytBox) this._ytBox.classList.toggle('audio-only', !this.data.showVideo);
      this._save();
    });
    // Settings の Spotify (Log In / Log Out)。Client ID はログイン時にサーバーから受け取る。
    const spBtn = $('#setSpLogin');
    if(spBtn && musicAvailable && typeof SpotifyLink !== 'undefined'){
      // 未ログインは Spotify の標準に近い緑のボタン (ロゴ + 字、高さは Google のボタンと同じ)、ログイン中はいつものボタンで Log Out
      const show = ()=>{
        const linked = SpotifyLink.linked();
        spBtn.classList.toggle('sp-btn', !linked);
        spBtn.classList.toggle('on', linked);
        if(linked) spBtn.textContent = 'Log Out';
        else spBtn.innerHTML = '<svg class="sp-logo" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#000"/><path fill="none" stroke="#1ed760" stroke-linecap="round" stroke-width="1.9" d="M6.2 9.1c3.9-1.2 8.3-.9 11.7 1.1"/><path fill="none" stroke="#1ed760" stroke-linecap="round" stroke-width="1.6" d="M6.9 12.3c3.2-.9 6.6-.6 9.4.9"/><path fill="none" stroke="#1ed760" stroke-linecap="round" stroke-width="1.3" d="M7.5 15.2c2.5-.6 5-.4 7.2.7"/></svg><span>Log in with Spotify</span>';
      };
      spBtn.addEventListener('click', ()=>{
        if(SpotifyLink.linked()){
          App._confirm(I18n.t("Spotify からログアウトし、この端末の連携情報を削除しますか？ フル尺の再生には再ログインが必要です。"), ()=>{
            SpotifyLink.logout(); toast(this._text('Spotify からログアウトしました'));
          });
          return;
        }
        SpotifyLink.login().then(()=>toast(this._text('Spotify にログインしました')), e=>toast(this._text('Spotify: ') + e.message, 6000));
      });
      SpotifyLink.onChange(()=>{
        show();
        if(this._ext()?.kind === 'sp'){ if(this._running) this.pause(); this._sdkUri = null; this._extKey = ''; this._extLoad(this._ext()); }
      });
      show();
    }
    this.el = document.createElement('audio');
    this.el.preload = 'metadata';
    this.el.addEventListener('ended', ()=>{
      if(!this._running || !this.el.ended) return;
      if(this.index + 1 < this.data.items.length) this.select(this.index + 1, true);
      else this.pause();
    });
    this.el.addEventListener('loadedmetadata', ()=>{ this._refreshTransport(); });
    this.el.addEventListener('pause', ()=>{
      if(this._running && this._track() && this.el.paused && !this.el.ended) this.pause();
    });
    this.el.addEventListener('error', ()=>{
      if(!this._url || !this.el.error) return;
      this.pause();
      toast(this._text('音源を再生できません: ') + (this._track()?.name || ''));
    });
    this.pane.textContent = this._text('Loading…');
    this._persist = typeof MediaStore !== 'undefined' && MediaStore.enabled();
    if(this._persist){
      this._tracksDB = MediaStore._store('gara.setlist', 'tracks', 'id');
      this._metaDB = MediaStore._store('gara.setlist.meta', 'meta', 'key');
      const loaded = await Promise.allSettled([this._tracksDB.all(), this._metaDB.all()]);
      if(loaded[0].status === 'fulfilled'){
        for(const track of loaded[0].value){
          if(track && track.id && track.blob instanceof Blob) this.tracks.set(track.id, track);
        }
      } else this._storageError(loaded[0].reason);
      if(loaded[1].status === 'fulfilled'){
        const pbRec = loaded[1].value.find(m=>m.key === 'playback');
        if(pbRec && typeof pbRec.itemId === 'string' && Number.isFinite(pbRec.pos) && pbRec.pos >= 0) this._pb = pbRec;
        const record = loaded[1].value.find(m=>m.key === 'set');
        if(record?.data && Array.isArray(record.data.items)){
          this.data = record.data;
          this.data.title = String(this.data.title || '');
          this.data.memo = String(this.data.memo || '');
          this.data.showVideo = this.data.showVideo === true;
          this.data.items = this.data.items.filter(i=>i && ['song','mc','break'].includes(i.type)).map(i=>({
            id:i.id || this._id(), type:i.type, title:String(i.title || ''), trackId:i.trackId || null, url:String(i.url || ''),
            bpm:Number.isFinite(i.bpm) ? Math.max(0, i.bpm) : 0, memo:String(i.memo || ''),
            artist:String(i.artist || ''), sec:Number.isFinite(i.sec) ? Math.max(0, i.sec) : 0,
            marks:Array.isArray(i.marks) ? i.marks.filter(m=>m && Number.isFinite(m.t)).map(m=>({t:m.t, label:String(m.label || ''), src:String(m.src || '')})) : []
          }));
          this._manualTracks = new Set(record.manualTracks || []);
        }
      } else this._storageError(loaded[1].reason);
    }
    this._ready = true;
    this._build();
    const pb = this._pb;
    const first = pb && this.data.items.findIndex(i=>i.id === pb.itemId);
    if(this.data.items.length) this.select(first >= 0 ? first : 0, false);
    else this._render();
    if(first >= 0) this._restorePos(pb);
    document.addEventListener('languagechange', ()=>{ this._build(); this._render(); });
    document.addEventListener('visibilitychange', ()=>{
      if(document.hidden){ this._saveNow(); this._savePos(); }
    });
    // 再生中だったかを残すため、pause の前に位置を保存し、pause の保存は止める。
    window.addEventListener('pagehide', ()=>{ this._savePos(); this._leaving = true; this.pause(); this._saveNow(); });
    const tick = ()=>{
      this._raf = requestAnimationFrame(tick);
      if(this.pane.classList.contains('on')) this._refreshTransport();
      if(this._running && performance.now() - this._posSaved >= 2000) this._savePos();
    };
    tick();
  },
  _storageError(error){
    this._storageMessage = this._text('保存できません (未保存の変更はセッション限り): ') + MediaStore.reason(error);
    if(this._ready) this._refreshNotice();
    toast(this._storageMessage, 5000);
  },
  _write(fn){
    if(!this._persist) return Promise.resolve();
    // Clear が未完了の取り込みや古いメタ保存より先に走らないよう直列化。
    this._writes = this._writes.then(fn).catch(e=>this._storageError(e));
    return this._writes;
  },
  _save(){
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(()=>this._saveNow(), 500);
  },
  _saveNow(){
    clearTimeout(this._saveTimer);
    if(!this._ready || !this._persist) return this._writes;
    const record = {key:'set', data:JSON.parse(JSON.stringify(this.data)), manualTracks:[...this._manualTracks]};
    return this._write(()=>this._metaDB.put(record));
  },
  _savePos(running=this._running){
    this._posSaved = performance.now();
    const item = this.current();
    if(this._leaving || !this._ready || !this._persist || !item) return;
    const record = {key:'playback', itemId:item.id, pos:this.position(), running};
    this._write(()=>this._metaDB.put(record));
  },
  _restorePos(pb){
    const go = ()=>{
      if(this.current()?.id !== pb.itemId) return;
      if(pb.running) this.play();
    };
    const ext = this._ext();
    if(ext){
      this._extLoad(ext, pb.pos);
      go();
      return;
    }
    if(!this._track()){
      this._timerElapsed = pb.pos;
      this._refreshTransport();
      go();
      return;
    }
    const apply = ()=>{ this.seek(pb.pos); go(); };
    if(this.el.readyState >= 1) apply();
    else this.el.addEventListener('loadedmetadata', apply, {once:true});
  },
  _refreshNotice(){
    if(!this.ui) return;
    this.ui.notice.textContent = !this._persist
      ? this._text('この配信ではブラウザに保存できません (セッション限り)')
      : this._storageMessage || this._text('音源とプレイリストはこのブラウザに保存されます。サーバーには送信しません。');
  },
  importAudio(files){
    if(!this._ready) return;
    const audio = [...files].filter(f=>/^audio\//i.test(f.type) || /\.(wav|wave|mp3|m4a|aac|aif|aiff|flac|ogg|oga|opus|webm|mp4)$/i.test(f.name));
    if(!audio.length){ toast(this._text('音声ファイルを選んでください')); return; }
    for(const f of audio){
      const track = {id:this._id(), name:f.name, type:f.type, size:f.size, blob:f};
      this.tracks.set(track.id, track);
      this._write(()=>this._tracksDB.put(track));
    }
    const previous = this.current()?.trackId;
    this._assign();
    // どの曲にも割り当たらなかった音源は、ファイル名順に曲として末尾へ足す
    const used = new Set(this.data.items.map(i=>i.trackId));
    const added = [...this.tracks.values()].filter(t=>!used.has(t.id))
      .sort((a, b)=>a.name.localeCompare(b.name, undefined, {numeric:true}));
    for(const t of added){
      const item = this._item('song', t.name.replace(/\.[^.]+$/, '').replace(/^\s*\d+[\s.]+/, ''));
      item.trackId = t.id;
      this._manualTracks.add(item.id);
      this.data.items.push(item);
    }
    if(this.index < 0 && this.data.items.length) this.select(0, false);
    else if(this.current()?.trackId !== previous) this.select(this.index, this._running);
    this._save();
    this._render();
    toast(this._text('音源を取り込みました: ') + audio.length);
  },
  clear(){
    if(!confirm(this._text('プレイリストと取り込んだ音源をすべて削除しますか？'))) return;
    this.pause();
    this._unload();
    this._extLoad(null);
    clearTimeout(this._saveTimer);
    this.data = {title:'', memo:'', items:[], showVideo:false};
    this.tracks.clear();
    this._manualTracks.clear();
    this.index = -1;
    this._timerElapsed = 0;
    this._write(async ()=>{
      await this._tracksDB._tx('readwrite', store=>store.clear());
      await this._metaDB.remove('set');
      await this._metaDB.remove('playback');
    });
    this._render();
  },

  stream(){
    if(!this.el || (!this._dest && !this.tracks.size)) return null;
    if(!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if(!this._source) this._source = this.ctx.createMediaElementSource(this.el);
    if(!this._dest){
      this._dest = this.ctx.createMediaStreamDestination();
      this._dest.stream._keep = true;
      this._monitor = this.ctx.createGain();
      this._monitor.gain.value = this._volume;
      this._source.connect(this._monitor);
      this._monitor.connect(this.ctx.destination);
      this._source.connect(this._dest); // 解析 / 録画は Monitor Vol を通さない。
    }
    // Play または Audio Input の Music ボタンから呼ぶ。生成・resume は操作の中だけ。
    this.ctx.resume().catch(()=>toast(this._text('音声を開始できません。Play を押し直してください')));
    return this._dest.stream;
  },
  _unload(){
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
    if(this._url) URL.revokeObjectURL(this._url);
    this._url = '';
    this._loadedTrack = null;
  },
  select(index, run=this._running){
    if(index < 0 || index >= this.data.items.length) return;
    this.pause();
    this.index = index;
    this._timerElapsed = 0;
    const track = this._track();
    if(track && track.id === this._loadedTrack){
      this.seek(0);
    } else {
      this._unload();
      if(track){
        this._url = URL.createObjectURL(track.blob);
        this._loadedTrack = track.id;
        this.el.src = this._url;
        this.el.load();
      }
    }
    this._extLoad(this._ext());
    this._render();
    if(run) this.play();
    this._savePos();
  },
  step(delta){
    const next = this.index + delta;
    if(next >= 0 && next < this.data.items.length) this.select(next, this._running);
  },
  async play(){
    const item = this.current();
    if(!item || this._running) return;
    const token = ++this._runToken;
    this._running = true;
    const ext = this._ext();
    if(ext){
      // iframe の音はクロスオリジンで Web Audio に取れないので、Music 入力には切り替えない。
      this._extPlay();
      this._refreshTransport();
      if(Audio.mode !== 'display' && !this._extHinted){
        this._extHinted = true;
        toast(this._text('YouTube / Spotify / SoundCloud の音は Music 入力・録画に入りません。音に反応させるには Audio Input を System に'), 6000);
      }
      return;
    }
    if(!this._track()){
      this._timerStart = performance.now();
      this._refreshTransport();
      return;
    }
    try{
      this.stream();
      if(this.el.ended) this.seek(0);
      // play() は await より前に呼び、クリックのユーザー操作を保つ。
      const playing = this.el.play();
      let input = Promise.resolve(true);
      if(Audio.mode !== 'file'){
        if(!this._inputPending) this._inputPending = Audio.start('file').finally(()=>{
          this._inputPending = null;
          UI.refreshAudioButtons();
        });
        input = this._inputPending;
      }
      this._refreshTransport();
      const [, connected] = await Promise.all([playing, input]);
      if(token === this._runToken && !connected) throw new Error(this._text('Music の音声入力を開始できません。Play を押し直してください'));
    }catch(e){
      if(token !== this._runToken) return;
      this.pause();
      toast(this._text('音源を再生できません: ') + (e.message || e));
    }
  },
  pause(){
    if(this._running && !this._track() && !this._ext()) this._timerElapsed = this.position();
    this._running = false;
    ++this._runToken;
    if(this.el) this.el.pause();
    this._extPause();
    this._refreshTransport();
    this._savePos();
  },
  position(){
    if(this._ext()) return this._extPos();
    if(this._track()) return this.el.currentTime || 0;
    return this._timerElapsed + (this._running ? (performance.now() - this._timerStart) / 1000 : 0);
  },
  seek(time){
    if(this._ext()){
      const d = this._extDur();   // Spotify は一度鳴らすまで長さが分からない (0) ので、そのときは丸めずに当てる
      this._extSeek(Math.max(0, d ? Math.min(d, time) : time));
      this._refreshTransport();
      this._savePos();
      return;
    }
    if(!this._track() || !Number.isFinite(this.el.duration)) return;
    const t = Math.max(0, Math.min(this.el.duration, time));
    this.el.currentTime = t;
    this._refreshTransport();
    this._savePos();
  },
  // ---- YouTube / Spotify (埋め込みの player で再生するだけ。音は Web Audio に取れない) ----
  _script(src, ready){
    this._scripts = this._scripts || {};
    if(!this._scripts[src]) this._scripts[src] = new Promise((resolve, reject)=>{
      ready(resolve);
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onerror = ()=>{ delete this._scripts[src]; reject(new Error(this._text('読み込めません: ') + src)); };
      document.head.append(s);
    });
    return this._scripts[src];
  },
  _ytApi(){
    if(window.YT && YT.Player) return Promise.resolve(YT);
    return this._script('https://www.youtube.com/iframe_api', resolve=>{
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = ()=>{ if(prev) prev(); resolve(YT); };
    });
  },
  _scApi(){
    if(window.SC && SC.Widget) return Promise.resolve(SC);
    return this._script('https://w.soundcloud.com/player/api.js', resolve=>{
      const t = setInterval(()=>{ if(window.SC && SC.Widget){ clearInterval(t); resolve(SC); } }, 50);
    });
  },
  _spApi(){
    return this._script('https://open.spotify.com/embed/iframe-api/v1', resolve=>{
      window.onSpotifyIframeApiReady = api=>resolve(api);
    });
  },
  // player の箱は作り直さない (iframe は DOM から外すと読み直される)。_build はこの箱を動かさない。
  _extBoxes(){
    if(this._extBox) return;
    this._extBox = this._node('div', 'set-ext');
    this._ytBox = this._node('div', 'set-ext-yt');
    this._spBox = this._node('div', 'set-ext-sp');
    this._scBox = this._node('div', 'set-ext-sc');
    this._ytBox.hidden = this._spBox.hidden = this._scBox.hidden = true;
    this._ytBox.append(this._node('div')); this._spBox.append(this._node('div'));
    this._extBox.append(this._ytBox, this._spBox, this._scBox);
  },
  _extError(msg){
    if(this._running && this._ext()) this.pause();
    toast(this._text('音源を再生できません: ') + msg, 5000);
  },
  _extLoad(src, start=src?.start || 0){
    this._extBoxes();
    const key = src ? src.kind + ':' + (src.id || src.uri || src.url) : '';
    this._ytBox.hidden = src?.kind !== 'yt';
    this._ytBox.classList.toggle('audio-only', !this.data.showVideo);   // 動画は映さず音だけ (高さ 0。player は動かしたまま)
    this._spBox.hidden = src?.kind !== 'sp' || this._sdk();
    this._scBox.hidden = src?.kind !== 'sc';
    if(this._extKey && this._extKey !== key){
      try{ this._yt?.pauseVideo?.(); }catch(e){}
      try{ if(this._scReady) this._sc.pause(); }catch(e){}
      try{ if(this._spKey) this._sp?.pause(); }catch(e){}
      try{ if(this._sdkUri) SpotifyLink.pause(); }catch(e){}
    }
    this._extKey = key;
    this._extEnded = false;
    if(!src) return;
    if(src.kind === 'yt'){
      this._ytWant = {id:src.id, start};
      if(this._ytReady){ this._yt.cueVideoById({videoId:src.id, startSeconds:start}); return; }
      if(this._yt) return;   // 作成中。onReady が _ytWant を読む
      this._yt = 'pending';
      this._ytApi().then(()=>{
        this._yt = new YT.Player(this._ytBox.firstChild, {
          width:'100%', height:'100%', videoId:this._ytWant.id,
          playerVars:{playsinline:1, rel:0, start:Math.floor(this._ytWant.start), origin:location.origin},
          events:{
            onReady:()=>{
              this._ytReady = true;
              const w = this._ytWant;
              if(this._yt.getVideoData?.().video_id !== w.id) this._yt.cueVideoById({videoId:w.id, startSeconds:w.start});
              if(this._running && this._ext()?.kind === 'yt') this._yt.playVideo();
            },
            onStateChange:e=>this._ytState(e.data),
            onError:e=>{ if(this._ext()?.kind === 'yt') this._extError('YouTube (' + ({2:'URL', 5:'HTML5', 100:'not found', 101:'embed not allowed', 150:'embed not allowed'}[e.data] || e.data) + ')'); }
          }
        });
      }).catch(e=>{ this._yt = null; this._extError(e.message); });
    } else if(src.kind === 'sc'){
      // SoundCloud の Widget (公式の Widget API)。iframe は 1 つを使い回し、曲替えは load。
      this._scWant = {url:src.url, start};
      this._scPos = {pos:start, dur:0, at:performance.now(), paused:true};
      this._scSeek = start || null;
      if(this._scReady){ this._scLoad(); return; }
      if(this._sc) return;   // 作成中。READY が _scWant を読む
      this._sc = 'pending';
      const f = document.createElement('iframe');
      f.allow = 'autoplay'; f.width = '100%'; f.height = '166';
      f.src = 'https://w.soundcloud.com/player/?' + new URLSearchParams({url:src.url, auto_play:'false', visual:'false', show_comments:'false', show_teaser:'false'});
      this._scBox.replaceChildren(f);
      this._scApi().then(SC=>{
        const w = SC.Widget(f), E = SC.Widget.Events;
        this._sc = w; this._scKey = src.url;
        w.bind(E.READY, ()=>{
          this._scReady = true;
          if(this._scKey !== this._scWant.url){ this._scLoad(); return; }
          this._scMeta();
          if(this._running && this._ext()?.url === this._scKey) this._extPlay();
        });
        w.bind(E.PLAY_PROGRESS, e=>this._scUpdate(e.currentPosition, false));
        w.bind(E.PLAY, ()=>this._scUpdate(null, false));
        w.bind(E.PAUSE, ()=>this._scUpdate(null, true));
        w.bind(E.FINISH, ()=>{
          if(this._ext()?.kind !== 'sc') return;
          if(this._scPos) this._scPos.paused = true;
          if(this._running && performance.now() - (this._extPlayAt || 0) > 1500) this._extDone();
        });
        w.bind(E.ERROR, ()=>{ if(this._ext()?.kind === 'sc') this._extError('SoundCloud'); });
      }).catch(e=>{ this._sc = null; this._extError(e.message); });
    } else {
      this._spWant = {uri:src.uri, start};
      this._spPos = {pos:start, dur:0, at:performance.now(), paused:true};
      // 同じ曲を選び直したときは、次の Play を頭から (一時停止中の seek は効かないので play() で頭出しする)。
      this._spFromStart = false;
      this._spSeek = null;
      if(this._sdk()){
        // ログイン中 = GARA の中の SDK の player でフル尺。読み込みだけでは鳴らさず、Play で頭 (または start) から。
        if(this._sdkUri === src.uri && !start) this._spFromStart = true;
        SpotifyLink.player(st=>this._sdkState(st)).catch(e=>this._extError('Spotify: ' + e.message));
        return;
      }
      if(this._sp){
        if(this._spKey !== src.uri){ this._spKey = src.uri; this._sp.loadUri(src.uri, false, start); }
        else if(start) this._sp.seek(start);
        else this._spFromStart = true;
        return;
      }
      if(this._spCreating) return;
      this._spCreating = true;
      this._spApi().then(api=>{
        api.createController(this._spBox.firstChild, {uri:this._spWant.uri, width:'100%', height:152}, c=>{
          this._sp = c; this._spKey = this._spWant.uri;
          c.addListener('ready', ()=>{
            if(this._spWant.start) c.seek(this._spWant.start);
            if(this._running && this._ext()?.kind === 'sp') c.resume();
          });
          c.addListener('playback_update', e=>this._spUpdate(e.data));
        });
      }).catch(e=>{ this._spCreating = false; this._extError(e.message); });
    }
  },
  _scLoad(){
    const want = this._scWant;
    this._scKey = want.url; this._scReady = false;
    this._sc.load(want.url, {auto_play:false, visual:false, show_comments:false, show_teaser:false, callback:()=>{
      this._scReady = true; this._scMeta();
      if(this._running && this._ext()?.url === want.url) this._extPlay();
    }});
  },
  // 長さと曲名 (曲名が空・既定のときだけ入れる)
  _scMeta(){
    const url = this._scKey;
    this._sc.getDuration(ms=>{ if(this._scPos && this._scKey === url) this._scPos.dur = ms / 1000; this._refreshTransport(); });
    this._sc.getCurrentSound(snd=>{
      const item = this.current();
      if(!snd || !item || this._ext(item)?.url !== url) return;
      if(!item.artist && snd.user?.username) item.artist = snd.user.username;
      if(!item.title || item.title === this._text('Song')) item.title = snd.title || item.title;
      this._save(); this._renderList(); this._renderEditor(); this._refreshTransport();
    });
  },
  _scUpdate(ms, paused){
    if(this._ext()?.kind !== 'sc' || !this._scPos) return;
    Object.assign(this._scPos, {pos:ms != null ? ms / 1000 : this._extPos(), at:performance.now(), paused});
    if(!paused && !this._running){ ++this._runToken; this._running = true; this._refreshTransport(); }
    else if(paused && this._running && performance.now() - (this._extPlayAt || 0) > 1500) this.pause();
  },
  _ytState(state){
    if(this._ext()?.kind !== 'yt') return;
    // 0 = 終わり / 1 = 再生 / 2 = 一時停止。player の中のボタンで操作したときも Play / Pause を合わせる。
    if(state === 0 && this._running) this._extDone();
    else if(state === 5 && this._running) this._yt.playVideo();   // cue の直後の playVideo は落ちることがある
    else if(state === 1 && !this._running){ ++this._runToken; this._running = true; this._refreshTransport(); }
    // 曲替えで止めた知らせが Play の後に遅れて届くので、Play の直後の一時停止は読まない。
    else if(state === 2 && this._running && performance.now() - (this._extPlayAt || 0) > 1000) this.pause();
    if(state === 1 || state === 5){
      const item = this.current(), vd = this._yt.getVideoData?.() || {}, title = vd.title;
      if(item && title && (!item.title || item.title === this._text('Song'))){ item.title = title; this._save(); this._renderList(); this._renderEditor(); }
      if(item && vd.author && !item.artist){ item.artist = vd.author.replace(/ - Topic$/, ''); this._save(); this._renderList(); }
    }
  },
  _spUpdate(d){
    if(this._ext()?.kind !== 'sp' || !d) return;
    this._spPos = {pos:(d.position || 0) / 1000, dur:(d.duration || 0) / 1000, at:performance.now(), paused:!!d.isPaused || !!d.isBuffering};
    // 曲の終わり。Play の直後は前の位置の知らせが遅れて届くので読まない。
    if(d.duration > 0 && d.position >= d.duration - 400){
      if(this._running && performance.now() - (this._extPlayAt || 0) > 1500) this._extDone();
      return;
    }
    if(!d.isPaused && !this._running){ ++this._runToken; this._running = true; this._refreshTransport(); }
    else if(d.isPaused && this._running && d.position > 0 && performance.now() - (this._extPlayAt || 0) > 1500) this.pause();
  },
  // Spotify にログインしている (Settings の Spotify Log In) = SDK でフル尺。していなければ埋め込み (30 秒のプレビュー)。
  _sdk(){ return typeof SpotifyLink !== 'undefined' && SpotifyLink.linked(); },
  _sdkState(st){
    if(this._ext()?.kind !== 'sp' || !this._sdk()) return;
    if(st.ended){
      if(this._spPos) this._spPos.paused = true;
      if(this._running && performance.now() - (this._extPlayAt || 0) > 1500) this._extDone();
      return;
    }
    if(st.uri !== this._spWant?.uri) return;   // 前の曲の知らせ
    this._spPos = {pos:st.pos, dur:st.dur, at:performance.now(), paused:st.paused};
    if(!st.paused && !this._running){ ++this._runToken; this._running = true; this._refreshTransport(); }
    else if(st.paused && this._running && st.pos > 0 && performance.now() - (this._extPlayAt || 0) > 1500) this.pause();
  },
  _extDone(){
    if(this._extEnded) return;
    this._extEnded = true;
    if(this.index + 1 < this.data.items.length) this.select(this.index + 1, true);
    else this.pause();
  },
  _extPlay(){
    const src = this._ext();
    this._extEnded = false;
    this._extPlayAt = performance.now();
    // 自動再生の制限で弾かれたら (曲送り・リロード後の復元)、Pause の表示のまま無音にしない。
    const token = this._runToken;
    clearTimeout(this._extWatch);
    this._extWatch = setTimeout(()=>{
      if(token !== this._runToken || !this._running || this._ext()?.kind !== src.kind) return;
      const on = src.kind === 'yt' ? this._ytReady && [1, 3].includes(this._yt.getPlayerState()) : src.kind === 'sc' ? this._scPos && !this._scPos.paused : this._spPos && !this._spPos.paused;
      if(!on){ this.pause(); toast(this._text('再生が始まりません。Play を押し直してください')); }
    }, src.kind === 'yt' && !this._ytReady || src.kind === 'sp' && !this._sp || src.kind === 'sc' && !this._scReady ? 8000 : src.kind === 'yt' ? 2500 : 5000);
    if(src.kind === 'yt'){ if(this._ytReady) this._yt.playVideo(); }
    else if(src.kind === 'sc'){
      if(!this._scReady || this._scKey !== src.url) return;   // 読み込みの callback が鳴らす
      const p = this._scPos, atEnd = p && p.dur && p.pos >= p.dur - 0.5, seek = this._scSeek ?? (atEnd ? 0 : null);
      this._scSeek = null;
      if(seek != null) this._sc.seekTo(seek * 1000);
      this._sc.play();
    }
    else if(this._sdk()){
      const atEnd = this._spPos && this._spPos.dur && this._spPos.pos >= this._spPos.dur - 0.5;
      const pending = this._spSeek;
      this._spSeek = null;
      if(this._sdkUri === src.uri && !this._spFromStart && !atEnd){
        if(pending != null) SpotifyLink.seek(pending);
        SpotifyLink.resume();
      } else {
        this._spFromStart = false;
        this._sdkUri = src.uri;
        SpotifyLink.player(st=>this._sdkState(st))
          .then(()=>SpotifyLink.play(src.uri, pending ?? (this._spWant?.uri === src.uri ? this._spWant.start : 0)))
          .catch(e=>this._extError('Spotify: ' + e.message));
      }
    }
    else if(this._sp && this._spKey === src.uri){
      const atEnd = this._spPos && this._spPos.dur && this._spPos.pos >= this._spPos.dur - 0.5;
      const pending = this._spSeek;
      this._spSeek = null;
      if(pending != null){ this._sp.resume(); setTimeout(()=>{ if(this._running && this._ext()?.uri === src.uri) this._sp.seek(pending); }, 300); }
      else if(this._spFromStart || atEnd){ this._spFromStart = false; this._sp.play(); }   // play() = 頭から
      else this._sp.resume();
    }
  },
  _extPause(){
    const src = this._ext();
    if(!src) return;
    try{
      if(src.kind === 'yt'){ if(this._ytReady) this._yt.pauseVideo(); }
      else if(src.kind === 'sc'){ if(this._scReady) this._sc.pause(); if(this._scPos) Object.assign(this._scPos, {pos:this._extPos(), at:performance.now(), paused:true}); }
      else if(this._sdk()) SpotifyLink.pause();
      else if(this._sp) this._sp.pause();
    }catch(e){}
  },
  _extPos(){
    const src = this._ext();
    if(src.kind === 'yt') return this._ytReady && this._ytWant?.id === src.id ? this._yt.getCurrentTime() || 0 : this._ytWant?.start || 0;
    const p = src.kind === 'sc' ? this._scPos : this._spPos;
    if(!p) return 0;
    return p.paused ? p.pos : Math.min(p.dur || Infinity, p.pos + (performance.now() - p.at) / 1000);
  },
  _extDur(){
    const src = this._ext();
    if(src.kind === 'yt') return this._ytReady && this._ytWant?.id === src.id ? this._yt.getDuration() || 0 : 0;
    return (src.kind === 'sc' ? this._scPos : this._spPos)?.dur || 0;
  },
  _extSeek(t){
    const src = this._ext();
    if(src.kind === 'yt'){ if(this._ytReady) this._yt.seekTo(t, true); }
    else if(src.kind === 'sc'){
      // 鳴らす前・読み込み中の seek は次の Play で当てる
      if(this._running && this._scReady && this._scKey === src.url) this._sc.seekTo(t * 1000); else this._scSeek = t;
      if(this._scPos) Object.assign(this._scPos, {pos:t, at:performance.now()});
    }
    else if(this._sdk()){
      this._spFromStart = false;
      if(this._sdkUri === src.uri) SpotifyLink.seek(t); else this._spSeek = t;   // まだ鳴らしていない曲は、次の Play でその位置から
      if(this._spPos) Object.assign(this._spPos, {pos:t, at:performance.now()});
    }
    else if(this._sp){
      this._spFromStart = false;
      // 一時停止中の seek は Spotify が読まないので、次の Play で当てる。
      if(this._running) this._sp.seek(t); else this._spSeek = t;
      if(this._spPos) Object.assign(this._spPos, {pos:t, at:performance.now()});
    }
  },
  // 言葉で YouTube / Spotify を検索する。キーの要る API は使わず、検索のページを開くだけ
  // (アプリ版は main.js が外部の URL を既定のブラウザで開く)。見つけた曲の URL は Add の欄へ貼る。
  search(kind, q){
    q = String(q || '').trim();
    if(!q){ toast(this._text('検索する曲名を入れてください')); return; }
    const url = kind === 'sp' ? 'https://open.spotify.com/search/' + encodeURIComponent(q)
      : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
    window.open(url, '_blank', 'noopener');
  },
  // アプリの中で YouTube を検索し、曲名・アーティスト・長さの一覧にする (サムネなし)。
  // Google ログイン中は music.php 経由で検索と長さを取得。未ログインなら検索のページを開く。
  // Spotify はログイン中だけアプリの中で (Web API の検索)、していなければ検索のページを開く。
  // 曲名で検索する。kind = 'yt' / 'sp' / 'all' (指定なし = YouTube と、ログイン中なら Spotify も。結果は交互に並べ、頭のアイコンで見分ける)。
  async searchIn(q, kind='all'){
    q = String(q || '').trim();
    if(!q){ toast(this._text('検索する曲名を入れてください')); return; }
    const can = {yt:typeof MusicLink !== 'undefined' && !!MusicLink.token(), sp:this._sdk()};
    const kinds = kind === 'all' ? ['yt', 'sp'].filter(k=>can[k]) : can[kind] ? [kind] : [];
    if(!kinds.length){
      if(kind !== 'sp' && typeof MusicLink !== 'undefined' && MusicLink.available()) toast(this._text('アプリ内の YouTube 検索は Account でログインしてください。検索ページを開きます'));
      this.search(kind === 'sp' ? 'sp' : 'yt', q); return;
    }
    const box = this.ui?.results;
    if(!box) return;
    box.hidden = false; box.replaceChildren(this._node('div', 'help', this._text('Searching…')));
    const res = await Promise.allSettled(kinds.map(k=>(k === 'sp' ? SpotifyLink.search(q) : this._searchYt(q)).then(rows=>rows.map(r=>({...r, kind:k})))));
    const lists = res.filter(r=>r.status === 'fulfilled').map(r=>r.value);
    if(!lists.length){ const e = res[0].reason; box.replaceChildren(this._node('div', 'help', this._text('検索できません: ') + (e?.message || e))); return; }
    const rows = [];
    for(let n = 0; n < Math.max(...lists.map(l=>l.length)); n++) for(const l of lists) if(l[n]) rows.push(l[n]);
    this._showResults(rows);
  },
  // YouTube Data API の search.list (100 ユニット) + videos.list (長さ・埋め込みの可否)
  async _searchYt(q){
    const api = (endpoint, params)=>MusicLink.request({endpoint, ...params});
    const s = await api('search', {part:'snippet', q, type:'video', videoCategoryId:'10', videoEmbeddable:'true', maxResults:15});
    const ids = (s.items || []).map(it=>it.id?.videoId).filter(Boolean);
    const v = ids.length ? await api('videos', {part:'snippet,contentDetails,status', id:ids.join(',')}) : {items:[]};
    const byId = new Map((v.items || []).map(it=>[it.id, it]));
    return ids.map(id=>byId.get(id)).filter(it=>it && it.status?.embeddable !== false).map(it=>{
      const sn = it.snippet || {}, txt = el=>{ const d = document.createElement('textarea'); d.innerHTML = el; return d.value; };
      let title = txt(sn.title || ''), artist = txt(sn.channelTitle || '').replace(/ - Topic$/, '');
      const m = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);   // 「アーティスト - 曲名」の題
      if(m && !/ - Topic$/.test(sn.channelTitle || '')){ artist = m[1]; title = m[2]; }
      const d = (it.contentDetails?.duration || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) || [];
      const sec = (+d[1] || 0) * 3600 + (+d[2] || 0) * 60 + (+d[3] || 0);
      return {url:'https://www.youtube.com/watch?v=' + it.id, title, artist, sec};
    });
  },
  // 検索の結果 (曲名 / アーティスト / 長さ。サムネなし)。押すとその曲を足す。
  _showResults(rows){
    const box = this.ui.results;
    box.replaceChildren();
    if(!rows.length){ box.append(this._node('div', 'help', this._text('見つかりません'))); return; }
    for(const r of rows){
      const b = this._node('button', 'set-result');
      b.type = 'button';
      b.append(this._node('span', 'set-result-i set-ico ' + (r.kind || 'yt'), ''), this._node('span', 'set-result-t', r.title), this._node('span', 'set-result-a', r.artist), this._node('span', 'set-result-d', this._time(r.sec)));
      b.addEventListener('click', ()=>{
        if(this.addUrl(r.url, r.title, {artist:r.artist, sec:r.sec})){ box.hidden = true; box.replaceChildren(); if(this.ui.addInput) this.ui.addInput.value = ''; }
      });
      box.append(b);
    }
  },
  // URL の曲を、選んでいる項目の次に足して選ぶ (曲名は YouTube なら読み込み時に入る)。
  addUrl(url, title, meta={}){
    const src = this.parseUrl(url);
    if(!src){ toast(this._text('YouTube / Spotify / SoundCloud の曲の URL を貼ってください (曲名なら Search で探す)')); return false; }
    const item = this._item('song', title || this._text('Song'));
    item.url = url.trim();
    if(meta.artist) item.artist = meta.artist;
    if(meta.sec) item.sec = Math.round(meta.sec);
    this._manualTracks.add(item.id);
    const index = this.index + 1;
    this.data.items.splice(index, 0, item);
    this.select(index, false); this._save();
    return true;
  },
  // ---- 秒数のジャンプ: 文の中の 1:23 / 1:02:03 を拾う (メモに貼った概要・コメントと、Load Timestamps で読んだもの) ----
  stamps(text, src=''){
    const out = [];
    for(const line of String(text || '').split(/\r?\n/)){
      const re = /(?<![\d:])(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?![\d:])/g;
      const hits = [...line.matchAll(re)];
      if(!hits.length) continue;
      const label = line.replace(re, ' ').replace(/^[\s\-–—:|.・,)\]]+|[\s\-–—:|(\[]+$/g, '').replace(/\s+/g, ' ').slice(0, 60);
      for(const m of hits){
        if(+m[3] > 59 || (m[1] && +m[2] > 59)) continue;
        out.push({t:(+m[1] || 0) * 3600 + (+m[2]) * 60 + (+m[3]), label, src});
      }
    }
    return out;
  },
  _marks(item){
    const seen = new Set(), list = [];
    for(const m of [...this.stamps(item.memo, 'memo'), ...(item.marks || [])]){
      if(seen.has(m.t)) continue;
      seen.add(m.t); list.push(m);
    }
    return list.sort((a, b)=>a.t - b.t);
  },
  _renderMarks(){
    const box = this.ui.marks, item = this.current();
    if(!box) return;
    box.replaceChildren();
    const marks = item ? this._marks(item) : [];
    box.hidden = !marks.length;
    for(const m of marks){
      const b = this._button('', ()=>this.jump(m.t), 'set-mark');
      b.append(this._node('span', 'set-mark-t', this._time(m.t)), this._node('span', 'set-mark-l', m.label));
      b.title = m.src === 'desc' ? this._text('概要から') : m.src === 'comment' ? this._text('コメントから') : this._text('メモから');
      box.append(b);
    }
  },
  jump(t){
    if(!this._track() && !this._ext()) return;
    this.seek(t);
    if(!this._running) this.play();
  },
  // music.php 経由で概要と上位コメントを読み、秒数を item.marks に入れる。キーはサーバーだけが持つ。
  async loadStamps(){
    const item = this.current(), src = this._ext(item);
    if(!item || src?.kind !== 'yt') return;
    if(typeof MusicLink === 'undefined' || !MusicLink.token()){ toast(this._text('Account でログインしてください。概要・コメントをメモに貼っても秒数で飛べます'), 7000); return; }
    const api = (endpoint, params)=>MusicLink.request({endpoint, ...params});
    try{
      const v = await api('videos', {part:'snippet', id:src.id});
      const marks = this.stamps(v.items?.[0]?.snippet?.description, 'desc');
      // コメントは切られている動画もある (そのときは概要だけ)。
      const c = await api('commentThreads', {part:'snippet', videoId:src.id, maxResults:100, order:'relevance', textFormat:'plainText'}).catch(()=>null);
      for(const th of c?.items || []) marks.push(...this.stamps(th.snippet?.topLevelComment?.snippet?.textOriginal, 'comment'));
      item.marks = marks.slice(0, 200);
      this._save(); this._renderMarks();
      toast(this._text('秒数を読みました: ') + this._marks(item).length);
    }catch(e){ toast(this._text('読めません: ') + (e.message || e), 6000); }
  },
  _build(){
    const pane = this.pane;
    this._extBoxes();
    for(const c of [...pane.childNodes]) if(c !== this._extBox) c.remove();   // 文字のノード (Loading…) も消す
    if(this._extBox.parentNode !== pane) pane.append(this._extBox);
    const above = (...nodes)=>this._extBox.before(...nodes);   // player より上 (箱は動かさない)
    const ui = this.ui = {};
    const head = this._node('div', 'pane-head');
    const h = this._node('h3', '', this._text('Music'));
    h.append(this._node('span', 'grow'));
    const file = this._node('input');
    file.type = 'file'; file.multiple = true; file.accept = 'audio/*'; file.hidden = true;
    file.addEventListener('change', ()=>{ this.importAudio(file.files); file.value = ''; });
    h.append(this._button('+ Audio', ()=>file.click()), this._button('Clear', ()=>this.clear()));
    ui.setTitle = this._input('text', this.data.title, value=>{ this.data.title = value; this._save(); });
    // Playlist Memo = プレイリスト全体のメモ (曲ごとの Memo とは別。本番中の段取り・連絡など自由に貼る)
    ui.setMemo = this._node('textarea'); ui.setMemo.rows = 4; ui.setMemo.value = this.data.memo;
    ui.setMemo.setAttribute('aria-label', this._text('Playlist Memo'));
    ui.setMemo.addEventListener('input', ()=>{ this.data.memo = ui.setMemo.value; this._save(); });
    head.append(h, file);
    above(head);
    // Add = URL を貼って Enter で曲を足す / 言葉を打って Search で検索のページを開く (見出しの直下に固定。曲が無くても常に出す)
    const add = this._node('div', 'section set-add');
    const addInput = this._node('input');
    addInput.type = 'text'; addInput.placeholder = this._text('YouTube / Spotify / SoundCloud の URL を貼る、または曲名で検索');
    addInput.setAttribute('aria-label', this._text('Add'));
    addInput.addEventListener('keydown', e=>{
      if(e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault(); e.stopPropagation();   // GARA の Enter (検索欄へ) に渡さない
      if(this.parseUrl(addInput.value)){ if(this.addUrl(addInput.value)) addInput.value = ''; }
      else this.searchIn(addInput.value);   // 言葉なら YouTube と (ログイン中なら) Spotify を検索
    });
    ui.addInput = addInput;
    addInput.addEventListener('paste', ()=>setTimeout(()=>{ if(this.parseUrl(addInput.value) && this.addUrl(addInput.value)) addInput.value = ''; }, 0));
    const addButtons = this._node('div', 'btnrow');
    addButtons.append(
      this._button('Add URL', ()=>{ if(this.addUrl(addInput.value)) addInput.value = ''; }),
      this._button('Search YouTube', ()=>this.searchIn(addInput.value || this.current()?.title, 'yt')),
      this._button('Search Spotify', ()=>this.searchIn(addInput.value || this.current()?.title, 'sp')));
    ui.results = this._node('div', 'set-results'); ui.results.hidden = true;
    add.append(addInput, addButtons, ui.results);
    head.append(add);   // 見出しと一緒に上端に固定 (pane-head は sticky)
    ui.notice = this._node('div', 'help set-notice');
    above(ui.notice);
    this._refreshNotice();
    const transport = this._node('div', 'section set-transport');
    const buttons = this._node('div', 'btnrow');
    ui.prev = this._button('⏮ Prev', ()=>this.step(-1));
    ui.play = this._button('▶ Play', ()=>this._running ? this.pause() : this.play());
    ui.next = this._button('⏭ Next', ()=>this.step(1));
    buttons.append(ui.prev, ui.play, ui.next);
    ui.name = this._node('div', 'set-now');
    ui.time = this._node('div', 'help set-time');
    ui.seekWrap = this._node('div', 'set-seek');
    ui.seek = this._input('range', 0, value=>this.seek(Number(value)));
    ui.seek.min = 0; ui.seek.max = 1; ui.seek.step = 0.01; ui.seek.dataset.stepFixed = '1';
    ui.seek.setAttribute('aria-label', this._text('Seek'));
    ui.seekWrap.append(ui.seek);
    ui.timer = this._node('div', 'set-timer');
    // Go To = 再生位置を打ち込んで飛ぶ (1:23 / 1:02:03 / 83 秒)。
    ui.goto = this._node('input'); ui.goto.type = 'text'; ui.goto.placeholder = '1:23';
    ui.goto.addEventListener('change', ()=>{
      const t = this._parseTime(ui.goto.value);
      if(!Number.isFinite(t)){ toast(this._text('時間は 1:23 や 83 の形で入れてください')); return; }
      this.seek(t); ui.goto.value = '';
    });
    ui.gotoRow = this._row('Go To', ui.goto);
    const volume = this._input('range', this._volume, value=>{
      this._volume = Number(value);
      if(this._monitor) this._monitor.gain.value = this._volume;
    });
    volume.min = 0; volume.max = 1; volume.step = 0.01;
    ui.volRow = this._row('Monitor Vol', volume);
    transport.append(buttons, ui.name, ui.time, ui.seekWrap, ui.gotoRow, ui.timer, ui.volRow);
    above(transport);
    // Playlist のブロック (見出しを押すと畳める): 曲の一覧・並べ替え・選んだ曲の欄・プレイリストの題とメモ
    const playlist = this._node('div', 'section set-playlist');
    playlist.append(this._node('h3', '', this._text('Playlist')));
    pane.append(playlist);
    ui.list = this._node('div', 'set-items');
    playlist.append(ui.list);
    const actions = this._node('div', 'btnrow set-actions');
    ui.up = this._button('↑ Up', ()=>this.move(-1));
    ui.down = this._button('↓ Down', ()=>this.move(1));
    ui.remove = this._button('Delete', ()=>this.remove());
    actions.append(ui.up, ui.down, ui.remove);
    playlist.append(actions);
    ui.editor = this._node('div', 'set-editor');   // 選んでいる曲の欄
    playlist.append(ui.editor);
    playlist.append(this._row('Playlist Title', ui.setTitle), this._row('Playlist Memo', ui.setMemo));
    // pane 自身への配線は再描画 / 言語切替で重ねない。
    if(!this._dropBound){
      this._dropBound = true;
      pane.addEventListener('dragover', e=>{
        if(![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy';
        pane.classList.add('set-drop');
      });
      pane.addEventListener('dragleave', e=>{ if(!pane.contains(e.relatedTarget)) pane.classList.remove('set-drop'); });
      pane.addEventListener('drop', e=>{
        e.preventDefault(); e.stopPropagation(); pane.classList.remove('set-drop');
        this.importAudio(e.dataTransfer.files);
      });
    }
  },
  _render(){
    if(!this.ui) return;
    this.ui.setTitle.value = this.data.title;
    if(document.activeElement !== this.ui.setMemo) this.ui.setMemo.value = this.data.memo;   // 打っている途中に書き戻さない
    this._renderSettings(); this._renderList(); this._renderEditor(); this._refreshTransport();
  },
  _renderSettings(){
    if($('#setShowVideo')) $('#setShowVideo').checked = !!this.data.showVideo;   // Settings タブの Show Video
  },
  _trackSelect(item){
    const select = this._node('select', 'set-track');
    select.setAttribute('aria-label', this._text('Audio') + ': ' + item.title);
    this._option(select, '', this._text('None'));
    for(const track of this.tracks.values()) this._option(select, track.id, track.name);
    select.value = this.tracks.has(item.trackId) ? item.trackId : '';
    select.addEventListener('change', ()=>{
      item.trackId = select.value || null;
      this._manualTracks.add(item.id);
      if(this.current() === item) this.select(this.index, this._running);
      else this._renderList();
      this._save();
    });
    return select;
  },
  _renderList(){
    const list = this.ui.list; list.replaceChildren();
    if(!this.data.items.length) list.append(this._node('div', 'help', this._text('上の欄で曲を検索するか URL を貼ると、曲が並びます。+ Audio で音源の取り込みも (ここへのドロップも可)。')));
    this.data.items.forEach((item,index)=>{
      const row = this._node('div', 'set-item' + (index === this.index ? ' current' : ''));
      const b = this._button('', ()=>this.select(index), 'set-result set-item-main');   // 検索結果と同じ行 (アイコン / 曲名・アーティスト / 長さ)
      b.setAttribute('aria-current', String(index === this.index));
      const type = this._text(item.type === 'song' ? 'Song' : item.type === 'mc' ? 'MC' : 'EN');
      const track = this._track(item);
      const ext = this._ext(item);
    const status = item.type !== 'song' || ext ? '' : track ? this._text('Audio')
        : !this._manualTracks.has(item.id) && this._candidates(item).length > 1 ? '?' : this._text('No audio');
      const sub = [item.artist, status, item.bpm ? String(item.bpm) + ' ' + this._text('BPM') : ''].filter(Boolean).join(' · ');
      b.append(ext ? this._node('span', 'set-result-i set-ico ' + ext.kind, '') : this._node('span', 'set-result-i set-kind', type),
        this._node('span', 'set-result-t', item.title || this._text('Untitled')),
        this._node('span', 'set-result-a', sub), this._node('span', 'set-result-d', item.sec ? this._time(item.sec) : ''));
      row.append(b);
      if(item.type === 'song' && !ext) row.append(this._trackSelect(item));
      list.append(row);
    });
    this.ui.up.disabled = this.index <= 0;
    this.ui.down.disabled = this.index < 0 || this.index >= this.data.items.length - 1;
    this.ui.remove.disabled = this.index < 0;
  },
  _renderEditor(){
    const editor = this.ui.editor; editor.replaceChildren();
    const item = this.current();
    editor.hidden = !item;
    if(!item) return;
    const title = this._input('text', item.title, value=>{
      item.title = value; this._save(); this._renderList(); this._refreshTransport();
    });
    const bpm = this._input('number', item.bpm, value=>{
      const b = Number(value);
      if(!Number.isFinite(b) || b < 0) return;
      item.bpm = b; this._save(); this._renderList();
    });
    bpm.min = 0; bpm.step = 0.1;
    const memo = this._node('textarea'); memo.rows = 3; memo.value = item.memo;
    memo.addEventListener('input', ()=>{ item.memo = memo.value; this._save(); this._renderMarks(); });
    // 秒数のジャンプ (メモ・Load Timestamps の 1:23 を押すとその位置から鳴らす)
    this.ui.marks = this._node('div', 'set-marks');
    editor.append(this._row('Title', title), this._row('BPM', bpm), this._row('Memo', memo), this.ui.marks);
    this._renderMarks();
    if(item.type === 'song'){
      // URL = YouTube / Spotify の曲の URL。入っていれば取り込んだ音源より優先する (確定 = change)。
      const url = this._node('input');
      url.type = 'url'; url.value = item.url || ''; url.placeholder = 'YouTube / Spotify URL';
      url.addEventListener('change', ()=>{
        const v = url.value.trim();
        if(v && !this.parseUrl(v)){ toast(this._text('YouTube / Spotify / SoundCloud の曲の URL を入れてください')); return; }
        item.url = v;
        this.select(this.index, this._running);
        this._save();
      });
      editor.append(this._row('URL', url));
      const find = this._node('div', 'btnrow set-search');
      if(this._ext(item)?.kind === 'yt' && typeof MusicLink !== 'undefined' && MusicLink.available()){
        find.append(this._button('Load Timestamps', ()=>this.loadStamps()));
        editor.append(find);
      }
      if(!this._ext(item)) editor.append(this._row('Audio', this._trackSelect(item)));
      else if(this._ext(item).kind === 'sp'){
        // 埋め込みは、このブラウザで Spotify にログインしていればフル尺、していなければ 30 秒のプレビュー。
        editor.append(this._node('div', 'help', this._sdk()
          ? this._text('Spotify にログイン中なので、GARA の player でフル尺で流れます。')
          : this._text((typeof MusicLink !== 'undefined' && MusicLink.available() ? 'Settings の Account と Spotify でログインするとフル尺で流れます (有料会員)。' : '') + '埋め込みの player は、このブラウザで Spotify にログインしていればフル尺、それ以外は 30 秒のプレビュー。')));
      }
    }
    editor.append(this._node('div', 'help', this._text('BPM は目安のメモ (テンポは Auto で拾います。0 で指定なし)。音源のない曲・MC・EN はタイマーを見ながら手動で Next を押してください。')));
  },
  _refreshTransport(){
    if(!this.ui) return;
    const ui = this.ui, item = this.current(), ext = this._ext(), position = this.position();
    const track = this._track() || ext;
    const duration = ext ? this._extDur() : track && Number.isFinite(this.el.duration) ? this.el.duration : 0;
    ui.play.textContent = this._text(this._running ? '⏸ Pause' : '▶ Play');
    ui.play.disabled = !item;
    ui.prev.disabled = this.index <= 0;
    ui.next.disabled = this.index < 0 || this.index >= this.data.items.length - 1;
    ui.name.textContent = item ? item.title || this._text('Untitled') : this._text('No item');
    ui.time.textContent = this._time(position) + ' / ' + (duration ? this._time(duration) : '—');
    ui.seekWrap.hidden = !track;
    ui.gotoRow.hidden = !track;
    ui.time.hidden = !track;
    ui.timer.hidden = !item || !!track;
    ui.timer.textContent = this._time(position);
    ui.volRow.hidden = !!ext;   // 埋め込みの音量は player 側で変える
    ui.seek.disabled = !duration;
    ui.seek.max = duration || 1;
    ui.seek.value = position;
    if(item && duration > 1 && Math.abs((item.sec || 0) - duration) > 1){ item.sec = Math.round(duration); this._save(); this._renderList(); }
  },
  move(delta){
    const target = this.index + delta;
    if(!this.current() || target < 0 || target >= this.data.items.length) return;
    const item = this.data.items.splice(this.index, 1)[0];
    this.data.items.splice(target, 0, item); this.index = target;
    this._save(); this._renderList(); this._refreshTransport();
  },
  remove(){
    const item = this.current();
    if(!item || !confirm(this._text('この項目を削除しますか？'))) return;
    const index = this.index, run = this._running;
    this.pause(); this._unload();
    this.data.items.splice(index, 1); this._manualTracks.delete(item.id);
    this.index = -1;
    if(this.data.items.length) this.select(Math.min(index, this.data.items.length - 1), run);
    else { this._extLoad(null); this._render(); }
    this._save();
  }
};
window.Setlist = Setlist;
window.addEventListener('DOMContentLoaded', ()=>Setlist.init());
