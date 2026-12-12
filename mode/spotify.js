'use strict';
// Spotify (有料会員のフル尺)。PKCE でログインし (client secret は不要)、Web Playback SDK で GARA の中に player を 1 台作って鳴らす。
// Client ID は Google ログイン後にサーバーから取得。Spotify のトークンはこの端末の localStorage だけに置く。
// ログインしていないとき (ほかの人・公開版) は、Music タブは従来の埋め込み (30 秒のプレビュー) で鳴らす。
// 音は DRM で守られているので、Music 入力・音への反応・録画には入らない (YouTube と同じ)。
const MusicLink = {
  available(){ return typeof Account !== 'undefined' && Account.available() && !!document.getElementById('setAccountRow'); },
  token(){ return this.available() ? Account.token() : ''; },
  isAdmin(){ return !!this.token() && Account.user() !== 'guest' && Account.info()?.role === 'admin'; },
  async request(params, body){
    const token = this.token();
    if(!token) throw new Error('Account でログインしてください');
    const url = new URL(App._storeBase().replace(/store\.php$/, 'music.php'), location.href);
    url.search = new URLSearchParams(params).toString();
    const r = await fetch(url.href, {method:body === undefined ? 'GET' : 'POST', headers:{'X-User-Token':token, ...(body === undefined ? {} : {'Content-Type':'application/json'})}, ...(body === undefined ? {} : {body:JSON.stringify(body)}), cache:'no-store'});
    const j = await r.json().catch(()=>null);
    if(this.token() !== token) throw new Error('Account が変わりました。もう一度ログインしてください');
    if(r.status === 401) throw new Error('Account でログインしてください');
    if(!r.ok) throw new Error(j?.error || '音楽連携につながりません');
    if(!j) throw new Error('音楽連携の応答を読めません');
    return j;
  },
  // ローカルの role だけでは欄を出さず、サーバーが admin を確認できてから表示する。
  initSettings(){
    const el = id=>document.getElementById(id);
    const rows = ['setYtKeyRow', 'setSpClientRow'].map(el);
    const yt = el('setYtApiKey'), sp = el('setSpClientId');
    const buttons = ['setYtKeySave', 'setYtKeyClear', 'setSpClientSave'].map(el);
    if(rows.some(r=>!r) || !yt || !sp || buttons.some(b=>!b)) return;
    const controls = [yt, sp, ...buttons];
    const hide = ()=>{
      rows.forEach(r=>{ r.style.display = 'none'; });
      yt.value = ''; yt.placeholder = ''; sp.value = '';
      controls.forEach(b=>{ b.disabled = true; });
    };
    hide();
    if(!this.isAdmin()) return;
    const token = this.token();
    const current = ()=>this.isAdmin() && this.token() === token;
    const show = (cfg, kind)=>{
      if(!current()){ hide(); return; }
      if(kind !== 'yt') sp.value = cfg.spotifyClientId;
      if(kind !== 'sp'){
        yt.value = '';
        yt.placeholder = cfg.youtubeKeyConfigured ? '設定済み (末尾 ' + cfg.youtubeKeyLast4 + ')・空欄で保持' : '未設定';
        el('setYtKeyClear').dataset.configured = cfg.youtubeKeyConfigured ? '1' : '';
      }
      rows.forEach(r=>{ r.style.display = ''; });
    };
    const enable = ()=>{
      if(!current()){ hide(); return; }
      controls.forEach(b=>{ b.disabled = false; });
      el('setYtKeyClear').disabled = !el('setYtKeyClear').dataset.configured;
    };
    const save = async(kind, clear=false)=>{
      if(!current()){ hide(); return; }
      controls.forEach(b=>{ b.disabled = true; });
      try{
        const body = kind === 'sp' ? {spotify_client_id:sp.value} : clear ? {clear_youtube_api_key:true} : {youtube_api_key:yt.value};
        const cfg = await this.request({admin:'1'}, body);
        if(!current()){ hide(); return; }
        show(cfg, kind);
        toast(I18n.t(clear ? 'YouTube のキーを削除しました' : '音楽連携の設定を保存しました'));
      }catch(e){ toast(e.message, 6000); }
      finally{ enable(); }
    };
    el('setSpClientSave').addEventListener('click', ()=>App._confirm(I18n.t(sp.value.trim()
      ? '共有の Spotify Client ID を入力した値で上書きしますか？ 全員の次回ログインから使われ、元に戻すには以前の ID の再入力が必要です。'
      : '共有の Spotify Client ID を削除し、連携を無効にしますか？ 再開するには Client ID の再入力が必要です。'), ()=>save('sp')));
    el('setYtKeySave').addEventListener('click', ()=>{
      if(!yt.value.trim()){ save('yt'); return; }   // 空欄は既存のキーを保持する
      App._confirm(I18n.t('共有の YouTube API キーを入力した値で上書きしますか？ 全員に反映され、元に戻すには以前のキーの再入力が必要です。'), ()=>save('yt'));
    });
    el('setYtKeyClear').addEventListener('click', ()=>App._confirm(I18n.t('共有の YouTube API キーを削除しますか？ 全員の検索・タイムスタンプ取得が使えなくなり、再開にはキーの再入力が必要です。'), ()=>save('yt', true)));
    window.addEventListener('storage', e=>{ if(e.key === null || ['vj.authToken','vj.authInfo'].includes(e.key)) hide(); });
    window.addEventListener('pagehide', hide);
    this.request({admin:'1'}).then(cfg=>{ show(cfg); enable(); }, e=>{ hide(); toast(e.message, 6000); });
  },
};
const SpotifyLink = {
  SCOPES: 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state',
  _tok(){ try{ return JSON.parse(localStorage.getItem('vj.spToken') || 'null'); }catch(e){ return null; } },
  linked(){ const t = this._tok(); return !!(MusicLink.token() && t?.clientId && t?.refresh && t.accountUser === Account.info()?.user); },
  _redirect(){ return new URL('spotify-callback.html', location.href.split(/[?#]/)[0]).href; },
  _b64url(buf){ return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  _listeners: new Set(),
  onChange(fn){ this._listeners.add(fn); },
  _changed(){ for(const fn of this._listeners){ try{ fn(); }catch(e){ console.warn(e); } } },

  // ---- ログイン (PKCE)。小窓で許可の画面を開き、spotify-callback.html が結果を localStorage に書く ----
  async login(){
    if(!MusicLink.token()) throw new Error('Account でログインしてください');
    if(this._loggingIn) return;
    this._loggingIn = true;
    // クリック中に小窓を確保する (設定を fetch したあとではポップアップ制限にかかる)。
    let w;
    try{
      w = window.open('about:blank', 'spauth', 'width=480,height=760');
      if(!w) throw new Error('ログインの窓を開けません (ポップアップを許可してください)');
      const accountToken = MusicLink.token();
      const cfg = await MusicLink.request({cfg:'1'}), id = cfg.spotifyClientId;
      if(!id) throw new Error('Spotify はまだ設定されていません。管理者に連絡してください');
      const verifier = this._b64url(crypto.getRandomValues(new Uint8Array(48)));
      const challenge = this._b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      const state = this._b64url(crypto.getRandomValues(new Uint8Array(12)));
      localStorage.removeItem('vj.spAuthResult');
      const url = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
        client_id:id, response_type:'code', redirect_uri:this._redirect(), scope:this.SCOPES,
        code_challenge_method:'S256', code_challenge:challenge, state,
      });
      w.location.href = url;
      const result = await new Promise((resolve, reject)=>{
        const t0 = Date.now();
        const iv = setInterval(()=>{
          const raw = localStorage.getItem('vj.spAuthResult');
          if(raw){ clearInterval(iv); localStorage.removeItem('vj.spAuthResult'); try{ resolve(JSON.parse(raw)); }catch(e){ reject(e); } }
          else if(w.closed){ clearInterval(iv); reject(new Error('ログインの窓を閉じました')); }
          else if(Date.now() - t0 > 5 * 60e3){ clearInterval(iv); reject(new Error('ログインが時間切れです')); }
        }, 300);
      });
      if(result.error) throw new Error(result.error);
      if(result.state !== state) throw new Error('ログインの照合に失敗しました');
      if(MusicLink.token() !== accountToken) throw new Error('Account が変わりました。もう一度ログインしてください');
      await this._token({grant_type:'authorization_code', code:result.code, redirect_uri:this._redirect(), client_id:id, code_verifier:verifier});
      this._changed();
    }catch(e){ try{ w?.close(); }catch(_){} throw e; }
    finally{ this._loggingIn = false; }
  },
  logout(){
    localStorage.removeItem('vj.spToken');
    try{ this._player?.disconnect(); }catch(e){}
    this._player = null; this._device = null; this._ready = null;
    this._changed();
  },
  async _token(params){
    const accountToken = MusicLink.token(), accountUser = Account.info()?.user;
    const r = await fetch('https://accounts.spotify.com/api/token', {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams(params)});
    const j = await r.json().catch(()=>({}));
    if(!r.ok){
      if(params.grant_type === 'refresh_token' && j.error === 'invalid_grant') this.logout();   // 取り消された・期限切れ = ログインし直し
      throw new Error(j.error_description || j.error || ('token ' + r.status));
    }
    // 鍵は回すたびに新しい refresh token が来ることがある (来なければ前のものを使い続ける)。
    if(!accountToken || MusicLink.token() !== accountToken) throw new Error('Account が変わりました。もう一度ログインしてください');
    const prev = this._tok();
    localStorage.setItem('vj.spToken', JSON.stringify({clientId:params.client_id, accountUser, access:j.access_token, refresh:j.refresh_token || prev?.refresh, exp:Date.now() + (j.expires_in || 3600) * 1000}));
    return j.access_token;
  },
  async access(){
    const t = this._tok();
    if(!this.linked()) throw new Error('Account と Spotify にログインしてください');
    if(t.access && Date.now() < t.exp - 60e3) return t.access;
    if(!this._refreshing) this._refreshing = this._token({grant_type:'refresh_token', refresh_token:t.refresh, client_id:t.clientId}).finally(()=>{ this._refreshing = null; });
    return this._refreshing;
  },
  async api(path, opt={}){
    const r = await fetch('https://api.spotify.com/v1/' + path, {...opt, headers:{Authorization:'Bearer ' + await this.access(), ...(opt.body ? {'Content-Type':'application/json'} : {}), ...(opt.headers || {})}});
    if(r.status === 204) return null;
    const j = await r.json().catch(()=>null);
    if(!r.ok) throw new Error(j?.error?.message || ('Spotify ' + r.status));
    return j;
  },
  // 開発中のアプリの search は limit が 10 まで (2026-02 の Spotify の変更。超えると Invalid limit)
  async search(q){
    const j = await this.api('search?' + new URLSearchParams({q, type:'track', limit:10}));
    return (j?.tracks?.items || []).map(t=>({url:t.external_urls?.spotify || ('https://open.spotify.com/track/' + t.id), title:t.name, artist:(t.artists || []).map(a=>a.name).join(', '), sec:Math.round((t.duration_ms || 0) / 1000)}));
  },

  // ---- player (Web Playback SDK)。onState に { uri, pos, dur, paused, ended } を渡す ----
  player(onState){
    this._onState = onState;
    if(this._ready) return this._ready;
    this._ready = new Promise((resolve, reject)=>{
      const make = ()=>{
        const p = this._player = new Spotify.Player({name:'GARA', volume:1, getOAuthToken:cb=>{ this.access().then(cb, e=>console.warn('[spotify]', e)); }});
        p.addListener('ready', ({device_id})=>{ this._device = device_id; resolve(p); });
        p.addListener('not_ready', ()=>{ this._device = null; });
        for(const ev of ['initialization_error', 'authentication_error', 'account_error', 'playback_error'])
          p.addListener(ev, ({message})=>{ console.warn('[spotify]', ev, message); if(ev !== 'playback_error'){ this._ready = null; reject(new Error(message)); } this._onError?.(ev, message); });
        p.addListener('player_state_changed', s=>{
          if(!s) return;
          const cur = s.track_window?.current_track, prev = s.track_window?.previous_tracks || [];
          // Spotify は曲を別の版 (リマスターなど、別の URI) に差し替えて鳴らすことがあるので、差し替え元 (linked_from) も見る。
          const uri = t=>t?.linked_from?.uri || t?.uri;
          // 1 曲だけを鳴らすので、終わると止まって位置 0 になり、その曲が previous_tracks に移る。
          const ended = s.paused && s.position === 0 && prev.some(t=>uri(t) === this._want || t.uri === this._want);
          this._onState?.({uri:cur && (cur.uri === this._want ? cur.uri : uri(cur)), pos:s.position / 1000, dur:s.duration / 1000, paused:s.paused, ended});
        });
        p.connect().then(ok=>{ if(!ok){ this._ready = null; reject(new Error('Spotify の player に接続できません')); } });
      };
      if(window.Spotify?.Player) make();
      else {
        window.onSpotifyWebPlaybackSDKReady = make;
        const s = document.createElement('script');
        s.src = 'https://sdk.scdn.co/spotify-player.js';
        s.onerror = ()=>{ this._ready = null; reject(new Error('Spotify の SDK を読み込めません')); };
        document.head.append(s);
      }
    });
    return this._ready;
  },
  // uri を pos 秒から鳴らす (この端末の GARA の player で)。
  async play(uri, pos=0){
    const p = await this._ready;
    try{ p.activateElement?.(); }catch(e){}
    this._want = uri;
    await this.api('me/player/play?device_id=' + encodeURIComponent(this._device), {method:'PUT', body:JSON.stringify({uris:[uri], position_ms:Math.round(pos * 1000)})});
  },
  pause(){ return this._player?.pause(); },
  resume(){ try{ this._player?.activateElement?.(); }catch(e){} return this._player?.resume(); },
  seek(sec){ return this._player?.seek(Math.round(sec * 1000)); },
};
