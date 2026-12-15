const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
function setup(fetch, packs = false) {
  const window = { fetch };
  for (const file of ['cake-models', ...(packs ? ['decoration-pack-data'] : []), 'decoration-catalog', 'cake-decoration-assets'])
    vm.runInNewContext(fs.readFileSync(path.join(root, 'js', file + '.js'), 'utf8'), { window });
  return window;
}
const { CakeGeometry: geometry, DecorationCatalog: catalog, CakeDecorationAssets: assets } = setup();
const read = file => fs.readFileSync(path.join(root, file));
const json = file => JSON.parse(read(file));
const expected = [
  'anemone', 'babys_breath', 'cherry_blossom', 'cosmos', 'dahlia', 'daisy', 'hydrangea',
  'magnolia', 'orchid', 'peony', 'ranunculus', 'rose', 'rosebud', 'sunflower', 'tulip'
];

test('the registered assets retain the supplied metadata, optimized GLB, mesh and transparent thumbnail', () => {
  assert.deepEqual(Array.from(catalog.entries, entry => entry.id), expected);
  assert.equal(catalog.get('flower'), catalog.get('rose'));
  assert.equal(catalog.get('eucalyptus'), undefined);
  for (const entry of catalog.entries) {
    const variant = catalog.variant(entry, 'missing');
    const supplied = json(variant.metadata);
    const png = read(entry.thumbnail);
    const glb = read(variant.glb);
    assert.equal(entry.price, null);
    assert.equal(glb.toString('ascii', 0, 4), 'glTF');
    assert.equal(glb.readUInt32LE(8), glb.length);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.ok([4, 6].includes(png[25]), entry.id + ' lacks a PNG alpha channel');
    assert.equal(supplied.assetId, entry.id);
    for (const [key, source] of [['placement', 'placement'], ['origin', 'attachmentOrigin'],
      ['outward', 'exportOutwardAxis'], ['bounds', 'boundsWeb'], ['dimensions', 'dimensionsWebXYZ']])
      assert.equal(JSON.stringify(variant[key]), JSON.stringify(supplied[source]), entry.id + ': ' + key);
  }
  assert.equal(catalog.get('tulip').variants.standard.version, '2.0.0');
});

test('all mesh groups preserve normals, winding, material color, triangle counts and vertex weights', () => {
  for (const entry of catalog.entries) {
    const variant = catalog.variant(entry);
    const raw = json(variant.mesh);
    const mesh = assets.adapt(raw, variant);
    assert.equal(mesh.elements.length / 3, json(variant.metadata).stats.web.triangles);
    assert.equal(mesh.groups.filter(group => group.tintable).length, 1);
    let vertex = 0, element = 0;
    raw.meshes.forEach((part, i) => {
      const group = mesh.groups[i];
      assert.equal(group.material, part.material);
      assert.equal(group.offset, element * 2);
      assert.equal(group.count, part.indices.length);
      assert.equal(JSON.stringify(group.color), JSON.stringify(raw.materials[part.material].slice(0, 3)));
      for (let k = 0; k < part.indices.length; k++)
        assert.equal(mesh.elements[element++] - vertex, part.indices[k]);
      for (let j = 0; j < part.positions.length; j++) {
        const origin = variant.origin;
        const expectedValues = [...part.positions[j].map((value, axis) => value - origin[axis]),
          ...part.normals[j], part.colorWeight[j], part.tintWeight?.[j] ?? 1];
        assert.deepEqual(Array.from(mesh.vertices.slice((vertex + j) * 8, (vertex + j + 1) * 8)), expectedValues.map(Math.fround));
      }
      vertex += part.positions.length;
    });
  }
});

test('Tulip V2 default pigment reconstructs the supplied ivory-to-pink vertex colors', () => {
  const variant = catalog.variant(catalog.get('tulip'));
  const raw = json(variant.mesh), spec = raw.tintModel;
  const petals = raw.meshes.find(part => part.material === spec.material);
  assert.ok(Math.min(...petals.tintWeight) < .1);
  assert.ok(Math.max(...petals.tintWeight) > .9);
  for (let i = 0; i < petals.positions.length; i++) {
    const mix = petals.tintWeight[i];
    spec.ivoryLinear.forEach((ivory, axis) => {
      const expected = (ivory * (1 - mix) + variant.defaultTintLinear[axis] * mix) * petals.colorWeight[i];
      assert.ok(Math.abs(expected - petals.vertexColorLinear[i][axis]) < .001);
    });
  }
});

test('the attachment origin remains on top, ledge and side surfaces for all 12 cake bases', () => {
  for (const shape of ['round', 'square']) for (const profile of ['standard', 'tall']) {
    const stack = geometry.getStack(shape, profile);
    for (let count = 1; count < stack.length; count++) for (let tier = 1; tier <= count; tier++) {
      const surface = stack[tier], above = tier < count ? stack[tier + 1] : null;
      for (const entry of catalog.entries) for (const surfaceName of ['top', 'side']) {
        const variant = catalog.variant(entry);
        const source = { id: 'legacy-id', surface: surfaceName, x: 50, y: 98, u: .22, scale: 9, rotation: -90, tilt: 40, tint: '#A040B0' };
        const piece = assets.normalize(source, entry, tier, surface, above);
        assert.equal(piece.id, source.id);
        assert.equal(piece.type, entry.id);
        assert.equal(piece.rotation, 270);
        assert.equal(piece.tint, '#A040B0');
        assert.equal(piece.scale, variant.placement.suggestedScaleRange[1]);
        assert.equal(piece.tilt, variant.placement.suggestedTiltDegrees);
        assert.equal(JSON.stringify(assets.normalize(piece, entry, tier, surface, above)), JSON.stringify(piece));
        const result = assets.attachment(piece, variant, surface, stack[1].width);
        assert.ok(result?.matrix.every(Number.isFinite));
        assert.equal(result.scale, piece.scale * stack[1].width / .28);
        for (let i = 0; i < 3; i++) assert.ok(Math.abs(result.matrix[12 + i] - result.point[i]) < 1e-6);
        if (surfaceName === 'top') {
          assert.ok(geometry.isTopExposed(surface, above, result.point[0], result.point[2]));
          assert.equal(result.point[1], surface.top);
        } else {
          assert.ok(result.point[1] > surface.bottom && result.point[1] < surface.top);
          assert.ok(Math.abs(result.normal[1]) < 1e-8);
        }
      }
    }
  }
});

test('concurrent instances share CPU work and each context owns exactly one buffer pair per loaded variant', async () => {
  let requests = 0, resolve;
  const { CakeDecorationAssets: api } = setup(file => {
    requests++;
    return new Promise(done => { resolve = () => done({ ok: true, json: async () => json(file) }); });
  });
  let buffers = 0, uploads = 0;
  const deletes = [];
  const gl = { createBuffer: () => ++buffers, bindBuffer() {}, bufferData() { uploads++; }, deleteBuffer: id => deletes.push(id) };
  let redraws = 0;
  const scene = new api.SceneAssets(gl, () => { redraws++; });
  const obsolete = new api.SceneAssets(gl, () => assert.fail('Disposed renderer must not redraw'));
  const variant = catalog.variant(catalog.get('rose'));
  const first = scene.request(variant);
  assert.equal(first, scene.request(variant));
  obsolete.request(variant);
  obsolete.dispose(false);
  assert.equal(scene.gpu(variant), null);
  await Promise.resolve();
  assert.equal(requests, 1);
  resolve();
  await first.promise;
  assert.equal(redraws, 1);
  assert.equal(uploads, 0, 'A ready but removed asset does not upload');
  const a = scene.gpu(variant);
  for (let i = 0; i < 50; i++) assert.equal(scene.gpu(variant), a);
  assert.equal(uploads, 2);
  scene.dispose();
  assert.deepEqual(deletes, [1, 2]);
});

test('load errors are reported and retry uses a fresh request', async () => {
  let requests = 0;
  const { CakeDecorationAssets: api } = setup(async file => ({ ok: ++requests > 1, json: async () => json(file) }));
  const scene = new api.SceneAssets({});
  const variant = catalog.variant(catalog.get('tulip'));
  const failed = scene.request(variant);
  assert.equal(await failed.promise, null);
  assert.ok(failed.error);
  scene.retry();
  const loaded = scene.request(variant);
  assert.ok(await loaded.promise);
  assert.equal(requests, 2);
});

test('late geometry completion cannot restore a removed flower', async () => {
  let resolve;
  const window = setup(file => new Promise(done => { resolve = () => done({ ok: true, json: async () => json(file) }); }));
  vm.runInNewContext(fs.readFileSync(path.join(root, 'js/cake-details.js'), 'utf8'), { window });
  let allocations = 0;
  const details = new window.CakeDetails({ createBuffer: () => ++allocations });
  const surface = geometry.getStack('round')[1], top = { surface, top: surface.top, halfSize: surface.halfSize };
  const rose = catalog.get('rose');
  const piece = assets.normalize({ id: 'removed', x: 50, y: 50 }, rose, null, surface, null);
  details.update({ decorations: [piece] }, top, []);
  assert.equal(details.instances.length, 1);
  assert.equal(details.instances[0].mesh, null);
  details.update({ decorations: [] }, top, []);
  await Promise.resolve();
  resolve();
  await details.assets.request(catalog.variant(rose)).promise;
  details.update({ decorations: [] }, top, []);
  assert.equal(details.instances.length, 0);
  assert.equal(allocations, 0);
  details.dispose();
});

test('all decoration pack variants retain triangle order, anchors, materials and texture coordinates', () => {
  const { DecorationCatalog, CakeDecorationAssets } = setup(undefined, true);
  const definitions = DecorationCatalog.entries.filter(entry => entry.category !== 'flowers');
  assert.equal(definitions.length, 42);
  let variantCount = 0;
  const texturePaths = new Set();
  for (const def of definitions) for (const variant of Object.values(def.variants)) {
    variantCount++;
    const metadata = json(variant.metadata);
    const raw = json(variant.mesh);
    const mesh = CakeDecorationAssets.adapt(raw, variant);
    assert.equal(mesh.stride, 14);
    assert.equal(mesh.elements.length / 3, metadata.statistics.triangles);
    assert.equal(JSON.stringify(variant.origin), JSON.stringify(metadata.attachmentOrigin));
    assert.equal(JSON.stringify(variant.bounds), JSON.stringify(metadata.bounds));
    assert.equal(read(variant.glb).toString('ascii', 0, 4), 'glTF');
    assert.equal(read(variant.thumbnail).toString('ascii', 1, 4), 'PNG');
    let vertex = 0, element = 0;
    raw.meshes.forEach((part, i) => {
      const group = mesh.groups[i];
      const indices = part.indices.flat();
      assert.equal(group.material, part.material);
      assert.equal(group.offset, element * Uint16Array.BYTES_PER_ELEMENT);
      assert.equal(group.count, indices.length);
      for (const index of indices)
        assert.equal(mesh.elements[element++] - vertex, index);
      for (let j = 0; j < part.positions.length; j++) {
        const offset = (vertex + j) * mesh.stride;
        assert.deepEqual(Array.from(mesh.vertices.slice(offset + 8, offset + 14)),
          [...part.uv[j], ...part.tangents[j]].map(Math.fround));
      }
      for (const map of group.maps || []) {
        const file = path.join(path.dirname(variant.mesh), map);
        assert.equal(read(file).toString('ascii', 1, 4), 'PNG');
        texturePaths.add(file);
      }
      vertex += part.positions.length;
    });
  }
  assert.equal(variantCount, 86);
  assert.equal(texturePaths.size, 78);
  assert.equal(DecorationCatalog.get('happy-birthday-topper').id, 'birthday_topper');
  assert.equal(DecorationCatalog.variant(DecorationCatalog.get('candle')).id, 'lit');
});
