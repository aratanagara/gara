"""Browser acceptance with real PHP in a disposable store and all external traffic intercepted.
Start ./scripts/local.sh first, then set GARA_TEST_PHP and run this script.
"""
import base64
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import shlex
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = os.environ.get('GARA_TEST_URL', 'http://localhost:18173/')
OUT = Path(os.environ.get('GARA_TEST_EVIDENCE', '/private/tmp/gara-shared-evidence'))


def main():
    assert urllib.parse.urlsplit(URL).hostname in ('localhost', '127.0.0.1')
    OUT.mkdir(parents=True, exist_ok=True)
    os.environ['TMPDIR'] = '/private/tmp'
    tempfile.tempdir = '/private/tmp'
    with tempfile.TemporaryDirectory(prefix='gara-shared-browser-', dir='/private/tmp') as tmp:
        root = Path(tmp)
        for file in ['store.php', 'auth-lib.php', 'shared-lib.php', 'visibility-lib.php', 'auth.php']:
            shutil.copy(ROOT / 'presets' / file, root / file)
        secret = secrets.token_hex(32)
        (root / 'auth-config.php').write_text("<?php return ['enforce'=>true,'client_id'=>'test','client_secret'=>'test','secret'=>'" + secret + "'];")

        def token(user):
            enc = lambda b: base64.urlsafe_b64encode(b).decode().rstrip('=')
            payload = enc(json.dumps({'u': user, 'r': 'user', 'e': int(time.time()) + 3600}).encode())
            return payload + '.' + enc(hmac.new(secret.encode(), payload.encode(), hashlib.sha256).digest())

        tokens = {u: token(u) for u in ['alice', 'bob']}
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0)); port = sock.getsockname()[1]
        command = shlex.split(os.environ.get('GARA_TEST_PHP', 'php'))
        log = (root / 'php.log').open('w')
        server = subprocess.Popen(command + ['-d', 'sys_temp_dir=' + tmp, '-S', f'127.0.0.1:{port}', '-t', tmp], stdout=log, stderr=log)
        try:
            for _ in range(100):
                try: urllib.request.urlopen(f'http://127.0.0.1:{port}/store.php', timeout=1); break
                except OSError: time.sleep(.1)
            requests, errors = [], []
            with sync_playwright() as pw:
                browser = pw.chromium.launch(channel='chrome', headless=True, env={**os.environ, 'TMPDIR':tmp}, args=['--autoplay-policy=no-user-gesture-required'])
                origin = URL.rstrip('/')
                context = browser.new_context(viewport={'width': 1440, 'height': 1000}, storage_state={'cookies': [], 'origins': [{
                    'origin': origin, 'localStorage': [
                        {'name': 'vj.authToken', 'value': tokens['alice']},
                        {'name': 'vj.authInfo', 'value': json.dumps({'user': 'alice', 'role': 'user'})},
                        {'name': 'vj.user', 'value': 'aratanagara'},
                        {'name': 'vj.fpsCap', 'value': '30'},
                    ]}]})

                def route(route):
                    req = route.request; url = urllib.parse.urlsplit(req.url)
                    if url.path.endswith(('/store.php', '/auth.php')):
                        requests.append({'path': url.path, 'query': url.query, 'method': req.method})
                        headers = {k: v for k, v in req.headers.items() if k.lower() in ('content-type', 'x-user-token', 'x-store-token')}
                        local = f'http://127.0.0.1:{port}/' + url.path.rsplit('/', 1)[-1] + '?' + url.query
                        proxy = urllib.request.Request(local, data=req.post_data_buffer, headers=headers, method=req.method)
                        try:
                            with urllib.request.urlopen(proxy, timeout=30) as r:
                                route.fulfill(status=r.status, content_type='application/json', body=r.read())
                        except urllib.error.HTTPError as e:
                            route.fulfill(status=e.code, content_type='application/json', body=e.read())
                    elif url.hostname in ('localhost', '127.0.0.1'):
                        route.continue_()
                    else:
                        route.abort()
                context.route('**/*', route)
                page = context.new_page()
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('dialog', lambda d: d.accept())
                page.goto(URL + '?user=aratanagara')
                page.wait_for_function("typeof App !== 'undefined' && typeof GL !== 'undefined' && GL.frame > 5", timeout=60000)
                page.wait_for_function("App._visibilityReady && App._presetSharedSeen")
                assert page.evaluate('Prefs.user()') == 'alice'
                assert page.locator('#setUser').count() == 0
                assert page.locator('#setPrivateMode, #setSecret').count() == 0
                page.locator('[data-tab="preset"]').click()
                assert page.locator('#presetList .folder-tile').first.inner_text().startswith('Share')
                assert page.locator('#presetList .folder-tile').filter(has_text='Secret').count() == 1
                assert not any('name=presets_bob' in r['query'] for r in requests)
                page.screenshot(path=str(OUT / 'share-desktop-close.png'))

                # Create actual personal presets with a visible shader and use the existing context menu.
                page.evaluate("""async () => {
                    const i = PRESETS.findIndex(p => p.sid === 'S034' && !p.replacedBy);
                    App.loadPreset(i, 'A');
                }""")
                page.wait_for_timeout(2000)
                page.evaluate("App.presetAdd('Alice sample'); App.presetAdd('Alice secret')")
                page.wait_for_function("App._presetLib.length === 2 && !App._presetSaveBusy && !App._presetPendingJson")
                alice_ids = page.evaluate('App._presetLib.map(p => p.id)')
                page.locator('#presetList > .thumb-tile').filter(has_text='Alice sample').click(button='right')
                page.get_by_role('button', name='Share へ写す', exact=True).click()
                page.wait_for_function('App._presetShared.length === 1')
                assert page.evaluate('App._presetLib.length') == 2
                page.locator('#presetList .folder-tile').filter(has_text='Share').click()
                sample = page.locator('#presetList > .thumb-tile:not(.fold-out)').filter(has_text='Alice sample')
                sample.click()
                shared_id = page.evaluate('App._lastPresetId')
                assert shared_id not in alice_ids
                page.evaluate('App.slotBoth = true; App.resetParamsAll()')
                assert page.evaluate('App._lastPresetId') == shared_id
                sample.locator('[title="名前変更"]').click()
                page.locator('input:focus').fill('Renamed share')
                page.keyboard.press('Enter')
                page.wait_for_function("App._presetShared[0].name === 'Renamed share'")
                page.screenshot(path=str(OUT / 'share-desktop-owner.png'))
                page.locator('#presetList .folder-back').click()

                page.locator('#presetList > .thumb-tile').filter(has_text='Alice secret').locator('.fld-btn').click()
                page.get_by_role('button', name='Secret', exact=True).click()
                page.wait_for_function('App._presetVisibility.secretIds.length === 1')
                page.locator('#btnSettings').click()
                page.locator('#setPresetVisibility').select_option('open')
                page.wait_for_function('App._presetVisibility.open')
                page.screenshot(path=str(OUT / 'settings-open-account.png'))

                # Persist separate saved values through the actual modules, then switch via login flow.
                page.evaluate("""async () => {
                    UI._gradStore.add('Alice gradient', [{t:0,rgb:[1,0,0]},{t:1,rgb:[0,0,1]}]);
                    await TDLooks.loadSaved(); TDLooks.saved.push({name:'Alice look',style:{}}); await TDLooks._save();
                    await TDCanvas.loadSaved(); TDCanvas.saved.push({name:'Alice canvas',stamps:[]}); await TDCanvas._save();
                    await TDComp.loadSaved(); TDComp.saved.push({name:'Alice comp',comp:{}}); await TDComp._save();
                    UI._saveVisualName('Watercolors','Alice visual');
                }""")
                page.wait_for_timeout(500)
                page.evaluate("d => Account._signedIn(d)", {'token': tokens['bob'], 'user': 'bob', 'role': 'user', 'name': 'Bob'})
                page.wait_for_function("Prefs.user() === 'bob' && GL.frame > 5 && App._presetOthers.length === 1", timeout=60000)
                page.locator('[data-tab="preset"]').click()
                assert page.locator('#presetOthers').get_by_text('alice · Alice sample', exact=True).count() == 1
                assert page.locator('#presetOthers').get_by_text('alice · Alice secret', exact=True).count() == 0
                assert page.locator('#presetOthers .ico-btn').count() == 0
                assert page.evaluate("!UI._gradStore.list.some(g => g.name === 'Alice gradient')")
                assert page.evaluate("UI._visualNames().Watercolors || null") is None
                assert page.evaluate("async () => !(await TDLooks.loadSaved()).some(g => g.name === 'Alice look')")
                assert page.evaluate("async () => !(await TDCanvas.loadSaved()).some(g => g.name === 'Alice canvas')")
                assert page.evaluate("async () => !(await TDComp.loadSaved()).some(g => g.name === 'Alice comp')")
                page.screenshot(path=str(OUT / 'share-desktop-open-reader.png'))
                page.locator('#presetList .folder-tile').filter(has_text='Share').click()
                assert page.locator('#presetList [title="Shared から削除"], #presetList [title="Share から削除"]').count() == 0
                page.locator('#presetList .folder-back').click()
                page.set_viewport_size({'width':390,'height':844})
                page.screenshot(path=str(OUT / 'share-mobile-reader.png'))
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                page.set_viewport_size({'width':1440,'height':1000})

                # Closing Alice removes the reader's cached list on the next poll, without fetching her presets.
                (root / 'presetvisibility_alice.json').write_text(json.dumps({'open': False, 'secretIds': [alice_ids[1]]}))
                requests.clear()
                page.evaluate('() => App._loadPresetOthers()')
                assert page.evaluate('App._presetOthers.length') == 0
                assert not any('name=presets_alice' in r['query'] for r in requests)
                page.evaluate("d => Account._signedIn(d)", {'token': tokens['alice'], 'user': 'alice', 'role': 'user', 'name': 'Alice'})
                page.wait_for_function("Prefs.user() === 'alice' && GL.frame > 5 && App._presetShared.length === 1", timeout=60000)
                assert page.evaluate("UI._gradStore.list.some(g => g.name === 'Alice gradient')")
                assert page.evaluate("UI._visualNames().Watercolors") == 'Alice visual'
                page.locator('[data-tab="preset"]').click()
                page.locator('#presetList .folder-tile').filter(has_text='Share').click()
                page.locator('#presetList [title="Share から削除"]').click()
                page.keyboard.press('Enter')
                page.wait_for_function('App._presetShared.length === 0')
                assert page.evaluate('App._presetLib.length') == 2
                page.locator('#presetList .folder-back').click()
                page.locator('#presetList .folder-tile').filter(has_text='Secret').click()
                page.set_viewport_size({'width':390,'height':844})
                page.screenshot(path=str(OUT / 'secret-mobile-owner.png'))
                health = page.evaluate("({frame:GL.frame, glError:GL.gl.getError(), errors:Object.values(GL.slots).map(s => String(s.errors || ''))})")
                assert health['frame'] > 0 and health['glError'] == 0 and not any(health['errors'])
                page.evaluate('() => Account.logout()')
                page.wait_for_function("Prefs.user() === 'guest' && GL.frame > 5", timeout=60000)
                assert page.evaluate('Account.token()') == ''
                assert not errors, errors
                (OUT / 'browser-results.json').write_text(json.dumps({'result':'PASS','health':health,'pageErrors':errors,'checks':'Share copy/load/reset/rename/delete, owner controls, Open/Close and Secret, personal Grad/Look/Canvas/Composition/name, login/logout, desktop/mobile'}, indent=2))
                print('PASS: browser acceptance; evidence: ' + str(OUT))
                browser.close()
        finally:
            server.terminate(); server.wait(timeout=10); log.close()


if __name__ == '__main__':
    main()
