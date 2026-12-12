"""Exercise the real PHP endpoints in a disposable localhost store; never contact production.
GARA_TEST_PHP may name a PHP-compatible command (e.g. 'node /tmp/.../php-wasm.js').
"""
import base64
import concurrent.futures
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
import urllib.request

ROOT = Path(__file__).resolve().parents[1]


def main():
    with tempfile.TemporaryDirectory(prefix='gara-shared-test-', dir='/private/tmp') as tmp:
        root = Path(tmp)
        for file in ['store.php', 'auth-lib.php', 'shared-lib.php', 'visibility-lib.php']:
            shutil.copy(ROOT / 'presets' / file, root / file)
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
        command = shlex.split(os.environ.get('GARA_TEST_PHP', 'php'))
        with (root / 'server.log').open('w') as log:
            server = subprocess.Popen(command + ['-d', 'sys_temp_dir=' + tmp, '-d', 'upload_tmp_dir=' + tmp, '-S', f'127.0.0.1:{port}', '-t', tmp], stdout=log, stderr=log)
            try:
                base = f'http://127.0.0.1:{port}/store.php'

                def request(name='presets_shared', body=None, user=None, token=None, query='', store_token=None):
                    headers = {'Content-Type': 'application/json'}
                    if user: headers['X-Store-User'] = user
                    if token: headers['X-User-Token'] = token
                    if store_token: headers['X-Store-Token'] = store_token
                    req = urllib.request.Request(base + '?name=' + name + query,
                                                 data=None if body is None else json.dumps(body).encode(), headers=headers)
                    try:
                        with urllib.request.urlopen(req, timeout=15) as r: return r.status, json.load(r)
                    except urllib.error.HTTPError as e:
                        return e.code, json.load(e)

                for _ in range(100):
                    try: request(); break
                    except (OSError, ValueError): time.sleep(.1)
                else: raise AssertionError('Local PHP server did not start: ' + (root / 'server.log').read_text())

                assert request('visualhidden') == (200, [])
                assert request('visualhidden', body=['blocked'])[0] == 401, 'missing auth config must fail closed'
                assert request('visualhidden_alice')[0] == 400, 'no personal variant'

                secret = secrets.token_hex(32)
                write_token = secrets.token_hex(32)
                def configure(enforce):
                    (root / 'auth-config.php').write_text("<?php return " +
                        "['enforce'=>" + ('true' if enforce else 'false') + ", 'client_id'=>'test','client_secret'=>'test','secret'=>'" + secret + "','write_token'=>'" + write_token + "'];")
                def token(user, role='user'):
                    enc = lambda b: base64.urlsafe_b64encode(b).decode().rstrip('=')
                    payload = enc(json.dumps({'u': user, 'r': role, 'e': int(time.time()) + 3600}).encode())
                    return payload + '.' + enc(hmac.new(secret.encode(), payload.encode(), hashlib.sha256).digest())
                alice, bob, admin = token('alice'), token('bob'), token('aratanagara', 'admin')
                for enforce in [False, True]:
                    configure(enforce)
                    names = ['Test Shader', 'image:images/photo', 'Code', 'Camera', 'Movie', 'Transparent']
                    assert request('visualhidden', body=names, token=admin)[0] == 200
                    for login in [None, alice, bob, token('guest'), 'invalid', token('guest', 'admin')]:
                        assert request('visualhidden', token=login) == (200, names), 'everyone can read'
                        for replacement in [[], ['forged']]:
                            assert request('visualhidden', body=replacement, token=login, user='aratanagara', query='&force=1')[0] == 401
                    assert request('visualhidden', body=[], store_token=write_token)[0] == 401, 'script key cannot bypass admin login'
                    assert request('visualhidden', body=[], token=alice, store_token=write_token)[0] == 401
                    for invalid in [{}, [123], [None], [{'name': 'bad'}]]:
                        assert request('visualhidden', body=invalid, token=admin)[0] == 400
                    assert request('visualhidden', body=[], token=admin, query='&force=1')[0] == 200
                    assert request('visualhidden') == (200, [])
                    assert request('visualhidden', query='&history=1')[1], 'store history is retained'
                print('PASS: visualhidden GET for everyone; signed admin POST/Restore only under enforce=false/true; missing config, forged identity, script key and invalid data rejected')

                configure(False)
                def preset(id): return {'id': id, 'name': id, 'state': {'slots': {}}, 'thumb': 'data:test', 'addedBy': 'spoof'}
                def add(id, **kwargs): return request(body={'op': 'add', 'presets': [preset(id)]}, **kwargs)
                assert add('a', token=alice)[0] == 200
                assert request()[1][0]['addedBy'] == 'alice'
                assert request(body={'op': 'rename', 'id': 'a', 'name': 'stolen'}, token=bob)[0] == 403
                assert request(body={'op': 'delete', 'id': 'a'}, token=bob)[0] == 403
                assert request(body={'op': 'rename', 'id': 'a', 'name': 'Alice'}, token=alice)[0] == 200
                assert request(body={'op': 'update', 'id': 'a', 'state': {'slots': {'B': 'x'}}}, token=bob)[0] == 403
                assert request(body={'op': 'update', 'id': 'a'}, token=alice)[0] == 400
                assert request(body={'op': 'update', 'id': 'missing', 'state': {}}, token=alice)[0] == 404
                assert request(body={'op': 'update', 'id': 'a', 'state': {'slots': {'B': 'x'}}}, token=alice)[0] == 200
                updated = request()[1][0]
                assert updated['state'] == {'slots': {'B': 'x'}} and updated['name'] == 'Alice' and updated['addedBy'] == 'alice' and updated['thumb'] == 'data:test'
                assert request(body=[], token=alice)[0] == 400
                assert add('a', token=alice)[0] == 409
                assert add('guest', user='alice')[0] == 401
                print('PASS: enforce=false signed accounts, attribution, owner checks, invalid/duplicate requests')
                configure(True)
                assert add('unauthenticated', user='alice')[0] == 401
                assert add('bad-token', token='invalid', user='alice')[0] == 401
                assert add('b', token=bob, user='alice')[0] == 200
                assert request()[1][-1]['addedBy'] == 'bob'
                assert request(body={'op': 'delete', 'id': 'a'}, token=bob)[0] == 403
                assert request(body={'op': 'rename', 'id': 'a', 'name': 'Admin edit'}, token=admin)[0] == 200
                assert request(body={'op': 'delete', 'id': 'b'}, token=bob)[0] == 200
                with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
                    results = list(pool.map(lambda i: add('parallel' + str(i), token=alice)[0], range(12)))
                assert results == [200] * 12 and len(request()[1]) == 13
                assert all(p['thumb'] == 'data:test' for p in request()[1])
                assert request(query='&history=1')[1]
                print('PASS: enforce=true signed identity, admin, 12 additions, thumbnail and history preservation')

                for name in ['grads', 'tdcombos', 'tdcanvas', 'tdcomps', 'visualnames']:
                    (root / (name + '.json')).write_text('[{"name":"aratanagara only"}]')
                    assert request(name + '_alice')[1] == []
                    assert request(name + '_alice', body=[{'name': 'Alice'}], token=alice)[0] == 200
                    assert request(name + '_alice', body=[], token=bob)[0] == 401
                    assert request(name, body=[], token=alice)[0] == 401
                    assert request(name)[1] == [{'name': 'aratanagara only'}]
                print('PASS: personal stores start empty and enforce ownership, legacy data retained')

                assert request('presets_alice', body=[preset('visible'), preset('hidden')], token=alice)[0] == 200
                assert request('presetvisibility', query='&users=1')[1] == []
                assert request('presets_alice', query='&public=1')[1] == []
                assert request('presetvisibility_alice', body={'open': True, 'secretIds': ['hidden']}, token=alice)[0] == 200
                assert request('presetvisibility', query='&users=1')[1] == ['alice']
                assert [p['id'] for p in request('presets_alice', query='&public=1')[1]] == ['visible']
                old_stat = request('presets_alice', query='&public=1&stat=1')[1]
                assert request('presetvisibility_alice', body={'open': False, 'secretIds': ['hidden']}, token=bob)[0] == 401
                assert request('presetvisibility_alice', body={'open': False, 'secretIds': ['hidden']}, token=alice)[0] == 200
                assert request('presetvisibility', query='&users=1')[1] == []
                assert request('presets_alice', query='&public=1')[1] == []
                assert old_stat['visibility'] != request('presets_alice', query='&public=1&stat=1')[1]['visibility']
                assert request('presetvisibility_alice', body={'open': 'yes', 'secretIds': []}, token=alice)[0] == 400
                print('PASS: Open/Close discovery, Secret server filtering, ownership and stat invalidation')

                cmd = ['python3', str(ROOT / 'scripts/seed_shared_presets.py'), '--execute', '--store-url', base, '--start', '1', '--end', '3']
                env = dict(os.environ, GARA_STORE_TOKEN=write_token)
                subprocess.run(cmd, env=env, check=True)
                assert len(request()[1]) == 16
                repeat = subprocess.run(cmd, env=env, check=True, capture_output=True, text=True)
                assert 'Already seeded' in repeat.stdout and len(request()[1]) == 16
                assert all(p['addedBy'] == 'aratanagara' for p in request()[1] if p['id'].startswith('shared_seed_'))
                print('PASS: seed adds selected range, keeps existing records, and is idempotent (local only)')
            except Exception:
                print((root / 'server.log').read_text()[-2500:])
                raise
            finally:
                server.terminate()
                server.wait(timeout=10)


if __name__ == '__main__':
    main()
