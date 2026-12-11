/* Native Node tests against the real catalogs, actual Builder hooks and existing GL/DOM host.
 * Larger counts are serialization-only. Run with the reviewed owner hook patches applied.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { mount, makeState, plain, MemoryStorage, root } = require('./helpers/persistence-harness.cjs');
const rejectsCode = code => error => error?.code === code;
const authored = state => { const result = plain(state); delete result.selectedId; return result; };
async function using(fn, options) { const h = await mount(options); try { return await fn(h); } finally { h.builderViewer.dispose(); } }

for (const count of [0, 20, 50, 100, 200]) {
  test(`canonical exact real-schema transport round trip: ${count} pieces`, () => using(h => {
    const codec = h.window.BuilderDesignCodec;
    const input = makeState(h, count), before = JSON.stringify(input);
    const doc = codec.capture(input), text = codec.serialize(doc);
    const restored = codec.toState(codec.parse(text));
    assert.deepEqual(authored(restored), authored(input));
    assert.equal(restored.selectedId, null);
    assert.equal(codec.serialize(codec.parse(text)), text);
    assert.equal(JSON.stringify(input), before);
    assert.equal(h.api.getDesignCapacity(), 20);
    assert.equal(h.api.getState().decorations.length, 0);
  }));
}
test('actual current-capacity JSON application is exact, emits once and preserves prices/camera', () => using(h => {
  const p = h.window.BuilderPersistence, codec = h.window.BuilderDesignCodec;
  const doc = codec.capture(makeState(h, 20));
  h.api.applyDesign(doc);
  const before = authored(h.api.getState()), pricing = plain(h.api.getPriceInfo()), rows = plain(h.api.getPriceBreakdown());
  const camera = JSON.stringify(h.builderViewer.getView());
  h.api.setState({ ...h.api.getState(), notes: 'temporary edit' });
  const count = h.events.length;
  p.importText(h.api, codec.serialize(doc));
  assert.deepEqual(authored(h.api.getState()), before);
  assert.deepEqual(plain(h.api.getPriceInfo()), pricing);
  assert.deepEqual(plain(h.api.getPriceBreakdown()), rows);
  assert.equal(JSON.stringify(h.builderViewer.getView()), camera);
  assert.equal(h.events.length, count + 1);
  p.importText(h.api, codec.serialize(doc));
  assert.equal(h.events.length, count + 1); // Identical restore is a no-op.
}));
test('all 57 actual registry entries and all 101 variants retain IDs, attachments and requested transforms', () => using(h => {
  const registry = h.window.DecorationCatalog, codec = h.window.BuilderDesignCodec;
  assert.equal(registry.entries.length, 57);
  assert.equal(registry.entries.reduce((n, entry) => n + Object.keys(entry.variants).length, 0), 101);
  const input = makeState(h, 101), roundTrip = codec.toState(codec.parse(codec.serialize(codec.capture(input))));
  assert.deepEqual(authored(roundTrip), authored(input));
  for (const entry of registry.entries) for (const variant of Object.values(entry.variants)) {
    assert(fs.existsSync(path.join(root, variant.glb)), variant.glb);
    assert(fs.existsSync(path.join(root, variant.mesh)), variant.mesh);
    assert(fs.existsSync(path.join(root, variant.metadata)), variant.metadata);
  }
}));
test('ten serialization generations retain exact authored state', () => using(h => {
  const codec = h.window.BuilderDesignCodec, expected = codec.capture(makeState(h, 200));
  let current = expected;
  for (let i = 0; i < 10; i++) current = codec.parse(codec.serialize(current));
  assert.deepEqual(plain(current), plain(expected));
}));
test('21-piece setState rejects before changing current state, events or pricing', () => using(h => {
  const before = JSON.stringify(h.api.getState()), price = h.api.getPrice(), events = h.events.length;
  assert.throws(() => h.api.setState(makeState(h, 21)), rejectsCode('CAPACITY_EXCEEDED'));
  assert.equal(JSON.stringify(h.api.getState()), before); assert.equal(h.api.getPrice(), price);
  assert.equal(h.events.length, events); assert.equal(h.api.getDesignCapacity(), 20);
}));
for (const count of [21, 50, 100, 200]) {
  test(`valid ${count}-piece transport file is refused by the unchanged 20-piece production gate`, () => using(h => {
    const p = h.window.BuilderPersistence, codec = h.window.BuilderDesignCodec;
    const text = codec.serialize(codec.capture(makeState(h, count))), before = JSON.stringify(h.api.getState());
    assert.throws(() => p.importText(h.api, text), rejectsCode('CAPACITY_EXCEEDED'));
    assert.equal(JSON.stringify(h.api.getState()), before); assert.equal(h.events.length, 0);
  }));
}
test('201-piece transport is rejected, never sliced', () => using(h => {
  const s = makeState(h, 201);
  assert.throws(() => h.window.BuilderDesignCodec.capture(s), rejectsCode('CAPACITY_EXCEEDED'));
  assert.equal(s.decorations.length, 201);
}));
const invalidEdits = [
  ['duplicate IDs', d => { d.design.decorations[1].id = d.design.decorations[0].id; }, 'INVALID_ID'],
  ['unknown asset', d => { d.design.decorations[0].type = 'not-an-asset'; }, 'UNKNOWN_ASSET'],
  ['unknown variant', d => { d.design.decorations[0].variant = 'not-a-variant'; }, 'UNKNOWN_VARIANT'],
  ['invalid scale', d => { d.design.decorations[0].scale = 1000; }, 'INVALID_VALUE'],
  ['invalid coordinate', d => { d.design.decorations[0].x = 101; }, 'INVALID_VALUE'],
  ['invalid rotation', d => { d.design.decorations[0].rotation = 1.5; }, 'INVALID_VALUE'],
  ['invalid tilt', d => { d.design.decorations[0].tilt = 300; }, 'INVALID_VALUE'],
  ['bad tier reference', d => { d.design.decorations[0].tier = 6; }, 'INVALID_VALUE'],
  ['unsupported surface', d => { d.design.decorations[0].surface = 'board'; }, 'UNSUPPORTED_VALUE'],
  ['invalid side coordinate', d => { d.design.decorations[0].u = 1; }, 'INVALID_VALUE'],
  ['unknown finish', d => { d.design.frosting = 'not-supported'; }, 'UNSUPPORTED_VALUE'],
  ['unknown filling', d => { d.design.filling = 'not-on-menu'; }, 'UNKNOWN_FILLING'],
  ['oversized message', d => { d.design.message = 'x'.repeat(31); }, 'INVALID_VALUE'],
  ['oversized notes', d => { d.privateData.notes = 'x'.repeat(301); }, 'INVALID_VALUE'],
  ['unknown root field', d => { d.design.customerNotes = 'private'; }, 'UNSUPPORTED_FIELD'],
  ['unimplemented groups', d => { d.design.groups = []; }, 'UNSUPPORTED_FIELD'],
  ['unimplemented message placement', d => { d.design.messagePlacement = { x: 50, y: 50 }; }, 'UNSUPPORTED_FIELD'],
  ['future version', d => { d.version = 2; }, 'UNSUPPORTED_VERSION'],
  ['future schema', d => { d.schema.version = 2; }, 'UNSUPPORTED_SCHEMA']
];
for (const [label, change, code] of invalidEdits) {
  test(`failed import (${label}) leaves actual Builder/history/price unchanged`, () => using(h => {
    const p = h.window.BuilderPersistence, codec = h.window.BuilderDesignCodec;
    const d = plain(codec.capture(makeState(h, 20))); change(d);
    const before = JSON.stringify(h.api.getState()), price = h.api.getPrice(), events = h.events.length;
    const undoDisabled = h.ids.get('undo-btn').disabled;
    assert.throws(() => p.importText(h.api, JSON.stringify(d)), rejectsCode(code));
    assert.equal(JSON.stringify(h.api.getState()), before); assert.equal(h.api.getPrice(), price);
    assert.equal(h.events.length, events); assert.equal(h.ids.get('undo-btn').disabled, undoDisabled);
  }, { workspace: true }));
}
test('synchronous renderer failure rolls back design and does not dispatch a history event', () => using(h => {
  const original = h.builderViewer.update.bind(h.builderViewer), before = JSON.stringify(h.api.getState());
  const eventCount = h.events.length, price = h.api.getPrice(); let first = true;
  h.builderViewer.update = (...args) => { if (first) { first = false; throw Error('injected render failure'); } return original(...args); };
  assert.throws(() => h.api.applyDesign(h.window.BuilderDesignCodec.capture(makeState(h, 3))), /injected render failure/);
  assert.equal(JSON.stringify(h.api.getState()), before); assert.equal(h.events.length, eventCount);
  assert.equal(h.api.getPrice(), price);
}));
test('private notes excluded from compact shares and public file fallback; local files keep them', () => using(h => {
  const codec = h.window.BuilderDesignCodec, s = makeState(h, 3);
  const link = codec.share(s, 'https://example.test/builder.html?private=do-not-publish#old');
  assert.equal(link.kind, 'link'); assert.equal(new URL(link.url).search, '');
  const publicDoc = codec.decodeHash(link.hash);
  assert(!Object.hasOwn(publicDoc, 'privateData'));
  assert(!codec.serialize(publicDoc).includes('PRIVATE-NOTES-SENTINEL'));
  assert.deepEqual(plain(publicDoc.design), plain(codec.capture(s).design));
  assert(codec.serialize(codec.capture(s)).includes('PRIVATE-NOTES-SENTINEL'));
  const large = makeState(h, 200), fallback = codec.share(large, 'https://example.test/builder.html');
  assert.equal(fallback.kind, 'file'); assert.equal(fallback.reason, 'LINK_TOO_LONG');
  assert.equal(codec.parse(fallback.text).design.decorations.length, 200);
  assert.deepEqual(plain(codec.parse(fallback.text)), plain(codec.publicDocument(codec.capture(large))));
  assert(!fallback.text.includes('PRIVATE-NOTES-SENTINEL'));
  assert.equal(codec.share(s, 'file:///builder.html').kind, 'file');
}));
test('new full-URL boundary accepts exactly the limit and offers a file one character over', () => using(h => {
  const codec = h.window.BuilderDesignCodec, state = makeState(h, 1), hash = codec.compactHash(codec.capture(state));
  const host = 'https://example.test/', room = codec.MAX_LINK_CHARACTERS - host.length - hash.length;
  assert(room > 0);
  const exact = codec.share(state, host + 'x'.repeat(room));
  assert.equal(exact.kind, 'link'); assert.equal(exact.url.length, codec.MAX_LINK_CHARACTERS);
  assert.deepEqual(plain(codec.decodeHash(new URL(exact.url).hash).design), plain(codec.capture(state).design));
  const over = codec.share(state, host + 'x'.repeat(room + 1));
  assert.equal(over.kind, 'file'); assert.equal(over.characters, codec.MAX_LINK_CHARACTERS + 1);
}));
test('compact tuples preserve absent tier, top-following semantics, precision, tint and side coordinates', () => using(h => {
  const codec = h.window.BuilderDesignCodec, state = makeState(h, 3);
  delete state.decorations[1].tier;
  const expected = codec.publicDocument(codec.capture(state));
  assert.deepEqual(plain(codec.decodeHash(codec.compactHash(expected))), plain(expected));
  assert(!Object.hasOwn(codec.decodeHash(codec.compactHash(expected)).design.decorations[1], 'tier'));
}));
for (const version of [1, 2, 3]) {
  test(`legacy v${version} link uses actual alias/default rules and excludes notes`, () => using(h => {
    const codec = h.window.BuilderDesignCodec;
    const state = { shape: 'round', tiers: 2, weight: '1kg', filling: 'chocolate', color: '#ABC',
      decorations: [{ id: 'stable-old-flower', type: 'flower', x: 50, y: 50 },
        { id: 'stable-old-candle', type: 'candle', x: 60, y: 50 }],
      message: 'Hello', notes: 'SECRET-LEGACY', selectedId: 'stable-old-flower', tierColors: ['#abc', null, null] };
    const normalized = h.api.normalizeDesign(state);
    const hash = '#design=' + encodeURIComponent(JSON.stringify({ v: version, state }));
    const doc = codec.decodeHash(hash, { normalize: h.api.normalizeDesign });
    assert.deepEqual(plain(doc.design), plain(codec.capture(normalized).design));
    assert.equal(doc.design.decorations[0].id, 'stable-old-flower'); assert.equal(doc.design.decorations[0].type, 'rose');
    assert.equal(doc.design.decorations[1].variant, 'lit'); assert.equal(doc.design.edibility, 'unspecified');
    assert.equal(doc.design.messageStyle, 'plaque'); assert(!Object.hasOwn(doc, 'privateData'));
    const before = JSON.stringify(h.api.getState()); codec.decodeHash(hash, { normalize: h.api.normalizeDesign });
    assert.equal(JSON.stringify(h.api.getState()), before);
  }));
}
test('all documented legacy asset aliases and pearl retain identity and current baseline meaning', () => using(h => {
  const codec = h.window.BuilderDesignCodec;
  const raw = { shape: 'square', tiers: 1, weight: '1kg', filling: 'chocolate', color: '#ABC',
    decorations: ['flower', 'star-topper', 'heart-topper', 'happy-birthday-topper', 'candle', 'pearl'].map((type, i) => ({ id: 'old-' + i, type, x: 50, y: 50 })),
    message: '', notes: 'private old notes' };
  const doc = codec.migrateLegacy(raw, { normalize: h.api.normalizeDesign });
  assert.deepEqual(authored(codec.toState(doc)), authored(h.api.normalizeDesign(raw)));
  assert.deepEqual(Array.from(doc.design.decorations, p => p.type), ['rose', 'star_topper', 'heart_topper', 'birthday_topper', 'candle', 'pearl']);
}));
test('legacy encoder/decoder share the same 14,000-character hash limit', () => using(h => {
  const codec = h.window.BuilderDesignCodec, state = makeState(h, 20);
  state.decorations.forEach((p, i) => { p.id = 'id-' + i + '-' + '\u00e9'.repeat(70); });
  state.selectedId = null;
  const raw = '#design=' + encodeURIComponent(JSON.stringify({ v: 3, state: { ...state, notes: '', selectedId: null } }));
  assert(raw.length > codec.LEGACY_HASH_CHARACTERS);
  assert.throws(() => codec.legacyHash(state), rejectsCode('LINK_TOO_LONG'));
  assert.throws(() => codec.decodeHash(raw, { normalize: h.api.normalizeDesign }), rejectsCode('LINK_TOO_LONG'));
  assert.throws(() => h.window.BuilderCustomization.encode(state), rejectsCode('LINK_TOO_LONG'));
}));
test('malformed share tokens and unsupported versions do not change Builder', () => using(h => {
  const p = h.window.BuilderPersistence, before = JSON.stringify(h.api.getState());
  for (const hash of ['#design=%bad', '#design=c5.YQ', '#design=c4.A', '#design=c4.YQ==',
    '#design=' + encodeURIComponent(JSON.stringify({ v: 999, state: {} }))]) {
    assert.throws(() => p.applyHash(h.api, hash)); assert.equal(JSON.stringify(h.api.getState()), before);
  }
}));

test('new named saves restore full design/notes without touching legacy or cart storage', () => using(h => {
  const codec = h.window.BuilderDesignCodec, p = h.window.BuilderPersistence, expected = codec.capture(makeState(h, 20));
  h.storage.setItem('ccl-cart', 'unrelated-cart-sentinel');
  const old = { id: 'saved-old', name: 'Old design', savedAt: '2026-01-01T00:00:00.000Z', state: h.api.getState() };
  h.storage.setItem('ccl-saved-designs', JSON.stringify([old])); const legacyBytes = h.storage.getItem('ccl-saved-designs');
  const item = p.getStore().save('Current design', expected);
  assert.equal(p.getStore().list().length, 2);
  p.restore(h.api, item.id);
  assert.deepEqual(authored(h.api.getState()), authored(codec.toState(expected)));
  assert.equal(h.storage.getItem('ccl-saved-designs'), legacyBytes);
  assert.equal(h.storage.getItem('ccl-cart'), 'unrelated-cart-sentinel');
  p.restore(h.api, old.id);
  assert.deepEqual(authored(h.api.getState()), authored(old.state));
  p.getStore().remove(item.id); assert.equal(p.getStore().list().length, 1);
}));
test('legacy named saves retain their IDs, names, private notes and raw storage bytes on read/load', () => using(h => {
  const p = h.window.BuilderPersistence;
  const raw = [{ id: 'legacy-1', name: 'First', savedAt: '2025-01-01T00:00:00.000Z', state: {
    shape: 'round', tiers: 1, weight: '2kg', filling: 'ube', color: '#FFF', message: 'Old', notes: 'Old private note',
    decorations: [{ id: 'original-id', type: 'flower', x: 50, y: 50 }] } }];
  const bytes = JSON.stringify(raw); h.storage.setItem('ccl-saved-designs', bytes);
  const item = p.getStore().list()[0]; assert.equal(item.id, raw[0].id); assert.equal(item.name, raw[0].name);
  p.restore(h.api, item.id); assert.equal(h.api.getState().decorations[0].id, 'original-id');
  assert.equal(h.api.getState().notes, 'Old private note'); assert.equal(h.storage.getItem('ccl-saved-designs'), bytes);
}));
test('save limit, quota, unavailable storage, invalid names and corrupt records fail without erasure', () => using(h => {
  const p = h.window.BuilderPersistence, store = p.getStore(), doc = p.capture(h.api);
  assert.throws(() => store.save('', doc), rejectsCode('INVALID_NAME'));
  assert.throws(() => store.save('x'.repeat(61), doc), rejectsCode('INVALID_NAME'));
  const first = store.save('First', doc), bytes = h.storage.getItem(p.SAVE_PREFIX + first.id);
  h.storage.failWrite = true;
  assert.throws(() => store.save('Second', doc), rejectsCode('STORAGE_FULL'));
  assert.equal(h.storage.getItem(p.SAVE_PREFIX + first.id), bytes);
  h.storage.failWrite = false;
  for (let i = 1; i < 10; i++) store.save('Design ' + i, doc);
  assert.throws(() => store.save('Eleventh', doc), rejectsCode('SAVE_LIMIT')); assert.equal(store.list().length, 10);
  h.storage.setItem('ccl-saved-designs', '{broken'); const before = [...h.storage.values];
  assert.throws(() => store.save('Never erase', doc)); assert.deepEqual([...h.storage.values], before);
  h.storage.failRead = true; assert.throws(() => store.list(), rejectsCode('STORAGE_UNAVAILABLE'));
}));
test('separate new-save keys preserve independent designs; corrupt new record is not overwritten', () => using(h => {
  const p = h.window.BuilderPersistence, store = p.getStore(), codec = h.window.BuilderDesignCodec;
  const a = codec.capture(makeState(h, 1)), b = codec.capture(makeState(h, 2));
  const first = store.save('Same display name', a), second = store.save('Same display name', b);
  assert.notEqual(first.id, second.id); assert.deepEqual(plain(store.load(first.id)), plain(a));
  assert.deepEqual(plain(store.load(second.id)), plain(b));
  h.storage.setItem(p.SAVE_PREFIX + second.id, '{broken');
  assert.throws(() => store.load(second.id)); assert.throws(() => store.save('Third', a));
  assert.equal(h.storage.getItem(p.SAVE_PREFIX + second.id), '{broken');
}));
test('workspace Save/Load UI hooks use the canonical store without rebinding undo or duplicate', () => using(h => {
  const s = makeState(h, 3), p = h.window.BuilderPersistence;
  h.api.applyDesign(h.window.BuilderDesignCodec.capture(s));
  h.ids.get('design-name').value = '<b>Birthday</b>';
  assert.equal(h.window.BuilderWorkspace.save(), true);
  assert.equal(p.getStore().list()[0].name, '<b>Birthday</b>');
  h.api.setState({ ...h.api.getState(), notes: 'Changed' });
  h.ids.get('saved-list').children[0].children[1].emit('click');
  assert.equal(h.api.getState().notes, s.notes);
  assert.equal(h.window.BuilderWorkspace.undo(), true); assert.equal(h.api.getState().notes, 'Changed');
}, { workspace: true }));

test('native Blob JSON import restores exactly and invalid/oversized input never applies', () => using(async h => {
  const codec = h.window.BuilderDesignCodec, p = h.window.BuilderPersistence, source = codec.capture(makeState(h, 20));
  await p.importFile(h.api, new Blob([codec.serialize(source)]));
  assert.deepEqual(authored(h.api.getState()), authored(codec.toState(source)));
  const before = JSON.stringify(h.api.getState());
  await assert.rejects(() => p.importFile(h.api, new Blob([Uint8Array.of(255)])), rejectsCode('INVALID_UTF8'));
  let read = false;
  await assert.rejects(() => p.importFile(h.api, { size: 3 * 1024 * 1024, arrayBuffer() { read = true; } }), rejectsCode('TOO_LARGE'));
  assert.equal(read, false); assert.equal(JSON.stringify(h.api.getState()), before);
}));
test('async file reading does not overwrite newer design edits', () => using(async h => {
  const p = h.window.BuilderPersistence, codec = h.window.BuilderDesignCodec;
  const blob = new Blob([codec.serialize(codec.capture(makeState(h, 20)))]);
  const file = { size: blob.size, async arrayBuffer() {
    h.api.setState({ ...h.api.getState(), notes: 'New edit during read' }); return blob.arrayBuffer();
  } };
  await assert.rejects(() => p.importFile(h.api, file), rejectsCode('STALE_IMPORT'));
  assert.equal(h.api.getState().notes, 'New edit during read'); assert.equal(h.api.getState().decorations.length, 0);
}));
test('import detects edits without overwriting a draft or retracting history', () => using(async h => {
  const api = h.api, p = h.window.BuilderPersistence, codec = h.window.BuilderDesignCodec;
  const doc = codec.capture(makeState(h, 3));
  const text = codec.serialize(doc), blob = new Blob([text]);
  const file = { size: blob.size, async arrayBuffer() {
    api.setState({ ...api.getState(), notes: 'Changed during reading' });
    api.undo();
    return blob.arrayBuffer();
  } };
  await assert.rejects(() => p.importFile(api, file), rejectsCode('STALE_IMPORT'));
  assert.equal(api.getState().notes, '');
  assert.equal(api.getHistoryStatus().canRedo, true);

  const token = api.beginInteraction({ field: 'notes' });
  api.previewTextInteraction(token, 'Uncommitted note');
  assert.throws(() => p.exportJSON(api), rejectsCode('ACTIVE_EDIT'));
  assert.throws(() => p.importText(api, text), rejectsCode('ACTIVE_EDIT'));
  assert.equal(api.getInteraction().token, token);
  assert.equal(api.getPresentationState().notes, 'Uncommitted note');
  assert.equal(api.getCommittedState().notes, '');
}));
test('selection-only changes while reading a file do not cause a false stale-design rejection', () => using(async h => {
  const p = h.window.BuilderPersistence, codec = h.window.BuilderDesignCodec;
  h.api.applyDesign(codec.capture(makeState(h, 2)));
  const blob = new Blob([codec.serialize(codec.capture(makeState(h, 3)))]);
  const file = { size: blob.size, async arrayBuffer() {
    h.api.setState({ ...h.api.getState(), selectedId: h.api.getState().decorations[0].id }); return blob.arrayBuffer();
  } };
  await p.importFile(h.api, file); assert.equal(h.api.getState().decorations.length, 3);
}));

test('strict JSON rejects duplicates, pollution, nonfinite numbers and oversized/deep data', () => using(h => {
  const json = h.window.CCLDesignJSON;
  for (const text of ['{"a":1,"a":2}', '{"a":1,"\\u0061":2}', '{"__proto__":{}}', '{"constructor":{}}',
    '[1,]', '{"a":1,}', '01', '1e999', '9007199254740993', '1e-999', '"\\x00"']) assert.throws(() => json.parse(text));
  assert.throws(() => json.parse(' '.repeat(2 * 1024 * 1024 + 1)), rejectsCode('TOO_LARGE'));
  assert.throws(() => json.parse('['.repeat(50) + '0' + ']'.repeat(50)), rejectsCode('TOO_DEEP'));
  assert.equal({}.polluted, undefined);
}));
test('serializer rejects hidden/getter/non-JSON/cyclic values without executing getters', () => using(h => {
  const json = h.window.CCLDesignJSON; let called = false;
  const accessor = Object.defineProperty({}, 'a', { enumerable: true, get() { called = true; return 1; } });
  const cyclic = {}; cyclic.self = cyclic;
  for (const value of [undefined, NaN, Infinity, 1n, new Date(), new Map(), new Uint8Array(3), [undefined], new Array(3), accessor, cyclic])
    assert.throws(() => json.stringify(value));
  assert.equal(called, false);
  assert(Object.is(json.parse(json.stringify(-0)), -0));
}));

test('legacy links above the new-link budget but within 14,000 characters remain readable', () => using(h => {
  const codec = h.window.BuilderDesignCodec, state = makeState(h, 20);
  state.decorations.forEach((p, i) => { p.id = 'old-' + i + '-' + 'X'.repeat(70); });
  state.selectedId = null;
  const hash = codec.legacyHash(state);
  assert(hash.length > codec.MAX_LINK_CHARACTERS && hash.length <= codec.LEGACY_HASH_CHARACTERS);
  const doc = codec.decodeHash(hash, { normalize: h.api.normalizeDesign });
  assert.equal(doc.design.decorations.length, 20);
  assert(!Object.hasOwn(doc, 'privateData'));
}));

test('public compact encoder refuses output that the compact decoder cannot read', () => using(h => {
  const codec = h.window.BuilderDesignCodec, doc = codec.capture(makeState(h, 200));
  assert.throws(() => codec.compactHash(doc), rejectsCode('LINK_TOO_LONG'));
  const alternative = codec.share(codec.toState(doc), 'https://example.test/builder.html');
  assert.equal(alternative.kind, 'file');
  assert.equal(codec.parse(alternative.text).design.decorations.length, 200);
}));
test('corrupt storage is shown as unreadable, not falsely as an empty save list', () => using(h => {
  h.storage.setItem('ccl-saved-designs', '{broken');
  h.window.emit('storage', { key: 'ccl-saved-designs' });
  assert.match(h.ids.get('saved-list').textContent, /could not be read/);
  assert.doesNotMatch(h.ids.get('saved-list').textContent, /No saved designs/);
  assert.equal(h.storage.getItem('ccl-saved-designs'), '{broken');
}, { workspace: true }));

test('unsupported covered top anchors are rejected rather than silently repositioned', () => using(h => {
  const codec = h.window.BuilderDesignCodec, doc = plain(codec.capture(makeState(h, 3)));
  doc.design.decorations[1].x = 50; doc.design.decorations[1].y = 50;
  const before = JSON.stringify(h.api.getState());
  assert.throws(() => h.api.applyDesign(doc), rejectsCode('INVALID_ATTACHMENT'));
  assert.equal(JSON.stringify(h.api.getState()), before);
}));
test('bounded JSON agrees with native JSON on 1,000 deterministic supported value trees', () => using(h => {
  const json = h.window.CCLDesignJSON; let seed = 4817;
  function next(n) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; }
  function value(depth) {
    const choice = next(depth ? 6 : 4);
    if (choice === 0) return null;
    if (choice === 1) return Boolean(next(2));
    if (choice === 2) return (next(2000000) - 1000000) / 137;
    if (choice === 3) return ['plain', '\u00e9', '\ud83c\udf82', '\ud800', 'line\nquote"\\'][next(5)];
    if (choice === 4) return Array.from({ length: next(5) }, () => value(depth - 1));
    return Object.fromEntries(Array.from({ length: next(5) }, (_, i) => ['k' + i, value(depth - 1)]));
  }
  for (let i = 0; i < 1000; i++) {
    const input = value(4);
    assert.deepEqual(plain(json.parse(JSON.stringify(input))), plain(input));
    assert.deepEqual(plain(json.parse(json.stringify(input))), plain(input));
  }
}));
test('legacy lists above the creation limit are retained in full instead of sliced', () => using(h => {
  const rows = Array.from({ length: 11 }, (_, i) => ({ id: 'old-' + i, name: 'Old ' + i,
    savedAt: '2026-01-01T00:00:00.000Z', state: h.api.getState() }));
  const raw = JSON.stringify(rows); h.storage.setItem('ccl-saved-designs', raw);
  const store = h.window.BuilderPersistence.getStore();
  assert.equal(store.list().length, 11);
  assert.throws(() => store.save('Extra', h.window.BuilderPersistence.capture(h.api)), rejectsCode('SAVE_LIMIT'));
  assert.equal(h.storage.getItem('ccl-saved-designs'), raw);
}));

test('serializer rejects inherited custom-prototype data instead of silently losing it', () => using(h => {
  const json = h.window.CCLDesignJSON;
  const custom = Object.assign(Object.create(null), { inheritedNotes: 'must not vanish' });
  const value = Object.create(custom); value.present = 1;
  assert.throws(() => json.stringify(value), rejectsCode('NON_JSON_OBJECT'));
  const plainNullRoot = Object.assign(Object.create(null), { present: 1 });
  assert.equal(json.stringify(plainNullRoot), '{"present":1}');
  assert.equal(json.stringify({ present: 1 }), '{"present":1}'); // Different JS realm.
}));
