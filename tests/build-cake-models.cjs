/* Run: node --test tests/build-cake-models.cjs. Checks the runtime models without writing files. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/cake-models.js'), 'utf8'), { window });
const { CakeGeometry: geometry, CAKE_MODELS: models } = window;
const shapes = ['round', 'square'];
const near = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) <= tolerance, `${a} differs from ${b}`);
const dot = (a, b) => a.reduce((sum, component, i) => sum + component * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const difference = (a, b) => a.map((value, i) => value - b[i]);
const vectorNear = (a, b) => a.forEach((value, i) => near(value, b[i]));

for (const shape of shapes) {
  test(`${shape}: all 7 unique meshes weld closed with finite, outward-facing triangles and valid UVs`, () => {
    const model = models[shape];
    for (const mesh of [...model.meshes, model.profiles.tall[1]]) {
      const { positions, normals, indices, uvs, surface } = mesh;
      const count = positions.length / 3;
      assert.ok(count < 65536);
      assert.equal(normals.length, positions.length);
      assert.equal(uvs.length, count * 2);
      assert.ok(positions.every(Number.isFinite));
      assert.ok(normals.every(Number.isFinite));
      assert.ok(uvs.every(value => Number.isFinite(value) && value >= 0 && value <= 1));
      assert.ok(indices.length % 3 === 0 && indices.every(i => Number.isInteger(i) && i >= 0 && i < count));
      const vertices = Array.from({ length: count }, (_, i) => positions.slice(i * 3, i * 3 + 3));
      const weld = vertices.map(p => p.map(value => Math.round(value * 1e9)).join(','));
      const edges = new Map();
      for (let i = 0; i < indices.length; i += 3) {
        const ids = indices.slice(i, i + 3);
        const [a, b, c] = ids.map(id => vertices[id]);
        const face = cross(difference(b, a), difference(c, a));
        assert.ok(Math.hypot(...face) > 1e-9, mesh.name + ' degenerate triangle');
        for (const id of ids)
          assert.ok(dot(face, normals.slice(id * 3, id * 3 + 3)) > 0, mesh.name + ' reversed winding');
        const [x, y, z] = ids.map(id => weld[id]);
        for (const [from, to] of [[x, y], [y, z], [z, x]]) {
          const forward = from < to;
          const key = forward ? from + '/' + to : to + '/' + from;
          const edge = edges.get(key) || { count: 0, balance: 0 };
          edge.count++;
          edge.balance += forward ? 1 : -1;
          edges.set(key, edge);
        }
      }
      for (const { count: size, balance } of edges.values()) {
        assert.equal(size, 2, mesh.name + ' nonmanifold or open edge');
        assert.equal(balance, 0, mesh.name + ' mismatched face orientation');
      }
      for (let i = 0; i < count; i++)
        near(Math.hypot(...normals.slice(i * 3, i * 3 + 3)), 1);
      for (let axis = 0; axis < 3; axis++) {
        near(Math.min(...vertices.map(p => p[axis])), surface.bounds[axis][0]);
        near(Math.max(...vertices.map(p => p[axis])), surface.bounds[axis][1]);
      }
      near(Math.max(...vertices.map(p => Math.hypot(p[0], p[2]))), surface.radiusXZ);

      const columns = surface.perimeter.length;
      const sideVertices = columns * surface.rings.length;
      for (let i = 0; i < sideVertices; i += columns) {
        assert.equal(uvs[i * 2], 0);
        assert.equal(uvs[(i + columns - 1) * 2], 1);
        vectorNear(vertices[i], vertices[i + columns - 1]);
        vectorNear(normals.slice(i * 3, i * 3 + 3), normals.slice((i + columns - 1) * 3, (i + columns) * 3));
        for (let col = 1; col < columns; col++)
          assert.ok(uvs[(i + col) * 2] > uvs[(i + col - 1) * 2]);
      }
      for (let i = 0; i < indices.length && indices[i] < sideVertices; i += 3) {
        const us = indices.slice(i, i + 3).map(id => uvs[id * 2]);
        assert.ok(Math.max(...us) - Math.min(...us) < .26, 'side triangle crosses the UV seam');
      }
      for (let i = sideVertices; i < count; i++) {
        const [x, y, z] = vertices[i];
        const top = y > surface.center[1];
        near(y, top ? surface.top : surface.bottom);
        near(uvs[i * 2], .5 + x / surface.width);
        near(uvs[i * 2 + 1], .5 + (top ? -z : z) / surface.depth);
      }
    }
  });

  test(`${shape}: all stack sizes are contiguous, centered, and leave exposed top ledges`, () => {
    for (const profile of ['standard', 'tall']) {
      const stack = geometry.getStack(shape, profile);
      assert.equal(stack, geometry.getStack(shape, profile));
      assert.equal(stack[0], geometry.getStack(shape)[0]);
      near((stack[0].width - stack[1].width) / (2 * stack[1].width), .064);
      stack.forEach((tier, i) => {
        assert.equal(tier.name, i ? 'tier_' + i : 'board');
        assert.equal(tier.shape, shape);
        vectorNear(tier.translation, [0, tier.bottom, 0]);
        vectorNear(tier.center, [0, (tier.bottom + tier.top) / 2, 0]);
        if (i) {
          near(tier.bottom, stack[i - 1].top);
          assert.ok(tier.height > tier.upper + tier.lower);
          if (i > 1) near(tier.width / stack[i - 1].width, .8);
        }
        const above = stack[i + 1];
        const regions = geometry.regions(tier, above);
        near(regions.flatTop.elevation, tier.top);
        assert.ok(regions.wall[1] > regions.wall[0]);
        near(regions.upperRim[0], regions.wall[1]);
        near(regions.lowerRim[1], regions.wall[0]);
        if (!above) {
          assert.equal(regions.occupiedTop, null);
          return;
        }
        assert.equal(regions.occupiedTop.surface, above);
        near(regions.occupiedTop.contactInset, above.lower);
        assert.equal(geometry.isTopExposed(tier, above, 0, 0), false);
        const x = (tier.width / 2 - tier.upper + above.width / 2) / 2;
        assert.equal(geometry.isTopExposed(tier, above, x, 0), true);
        const [px, py] = geometry.decorationPercent(tier, above, 50, 50);
        assert.ok(geometry.isTopExposed(tier, above, ...geometry.percentToLocal(tier, px, py)));
        const saved = geometry.decorationPercent(tier, above, px, py);
        vectorNear(saved, [px, py]);
      });
      if (profile === 'tall') near(stack[1].height / stack[1].width, .91);
    }
  });

  test(`${shape}: flat top and perimeter queries agree with mesh positions and return right-handed frames`, () => {
    const model = models[shape];
    for (const mesh of [...model.meshes, model.profiles.tall[1]]) {
      const { surface, positions, normals } = mesh;
      const { perimeter, rings, perimeterLength, width, height } = surface;
      const center = geometry.top(surface, 0, 0);
      vectorNear(center.position, [0, surface.top, 0]);
      vectorNear(center.localPosition, [0, height, 0]);
      vectorNear(cross(center.tangent, center.bitangent), center.normal);
      assert.equal(geometry.top(surface, width / 2, 0), null);
      assert.equal(geometry.top(surface, width * .4, width * .4) !== null, shape === 'square');
      assert.equal(geometry.top(surface, NaN, 0), null);
      assert.equal(geometry.side(surface, Infinity, 0), null);
      assert.equal(geometry.side(surface, 0, -1), null);
      const seam = geometry.side(surface, 0, .5);
      for (const u of [-2, -1, 1, 3])
        vectorNear(geometry.side(surface, u, .5).position, seam.position);
      for (const [row, ring] of rings.entries()) {
        for (const [col, point] of perimeter.entries()) {
          const index = (row * perimeter.length + col) * 3;
          const sample = geometry.side(surface, point.distance / perimeterLength, ring.y / height);
          vectorNear(sample.position, positions.slice(index, index + 3));
          vectorNear(sample.normal, normals.slice(index, index + 3));
          vectorNear(cross(sample.tangent, sample.bitangent), sample.normal);
          vectorNear([sample.normal, sample.tangent, sample.bitangent].map(vector => Math.hypot(...vector)), [1, 1, 1]);
        }
      }
      // A ring-to-ring triangle interior must agree with the surface query as well.
      const i = 3, j = 7;
      const a = perimeter[j], b = perimeter[j + 1], lower = rings[i], upper = rings[i + 1];
      const sample = geometry.side(surface, (a.distance + b.distance) / (2 * perimeterLength), (lower.y + upper.y) / (2 * height));
      const left = geometry.side(surface, a.distance / perimeterLength, upper.y / height).position;
      const right = geometry.side(surface, b.distance / perimeterLength, lower.y / height).position;
      // The two interpolation directions share a plane even where the smaller
      // bevel ring yields a trapezoid rather than a parallelogram.
      const corner = geometry.side(surface, a.distance / perimeterLength, lower.y / height).position;
      near(dot(difference(sample.position, corner), cross(difference(left, corner), difference(right, corner))), 0);
      if (shape === 'square') {
        const lastCorner = perimeter[12];
        const nextCorner = perimeter[13];
        const middle = (lastCorner.distance + nextCorner.distance) / (2 * perimeterLength);
        const face = geometry.side(surface, middle, .5);
        vectorNear(face.position, [0, surface.center[1], width / 2]);
        vectorNear(face.normal, [0, 0, 1]);
      }
    }
  });
}
