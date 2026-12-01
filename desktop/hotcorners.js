// macOS のホットコーナーを Projector の全画面の間だけ止める (desktop/main.js から呼ぶ)。
//   ホットコーナーは Dock が全体で受け持つので、表示オプション (presentation.node) では止まらない。
//   disable(): 4 つの角 (com.apple.dock の wvous-<tl|tr|bl|br>-corner / -modifier) を控えてから「なし」(1) にし、Dock を再起動する
//   restore(): 控えた値に戻して Dock を再起動する。控えは userData/hotcorners.json に残すので、落ちても次の起動で restore() すれば戻る
'use strict';
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const CORNERS = ['tl', 'tr', 'bl', 'br'];
const run = (args) => new Promise(res => execFile('/usr/bin/defaults', args, (err, out) => res(err ? null : String(out).trim())));
const runOk = (args) => new Promise(res => execFile('/usr/bin/defaults', args, (err) => res(!err)));   // 書き込み・削除の成否
const killDock = () => new Promise(res => execFile('/usr/bin/killall', ['Dock'], () => res()));

function hotCorners(app){
  const file = path.join(app.getPath('userData'), 'hotcorners.json');
  let busy = Promise.resolve();
  const queue = (fn) => (busy = busy.then(fn, fn));   // 書き換えは 1 つずつ順に
  const saved = () => { try{ return JSON.parse(fs.readFileSync(file, 'utf8')); }catch(_){ return null; } };
  const disable = () => queue(async () => {
    if(process.platform !== 'darwin' || saved()) return;   // すでに止めている (控えがある) なら何もしない
    const keep = {};
    for(const c of CORNERS){
      keep[c] = { corner: await run(['read', 'com.apple.dock', 'wvous-' + c + '-corner']), modifier: await run(['read', 'com.apple.dock', 'wvous-' + c + '-modifier']) };
    }
    if(!CORNERS.some(c => keep[c].corner && keep[c].corner !== '0' && keep[c].corner !== '1')) return;   // 割り当てが無ければ触らない
    try{ fs.writeFileSync(file, JSON.stringify(keep)); }catch(_){ return; }
    for(const c of CORNERS) await run(['write', 'com.apple.dock', 'wvous-' + c + '-corner', '-int', '1']);
    await killDock();
  });
  const restore = () => queue(async () => {
    const keep = saved();
    if(process.platform !== 'darwin' || !keep) return;
    let ok = true;
    for(const c of CORNERS){
      for(const k of ['corner', 'modifier']){
        const v = keep[c] && keep[c][k];
        if(v == null){
          const key = 'wvous-' + c + '-' + k;
          if(!await runOk(['delete', 'com.apple.dock', key]) && await run(['read', 'com.apple.dock', key]) != null) ok = false;   // 元々無いキーの delete の失敗 (既に無い) は成功
        }
        else if(!await runOk(['write', 'com.apple.dock', 'wvous-' + c + '-' + k, '-int', v])) ok = false;
      }
    }
    if(ok){ try{ fs.unlinkSync(file); }catch(_){} }
    else console.warn('[hotcorners] 元に戻せなかった値があるので控えを残す');
    await killDock();
  });
  return { disable, restore, pending: () => !!saved() };
}

module.exports = { hotCorners };
