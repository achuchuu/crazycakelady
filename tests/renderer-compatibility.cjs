/* Compare default markers and draw submissions with an unmodified baseline.
 * Usage: node tests/renderer-compatibility.cjs /path/to/baseline/crazycakelady [report.json]
 * Uses real source/meshes and mocked WebGL. This is NOT pixel/driver parity. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHost}=require('./helpers/renderer-host.cjs');
(async()=>{
 if(!process.argv[2])throw Error('Supply the extracted unmodified baseline project root.');
 const before=await createHost({root:path.resolve(process.argv[2])}),after=await createHost();
 let markerComparisons=0,drawComparisons=0;
 for(const kind of ['repeated','mixed']) {
  const state=await before.scene(20,kind);await after.scene(20,kind);
  for(const shape of ['round','square'])for(const tiers of [1,3,5]){
   await before.viewer.update({...state,shape,tiers});await after.viewer.update({...state,shape,tiers});before.tick();after.tick();
   for(const pitch of [.36,Math.PI/2,Math.PI,Math.PI*1.5])for(const yaw of [0,.6,Math.PI/2]){
    const submissions=[];const markers=[];
    for(const h of [before,after]){
     Object.assign(h.viewer.view,{yaw,pitch});
     const submitted=[];const draw=h.gl.drawElements;
     h.gl.drawElements=(...args)=>{submitted.push({args,uniforms:JSON.parse(JSON.stringify(h.gl.uniforms))});draw(...args);};
     let projected;
     h.viewer.onFrame=()=>{projected=state.decorations.map(piece=>{const p=h.viewer.projectDecoration(piece);return {x:p.x,y:p.y,visible:p.visible};});};
     h.viewer.requestDraw();h.tick();h.gl.drawElements=draw;
     submissions.push(submitted);markers.push(projected);
    }
    for(let i=0;i<20;i++){
     const a=markers[0][i],b=markers[1][i];assert.equal(a.visible,b.visible);assert.ok(Math.abs(a.x-b.x)<1e-5&&Math.abs(a.y-b.y)<1e-5);markerComparisons++;
    }
    assert.deepEqual(submissions[0],submissions[1],`${kind}/${shape}/${tiers}/${pitch}/${yaw} submissions differ`);drawComparisons+=submissions[0].length;
   }
  }
 }
 before.viewer.dispose();after.viewer.dispose();
 const report={status:'PASS',evidence:'Mocked draw-command/uniform and default-marker parity, not rendered pixel parity',markerComparisons,drawComparisons};
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
