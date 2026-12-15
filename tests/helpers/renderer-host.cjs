/* W4 development-only host. Real project JS and mesh JSON; mocked DOM/WebGL.
 * Call counts and CPU samples from this host are NOT browser/GPU benchmarks. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {performance} = require('node:perf_hooks');

class Element {
  constructor() {
    this.clientWidth = 640; this.clientHeight = 480; this.width = 0; this.height = 0;
    this.listeners = new Map(); this.captures = new Set(); this.style = {};
    this.classList = {toggle() {}, remove() {}};
  }
  addEventListener(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(fn); }
  removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
  emit(name, values = {}) { const event = {target:this, preventDefault() {}, ...values}; for (const fn of this.listeners.get(name) || []) fn(event); return event; }
  closest() { return null; }
  focus() {}
  getBoundingClientRect() { return {left:0, top:0, width:this.clientWidth, height:this.clientHeight}; }
  setPointerCapture(id) { this.captures.add(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  releasePointerCapture(id) { this.captures.delete(id); }
}
function fakeGL() {
  let serial = 0;
  const calls = {}, live = {Buffer:new Set(), Texture:new Set(), Program:new Set(), Shader:new Set()};
  const gl = {calls, live, uniforms:{}, enabledAttributes:new Set(), attributeSizes:new Map(), bindings:{}};
  const count = name => { calls[name] = (calls[name] || 0) + 1; };
  const constants = 'DEPTH_TEST LEQUAL CULL_FACE BACK ARRAY_BUFFER ELEMENT_ARRAY_BUFFER STATIC_DRAW DYNAMIC_DRAW COMPILE_STATUS LINK_STATUS VERTEX_SHADER FRAGMENT_SHADER FLOAT TRIANGLES UNSIGNED_SHORT BLEND ONE ONE_MINUS_SRC_ALPHA COLOR_BUFFER_BIT DEPTH_BUFFER_BIT TEXTURE_2D UNPACK_FLIP_Y_WEBGL UNPACK_COLORSPACE_CONVERSION_WEBGL BROWSER_DEFAULT_WEBGL NONE RGBA UNSIGNED_BYTE TEXTURE_MIN_FILTER TEXTURE_MAG_FILTER LINEAR LINEAR_MIPMAP_LINEAR TEXTURE_WRAP_S TEXTURE_WRAP_T CLAMP_TO_EDGE REPEAT TEXTURE0'.split(' ');
  constants.forEach((key,i) => {gl[key] = i+1;}); gl.NO_ERROR = 0;
  for (const kind of Object.keys(live)) {
    gl['create'+kind] = () => {count('create'+kind); const value={kind,id:++serial}; live[kind].add(value); return value;};
    gl['delete'+kind] = value => {if (value) {count('delete'+kind); live[kind].delete(value);}};
  }
  for (const name of 'shaderSource compileShader attachShader linkProgram useProgram enable disable depthFunc cullFace clearColor depthMask clear blendFunc viewport pixelStorei texImage2D texParameteri activeTexture bindTexture generateMipmap drawElements vertexAttribPointer'.split(' '))
    gl[name] = (...args) => {count(name); if(name==='vertexAttribPointer') gl.attributeSizes.set(args[0], gl.bindings[gl.ARRAY_BUFFER]);};
  for (const name of ['uniform1f','uniform1i','uniform3fv','uniform4f','uniformMatrix4fv','uniformMatrix3fv'])
    gl[name] = (location, ...args) => {count(name); gl.uniforms[location] = args;};
  gl.enableVertexAttribArray = index => {count('enableVertexAttribArray'); gl.enabledAttributes.add(index);};
  gl.disableVertexAttribArray = index => {count('disableVertexAttribArray'); gl.enabledAttributes.delete(index);};
  gl.bindBuffer = (target, buffer) => {count('bindBuffer'); gl.bindings[target] = buffer;};
  gl.bufferData = (target,data) => {count('bufferData'); const buffer=gl.bindings[target]; if(buffer) buffer.bytes = typeof data==='number'?data:data.byteLength;};
  gl.getShaderParameter = gl.getProgramParameter = () => true;
  gl.getShaderInfoLog = gl.getProgramInfoLog = () => '';
  const attrs = {aPos:0,aNorm:1,aPigment:2,aAssetUv:3,aAssetTangent:4,aUV:5};
  gl.getAttribLocation = (_, name) => {count('getAttribLocation'); return attrs[name]??-1;};
  gl.getUniformLocation = (_,name) => {count('getUniformLocation'); return name;};
  gl.getExtension = () => null; gl.getError = () => 0;
  gl.resetCounts = () => { for(const key of Object.keys(calls)) delete calls[key]; };
  gl.invalidate = () => {for(const set of Object.values(live))set.clear();};
  return gl;
}
async function createHost(options = {}) {
  const root = options.root || path.resolve(__dirname,'../..');
  const frames=new Map(), statuses=[], requests=[]; let serial=0;
  const gl=fakeGL();
  const ctx2d = {fillRect(){},clearRect(){},fillText(){},drawImage(){},measureText(text){return {width:String(text).length*20};}};
  class Canvas extends Element { getContext(kind){return kind==='2d'?ctx2d:gl;} toDataURL(){return 'data:image/png;base64,MOCK';} }
  const canvas=new Canvas();
  const document=Object.assign(new Element(),{hidden:false,baseURI:'http://ccl.test/',createElement:()=>new Canvas()});
  class Image {
    set src(url) { this.url=url; const file=path.join(root,new URL(url).pathname); try {const png=fs.readFileSync(file); this.width=png.readUInt32BE(16);this.height=png.readUInt32BE(20);queueMicrotask(()=>this.onload?.());}catch{queueMicrotask(()=>this.onerror?.());} }
  }
  const window=Object.assign(new Element(),{document, Image, devicePixelRatio:1,matchMedia:()=>({matches:true}),fetch:async file=>{
    requests.push(file); const resolved=path.resolve(root,file); if(!resolved.startsWith(root+path.sep))throw Error('Fixture path outside project');
    return {ok:true,json:async()=>JSON.parse(fs.readFileSync(resolved,'utf8'))};
  }});
  const context=vm.createContext({window,document,URL,HTMLCanvasElement:Canvas,performance,
    requestAnimationFrame:fn=>{frames.set(++serial,fn);return serial;},cancelAnimationFrame:id=>frames.delete(id),
    ResizeObserver:class{observe(){}disconnect(){}},console});
  for(const file of ['builder-catalog','cake-models','decoration-pack-data','decoration-catalog','decoration-contact-data','cake-decoration-assets','cake-details','cake-renderer'])
    vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),context,{filename:file+'.js'});
  const viewer=new window.CakeRenderer(canvas,{autoFitStructure:true,observeVisibility:false,onStatus:(...args)=>statuses.push(args)});
  await viewer.ready; await Promise.resolve();
  return {root,viewer,window,document,canvas,gl,frames,statuses,requests,context,
    tick(){const batch=[...frames.values()];frames.clear();for(const callback of batch)callback(performance.now());},
    async scene(count,kind='repeated') {
      const stack=window.CakeGeometry.getStack('round');
      const ids=kind==='mixed'?['rose','strawberry','tulip','fig','cherry','daisy','blueberry','star']:['rose'];
      const decorations=Array.from({length:count},(_,i)=>{
        const def=window.DecorationCatalog.get(ids[i%ids.length])||window.DecorationCatalog.entries[0];
        return window.CakeDecorationAssets.normalize({id:'w4-'+i,x:10+(i%10)*8,y:10+(Math.floor(i/10)%10)*8,rotation:(i*37)%360,surface:'top'},def,1,stack[1],null);
      });
      const state={shape:'round',tiers:1,weight:'1kg',color:'#F6E1DC',decorations,message:''};
      await viewer.update(state); await viewer.waitForDecorationAssets(decorations); this.tick(); return state;
    }
  };
}
module.exports={createHost,Element,fakeGL};
