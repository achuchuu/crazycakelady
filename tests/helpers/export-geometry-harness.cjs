/* Reuses the maintained renderer host, with original mesh data and mocked GL.
 * Texture pixels and Canvas2D are not decoded here. This is numerical evidence.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const fakeTest = () => {}; fakeTest.skip = () => {};
const holder = { exports: {} };
new Function('require', 'module', 'exports', '__dirname', '__filename', 'process', 'Buffer',
  fs.readFileSync(path.join(root, 'tests/cake-renderer.test.cjs'), 'utf8') + '\nmodule.exports={boot,installDetails,clip};')(
  id => id === 'node:test' ? fakeTest : require(id), holder, holder.exports,
  path.join(root, 'tests'), path.join(root, 'tests/cake-renderer.test.cjs'), process, Buffer);
async function geometryHost() {
  const h = await holder.exports.boot({ reduced: true, catalog: true, autoFitStructure: true });
  h.window.fetch = async file => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')) });
  h.window.document = h.document; h.document.baseURI = 'https://local.example/builder.html';
  h.window.Image = class { width = 3; height = 3; set src(value) { this.url = value; queueMicrotask(() => this.onload()); } };
  h.context.URL = URL;
  for (const file of ['decoration-pack-data', 'decoration-catalog', 'cake-decoration-assets', 'decoration-contact-data'])
    vm.runInContext(fs.readFileSync(path.join(root, 'js', file + '.js'), 'utf8'), h.context);
  holder.exports.installDetails(h);
  h.viewer.details.dispose(); h.viewer.details = h.viewer._makeDetails();
  h.gl.disableVertexAttribArray = () => {};
  h.gl.generateMipmap = () => {};
  h.gl.uniform4f = () => {};
  return h;
}
function point(matrix, p) {
  return [0, 1, 2].map(row => matrix[row] * p[0] + matrix[row + 4] * p[1] + matrix[row + 8] * p[2] + matrix[row + 12]);
}
function positions(h) {
  const points = [];
  for (const { mesh } of h.viewer.current)
    for (let at = 0; at < mesh.vertices.length; at += 3) points.push(Array.from(mesh.vertices.slice(at, at + 3)));
  const d = h.viewer.details;
  for (const instance of d.instances) {
    const piece = h.viewer.detailState.decorations.find(p => p.id === instance.owner);
    const variant = h.window.DecorationCatalog.variant(h.window.DecorationCatalog.get(piece.type), piece.variant);
    const data = d.assets.request(variant).data;
    for (let at = 0; at < data.vertices.length; at += data.stride)
      points.push(point(instance.matrix, data.vertices.slice(at, at + 3)));
  }
  // Generated message/label meshes expose bounds rather than CPU positions.
  for (const mesh of [...d.meshes, ...d.labels.map(v => v.mesh), ...(d.text ? [d.text.mesh] : [])])
    for (const x of mesh.bounds[0]) for (const y of mesh.bounds[1]) for (const z of mesh.bounds[2]) points.push([x, y, z]);
  return points;
}
module.exports = { geometryHost, positions, clip: holder.exports.clip };
