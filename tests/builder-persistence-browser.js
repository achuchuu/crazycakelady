/* Optional real-browser acceptance harness. No test libraries or runtime dependencies. */
(function () {
  'use strict';
  const frame = document.getElementById('builder'), run = document.getElementById('run');
  const output = document.getElementById('results'), download = document.getElementById('download-public');
  let publicText = '';
  const assert = (condition, message) => { if (!condition) throw Error(message); };
  frame.addEventListener('load', () => {
    const w = frame.contentWindow;
    run.disabled = !(w.BuilderDesignCodec && w.BuilderPersistence && w.Builder?.applyDesign);
    output.textContent = run.disabled ? 'Apply the reviewed Workspace 1 and page-script hooks before testing.' : 'Ready. These tests have not run yet.';
  });
  run.addEventListener('click', async () => {
    run.disabled = true; const w = frame.contentWindow;
    const api = w.Builder, codec = w.BuilderDesignCodec, p = w.BuilderPersistence;
    const original = p.capture(api), results = []; let savedId = null;
    const equal = (a, b) => assert(w.CCLDesignJSON.stringify(a) === w.CCLDesignJSON.stringify(b), 'Values differ');
    async function check(name, action) {
      try { await action(); results.push({ name, status: 'PASS' }); }
      catch (error) { results.push({ name, status: 'FAIL', code: error.code || '', message: error.message }); }
      output.textContent = JSON.stringify(results, null, 2);
    }
    function fixture(count) {
      const base = { ...api.getState(), tiers: 5, heightProfile: 'standard', shape: 'round',
        notes: 'BROWSER-PRIVATE-SENTINEL', message: 'Happy Birthday', messageStyle: 'piped',
        messageLettering: 'simple', messageColor: 'ivory', decorations: [], selectedId: null };
      const pieces = [];
      for (let start = 0; start < count; start += 20) {
        const batch = Array.from({ length: Math.min(20, count - start) }, (_, offset) => {
          const i = start + offset;
          return { id: 'browser-piece-' + i, type: 'rose', variant: 'standard', tier: i % 5 + 1,
            surface: i % 2 ? 'top' : 'side', x: 35 + i % 25, y: 30 + i % 31,
            ...(i % 2 ? {} : { u: (i % 20 + .1234567) / 21, v: .456789 }),
            scale: .75, rotation: i * 17 % 360, tilt: 7, tint: '#C487A0' };
        });
        pieces.push(...api.normalizeDesign({ ...base, decorations: batch }).decorations);
      }
      return { ...base, decorations: pieces };
    }
    try {
      for (const count of [20, 50, 100, 200]) await check('Exact schema serialization at ' + count + ' pieces', () => {
        const doc = codec.capture(fixture(count)); equal(codec.parse(codec.serialize(doc)), doc);
        assert(api.getDesignCapacity() === 20, 'Production capacity changed');
      });
      const twenty = codec.capture(fixture(20));
      await check('Native File import at current 20-piece capacity', async () => {
        await p.importFile(api, new w.File([codec.serialize(twenty)], 'test-design.json', { type: 'application/json' }));
        equal(p.capture(api), twenty);
      });
      await check('Real WebGL snapshot waits for the referenced runtime mesh', async () => {
        const image = await api.snapshot(64);
        assert(typeof image === 'string' && image.startsWith('data:image/png'), 'Native rendering/snapshot failed');
      });
      await check('Malformed import leaves the design unchanged', async () => {
        const before = p.exportJSON(api); let rejected = false;
        try { await p.importFile(api, new w.File(['{"a":1,"a":2}'], 'bad.json')); }
        catch (error) { rejected = error.code === 'DUPLICATE_KEY'; }
        assert(rejected && p.exportJSON(api) === before, 'Malformed import changed the design');
      });
      await check('21-piece import is explicit and non-destructive', () => {
        const before = p.exportJSON(api); let rejected = false;
        try { p.importText(api, codec.serialize(codec.capture(fixture(21)))); }
        catch (error) { rejected = error.code === 'CAPACITY_EXCEEDED'; }
        assert(rejected && p.exportJSON(api) === before, 'Oversized import was not atomic');
      });
      await check('Native localStorage named save and exact restoration', () => {
        const item = p.getStore().save('WS3 browser acceptance fixture', twenty); savedId = item.id;
        api.setState({ ...api.getState(), notes: 'temporary edit' });
        p.restore(api, savedId); equal(p.capture(api), twenty);
      });
      await check('Public share excludes private notes and preserves all public values', () => {
        const result = codec.share(api.getState(), w.location.href);
        const doc = result.kind === 'link' ? codec.decodeHash(result.hash) : codec.parse(result.text);
        equal(doc, codec.publicDocument(twenty));
        assert(!codec.serialize(doc).includes('BROWSER-PRIVATE-SENTINEL'), 'Notes leaked');
      });
      await check('Oversized public link returns a complete JSON file alternative', () => {
        const doc = codec.capture(fixture(200)), result = codec.share(codec.toState(doc), w.location.href);
        assert(result.kind === 'file' && result.reason === 'LINK_TOO_LONG', 'Expected file fallback');
        equal(codec.parse(result.text), codec.publicDocument(doc));
      });
      publicText = codec.serialize(codec.publicDocument(twenty)); download.disabled = false;
    } finally {
      await check('Restore initial test state and remove only this harness save', () => {
        if (savedId) p.getStore().remove(savedId);
        api.applyDesign(original); equal(p.capture(api), original);
      });
      const report = { passed: results.filter(r => r.status === 'PASS').length,
        failed: results.filter(r => r.status === 'FAIL').length,
        productionCapacity: api.getDesignCapacity(), results,
        download: 'Use the separate download button; file save/readback is a manual check.' };
      window.CCLPersistenceBrowserResults = report;
      output.textContent = JSON.stringify(report, null, 2); run.disabled = false;
    }
  });
  download.addEventListener('click', () => {
    frame.contentWindow.BuilderPersistence.download(publicText, 'ccl-browser-public-design.json');
  });
})();
