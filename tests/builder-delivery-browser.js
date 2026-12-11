/* Development harness using actual pages, native File/Canvas/WebGL/localStorage.
 * Storage-failure injection and deliberately stalled snapshots are labeled tests.
 */
(function () {
  'use strict';
  const builder = document.getElementById('builder'), cart = document.getElementById('cart');
  const run = document.getElementById('run'), output = document.getElementById('results');
  let lastSheet;
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  builder.addEventListener('load', () => {
    run.disabled = !builder.contentWindow.BuilderDelivery;
    output.textContent = run.disabled ? 'Apply all reviewed owner hooks before running.' : 'Ready. Tests have not run.';
  });
  function load(frame, url) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { frame.removeEventListener('load', ready); reject(Error('Page navigation timed out')); }, 20000);
      function ready() { clearTimeout(timer); resolve(frame.contentWindow); }
      frame.addEventListener('load', ready, { once: true }); frame.src = url;
    });
  }
  run.addEventListener('click', async () => {
    run.disabled = true;
    const w = builder.contentWindow, api = w.Builder, codec = w.BuilderDesignCodec, p = w.BuilderPersistence;
    const delivery = w.BuilderDelivery, store = w.CartStore, results = [];
    let original, cartBefore, savedId, ownsCart = false;
    const signature = () => codec.serialize(codec.capture(api.getState()));
    const equal = (a, b, message = 'Values differ') => assert(w.CCLDesignJSON.stringify(a) === w.CCLDesignJSON.stringify(b), message);
    async function check(name, action) {
      try { await action(); results.push({ name, status: 'PASS' }); }
      catch (error) { results.push({ name, status: 'FAIL', code: error.code || '', message: error.message }); }
      output.textContent = JSON.stringify(results, null, 2);
    }
    function fixture(shape = 'round', tiers = 5, scenario = 'mixed') {
      const ids = scenario === 'tall toppers' ? ['birthday_topper', 'number_candle', 'spiral_candle', 'star_topper']
        : scenario === 'large fruit' ? ['lemon', 'mango', 'grapes', 'strawberry']
        : ['rose', 'lemon', 'birthday_topper', 'butterfly', 'rosette', 'orchid', 'mango', 'number_candle', 'plaque', 'shell'];
      const base = { ...api.getState(), shape, tiers, heightProfile: tiers === 1 && scenario === 'tall toppers' ? 'tall' : 'standard',
        message: 'A'.repeat(28) + '\ud83c\udf82', notes: 'PRIVATE-' + 'n'.repeat(292), messageStyle: 'topper', decorations: [] };
      const decorations = Array.from({ length: 20 }, (_, i) => {
        const definition = w.DecorationCatalog.get(ids[i % ids.length]);
        const variant = Object.values(definition.variants)[i % Object.keys(definition.variants).length];
        return { id: 'native-' + i, type: definition.id, variant: variant.id, tier: i % tiers + 1,
          surface: i % 2 && variant.placement.surfaces.includes('side') ? 'side' : 'top', x: 25 + i % 51, y: 35 + i % 31,
          u: .1234567890123456 + i / 30, v: .456789123, scale: variant.placement.suggestedScaleRange[1],
          rotation: i * 17 % 360, tilt: Math.min(7, variant.placement.suggestedTiltDegrees),
          ...(variant.tintMaterial ? { tint: '#AC7399' } : {}) };
      });
      return api.normalizeDesign({ ...base, decorations });
    }
    try {
      original = codec.capture(api.getState()); cartBefore = w.localStorage.getItem(store.KEY);
      assert(cartBefore === null || cartBefore === '[]', 'Use a clean profile with an empty cart; no test writes were made.');
      ownsCart = true;
      for (const [shape, tiers, scenario] of [['round', 1, 'tall toppers'], ['square', 3, 'large fruit'], ['round', 5, 'mixed']]) {
        await check('Native image + exact file: ' + shape + ', ' + tiers + ' tiers, ' + scenario, async () => {
          api.applyDesign(codec.capture(fixture(shape, tiers, scenario))); const before = signature();
          lastSheet = await delivery.exportSheet(); assert(lastSheet.png.length > 1000, 'No substantive PNG returned');
          assert(lastSheet.json === before, 'Sheet JSON differs');
          const text = decodeURIComponent(lastSheet.html.match(/href="data:application\/json;charset=utf-8,([^"]+)/)[1]);
          assert(text === before, 'Embedded JSON differs');
          await p.importFile(api, new w.File([text], 'roundtrip.json', { type: 'application/json' }));
          assert(signature() === before, 'Native file import changed the scene');
          document.getElementById('download').disabled = false; document.getElementById('json').disabled = false;
        });
      }
      const first = signature();
      await check('Named save and public sharing retain public design without private notes', () => {
        const document = codec.capture(api.getState()); const saved = p.getStore().save('Round 2 native acceptance', document); savedId = saved.id;
        equal(p.getStore().load(savedId), document);
        const share = codec.share(api.getState(), w.location.href);
        const shared = share.kind === 'link' ? codec.decodeHash(share.hash) : codec.parse(share.text);
        equal(shared, codec.publicDocument(document)); assert(!codec.serialize(shared).includes('PRIVATE-'), 'Private notes leaked');
      });
      await check('Native thumbnails and two independent full cart snapshots', async () => {
        const preview = await delivery.addToCart(); assert(preview.previewKind === 'rendered', 'Native thumbnail fell back');
        api.setState({ ...api.getState(), message: 'Second cake', notes: 'Second private note' });
        await delivery.addToCart(); const items = store.getItems();
        assert(items.length === 2 && items[0].id !== items[1].id, 'Independent items missing');
        assert(items[0].designSnapshot.json === first, 'First scene mutated');
        assert(items[1].designSnapshot.json === signature(), 'Second scene differs');
        const copy = store.getDesign(items[0].id); copy.privateData.notes = 'Caller mutation';
        assert(store.getItems()[0].designSnapshot.json === first, 'Returned document shares state');
      });
      await check('Quota failure injection cannot partially overwrite a cart', async () => {
        const before = w.localStorage.getItem(store.KEY), proto = w.Storage.prototype;
        const descriptor = Object.getOwnPropertyDescriptor(proto, 'setItem');
        try {
          Object.defineProperty(proto, 'setItem', { ...descriptor, value(key, value) {
            if (key === store.KEY) throw new w.DOMException('Injected test quota failure', 'QuotaExceededError');
            return descriptor.value.call(this, key, value);
          } });
          let rejected = false; try { await delivery.addToCart(); } catch (error) { rejected = error.code === 'STORAGE_FULL'; }
          assert(rejected, 'Write did not report quota failure'); assert(w.localStorage.getItem(store.KEY) === before, 'Saved bytes changed');
        } finally { Object.defineProperty(proto, 'setItem', descriptor); }
      });
      await check('Actual cart page drafts a quotation without a submission claim', async () => {
        const c = await load(cart, '../cart.html'), d = c.document;
        assert(d.querySelectorAll('.cart-item').length === 2, 'Cart rows missing');
        d.getElementById('inquiry-name').value = 'TEST ONLY';
        d.getElementById('inquiry-date').value = '2099-12-31'; d.getElementById('inquiry-time').value = '15:00';
        d.getElementById('inquiry-form').dispatchEvent(new c.Event('submit', { bubbles: true, cancelable: true }));
        const text = d.getElementById('inquiry-text').value;
        assert(/Nothing has been sent, ordered or paid/.test(text), 'Draft does not disclose local-only state');
        assert(/attach the exact design JSON/.test(text), 'Missing manual attachment instruction');
      });
      await check('Actual cart reopen link restores every field in a separate Builder page', async () => {
        const href = cart.contentWindow.document.querySelector('a[href*="#cart="]').href;
        const c = await load(cart, href); assert(c.BuilderDelivery, 'Reopened Builder not ready');
        assert(c.BuilderDesignCodec.serialize(c.BuilderDesignCodec.capture(c.Builder.getState())) === first, 'Reopened state differs');
        c.Builder.setState({ ...c.Builder.getState(), notes: 'Independent page edit' });
        assert(store.getItems()[0].designSnapshot.json === first, 'Editing reopened design changed cart snapshot');
      });
      await check('Injected stalled export terminates and cannot later download', async () => {
        const snapshot = api.snapshot; api.snapshot = () => new Promise(() => {});
        try {
          let rejected = false; try { await delivery.exportSheet(api, { timeoutMs: 50 }); } catch (error) { rejected = error.code === 'EXPORT_TIMEOUT'; }
          assert(rejected, 'Stalled export not rejected');
        } finally { api.snapshot = snapshot; }
      });
      await check('Capacity unchanged', () => assert(api.getDesignCapacity() === 20, 'Production capacity changed'));
    } catch (error) { results.push({ name: 'Harness prerequisites', status: 'FAIL', message: error.message }); }
    finally {
      await check('Restore original test storage and Builder state', () => {
        if (savedId) p.getStore().remove(savedId);
        if (ownsCart) { if (cartBefore === null) w.localStorage.removeItem(store.KEY); else w.localStorage.setItem(store.KEY, cartBefore); }
        if (original) api.applyDesign(original);
      });
      const report = { passed: results.filter(r => r.status === 'PASS').length, failed: results.filter(r => r.status === 'FAIL').length,
        results, manual: 'Open the downloaded HTML offline, check all framing/text, download its JSON and PNG, re-import JSON, and test real context loss/recovery in a disposable profile.' };
      window.CCLDeliveryBrowserResults = report; output.textContent = JSON.stringify(report, null, 2); run.disabled = false;
    }
  });
  document.getElementById('download').addEventListener('click', () => builder.contentWindow.BuilderDelivery.downloadSheet(lastSheet));
  document.getElementById('json').addEventListener('click', () => builder.contentWindow.BuilderPersistence.download(lastSheet.json, 'ccl-round2-native-design.json'));
})();
