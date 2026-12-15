/* Compare existing narrow-phase picking with the exact W4 Round 1 reference.
 * Native meshes, mocked DOM/WebGL; no browser input or rasterization evidence.
 * Usage: node tests/renderer-picking-parity.cjs REFERENCE_ROOT [report.json]
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHost} = require('./helpers/renderer-host.cjs');
const fixtures = require('./renderer-scale-fixtures.js');
const inventory = require('./fixtures/renderer-asset-inventory.json');
(async () => {
  if (!process.argv[2]) throw Error('Supply the exact reconstructed Round 1 root.');
  const before = await createHost({root:path.resolve(process.argv[2])});
  const after = await createHost();
  let comparisons = 0;
  const kinds = {};
  try {
    for (const family of fixtures.kinds) for (const count of [20, 200]) {
      const state = fixtures.state(count, family, inventory, before.window);
      for (const host of [before, after]) {
        await host.viewer.update(state);
        await host.viewer.waitForDecorationAssets(state.decorations);
        host.tick();
      }
      for (const [yaw,pitch] of [[.3,.8],[2.1,1.3]]) {
        for (const host of [before,after]) Object.assign(host.viewer.view,{yaw,pitch});
        for (const stage of ['committed','preview','cancelled']) {
          for (const host of [before,after]) {
            if (stage === 'preview') {
              assert.equal(host.viewer.previewDecoration('scale-0',{x:75,y:25,rotation:113}),true);
              assert.equal(host.viewer.previewDecoration('scale-1',{x:30,y:70,rotation:221}),true);
            }
            if (stage === 'cancelled') host.viewer.clearDecorationPreview();
            host.viewer.requestDraw(); host.tick();
          }
          const points = [[160,180],[320,240],[480,300]];
          for (const i of [0,1,Math.floor(count/4),Math.floor(count/2),count-1]) {
            const p = before.viewer.projectDecoration(state.decorations[i],{selectedHandle:true});
            if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) points.push([p.x,p.y]);
          }
          for (const [x,y] of points) {
            const a = before.viewer.pick(x,y), b = after.viewer.pick(x,y);
            const label = `${family}/${count}/${yaw}/${pitch}/${stage}/${x}/${y}`;
            assert.equal(Boolean(a),Boolean(b),label);
            if (a) {
              for (const key of ['id','kind','tier','approximate']) assert.equal(a[key],b[key],label+' '+key);
              assert.ok(Math.abs(a.distance-b.distance)<1e-5,label+' distance');
              for (let i=0;i<3;i++) assert.ok(Math.abs(a.point[i]-b.point[i])<1e-5,label+' point');
            }
            kinds[a?.kind || 'miss'] = (kinds[a?.kind || 'miss'] || 0)+1;
            comparisons++;
          }
        }
      }
    }
  } finally { before.viewer.dispose(); after.viewer.dispose(); }
  const result = {status:'PASS',evidence:'Native-mesh numerical picking parity; mocked rendering, not browser selection',comparisons,kinds};
  if (process.argv[3]) fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
