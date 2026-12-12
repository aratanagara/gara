// 録画・スクショだけを選択フォルダへ。大きな動画を IPC でコピーせず will-download を使う。
const fs = require('fs');
const path = require('path');

function captureSave({ app, dialog, ipcMain, getWindow, origin }){
  const config = path.join(app.getPath('userData'), 'capture-directory.txt');
  let directory = '';
  try{ directory = fs.readFileSync(config, 'utf8').trim(); }catch(_){}
  const pending = new Map(), reserved = new Set();
  const info = () => directory ? { name:directory } : null;
  function trusted(event){
    const win = getWindow();
    if(!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame ||
       new URL(event.senderFrame.url).origin !== origin) throw new Error('Untrusted capture sender');
    return win;
  }
  const handlers = {
    'capture:directory': event => { trusted(event); return info(); },
    'capture:choose': async event => {
      const win = trusted(event);
      const result = await dialog.showOpenDialog(win, {
        title:'録画・スクショの保存先', defaultPath:directory || app.getPath('downloads'),
        properties:['openDirectory', 'createDirectory'],
      });
      if(result.canceled || !result.filePaths.length) return null;
      const selected = result.filePaths[0];
      fs.writeFileSync(config, selected);
      directory = selected;
      return info();
    },
    'capture:save': (event, url, name) => {
      const win = trusted(event);
      if(typeof url !== 'string' || !url.startsWith('blob:' + origin + '/') ||
         typeof name !== 'string' || !/^[a-zA-Z0-9_.-]+\.(png|jpg|webp|mov|mp4|webm)$/.test(name) ||
         path.basename(name) !== name || !directory || pending.has(url)) throw new Error('Invalid capture');
      fs.accessSync(directory, fs.constants.W_OK);
      if(!fs.statSync(directory).isDirectory()) throw new Error('Capture directory missing');
      return new Promise((resolve, reject) => {
        const entry = { name, directory, resolve, reject, sender:event.sender };
        // downloadURL が拒否され will-download 自体が来ない場合にもブラウザ側で救済する。
        entry.timer = setTimeout(() => { pending.delete(url); reject(new Error('Capture download did not start')); }, 15000);
        pending.set(url, entry);
        try{ win.webContents.downloadURL(url); }
        catch(err){ clearTimeout(entry.timer); pending.delete(url); reject(err); }
      });
    },
  };
  for(const [channel, handler] of Object.entries(handlers)){
    ipcMain.removeHandler(channel);
    ipcMain.handle(channel, handler);
  }
  return {
    handleDownload(event, item, sender){
      const url = item.getURL(), entry = pending.get(url);
      if(!entry || sender !== entry.sender) return false;
      pending.delete(url); clearTimeout(entry.timer);
      let target;
      try{
        const ext = path.extname(entry.name), base = entry.name.slice(0, -ext.length);
        target = path.join(entry.directory, entry.name);
        for(let n = 1; fs.existsSync(target) || reserved.has(target); n++) target = path.join(entry.directory, base + '-' + n + ext);
        reserved.add(target);
        item.setSavePath(target);
        item.once('done', (_, state) => {
          reserved.delete(target);
          if(state === 'completed') entry.resolve(path.basename(target));
          else entry.reject(new Error('Capture download ' + state));
        });
      }catch(err){
        reserved.delete(target); event.preventDefault(); entry.reject(err);
      }
      return true;
    },
  };
}
module.exports = { captureSave };
