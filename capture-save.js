/* 録画・スクショ専用の保存先。端末の Prefs + IndexedDB (サーバー同期しない)。 */
const CaptureSave = {
  handle: null,
  native: null,
  _queue: Promise.resolve(),
  supported(){ return !!this.native || (window.isSecureContext && typeof window.showDirectoryPicker === 'function'); },
  folderMode(){ return Prefs.get('captureDestination', 'download') === 'folder' && this.supported(); },
  async storedHandle(value){
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('gara.capture', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('settings');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try{
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('settings', value ? 'readwrite' : 'readonly');
        const store = tx.objectStore('settings');
        const req = value ? store.put(value, 'directory') : store.get('directory');
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = tx.onabort = () => reject(tx.error || new Error('IndexedDB unavailable'));
      });
    }finally{ db.close(); }
  },
  async init(){
    this.native = window.garaCapture || null;
    const sel = document.getElementById('setCaptureDest');
    const pick = document.getElementById('setCaptureFolder');
    sel.querySelector('[value="folder"]').disabled = !this.supported();
    if(!this.supported()) Prefs.set('captureDestination', 'download');
    sel.addEventListener('change', () => {
      if(sel.value === 'folder' && !this.handle){ this.choose(); return; }
      Prefs.set('captureDestination', sel.value); this.render();
    });
    pick.addEventListener('click', () => this.choose());
    sel.disabled = pick.disabled = true;
    try{
      this.handle = this.native ? await this.native.directory() : this.supported() ? await this.storedHandle() : null;
    }catch(_){
      Prefs.set('captureDestination', 'download');
    }
    if(!this.handle) Prefs.set('captureDestination', 'download');
    sel.disabled = false;
    this.render();
  },
  render(note){
    const sel = document.getElementById('setCaptureDest');
    if(!sel) return;
    sel.value = this.folderMode() ? 'folder' : 'download';
    document.getElementById('setCaptureFolder').disabled = !this.supported();
    const status = document.getElementById('setCaptureStatus');
    I18n.bind(status, note || (!this.supported() ? 'この環境ではダウンロードで保存します。' :
      this.folderMode() && this.handle ? '保存先: {0}' : 'ブラウザのダウンロード先へ保存します (アプリ版は Downloads)。'), 'textContent', {0:this.handle ? this.handle.name : ''});
  },
  async choose(){
    const sel = document.getElementById('setCaptureDest'), pick = document.getElementById('setCaptureFolder');
    sel.disabled = pick.disabled = true;
    try{
      // ピッカーはクリックから直接呼ぶ (IndexedDB を待つと user activation を失う)。
      const handle = this.native ? await this.native.choose() : await window.showDirectoryPicker({ id:'gara-captures', mode:'readwrite' });
      if(!handle) return; // native dialog cancelled
      if(!this.native) await this.storedHandle(handle);
      this.handle = handle;
      Prefs.set('captureDestination', 'folder');
    }catch(err){
      if(err.name !== 'AbortError') toast(I18n.t('保存先を設定できませんでした。もう一度フォルダを選択してください。'), 5000);
    }finally{ sel.disabled = false; this.render(); }
  },
  // スクショ/録画開始のユーザー操作中に呼ぶ。書き出し完了後では再許可を要求できない。
  prepare(){
    if(!this.folderMode()) return Promise.resolve(null);
    if(this.native) return Promise.resolve({ native:this.native });
    const handle = this.handle;
    if(!handle) return Promise.resolve(null);
    return (async () => {
      try{
        if(await handle.requestPermission({ mode:'readwrite' }) !== 'granted') throw new Error('permission denied');
        return { handle };
      }catch(_){
        this.render('フォルダの許可が必要です。次の撮影・録画時に再確認します。');
        return { fallback:true };
      }
    })();
  },
  async write(handle, blob, name){
    const dot = name.lastIndexOf('.'), base = dot < 0 ? name : name.slice(0, dot), ext = dot < 0 ? '' : name.slice(dot);
    let candidate = name;
    // 同じセッションの連続撮影はキューで直列化。同名を上書きしない。
    for(let n = 1;; n++){
      try{ await handle.getFileHandle(candidate); }
      catch(err){ if(err.name === 'NotFoundError') break; throw err; }
      candidate = base + '-' + n + ext;
    }
    const file = await handle.getFileHandle(candidate, { create:true });
    const stream = await file.createWritable();
    try{ await stream.write(blob); await stream.close(); }
    catch(err){ try{ await stream.abort(); }catch(_){} throw err; }
    return candidate;
  },
  async save(blob, name, target, download){
    const dest = await target;
    if(!dest || dest.fallback){
      download();
      if(dest) toast(I18n.t('フォルダに保存できないため、今回はダウンロードで保存します。'), 5000);
      return;
    }
    try{
      let savedName = name;
      if(dest.native){
        const url = URL.createObjectURL(blob);
        try{ savedName = await dest.native.save(url, name) || name; }
        finally{ URL.revokeObjectURL(url); }
      }else{
        const job = this._queue.then(() => this.write(dest.handle, blob, name));
        this._queue = job.catch(() => {});
        savedName = await job;
      }
      toast(I18n.t('保存しました: {0}', {0:savedName}));
    }catch(_){
      download();
      toast(I18n.t('フォルダへの保存に失敗したため、ダウンロードで保存します。'), 5000);
    }
  },
};
