/* node --test tests/builder-delivery.test.cjs
 * Real modules in a mocked DOM/GL host. See the browser harness for native checks.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { mountDelivery, mixedState, makeState, plain, mountCartUI, PNG } = require('./helpers/delivery-harness.cjs');
const flush = () => new Promise(setImmediate);
const raw = h => h.storage.values.get('ccl-cart') ?? null;
const signature = h => h.codec.serialize(h.codec.capture(h.api.getState()));
async function setup(t, options) { const h = await mountDelivery(options); t.after(() => h.builderViewer?.dispose()); return h; }
function apply(h, state) { h.api.applyDesign(h.codec.capture(state)); }

test('complete 20-piece mixed workflow: named save, public share, sheet JSON, cart and reopen are exact', async t => {
  const h = await setup(t); const state = mixedState(h); apply(h, state);
  const original = signature(h), document = h.codec.capture(h.api.getState());
  const store = h.window.BuilderPersistence.createStore({ storage: h.storage, normalize: s => h.api.normalizeDesign(s) });
  const saved = store.save('Full workflow', document);
  assert.equal(h.codec.serialize(store.load(saved.id)), original);
  const share = h.codec.share(h.api.getState(), 'https://example.test/builder.html');
  const publicDoc = share.kind === 'link' ? h.codec.decodeHash(share.hash) : h.codec.parse(share.text);
  assert.deepEqual(plain(publicDoc.design), plain(document.design));
  assert.equal(Object.hasOwn(publicDoc, 'privateData'), false);
  assert.ok(!JSON.stringify(share).includes('PRIVATE-'));
  const sheet = await h.delivery.exportSheet();
  assert.equal(sheet.json, original);
  const embedded = decodeURIComponent(sheet.html.match(/href="data:application\/json;charset=utf-8,([^"]+)/)[1]);
  assert.equal(embedded, original);
  assert.match(sheet.html, /Nothing has been submitted/);
  assert.equal(h.snapshotOptions.fitDesign, true);
  await h.delivery.addToCart();
  const item = h.cart.getItems()[0];
  assert.equal(item.designSnapshot.json, original);
  assert.equal(item.quotation.status, 'not-submitted');
  assert.equal(item.quotation.complete, true);
  assert.equal(item.previewKind, 'rendered');
  assert.equal(item.image, PNG);
  assert.match(item.details, /20 pieces total/);
  const beforeCart = raw(h);
  h.api.setState({ ...h.api.getState(), decorations: [], notes: 'Another design' });
  h.delivery.reopen(item.id);
  assert.equal(signature(h), original);
  assert.equal(raw(h), beforeCart);
  const categories = new Set(h.api.getState().decorations.map(p => h.window.DecorationCatalog.get(p.type).category));
  assert.equal(categories.size, 5);
});

test('two cart designs and all returned snapshots have independent mutable state', async t => {
  const h = await setup(t); apply(h, mixedState(h));
  await h.delivery.addToCart(); const original = signature(h);
  h.api.setState({ ...h.api.getState(), message: 'Second', notes: 'Different private note', color: '#112233' });
  await h.delivery.addToCart(); const second = signature(h);
  const items = h.cart.getItems(); assert.notEqual(items[0].id, items[1].id);
  items[0].designSnapshot.json = '{}'; items[1].quotation.rows[0].amount = -1;
  assert.equal(h.cart.getItems()[0].designSnapshot.json, original);
  assert.equal(h.cart.getItems()[1].designSnapshot.json, second);
  const a = h.cart.getDesign(h.cart.getItems()[0].id);
  a.design.decorations[0].scale = 99; a.privateData.notes = 'Mutated caller';
  assert.equal(h.codec.serialize(h.cart.getDesign(h.cart.getItems()[0].id)), original);
  h.delivery.reopen(h.cart.getItems()[0].id); h.api.setState({ ...h.api.getState(), notes: 'Editing the copy' });
  assert.equal(h.cart.getItems()[0].designSnapshot.json, original);
  assert.equal(h.cart.getItems()[1].designSnapshot.json, second);
});

test('all 101 registered variants survive cart save/reopen in production-capacity batches', async t => {
  const h = await setup(t); const variants = h.window.DecorationCatalog.entries.flatMap(d => Object.values(d.variants).map(v => [d, v]));
  let seen = 0;
  for (let start = 0; start < variants.length; start += 20) {
    const state = mixedState(h, { count: 0 });
    const decorations = variants.slice(start, start + 20).map(([d, v], i) => ({
      id: 'variant-' + (start + i), type: d.id, variant: v.id, x: 50, y: 50,
      scale: v.placement.suggestedScaleRange[1], rotation: i * 13, tilt: Math.min(5, v.placement.suggestedTiltDegrees)
    }));
    const normalized = h.api.normalizeDesign({ ...state, decorations });
    apply(h, normalized); const original = signature(h);
    await h.delivery.addToCart();
    const item = h.cart.getItems().at(-1); h.delivery.reopen(item.id);
    assert.equal(signature(h), original); seen += decorations.length;
  }
  assert.equal(seen, 101); assert.equal(h.api.getDesignCapacity(), 20);
});

for (const count of [50, 100, 200]) test('synthetic ' + count + ' pieces serialize exactly but cannot enter the production cart', async t => {
  const h = await setup(t); const state = makeState(h, count), document = h.codec.capture(state);
  assert.deepEqual(plain(h.codec.parse(h.codec.serialize(document))), plain(document));
  assert.equal(h.cart.addDesign(state, null, { silent: true }), false);
  assert.equal(h.cart.getLastError().code, 'CAPACITY_EXCEEDED'); assert.equal(raw(h), null);
  assert.equal(h.api.getDesignCapacity(), 20);
});

test('capacity violation is rejected before any preview or write', async t => {
  const h = await setup(t), state = makeState(h, 21); let snapshots = 0;
  const api = { ...h.api, getCommittedState: () => state, snapshot: () => { snapshots++; } };
  await assert.rejects(h.delivery.addToCart(api), { code: 'CAPACITY_EXCEEDED' });
  assert.equal(snapshots, 0); assert.equal(raw(h), null);
});

test('a future unknown group/message schema is rejected rather than silently stripped', async t => {
  const h = await setup(t); const state = { ...h.api.getState(), groups: [{ id: 'future' }] };
  assert.equal(h.cart.addDesign(state, 6000, { silent: true }), false);
  assert.equal(h.cart.getLastError().code, 'UNSUPPORTED_FIELD'); assert.equal(raw(h), null);
});

test('a malformed or future stored snapshot never replaces the current Builder state', async t => {
  const h = await setup(t); await h.delivery.addToCart(); const current = signature(h);
  const originalItems = h.cart.getItems();
  for (const malformed of ['{', JSON.stringify({ format: 'ccl.design', version: 99 }), '{"format":"ccl.design","format":"bad"}']) {
    const items = plain(originalItems); items[0].designSnapshot.json = malformed;
    h.storage.values.set('ccl-cart', JSON.stringify(items)); const before = raw(h);
    assert.throws(() => h.delivery.reopen(items[0].id));
    assert.equal(signature(h), current); assert.equal(raw(h), before);
  }
});

test('legacy cart rows remain displayable and explicitly cannot be reopened as exact scenes', async t => {
  const h = await setup(t); const before = signature(h);
  h.storage.values.set('ccl-cart', JSON.stringify([{ id: 'old', type: 'custom', name: 'Old cake', qty: 2, price: 1000, image: 'old.png', details: 'Original summary' }]));
  assert.equal(h.cart.getItems()[0].details, 'Original summary'); assert.equal(h.cart.designStatus(h.cart.getItems()[0]), 'legacy');
  assert.throws(() => h.delivery.reopen('old'), { code: 'LEGACY_CART_ITEM' }); assert.equal(signature(h), before);
  h.cart.updateQty('old', 3); assert.equal(h.cart.getItems()[0].qty, 3);
  assert.equal(Object.hasOwn(h.cart.getItems()[0], 'designSnapshot'), false);
});

test('unknown cart snapshot versions are retained, not relabeled as absent legacy data', async t => {
  const h = await setup(t); await h.delivery.addToCart(); const items = h.cart.getItems();
  items[0].designSnapshot.version = 9; h.storage.values.set('ccl-cart', JSON.stringify(items));
  assert.equal(h.cart.designStatus(h.cart.getItems()[0]), 'unsupported');
  assert.throws(() => h.delivery.reopen(items[0].id), { code: 'UNSUPPORTED_CART_DESIGN' });
});

for (const operation of ['add', 'quantity', 'remove', 'clear']) test(operation + ' quota failure preserves the whole stored cart', async t => {
  const h = await setup(t); await h.delivery.addToCart(); const before = raw(h), id = h.cart.getItems()[0].id;
  h.storage.failWrite = true;
  if (operation === 'add') await assert.rejects(h.delivery.addToCart(), { code: 'STORAGE_FULL' });
  if (operation === 'quantity') assert.throws(() => h.cart.updateQty(id, 2), { code: 'STORAGE_FULL' });
  if (operation === 'remove') assert.throws(() => h.cart.removeItem(id), { code: 'STORAGE_FULL' });
  if (operation === 'clear') assert.throws(() => h.cart.clear(), { code: 'STORAGE_FULL' });
  assert.equal(raw(h), before); assert.equal(h.cart.getItems().length, 1);
});

test('unavailable storage is distinguishable from an empty cart and never overwritten', async t => {
  const h = await setup(t); await h.delivery.addToCart(); const before = raw(h);
  h.storage.failRead = true;
  assert.equal(h.cart.getItems().length, 0); assert.equal(h.cart.getStatus().ok, false);
  await assert.rejects(h.delivery.addToCart(), { code: 'STORAGE_UNAVAILABLE' });
  assert.equal(raw(h), before);
});

for (const text of ['{', '{}', '[null]', '[{"id":"dup","name":"A","type":"catalog"},{"id":"dup","name":"B","type":"catalog"}]'])
  test('damaged cart is retained and mutation is blocked: ' + text.slice(0, 35), async t => {
    const h = await setup(t); h.storage.values.set('ccl-cart', text);
    h.cart.getItems(); assert.equal(h.cart.getStatus().ok, false);
    await assert.rejects(h.delivery.addToCart(), { code: 'INVALID_CART' }); assert.equal(raw(h), text);
  });

test('large details are either saved completely or rejected; no 3000-character truncation remains', async t => {
  const h = await setup(t); const details = 'Private detail '.repeat(700);
  assert.equal(h.cart.addDesign(h.api.getState(), 6000, { details, silent: true }), true);
  assert.equal(h.cart.getItems()[0].details, details); const before = raw(h);
  assert.equal(h.cart.addDesign(h.api.getState(), 6000, { details: 'X'.repeat(h.cart.MAX_BYTES), silent: true }), false);
  assert.equal(h.cart.getLastError().code, 'CART_TOO_LARGE'); assert.equal(raw(h), before);
});

test('oversized raw cart and multibyte payload limits fail explicitly without changing saved bytes', async t => {
  const h = await setup(t); const oversized = ' '.repeat(h.cart.MAX_BYTES + 1); h.storage.values.set('ccl-cart', oversized);
  h.cart.getItems(); assert.equal(h.cart.getStatus().code, 'CART_TOO_LARGE');
  assert.throws(() => h.cart.clear(), { code: 'CART_TOO_LARGE' }); assert.equal(raw(h), oversized);
  h.storage.values.delete('ccl-cart');
  assert.equal(h.cart.addDesign(h.api.getState(), 6000, { details: '\ud83c\udf82'.repeat(h.cart.MAX_BYTES / 4), silent: true }), false);
  assert.equal(raw(h), null);
});

test('optimistic cart conflict check does not overwrite a changed value', async t => {
  const h = await setup(t); await h.delivery.addToCart(); const id = h.cart.getItems()[0].id; const originalRead = h.storage.getItem.bind(h.storage);
  let reads = 0; const other = JSON.stringify([{ id: 'other-tab', type: 'catalog', name: 'Other', qty: 1, price: null }]);
  h.storage.getItem = key => { if (key === 'ccl-cart' && ++reads === 2) h.storage.values.set(key, other); return originalRead(key); };
  assert.throws(() => h.cart.updateQty(id, 2), { code: 'CART_CONFLICT' });
  assert.equal(raw(h), other);
});

test('new custom addItem calls cannot bypass canonical-scene validation', async t => {
  const h = await setup(t);
  assert.throws(() => h.cart.addItem({ type: 'custom', name: 'Summary only', qty: 1, price: 1 }), { code: 'SCENE_REQUIRED' });
  assert.equal(raw(h), null);
});

test('a mismatched preview document is refused instead of saving a stale pair', async t => {
  const h = await setup(t); const document = h.codec.capture(h.api.getState()); document.privateData.notes = 'Different';
  assert.equal(h.cart.addDesign(h.api.getState(), 6000, { document, silent: true }), false);
  assert.equal(h.cart.getLastError().code, 'STALE_CART_DESIGN'); assert.equal(raw(h), null);
});

test('the nested canonical JSON preserves negative zero and exact floating-point transforms', async t => {
  const h = await setup(t); const state = mixedState(h, { count: 1 }); state.decorations[0].rotation = -0;
  assert.equal(h.cart.addDesign(state, null, { silent: true }), true);
  const document = h.cart.getDesign(h.cart.getItems()[0].id);
  assert.equal(Object.is(document.design.decorations[0].rotation, -0), true);
  assert.equal(document.design.decorations[0].scale, state.decorations[0].scale);
});

test('reference thumbnail fallback keeps the complete scene and clearly labels missing graphics', async t => {
  const h = await setup(t); apply(h, mixedState(h)); const original = signature(h);
  h.api.snapshot = async () => { throw Error('Asset loading failed'); };
  const result = await h.delivery.addToCart(); const item = h.cart.getItems()[0];
  assert.equal(result.previewKind, 'reference'); assert.equal(item.previewKind, 'reference');
  assert.match(item.details, /Static reference only/); assert.equal(item.designSnapshot.json, original);
  assert.match(item.image, /^images\/cake-bases/);
});

test('oversized thumbnail falls back to a labeled reference without discarding the editable scene', async t => {
  const h = await setup(t);
  assert.equal(h.cart.addDesign(h.api.getState(), 6000, { image: 'data:image/png;base64,' + 'A'.repeat(150001), silent: true }), true);
  assert.equal(h.cart.getItems()[0].previewKind, 'reference'); assert.ok(h.cart.getItems()[0].designSnapshot.json);
});

for (const [tiers, profile, expected] of [[1, 'standard', 6000], [1, 'tall', 10000], [2, 'standard', 15000], [3, 'standard', 25000], [4, 'standard', 40000], [5, 'standard', 60000]])
  test('one guide base, no weight/tier double charge: ' + tiers + ' ' + profile, async t => {
    const h = await setup(t); h.api.setState({ ...h.api.getState(), tiers, heightProfile: profile, weight: '3kg', edibility: 'bottom-only' });
    const b = h.delivery.capture(); assert.equal(b.total, expected); assert.equal(b.pricing.kind, 'starting');
    assert.equal(b.pricing.guideDate, 'October 2025'); assert.equal(b.prices[0].amount, expected);
    assert.equal(b.prices.filter(row => /base/i.test(row.label)).length, 1);
    assert.ok(!b.prices.some(row => /Additional tiers/.test(row.label)));
  });

test('sample extras, per-piece quantities and cart cake quantities are calculated separately', async t => {
  const h = await setup(t); h.api.setState({ ...h.api.getState(), shape: 'square', filling: 'ube',
    decorations: [{ id: 'berry-a', type: 'strawberry', x: 40, y: 40 }, { id: 'berry-b', type: 'strawberry', x: 60, y: 60 }] });
  const b = h.delivery.capture(); assert.equal(b.total, 6260); assert.equal(b.pricing.kind, 'sample');
  const berries = b.prices.find(row => row.quantity === 2); assert.equal(berries.unitPrice, 30); assert.equal(berries.amount, 60);
  await h.delivery.addToCart(); const item = h.cart.getItems()[0]; h.cart.updateQty(item.id, 3);
  assert.equal(h.cart.total(), 18780); assert.equal(h.cart.getItems()[0].quotation.rows.find(row => row.quantity === 2).quantity, 2);
  assert.equal(h.cart.getDesign(item.id).design.decorations.length, 2);
});

test('unpriced finishes, assets and all-edible stacks remain inquiry, never a confirmed charge', async t => {
  const h = await setup(t);
  for (const state of [
    { ...h.api.getState(), frosting: 'marble' },
    { ...h.api.getState(), tiers: 5, edibility: 'all-edible' },
    { ...h.api.getState(), decorations: [{ id: 'orchid', type: 'orchid', x: 50, y: 50 }] }
  ]) {
    h.api.setState(state); const b = h.delivery.capture(); assert.equal(b.total, null); assert.equal(b.pricing.kind, 'inquiry');
    assert.ok(b.prices.some(row => row.amount === null));
    await h.delivery.addToCart(); const item = h.cart.getItems().at(-1);
    assert.equal(item.price, null); assert.equal(item.quotation.status, 'not-submitted');
    assert.equal(item.quotation.knownSubtotal, b.pricing.knownSubtotal);
  }
});

test('inconsistent quotation rows or totals reject the entire cart addition', async t => {
  const h = await setup(t), state = h.api.getState();
  for (const prices of [[{ label: 'Bad', quantity: 2, unitPrice: 30, amount: 30 }], [{ label: 'Bad', quantity: 1, unitPrice: 6000, amount: 6000 }]]) {
    assert.equal(h.cart.addDesign(state, 30, { prices, silent: true }), false); assert.equal(raw(h), null);
  }
  const badApi = { ...h.api, getPrice: () => 9 };
  assert.throws(() => h.delivery.capture(badApi), { code: 'PRICE_MISMATCH' });
});

test('quantity clamping and freebie rules preserve unknown prices and prevent NaN totals', async t => {
  const h = await setup(t);
  h.cart.addItem({ type: 'catalog', name: 'Inquiry cake', price: null, qty: 2 });
  h.cart.addItem({ type: 'freebie', name: 'Freebie', price: 0, qty: 8 });
  const [cake, freebie] = h.cart.getItems(); h.cart.updateQty(cake.id, 999); h.cart.updateQty(freebie.id, 5);
  assert.equal(h.cart.getItems()[0].qty, 20); assert.equal(h.cart.getItems()[1].qty, 1); assert.equal(h.cart.total(), 0);
  h.cart.updateQty(cake.id, 'bad'); assert.equal(h.cart.getItems()[0].qty, 1);
});

test('stale asynchronous preview cannot save a changed design or mismatched price', async t => {
  const h = await setup(t); let resolve;
  h.api.snapshot = () => new Promise(r => { resolve = r; });
  const pending = h.delivery.addToCart(); await flush();
  h.api.setState({ ...h.api.getState(), message: 'Changed' }); resolve(PNG);
  await assert.rejects(pending, { code: 'STALE_DESIGN' }); assert.equal(raw(h), null);
});

test('selection alone is not part of the exported design identity', async t => {
  const h = await setup(t); apply(h, mixedState(h, { count: 2 })); const b = h.delivery.capture();
  h.api.setState({ ...h.api.getState(), selectedId: h.api.getState().decorations[1].id });
  assert.doesNotThrow(() => h.delivery.assertCurrent(h.api, b));
});

test('an owner-provided committed-state hook is used and active preview transactions are refused', async t => {
  const h = await setup(t), committed = h.api.getState();
  const api = { ...h.api, getState: () => ({ ...committed, notes: 'Transient' }), getCommittedState: () => committed };
  assert.equal(h.delivery.capture(api).state.notes, committed.notes);
  api.isDesignTransactionActive = () => true;
  assert.throws(() => h.delivery.capture(api), { code: 'PREVIEW_ACTIVE' });

  const pending = h.api.beginInteraction({ field: 'notes' });
  assert.ok(pending);
  h.api.previewTextInteraction(pending, 'Uncommitted note');
  await assert.rejects(h.delivery.addToCart(), { code: 'PREVIEW_ACTIVE' });
  await assert.rejects(h.delivery.exportSheet(), { code: 'PREVIEW_ACTIVE' });
  assert.equal(raw(h), null);
  h.api.cancelInteraction(pending);
  assert.equal(h.delivery.capture().state.notes, committed.notes);
});

test('export watchdog rejects a stalled preview and late completion cannot download or save', async t => {
  const h = await setup(t); let resolve;
  h.api.snapshot = () => new Promise(r => { resolve = r; });
  const pending = h.delivery.exportSheet(h.api, { timeoutMs: 15 });
  await assert.rejects(pending, { code: 'EXPORT_TIMEOUT' }); resolve(PNG); await flush();
  assert.equal(h.downloads.length, 0); assert.equal(h.drawCalls.length, 0); assert.equal(raw(h), null);
});

test('context loss rejects the export and leaves design/cart untouched', async t => {
  const h = await setup(t); const before = signature(h); h.api.snapshot = () => new Promise(() => {});
  const pending = h.delivery.exportSheet(h.api, { timeoutMs: 100 }); await flush();
  h.ids.get('cake-scene').emit('webglcontextlost');
  await assert.rejects(pending, { code: 'CONTEXT_LOST' }); assert.equal(signature(h), before); assert.equal(raw(h), null);
});

test('invalid PNG and failed decoration preview never produce a success sheet', async t => {
  const h = await setup(t);
  h.api.snapshot = async () => 'data:,';
  await assert.rejects(h.delivery.exportSheet(), { code: 'INVALID_PREVIEW' });
  h.api.snapshot = async () => { throw Error('Some decorations could not load. Retry the decoration preview before downloading.'); };
  await assert.rejects(h.delivery.exportSheet(), /decorations could not load/); assert.equal(h.downloads.length, 0);
});

test('sheet fonts and image loading have deadlines, including an image error path', async t => {
  const h = await setup(t); const bundle = h.delivery.capture();
  h.document.fonts = { ready: new Promise(() => {}) };
  await assert.rejects(h.window.CakeDesignSheet.create(PNG, bundle, { timeoutMs: 10 }), /did not finish/);
  delete h.document.fonts; h.imageMode = 'error';
  await assert.rejects(h.window.CakeDesignSheet.create(PNG, bundle, { timeoutMs: 50 }), /could not be loaded/);
  h.imageMode = 'stall';
  await assert.rejects(h.window.CakeDesignSheet.create(PNG, bundle, { timeoutMs: 10 }), /did not finish/);
});

test('sheet long labels, 30-character message, 300-character notes and prices stay inside the canvas', async t => {
  const h = await setup(t); apply(h, mixedState(h));
  const bundle = h.delivery.capture(); bundle.prices[0].label = 'LongLabelWithoutSpaces'.repeat(15);
  h.window.CakeDesignSheet.draw({ width: 1200, height: 900 }, bundle);
  const sheet = h.sheets.at(-1);
  assert.ok(sheet.height <= h.window.CakeDesignSheet.MAX_HEIGHT);
  assert.ok(h.drawCalls.every(op => op.y >= 0 && op.y < sheet.height - 10));
  assert.ok(h.drawCalls.every(op => op.align === 'right' ? op.x - op.width >= 80 : op.x + op.width <= 1520.001));
  assert.ok(h.drawCalls.some(op => op.text.includes('20 pieces total')));
  assert.ok(h.drawCalls.some(op => op.text.includes('Nothing has been submitted')));
});

test('an over-budget sheet fails rather than clipping its tail', async t => {
  const h = await setup(t); const bundle = h.delivery.capture();
  bundle.specifications = [['Many', Array.from({ length: 400 }, (_, i) => 'Line ' + i)]];
  assert.throws(() => h.window.CakeDesignSheet.draw({ width: 100, height: 100 }, bundle), /no text or pieces were truncated/);
});

test('HTML sheet escapes private text and retains exact JSON without executable script', async t => {
  const h = await setup(t); h.api.setState({ ...h.api.getState(), notes: '</script><img src=x onerror=x>', message: '<b>Hello</b>' });
  const result = await h.delivery.exportSheet();
  assert.ok(!result.html.includes('<script')); assert.ok(!result.html.includes('<img src=x'));
  assert.match(result.html, /&lt;b&gt;Hello&lt;\/b&gt;/);
  assert.match(result.html, /Content-Security-Policy/);
  assert.equal(h.codec.parse(result.json).privateData.notes, '</script><img src=x onerror=x>');
});

test('failed image UI action releases the busy button and never reports a download', async t => {
  const h = await setup(t); h.api.snapshot = async () => { throw Error('Graphics unavailable'); };
  h.ids.get('cake-snapshot').emit('click'); await flush(); await flush();
  assert.equal(h.ids.get('cake-snapshot').disabled, false);
  assert.match(h.ids.get('cake-tools-status').textContent, /Graphics unavailable/); assert.equal(h.downloads.length, 0);
});

test('failed cart UI action releases the lock and leaves the cart-link success state hidden', async t => {
  const h = await setup(t); h.storage.failWrite = true; h.ids.get('cake-cart-link').hidden = true;
  h.ids.get('cake-add-cart').emit('click'); await flush(); await flush();
  assert.equal(h.ids.get('cake-add-cart').disabled, false); assert.equal(h.ids.get('cake-cart-link').hidden, true);
  assert.match(h.ids.get('cake-tools-status').textContent, /could not be saved/); assert.equal(raw(h), null);
});

test('local cart pointer contains only an ID; reopening does not put notes in a URL', async t => {
  const h = await setup(t); h.api.setState({ ...h.api.getState(), notes: 'PRIVATE-URL-SENTINEL' }); await h.delivery.addToCart();
  const item = h.cart.getItems()[0]; h.api.setState({ ...h.api.getState(), notes: '' });
  h.window.location.hash = '#cart=' + encodeURIComponent(item.id);
  assert.equal(h.delivery.loadCartHash(), true); assert.equal(h.api.getState().notes, 'PRIVATE-URL-SENTINEL');
  assert.ok(!h.window.location.hash.includes('PRIVATE'));
  h.window.location.hash = '#cart=missing'; const before = signature(h);
  assert.equal(h.delivery.loadCartHash(), false); assert.equal(signature(h), before);
});

test('cart UI offers a copy-reopen link, labels legacy items and does not claim an inquiry was sent', async t => {
  const h = await setup(t); await h.delivery.addToCart(); const items = h.cart.getItems();
  h.storage.values.set('ccl-cart', JSON.stringify([...items, { id: 'legacy', type: 'custom', name: 'Old', qty: 3, price: null, details: 'Old summary' }]));
  const ui = mountCartUI(h), rows = ui.selectors.get('.cart-list').children;
  assert.match(rows[0].textContent, /Reopen editable design/); assert.match(rows[1].textContent, /Legacy item/);
  assert.match(ui.selectors.get('.cart-total').textContent, /3 items priced on inquiry/);
  ui.ids.get('inquiry-name').value = 'Student test'; ui.ids.get('inquiry-date').value = '2099-12-25'; ui.ids.get('inquiry-time').value = '15:00';
  ui.ids.get('inquiry-form').emit('submit'); const message = ui.ids.get('inquiry-text').value;
  assert.match(message, /Starting price/); assert.match(message, /per cake/); assert.match(message, /line estimate/);
  assert.match(message, /attach the exact design JSON/); assert.match(message, /Nothing has been sent/);
  assert.equal(ui.selectors.get('.inquiry-result').hidden, false);
  ui.ids.get('inquiry-name').emit('input'); assert.equal(ui.selectors.get('.inquiry-result').hidden, true);
});

test('cart UI storage failure is visible, and an unreadable cart cannot generate an empty success draft', async t => {
  const h = await setup(t); h.storage.values.set('ccl-cart', '{bad'); const ui = mountCartUI(h);
  assert.equal(ui.selectors.get('.cart-storage-status').hidden, false);
  assert.equal(ui.selectors.get('.cart-recovery').hidden, false);
  assert.equal(ui.selectors.get('.cart-empty').hidden, true);
  ui.ids.get('inquiry-form').emit('submit'); assert.equal(ui.selectors.get('.inquiry-result').hidden, true);
  assert.equal(raw(h), '{bad');
});


test('deferred page startup reopens cart only after the authoritative Builder exists', async t => {
  const h = await setup(t); apply(h, mixedState(h)); await h.delivery.addToCart();
  const expected = signature(h), id = h.cart.getItems()[0].id;
  h.api.setState({ ...h.api.getState(), decorations: [], notes: 'Before reopen' });
  h.window.location.hash = '#cart=' + id; h.document.readyState = 'interactive';
  const api = h.window.Builder; delete h.window.Builder;
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const root = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'builder.html'), 'utf8');
  assert.ok(html.indexOf('js/builder-delivery.js') < html.indexOf('js/builder.js?'), 'Exercise actual deferred script order');
  vm.runInContext(fs.readFileSync(path.join(root, 'js/builder-delivery.js'), 'utf8'), h.context);
  assert.notEqual(signature(h), expected);
  h.window.Builder = api; h.document.emit('DOMContentLoaded');
  assert.equal(signature(h), expected);
});
