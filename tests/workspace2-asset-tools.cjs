/* Offline inspection only. No dependency or loader is added to the customer site. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file));
const json = file => JSON.parse(read(file));
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function context(files = ['cake-models', 'decoration-pack-data', 'decoration-catalog',
  'cake-decoration-assets', 'decoration-contact-data', 'decoration-placement', 'cake-details']) {
  const window = {};
  for (const file of files) vm.runInNewContext(read('js/' + file + '.js').toString(), { window });
  return window;
}
function bounds(points) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const point of points) for (let axis = 0; axis < 3; axis++) {
    assert.ok(Number.isFinite(point[axis]), 'non-finite vertex');
    min[axis] = Math.min(min[axis], point[axis]); max[axis] = Math.max(max[axis], point[axis]);
  }
  return [min, max];
}
const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function multiply(a, b) {
  return Array.from({ length: 16 }, (_, i) => {
    const row = i % 4, column = Math.floor(i / 4);
    return [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + row] * b[column * 4 + k], 0);
  });
}
function nodeMatrix(node) {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation || [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale || [1, 1, 1];
  return [(1 - 2*y*y - 2*z*z)*sx, (2*x*y + 2*z*w)*sx, (2*x*z - 2*y*w)*sx, 0,
    (2*x*y - 2*z*w)*sy, (1 - 2*x*x - 2*z*z)*sy, (2*y*z + 2*x*w)*sy, 0,
    (2*x*z + 2*y*w)*sz, (2*y*z - 2*x*w)*sz, (1 - 2*x*x - 2*y*y)*sz, 0,
    ...(node.translation || [0, 0, 0]), 1];
}
function transform(m, p) {
  return [0, 1, 2].map(axis => m[12 + axis] + p.reduce((sum, value, i) => sum + m[i*4 + axis]*value, 0));
}

/* Checks the uncompressed GLB features actually used by this archive, including
 * interleaved accessors and scene-node transforms. Not a substitute for the full
 * Khronos conformance validator. glTF 2.0: registry.khronos.org/glTF/specs/2.0/ */
function inspectGLB(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2); assert.equal(bytes.readUInt32LE(8), bytes.length);
  let offset = 12, document, binary;
  while (offset < bytes.length) {
    const size = bytes.readUInt32LE(offset), type = bytes.readUInt32LE(offset + 4);
    assert.equal(size % 4, 0); assert.ok(offset + 8 + size <= bytes.length);
    if (offset === 12) assert.equal(type, 0x4e4f534a);
    if (type === 0x4e4f534a) document = JSON.parse(bytes.toString('utf8', offset + 8, offset + 8 + size));
    if (type === 0x004e4942) binary = bytes.subarray(offset + 8, offset + 8 + size);
    offset += 8 + size;
  }
  assert.equal(offset, bytes.length); assert.equal(document.asset.version, '2.0');
  assert.ok(binary); assert.equal(document.buffers.length, 1);
  assert.ok(!document.buffers[0].uri, 'embedded buffer required for this inventory');
  assert.ok(binary.length >= document.buffers[0].byteLength && binary.length - document.buffers[0].byteLength <= 3);
  assert.ok(!document.extensionsRequired?.length, 'unsupported required GLB extension');
  for (const view of document.bufferViews || []) {
    assert.equal(view.buffer, 0); assert.ok((view.byteOffset || 0) >= 0);
    assert.ok((view.byteOffset || 0) + view.byteLength <= document.buffers[0].byteLength);
  }
  const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const formats = { 5120: ['readInt8', 1], 5121: ['readUInt8', 1], 5122: ['readInt16LE', 2],
    5123: ['readUInt16LE', 2], 5125: ['readUInt32LE', 4], 5126: ['readFloatLE', 4] };
  const accessors = document.accessors.map(accessor => {
    assert.ok(!accessor.sparse, 'sparse accessors are not used by this archive');
    const [method, size] = formats[accessor.componentType] || [];
    const components = sizes[accessor.type], view = document.bufferViews[accessor.bufferView];
    assert.ok(method && components && view); assert.ok(accessor.count > 0);
    const stride = view.byteStride || components * size;
    assert.ok(stride >= components * size);
    const local = accessor.byteOffset || 0, start = (view.byteOffset || 0) + local;
    assert.ok(local + (accessor.count - 1) * stride + components * size <= view.byteLength);
    assert.equal(start % size, 0);
    return Array.from({ length: accessor.count }, (_, i) => Array.from({ length: components }, (_, j) => {
      const value = binary[method](start + i * stride + j * size);
      assert.ok(Number.isFinite(value)); return value;
    }));
  });
  let triangles = 0, vertices = 0;
  for (const mesh of document.meshes) for (const primitive of mesh.primitives) {
    assert.equal(primitive.mode ?? 4, 4);
    const positions = accessors[primitive.attributes.POSITION];
    assert.ok(positions?.every(point => point.length === 3)); vertices += positions.length;
    for (const index of Object.values(primitive.attributes)) assert.equal(accessors[index].length, positions.length);
    const indices = primitive.indices == null ? positions.map((_, i) => [i]) : accessors[primitive.indices];
    assert.equal(indices.length % 3, 0);
    for (const [index] of indices) assert.ok(Number.isInteger(index) && index >= 0 && index < positions.length);
    triangles += indices.length / 3;
  }
  const points = [], visited = new Set();
  function visit(index, parent, ancestors) {
    assert.ok(!ancestors.has(index), 'cyclic GLB scene');
    const node = document.nodes[index]; assert.ok(node);
    const matrix = multiply(parent, nodeMatrix(node));
    if (node.mesh != null) {
      visited.add(node.mesh);
      for (const primitive of document.meshes[node.mesh].primitives)
        for (const p of accessors[primitive.attributes.POSITION]) points.push(transform(matrix, p));
    }
    for (const child of node.children || []) visit(child, matrix, new Set([...ancestors, index]));
  }
  for (const index of document.scenes[document.scene || 0].nodes) visit(index, identity(), new Set());
  assert.equal(visited.size, document.meshes.length, 'unexpected unused meshes');
  return { document, positions: points, bounds: bounds(points), triangles, vertices,
    materialCount: document.materials?.length || 0, sha256: sha256(bytes) };
}
function inspectVariant(entry, variant, assets) {
  const raw = json(variant.mesh), metadata = json(variant.metadata);
  const points = raw.meshes.flatMap(part => part.positions);
  const actual = bounds(points), mesh = assets.adapt(raw, variant);
  const glb = inspectGLB(read(variant.glb));
  const boundError = Math.max(...actual.flatMap((point, j) => point.map((n, i) => Math.abs(n - variant.bounds[j][i]))));
  const glbBoundError = Math.max(...actual.flatMap((point, j) => point.map((n, i) => Math.abs(n - glb.bounds[j][i]))));
  assert.ok(boundError < 2e-6, entry.id + '/' + variant.id + ' runtime bounds differ from catalog');
  assert.ok(glbBoundError < 2e-6, entry.id + '/' + variant.id + ' GLB bounds differ from runtime');
  assert.equal(glb.triangles, mesh.elements.length / 3);
  // Material boundaries can split vertices. Compare positions without requiring equal splitting.
  const positionKey = p => p.map(n => Math.round(n * 1e5)).join(',');
  const glbPoints = new Set(glb.positions.map(positionKey));
  const missing = points.filter(p => !glbPoints.has(positionKey(p)));
  // At a quantization boundary, compare neighboring exact Float32 positions.
  for (const p of missing) assert.ok(glb.positions.some(q => q.every((n, i) => Math.abs(n - p[i]) < 2e-7)),
    entry.id + '/' + variant.id + ' vertex absent from original GLB');
  const textures = new Set();
  for (const group of mesh.groups) for (const map of group.maps || []) {
    const file = path.normalize(path.join(path.dirname(variant.mesh), map));
    assert.equal(read(file).toString('ascii', 1, 4), 'PNG'); textures.add(file);
  }
  return { id: entry.id + '/' + variant.id, category: entry.category, glb: variant.glb,
    mesh: variant.mesh, metadata: variant.metadata, glbSHA256: glb.sha256, meshSHA256: sha256(read(variant.mesh)),
    vertexCount: points.length, triangleCount: glb.triangles, materialCount: mesh.groups.length,
    boundsM: actual, catalogBoundErrorM: boundError, originalGLBBoundErrorM: glbBoundError,
    textures: [...textures], sourceAnchors: metadata.anchors || [{ id: 'primary', position: variant.origin, supportNormal: [0, -1, 0] }] };
}
module.exports = { root, read, json, context, bounds, sha256, transform, inspectGLB, inspectVariant };
