'use strict';
/* Image Construct: folder images on FUDE's constructivist layouts and isometric faces.
   Layout algorithms live in ConstructLayout / TDCanvas.LAYOUTS, never in this engine.
   Texture residency is bounded (48 images / 16M pixels); loading is three-wide and
   obsolete loads cannot populate a newly selected folder. No media enters saved P. */
const IMGCONSTRUCT_IMAGE_DEFAULTS = { sizeVar:0, aspectVar:0, angleVar:0, positionVar:0, heroScale:10, heroVar:0, appear:0, appearTime:1,
  shapesOn:0, shapesAmount:75, shapesDensity:35, shapesWidth:0.6, shapesColor:1,
  shapesSet:0, shapesPlace:0, shapesSnap:0, shapesAngleVar:0, shapesSize:100, shapesLayer:0, shapesAppear:0, shapesAppearTime:1 };
const ImageConstruct = {
  initialized:false, overscan:true, gl:null, prog:null, vao:null, vbo:null,
  textures:[], _urls:[], _folderSig:'', _loadToken:0, _loading:false,
  _states:{}, _revision:0, _aspect:16/9, _indexReady:false, _lastLook:5,
  IMAGE_DEFAULTS:IMGCONSTRUCT_IMAGE_DEFAULTS,
  VAR_KEYS:['sizeVar','aspectVar','angleVar','positionVar'],
  P:{
    ...IMGCONSTRUCT_IMAGE_DEFAULTS,
    folder:'', look:0, lookVals:{}, lookAuto:0, lookEvery:16,   // lookVals = Look ごとに上書き保存した配置 { id:{...} }
    pattern:0, angleSys:0, projection:1, faces:0,
    count:12, size:68, contrast:130, aspect:150,
    cvAngle:0, cvSnap:1, cvMirror:0, cvSpread:100, cvOffX:0, cvOffY:0,
    fit:0, padding:4, mat:1, frame:1,
    bg:[234/255,229/255,216/255], paper:[247/255,243/255,232/255], frameColor:[20/255,49/255,77/255],   // Images ブロックの既定 = 全 Look 共通 (旧 Three Axes の値)
    timing:0, noteWrite:1, noteHold:8, depth:100, depth3D:1,
  },
  // 設定の行の定義 (UI の小見出しと同じ並び)。上のブロック = 最初の 3 群 (配置・投影)、下のブロック = 残り (Images 以降)。
  // Random / Look の当て方 / ブロックの Save・Reset の範囲は、すべてこの表から決める
  SECTIONS:[
    ['Source',['folder','look','lookVals','lookAuto','lookEvery']],
    ['Layout',['pattern','angleSys','cvSnap','cvMirror','cvAngle','cvSpread','cvOffX','cvOffY']],
    ['Projection',['projection','faces','depth']],
    ['Images',['count','size','sizeVar','aspect','aspectVar','contrast','padding','frame','fit','mat']],
    ['Hero',['heroScale','heroVar']],
    ['Variation',['angleVar','positionVar']],
    ['Shapes',['shapesOn','shapesAmount','shapesDensity','shapesWidth','shapesColor','shapesSet','shapesPlace','shapesSize','shapesSnap','shapesAngleVar','shapesLayer']],
    ['Color',['bg','paper','frameColor']],
    ['Timing',['timing','noteWrite','noteHold']],
    ['Animation',['appear','appearTime','shapesAppear','shapesAppearTime'],'Animation'],   // 3 つ目の値 = ここから新しいブロック
  ],
  TOP_GROUPS:3,
  get TOP_KEYS(){ return this.SECTIONS.slice(0,this.TOP_GROUPS).flatMap(g=>g[1]); },
  // 下のブロック: Images から始まり、3 つ目の値を持つ群 (Animation) から次のブロックに分ける
  get PARAM_GROUPS(){
    const out=[];
    for(const [,keys,block] of this.SECTIONS.slice(this.TOP_GROUPS)){ if(block || !out.length) out.push([block || 'Images',[]]); out[out.length-1][1].push(...keys); }
    return out;
  },
  // Empty folder is the factory sentinel: first real folder once the index arrives,
  // images/photo if the index is empty. Explicit saved folder selections always win.
  _angleStep: ConstructLayout._angleStep,
  _dz(v){ return typeof App !== 'undefined' && App.deadParam ? App.deadParam(+v || 0) : (+v || 0); },
  // 旧 Hero Size (最大の 1 枚の絶対的な大きさ %、既定 65) を、Images の大きさに対する倍率 heroScale へ読み替える。
  //   65% = 全 Look の中央値で他の画像の約 10 倍だったので、10 倍に当てて比例で換算する
  _migrate(){
    const P=this.P;
    // 減らした Look の id は、同じ構成・同じ投影の残した Look に読み替える (配置の値は保存値のまま)
    if(P.look!==this.LOOK_RANDOM && !this.LOOKS.some(l=>l.id===P.look)) P.look=Math.round(+P.look)>=this.LOOK_RANDOM ? this.LOOK_RANDOM : this._lookById(P.look).id;
    if(P.heroSize===undefined) return; const v=+P.heroSize; if(Number.isFinite(v)) P.heroScale=Math.round(Math.max(0.25,Math.min(40,v/65*10))*100)/100; delete P.heroSize; },
  _num(key, min, max){ const v=+this.P[key]; return Math.max(min, Math.min(max, Number.isFinite(v) ? v : this.PDefaults[key])); },
  folders(){ return typeof ImageMode !== 'undefined' ? ImageMode.folders.filter(f=>f && !f.single) : []; },
  _url(path){ return String(path).split('/').map(encodeURIComponent).join('/'); },
  async loadFolders(force){
    if(typeof ImageMode !== 'undefined') await ImageMode.loadFolderIndex(force);
    const first = !this._indexReady;
    this._indexReady = true;
    if(!this.P.folder) this.P.folder = (this.folders()[0] || {}).dir || 'images/photo';
    this._syncFolder(!!force || first);
    this._refreshUI();
  },
  // sync = 欄を作り直さず値だけ書き換える (Look が替わったとき。作り直すと、つかんでいるスライダーが消える)
  _refreshUI(sync){
    if(this._bShift || typeof UI === 'undefined' || typeof App === 'undefined' || GL.slots[App.activeSlot]?.kind !== 'imgconstruct') return;
    if(sync && UI.syncImageConstructParams && UI.syncImageConstructParams()) return;
    if(UI.refreshImageConstructParams) UI.refreshImageConstructParams();
  },
  _syncFolder(force){
    if(!this.gl) return;
    if(!this.P.folder && this._indexReady) this.P.folder=(this.folders()[0] || {}).dir || 'images/photo';
    const dir = this.P.folder;
    if(!dir) return;
    const f = this.folders().find(f=>f.dir === dir);
    const count = f ? (f._urls || f.images || []).length : 0;
    if(!force && this._sourceDir===dir && this._sourceFolder===f && this._sourceCount===count) return;
    this._sourceDir=dir; this._sourceFolder=f; this._sourceCount=count;
    const urls = f ? (f._urls ? f._urls.slice() : (f.images || []).map(n=>typeof ImageMode.imageURL === 'function' ? ImageMode.imageURL(f,n) : this._url(dir + '/' + n))) : [];
    // Array contents can change after import/delete without replacing the folder object.
    const sig = JSON.stringify([dir, urls]);
    if(!force && this._folderSig === sig) return;
    this._folderSig = sig;
    this._urls = urls;
    this._poolOffset = 0; this._poolPlaced=0; this._imageCursor=0;
    this.restart();
    if(f){ this._loadPool(); return; }
    this._releaseTextures(); this._loading=false;
    const token = ++this._loadToken;
    if(!this._indexReady) return;
    // A fresh/static site may have a manifest but no folder index. Never fetch a
    // disappeared temporary folder; those blob URLs are owned/revoked by ImageMode.
    if(dir.startsWith('images/') && this.folders().length === 0){
      fetch(this._url(dir) + '/manifest.json', {cache:'no-store'}).then(r=>r.ok ? r.json() : []).then(names=>{
        if(token !== this._loadToken || this.P.folder !== dir) return;
        this._urls = Array.isArray(names) ? names.filter(n=>typeof n === 'string').map(n=>this._url(dir + '/' + n)) : [];
        this._loadPool();
      }).catch(()=>{ if(token === this._loadToken){ this._loading=false; this._refreshUI(); } });
    }
  },
  _releaseTextures(){
    if(this.gl) for(const t of this.textures) if(t){ this.gl.deleteTexture(t.tex); if(t.sdf) this.gl.deleteTexture(t.sdf); }
    this.textures=[];
  },
  // 透過のある画像か (32×32 に縮めて、はっきり透明な画素があるか)。透過の無い画像は従来どおり四角い枠
  _hasAlpha(img){
    try{
      const c=document.createElement('canvas'); c.width=c.height=32;
      const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(img,0,0,32,32);
      const d=x.getImageData(0,0,32,32).data;
      for(let k=3;k<d.length;k+=4) if(d[k]<200) return true;
    }catch(e){}
    return false;
  },
  // 透過のある画像の距離場: 絵 (alpha > 0.5) までのユークリッド距離を、画像の高さに対する割合で持つ R16F テクスチャ (最大 512 画素)。
  //   枠と紙の縁はこの距離で描くので、尖った所も含めて輪郭に沿ってなめらかになる
  _sdfTexture(img){
    const gl=this.gl, k=Math.min(1,512/Math.max(img.naturalWidth,img.naturalHeight));
    const W=Math.max(1,Math.round(img.naturalWidth*k)), H=Math.max(1,Math.round(img.naturalHeight*k));
    const c=document.createElement('canvas'); c.width=W; c.height=H;
    const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(img,0,0,W,H);
    const a=x.getImageData(0,0,W,H).data, INF=1e20, f=new Float64Array(W*H);
    for(let i=0;i<W*H;i++) f[i]=a[i*4+3]>127 ? 0 : INF;
    // Felzenszwalb の 1 次元二乗距離変換を、行 → 列の順に掛ける
    const n=Math.max(W,H), d=new Float64Array(n), v=new Int32Array(n), z=new Float64Array(n+1), g=new Float64Array(n);
    const dt=(len)=>{
      let kk=0; v[0]=0; z[0]=-INF; z[1]=INF;
      for(let q=1;q<len;q++){
        let s2=((g[q]+q*q)-(g[v[kk]]+v[kk]*v[kk]))/(2*q-2*v[kk]);
        while(s2<=z[kk]){ kk--; s2=((g[q]+q*q)-(g[v[kk]]+v[kk]*v[kk]))/(2*q-2*v[kk]); }
        kk++; v[kk]=q; z[kk]=s2; z[kk+1]=INF;
      }
      kk=0;
      for(let q=0;q<len;q++){ while(z[kk+1]<q) kk++; d[q]=(q-v[kk])*(q-v[kk])+g[v[kk]]; }
    };
    for(let yy=0;yy<H;yy++){ for(let xx=0;xx<W;xx++) g[xx]=f[yy*W+xx]; dt(W); for(let xx=0;xx<W;xx++) f[yy*W+xx]=d[xx]; }
    for(let xx=0;xx<W;xx++){ for(let yy=0;yy<H;yy++) g[yy]=f[yy*W+xx]; dt(H); for(let yy=0;yy<H;yy++) f[yy*W+xx]=d[yy]; }
    const out=new Float32Array(W*H);
    for(let i=0;i<W*H;i++) out[i]=Math.sqrt(f[i]);
    // 元画像の画素の段差が距離の等高線に出るので、[1 2 1] を縦横に 1 回ずつ掛けてならす
    const tmp=new Float32Array(W*H);
    for(let yy=0;yy<H;yy++) for(let xx=0;xx<W;xx++){ const i=yy*W+xx; tmp[i]=(out[xx>0?i-1:i]+2*out[i]+out[xx<W-1?i+1:i])/4; }
    for(let yy=0;yy<H;yy++) for(let xx=0;xx<W;xx++){ const i=yy*W+xx; out[i]=Math.min(4,(tmp[yy>0?i-W:i]+2*tmp[i]+tmp[yy<H-1?i+W:i])/4/H); }   // 画像の高さに対する割合
    const tex=gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R16F,W,H,0,gl.RED,gl.FLOAT,out);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); gl.activeTexture(gl.TEXTURE0);
    return tex;
  },
  async _loadPool(){
    const token=++this._loadToken, gl=this.gl;
    this._releaseTextures();
    const n=Math.min(48, this._urls.length), cap=Math.min(1024, Math.floor(Math.sqrt(16e6/Math.max(1,n))));
    const urls=Array.from({length:n}, (_,i)=>this._urls[(i+(this._poolOffset || 0))%this._urls.length]);
    this._loading=!!n;
    let next=0;
    const worker=async()=>{
      while(next<n && token===this._loadToken){
        const i=next++, url=urls[i];
        await new Promise(resolve=>{
          const img=new Image();
          img.onload=()=>{
            if(token!==this._loadToken){ resolve(); return; }
            let tex=null;
            try{
              const scale=Math.min(1,cap/Math.max(img.naturalWidth,img.naturalHeight));
              const canvas=document.createElement('canvas');
              canvas.width=Math.max(1,Math.round(img.naturalWidth*scale)); canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
              canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
              tex=gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex);
              gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
              gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
              gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
              gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
              gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
              const cut=this._hasAlpha(img);
              this.textures[i]={tex,aspect:img.naturalWidth/img.naturalHeight,cut,sdf:cut ? this._sdfTexture(img) : null};
              canvas.width=canvas.height=0;
            }catch(e){ if(tex) gl.deleteTexture(tex); console.warn('Image Construct: image unavailable', e); }
            resolve();
          };
          img.onerror=()=>resolve(); img.src=url;
        });
      }
    };
    await Promise.all([worker(),worker(),worker()]);
    if(token===this._loadToken){ this.textures=this.textures.filter(Boolean); this._loading=false; this.restart(); this._refreshUI(); }
  },
  // Look は上のブロック (配置・投影) だけを当てる。Images ブロックの値は Look を切り替えても今の値のまま
  // P.look は Look の id (旧版の 48 個の通し番号のまま)。LOOK_RANDOM は構図ごとに引き直す
  LOOK_RANDOM:48,
  // id の Look。減らした Look の id は、同じ構成・同じ投影 (Flat / Iso) の残した Look に読み替える
  _lookById(id){
    id=Math.round(+id || 0);
    const iso=v=>v===2 || v>=4, pattern=Math.floor(id/6), mapped=pattern*6+(iso(id%6) ? 5 : 0);
    return this.LOOKS.find(l=>l.id===id) || this.LOOKS.find(l=>l.id===mapped) || this.LOOKS.find(l=>l.id===5);
  },
  // Look の値 = 定義 + 上書き保存した値 (P.lookVals)
  _lookP(look){ return JSON.parse(JSON.stringify(Object.assign({},look.p,(this.P.lookVals || {})[look.id] || {}))); },
  applyLook(id){
    const P=this.P;
    if(Math.round(+id)>=this.LOOK_RANDOM){ if(P.look!==this.LOOK_RANDOM) this._lastLook=this._lookById(P.look).id; P.look=this.LOOK_RANDOM; }
    else { const look=this._lookById(id); Object.assign(P,this._lookP(look)); this._lastLook=look.id; P.look=look.id; }
    this.restart(); this._refreshUI(true);
  },
  // 今の Look を今の値で上書き保存する / 上書きを消して定義に戻す (Random のときは何もしない)
  saveLook(){
    const P=this.P; if(P.look===this.LOOK_RANDOM) return;
    const look=this._lookById(P.look), v={};
    for(const k of Object.keys(look.p)) v[k]=JSON.parse(JSON.stringify(P[k]));
    P.lookVals=Object.assign({},P.lookVals || {},{[look.id]:v});
  },
  clearLook(){
    const P=this.P; if(P.look===this.LOOK_RANDOM) return;
    const vals=Object.assign({},P.lookVals || {}); delete vals[this._lookById(P.look).id]; P.lookVals=vals;
    this.applyLook(P.look);
  },
  _nextLook(){
    // 今の Look から 1〜n-1 個先へ進む (同じ Look を続けて選ばない)
    const ids=this.LOOKS.map(l=>l.id), n=ids.length, old=this.P.look===this.LOOK_RANDOM ? this._lastLook : this._lookById(this.P.look).id;
    const oi=Math.max(0,ids.indexOf(this._lookById(old).id));
    return ids[(oi+1+Math.floor(Math.random()*(n-1)))%n];
  },
  randomLook(){ this.applyLook(this._nextLook()); },
  // 上のブロック (Source〜Projection) の Random: Look を引き直す (Look は配置・投影のキーだけを持つ)
  randomize(){ this.randomLook(); },
  // keepLook = 値を変えただけ (つまみ・MIDI)。Look が Random でも引き直さず、今の Look のまま組み直す
  restart(keepLook){ this._states={}; this._cleared=null; this._revision++; this._keepRev=keepLook ? this._revision : -1; },
  clear(){ this.restart(); this._cleared={A:true,B:true}; },
  applyP(){ this.restart(true); },
  // reroll = Look が Random なら次の Look を引く (周期の終わり・Auto・値を変えたのではない組み直し)
  makePlan(reroll){
    const P=this.P;
    if(P.look===this.LOOK_RANDOM && reroll){
      this._lastLook=this._nextLook();
      Object.assign(P,this._lookP(this._lookById(this._lastLook)));
      this._refreshUI(true);
    }
    const pattern=ConstructLayout.PATTERNS[Math.round(this._num('pattern',0,7))];
    const types=pattern[1], type=types[Math.floor(Math.random()*types.length)];
    const n=Math.round(this._num('count',1,48));
    const gen=type==='constructivist' ? ConstructLayout.axis : TDCanvas.LAYOUTS[type];
    const plan=gen(n,this._angleStep()).slice(0,n);
    if(type!=='constructivist') ConstructLayout._cvConstructivize.call(this,plan,type);
    const adj={P:{cvAngle:this._dz(P.cvAngle),cvSpread:this._dz(P.cvSpread)/100,cvOffX:this._dz(P.cvOffX)/100,cvOffY:this._dz(P.cvOffY)/100,
      cvSnap:P.cvSnap===2 ? 4 : P.cvSnap ? (this._angleStep()===30 ? 2 : 3) : 0,cvMirror:P.cvMirror},_aspect:this._aspect};
    ConstructLayout._cvAdjust.call(adj,plan);
    if(P.projection){
      ConstructLayout._cvIso.call(this,plan);
      const sets=[['t','l','r'],['t'],['l'],['r'],['l','r'],['t','l'],['t','r']];
      const faces=sets[Math.round(this._num('faces',0,6))];
      // Mixed presets guarantee all requested room faces, even for a small count.
      plan.forEach((o,i)=>{o.face=faces[i%faces.length];});
    }
    const pool=Math.max(1,this.textures.length), first=(this._imageCursor || 0)%pool;
    this._imageCursor=(first+n)%pool;
    const big=plan.reduce((b,o,i)=>o.s>plan[b].s ? i : b,0), contrast=this._dz(P.contrast)/100;
    const size=this._dz(P.size)/100, heroScale=this._num('heroScale',0.25,40), heroVar=Math.pow(this._dz(this._num('heroVar',0,100))/100,2);
    const [sizeVar,aspectVar,angleVar,positionVar]=this.VAR_KEYS.map(k=>Math.pow(this._dz(this._num(k,0,100))/100,2));
    const snap=P.cvSnap===2 ? 90 : P.cvSnap ? this._angleStep() : 0;
    const vary=()=>Math.random()*2-1;
    // Hero = ほかの画像の大きさ (中央値) × Hero Scale。1 枚だけのときは Size の大きさを基準にする
    plan.forEach((o,i)=>{ if(i!==big) o.s=Math.max(0.015,o.s*this._dz(P.size)/100*(1/(1+contrast*0.6))); });   // 従来と同じ計算順 (ビット単位で同じ大きさ)
    const rest=plan.filter((o,i)=>i!==big).map(o=>o.s).sort((a,b)=>a-b);
    plan[big].s=Math.max(0.015,(rest.length ? rest[Math.floor(rest.length/2)] : plan[big].s*size)*heroScale);
    plan.forEach((o,i)=>{
      o.tex=(first+i)%pool; o.z=0.65-i/Math.max(1,n)*0.3;
      // Sample only while composing, and only enabled variations: zero keeps the old random stream.
      if(sizeVar) o.s=Math.max(0.015,o.s*Math.pow(2,vary()*sizeVar));
      if(aspectVar) o.aspect=Math.max(0.1,this._dz(P.aspect)/100)*Math.pow(2,vary()*aspectVar);
      if(angleVar){ const rot=(o.rot || 0)+vary()*90*angleVar; o.rot=snap ? Math.round(rot/snap)*snap : rot; }
      if(positionVar){ o.x+=vary()*0.25*positionVar/Math.max(0.3,this._aspect); o.y+=vary()*0.25*positionVar; }
    });
    if(heroVar) plan[big].s=Math.max(0.015,plan[big].s*Math.pow(2,vary()*heroVar));   // Hero の大きさのばらつき (100% で 0.5〜2 倍)
    if(P.projection) this._isoSeparate(plan);
    if(P.shapesOn && this._dz(this._num('shapesAmount',0,100))>0 && this._dz(this._num('shapesDensity',0,100))>0){
      let axis=plan.axis || {hx:plan[big].x,hy:plan[big].y,ang:plan[big].rot,side:plan[big].x<0.5 ? 1 : -1};
      const place=Math.round(this._num('shapesPlace',0,2));
      if(place===1) axis={hx:0.5,hy:0.5,ang:45,side:1};
      else if(place===2) axis={...axis,ang:Math.round(axis.ang/90)*90};
      const shapesSnap=[snap,15,45,90][Math.round(this._num('shapesSnap',0,3))];
      const count=1+Math.round(this._dz(this._num('shapesDensity',0,100))*0.24);
      plan.shapes=ConstructLayout.imageShapes(axis,plan,count,this._num('shapesWidth',0.1,4)/100,shapesSnap,this._aspect,
        {set:Math.round(this._num('shapesSet',0,4)),size:this._num('shapesSize',10,300)/100,
         angleVar:Math.pow(this._dz(this._num('shapesAngleVar',0,100))/100,2),front:P.shapesLayer===1});
      plan.order=[];
      for(let i=0;i<Math.max(plan.length,count);i++){if(i<count) plan.order.push(1); if(i<plan.length) plan.order.push(0);}
    }
    plan.type=type;
    return plan;
  },
  // 画面上の四角形 (メトリック座標 = x に画面の縦横比を掛ける) を面の向きどおりに取る
  _isoPoly(o,asp){
    const v=this.vertices(o);
    return [0,1,5,2].map(k=>[(v[k*5]+1)/2*asp,(1-v[k*5+1])/2]);
  },
  // 凸四角形どうしが gap 以内に近い (重なる) か
  _polyHit(a,b,gap){
    for(const p of [a,b]){
      for(let i=0;i<4;i++){
        const [x0,y0]=p[i],[x1,y1]=p[(i+1)%4], nx=y1-y0, ny=x0-x1, len=Math.hypot(nx,ny) || 1;
        let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity;
        for(const q of a){ const d=(q[0]*nx+q[1]*ny)/len; if(d<a0)a0=d; if(d>a1)a1=d; }
        for(const q of b){ const d=(q[0]*nx+q[1]*ny)/len; if(d<b0)b0=d; if(d>b1)b1=d; }
        if(a1+gap<b0 || b1+gap<a0) return false;
      }
    }
    return true;
  },
  // Iso: 大きい画像の上に小さい画像が乗らないようにする。大きい順に置き、先に置いた画像と重なる画像は
  // その外へずらし (外向きから順に探す)、置けなければ小さくし、それでも置けなければ描かない (o.skip)。重ならなければ位置はそのまま (Flat は通らない)。
  // 奥行きも大きい画像ほど手前にする (従来は後から置いた小さい画像ほど手前だった)。乱数は使わない。
  _isoSeparate(plan){
    if(plan.length<2) return;
    const asp=Math.max(0.3,this._aspect || 16/9), gap=0.006;
    const box=p=>{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const [x,y] of p){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}return [x0,y0,x1,y1];};
    const area=p=>Math.abs(p.reduce((s,[x,y],i)=>s+x*p[(i+1)%4][1]-p[(i+1)%4][0]*y,0))/2;
    const items=plan.map(o=>{const p=this._isoPoly(o,asp);return {o,p,b:box(p),a:area(p)};});
    const order=items.map((_,i)=>i).sort((i,j)=>items[j].a-items[i].a || i-j);
    const near=(it,q)=>!(it.b[2]+gap<q.b[0] || q.b[2]+gap<it.b[0] || it.b[3]+gap<q.b[1] || q.b[3]+gap<it.b[1]);
    const hits=(it,p,b)=>{const t={b},out=[];for(const q of placed) if(near(t,q) && this._polyHit(p,q.p,gap)) out.push(q);return out;};
    const free=(p,b)=>{const t={b};for(const q of placed) if(near(t,q) && this._polyHit(p,q.p,gap)) return false;return true;};
    const placed=[];
    const dirs=Array.from({length:16},(_,k)=>k*Math.PI/8);
    order.forEach(i=>{
      const it=items[i], o=it.o;
      for(let shrink=0;shrink<14;shrink++){
        const lo=shrink<5 ? 0.03 : -0.2;   // 小さくしても置けなければ、画面の外へ少しはみ出す位置まで探す
        const first=hits(it,it.p,it.b);
        if(!first.length){ placed.push(it); return; }
        const cx=it.p.reduce((s,q)=>s+q[0],0)/4, cy=it.p.reduce((s,q)=>s+q[1],0)/4;
        let ax=0,ay=0;
        for(const q of first){ ax+=cx-(q.b[0]+q.b[2])/2; ay+=cy-(q.b[1]+q.b[3])/2; }
        const away=Math.atan2(ay,ax), turn=a=>Math.abs(Math.atan2(Math.sin(a-away),Math.cos(a-away)));
        const ring=dirs.slice().sort((a,b)=>turn(a)-turn(b));
        for(let r=0.02;r<=1.1;r+=0.03){
          for(const a of ring){
            const dx=Math.cos(a)*r, dy=Math.sin(a)*r, nx=cx+dx, ny=cy+dy;
            if(nx<lo*asp || nx>(1-lo)*asp || ny<lo || ny>1-lo) continue;
            const p=it.p.map(([x,y])=>[x+dx,y+dy]), b=[it.b[0]+dx,it.b[1]+dy,it.b[2]+dx,it.b[3]+dy];
            if(!free(p,b)) continue;
            o.x+=dx/asp; o.y+=dy; it.p=p; it.b=b; placed.push(it); return;
          }
        }
        o.s=Math.max(0.015,o.s*0.75);   // 置ける場所がなければ小さくして探し直す
        it.p=this._isoPoly(o,asp); it.b=box(it.p); it.a=area(it.p);
      }
      o.skip=true;   // 大きい画像が面をふさいでいて置けない画像は描かない (間引く)
    });
    items.map((it,i)=>i).sort((i,j)=>items[j].a-items[i].a || i-j).forEach((i,rank)=>{ plan[i].z=0.35+rank/plan.length*0.3; });
  },
  _time(beat,clock){
    const mode=typeof App !== 'undefined' ? App.beatMode : 'beat';
    const bpm=typeof BPM !== 'undefined' ? BPM.bpm : 120;
    return mode==='beat' && Number.isFinite(beat) ? beat : (Number.isFinite(clock) ? clock : 0)*6*bpm/120;
  },
  step({slot='A',beat=0,clock=0}){
    this._migrate();
    const t=this._time(beat,clock), P=this.P;
    const signature=()=>JSON.stringify([P.look,P.pattern,P.angleSys,P.projection,P.faces,P.count,P.size,P.contrast,P.aspect,P.heroScale,P.heroVar,...this.VAR_KEYS.map(k=>P[k]),P.shapesOn,P.shapesAmount,P.shapesDensity,P.shapesWidth,P.shapesColor,P.shapesSet,P.shapesPlace,P.shapesSnap,P.shapesAngleVar,P.shapesSize,P.shapesLayer,P.cvAngle,P.cvSnap,P.cvMirror,P.cvSpread,P.cvOffX,P.cvOffY,P.timing,P.noteWrite,P.noteHold,this._aspect]);
    const compose=(reroll)=>{
      const before=signature(),plan=this.makePlan(reroll),sig=signature();
      // A random recipe must not make the other slot compose again on every frame.
      if(P.look===this.LOOK_RANDOM) for(const state of Object.values(this._states)) if(state.sig===before) state.sig=sig;
      return {plan,sig};
    };
    const sig=signature();
    let s=this._states[slot];
    // 値が変わっただけ (sig の変化・つまみの restart) なら Look を引き直さない
    if(!s || s.sig!==sig || t<s.last){ s=this._states[slot]={...compose(!s && this._keepRev!==this._revision),start:t,last:t,auto:t}; }
    if(P.lookAuto && t-s.auto>=Math.max(0.125,+P.lookEvery || 1)){
      if(P.look!==this.LOOK_RANDOM) this.randomLook();
      s=this._states[slot]={...compose(true),start:t,last:t,auto:t};
    }
    s.last=t;
    if(this._cleared && this._cleared[slot]){ s.clearUntil=t+Math.max(0.125,this._num('noteWrite',0.125,32)); delete this._cleared[slot]; }
    const write=Math.max(0.125,this._num('noteWrite',0.125,32)), hold=this._num('noteHold',0,32);
    const duration=(P.timing===1 ? write : write*(s.plan.order || s.plan).length)+hold;
    if(t-s.start>=duration){
      s.start=t; Object.assign(s,compose(true));
      this._poolPlaced=(this._poolPlaced || 0)+s.plan.length;
      if(this._urls.length>48 && this._poolPlaced>=48 && !this._loading){ this._poolPlaced=0; this._poolOffset=((this._poolOffset || 0)+48)%this._urls.length; this._loadPool(); }
    }
    // Place mode starts with a blank sheet (C) and adds one image each Write interval.
    // Redraw mode reveals the entire new arrangement at once.
    const total=(s.plan.order || s.plan).length;
    const visible=t<(s.clearUntil ?? -Infinity) ? 0 : P.timing===1 ? total : Math.min(total,Math.floor((t-s.start)/write));
    s.visible=0; s.visibleShapes=0;
    if(s.plan.order){ for(let i=0;i<visible;i++){ if(s.plan.order[i]) s.visibleShapes++; else s.visible++; } }
    else s.visible=visible;
    s.t=t;
    return s;
  },
  // A true 3D quad whose screen-space basis is exactly FUDE's _faceMat. Orthographic
  // depth slopes along each room face, feeding Code depth / 3D FX without changing axes.
  // 登場アニメーション (Timing の Appear / Shape Appear)。0 は Off、1 は Auto (画像・図形の種類で動きを選ぶ)
  APPEAR_MODES:[[0,'Off'],[1,'Auto'],[2,'Pop'],[3,'Grow'],[4,'Fade'],[5,'Drop']],
  SHAPE_APPEAR_MODES:[[0,'Off'],[1,'Auto'],[2,'Draw'],[3,'Center'],[4,'Pop'],[5,'Grow'],[6,'Fade']],
  // 進み p (0..1) の変形: 局所座標の x・y の倍率 (sx, sy)、伸びの基準 (ax: -1 = 始まりの端 / 0 = 中心、ay: 0 = 中心 / 1 = 下端)、
  //   下へのずれ (dy、高さ比)、不透明度。局所の +x は図形の長さの向き、+y は画面の下向き
  _appear(kind,p){
    const back=1+2.70158*Math.pow(p-1,3)+1.70158*Math.pow(p-1,2);   // 少し行き過ぎて戻る
    const out=1-Math.pow(1-p,3);   // 行き過ぎずに減速 (線を引く動き)
    const m={sx:1,sy:1,ax:0,ay:0,dy:0,alpha:1};
    if(kind==='pop'){ m.sx=m.sy=back; }
    else if(kind==='grow'){ m.sy=back; m.ay=1; }
    else if(kind==='fade') m.alpha=p;
    else if(kind==='draw'){ m.sx=out; m.ax=-1; }
    else if(kind==='center') m.sx=out;
    else if(kind==='drop'){
      const b=p<1/2.75 ? 7.5625*p*p : p<2/2.75 ? 7.5625*(p-1.5/2.75)**2+0.75 : p<2.5/2.75 ? 7.5625*(p-2.25/2.75)**2+0.9375 : 7.5625*(p-2.625/2.75)**2+0.984375;
      m.dy=-(1-b)*1.5; m.alpha=Math.min(1,p*4);   // 上から落ちて弾む
    }
    return m;
  },
  // order の k 番目 (画像と図形を交互に置く並び) が出始める拍からの進み (0..1)。出終わったら 1
  _appearProgress(scene,k,dur){
    const P=this.P, write=Math.max(0.125,this._num('noteWrite',0.125,32));
    const t0=Math.max(P.timing===1 ? scene.start : scene.start+(k+1)*write, scene.clearUntil ?? -Infinity);
    return Math.max(0,Math.min(1,(scene.t-t0)/dur));
  },
  // order の中で画像 / 図形が何番目か (なければ i そのまま)
  _orderPos(plan,shape,i){
    if(!plan.order) return i;
    const key=shape ? '_shapePos' : '_imagePos';
    const pos=plan[key] || (plan[key]=plan.order.map((v,j)=>!!v===shape ? j : -1).filter(j=>j>=0));
    return pos[i];
  },
  // 画像 i の登場の変形。Off、または出終わった画像は null
  _appearOf(scene,i,o){
    const P=this.P, mode=Math.round(this._num('appear',0,5)); if(!mode) return null;
    const p=this._appearProgress(scene,this._orderPos(scene.plan,false,i),this._num('appearTime',0.05,8)); if(p>=1) return null;
    // Auto: 床の画像と横長の平らな画像は中心からポップ、壁に立つ画像と縦長の画像は下から伸びる
    const standing=o.face==='l' || o.face==='r' || (o.face!=='t' && (o.aspect ?? Math.max(0.1,this._dz(P.aspect)/100))<1);
    return this._appear(mode===1 ? (standing ? 'grow' : 'pop') : ['','','pop','grow','fade','drop'][mode],p);
  },
  // 図形 i の登場の変形。Auto: 帯・線・棒・弧は端から描き、円・点・三角は中心からポップ
  _shapeAppearOf(scene,i,o){
    const mode=Math.round(this._num('shapesAppear',0,6)); if(!mode) return null;
    const p=this._appearProgress(scene,this._orderPos(scene.plan,true,i),this._num('shapesAppearTime',0.05,8)); if(p>=1) return null;
    const lineLike=['band','line','bar','arc'].includes(o.shape);
    return this._appear(mode===1 ? (lineLike ? 'draw' : 'pop') : ['','','draw','center','pop','grow','fade'][mode],p);
  },
  vertices(o,an){
    const P=this.P, asp=this._aspect, h=0.42*o.s, w=h*(o.aspect ?? Math.max(0.1,this._dz(P.aspect)/100));
    const f=ConstructLayout._faceMat.call(this,o.face), r=(o.rot || 0)*Math.PI/180, c=Math.cos(r), s=Math.sin(r);
    const out=[];
    for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
      let x=(u-0.5)*w,y=(v-0.5)*h;
      if(an){ const ax=an.ax*w/2, ay=an.ay*h/2; x=ax+(x-ax)*an.sx; y=ay+(y-ay)*an.sy+an.dy*h; }
      const a=x*c-y*s,b=x*s+y*c;
      const dz=o.face==='t' ? -(a+b)*0.12 : o.face==='l' ? a*0.16 : o.face==='r' ? -a*0.16 : 0;
      const z=Math.max(0.03,Math.min(0.96,o.z+dz*this._dz(P.depth)/100));
      out.push((o.x-0.5)*2+(f[0]*a+f[2]*b)*2/asp,1-o.y*2-(f[1]*a+f[3]*b)*2,z*2-1,u,v);
    }
    return new Float32Array(out);
  },
  VS:`#version 300 es
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec2 aUV;
  layout(location=2) in vec2 aShape;
  layout(location=3) in vec4 aShapeColor;
  uniform mat4 uProj;
  out vec2 vUV;
  flat out vec2 vShape;
  flat out vec4 vShapeColor;
  void main(){ vUV=aUV; vShape=aShape; vShapeColor=aShapeColor; gl_Position=uProj*vec4(aPos,1.0); }`,
  FS:`#version 300 es
  precision highp float;
  uniform sampler2D uTex;
  uniform float uImageAspect,uAspect,uPadding,uFrame,uMat;
  uniform int uFit;
  uniform vec3 uPaper,uFrameColor;
  uniform float uAlpha;
  uniform float uCut;           // 1 = 透過のある画像: 透明な所を抜き、絵の輪郭に沿って Padding (紙) と Frame (枠) を付ける
  uniform sampler2D uSdf;       // 透過のある画像の距離場 (TEXTURE1)
  in vec2 vUV;
  flat in vec2 vShape;
  flat in vec4 vShapeColor;
  out vec4 frag;
  void main(){
    if(vShape.x>0.5){
      vec2 q=vUV-0.5;
      float d=max(abs(q.x),abs(q.y))-0.5;
      if(vShape.x>1.5) d=abs(length(q)-(0.5-vShape.y*0.5))-vShape.y*0.5;
      if(vShape.x>2.5) d=max(d,min(q.x,-q.y));
      if(vShape.x>3.5) d=length(q)-0.5;
      if(vShape.x>4.5){ vec2 a=vec2(q.x,q.y+0.5); d=max(max(0.894*a.x-0.447*a.y,-0.894*a.x-0.447*a.y),q.y-0.5); }
      float aa=max(fwidth(d),0.00001), alpha=(1.0-smoothstep(-aa,aa,d))*vShapeColor.a;
      if(alpha<0.001) discard;
      frag=vec4(vShapeColor.rgb,alpha); return;
    }
    vec2 metric=vec2(uAspect,1.0);
    float edge=min(min(vUV.x,1.0-vUV.x)*metric.x,min(vUV.y,1.0-vUV.y));
    if(uCut<0.5 && edge<uFrame){ frag=vec4(uFrameColor,uAlpha); return; }
    vec2 inset=vec2(uPadding+uFrame)/metric;
    vec2 inner=max(vec2(0.001),1.0-2.0*inset);
    vec2 uv=(vUV-inset)/inner;
    float target=uAspect*inner.x/inner.y;
    vec2 scale=vec2(1.0);
    if(uFit==0) scale=target>uImageAspect ? vec2(1.0,uImageAspect/target) : vec2(target/uImageAspect,1.0);
    if(uFit==1) scale=target>uImageAspect ? vec2(target/uImageAspect,1.0) : vec2(1.0,uImageAspect/target);
    vec2 q=(uv-0.5)*scale+0.5;
    bool inside=all(greaterThanEqual(uv,vec2(0.0))) && all(lessThanEqual(uv,vec2(1.0))) && all(greaterThanEqual(q,vec2(0.0))) && all(lessThanEqual(q,vec2(1.0)));
    vec4 ink=inside ? texture(uTex,q) : vec4(0.0);
    if(uCut>0.5){
      // 輪郭までの距離 (版面の高さ単位): 距離場 (画像の高さに対する割合) を読み、画像の外は縁までの距離を足して版面の単位へ直す
      float px=max(fwidth(vUV.y),1e-5);   // 1 画素の大きさ (版面の高さ単位)。分岐の外で求める
      float R=uPadding+uFrame, dmin=0.0;
      if(ink.a<=0.5){
        vec2 qc=clamp(q,0.0,1.0);
        float dImg=texture(uSdf,qc).r+length((q-qc)*vec2(uImageAspect,1.0));
        dmin=dImg*inner.y/scale.y;
      }
      // 下地: 輪郭から Padding までは紙 (Paper Margin = Paper のとき)、その外側 Frame の幅は枠。縁は 1 画素の幅でなめらかにする。絵はその上に重ねる
      vec4 under=vec4(0.0);
      if(dmin>0.0){
        float inFrame=smoothstep(uPadding-px,uPadding+px,dmin)*(1.0-smoothstep(R-px,R+px,dmin));
        float inPaper=uMat>0.5 ? 1.0-smoothstep(uPadding-px,uPadding+px,dmin) : 0.0;
        float a2=clamp(inFrame+inPaper,0.0,1.0);
        if(a2>0.0) under=vec4((uFrameColor*inFrame+uPaper*inPaper)/max(inFrame+inPaper,1e-5),a2);
      }
      float a=ink.a+under.a*(1.0-ink.a);
      if(a<0.001) discard;
      frag=vec4((ink.rgb*ink.a+under.rgb*under.a*(1.0-ink.a))/a,a*uAlpha); return;
    }
    float alpha=ink.a+(1.0-ink.a)*uMat;
    if(alpha<0.001) discard;
    // Each sample remains straight alpha, including white images and clear margins.
    frag=vec4((ink.rgb*ink.a+uPaper*(1.0-ink.a)*uMat)/alpha,alpha*uAlpha);
  }`,
  init(gl){
    if(this.initialized) return true;
    this.gl=gl;
    const shaders=[];
    for(const [type,src] of [[gl.VERTEX_SHADER,this.VS],[gl.FRAGMENT_SHADER,this.FS]]){
      const sh=gl.createShader(type); gl.shaderSource(sh,src); gl.compileShader(sh); shaders.push(sh);
      if(!__glReady(gl,sh,false)){ console.error('Image Construct:',gl.getShaderInfoLog(sh)); shaders.forEach(s=>gl.deleteShader(s)); return false; }
    }
    const prog=gl.createProgram(); shaders.forEach(sh=>gl.attachShader(prog,sh)); gl.linkProgram(prog);
    shaders.forEach(sh=>gl.deleteShader(sh));
    if(!__glReady(gl,prog,true)){ console.error('Image Construct:',gl.getProgramInfoLog(prog)); gl.deleteProgram(prog); return false; }
    this.prog=prog; this.loc={};
    for(const name of ['uProj','uTex','uImageAspect','uAspect','uPadding','uFrame','uMat','uFit','uPaper','uFrameColor','uAlpha','uCut','uSdf']) this.loc[name]=gl.getUniformLocation(prog,name);
    this.vao=gl.createVertexArray(); this.vbo=gl.createBuffer();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER,6*5*4,gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
    gl.bindVertexArray(null);
    this.initialized=true; this.loadFolders(); return true;
  },
  render(opts){
    if(!this.initialized && !this.init(this.gl || GL.gl)) return;
    const {fbo,w,h,slot='A'}=opts, gl=this.gl,P=this.P;
    const os=typeof GL !== 'undefined' && GL._osCur;
    this._aspect=os && os.bw && os.bh ? os.bw/os.bh : w/h;
    this._syncFolder();
    const scene=this.step(opts);
    const keep=typeof GL !== 'undefined' && GL.kindKeepsDepth && GL.kindKeepsDepth(fbo);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    if(!keep){
      if(!this.depthRBO || this.depthW!==w || this.depthH!==h){
        if(this.depthRBO) gl.deleteRenderbuffer(this.depthRBO);
        this.depthRBO=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,this.depthRBO);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h); this.depthW=w; this.depthH=h;
      }
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.depthRBO);
    }
    gl.viewport(0,0,w,h); gl.depthMask(true); gl.clearDepth(1);
    const opaque=slot!=='B' && opts.opaque!==false;
    gl.clearColor(...(opaque ? App.bgOf(P.bg) : [0,0,0]),opaque ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);
    const id=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
    gl.uniformMatrix4fv(this.loc.uProj,false,typeof GL !== 'undefined' && GL.osProj ? GL.osProj(id) : id);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.loc.uTex,0);
    gl.uniform1i(this.loc.uFit,Math.round(this._num('fit',0,2)));
    gl.uniform1f(this.loc.uPadding,Math.min(0.4,this._dz(P.padding)/100));
    gl.uniform1f(this.loc.uFrame,Math.min(0.2,this._dz(P.frame)/100));
    gl.uniform1f(this.loc.uMat,P.mat ? 1 : 0);
    gl.uniform3fv(this.loc.uPaper,P.paper); gl.uniform3fv(this.loc.uFrameColor,P.frameColor); gl.uniform1f(this.loc.uAlpha,1);
    gl.uniform1f(this.loc.uCut,0); gl.uniform1i(this.loc.uSdf,1);
    if(scene.visibleShapes && P.shapesLayer!==1) this._renderShapes(scene);
    gl.vertexAttrib2f(2,0,0);
    for(let i=0;i<scene.visible;i++){
      const o=scene.plan[i], tex=this.textures[o.tex%this.textures.length]; if(!tex || o.skip) continue;
      gl.uniform1f(this.loc.uAspect,o.aspect ?? Math.max(0.1,this._dz(P.aspect)/100));
      gl.bindTexture(gl.TEXTURE_2D,tex.tex); gl.uniform1f(this.loc.uImageAspect,tex.aspect); gl.uniform1f(this.loc.uCut,tex.cut && tex.sdf ? 1 : 0); if(tex.sdf){ gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,tex.sdf); gl.activeTexture(gl.TEXTURE0); }
      const an=this._appearOf(scene,i,o); gl.uniform1f(this.loc.uAlpha,an ? an.alpha : 1);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,this.vertices(o,an)); gl.drawArrays(gl.TRIANGLES,0,6);
    }
    if(scene.visibleShapes && P.shapesLayer===1) this._renderShapes(scene);
    // The common compositor expects straight RGBA. Normalize blended transparent
    // pixels in a copy pass; opaque frames / opaque paper mats need no normalization.
    if(!opaque && (!P.mat || scene.visibleShapes)) this._straighten(fbo,w,h);
    this.depthInfo={near:0,far:1,cam:0.5,R:0.5,linear:true};
    if(!keep) gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,null);
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  },
  _renderShapes(scene){
    const gl=this.gl,P=this.P,plan=scene.plan;
    if(!this.shapeVAO){
      this.shapeVAO=gl.createVertexArray(); this.shapeVBO=gl.createBuffer();
      gl.bindVertexArray(this.shapeVAO); gl.bindBuffer(gl.ARRAY_BUFFER,this.shapeVBO);
      for(const [loc,size,offset] of [[0,3,0],[1,2,12],[2,2,20],[3,4,28]]){
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,size,gl.FLOAT,false,44,offset);
      }
      this.shapeTex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.shapeTex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    } else { gl.bindVertexArray(this.shapeVAO); gl.bindBuffer(gl.ARRAY_BUFFER,this.shapeVBO); }
    const sig=JSON.stringify([P.depth,P.shapesAmount,P.shapesColor,App.bgOf(P.bg),P.paper,P.frameColor]);
    // 登場アニメーションで動いている図形があるフレームは、頂点を作り直す (出終わったら一度作り直して以降はキャッシュ)
    const anims=plan.shapes.map((o,i)=>i<scene.visibleShapes ? this._shapeAppearOf(scene,i,o) : null), moving=anims.some(Boolean);
    if(this._shapePlan!==plan || this._shapeSig!==sig || moving || this._shapeMoving){
      this._shapeMoving=moving;
      const ink=[0,0,0], palette=P.shapesColor===3 ? [[0.8,0.13,0.1],ink,[0.95,0.91,0.8]] : P.shapesColor===2 ? [P.frameColor,P.paper,App.bgOf(P.bg)] : P.shapesColor===1 ? [P.frameColor,ink,P.paper] : [ink,ink,ink];
      const data=new Float32Array(plan.shapes.length*6*11);
      const kinds={band:1,line:1,bar:1,circle:2,arc:3,dot:4,triangle:5};
      plan.shapes.forEach((o,i)=>{
        const an=anims[i], v=this.vertices(o,an), color=palette[o.color];
        for(let j=0;j<6;j++) data.set([...v.subarray(j*5,j*5+5),kinds[o.shape],o.stroke,...color,this._dz(this._num('shapesAmount',0,100))/100*(an ? an.alpha : 1)],(i*6+j)*11);
      });
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW); this._shapePlan=plan; this._shapeSig=sig;
    }
    gl.bindTexture(gl.TEXTURE_2D,this.shapeTex); gl.drawArrays(gl.TRIANGLES,0,scene.visibleShapes*6);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);
  },
  _straighten(fbo,w,h){
    const gl=this.gl;
    if(!this.alphaProg){
      const vs=gl.createShader(gl.VERTEX_SHADER), fs=gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(vs,'#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0,1); }');
      gl.shaderSource(fs,'#version 300 es\nprecision highp float; uniform sampler2D uTex; out vec4 frag; void main(){ vec4 c=texelFetch(uTex,ivec2(gl_FragCoord.xy),0); frag=vec4(c.a>0.0001 ? c.rgb/c.a : vec3(0),c.a); }');
      gl.compileShader(vs); gl.compileShader(fs);
      if(!__glReady(gl,vs,false) || !__glReady(gl,fs,false)){ gl.deleteShader(vs); gl.deleteShader(fs); return; }
      const p=gl.createProgram(); gl.attachShader(p,vs); gl.attachShader(p,fs); gl.linkProgram(p);
      gl.deleteShader(vs); gl.deleteShader(fs);
      if(!__glReady(gl,p,true)){ gl.deleteProgram(p); return; }
      this.alphaProg=p; this.alphaLoc=gl.getUniformLocation(p,'uTex'); this.alphaTex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,this.alphaTex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      this.alphaFbo=gl.createFramebuffer();
    }
    // スロットの FBO は半精度 float のことがある (Slot B)。float の絵は copyTexSubImage2D で写せず (何も写らず全面が透明になっていた)、同じ型のテクスチャへ blit する
    const type=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE), half=type===gl.HALF_FLOAT || type===gl.FLOAT;
    if(this.alphaW!==w || this.alphaH!==h || this.alphaHalf!==half){
      gl.bindTexture(gl.TEXTURE_2D,this.alphaTex);
      if(half) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.alphaFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.alphaTex,0);
      this.alphaW=w; this.alphaH=h; this.alphaHalf=half;
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.alphaFbo);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.alphaTex);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(this.alphaProg); gl.uniform1i(this.alphaLoc,0); gl.drawArrays(gl.TRIANGLES,0,3); gl.depthMask(true);
  },
};

// Eight FUDE pattern families × six distinct compositions. Palettes and recipes
// contain only presentation values, never folders, filenames, pixels or data URLs.
ImageConstruct.LOOKS = (()=>{
  const names=[
    ['Red Axis','Black Lever','Ivory Beam','Blue Pivot','Floor Signal','Three Axes'],
    ['Red Giant','Small Chorus','White Monument','Blue Counter','Corner Hero','Wall Colossus'],
    ['Red Matrix','Black Modules','Ivory Lattice','Blue Ledger','Floor Tiles','Room Grid'],
    ['Red Border','Black Aperture','Ivory Window','Blue Perimeter','Floor Frame','Wall Portal'],
    ['Red Slash','Black Diagonal','Ivory Wedge','Blue Traverse','Floor Cut','Room Diagonal'],
    ['Red Steps','Black Cascade','Ivory Ascent','Blue Flight','Floor Stairs','Wall Steps'],
    ['Red Cross','Black Junction','Ivory Crossing','Blue Brace','Floor Cross','Room Junction'],
    ['Red Spokes','Black Sector','Ivory Fan','Blue Radius','Floor Rays','Room Fan'],
  ];
  // Look は上のブロック (Source / Layout / Projection) の値だけを持つ。Images ブロックの値は全 Look 共通 (P の既定)
  // 8 つの構成ごとに Flat (1 列目) と Iso (6 列目) の 2 つを残す。id は 48 個だった頃の通し番号
  return names.flatMap((group,pattern)=>group.map((name,v)=>({id:pattern*6+v,name,p:{
    pattern,angleSys:v%2,projection:v>=4 || v===2 ? 1 : 0,faces:v===4 ? 1 : v===2 ? 4 : 0,
    cvAngle:[0,90,0,-90,0,0][v],cvSnap:1,cvMirror:[0,1,2,3,0,1][v],
    cvSpread:[95,110,90,100,110,95][v],cvOffX:[-6,10,-12,8,0,5][v],cvOffY:[4,-6,6,-8,3,-3][v],depth:100,
  }}))).filter(l=>l.id%6===0 || l.id%6===5);
})();
// Capture before init and before App state/default restoration.
Object.assign(ImageConstruct.P, JSON.parse(JSON.stringify(ImageConstruct.LOOKS.find(l=>l.id===5).p)), {look:5});
ImageConstruct.PDefaults = JSON.parse(JSON.stringify(ImageConstruct.P));
ImageConstruct.PARAM_HELP = {
  shapesOn:'配置の軸に沿って帯・線・棒・円・円弧・点を加えます。既定は Off。Look を切り替えても保持します。',
  shapesAmount:'図形の不透明度。0% は描画なし。',
  shapesDensity:'図形の数。0% はなし、100% は最大 25 個。Place では Write Beats ごとに画像と図形を交互に 1 つずつ置きます。',
  shapesWidth:'線の太さ (0.0 = 最細、1.0 = 最太)。主軸の帯は 4 倍、短い棒は 2 倍。',
  shapesColor:'Ink は黒、Accent は差し色・黒・紙、Palette は Look の差し色・紙・背景色、Constructivist は赤・黒・クリームを使います。',
  shapesSet:'図形の種類。Mixed は帯・線・棒・円・円弧・点、Constructivist は帯・棒・三角・円・円弧・線、Bars は帯・線・棒だけ、Round は円・円弧・点だけ、Triangles は三角だけ。',
  shapesPlace:'図形を置く軸。Axis は画像の配置の軸、Diagonal は画面中央を通る 45° の対角線、Orthogonal は軸を縦横のどちらかにそろえます。',
  shapesSize:'円・三角・棒の大きさ (100% = 既定)。',
  shapesSnap:'図形の傾きの刻み。Layout は Snap に従い、15° / 45° / 90° は図形だけをその刻みにそろえます。',
  shapesAngleVar:'図形ごとの傾きのばらつき。100% で最大 ±90° (Shape Snap の刻みに丸めます)。',
  shapesLayer:'Behind は図形を画像の背後に、Front は画像の上に重ねます。',
  sizeVar:'画像ごとの大きさのばらつき。0% は従来どおり、100% は各画像を 0.5〜2 倍にします。構図を引き直すまで固定。',
  aspectVar:'画像ごとの縦横比のばらつき。100% は Aspect の 0.5〜2 倍。構図を引き直すまで固定。',
  angleVar:'画像ごとの傾きのばらつき。100% で最大 ±90°。Snap の刻みに従い、Off なら自由な角度になります。',
  positionVar:'画像ごとの位置のずれ。100% で縦横それぞれ画面の高さの ±25%。構図を引き直すまで固定。',
  heroScale:'最大の 1 枚の大きさ。ほかの画像の大きさ (中央値) に対する倍率で、1.00 で同じ、2.00 で 2 倍。全 Look 共通で、Look を切り替えても保持します。',
  heroVar:'Hero の大きさのばらつき。100% で 0.5〜2 倍。構図を引き直すまで固定。',
  appear:'画像の登場アニメーション。Off は従来どおり即時表示。Auto は床・横長の画像を中心からポップ、壁に立つ・縦長の画像を下から伸ばします。Pop / Grow / Fade / Drop は全画像に同じ動き。',
  appearTime:'登場アニメーションの長さ (拍)。',
  shapesAppear:'図形の登場アニメーション。Off は従来どおり即時表示。Auto は帯・線・棒・弧を端から描き、円・点・三角を中心からポップします。Draw は端から、Center は中心から両側へ伸び、Pop / Grow / Fade は画像と同じ動き。',
  shapesAppearTime:'図形の登場アニメーションの長さ (拍)。',
  folder:'画像フォルダを構成主義の配置で組む。取り込み済み・臨時ドロップのフォルダも選べます。',
  look:'Look は配置と投影 (Layout / Projection) だけを決め、Images 以降の値は全 Look 共通で切り替えても保持します。Random は構図を引き直すたび、直前と異なる Look を選びます。',
  lookVals:'今の配置 (Layout / Projection) を、選んでいる Look に上書き保存します。Clear で Look の元の値に戻します。保存した Look は Random・Auto でも使います。',
  pattern:'FUDE と共有する構成: Axis / Hero / Grid / Frame / Diagonal / Stairs / Cross / Radial。',
  projection:'Flat は画面に平らに、Iso は床と左右の壁に画像を貼ります。',
  noteWrite:'1 枚を置く拍数。Redraw は構図全体の切替間隔。Drone も BPM に合わせて進みます。',
  noteHold:'全部を置いたあと、次の構図まで保持する拍数。',
  lookEvery:'Auto で構成プリセットを切り替える拍数。画像フォルダは変えません。',
  fit:'Crop は切り抜き、Contain は縦横比を保って全体表示、Stretch は枠に合わせて伸縮。',
  mat:'余白の紙を表示。Off では画像の外側を透過します。透過のある画像 (PNG など) は透明な所を抜き、Padding = 輪郭に沿った紙の縁、Frame = その外側の枠になります。',
};
