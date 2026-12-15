/* W4 Round 2: numerical/spatial invariants, not browser/device certification. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHost}=require('./helpers/renderer-host.cjs');
const fixtures=require('./renderer-scale-fixtures.js');
const inventory=require('./fixtures/renderer-asset-inventory.json');
const plain=value=>JSON.parse(JSON.stringify(value));
async function scene(h,count=50,kind='unique-textured') {
 const state=fixtures.state(count,kind,inventory,h.window);
 await h.viewer.update(state);await h.viewer.waitForDecorationAssets(state.decorations);h.tick();return state;
}
// Independent segment/AABB oracle preserves the old conservative policy.
function intersects(origin,direction,bounds,limit=.999) {
 let enter=0,exit=limit;
 for(let axis=0;axis<3;axis++) {
  if(Math.abs(direction[axis])<1e-8){if(origin[axis]<bounds[axis][0]||origin[axis]>bounds[axis][1])return false;}
  else {
   const a=(bounds[axis][0]-origin[axis])/direction[axis],b=(bounds[axis][1]-origin[axis])/direction[axis];
   enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));if(enter>exit)return false;
  }
 }
 return exit>0&&enter<limit;
}
function compareMarkers(h,state) {
 const v=h.viewer,context=v._projectionContext(),scene=v._sceneIndex();
 v.frameProjection=context;
 try {
  for(const piece of state.decorations) {
   const entry=scene.byOwner.get(piece.id),direction=entry.center.map((x,i)=>x-context.eye[i]);
   const expected=scene.proxies.some(item=>item.owner!==piece.id&&intersects(context.eye,direction,item.bounds));
   assert.equal(v._proxyOccluded(context.eye,direction,piece.id),expected,'proxy visibility '+piece.id);
   const actual=v.projectDecoration(piece),selected=v.projectDecoration(piece,{selectedHandle:true});
   if(actual.inFrustum&&entry.instance.normal.reduce((s,n,i)=>s+n*(context.eye[i]-entry.center[i]),0)>0)
    assert.equal(actual.occluded,expected,'marker '+piece.id);
   assert.equal(selected.visible,selected.inFrustum,'selected handle remains an explicit affordance');
  }
 }finally{v.frameProjection=null;}
}
test('W4 R2 spatial and temporal marker queries match exhaustive bounds across camera and previews',async()=>{
 const h=await createHost();
 for(const count of [1,10,20,50,100,200]) {
  const state=await scene(h,count,count%3?'unique-textured':'repeated');
  for(const pitch of [0,.36,1.2,Math.PI,4.5])for(const yaw of [0,.7,2.8]) {
   Object.assign(h.viewer.view,{pitch,yaw});compareMarkers(h,state);
  }
  for(const id of [state.decorations[0].id,state.decorations.at(-1).id]) {
   assert.ok(h.viewer.previewDecoration(id,{x:70,y:30,rotation:230}));h.tick();compareMarkers(h,state);
  }
  h.viewer.clearDecorationPreview(state.decorations[0].id);h.tick();compareMarkers(h,state);
  h.viewer.clearDecorationPreview();h.tick();compareMarkers(h,state);
 }
 h.viewer.dispose();
});
test('W4 R2 committed tree is shared across camera, previews and cancellation but replaced for a committed scene',async()=>{
 const h=await createHost(),state=await scene(h,100);
 compareMarkers(h,state);const index=h.viewer.proxyIndex,tree=index.tree;assert.ok(tree);
 for(let i=0;i<10;i++) {
  h.viewer.rotateYaw(.03);h.viewer.previewDecoration('scale-0',{x:40+i,y:35});h.tick();compareMarkers(h,state);
  assert.equal(h.viewer.proxyIndex,index);assert.equal(h.viewer.proxyIndex.tree,tree);
 }
 h.viewer.clearDecorationPreview();h.tick();compareMarkers(h,state);assert.equal(h.viewer.proxyIndex,index);
 await h.viewer.update({...state,decorations:state.decorations.slice(1)});h.tick();
 h.viewer._committedProxyIndex();assert.notEqual(h.viewer.proxyIndex,index);
 h.viewer.dispose();assert.equal(h.viewer.proxyIndex,null);assert.equal(h.frames.size,0);
});
test('W4 R2 candidate traversal never visits stale committed instances when a preview moves outside its tree',async()=>{
 const h=await createHost();await scene(h,100,'repeated');
 const v=h.viewer,index=v._committedProxyIndex();v._visitProxyCandidates([0,100,0],[0,-1,0],200,()=>false);
 assert.ok(index.tree);assert.ok(v.previewDecoration('scale-0',{x:98,y:50}));
 const live=v.getInstanceTransform('scale-0'),center=Array.from(live.bounds,([a,b])=>(a+b)/2),hits=[];
 v._visitProxyCandidates([center[0],100,center[2]],[0,-1,0],200,item=>{if(item.owner==='scale-0')hits.push(item);return false;});
 assert.equal(hits.length,1);assert.equal(hits[0],v.previews.get('scale-0'));
 v.clearDecorationPreview();h.tick();assert.equal(v._committedProxyIndex(),index);v.dispose();
});
test('W4 R2 current rays validate cached blockers including parallel rays, moved previews and removed owners',async()=>{
 const h=await createHost(),state=await scene(h,50,'repeated');
 for(const [eye,direction] of [[[100,100,100],[-1,-1,-1]],[[100,100,100],[0,1,0]],[[0,0,0],[0,0,0]],[[0,100,0],[0,-100,0]]]) {
  for(let n=0;n<2;n++) {
   const proxies=h.viewer._sceneIndex().proxies;
   const expected=proxies.some(item=>item.owner!=='scale-0'&&intersects(eye,direction,item.bounds));
   assert.equal(h.viewer._proxyOccluded(eye,direction,'scale-0'),expected);
  }
 }
 await h.viewer.update({...state,decorations:[]});h.tick();assert.equal(h.viewer._proxyOccluded([0,100,0],[0,-100,0],'scale-0'),false);
 h.viewer.dispose();
});
test('W4 R2 explicit Fit contains tall toppers and wide side arrangements without rotating the structural pivot',async()=>{
 const h=await createHost();
 for(const shape of ['round','square'])for(const tiers of [1,5]) {
  const stack=h.window.CakeGeometry.getStack(shape),pieces=[];
  for(const [i,id] of ['congratulations_topper','birthday_topper','tulip','magnolia'].entries()) {
   const def=h.window.DecorationCatalog.get(id),variant=h.window.DecorationCatalog.variant(def);
   pieces.push(h.window.CakeDecorationAssets.normalize({id:'fit-'+i,variant:variant.id,tier:tiers,scale:variant.placement.suggestedScaleRange[1],
    surface:i>1?'side':'top',u:i/4,v:.7,x:50,y:50},def,tiers,stack[tiers],null));
  }
  await h.viewer.update({shape,tiers,heightProfile:'standard',weight:'1kg',decorations:pieces,message:'Tall topper',messageStyle:'topper'});
  await h.viewer.waitForDecorationAssets(pieces);h.tick();
  const pivot=plain(h.viewer.cameraBounds.center),pose=h.viewer.getView();h.viewer.fitView();
  assert.equal(h.viewer.view.yaw,pose.yaw);assert.equal(h.viewer.view.pitch,pose.pitch);assert.deepEqual(plain(h.viewer.cameraBounds.center),pivot);
  const attached=h.viewer._renderInstances().map(x=>x.bounds).concat(h.viewer.details.meshes.map(x=>x.bounds),h.viewer.details.labels.map(x=>x.mesh.bounds),h.viewer.details.text?[h.viewer.details.text.mesh.bounds]:[]);
  for(const [width,height] of [[320,720],[640,480],[1200,400]])for(const pitch of [0,1.2,Math.PI,4.7])for(const yaw of [0,2.4,4.8]) {
   h.canvas.clientWidth=width;h.canvas.clientHeight=height;Object.assign(h.viewer.view,{pitch,yaw});
   const m=h.viewer.getCameraProjection().mvp;
   for(const box of attached)for(const x of box[0])for(const y of box[1])for(const z of box[2]) {
    const q=[0,1,2,3].map(r=>m[r]*x+m[4+r]*y+m[8+r]*z+m[12+r]);
    assert.ok(q[3]>0&&Math.max(Math.abs(q[0]),Math.abs(q[1]),Math.abs(q[2]))<=q[3]+1e-5,'Fit clipping');
   }
  }
 }
 h.viewer.dispose();
});
test('W4 R2 ordinary attachment edits and preview cancellation preserve camera angles and fitted baseline',async()=>{
 const h=await createHost(),state=await scene(h,20);h.viewer.fitView();
 const view=plain(h.viewer.getView()),baseline=h.viewer.cameraBounds.baselineRadius,pivot=plain(h.viewer.cameraBounds.center);
 h.viewer.previewDecoration('scale-0',{rotation:270,x:45,y:40});h.tick();
 h.viewer.clearDecorationPreview();h.tick();
 await h.viewer.update({...state,decorations:state.decorations.map((p,i)=>i? p:{...p,rotation:270})});h.tick();
 assert.deepEqual(plain(h.viewer.getView()),view);assert.equal(h.viewer.cameraBounds.baselineRadius,baseline);assert.deepEqual(plain(h.viewer.cameraBounds.center),pivot);
 h.viewer.dispose();
});
test('W4 R2 all catalog and textured variants load without geometry quality reductions; caches plateau on repeat',async()=>{
 const h=await createHost(),state=await scene(h,200,'unique-all');
 assert.equal(new Set(state.decorations.map(p=>p.type+'/'+p.variant)).size,101);
 assert.equal(h.viewer.details.assets.entries.size,101);assert.equal(h.viewer.details.assets.textures.size,78);
 assert.equal(inventory.entries.filter(x=>x.textured).length,43);assert.ok(inventory.entries.every(x=>!x.invalidNormals));
 const buffers=h.gl.live.Buffer.size,textures=h.gl.live.Texture.size;
 for(let i=0;i<3;i++){await h.viewer.update({...state,decorations:[]});h.tick();await h.viewer.update(state);h.tick();assert.equal(h.gl.live.Buffer.size,buffers);assert.equal(h.gl.live.Texture.size,textures);}
 h.viewer.dispose();for(const set of Object.values(h.gl.live))assert.equal(set.size,0);
});
test('W4 R2 spatial caches are invalidated on context loss and reconstructed on recovery',async()=>{
 const h=await createHost(),state=await scene(h,50);compareMarkers(h,state);const old=h.viewer.proxyIndex;assert.ok(old);
 h.gl.invalidate();h.canvas.emit('webglcontextlost');assert.equal(h.viewer.proxyIndex,null);assert.equal(h.viewer.previews.size,0);
 h.canvas.emit('webglcontextrestored');await new Promise(setImmediate);await h.viewer.waitForDecorationAssets(state.decorations);h.tick();
 compareMarkers(h,state);assert.notEqual(h.viewer.proxyIndex,old);h.viewer.dispose();
});
