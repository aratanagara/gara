"""Web 版 (書き込めない配信) の画像 / 動画の保存: 読み込み → リロード → 復元 → × 削除 → リロードで消える、容量超過、IndexedDB 不可、
既存 (v1) の保存済み画像の復元、保存しない配信 (vj.mediaPersist=off = 公開版 github.io 相当) はセッション限り。
静的サーバー (python3 -m http.server 8765) を先に起動しておく (VJ_URL で変更可)。localhost 以外への通信はすべて遮断する (本番ストアへ書かない)。
動画の素材は ffmpeg で 1 秒の webm を作る。
"""
import os, sys, tempfile, zlib, struct, json, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = os.environ.get('VJ_URL', 'http://127.0.0.1:8765/index.html')
SHOTS = ROOT / 'tests' / 'shots'
SHOTS.mkdir(exist_ok=True)
READY = "() => typeof ImageMode !== 'undefined' && typeof App !== 'undefined' && typeof UI !== 'undefined' && typeof GL !== 'undefined' && !!GL.gl"
VIEW = {'width': 1200, 'height': 800}
SHOT = {'width': 2400, 'height': 1600}


def png(path, color):
    w = h = 64
    raw = b''.join(b'\x00' + bytes(color) * w for _ in range(h))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))


def check(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond:
        check.failed += 1
check.failed = 0


def open_page(ctx, errors, init=None):
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    if init:
        page.add_init_script(init)
    page.goto(URL)
    for attempt in range(5):   # 起動直後に自動で読み直されることがあるので、遷移で落ちたらやり直す
        try:
            page.wait_for_function(READY, timeout=180000)
            page.evaluate("() => { GL.paused = true; }")   # ソフトウェア GL は描画で固まるので止めたまま検証する
            page.wait_for_timeout(1500)
            page.evaluate("() => { const m = ImageMode; if(!m.initialized && GL.gl) m.init(GL.gl); return m.loadFolderIndex(true); }")
            page.evaluate("() => document.querySelector('.tab[data-tab=\"shader\"]').click()")
            break
        except Exception as e:
            if 'navigation' not in str(e) or attempt == 4: raise
            page.wait_for_load_state('load')
    page.wait_for_timeout(500)
    return page


def stored(page):
    return page.evaluate("() => MediaStore.images.all().then(a => a.map(r => ({dir:r.dir, name:r.name, n:r.blobs.length})))")


def stored_videos(page):
    return page.evaluate("() => MediaStore.videos.all().then(a => a.map(r => ({id:r.id, name:r.name, size:r.blob.size})))")


def videos(page):
    return page.evaluate("() => MediaImport.restoreVideos().then(() => MediaImport.storedVideos.map(v => ({url:v.url, name:v.name, unsaved:!!v._unsaved})))")


def reopen(page):
    page.reload()
    page.wait_for_function(READY, timeout=180000)
    page.evaluate("() => { GL.paused = true; }")
    page.wait_for_timeout(1500)
    page.evaluate("() => { if(!ImageMode.initialized && GL.gl) ImageMode.init(GL.gl); return ImageMode.loadFolderIndex(); }")
    page.evaluate("() => document.querySelector('.tab[data-tab=\"shader\"]').click()")
    page.wait_for_timeout(800)


def video_slot(page):
    # 動画を載せたスロットの id と、再生要素が blob で読めているか
    return page.evaluate("""() => { for(const k of ['A','B']){ const s = GL.slots[k]; if(s && s.kind === 'video'){ const m = Movie._slots[k] || {};
      return {k, url:s._vidUrl, src:m.src || '', el:!!m.videoEl, blob:!!(m.videoEl && /^blob:/.test(m.videoEl.src)), ready:m.videoEl ? m.videoEl.readyState : -1}; } } return null; }""")


def toast_text(page):
    return page.evaluate("() => document.getElementById('toast').textContent")


def drops(page):
    return page.evaluate("() => ImageMode.folders.filter(f => f._urls).map(f => ({dir:f.dir, name:f.name, count:f.count, unsaved:!!f._unsaved}))")


def shot(page, name):
    # ソフトウェア GL では 2400x1600 で描くと固まるので、描画は止めたまま (UI だけ撮る) 広げる
    page.set_viewport_size(SHOT)
    page.wait_for_timeout(600)
    page.locator('#imageSection').scroll_into_view_if_needed()
    page.screenshot(path=str(SHOTS / name))
    page.set_viewport_size(VIEW)



def main():
    tmp = Path(tempfile.mkdtemp(dir=ROOT / 'tests'))
    files = []
    for i, c in enumerate([(220, 60, 60), (60, 200, 90), (70, 90, 230)]):
        p = tmp / f'img{i}.png'
        png(p, c)
        files.append(str(p))
    video = str(tmp / 'clip.webm')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=15', '-t', '1', '-c:v', 'libvpx', '-b:v', '200k', video], check=True)
    errors = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(channel='chrome', args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = br.new_context(viewport=VIEW)
        ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1') else r.abort())
        page = open_page(ctx, errors)

        # 1. 読み込み (2 枚 = フォルダ、1 枚 = 単体)
        page.set_input_files('#fileImageImport', files[:2], timeout=180000); page.wait_for_timeout(1200)
        page.set_input_files('#fileImageImport', files[2:], timeout=180000); page.wait_for_timeout(1200)
        d = drops(page); s = stored(page)
        check(len(d) == 2 and len(s) == 2, f'読み込み: 一覧 {len(d)} / 保存 {len(s)}')
        check(sorted(x['n'] for x in s) == [1, 2], '保存の枚数 1 と 2')
        check(all('(臨時)' not in x['name'] for x in d), '保存できたものに (臨時) が付かない')
        active = page.evaluate("() => ImageMode.P.folder")
        check(active.startswith('(drop)'), f'スロットに割り当て済み {active}')
        page.evaluate("() => App.saveLocal()")
        shot(page, '01_list.png')

        # 2. リロード → 復元
        page.reload()
        page.wait_for_function(READY, timeout=180000)
        page.evaluate("() => { GL.paused = true; }")
        page.wait_for_timeout(1500)
        page.evaluate("() => { if(!ImageMode.initialized && GL.gl) ImageMode.init(GL.gl); return ImageMode.loadFolderIndex(); }")
        page.evaluate("() => document.querySelector('.tab[data-tab=\"shader\"]').click()"); page.wait_for_timeout(800)
        d2 = drops(page)
        check(sorted(x['dir'] for x in d2) == sorted(x['dir'] for x in d), f'リロード後に一覧が復元 {len(d2)}')
        check(page.evaluate("() => ImageMode.P.folder") == active, 'リロード後にスロットの割り当てが復元')
        page.wait_for_function("() => ImageMode.S.A.list.length > 0 || ImageMode.S.B.list.length > 0", timeout=10000)
        check(True, '復元したスロットに画像が読み込まれた')
        shot(page, '02_after_reload.png')

        # 3. 既存プリセットを読み込んでも壊れない
        n = page.evaluate("() => { let ok = 0; const ks = PRESETS.slice(0, 40); ks.forEach((p, i) => { try{ App.loadPreset(i, 'B'); ok++; }catch(e){ console.error('preset', i, e.message); } }); return ok; }")
        page.wait_for_timeout(1500)
        check(n == 40, f'既存プリセット 40 件を読み込み {n}')
        page.evaluate("() => { const i = PRESETS.findIndex(p => p.kind === 'image'); if(i >= 0) App.loadPreset(i, 'A'); }")
        page.wait_for_timeout(500)

        # 4. × 削除
        tiles = page.locator('#imageFolderGrid .thumb-tile:not(.import-tile)')
        target = d2[0]
        idx = page.evaluate("(dir) => ImageMode.folders.findIndex(f => f.dir === dir)", target['dir'])
        tile = tiles.nth(idx)
        tile.hover()
        tile.locator('button.ico-btn').click()
        page.wait_for_timeout(300)
        shot(page, '03_confirm.png')
        page.get_by_role('button', name='OK').click()
        page.wait_for_timeout(800)
        check(len(drops(page)) == 1 and len(stored(page)) == 1, '× 削除: 一覧と保存から消えた')
        shot(page, '03_after_delete.png')
        page.evaluate("() => App.saveLocal()")
        page.reload()
        page.wait_for_function(READY, timeout=180000)
        page.evaluate("() => { GL.paused = true; }")
        page.wait_for_timeout(1500)
        page.evaluate("() => { if(!ImageMode.initialized && GL.gl) ImageMode.init(GL.gl); return ImageMode.loadFolderIndex(); }")
        d3 = drops(page)
        check(len(d3) == 1 and target['dir'] not in [x['dir'] for x in d3], 'リロード後も削除したものは戻らない')
        page.evaluate("() => document.querySelector('.tab[data-tab=\"shader\"]').click()"); page.wait_for_timeout(500)
        shot(page, '04_after_delete_reload.png')
        page.close()

        # 5. 容量超過 (IDBObjectStore.put を QuotaExceededError にする)
        errors_q = []
        page = open_page(ctx, errors_q, init="""
          const orig = IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put = function(v, k){
            if(this.name === 'folders' && window.__quota) throw new DOMException('quota', 'QuotaExceededError');
            return orig.apply(this, arguments);
          };""")
        page.evaluate("() => { window.__quota = true; }")
        before = len(stored(page))
        page.set_input_files('#fileImageImport', files[:1], timeout=180000); page.wait_for_timeout(1500)
        toast = page.evaluate("() => document.getElementById('toast').textContent")
        d4 = drops(page)
        check('容量' in toast or 'storage' in toast.lower(), f'容量超過のエラー表示: {toast!r}')
        check(any(x['unsaved'] for x in d4) and len(stored(page)) == before, '保存されず、セッション限りで残る (落ちない)')
        shot(page, '05_quota.png')
        page.evaluate("() => { window.__quota = false; }")
        # 保存できなかったものの × は一覧から外れる
        u = [x for x in d4 if x['unsaved']][0]
        page.evaluate("(dir) => MediaImport.remove(dir)", u['dir'])
        check(not any(x['unsaved'] for x in drops(page)), '未保存のフォルダも × で外せる')
        check(not [e for e in errors_q if 'quota' in e.lower() and 'Uncaught' in e], 'キャッチされない例外なし')
        errors.extend(errors_q)
        page.close()

        # 6. IndexedDB 不可 (gara.images だけ開けない = プライベートモード相当)
        errors_i = []
        page = open_page(ctx, errors_i, init="""
          const o = IDBFactory.prototype.open;
          IDBFactory.prototype.open = function(name){
            if(name === 'gara.images') throw new DOMException('denied', 'SecurityError');
            return o.apply(this, arguments);
          };""")
        page.set_input_files('#fileImageImport', files[:1], timeout=180000); page.wait_for_timeout(1500)
        toast = page.evaluate("() => document.getElementById('toast').textContent")
        check('保存できません' in toast or 'Could not save' in toast, f'IndexedDB 不可のエラー表示: {toast!r}')
        check(any(x['unsaved'] for x in drops(page)), 'IndexedDB 不可でも画像は使える')
        shot(page, '06_idb_unavailable.png')
        errors.extend(errors_i)
        page.close()
        ctx.close()

        def fresh(init=None, errs=None):
            c = br.new_context(viewport=VIEW)
            c.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1') else r.abort())
            return c, open_page(c, errs if errs is not None else errors, init=init)

        # 7. 動画: 読み込み → 保存 → リロードで一覧とスロットが復元 → × 削除 → リロードしても戻らない
        c, page = fresh()
        page.set_input_files('#fileMovieImport', [video], timeout=180000); page.wait_for_timeout(1500)
        v = videos(page); sv = stored_videos(page); vs = video_slot(page)
        check(len(v) == 1 and len(sv) == 1 and sv[0]['size'] > 0, f'動画の読み込み: 一覧 {len(v)} / 保存 {len(sv)}')
        vid = v[0]['url'] if v else ''
        check(vid.startswith('(drop)v') and vid.endswith('.webm'), f'動画の id {vid}')
        check(bool(vs) and vs['url'] == vid and vs['blob'], f'スロットに割り当て済み {vs}')
        check('このブラウザに保存' in toast_text(page) or 'saved in this browser' in toast_text(page), f'保存の表示 {toast_text(page)!r}')
        page.evaluate("() => App.saveLocal()")
        reopen(page)
        v2 = videos(page)
        check([x['url'] for x in v2] == [vid] and not v2[0]['unsaved'], f'リロード後に動画の一覧が復元 {v2}')
        page.wait_for_function("() => { for(const k of ['A','B']){ const m = Movie._slots[k]; if(m && m.videoEl && m.videoEl.readyState >= 2) return true; } return false; }", timeout=20000)
        vs2 = video_slot(page)
        check(bool(vs2) and vs2['url'] == vid and vs2['src'] == vid and vs2['blob'], f'リロード後にスロットの割り当てと再生が復元 {vs2}')
        tile = page.locator('.thumb-tile[data-cat="movie"]', has=page.locator('.label')).filter(has_text=v2[0]['name'].rsplit('.', 1)[0]).first
        tile.hover()
        dl = tile.locator('button.del-btn')
        check(dl.count() == 1 and not dl.is_visible(), 'Delete Mode OFF では動画の × が出ない')
        page.evaluate("() => { Prefs.set('deleteMode', '1'); App.applyDeleteMode(); }")
        check(dl.is_visible(), 'Delete Mode ON で取り込み動画のタイルに × が出る')
        dl.click()
        page.wait_for_timeout(300)
        page.get_by_role('button', name='OK').click()
        page.wait_for_timeout(800)
        check(len(videos(page)) == 0 and len(stored_videos(page)) == 0, '× 削除: 動画が一覧と保存から消えた')
        check(video_slot(page) is None, '× 削除: 表示中のスロットが空になった')
        page.evaluate("() => App.saveLocal()")
        reopen(page)
        check(len(videos(page)) == 0 and video_slot(page) is None, 'リロード後も削除した動画は戻らない')

        # 7b. Delete Mode (Settings): Shader / Code の × は ON の間だけ出て、押すと一覧から隠す → Restore で戻る
        page.evaluate("() => { App.uploadDefs = () => {}; }")
        check(page.evaluate("() => document.body.classList.contains('delete-mode')"), 'Delete Mode の設定がリロード後も効く')
        sh = page.evaluate("() => { const t = document.querySelector('.thumb-tile[data-cat=\"shader\"][data-idx]:not(:first-child)'); const p = PRESETS[+t.dataset.idx]; return p.kind !== 'none' ? {idx:t.dataset.idx, name:p.name} : null; }")
        tile = page.locator(f'.thumb-tile[data-idx="{sh["idx"]}"]').first
        tile.scroll_into_view_if_needed(); tile.hover()
        check(tile.locator('button.del-btn').is_visible(), f'Shader のタイルに × が出る ({sh["name"]})')
        cd = page.locator('.thumb-tile[data-cat="mode"] .gif-btn').first
        check(cd.count() == 1 and not cd.is_visible(), 'Delete Mode ON では Code の ⟳ が隠れる')
        tile.locator('button.del-btn').click(); page.wait_for_timeout(300)
        page.get_by_role('button', name='OK').click(); page.wait_for_timeout(800)
        check(page.evaluate("(n) => JSON.parse(localStorage.getItem('vj.def.visualHidden') || '[]').includes(n)", sh['name']), '隠したシェーダが保存デフォルトに入る')
        check(page.evaluate("(n) => ![...document.querySelectorAll('.thumb-tile[data-idx]')].some(t => PRESETS[+t.dataset.idx].name === n)", sh['name']), '隠したシェーダが一覧から消える')
        page.evaluate("() => { Prefs.set('deleteMode', '0'); App.applyDeleteMode(); }")
        check(not page.locator('.thumb-tile[data-cat="shader"] button.del-btn').first.is_visible(), 'Delete Mode OFF で × が消える')
        page.evaluate("() => document.getElementById('setUnhideVisuals').click()"); page.wait_for_timeout(800)
        check(page.evaluate("(n) => [...document.querySelectorAll('.thumb-tile[data-idx]')].some(t => PRESETS[+t.dataset.idx].name === n)", sh['name']), 'Restore で隠したシェーダが戻る')
        page.close(); c.close()

        # 8. 動画の容量超過 / IndexedDB 不可 → (臨時) でセッション限り
        errs = []
        c, page = fresh(init="""
          const orig = IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put = function(v, k){
            if(this.name === 'videos') throw new DOMException('quota', 'QuotaExceededError');
            return orig.apply(this, arguments);
          };""", errs=errs)
        page.set_input_files('#fileMovieImport', [video], timeout=180000); page.wait_for_timeout(1500)
        t = toast_text(page); v = videos(page)
        check('容量' in t or 'storage' in t.lower(), f'動画の容量超過のエラー表示: {t!r}')
        check(len(v) == 1 and v[0]['unsaved'] and '(臨時)' in v[0]['name'] and len(stored_videos(page)) == 0, f'動画は保存されずセッション限りで使える {v}')
        check(bool(video_slot(page)), '容量超過でも動画はスロットに載る')
        page.evaluate("(id) => MediaImport.removeVideo(id)", v[0]['url'])
        check(len(videos(page)) == 0, '未保存の動画も × で外せる')
        page.close(); c.close(); errors.extend(errs)
        errs = []
        c, page = fresh(init="""
          const o = IDBFactory.prototype.open;
          IDBFactory.prototype.open = function(name){
            if(name === 'gara.videos') throw new DOMException('denied', 'SecurityError');
            return o.apply(this, arguments);
          };""", errs=errs)
        page.set_input_files('#fileMovieImport', [video], timeout=180000); page.wait_for_timeout(1500)
        t = toast_text(page)
        check('保存できません' in t or 'Could not save' in t, f'動画の IndexedDB 不可のエラー表示: {t!r}')
        check(page.evaluate("() => MediaImport.storedVideos.length === 1 && MediaImport.storedVideos[0]._unsaved"), 'IndexedDB 不可でも動画は使える')
        page.close(); c.close(); errors.extend(errs)

        # 9. 既存 (変更前の版) で保存した画像は、そのまま復元される
        c, page = fresh()
        page.evaluate("""() => new Promise((res, rej) => {
          const r = indexedDB.open('gara.images', 1);
          r.onupgradeneeded = () => {};
          r.onsuccess = () => { const db = r.result; const tx = db.transaction('folders', 'readwrite');
            const blob = new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jV1sAAAAASUVORK5CYII='), ch => ch.charCodeAt(0))], {type:'image/png'});
            tx.objectStore('folders').put({dir:'(drop)legacy1', name:'legacy.png', single:true, images:['legacy.png'], blobs:[blob], t:1});
            tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); };
          r.onerror = () => rej(r.error); })""")
        reopen(page)
        check(any(x['dir'] == '(drop)legacy1' and x['name'] == 'legacy.png' and not x['unsaved'] for x in drops(page)), '既存の保存済み画像が復元される')
        page.close(); c.close()

        # 10. 保存しない配信 (公開版 github.io 相当 = vj.mediaPersist=off): 書かない・(臨時) を付けない・リロードで消える
        errs = []
        # トーストは MIDI などの通知で上書きされるので、出た文を履歴で拾う
        c, page = fresh(init="""localStorage.setItem('vj.mediaPersist', 'off'); window.__toasts = [];
          document.addEventListener('DOMContentLoaded', () => { const t = document.getElementById('toast');
            if(t) new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, {childList:true, characterData:true, subtree:true}); });""", errs=errs)
        check(page.evaluate("() => MediaStore.enabled()") is False, '上書き off で保存しない判定')
        page.set_input_files('#fileImageImport', files[:1], timeout=180000); page.wait_for_timeout(1200)
        t1 = toast_text(page)
        page.set_input_files('#fileMovieImport', [video], timeout=180000); page.wait_for_timeout(1500)
        t2 = toast_text(page)
        tl = page.evaluate("() => window.__toasts")
        d = drops(page); v = videos(page)
        check(len(d) == 1 and len(v) == 1, f'セッション限りでも使える (画像 {len(d)} / 動画 {len(v)})')
        check(all('(臨時)' not in x['name'] for x in d + v), '(臨時) を付けない')
        check(sum('件を読み込みました (このセッション限り)' in x for x in tl) >= 2 and not any('保存できません' in x for x in tl), f'セッション限りの表示 {t1!r} {t2!r}')
        check(len(stored(page)) == 0 and len(stored_videos(page)) == 0, 'IndexedDB に書かない')
        page.evaluate("() => App.saveLocal()")
        reopen(page)
        check(len(drops(page)) == 0 and len(videos(page)) == 0, 'リロードで消える')
        page.close(); c.close(); errors.extend(errs)
        br.close()

    real = [e for e in errors if 'unsaved' not in e]
    check(len(real) == 0, f'JS エラー {len(real)} 件 {real[:5]}')
    for f in tmp.iterdir(): f.unlink()
    tmp.rmdir()
    print('FAILED' if check.failed else 'ALL PASS')
    sys.exit(1 if check.failed else 0)

main()
