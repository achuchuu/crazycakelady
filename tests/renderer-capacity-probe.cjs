/* Read-only W4 capacity audit against the available application's actual JS.
 * Reuses the supplied mocked application host without modifying its source file.
 * NOT browser workflows, real exports, quote submission, or integrated W1/W3 verification. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const fixtures=require('./renderer-scale-fixtures.js');
const inventory=require('./fixtures/renderer-asset-inventory.json');
function loadHost(root) {
 const filename=path.join(root,'tests/cake-renderer.test.cjs');
 let source=fs.readFileSync(filename,'utf8');
 const marker='  const RealRenderer = h.window.CakeRenderer;';
 if(!source.includes(marker))throw Error('Supplied test host changed. Adapt this probe to the owning workspace; do not infer results.');
 source=source.replace(marker,`  for (const file of ['decoration-pack-data','decoration-catalog','decoration-contact-data','cake-decoration-assets','decoration-placement'])
    vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),h.context);
${marker}`);
 const loaded=new Module(filename,module);loaded.filename=filename;loaded.paths=Module._nodeModulePaths(path.dirname(filename));
 const ordinary=loaded.require.bind(loaded),register=()=>{};register.skip=register;
 loaded.require=name=>name==='node:test'?register:ordinary(name);
 loaded._compile(source+'\nmodule.exports={mountBuilder,loadWorkspace,installRealCart};',filename);
 return loaded.exports;
}
async function run(root) {
 const {mountBuilder,loadWorkspace,installRealCart}=loadHost(root);
 const results={evidence:'Fresh real application code in supplied MOCK DOM/GL host; no real exports, browser UI, network quote or integrated Round 1 certification',counts:[],ui:[]};
 for(const count of [1,10,20,21,50,100,200]) {
  const h=await mountBuilder({catalog:true,team:true,phase5:true});loadWorkspace(h);
  const fixture=fixtures.state(count===21?50:count,'repeated',inventory,h.window);
  fixture.decorations=fixture.decorations.slice(0,count);
  const incoming={...h.api.getState(),...fixture,notes:'Private probe note'};
  const beforeState=JSON.stringify(h.api.getState());
  const beforeHistory=JSON.stringify(h.api.getHistoryStatus());
  const beforePrice=JSON.stringify(h.api.getPrice());
  let normalized;
  try {
    normalized=h.api.setState(incoming);
  } catch (error) {
    if (error.code !== 'CAPACITY_EXCEEDED' || count <= h.api.getLimits().decorations) throw error;
    results.counts.push({
      requested: count,
      rejected: error.code,
      unchangedState: JSON.stringify(h.api.getState()) === beforeState,
      unchangedHistory: JSON.stringify(h.api.getHistoryStatus()) === beforeHistory,
      unchangedPrice: JSON.stringify(h.api.getPrice()) === beforePrice
    });
    h.builderViewer.dispose();
    continue;
  }
  const result={requested:count,retained:normalized.decorations.length,
    allIdsRetained:incoming.decorations.every(p=>normalized.decorations.some(q=>q.id===p.id))};
  h.ids.get('design-name').value='Capacity '+count;
  result.namedSave=h.window.BuilderWorkspace.save();h.api.setState({...normalized,decorations:[]});
  h.ids.get('saved-list').children[0].children[1].emit('click');
  result.namedReloadRetained=h.api.getState().decorations.length;
  result.namedReloadEqualsAcceptedState=JSON.stringify(h.api.getState())===JSON.stringify(normalized);
  try {
    const rawHash=h.window.BuilderCustomization.encode({...normalized,decorations:incoming.decorations});
    result.rawHashCharacters=rawHash.length;
    const decoded=h.window.BuilderCustomization.decode(rawHash);
    result.rawShareDecodedCount=decoded.decorations.length;
    result.shareExcludesNotes=decoded.notes==='';
  }
  catch(error){result.rawShareError=error.message;}
  installRealCart(h);
  result.cartApiAccepted=h.window.CartStore.addDesign(normalized,h.api.getPrice(),{silent:true});
  const item=h.window.CartStore.getItems()[0];result.cartStoredKeys=Object.keys(item||{});
  result.cartPreservesEditableScene=Boolean(item?.state?.decorations||item?.design?.decorations||item?.decorations);
  results.counts.push(result);h.builderViewer.dispose();
 }
 const h=await mountBuilder({catalog:true,team:true,phase5:true});loadWorkspace(h);
 const palette=h.ids.get('cake-decoration-palette');
 const add=palette.children.find(node=>node.textContent.startsWith('Pearls'));
 if(!add)throw Error('Actual Pearls palette control not found.');
 for(let i=0;i<20;i++)add.emit('click');
 const full=JSON.stringify(h.api.getState());add.emit('click');
 results.ui.push({operation:'Actual palette handler: add 20 pearls, reject 21st',count:h.api.getState().decorations.length,
   rejectedAdditionPreservesState:JSON.stringify(h.api.getState())===full});
 h.api.setState({...h.api.getState(),decorations:h.api.getState().decorations.slice(0,19),selectedId:h.api.getState().decorations[0].id});
 const duplicated=h.window.BuilderWorkspace.duplicate(),afterDuplicate=JSON.stringify(h.api.getState());
 const rejected=h.window.BuilderWorkspace.duplicate();
 results.ui.push({operation:'Actual duplicate handler: 19 to 20, reject next',duplicated,count:h.api.getState().decorations.length,
   nextRejected:rejected===false,rejectionPreservesState:JSON.stringify(h.api.getState())===afterDuplicate});
 h.builderViewer.dispose();return results;
}
module.exports={run};
if(require.main===module)run(path.resolve(process.argv[2]||path.join(__dirname,'..'))).then(report=>{
 const text=JSON.stringify(report,null,2)+'\n';if(process.argv[3])fs.writeFileSync(process.argv[3],text);else console.log(text);
}).catch(error=>{console.error(error);process.exitCode=1;});
