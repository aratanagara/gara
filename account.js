// アカウント (Google ログイン、2026-12-11〜)。サーバーは presets/auth-login.php (ログイン。Basic 認証の内側) と presets/auth.php (状態・結果の受け取り)。
//   ログインは既定のブラウザ (アプリ版) か小窓 (ブラウザ版) で Google の画面を開き、一回限りの合言葉 (nonce) で
//   auth.php をポーリングして結果 (サーバーが署名したセッションのトークン) を受け取る。トークンはこの端末の localStorage だけに置き、
//   共有ストアへの保存のたびに X-User-Token で送る (App._storeHeaders)。ログインすると User をそのアカウントに切り替える。
//   公開版 gara (github.io) では使わない (ログインの窓口が無い)。
const Account = {
  // 同期時の印で file:// / 独自ホストでも公開版を識別する。判定はここに集約。
  available(){ return !document.documentElement.hasAttribute('data-gara-public') && !/\.github\.io$/.test(location.hostname); },
  token(){ try{ return localStorage.getItem('vj.authToken') || ''; }catch(_){ return ''; } },
  info(){ try{ return JSON.parse(localStorage.getItem('vj.authInfo') || 'null'); }catch(_){ return null; } },
  // Settings の Account 欄の表示 (= いまの User)。未ログインは guest
  label(){ const i = this.info(); return this.token() && i ? (i.name || i.user) + ' (' + i.user + ')' : 'guest'; },
  // 端末の控えは署名トークンの User に従う。署名の検査は起動時の /me と保存時にサーバーが行う。
  user(){
    if(!this.available()) return 'guest';
    try{
      const part = this.token().split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
      const d = JSON.parse(atob(part));
      return d.e > Date.now()/1000 && /^[a-z0-9]{1,32}$/.test(d.u) && d.u !== 'shared' ? (d.u === 'aratanagara' ? '' : d.u) : 'guest';
    }catch(e){ return 'guest'; }
  },
  async restore(){
    if(!this.token() || !this.available() || Net.offline()) return;
    try{
      const r = await Net.fetch(this._url('me=1'), {headers:{'X-User-Token':this.token()}, cache:'no-store'});
      if(r.status === 401){
        localStorage.removeItem('vj.authToken'); localStorage.removeItem('vj.authInfo'); Prefs.switchUser('guest');
      } else if(r.ok){
        const d = await r.json(), old = this.info();
        localStorage.setItem('vj.authInfo', JSON.stringify({user:d.user, role:d.role, name:old && old.name || d.user}));
        Prefs.switchUser(d.user === 'aratanagara' ? '' : d.user);
      }
    }catch(e){} // オフラインでは期限内のログインセッションの控えを使う
  },
  _url(q){ return new URL(App._storeBase().replace(/store\.php$/, 'auth.php') + '?' + q, location.href).href; },
  _busy: false,
  async login(){
    if(!this.available() || this._busy) return;
    this._busy = true;
    try{
      // サーバーに Google ログインの設定がまだ無ければ、設定の画面 (presets/auth-setup.php。Basic 認証の内側) を開く
      let st = null;
      try{ st = await fetch(this._url('status=1'), {cache:'no-store'}).then(r => r.ok ? r.json() : null); }catch(_){}
      if(!st){ toast(I18n.t("ログインの窓口につながりません")); return; }
      if(!st.configured){
        window.open(this._url('').replace(/auth\.php\?$/, 'auth-setup.php'), 'gauthsetup');
        toast(I18n.t("Google ログインはまだ設定されていません。開いた画面で設定してから、もう一度押してください"));
        return;
      }
      const a = new Uint8Array(32); crypto.getRandomValues(a);
      const nonce = Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
      window.open(this._url('start=' + nonce).replace('/auth.php?', '/auth-login.php?'), 'gauth', 'width=480,height=720');   // ログインは Basic 認証の内側 (通った人だけがアカウントを作れる)
      toast(I18n.t("開いた画面で Google にログインしてください"));
      const t0 = Date.now();
      while(Date.now() - t0 < 600000){
        await new Promise(r => setTimeout(r, 1500));
        let d = null;
        try{ d = await fetch(this._url('poll=' + nonce), {cache:'no-store'}).then(r => r.ok ? r.json() : null); }catch(_){}
        if(d && d.token) return await this._signedIn(d);
        if(d && d.error) break;
      }
      toast(I18n.t("ログインできませんでした"));
    }finally{ this._busy = false; }
  },
  async _signedIn(d){
    const u = d.user === 'aratanagara' ? '' : d.user;
    // 旧アカウントの保存は旧トークンで送り切る。失敗なら新しい User へ切り替えない。
    if(u !== Prefs.user() && !(await App.settleDefs())) return;
    if(App._visibilitySaving) await App._visibilitySaving;
    localStorage.setItem('vj.authToken', d.token);
    localStorage.setItem('vj.authInfo', JSON.stringify({user:d.user, name:d.name, role:d.role}));
    Prefs.switchUser(u);
    location.reload();
  },
  // Settings の確認後に呼ぶ。端末だけの保存を捨てる確認も同じダイアログを使う。
  async logout(askDiscard){
    if(!(await App.settleDefs(askDiscard))) return;
    if(App._visibilitySaving) await App._visibilitySaving;
    localStorage.removeItem('vj.authToken');
    localStorage.removeItem('vj.authInfo');
    Prefs.switchUser('guest');
    location.reload();
  }
};
