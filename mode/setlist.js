'use strict';

// セットリスト練習。音源・メモは端末の IndexedDB だけに保存する。
// 再生用の要素 / Context / stream は曲替えや Audio 入力の切替でも使い続ける。
const Setlist = {
  data: {title:'', memo:'', items:[], lockBpm:true},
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
  _bpmAuto: null,
  _writes: Promise.resolve(),
  _manualTracks: new Set(),
  _ready: false,

  _id(){ return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); },
  _item(type='song', title=''){
    return {id:this._id(), type, title, trackId:null, bpm:0, memo:''};
  },
  current(){ return this.data.items[this.index] || null; },
  _track(item=this.current()){ return item && item.type === 'song' ? this.tracks.get(item.trackId) : null; },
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
      if(item.type !== 'song' || this._manualTracks.has(item.id)) continue;
      const matches = this._candidates(item);
      item.trackId = matches.length === 1 ? matches[0].id : null;
    }
  },

  async init(){
    if(this.el || !$('#setlistPane')) return;
    this.pane = $('#setlistPane');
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
          this.data.lockBpm = this.data.lockBpm !== false;
          this.data.items = this.data.items.filter(i=>i && ['song','mc','break'].includes(i.type)).map(i=>({
            id:i.id || this._id(), type:i.type, title:String(i.title || ''), trackId:i.trackId || null,
            bpm:Number.isFinite(i.bpm) ? Math.max(0, i.bpm) : 0, memo:String(i.memo || '')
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
      // プリセット適用などで Auto が戻されても、曲の間は自動検出させない。
      if(this._bpmAuto !== null && BPM.auto){ BPM.auto = false; this._refreshBpm(); }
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
      : this._storageMessage || this._text('音源とセットはこのブラウザに保存されます。サーバーには送信しません。');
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
    if(!confirm(this._text('セットと取り込んだ音源をすべて削除しますか？'))) return;
    this.pause();
    this._unload();
    clearTimeout(this._saveTimer);
    this.data = {title:'', memo:'', items:[], lockBpm:true};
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
    if(!this._track()){
      this._timerStart = performance.now();
      this._lockBpm();
      this._refreshTransport();
      return;
    }
    try{
      this.stream();
      if(this.el.ended) this.seek(0);
      this._lockBpm();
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
    if(this._running && !this._track()) this._timerElapsed = this.position();
    this._running = false;
    ++this._runToken;
    if(this.el) this.el.pause();
    this._unlockBpm();
    this._refreshTransport();
    this._savePos();
  },
  position(){
    if(this._track()) return this.el.currentTime || 0;
    return this._timerElapsed + (this._running ? (performance.now() - this._timerStart) / 1000 : 0);
  },
  seek(time){
    if(!this._track() || !Number.isFinite(this.el.duration)) return;
    const t = Math.max(0, Math.min(this.el.duration, time));
    this.el.currentTime = t;
    this._refreshTransport();
    this._savePos();
  },
  _refreshBpm(){
    if(typeof UI !== 'undefined' && UI.refreshBPM) UI.refreshBPM();
    const auto = $('#bpmAuto');
    if(auto) auto.checked = BPM.auto;
  },
  _lockBpm(){
    const item = this.current();
    if(!this._running || !this.data.lockBpm || item?.type !== 'song' || !(item.bpm > 0)) return;
    if(this._bpmAuto === null) this._bpmAuto = BPM.auto;
    BPM.auto = false;
    BPM.setBpm(item.bpm);
    this._refreshBpm();
  },
  _unlockBpm(){
    if(this._bpmAuto === null) return;
    BPM.auto = this._bpmAuto;
    this._bpmAuto = null;
    this._refreshBpm();
  },
  _build(){
    const pane = this.pane;
    pane.replaceChildren();
    const ui = this.ui = {};
    const head = this._node('div', 'pane-head');
    const h = this._node('h3', '', this._text('Music'));
    h.append(this._node('span', 'grow'));
    const file = this._node('input');
    file.type = 'file'; file.multiple = true; file.accept = 'audio/*'; file.hidden = true;
    file.addEventListener('change', ()=>{ this.importAudio(file.files); file.value = ''; });
    h.append(this._button('+ Audio', ()=>file.click()), this._button('Clear', ()=>this.clear()));
    ui.setTitle = this._input('text', this.data.title, value=>{ this.data.title = value; this._save(); });
    // Set Memo = セット全体のメモ (曲ごとの Memo とは別。本番中の段取り・連絡など自由に貼る)
    ui.setMemo = this._node('textarea'); ui.setMemo.rows = 4; ui.setMemo.value = this.data.memo;
    ui.setMemo.setAttribute('aria-label', this._text('Set Memo'));
    ui.setMemo.addEventListener('input', ()=>{ this.data.memo = ui.setMemo.value; this._save(); });
    head.append(h, this._row('Set Title', ui.setTitle), this._row('Set Memo', ui.setMemo), file);
    pane.append(head);
    ui.notice = this._node('div', 'help set-notice');
    pane.append(ui.notice);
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
    const volume = this._input('range', this._volume, value=>{
      this._volume = Number(value);
      if(this._monitor) this._monitor.gain.value = this._volume;
    });
    volume.min = 0; volume.max = 1; volume.step = 0.01; volume.dataset.stepFixed = '1';
    transport.append(buttons, ui.name, ui.time, ui.seekWrap, ui.timer, this._row('Monitor Vol', volume));
    pane.append(transport);
    const settings = this._node('div', 'section');
    ui.lock = this._input('checkbox', '', ()=>{}); ui.lock.checked = this.data.lockBpm;
    ui.lock.addEventListener('change', ()=>{
      this.data.lockBpm = ui.lock.checked;
      this._unlockBpm(); this._lockBpm(); this._save();
    });
    settings.append(this._row('Lock BPM', ui.lock));
    pane.append(settings);
    ui.list = this._node('div', 'set-items');
    pane.append(ui.list);
    const actions = this._node('div', 'btnrow set-actions');
    for(const [type,label] of [['song','+ Song'],['mc','+ MC'],['break','+ EN']]){
      actions.append(this._button(label, ()=>{
        const item = this._item(type, this._text(type === 'song' ? 'Song' : type === 'mc' ? 'MC' : 'EN'));
        const index = this.index + 1;
        this.data.items.splice(index, 0, item);
        this.select(index, false); this._save();
      }));
    }
    ui.up = this._button('↑ Up', ()=>this.move(-1));
    ui.down = this._button('↓ Down', ()=>this.move(1));
    ui.remove = this._button('Delete', ()=>this.remove());
    actions.append(ui.up, ui.down, ui.remove);
    pane.append(actions);
    ui.editor = this._node('div', 'section set-editor');
    pane.append(ui.editor);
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
    this.ui.lock.checked = this.data.lockBpm;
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
    if(!this.data.items.length) list.append(this._node('div', 'help', this._text('+ Audio で音源を取り込むと曲が並びます (ここへのドロップも可)。下のボタンで項目を足せます。')));
    this.data.items.forEach((item,index)=>{
      const row = this._node('div', 'set-item' + (index === this.index ? ' current' : ''));
      const b = this._button('', ()=>this.select(index), 'set-item-main');
      b.setAttribute('aria-current', String(index === this.index));
      const type = this._text(item.type === 'song' ? 'Song' : item.type === 'mc' ? 'MC' : 'EN');
      const track = this._track(item);
      const status = item.type !== 'song' ? '' : track ? this._text('Audio')
        : !this._manualTracks.has(item.id) && this._candidates(item).length > 1 ? '?' : this._text('No audio');
      b.append(this._node('span', 'set-number', String(index + 1)), this._node('span', 'set-kind', type),
        this._node('span', 'set-item-title', item.title || this._text('Untitled')),
        this._node('span', 'set-status', status), this._node('span', 'set-bpm', item.bpm ? String(item.bpm) + ' ' + this._text('BPM') : ''));
      row.append(b);
      if(item.type === 'song') row.append(this._trackSelect(item));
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
    editor.append(this._node('h3', '', this._text('Item')));
    const title = this._input('text', item.title, value=>{
      item.title = value; this._save(); this._renderList(); this._refreshTransport();
    });
    const bpm = this._input('number', item.bpm, value=>{
      const b = Number(value);
      if(!Number.isFinite(b) || b < 0) return;
      item.bpm = b; this._unlockBpm(); this._lockBpm(); this._save(); this._renderList();
    });
    bpm.min = 0; bpm.step = 0.1;
    const memo = this._node('textarea'); memo.rows = 3; memo.value = item.memo;
    memo.addEventListener('input', ()=>{ item.memo = memo.value; this._save(); });
    editor.append(this._row('Title', title), this._row('BPM', bpm), this._row('Memo', memo));
    if(item.type === 'song') editor.append(this._row('Audio', this._trackSelect(item)));
    editor.append(this._node('div', 'help', this._text('BPM は 0 で指定なし。音源のない曲・MC・EN はタイマーを見ながら手動で Next を押してください。')));
  },
  _refreshTransport(){
    if(!this.ui) return;
    const ui = this.ui, item = this.current(), track = this._track(), position = this.position();
    const duration = track && Number.isFinite(this.el.duration) ? this.el.duration : 0;
    ui.play.textContent = this._text(this._running ? '⏸ Pause' : '▶ Play');
    ui.play.disabled = !item;
    ui.prev.disabled = this.index <= 0;
    ui.next.disabled = this.index < 0 || this.index >= this.data.items.length - 1;
    ui.name.textContent = item ? item.title || this._text('Untitled') : this._text('No item');
    ui.time.textContent = this._time(position) + ' / ' + (duration ? this._time(duration) : '—');
    ui.seekWrap.hidden = !track;
    ui.time.hidden = !track;
    ui.timer.hidden = !item || !!track;
    ui.timer.textContent = this._time(position);
    ui.seek.disabled = !duration;
    ui.seek.max = duration || 1;
    ui.seek.value = position;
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
    else this._render();
    this._save();
  }
};
window.Setlist = Setlist;
window.addEventListener('DOMContentLoaded', ()=>Setlist.init());
