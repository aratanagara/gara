'use strict';
/* B Beat Shift: capture pristine engines before App.init, then lazily create a B instance.
   GPU buffers, canvases, accumulated clocks and async callbacks belong to that instance.
   UI / defaults / saved parameters still belong to the original engine. */
const BSHIFT_SEED_OFFSET = 17;   // B の分身の seed に足す量 (A と別の模様にする)
const BShift = {
  bases: {
    layer: typeof Layer !== 'undefined' ? Layer : undefined,
    manga: typeof Manga !== 'undefined' ? Manga : undefined,
    textdeform: typeof TextDeform !== 'undefined' ? TextDeform : undefined,
    ugomeki: typeof Ugomeki !== 'undefined' ? Ugomeki : undefined,
    spacetype: typeof SpaceType !== 'undefined' ? SpaceType : undefined,
    video: typeof Movie !== 'undefined' ? Movie : undefined,
    image: typeof ImageMode !== 'undefined' ? ImageMode : undefined,
    aratanagara: typeof Aratanagara !== 'undefined' ? Aratanagara : undefined,
    slicer: typeof Slicer !== 'undefined' ? Slicer : undefined,
    cyberui: typeof CyberUI !== 'undefined' ? CyberUI : undefined,
    novel: typeof NovelTerminal !== 'undefined' ? NovelTerminal : undefined,
    grayscott: typeof GrayScott !== 'undefined' ? GrayScott : undefined,
    inkelly: typeof Inkelly !== 'undefined' ? Inkelly : undefined,
    pen: typeof Pen !== 'undefined' ? Pen : undefined,
    boltzmann: typeof Boltzmann !== 'undefined' ? Boltzmann : undefined,
    caverns: typeof Caverns !== 'undefined' ? Caverns : undefined,
    photoplane: typeof PhotoPlane !== 'undefined' ? PhotoPlane : undefined,
    shredder: typeof Shredder !== 'undefined' ? Shredder : undefined,
    transflock: typeof TransFlock !== 'undefined' ? TransFlock : undefined,
    windflock: typeof WindFlock !== 'undefined' ? WindFlock : undefined,
    tower4149: typeof Tower4149 !== 'undefined' ? Tower4149 : undefined,
    svgvertex: typeof SvgVertex !== 'undefined' ? SvgVertex : undefined,
    photoshards: typeof PhotoShards !== 'undefined' ? PhotoShards : undefined,
    tdedit: typeof TDEdit !== 'undefined' ? TDEdit : undefined,
    guattari: typeof Guattari !== 'undefined' ? Guattari : undefined,
    ...(typeof SymTypeKinds !== 'undefined' ? SymTypeKinds : {}),
    chrometype: typeof ChromeType !== 'undefined' ? ChromeType : undefined,
    imgconstruct: typeof ImageConstruct !== 'undefined' ? ImageConstruct : undefined,
    glitchtype: typeof GlitchType !== 'undefined' ? GlitchType : undefined,
    surrealfloat: typeof SurrealFloat !== 'undefined' ? SurrealFloat : undefined,
    fude: typeof Fude !== 'undefined' ? Fude : undefined,
    attractor: typeof Attractor !== 'undefined' ? Attractor : undefined,
    liquidpeel: typeof LiquidPeel !== 'undefined' ? LiquidPeel : undefined,
    shelf: typeof Shelf !== 'undefined' ? Shelf : undefined,
    ribbon: typeof Ribbon !== 'undefined' ? Ribbon : undefined,
    ...(typeof RhizomeKinds !== 'undefined' ? RhizomeKinds : {}),
  },
  templates: {}, instances: {},
  // Only uninitialized definitions are copied. Non-plain immutable helpers (Intl, RegExp)
  // can be shared; live WebGL / DOM objects never enter a template.
  copy(v){
    if(!v || typeof v !== 'object') return v;
    if(Array.isArray(v)) return v.map(x => this.copy(x));
    if(ArrayBuffer.isView(v)) return v.slice();
    if(v instanceof Map) return new Map(Array.from(v, ([k,x]) => [k,this.copy(x)]));
    if(v instanceof Set) return new Set(v);
    if(Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null) return v;
    const out = {};
    for(const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(v))){
      if('value' in d) d.value = this.copy(d.value);
      Object.defineProperty(out, k, d);
    }
    return out;
  },
  capture(){
    for(const [kind, base] of Object.entries(this.bases)){
      if(!base || kind === 'video' || kind === 'image') continue;
      const t = {};
      // Rhizome variants inherit methods/state from the base definition.
      for(const k in base){
        let owner = base;
        while(!Object.hasOwn(owner, k)) owner = Object.getPrototypeOf(owner);
        const d = Object.getOwnPropertyDescriptor(owner, k);
        if('value' in d) d.value = k === 'P' ? JSON.parse(JSON.stringify(d.value)) : this.copy(d.value);
        Object.defineProperty(t, k, d);
      }
      this.templates[kind] = t;
    }
  },
  // 分身を作る (B のずらし用 / Params の仮置きのプレビュー用で共有)。GPU・キャンバス・時計は分身のもの、元の画像などは _mirror で共有
  _make(kind){
    const e = this.copy(this.templates[kind]);
    e._bShift = true;
    // The base owns source image loading; the instance only owns its geometry.
    if(kind === 'photoplane') e.autoLoadFromFolder = async () => 0;
    if(kind === 'textdeform'){
      const m = e._modules = {};
      m.TDUpstream = createTDUpstream(e);
      // Script loading is shared; renderer / worker state and parameter access are not.
      m.TDUpstream.load = globalThis.TDUpstream.load.bind(globalThis.TDUpstream);
      m.TDComp = createTDComp(e, m);
      m.TDSurf = createTDSurf(e, m);
      m.TDLooks = createTDLooks(e, m);
      m.TDVec = createTDVec(e, m);
      m.TDCanvas = createTDCanvas(e, m);
    }
    return e;
  },
  // 分身の P を p にする (sig が変わったときだけ。描き直しの準備も)。初期化がまだなら初期化する。false = 初期化できなかった
  _sync(e, kind, p, sig){
    if(e._modules){
      // Look catalogs are source data, not simulation state. Include catalogs that
      // finish loading after the instance was created (Canvas resolves saved Look IDs).
      e._modules.TDLooks.saved = globalThis.TDLooks.saved;
      e._modules.TDSurf.presets = globalThis.TDSurf.presets;
    }
    if(e._bShiftParams !== sig){
      Object.assign(e.P, p);
      e._bShiftParams = sig;
      if(e.initialized){
        if(e.applyP) e.applyP();
        if(e.markDirty) e.markDirty();
        if(e.rebuild) e.rebuild();
        if(e.generateLayout) e.generateLayout();
        e._dirty = true; e._layoutDirty = true;
        if(kind === 'ugomeki') e._layout = null;
      }
    }
    if(!e.initialized){
      const q = JSON.parse(JSON.stringify(e.P));
      e.init(GL.gl);
      if(!e.initialized) return false;
      // Some initializers choose a random text/preset; preserve the selected Visual's P.
      Object.assign(e.P, q);
      if(e.applyP) e.applyP();
    }
    return true;
  },
  // Read-only source media can be shared; generated page/scene textures stay private.
  _mirror(e, kind){
    const base = this.bases[kind];
    if(kind === 'manga') e.images = base.images;
    if(kind === 'layer' || kind === 'photoplane'){
      if(e.textures !== base.textures){
        e.textures = base.textures; e.texAspects = base.texAspects;
        if(kind === 'layer') e.texKeyColors = base.texKeyColors;
        e.generateLayout();
      }
    }
    if(kind === 'slicer'){
      e.library = base.library;
      if(base.imageReady && e._bShiftSourceTex !== base.imgTex){
        if(e.imgTex && e.imgTex !== e._bShiftSourceTex) GL.gl.deleteTexture(e.imgTex);
        e._bShiftSourceTex = base.imgTex;
        for(const k of ['imgTex', 'imgW', 'imgH', 'imgAsp', 'imageReady', 'bgFromImage', 'curName']) e[k] = base[k];
        e.markDirty();
      }
    }
  },
  engine(kind, slotKey){
    const base = this.bases[kind];
    if(!base || slotKey !== 'B' || !(App.slotBOffsetBeats > 0) || !BSHIFT_STATEFUL.has(kind)) return base;
    const e = this.instances[kind] || (this.instances[kind] = this._make(kind));
    const sig = JSON.stringify(base.P);
    const p = JSON.parse(sig);
    // A seed is a render input, not a changed UI/default. B gets its own initial pattern.
    // 足す量は小さく保つ。シェーダの乱数は float で seed を掛けるので、10 万を超える値では精度が落ちて模様が潰れる (C013 WIND FLOCK が線 1 本に)
    if(typeof p.seed === 'number') p.seed += BSHIFT_SEED_OFFSET;
    if(kind === 'textdeform' && p.comp) p.comp.seed = (+p.comp.seed || 0) + BSHIFT_SEED_OFFSET;
    if(!this._sync(e, kind, p, sig)) return e;
    if(e._bShiftBeats !== App.slotBOffsetBeats){
      const beats = App.slotBOffsetBeats - (e._bShiftBeats || 0);
      const sec = beats * 60 / Math.max(20, BPM.bpm);
      for(const k of ['_t', '_typeT', 'clock']) if(typeof e[k] === 'number') e[k] += sec;
      if(e._modules){
        const m = e._modules, wrap = x => ((x % 1) + 1) % 1;
        m.TDSurf.phase = wrap(m.TDSurf.phase + sec * (+m.TDSurf.cfg.speed || 0));
        m.TDComp.get().phase = wrap(m.TDComp.get().phase + beats / 4);
        m.TDVec._ang += sec;
      }
      e._bShiftBeats = App.slotBOffsetBeats;
    }
    this._mirror(e, kind);
    return e;
  },
  // Params の仮置きのプレビュー用の分身。P = 本番の描画に使うエンジン (src) の P に仮置き (staged) を重ねたもの。
  //   時計は毎フレーム src に合わせる (本番の絵と同じ瞬間を描く)。B のずらしの分身とも別に持つ (A と B が同じ Code でも混ざらない)
  stageInstances: {},
  stage(kind, slotKey, staged){
    if(!this.templates[kind] || !BSHIFT_STATEFUL.has(kind)) return null;
    const src = this.engine(kind, slotKey);
    if(!src || !src.initialized) return null;
    const e = this.stageInstances[kind] || (this.stageInstances[kind] = this._make(kind));
    const st = JSON.parse(JSON.stringify(staged || {}));
    if(src !== this.bases[kind]){   // B のずらしの分身を元にするときは、seed も B と同じだけずらす (確定したあとの B の絵と合わせる)
      if(typeof st.seed === 'number') st.seed += BSHIFT_SEED_OFFSET;
      if(kind === 'textdeform' && st.comp) st.comp.seed = (+st.comp.seed || 0) + BSHIFT_SEED_OFFSET;
    }
    const p = Object.assign(JSON.parse(JSON.stringify(src.P)), st);
    if(!this._sync(e, kind, p, JSON.stringify(p))) return null;
    for(const k of ['_t', '_typeT', 'clock', 'startTime']) if(typeof src[k] === 'number') e[k] = src[k];
    this._mirror(e, kind);
    return e;
  },
};
BShift.capture();
