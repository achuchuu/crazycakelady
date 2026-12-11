/* Workspace 5 integrated Round 1 checks. Real state/catalog/placement/codec code.
 * DOM, WebGL, storage and download boundaries are test doubles, NOT browser QA.
 * The unchanged helpers are shared with the existing project regression suite. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHost, clone } = require('./helpers/builder-state-host.cjs');
const { makeState, plain, root } = require('./helpers/persistence-harness.cjs');
const { createIntegratedHost } = require('./helpers/workspace5-integrated-host.cjs');
const code = name => fs.readFileSync(path.join(root, name), 'utf8');
const isCode = code => error => error?.code === code;
async function integrated(fn) {
  const h = createIntegratedHost();
  try { return await fn(h); } finally { h.close(); }
}
const data = h => plain(h.api.getCommittedState());
const history = h => plain(h.api.getHistoryStatus());

// Unlike the old standalone assertion, Redo now has an existing authoritative handler.
test('WS5: native Redo node binds once to integrated history and follows availability', () => {
  const h = createHost(), undo = h.ids.get('undo-btn'), redo = h.ids.get('redo-btn');
  assert(redo); assert.equal(redo.tagName, 'BUTTON');
  assert.equal(redo.listeners.get('click').size, 1);
  assert.equal(undo.disabled, true); assert.equal(redo.disabled, true);
  const before = clone(h.api.getCommittedState()); h.add('rose', 'qa-rose');
  const after = clone(h.api.getCommittedState());
  assert.equal(undo.disabled, false); assert.equal(redo.disabled, true);
  undo.click(); assert.deepEqual(clone(h.api.getCommittedState()), before);
  assert.equal(redo.disabled, false);
  redo.click(); assert.deepEqual(clone(h.api.getCommittedState()), after);
  assert.equal(redo.disabled, true); assert.match(h.ids.get('tools-status').textContent, /redone/);
});

test('WS5: selection-only changes do not consume Undo or erase the Redo branch', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  h.api.setState({ ...h.api.getState(), notes: 'last authored action' });
  h.ids.get('undo-btn').click(); const expected = history(h), revision = h.api.getRevision();
  for (let i = 0; i < 40; i++) h.api.selectDecoration(i % 2 ? 'a' : 'b');
  assert.deepEqual(history(h), expected); assert.equal(h.api.getRevision(), revision);
  assert.equal(h.ids.get('redo-btn').disabled, false);
  h.ids.get('redo-btn').click(); assert.equal(h.api.getState().notes, 'last authored action');
});

test('WS5: visible Redo cancels a draft before traversing committed history', () => {
  const h = createHost(); h.add('rose', 'a');
  h.api.setState({ ...h.api.getState(), notes: 'redo target' }); h.api.undo();
  const before = data(h), beforeHistory = history(h), rev = h.api.getRevision();
  const token = h.api.beginInteraction({ field: 'notes' });
  h.api.previewTextInteraction(token, 'must not be committed');
  h.ids.get('redo-btn').click();
  assert.equal(h.api.getInteraction(), null); assert.deepEqual(data(h), before);
  assert.deepEqual(history(h), beforeHistory); assert.equal(h.api.getRevision(), rev);
  assert.match(h.ids.get('tools-status').textContent, /cancelled/);
  h.ids.get('redo-btn').click(); assert.equal(h.api.getState().notes, 'redo target');
});

test('WS5: redo shortcuts keep native editing in input, textarea, select and contenteditable', () => {
  const h = createHost(); h.api.setState({ ...h.api.getState(), notes: 'edit' }); h.api.undo();
  const before = history(h);
  for (const tag of ['input', 'textarea', 'select', 'div']) {
    const target = new h.Element(tag); if (tag === 'div') target.isContentEditable = true;
    for (const keys of [{ key: 'Z', metaKey: true, shiftKey: true }, { key: 'y', ctrlKey: true }]) {
      const e = h.document.emit('keydown', { ...keys, target }); assert.equal(e.prevented, undefined);
      assert.deepEqual(history(h), before);
    }
  }
});

for (const [shape, tiers] of [['round', 1], ['square', 3]]) {
  test(`WS5: ${shape}/${tiers} tiers - 20 validator-placed pearls survive exact JSON and history`, () => integrated(h => {
    let s = { ...h.api.getState(), shape, tiers, heightProfile: 'standard', decorations: [], selectedId: null, message: '', notes: 'PRIVATE-QA-20' };
    for (let i = 0; i < 20; i++) {
      const result = h.window.DecorationPlacement.find(s, { type: 'pearls', variant: 'single', id: 'qa-' + i });
      assert(result.piece, result.reason); s.decorations.push(result.piece);
    }
    h.api.setState(s); const expected = data(h), p = h.window.BuilderPersistence;
    for (const piece of expected.decorations) {
      const result = h.window.DecorationPlacement.validate(expected, piece, { exceptId: piece.id });
      assert(result.piece, result.reason);
    }
    const json = p.exportJSON(h.api), price = h.api.getPrice(), depth = history(h).undo;
    h.api.setState({ ...h.api.getState(), notes: 'temporary' });
    const beforeImport = data(h); p.importText(h.api, json);
    assert.deepEqual(data(h), expected); assert.equal(history(h).undo, depth + 2);
    assert.equal(h.api.getPrice(), price); assert.equal(h.api.getLimits().decorations, 20);
    h.ids.get('undo-btn').emit('click'); assert.deepEqual(data(h), beforeImport);
    h.ids.get('redo-btn').emit('click'); assert.deepEqual(data(h), expected);
  }));
}

test('WS5: oversized direct state and imported JSON preserve design, history, revision and price', () => integrated(h => {
  h.api.setState({ ...h.api.getState(), notes: 'keep this' });
  const before = data(h), histories = history(h), revision = h.api.getRevision(), price = h.api.getPrice();
  const s = makeState(h, 21), codec = h.window.BuilderDesignCodec;
  assert.throws(() => h.api.setState(s), isCode('CAPACITY_EXCEEDED'));
  assert.throws(() => h.window.BuilderPersistence.importText(h.api, codec.serialize(codec.capture(s))), isCode('CAPACITY_EXCEEDED'));
  assert.deepEqual(data(h), before); assert.deepEqual(history(h), histories);
  assert.equal(h.api.getRevision(), revision); assert.equal(h.api.getPrice(), price);
  assert.equal(h.api.getDesignCapacity(), 20);
}));

test('WS5: file read rejects edit-then-Undo even when authored values return to their initial values', () => integrated(async h => {
  const p = h.window.BuilderPersistence, before = data(h); let resolveRead;
  const text = p.exportJSON(h.api), bytes = new TextEncoder().encode(text);
  const pending = p.importFile(h.api, { size: bytes.length, arrayBuffer: () => new Promise(resolve => { resolveRead = resolve; }) });
  h.api.setState({ ...h.api.getState(), notes: 'intervening edit' }); h.api.undo();
  assert.deepEqual(data(h), before); const expectedHistory = history(h);
  resolveRead(bytes.buffer); await assert.rejects(pending, isCode('STALE_IMPORT'));
  assert.deepEqual(data(h), before); assert.deepEqual(history(h), expectedHistory);
}));

test('WS5: imports, named saves and share cannot serialize a live text draft', () => integrated(h => {
  const p = h.window.BuilderPersistence, text = p.exportJSON(h.api), before = data(h);
  const token = h.api.beginInteraction({ field: 'notes' }); h.api.previewTextInteraction(token, 'draft');
  for (const fn of [() => p.importText(h.api, text), () => p.capture(h.api), () => p.showShare(h.api)]) {
    assert.throws(fn, isCode('ACTIVE_EDIT'));
  }
  assert.deepEqual(data(h), before); assert.equal(h.api.getInteraction().token, token);
  h.ids.get('redo-btn').emit('click'); assert.equal(h.api.getInteraction(), null);
  assert.deepEqual(data(h), before);
}));

test('WS5: actual share UI excludes notes/query/selection, discloses public cake message', () => integrated(h => {
  const p = h.window.BuilderPersistence, codec = h.window.BuilderDesignCodec;
  h.api.setState({ ...h.api.getState(), notes: 'PRIVATE-QA-NOTES', message: 'PUBLIC-QA-MESSAGE' });
  h.window.location.href = 'https://example.invalid/builder.html?token=PRIVATE-QUERY#old';
  const field = h.ids.get('cake-share-link'); field.select = () => {};
  const result = p.showShare(h.api), shared = codec.decodeHash(new URL(field.value).hash);
  assert.equal(result.kind, 'link'); assert.equal(new URL(field.value).search, '');
  assert.equal(shared.design.message, 'PUBLIC-QA-MESSAGE');
  assert(!Object.hasOwn(shared, 'privateData')); assert(!Object.hasOwn(shared.design, 'selectedId'));
  assert(!codec.serialize(shared).includes('PRIVATE-QA-NOTES'));
  assert(p.exportJSON(h.api).includes('PRIVATE-QA-NOTES'));
  assert.match(h.ids.get('cake-tools-status').textContent, /Cake message text remains public/);
}));

test('WS5: long public links fall back without dropping any of the supported 20 pieces', () => integrated(h => {
  const codec = h.window.BuilderDesignCodec, s = makeState(h, 20);
  const result = codec.share(s, 'https://example.invalid/' + 'long-path/'.repeat(800) + 'builder.html?private=x');
  assert.equal(result.kind, 'file'); assert.equal(result.reason, 'LINK_TOO_LONG');
  const restored = codec.parse(result.text);
  assert.equal(restored.design.decorations.length, 20); assert(!Object.hasOwn(restored, 'privateData'));
  assert.deepEqual(plain(restored), plain(codec.publicDocument(codec.capture(s))));
  assert.equal(h.api.getDesignCapacity(), 20);
}));

test('WS5: real Save handler reports storage quota failure without success or changing the design', () => integrated(h => {
  const before = data(h), histories = history(h); h.storage.failWrite = true;
  h.ids.get('design-name').value = 'QA failure';
  assert.equal(h.window.BuilderWorkspace.save(), false);
  assert.match(h.ids.get('tools-status').textContent, /storage is full/i);
  assert.doesNotMatch(h.ids.get('tools-status').textContent, /Design saved/);
  assert.deepEqual(data(h), before); assert.deepEqual(history(h), histories); assert.equal(h.storage.length, 0);
}));

test('WS5: dynamic import rejection reports actionable feedback and retains state', () => integrated(async h => {
  // Mount actual file-action handlers on a minimal host, not a native file chooser.
  const p = h.window.BuilderPersistence, parent = h.document.createElement('div');
  h.ids.get('cake-snapshot').parentElement = parent;
  assert(p.mountFileTools(h.api));
  const input = parent.children.find(node => node.id === 'cake-import-json-file');
  const bytes = new TextEncoder().encode('{"duplicate":1,"duplicate":2}');
  input.files = [{ size: bytes.length, arrayBuffer: async () => bytes.buffer }]; input.value = 'bad.json';
  const before = data(h), histories = history(h);
  for (const fn of input.listeners.get('change')) await fn({ target: input });
  assert.match(h.ids.get('cake-tools-status').textContent, /existing design was not replaced/);
  assert.deepEqual(data(h), before); assert.deepEqual(history(h), histories); assert.equal(input.value, '');
}));

test('WS5: production script order, native history semantics and 20-piece policy are retained', () => {
  const html = code('builder.html');
  const scripts = [...html.matchAll(/<script\s+src="([^"?]+)/g)].map(m => m[1]);
  for (const [a, b] of [['js/ccl-design-json.js','js/builder-design-codec.js'], ['js/builder-design-codec.js','js/builder-persistence.js'], ['js/builder-persistence.js','js/builder-customization.js'], ['js/builder.js','js/builder-workspace.js']]) {
    assert(scripts.includes(a) && scripts.indexOf(a) < scripts.indexOf(b), `${a} before ${b}`);
  }
  assert.match(html, /id="redo-btn"[^>]*aria-keyshortcuts="Control\+Shift\+z Meta\+Shift\+z Control\+y"[^>]*disabled/);
  assert.match(html, /Undo or Redo cancels that edit first/);
  assert.match(code('css/builder-studio.css'), /#cake-history-actions\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(code('js/builder.js'), /const MAX_DECORATIONS = 20;/);
});
