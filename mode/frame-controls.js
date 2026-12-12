// FX Frame の詳細欄。Code と同じ SPECS / PARAM_GROUPS / UI 部品で、post の差分だけを編集する。
const FrameControls = {
  refresh(kind, force){
    const root = document.getElementById('pxFrameParams'), top = document.getElementById('pxFrameTop'); if(!root || !top) return;
    root.hidden = top.hidden = !kind;
    const sig = kind + ':' + JSON.stringify(App.post.frameParams?.[kind] || {});
    const staged = kind !== App.post.frame;
    if(!force && root.dataset.sig === sig && root.dataset.staged === String(staged)) return;
    const open = new Set([...root.querySelectorAll('.frame-param-block:not(.collapsed)')].map(b=>b.dataset.collapseKey));
    root.dataset.sig = sig; root.dataset.staged = String(staged);
    root.replaceChildren(); top.replaceChildren();
    if(!kind) return;
    if(staged){
      const note = document.createElement('div'); note.className = 'help';
      note.textContent = 'Frame の仮置きを確定すると詳細を編集できます。'; root.appendChild(note); return;
    }
    const source = typeof SymTypeKinds !== 'undefined' && SymTypeKinds[kind], base = App.frameParams(kind); if(!source || !base) return;
    const model = Object.create(source);
    const P = new Proxy(base, {
      get:(target, key)=>App.post.frameParams?.[kind]?.[key] ?? target[key],
      set:(target, key, value)=>{ App.setFrameParam(kind, key, value); return true; }
    });
    Object.defineProperty(model, 'P', {value:P});
    model.SPECS = source.SPECS.filter(s=>s[1] !== 'style' && s[1] !== 'styleAuto');
    model.onParam = undefined;   // Style の Code UI 更新や共有インスタンスへは渡さない
    const rows = document.createElement('div'); root.appendChild(rows);
    const defaults = App.postGroupSaved('frame')?.frameParams?.[kind] || {};
    UI._specEngineParams(rows, model, kind, source.BEATS, key=>defaults[key] ?? base[key]);
    const groups = [...(source.PARAM_GROUPS || [])];
    const known = new Set(groups.flatMap(([, keys])=>keys));
    const rest = [...rows.querySelectorAll('[data-pkey]')].map(r=>r.dataset.pkey).filter(k=>!known.has(k));
    if(rest.length) groups.push(['Common', rest]);
    let after = rows;
    for(const [title, keys] of groups){
      const selected = [...rows.children].filter(r=>keys.includes(r.dataset.pkey)); if(!selected.length) continue;
      const {sec, body} = UI._makeBlock(root, after, 'fxframe:' + kind, title, 'frame-params:' + kind, 'sub frame-param-block');
      sec.dataset.collapseKey = 'fxframe:' + kind + ':' + title;
      sec.classList.toggle('collapsed', !open.has(sec.dataset.collapseKey));
      for(const row of selected){
        // 安定した ID で MIDI を割り当てる。Code のパラメータと混ぜない。
        row.querySelectorAll('input, select, textarea').forEach((el, i)=>{
          el.id = 'pxFrameParam_' + kind + '_' + row.dataset.pkey + '_' + i;
          el.dataset.midiKey = '*:dom~' + el.id;
        });
        body.appendChild(row);
      }
      UI.bindEngineHints(body, model, true);
      after = sec;
    }
    rows.remove();
    // 全フレームに共通の Plate と Color の欄は、Amount の下 (Frame 欄の一番上) に出す
    const topKeys = ['plate', ...(groups.find(([title])=>title === 'Color')?.[1] || [])];
    for(const key of topKeys){
      const row = root.querySelector('[data-pkey="' + key + '"]'); if(!row) continue;
      const block = row.closest('.frame-param-block'); top.appendChild(row);
      if(block && !block.querySelector('[data-pkey]')) block.remove();
    }
    if(!root._frameBound){
      root._frameBound = true;
      const changed = ()=>{ root.dataset.sig = App.post.frame + ':' + JSON.stringify(App.post.frameParams?.[App.post.frame] || {}); };
      for(const el of [root, top]){
        el.addEventListener('input', changed); el.addEventListener('change', changed);
        el.addEventListener('pointerdown', e=>{
          if(!(e.button === 2 || e.altKey) || !e.target.closest('input, select, button')) return;
          e.preventDefault(); e.stopPropagation();
          toast('この Frame の詳細値は仮置きに未対応です');
          if(e.button === 0) el.addEventListener('click', ev=>{ ev.preventDefault(); ev.stopPropagation(); }, {capture:true, once:true});
        }, true);
      }
    }
    UI.refreshFxMidi();
  },
  action(button, block){
    const kind = button.dataset.kind.slice('frame-params:'.length);
    const keys = [...block.querySelectorAll('[data-pkey]')].map(r=>r.dataset.pkey);
    if(button.classList.contains('randDefBtn')) UI.randomizeSection(block, 'frame-params:' + kind);
    else App.frameParamDefault(kind, keys, button.classList.contains('saveDefBtn'));
    this.refresh(App.post.frame, true);
  }
};
