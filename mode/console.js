'use strict';
/* Console パネル (アプリ版だけ。トップバーの Console で開く。開閉は ui-settings.js の bindSubPanes)。
   本番中の微修正を Claude Code に頼む: 依頼の文を desktop/claude.js (/__claude) へ送り、素材フォルダで claude -p を動かす。
   返事の ```gara ブロック = いま動いているページへの操作 (BPM を 200 に、調べるためのコードなど)。届いた時点でページの中で実行し、
   結果を添えて自動で続きを頼む (Claude が結論だけを返すまで、最大 AUTO_ROUNDS 往復。Esc / Stop で止まる)。
   依頼には [GARA の状態] (BPM・スロット・クロスフェード) を先頭に付ける。
   返ってくる session_id を控え、次の依頼は同じ会話に続ける (--resume。New で新しい会話)。
   返ってくる stream-json の行を読んで、Claude の返事と使ったツール (書き換えたファイル) をログに出す。
   終わったら素材の一覧を読み直し (UI.reloadMedia)、書き換えたファイルを挙げる。json などページが読み込み時に読むものは Reload Page で反映する。
   宛先にセッションを選ぶと、Reason Network で aratanagara/gara-console からそのセッションへ依頼を送り (/__claude/send)、
   返事を /__claude/listen で待ってログに出す (文脈を持った作業中のセッションが直す)。
   DevTools = 開発者ツールの開閉 (desktop/main.js の setWindowOpenHandler が about:blank#gara-devtools を受ける) */
const ConsolePane = {
  _token: '',
  _busy: false,
  _listenUntil: 0,   // セッションの返事を待つ期限 (送ってから 15 分)
  _listening: false,

  _el(id){ return document.getElementById(id); },
  _log(text, cls){
    this._group = null;   // ほかの行が入ったらツールのまとめを区切る
    const d = document.createElement('div');
    if(cls) d.className = cls;
    d.textContent = text;
    const log = this._el('conLog'), sc = this._scroller(log);
    // 末尾を見ているとき (と自分の依頼) だけ末尾へ送る。上を読み返している間は動かさない
    const stick = cls === 'you' || !sc || sc.scrollHeight - sc.scrollTop - sc.clientHeight < 48;
    log.appendChild(d);
    if(stick && sc) sc.scrollTop = sc.scrollHeight;
    return d;
  },
  _scroller(el){
    for(let e = el.parentElement; e; e = e.parentElement){
      const oy = getComputedStyle(e).overflowY;
      if((oy === 'auto' || oy === 'scroll') && e.scrollHeight > e.clientHeight) return e;
    }
    return null;
  },
  // Claude Code の会話 (session_id)。Reload Page をまたいで続ける
  get _session(){ try{ return sessionStorage.getItem('gara.console.session') || ''; }catch(_){ return ''; } },
  set _session(v){ try{ v ? sessionStorage.setItem('gara.console.session', v) : sessionStorage.removeItem('gara.console.session'); }catch(_){} },
  _runs: [],   // 前回の依頼のあとに実行した操作の結果 (次の依頼に添える)
  // UI の部品に値を入れて、手で動かしたときと同じ input / change を流す (FX の値の名前 = data-midi-key の *:__post__<キー>、または部品の id)
  set(key, value){
    const el = document.querySelector('[data-midi-key="*:__post__' + CSS.escape(key) + '"]') || document.getElementById(key);
    if(!el) throw new Error(I18n.t('部品が見つかりません: ') + key);
    if(el.type === 'checkbox') el.checked = !!value; else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return key + ' = ' + (el.type === 'checkbox' ? el.checked : el.value);
  },
  async _runGara(code){
    this._log(code, 'code');
    let note;
    try{
      const v = await new Function('garaSet', 'return (async () => {\n' + code + '\n})()')((k, v) => this.set(k, v));
      note = v === undefined ? 'OK' : typeof v === 'string' ? v : JSON.stringify(v);
      this._log('▶ ' + note.slice(0, 500), 'tool');
    }catch(e){
      note = I18n.t('失敗: ') + e.message;
      this._log('▶ ' + note, 'err');
    }
    this._runs.push(note.slice(0, 1500));
    this._ranThisTurn = (this._ranThisTurn || 0) + 1;
  },
  _state(){
    const pn = k => { try{ const i = UI.activePresetIdx[k]; return i >= 0 && PRESETS[i] ? PRESETS[i].name : I18n.t('なし'); }catch(_){ return '?'; } };
    try{
      return 'BPM ' + BPM.bpm.toFixed(1) + (BPM.auto ? ' (Auto)' : '') + ' / Slot A: ' + pn('A') + ' / Slot B: ' + pn('B') +
        ' / Crossfade ' + (document.getElementById('cf') || {}).value + ' / ' + I18n.t('選択 ') + (App.slotBoth ? 'A+B' : App.activeSlot);
    }catch(_){ return '?'; }
  },
  // desktop/ を書き換えたあとの再ビルドの結果 (GARA が開き直したあと、一度だけ見せる)
  _showBuild(b){
    if(!b) return;
    try{ if(sessionStorage.getItem('gara.console.build') === String(b.at)) return; sessionStorage.setItem('gara.console.build', String(b.at)); }catch(_){}
    this._log(I18n.t('再ビルド (') + (b.files || []).join(', ') + ')', 'tool');
    if(b.log) this._log(b.log, /✓ \/Applications\/GARA\.app を差分で更新|✓ GARA を開き直しました/.test(b.log) ? 'dim' : 'err');
  },
  newChat(){
    if(this._busy) return;
    this._session = '';
    this._el('conLog').replaceChildren();
    this._log(I18n.t('新しい会話を始めます。'), 'dim');
  },
  // 続けて使ったツールは 1 行にまとめる (「▸ Grep 10 · Read 8 — 最後のファイル」。押すと一覧が開く)
  _group: null,
  _toolItem(name, file){
    let g = this._group;
    if(!g || !g.el.isConnected){
      const el = this._log('', 'tool tool-group');
      const head = document.createElement('div'), items = document.createElement('div');
      head.className = 'tg-head'; items.className = 'tg-items';
      el.append(head, items);
      el.addEventListener('click', () => { if(!String(getSelection())) el.classList.toggle('open'); });   // 字を選んだときは開閉しない
      g = this._group = { el, head, items, counts: {} };
    }
    g.counts[name] = (g.counts[name] || 0) + 1;
    const it = document.createElement('div'); it.textContent = name + (file ? ' ' + file : ''); g.items.appendChild(it);
    g.head.textContent = Object.entries(g.counts).map(([k, n]) => k + (n > 1 ? ' ' + n : '')).join(' · ') + (file ? ' — ' + file.split('/').pop() : '');
  },
  _setBusy(on){
    this._busy = on;
    this._el('conSend').disabled = !this._token;   // 実行中に送ると、いまの依頼を止めて新しい依頼を送る
    this._el('conStop').disabled = !on;
  },

  async open(){
    if(this._token && !this._busy) return;
    const note = this._el('conNote');
    try{
      const r = await fetch('__claude', { cache: 'no-store' });
      const d = await r.json();
      this._token = d.available ? d.token : '';
      note.dataset.root = d.root || '';
      note.textContent = d.available
        ? I18n.t('素材フォルダ (') + d.root + I18n.t(') のファイルを Claude Code が書き換えます。シェル・push・デプロイはしません。')
        : I18n.t('Claude Code を使えません (claude コマンドか素材フォルダが見つかりません)');
      if(d.busy) this._setBusy(true);
      if(d.available) this.loadSessions();
      this._showBuild(d.lastBuild);
    }catch(e){
      this._token = '';
      note.textContent = I18n.t('Claude Code を使えません (アプリ版だけの機能です)');
    }
    this._setBusy(this._busy);
  },

  _headers(json){
    const h = { 'X-GARA-Token': this._token };
    if(json) h['Content-Type'] = 'application/json';
    return h;
  },
  // Reason Network で届くセッションを宛先の選択肢へ
  async loadSessions(){
    const sel = this._el('conTarget'), keep = sel.value;
    try{
      const d = await (await fetch('__claude/sessions', { headers: this._headers() })).json();
      if(!d.ok) throw new Error(d.error || '');
      sel.length = 1;
      for(const x of d.sessions){
        const o = document.createElement('option');
        o.value = x.address;
        o.textContent = x.name + ' (' + x.agent + ' · ' + x.status + ')';
        sel.appendChild(o);
      }
      if([...sel.options].some(o => o.value === keep)) sel.value = keep;
    }catch(e){ this._log(I18n.t('セッションの一覧を読めません: ') + e.message, 'err'); }
  },
  async _sendSession(to, prompt){
    this._log('> ' + to + ': ' + prompt, 'you');
    try{
      const r = await fetch('__claude/send', { method: 'POST', headers: this._headers(true), body: JSON.stringify({ to, text: prompt }) });
      const d = await r.json();
      if(!d.ok) throw new Error(d.error || ('HTTP ' + r.status));
      this._log(I18n.t('送りました。返事を待っています…'), 'dim');
      this._listenUntil = Date.now() + 15 * 60 * 1000;
      this._listen();
    }catch(e){ this._log(I18n.t('失敗: ') + e.message, 'err'); }
  },
  // 返事を 1 通ずつ待つ (期限まで繰り返す)
  async _listen(){
    if(this._listening) return;
    this._listening = true;
    try{
      while(Date.now() < this._listenUntil){
        let d = null;
        try{ d = await (await fetch('__claude/listen', { headers: this._headers() })).json(); }catch(_){ await new Promise(r => setTimeout(r, 3000)); continue; }
        if(d && d.message){
          const m = /<reason-message from="([^"]+)"[^>]*>\n?([\s\S]*?)<\/reason-message>/.exec(d.message);   // 枠と案内文を外す
          this._log(m ? m[1].split('/').pop() + ': ' + m[2].trim() : d.message, 'tool'); this._log(I18n.t('書き換えがあれば Reload Page で反映します。'), 'dim'); }
      }
    }finally{ this._listening = false; }
  },
  async send(){
    const box = this._el('conPrompt');
    const prompt = box.value.trim();
    if(!prompt || !this._token) return;
    const to = this._el('conTarget').value;
    if(to){ box.value = ''; return this._sendSession(to, prompt); }
    if(this._busy){ await this.stop(); while(this._busy) await new Promise(r => setTimeout(r, 50)); }
    this._log('> ' + prompt, 'you');
    box.value = '';
    return this._run(prompt, 0);
  },
  // 1 回の依頼。```gara を実行した返事なら、その結果を添えて自動で続きを頼む (Claude が結論だけを返すまで。最大 AUTO_ROUNDS 往復)
  AUTO_ROUNDS: 6,
  async _run(prompt, round){
    this._setBusy(true);
    this._ranThisTurn = 0;
    this._group = null;
    const changed = new Set();
    const wait = this._log(I18n.t('実行中… (Esc で中断)'), 'dim');
    const ac = this._abort = new AbortController();
    try{
      const r = await fetch('__claude', { method: 'POST', signal: ac.signal, headers: Object.assign({ 'X-GARA-Token': this._token, 'Content-Type': 'text/plain; charset=utf-8' }, this._session ? { 'X-GARA-Session': this._session } : {}),
        body: '[GARA の状態] ' + this._state() + '\n' + (this._runs.length ? '[前回の操作の結果] ' + this._runs.join(' / ') + '\n' : '') + '\n' + prompt });
      this._runs = [];
      if(!r.ok){ const d = await r.json().catch(() => ({})); throw new Error(d.error || ('HTTP ' + r.status)); }
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = '';
      for(;;){
        const { value, done } = await reader.read();
        if(done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while((i = buf.indexOf('\n')) >= 0){
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if(line) await this._event(line, changed);
        }
      }
      if(buf.trim()) await this._event(buf.trim(), changed);
    }catch(e){
      this._log(ac.signal.aborted ? I18n.t('中断しました') : I18n.t('失敗: ') + e.message, ac.signal.aborted ? 'dim' : 'err');
    }finally{
      wait.remove();
      this._abort = null;
      this._setBusy(false);
    }
    if(changed.size){
      this._log(I18n.t('書き換えたファイル: ') + [...changed].join(', '), 'tool');
      try{ await UI.reloadMedia(); }catch(_){}
      this._log(I18n.t('素材の一覧は読み直しました。json などは Reload Page で反映します。'), 'dim');
    }
    if(!ac.signal.aborted && this._ranThisTurn && this._session){
      if(round + 1 >= this.AUTO_ROUNDS){ this._log(I18n.t('自動の続きは ') + this.AUTO_ROUNDS + I18n.t(' 往復で止めました。続けるなら指示してください。'), 'dim'); return; }
      this._log(I18n.t('↻ 実行結果を返して続けます'), 'dim');
      return this._run('(自動) 前の操作の結果を見て、依頼を最後まで続けてください。ユーザーに結果を尋ねない。', round + 1);
    }
  },

  // stream-json の 1 行
  async _event(line, changed){
    let ev;
    try{ ev = JSON.parse(line); }catch(_){ this._log(line, 'dim'); return; }
    if(ev.session_id) this._session = ev.session_id;
    if(ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)){
      for(const c of ev.message.content){
        if(c.type === 'text' && c.text.trim()){
          const codes = [];
          const text = c.text.replace(/```gara[^\n]*\n([\s\S]*?)```/g, (_, code) => { codes.push(code.trim()); return ''; }).trim();
          if(text) this._log(text);
          for(const code of codes) await this._runGara(code);
        }
        else if(c.type === 'tool_use'){
          const inp = c.input || {}, file = inp.file_path || inp.path || inp.pattern || '';
          const root = (this._el('conNote').dataset.root || '');
          const rel = file && root && file.startsWith(root) ? file.slice(root.length + 1) : file;
          this._toolItem(c.name, rel);
          if((c.name === 'Edit' || c.name === 'Write') && rel) changed.add(rel);
        }
      }
    } else if(ev.type === 'result'){
      if(ev.is_error) this._log(I18n.t('失敗: ') + (ev.result || ev.subtype || ''), 'err');
      this._log((ev.duration_ms ? (ev.duration_ms / 1000).toFixed(1) + 's' : '') + (ev.total_cost_usd ? '  $' + ev.total_cost_usd.toFixed(3) : ''), 'dim');
    } else if(ev.type === 'rebuild'){
      this._log(I18n.t('desktop/ を書き換えたので差分ビルドします。反映は上部バーの Restart で開き直したとき: ') + ev.files.join(', '), 'tool');
      setTimeout(() => this._pollRestart(), 8000);
    } else if(ev.type === 'stderr'){
      if(ev.text && ev.text.trim()) this._log(ev.text.trim(), 'err');
    } else if(ev.type === 'exit' && ev.code){
      this._log(I18n.t('終了コード ') + ev.code, 'err');
    }
  },

  async stop(){
    if(!this._busy) return;
    try{ await fetch('__claude/stop', { method: 'POST', headers: { 'X-GARA-Token': this._token } }); }catch(_){}
    if(this._abort) this._abort.abort();   // サーバーの返事を待たずにパネルを空ける
    else this._setBusy(false);   // 開き直す前から走っていた依頼 (このパネルは待っていない)
  },

  // 上部バーの Restart: 差分ビルドでアプリ本体 (desktop/) が入れ替わったら出す。押すと状態を保存して開き直す (本番中に勝手に落とさないため、開き直すのはユーザーが押したときだけ)
  async _pollRestart(){
    const b = this._el('btnAppRestart'); if(!b) return;
    try{
      const d = await (await fetch('__claude', { cache: 'no-store' })).json();
      if(d.token) this._restartToken = d.token;
      b.hidden = !d.restartPending;
      return true;
    }catch(_){ return false; }
  },
  async _restart(){
    App._confirm(I18n.t('GARA を開き直して、アプリ本体の更新を反映しますか？ (いまの状態は保存されます)'), async ()=>{
      try{ App.saveLocal(); }catch(_){}
      try{
        const r = await fetch('__claude/restart', { method: 'POST', headers: { 'X-GARA-Token': this._restartToken || this._token } });
        if(!r.ok) toast(I18n.t('開き直せませんでした'));
      }catch(_){ toast(I18n.t('開き直せませんでした')); }
    });
  },
  _initRestart(){
    const b = this._el('btnAppRestart'); if(!b) return;
    b.addEventListener('click', () => this._restart());
    this._pollRestart().then(ok => { if(ok) setInterval(() => this._pollRestart(), 10000); });   // アプリ版だけ (/__claude が無い配信では 1 回で止める)
  },

  init(){
    this._initRestart();
    const send = this._el('conSend');
    if(!send) return;
    send.addEventListener('click', () => this.send());
    this._el('conStop').addEventListener('click', () => this.stop());
    this._el('conRefresh').addEventListener('click', () => this.loadSessions());
    this._el('conNew').addEventListener('click', () => this.newChat());
    this._el('conDevtools').addEventListener('click', () => window.open('about:blank#gara-devtools'));
    this._el('conReloadPage').addEventListener('click', () => { try{ App.saveLocal(); }catch(_){} location.reload(); });
    this._el('conPrompt').addEventListener('keydown', e => {
      if(e.key === 'Enter' && (e.metaKey || e.ctrlKey)){ e.preventDefault(); e.stopPropagation(); this.send(); }
      else if(e.key === 'Escape' && this._busy){ e.preventDefault(); e.stopPropagation(); this.stop(); }   // Claude Code と同じく Esc で中断 (GARA の Esc リセットへは流さない)
    });
    this._setBusy(false);
  },
};
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => ConsolePane.init());
else ConsolePane.init();
