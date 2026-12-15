/* Development-only inventory of the actual registered runtime assets. No source assets are modified. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {createHost} = require('./helpers/renderer-host.cjs');
async function inventory(root) {
  const h = await createHost({root});
  try {
    const entries = [];
    for (const definition of h.window.DecorationCatalog.entries) {
      for (const variant of Object.values(definition.variants)) {
        const file = path.join(root, variant.mesh), bytes = fs.readFileSync(file);
        const data = h.window.CakeDecorationAssets.adapt(JSON.parse(bytes), variant);
        const maps = [...new Set(data.groups.flatMap(group => group.maps || []))];
        let invalidNormals = 0;
        for (let i = 0; i < data.vertices.length; i += data.stride) {
          const length = Math.hypot(...data.vertices.slice(i + 3, i + 6));
          if (!Number.isFinite(length) || length < .5 || length > 1.5) invalidNormals++;
        }
        entries.push({type:definition.id, variant:variant.id, category:definition.category,
          mesh:variant.mesh, sha256:crypto.createHash('sha256').update(bytes).digest('hex'),
          fileBytes:bytes.length, vertexCount:data.vertices.length / data.stride,
          triangles:data.elements.length / 3, groups:data.groups.length,
          bufferBytes:data.vertices.byteLength + data.elements.byteLength,
          textured:maps.length > 0, invalidNormals,
          textures:maps.map(relative => {
            const file = path.resolve(path.dirname(path.join(root, variant.mesh)), relative);
            const png = fs.readFileSync(file);
            if (png.subarray(1, 4).toString() !== 'PNG') throw Error('Inventory expects PNG texture: ' + file);
            return {path:path.relative(root, file).split(path.sep).join('/'),
              width:png.readUInt32BE(16), height:png.readUInt32BE(20), fileBytes:png.length};
          })});
      }
    }
    return {schemaVersion:1, source:'Actual registry and adapted runtime meshes; not browser/GPU measurements', entries};
  } finally {h.viewer.dispose();}
}
module.exports = {inventory};
if (require.main === module) {
  const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
  inventory(root).then(result => {
    const text = JSON.stringify(result, null, 2) + '\n';
    if (process.argv[3]) fs.writeFileSync(process.argv[3], text); else console.log(text);
  }).catch(error => {console.error(error); process.exitCode = 1;});
}
