/* Derives conservative phase-1-compatible tilt limits from every runtime vertex.
 * Original mesh/GLB/export metadata and shared contact data are never written.
 * Usage: node tests/build-workspace2-metadata.cjs [--check]
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { root, context, json, read, sha256, bounds } = require('./workspace2-asset-tools.cjs');
const { DecorationCatalog: catalog } = context(['decoration-pack-data', 'decoration-catalog']);
const marker = '\n/* WORKSPACE 2 GENERATED BEHAVIOR DATA';
const runtime = {}, records = [];
const core = { flowers: [.81, .83, .81], fruit: [.86, .88, .86], toppers: [1, 1, 1],
  ornaments: [.94, .94, .94], piping: [.92, 1, .92] };
const rounded = value => Math.round(value * 1e9) / 1e9;
const sources = ['bow', 'scroll', 'swag'];
for (const entry of catalog.entries) for (const variant of Object.values(entry.variants)) {
  const raw = json(variant.mesh), supplied = json(variant.metadata);
  const points = raw.meshes.flatMap(part => part.positions.map(point => point.map((n, i) => n - variant.origin[i])));
  const sourceAnchors = supplied.anchors || [{ id: 'primary', position: variant.origin, supportNormal: [0, -1, 0] }];
  const role = supplied.arrangementRole || supplied.patternRole || variant.placement.role || entry.category;
  // Upright supports and surface-applied pieces are intentionally not general free-tilt objects.
  let requested = 0;
  if (entry.category === 'fruit') requested = role === 'structural_branch' ? 6
    : /cluster|paired/.test(variant.id) ? 12 : entry.id === 'mango' && variant.id === 'slice' ? 30 : 20;
  if (entry.category === 'ornaments' && ['chocolate_curls', 'macaron', 'pearls'].includes(entry.id)) requested = 15;
  const lowAt = angle => {
    const c = Math.cos(angle * Math.PI / 180), s = Math.sin(angle * Math.PI / 180);
    return points.reduce((min, p) => Math.min(min, c*p[1] - s*p[2]), Infinity);
  };
  let tilt = 0, maximumPenetrationM = Math.max(0, -lowAt(0));
  for (let angle = 1; angle <= requested; angle++) {
    const penetration = Math.max(0, -lowAt(angle), -lowAt(-angle));
    // Phase 1 permits .002 m of non-flower seating. Keep a .0002 m safety margin.
    if (penetration > .0018) break;
    maximumPenetrationM = Math.max(maximumPenetrationM, penetration); tilt = angle;
  }
  if (entry.category === 'flowers') tilt = variant.placement.suggestedTiltDegrees;
  const parts = raw.meshes.filter(part => /leaf|leaves|stem|branch|sepal/i.test(part.material))
    .map(part => ({ material: part.material, boundsM: bounds(part.positions),
      role: /leaf|leaves|sepal/i.test(part.material) ? 'soft-foliage' : 'rigid-stem' }));
  const record = { id: entry.id + '/' + variant.id, role, tiltDegrees: tilt,
    tiltBasis: entry.category === 'flowers' ? 'authored-flower-limit; Phase-1-validation-required'
      : requested ? 'all-runtime-vertices; integer-angle envelope within Phase-1 seating allowance'
        : 'upright-or-surface-aligned-role',
    maximumPenetrationM: entry.category === 'flowers' ? null : rounded(maximumPenetrationM),
    sourceAnchors, ...(parts.length ? { botanicalParts: parts } : {}) };
  runtime[record.id] = { role, tilt, anchors: sourceAnchors,
    ...(entry.category !== 'flowers' ? { maximumPenetrationM: record.maximumPenetrationM } : {}),
    ...(parts.length ? { botanicalParts: parts } : {}) };
  records.push({ ...record, mesh: variant.mesh, meshSHA256: sha256(read(variant.mesh)),
    localFrame: { units: 'meters', handedness: 'right', outward: [0, 1, 0], origin: variant.origin },
    boundsM: variant.bounds, intendedDimensionsM: variant.dimensions,
    scaleRange: variant.placement.suggestedScaleRange, rotationDegrees: [0, 360],
    supportedSurfaces: ['top', 'tier_ledge', ...(variant.placement.surfaces.includes('side') ? ['side'] : [])],
    insertionDepthM: variant.insertionDepthM || 0,
    collision: { proxy: variant.placement.collisionProxy || { type: 'box',
      center: variant.bounds[0].map((n, i) => (n + variant.bounds[1][i]) / 2), dimensions: variant.dimensions },
      coreFactors: core[entry.category], policy: 'existing Phase 1 oriented-box core; distinct anchors remain required' },
    alternatePoseStatus: sourceAnchors.length > 1 && entry.category === 'fruit'
      ? 'authored alternative anchors retained; not exposed until per-pose Phase 1 support profiles are integrated' : null,
    sideMountReview: entry.category === 'piping' && sources.includes(entry.id)
      ? { status: 'proposed-not-applied', supportNormal: [0, 0, -1],
          contactPlaneZ: variant.bounds[0][2],
          dependency: 'Workspace 1 must accept regenerated rear-bearing contact profiles before activating this side orientation.' } : null });
}
const packPath = path.join(root, 'js/decoration-pack-data.js');
const originalIndex = fs.readFileSync(packPath, 'utf8').split(marker)[0].trimEnd();
const generated = originalIndex + marker + ' - regenerate with tests/build-workspace2-metadata.cjs. */\n' +
  '(function (global) {\n  \'use strict\';\n  global.DecorationBehaviorData = Object.freeze({\n' +
  Object.entries(runtime).map(([id, record]) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(record)).join(',\n') +
  '\n  });\n})(window);\n';
const manifestPath = path.join(root, 'assets/models/ccl-decoration-behavior.json');
const manifest = JSON.stringify({ schemaVersion: 1,
  note: 'Derived integration metadata, not new exported geometry. Original source assets are untouched. Authored alternate anchors and proposed rear mounts are not enabled by this file.',
  phase1MaximumSeatingM: .002, generatedSafetyLimitM: .0018,
  entries: catalog.entries.length, variants: records.length, records }, null, 2) + '\n';
if (process.argv.includes('--check')) {
  assert.equal(fs.readFileSync(packPath, 'utf8'), generated, 'runtime metadata is stale');
  assert.equal(fs.readFileSync(manifestPath, 'utf8'), manifest, 'behavior manifest is stale');
} else { fs.writeFileSync(packPath, generated); fs.writeFileSync(manifestPath, manifest); }
console.log('Verified behavior metadata for ' + records.length + ' variants; ' +
  records.filter(r => r.tiltDegrees > 0 && !r.id.endsWith('/standard')).length + ' packed variants allow role-specific tilt.');
