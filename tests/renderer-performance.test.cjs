const test = require('node:test');
const assert = require('node:assert/strict');
const {createHost} = require('./helpers/renderer-host.cjs');
const close=(a,b,epsilon=1e-4)=>assert.ok(Math.abs(a-b)<epsilon,`${a} != ${b}`);
const plain=value=>JSON.parse(JSON.stringify(value));

test('W4 camera projection/ray round trips use canvas-local CSS pixels and return independent matrices',async()=>{
 const h=await createHost();await h.scene(1);
 for(const [width,height] of [[640,480],[320,720],[1200,400]]) for(const pitch of [0,.36,Math.PI/2,Math.PI,Math.PI*1.5]) {
  h.canvas.clientWidth=width;h.canvas.clientHeight=height;
  Object.assign(h.viewer.view,{yaw:.7,pitch});
  const point=h.viewer.getInstanceTransform('w4-0').point;
  const projected=h.viewer.projectPoint(Array.from(point));assert.ok(projected);
  const ray=h.viewer.getPickingRay(projected.x,projected.y);assert.ok(ray);
  const delta=point.map((v,i)=>v-ray.origin[i]);
  const t=delta.reduce((s,v,i)=>s+v*ray.direction[i],0);
  delta.forEach((v,i)=>close(v,ray.direction[i]*t));
  const camera=h.viewer.getCameraProjection();camera.mvp.fill(0);
  assert.notEqual(h.viewer.getCameraProjection().mvp[15],0);
 }
 assert.equal(h.viewer.getPickingRay(-1,20),null);
 assert.equal(h.viewer.getPickingRay(NaN,20),null);
 assert.equal(h.viewer.projectPoint([Infinity,0,0]),null);
 h.viewer.dispose();assert.equal(h.viewer.getCameraProjection(),null);
});

test('W4 uses indexed instances and one frame projection context without rebuilding shared mesh buffers',async()=>{
 const h=await createHost();const state=await h.scene(20);
 const source=h.viewer.details.instances, index=h.viewer._sceneIndex();
 let contexts=0;const method=h.viewer._projectionContext.bind(h.viewer);
 h.viewer._projectionContext=(...args)=>{contexts++;return method(...args);};
 source.find=()=>{throw Error('linear instance lookup');};
 h.viewer.onFrame=()=>{for(const piece of state.decorations){assert.ok(h.viewer.projectDecoration(piece));assert.equal(h.viewer._sceneIndex(),index);}};
 h.gl.resetCounts();h.viewer.rotateYaw(.1);h.tick();
 assert.equal(contexts,1);assert.equal(h.gl.calls.bufferData||0,0);
 assert.equal(h.gl.calls.drawElements,42);assert.equal(h.gl.calls.uniform4f,1);
 assert.equal(h.frames.size,0,'on-demand renderer has no idle loop');
 h.viewer.dispose();
});

test('W4 previews reuse Phase 1 transforms without mutating committed data or rebuilding unrelated instances',async()=>{
 const h=await createHost();const state=await h.scene(10);
 const original=JSON.stringify(h.viewer.detailState), input=JSON.stringify(state), view=JSON.stringify(h.viewer.getView());
 const transform=h.viewer.getInstanceTransform('w4-0'), other=h.viewer.details.instances[1], source=h.viewer.details.instances;
 h.gl.resetCounts();
 assert.equal(h.viewer.previewDecoration('w4-0',{x:65,y:35,rotation:80}),true);
 assert.notDeepEqual(plain(h.viewer.getInstanceTransform('w4-0').matrix),plain(transform.matrix));
 const piece={...state.decorations[0],x:65,y:35,rotation:80};
 const def=h.window.DecorationCatalog.get(piece.type),variant=h.window.DecorationCatalog.variant(def,piece.variant);
 const stack=h.window.CakeGeometry.getStack('round');
 const expected=h.window.CakeDecorationAssets.attachment(piece,variant,stack[1],stack[1].width,h.window.DecorationContactData[def.id+'/'+variant.id]);
 assert.deepEqual(Array.from(h.viewer.getInstanceTransform('w4-0').matrix),Array.from(expected.matrix));
 h.tick();
 assert.equal(h.viewer.details.instances,source);assert.equal(h.viewer._renderInstances()[1],other);
 assert.equal(JSON.stringify(h.viewer.detailState),original);assert.equal(JSON.stringify(state),input);
 assert.equal(JSON.stringify(h.viewer.getView()),view);assert.equal(h.gl.calls.bufferData||0,0);
 assert.equal(h.viewer.clearDecorationPreview('w4-0'),true);h.tick();
 assert.deepEqual(Array.from(h.viewer.getInstanceTransform('w4-0').matrix),Array.from(transform.matrix));
 assert.equal(h.viewer.clearDecorationPreview('missing'),false);
 h.viewer.dispose();
});

test('W4 rejects malformed/unsupported preview requests atomically and committed snapshots supersede previews',async()=>{
 const h=await createHost();const state=await h.scene(1);const original=Array.from(h.viewer.getInstanceTransform('w4-0').matrix);
 for(const pose of [null,{x:NaN},{scale:-1},{tier:99},{tier:1.5},{type:'fig'},{variant:'bogus'},{surface:'ceiling'},{rotation:Infinity},{x:null},{tint:'#112233'}])
  assert.equal(h.viewer.previewDecoration('w4-0',pose),false);
 assert.deepEqual(Array.from(h.viewer.getInstanceTransform('w4-0').matrix),original);
 assert.equal(h.viewer.previewDecoration('missing',{x:55}),false);
 assert.equal(h.viewer.previewDecoration('w4-0',{x:65}),true);
 await h.viewer.update(state);assert.equal(h.viewer.previews.size,0);
 const copy=h.viewer.getInstanceTransform('w4-0');copy.matrix.fill(0);copy.bounds[0][0]=999;
 assert.deepEqual(Array.from(h.viewer.getInstanceTransform('w4-0').matrix),original);
 h.viewer.dispose();
});

function installRing(h,{yOffset=.3}={}) {
 const top=h.viewer.models.get(h.viewer.modelKey()).meshes[1].top;
 const y=top+yOffset;
 const positions=[[-.3,0,-.3],[.3,0,-.3],[.3,0,.3],[-.3,0,.3],[-.12,0,-.12],[.12,0,-.12],[.12,0,.12],[-.12,0,.12]].flat();
 const indices=[0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
 const mesh={groups:[]},matrix=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,y,0,1]);
 const instance={owner:'ring',mesh,matrix,bounds:[[-.3,.3],[y-.001,y+.001],[-.3,.3]],point:[0,y,0],normal:[0,1,0],anchorTier:1};
 h.viewer.details.instances=[instance];h.viewer.details.meshes=[];h.viewer.details.labels=[];h.viewer.details.text=null;
 h.viewer.details.assets.entries.set('test-ring',{gpu:mesh,data:{vertices:positions,elements:indices,stride:3}});
 h.viewer.details.key='test-ring-'+y;
 h.viewer.renderedDetailState=h.viewer.detailState;
 h.viewer.renderedDetailTop=h.viewer.models.get(h.viewer.modelKey()).meshes[1];
 Object.assign(h.viewer.view,{yaw:0,pitch:Math.PI/2});
 return {y,instance};
}

test('W4 triangle picking does not select empty gaps or select through nearer opaque cake geometry',async()=>{
 const h=await createHost();await h.scene(0);
 let {y}=installRing(h);
 let p=h.viewer.projectPoint([0,y,0]);
 assert.equal(h.viewer.pick(p.x,p.y)?.kind,'cake','the gap in a ring is not its bounding box');
 assert.equal(h.viewer.pickDecoration(p.x,p.y),null);
 p=h.viewer.projectPoint([.23,y,0]);
 let hit=h.viewer.pickDecoration(p.x,p.y);assert.equal(hit?.id,'ring');assert.equal(hit.approximate,false);close(hit.point[1],y);
 ({y}=installRing(h,{yOffset:-.2}));p=h.viewer.projectPoint([.23,y,0]);
 assert.equal(h.viewer.pick(p.x,p.y)?.kind,'cake');assert.equal(h.viewer.pickDecoration(p.x,p.y),null);
 h.viewer.dispose();
});

test('W4 exact picking can hit the actual supplied rose mesh',async()=>{
 const h=await createHost();await h.scene(1);
 Object.assign(h.viewer.view,{yaw:0,pitch:Math.PI/2});
 const t=h.viewer.getInstanceTransform('w4-0');const c=t.bounds.map(([a,b])=>(a+b)/2);
 let found=null;
 for(const dx of [0,-.04,.04,-.08,.08]) for(const dz of [0,-.04,.04]) {
  const p=h.viewer.projectPoint([c[0]+dx,c[1],c[2]+dz]);const hit=h.viewer.pickDecoration(p.x,p.y);
  if(hit) found=hit;
 }
 assert.equal(found?.id,'w4-0');assert.equal(found.approximate,false);
 h.viewer.dispose();
});

test('W4 selected handle explicitly distinguishes UI visibility from approximate anchor visibility',async()=>{
 const h=await createHost();const state=await h.scene(1);
 Object.assign(h.viewer.view,{pitch:Math.PI});
 const p=h.viewer.projectDecoration(state.decorations[0],{selectedHandle:true});
 assert.equal(p.visibilityApproximate,true);assert.equal(p.anchorVisible,false);
 assert.equal(p.visible,p.inFrustum);
 h.viewer.dispose();
});

test('W4 disabling camera input cancels capture without altering the design',async()=>{
 const h=await createHost();await h.scene(1);
 h.canvas.emit('pointerdown',{pointerId:1,button:0,pointerType:'mouse',clientX:10,clientY:10});
 assert.equal(h.viewer.pointers.size,1);h.viewer.setCameraInteractionEnabled(false);
 assert.equal(h.viewer.pointers.size,0);assert.equal(h.canvas.captures.size,0);
 h.canvas.emit('pointerdown',{pointerId:1,button:0,pointerType:'mouse',clientX:10,clientY:10});assert.equal(h.viewer.pointers.size,0);
 h.viewer.setCameraInteractionEnabled(true);
 h.canvas.emit('pointerdown',{pointerId:1,button:0,pointerType:'mouse',clientX:10,clientY:10});assert.equal(h.viewer.pointers.size,1);
 h.viewer.dispose();
});

test('W4 snapshots default to committed geometry and restore temporary previews afterwards',async()=>{
 const h=await createHost();await h.scene(1);h.viewer.previewDecoration('w4-0',{x:75});
 const rendered=[];h.viewer.onFrame=()=>rendered.push(h.viewer._renderInstances()[0].matrix[12]);
 const committed=h.viewer.details.instances[0].matrix[12],preview=h.viewer._renderInstances()[0].matrix[12];
 h.viewer.snapshot();assert.equal(rendered[0],committed);assert.equal(h.viewer._renderInstances()[0].matrix[12],preview);
 h.viewer.snapshot(240,{includePreview:true});assert.equal(rendered.at(-1),preview);
 h.viewer.dispose();
});

test('W4 context recovery drops stale preview handles, reloads textures and preserves committed state',async()=>{
 const h=await createHost();const state=await h.scene(10,'mixed');const original=JSON.stringify(h.viewer.detailState);
 const old=h.viewer.details, oldMesh=h.viewer.details.instances[0].mesh;
 h.viewer.previewDecoration('w4-0',{x:70});h.gl.invalidate();h.canvas.emit('webglcontextlost');
 assert.equal(h.viewer.contextLost,true);assert.equal(h.viewer.previews.size,0);assert.equal(h.frames.size,0);
 assert.equal(old.assets.disposed,true);assert.equal(h.viewer.getPickingRay(100,100),null);
 h.canvas.emit('webglcontextrestored');await h.viewer._load('round');await Promise.resolve();
 await h.viewer.waitForDecorationAssets(state.decorations);h.tick();
 assert.equal(h.viewer.contextLost,false);assert.notEqual(h.viewer.details.instances[0].mesh,oldMesh);
 assert.equal(JSON.stringify(h.viewer.detailState),original);assert.ok(h.viewer.details.assets.textures.size>0);
 h.viewer.dispose();for(const set of Object.values(h.gl.live))assert.equal(set.size,0);
});

test('W4 repeated remove/re-add reuses buffers and textures, then disposal drops owned references',async()=>{
 const h=await createHost();const state=await h.scene(20,'mixed');
 const buffers=h.gl.live.Buffer.size,textures=h.gl.live.Texture.size;
 for(let i=0;i<4;i++){await h.viewer.update({...state,decorations:[]});h.tick();await h.viewer.update(state);h.tick();}
 assert.equal(h.gl.live.Buffer.size,buffers);assert.equal(h.gl.live.Texture.size,textures);
 h.viewer._sceneIndex();h.viewer.requestDraw();h.viewer.dispose();h.viewer.dispose();
 assert.equal(h.viewer.details,null);assert.equal(h.viewer.sceneIndex,null);assert.equal(h.viewer.renderInstances,null);
 assert.equal(h.viewer.listeners.length,0);assert.equal(h.viewer.loads.size,0);assert.equal(h.frames.size,0);assert.equal(h.viewer.frameId,null);
 for(const set of Object.values(h.gl.live))assert.equal(set.size,0);
});

test('W4 text attribute state is not left enabled for the next indexed cake draw',async()=>{
 const h=await createHost();const state=await h.scene(1);
 await h.viewer.update({...state,message:'Hi',messageStyle:'topper'});h.tick();
 assert.equal(h.gl.enabledAttributes.has(5),false,'text UV buffer must not remain enabled');
 h.viewer.rotateYaw(.1);h.tick();assert.equal(h.gl.enabledAttributes.has(5),false);
 h.viewer.dispose();
});
