/* Deterministic proxy-bound read counters. Not timings or total BVH node/CPU operations. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createHost}=require('./helpers/renderer-host.cjs');
const fixtures=require('./renderer-scale-fixtures.js');
const inventory=require('./fixtures/renderer-asset-inventory.json');
const valid=require('./fixtures/renderer-placement-designs.json');
async function run(root) {
 const report={evidence:'Getter instrumentation counts individual proxy-bound reads during camera frames; excludes internal tree-node bounds and is NOT a timing benchmark',scenes:[]};
 for(const kind of [...fixtures.kinds,'valid-pearls']) {
  const h=await createHost({root});
  for(const count of fixtures.counts) {
   const state=kind==='valid-pearls'?valid.scenarios.find(row=>row.kind==='pearls').snapshots.find(s=>s.decorations.length===count):fixtures.state(count,kind,inventory,h.window);
   await h.viewer.update(state);await h.viewer.waitForDecorationAssets(state.decorations);h.tick();
   let reads=0;
   for(const item of h.viewer._sceneIndex().proxies) {
    const bounds=item.bounds;Object.defineProperty(item,'bounds',{configurable:true,enumerable:true,get(){reads++;return bounds;}});
   }
   h.viewer.onFrame=()=>{for(const piece of state.decorations)h.viewer.projectDecoration(piece);};
   for(let i=0;i<4;i++){h.viewer.rotateYaw(.02);h.tick();}reads=0;
   for(let i=0;i<16;i++){h.viewer.rotateYaw(.02);h.tick();}
   report.scenes.push({kind,count,proxyBoundReadsPerCameraFrame:reads/16});
  }
  h.viewer.dispose();
 }
 return report;
}
if(require.main===module)run(path.resolve(process.argv[2]||path.join(__dirname,'..'))).then(result=>{
 const text=JSON.stringify(result,null,2)+'\n';if(process.argv[3])fs.writeFileSync(process.argv[3],text);else console.log(text);
}).catch(error=>{console.error(error);process.exitCode=1;});
