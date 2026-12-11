/* Usage: node tests/renderer-profile.cjs [project-root] [output.json]
 * MOCKED renderer CPU/call-count probe; no browser, driver, FPS or GPU timings. */
const {createHost}=require('./helpers/renderer-host.cjs');
const {performance}=require('node:perf_hooks');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
(async()=>{
 const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
 const result={measurement:'Node CPU with mocked DOM/WebGL, NOT browser/GPU performance',node:process.version,platform:os.platform(),cpu:os.cpus()[0]?.model,viewport:[640,480],dpr:1,framesPerSample:20,samples:[]};
 for(const kind of ['repeated','mixed']) {
  const h=await createHost({root});
  for(const count of [1,10,20,50,100,200]) {
   const state=await h.scene(count,kind);let markerMs=0,findVisits=0,filterVisits=0;
   const instances=h.viewer.details.instances,find=instances.find.bind(instances),filter=instances.filter.bind(instances);
   instances.find=fn=>find((...args)=>{findVisits++;return fn(...args);});
   instances.filter=fn=>filter((...args)=>{filterVisits++;return fn(...args);});
   h.viewer.onFrame=()=>{const t=performance.now(); for(const piece of state.decorations)h.viewer.projectDecoration(piece);markerMs=performance.now()-t;};
   for(let i=0;i<5;i++){h.viewer.rotateYaw(.02);h.tick();}
   const draws=[],markers=[];h.gl.resetCounts();findVisits=0;filterVisits=0;
   for(let i=0;i<20;i++) { h.viewer.rotateYaw(.02); const t=performance.now();h.tick();draws.push(performance.now()-t);markers.push(markerMs); }
   result.samples.push({kind,count,instanceFindVisitsPerFrame:findVisits/20,instanceFilterVisitsPerFrame:filterVisits/20,cpuMedianMs:median(draws),markerMedianMs:median(markers),callsPerFrame:Object.fromEntries(Object.entries(h.gl.calls).map(([k,v])=>[k,v/20])),liveBuffers:h.gl.live.Buffer.size,liveTextures:h.gl.live.Texture.size,assetMeshCount:h.viewer.details.assets.entries.size,framePending:h.frames.size});
  }
  h.viewer.dispose();result[kind+'Disposal']={live:Object.fromEntries(Object.entries(h.gl.live).map(([k,v])=>[k,v.size])),retainedInstances:h.viewer.details?.instances?.length||0,listeners:h.viewer.listeners.length,pendingFrames:h.frames.size};
 }
 const text=JSON.stringify(result,null,2);if(process.argv[3])fs.writeFileSync(process.argv[3],text+'\n');else console.log(text);
})().catch(error=>{console.error(error);process.exitCode=1;});
