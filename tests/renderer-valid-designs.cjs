/* Placement-valid fixture generator. Does not call Builder or raise its production limit. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const {createHost}=require('./helpers/renderer-host.cjs');
const inventory=require('./fixtures/renderer-asset-inventory.json');
const counts=[1,10,20,50,100,200];
async function run(root) {
 const h=await createHost({root});
 vm.runInContext(fs.readFileSync(path.join(root,'js/decoration-placement.js'),'utf8'),h.context);
 const report={measurement:'Actual Phase-1 placement API and real asset metadata at scale 1; renderer-only fixtures, NOT production add/duplicate acceptance',scenarios:[]};
 for(const kind of ['pearls','roses','textured']) {
  const state={shape:'round',tiers:1,heightProfile:'standard',weight:'1kg',color:'#F6E1DC',decorations:[],message:''};
  const pool=kind==='pearls'?[{type:'pearls',variant:'single'}]:kind==='roses'?[{type:'rose',variant:'standard'}]:inventory.entries.filter(row=>row.textured);
  const start=performance.now(),snapshots=[];let failure=null;
  for(let i=0;i<200;i++) {
   const row=pool[i%pool.length];
   const placed=h.window.DecorationPlacement.find(state,{id:'valid-'+i,type:row.type,variant:row.variant,scale:1,surface:'top',tier:1});
   if(!placed.piece){failure={attemptedCount:i+1,reason:placed.reason,asset:row.type+'/'+row.variant};break;}
   state.decorations.push(placed.piece);
   if(counts.includes(i+1)) snapshots.push(JSON.parse(JSON.stringify(state)));
  }
  const invalid=state.decorations.filter(piece=>!h.window.DecorationPlacement.validate(state,piece,{exceptId:piece.id}).piece).map(piece=>piece.id);
  report.scenarios.push({kind,placed:state.decorations.length,failure,generationMs:performance.now()-start,
   allRequestedScalesPreserved:state.decorations.every(p=>p.scale===1),invalidOnRecheck:invalid,
   availableCounts:snapshots.map(s=>s.decorations.length),unavailableCounts:counts.filter(n=>!snapshots.some(s=>s.decorations.length===n)),snapshots});
 }
 h.viewer.dispose();return report;
}
module.exports={run};
if(require.main===module)run(path.resolve(process.argv[2]||path.join(__dirname,'..'))).then(result=>{
 const text=JSON.stringify(result,null,2)+'\n';if(process.argv[3])fs.writeFileSync(process.argv[3],text);else console.log(text);
}).catch(error=>{console.error(error);process.exitCode=1;});
