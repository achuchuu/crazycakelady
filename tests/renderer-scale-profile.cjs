/* node --expose-gc tests/renderer-scale-profile.cjs [project-root] [output.json]
 * Real project code/meshes; mocked DOM/GL. CPU samples are NOT FPS, GPU time or input latency. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {performance} = require('node:perf_hooks');
const {createHost} = require('./helpers/renderer-host.cjs');
const fixtures = require('./renderer-scale-fixtures.js');
const inventory = require('./fixtures/renderer-asset-inventory.json');
const summary = values => {
  const sorted = [...values].sort((a,b) => a-b);
  return {median:sorted[Math.floor(sorted.length/2)], p95:sorted[Math.ceil(sorted.length*.95)-1], samples:values};
};
function resources(h) {
  return {handles:Object.fromEntries(Object.entries(h.gl.live).map(([k,v])=>[k,v.size])),
    uploadedBufferBytes:[...h.gl.live.Buffer].reduce((s,b)=>s+(b.bytes||0),0),
    cachedVariants:h.viewer.details?.assets?.entries.size || 0,
    cachedTextureHandles:h.viewer.details?.assets?.textures.size || 0};
}
async function run(root, designs = null) {
  const report={schemaVersion:1,measurement:'Node CPU with real meshes, mocked DOM/WebGL; NOT browser/GPU timings, FPS, application selection or drag latency',
    environment:{node:process.version,platform:os.platform(),cpu:os.cpus()[0]?.model,viewport:[640,480],dpr:1},
    procedure:{counts:fixtures.counts,kinds:fixtures.kinds,warmup:4,samples:16,
      fixture:designs ? 'Phase-1 placement-validated static layouts at scale 1; previews measure renderer calls only, NOT validated UI dragging' : 'Overlapping stress grids with preserved requested scales; not placement-valid customer designs',
      cache:'Fresh host per kind, sequential counts; cold means first-use in that host, not disk/network cold',
      memory:'Mock handle/buffer accounting plus whole-process heap; NOT GPU allocation, renderer-isolated heap or leak proof'},
    scenes:[],disposal:[]};
  const groups = designs ? designs.scenarios.map(row => ({kind:'valid-' + row.kind, states:row.snapshots}))
    : fixtures.kinds.map(kind => ({kind}));
  for(const group of groups) {
    const kind=group.kind, h=await createHost({root});
    const states=group.states || fixtures.counts.map(count=>fixtures.state(count,kind,inventory,h.window));
    for(const state of states) {
      const count=state.decorations.length,start=performance.now(),beforeRequests=h.requests.length;
      await h.viewer.update(state);await h.viewer.waitForDecorationAssets(state.decorations);h.tick();
      const firstUsePreparationMs=performance.now()-start;
      let markerMs=0;
      h.viewer.onFrame=()=>{const t=performance.now();for(const p of state.decorations)h.viewer.projectDecoration(p);markerMs=performance.now()-t;};
      const modes={};
      for(const mode of ['camera','preview']) {
        const cpu=[],markers=[];
        for(let i=-4;i<16;i++) {
          if(i===0)h.gl.resetCounts();
          const t=performance.now();
          if(mode==='camera')h.viewer.rotateYaw(.02);
          else if(!h.viewer.previewDecoration(state.decorations[0].id,{x:35+(i+4)%20,y:40}))throw Error('Preview rejected');
          h.tick();
          if(i>=0){cpu.push(performance.now()-t);markers.push(markerMs);}
        }
        modes[mode]={cpuMs:summary(cpu),markerMs:summary(markers),callsPerFrame:Object.fromEntries(Object.entries(h.gl.calls).map(([k,v])=>[k,v/16]))};
      }
      h.viewer.clearDecorationPreview();h.tick();
      const queries=[],hits=[];
      for(let i=0;i<8;i++) {
        const instance=h.viewer.getInstanceTransform(state.decorations[i%count].id);
        const center=Array.from(instance.bounds,([lo,hi])=>(lo+hi)/2),p=h.viewer.projectPoint(center);
        const t=performance.now(),hit=h.viewer.pick(p.x,p.y);queries.push(performance.now()-t);hits.push(hit?.kind||'none');
      }
      const stable=resources(h),reuse=[];
      for(let i=0;i<3;i++) {
        await h.viewer.update({...state,decorations:[]});h.tick();
        await h.viewer.update(state);await h.viewer.waitForDecorationAssets(state.decorations);h.tick();
        reuse.push(JSON.stringify(stable)===JSON.stringify(resources(h)));
      }
      const t=performance.now();await h.viewer.update(state);await h.viewer.waitForDecorationAssets(state.decorations);h.tick();
      const warmPreparationMs=performance.now()-t;
      if(global.gc)global.gc();
      report.scenes.push({kind,count,uniqueVariants:new Set(state.decorations.map(p=>p.type+'/'+p.variant)).size,
        firstUsePreparationMs,warmPreparationMs,requests:h.requests.length-beforeRequests,modes,
        pickQueryMs:summary(queries),pickKinds:hits,resources:stable,reuseCyclesStable:reuse,
        wholeProcessHeapUsedAfterOptionalGC:process.memoryUsage().heapUsed,
        allInstancesReady:h.viewer.details.instances.length===count&&h.viewer.details.instances.every(p=>p.mesh),
        statusErrors:h.statuses.filter(row=>row[1]===true)});
    }
    h.viewer.dispose();
    report.disposal.push({kind,resources:resources(h),pendingFrames:h.frames.size,
      listeners:h.viewer.listeners.length,retainedSpatialIndex:Boolean(h.viewer.proxyIndex)});
  }
  return report;
}
module.exports={run};
if(require.main===module)run(path.resolve(process.argv[2]||path.join(__dirname,'..')), process.argv[4] ? JSON.parse(fs.readFileSync(process.argv[4],'utf8')) : null).then(report=>{
  const text=JSON.stringify(report,null,2)+'\n';if(process.argv[3])fs.writeFileSync(process.argv[3],text);else console.log(text);
}).catch(error=>{console.error(error);process.exitCode=1;});
