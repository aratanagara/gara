// electron-builder の afterPack (Apple の署名の前)。castlabs 版 Electron の Widevine に VMP 署名を入れる。
// 署名が無いと Widevine は開発用の扱いになり、Spotify のフル尺 (Web Playback SDK) が断られる。
// 要るもの: pip の castlabs-evs と、castlabs EVS のアカウント (python3 -m castlabs_evs.account signup で作って一度ログイン)。
// 無い人のビルドは署名を飛ばして続ける (Spotify は埋め込みの 30 秒のプレビューになる)。
const { spawnSync } = require('child_process');
exports.default = async (ctx) => {
  if(!['darwin', 'win32'].includes(ctx.electronPlatformName)) return;
  const r = spawnSync('python3', ['-m', 'castlabs_evs.vmp', '-n', 'sign-pkg', ctx.appOutDir], { stdio: 'inherit' });
  if(r.status !== 0) console.warn('⚠ VMP 署名を飛ばしました (castlabs-evs かアカウントが無い)。Spotify のフル尺は使えません');
};
