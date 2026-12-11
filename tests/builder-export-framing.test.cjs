/* Native Node; real renderer/asset transforms and vertices, mocked GL/Canvas.
 * A fit assertion is not a real GPU rendering or pixel-readback assertion.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { geometryHost, positions, clip } = require('./helpers/export-geometry-harness.cjs');
const { mountDelivery, PNG } = require('./helpers/delivery-harness.cjs');
const flush = () => new Promise(setImmediate);
for (const shape of ['round', 'square']) test('export fit contains original topper/fruit/mixed vertices on every ' + shape + ' stack', async t => {
  const h = await geometryHost(); t.after(() => h.viewer.dispose());
  const catalog = h.window.DecorationCatalog, assets = h.window.CakeDecorationAssets;
  const scenarios = ['tall-toppers', 'large-fruit', 'mixed'];
  const variants = catalog.entries.flatMap(d => Object.values(d.variants).map(v => [d, v]));
  const stats = { cases: 0, projectedPoints: 0, maximumXY: 0 };
  for (const [profile, tiers] of [['tall', 1], ...[1, 2, 3, 4, 5].map(n => ['standard', n])]) {
    const stack = h.window.CakeGeometry.getStack(shape, profile);
    for (const scenario of scenarios) {
      const choices = scenario === 'tall-toppers' ? variants.filter(([d]) => d.category === 'toppers')
        : scenario === 'large-fruit' ? variants.filter(([d]) => d.category === 'fruit') : variants.filter((_, n) => n % 5 === 0);
      assert.ok(choices.length, scenario);
      const decorations = Array.from({ length: 20 }, (_, i) => {
        const [d, v] = choices[i % choices.length], tier = i % tiers + 1;
        return assets.normalize({ id: 'fit-' + i, type: d.id, variant: v.id, x: i % 2 ? 85 : 15, y: i % 3 ? 80 : 20,
          surface: i % 3 === 0 && v.placement.surfaces.includes('side') ? 'side' : 'top', u: i / 20, v: .5,
          scale: v.placement.suggestedScaleRange[1], rotation: i * 17, tilt: v.placement.suggestedTiltDegrees }, d, tier, stack[tier], stack[tier + 1]);
      });
      await h.viewer.update({ shape, tiers, heightProfile: profile, weight: '3kg', decorations,
        message: 'LONG TOPPER MESSAGE 12345678901', messageStyle: 'topper', messageLettering: 'simple', messageColor: 'ivory' });
      await h.viewer.waitForDecorationAssets(decorations); h.tick(1000);
      assert.equal(h.viewer.details.instances.length, 20); assert.ok(h.viewer.details.instances.every(i => i.mesh));
      const points = positions(h); assert.ok(points.length > 1000);
      const snapshot = h.viewer.snapshot;
      h.viewer.snapshot = function () {
        const matrix = this.getMatrices(h.canvas.clientWidth / h.canvas.clientHeight).mvp;
        for (const p of points) {
          const ndc = clip(matrix, p); stats.projectedPoints++;
          stats.maximumXY = Math.max(stats.maximumXY, Math.abs(ndc[0]), Math.abs(ndc[1]));
          assert.ok(ndc.every(Number.isFinite), 'finite clip coordinates');
          assert.ok(ndc.every(n => Math.abs(n) <= 1 + 1e-6), scenario + ' clipped: ' + ndc);
        }
        return PNG;
      };
      for (const [width, height, yaw, pitch] of [[1200, 800, 0, .4], [360, 780, 2.1, .8], [800, 800, -2.4, -1.1]]) {
        h.canvas.clientWidth = width; h.canvas.clientHeight = height; h.viewer._draw(100000, true);
        h.viewer.view.yaw = yaw; h.viewer.view.pitch = pitch; h.viewer.view.zoom = 2;
        const before = JSON.stringify(h.viewer.getView()), baseline = h.viewer.cameraBounds.baselineRadius;
        assert.equal(h.viewer.snapshotDesign(1200, { highResolution: true }), PNG);
        assert.equal(JSON.stringify(h.viewer.getView()), before); assert.equal(h.viewer.cameraBounds.baselineRadius, baseline);
        stats.cases++;
      }
      h.viewer.snapshot = snapshot;
    }
  }
  assert.equal(stats.cases, 54); t.diagnostic(JSON.stringify(stats));
});
test('export-fit cleanup restores camera, baseline and pixel size when PNG encoding fails', async t => {
  const h = await geometryHost(); t.after(() => h.viewer.dispose()); h.tick(1000);
  const previous = h.document.createElement;
  h.document.createElement = tag => { const c = previous(tag); c.toDataURL = () => { throw Error('PNG encoding failed'); }; return c; };
  h.viewer.view.zoom = 1.7; const view = JSON.stringify(h.viewer.getView()), baseline = h.viewer.cameraBounds.baselineRadius;
  const dimensions = [h.canvas.width, h.canvas.height];
  assert.throws(() => h.viewer.snapshotDesign(1200, { highResolution: true }), /PNG encoding failed/);
  assert.equal(JSON.stringify(h.viewer.getView()), view); assert.equal(h.viewer.cameraBounds.baselineRadius, baseline);
  assert.equal(h.viewer.snapshotSize, null); assert.deepEqual([h.canvas.width, h.canvas.height], dimensions);
  h.viewer.contextLost = true; assert.throws(() => h.viewer.snapshotDesign(), /Download JSON/);
});
test('Builder cancellation prevents late asset resolution from rendering a cancelled export', async t => {
  const h = await mountDelivery({ mockSnapshot: false }); t.after(() => h.builderViewer.dispose());
  let finish, renders = 0;
  h.builderViewer.waitForDecorationAssets = () => new Promise(resolve => { finish = resolve; });
  h.builderViewer.snapshotDesign = () => { renders++; return PNG; };
  const operation = h.delivery.preview(h.api, h.delivery.capture(), { timeoutMs: 20 });
  await assert.rejects(operation, { code: 'EXPORT_TIMEOUT' });
  assert.equal(typeof finish, 'function'); finish(); await flush();
  assert.equal(renders, 0); assert.equal(h.downloads.length, 0);
});
test('Builder honors fitDesign while the original non-fit public snapshot remains supported', async t => {
  const h = await mountDelivery({ mockSnapshot: false }); t.after(() => h.builderViewer.dispose());
  let fitted = 0, legacy = 0;
  h.builderViewer.snapshotDesign = () => { fitted++; return PNG; };
  h.builderViewer.snapshot = () => { legacy++; return PNG; };
  assert.equal(await h.api.snapshot(1200, { fitDesign: true }), PNG);
  assert.equal(await h.api.snapshot(240), PNG); assert.equal(fitted, 1); assert.equal(legacy, 1);
  h.builderViewer.snapshotDesign = undefined;
  await assert.rejects(h.api.snapshot(1200, { fitDesign: true }), /export-fit renderer hook/);
});
