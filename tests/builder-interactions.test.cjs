/* Real state/UI/placement modules in a focused instrumented DOM host. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHost, clone } = require('./helpers/builder-state-host.cjs');

test('CCL-09: selection does not take the place of the last design action in undo', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  h.api.setState({ ...h.api.getState(), selectedId: 'a' });
  assert.equal(h.window.BuilderWorkspace.undo(), true);
  assert.deepEqual(Array.from(h.api.getState().decorations, piece => piece.id), ['a']);
});

test('CCL-08: selection and single-object edits retain unrelated rows and markers', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  const list = h.ids.get('cake-decoration-list'), markers = h.ids.get('cake-decoration-handles');
  const rows = [...list.children], handles = [...markers.children];
  h.api.setState({ ...h.api.getState(), selectedId: 'a' });
  h.api.setState({ ...h.api.getState(), decorations: h.api.getState().decorations.map(piece =>
    piece.id === 'a' ? { ...piece, tint: '#AABBCC' } : piece) });
  assert.equal(list.children[1], rows[1]);
  assert.equal(markers.children[1], handles[1]);
});

const designEvents = h => h.events.filter(event => event.type === 'builder:change' && event.detail.designChanged);
const snapshot = h => clone(h.api.getCommittedState());
const selected = h => h.api.getState().decorations.find(piece => piece.id === h.api.getState().selectedId);
function preview(h, token, patch, id = h.api.getState().selectedId) {
  const result = h.api.previewInteraction(token, [{ id, ...patch }]);
  assert.equal(result.ok, true, result.reason);
  return result;
}

test('canonical state excludes selection and drafts; legacy snapshots and getters are independent copies', () => {
  const h = createHost(); h.add();
  const before = snapshot(h), legacy = h.api.getState();
  assert.ok(!('selectedId' in before));
  assert.equal(legacy.selectedId, 'piece-1');
  legacy.decorations[0].scale = 100; legacy.tierColors[0] = '#000000';
  assert.deepEqual(snapshot(h), before);
  const token = h.api.beginInteraction(); preview(h, token, { rotation: 21 });
  assert.deepEqual(snapshot(h), before);
  assert.equal(h.api.getState().decorations[0].rotation, before.decorations[0].rotation);
  const presented = h.api.getPresentationState(); assert.equal(presented.decorations[0].rotation, 21);
  presented.decorations[0].rotation = 99;
  assert.equal(h.api.getPresentationState().decorations[0].rotation, 21);
  h.api.cancelInteraction(token);
});

test('40 selection changes preserve history, renderer, review, estimate, slice and unrelated controls', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  const history = clone(h.api.getHistoryStatus()), revision = h.api.getRevision();
  const updateCount = h.renderer.updates.length, slice = h.drawing.clears;
  const watched = ['cake-decoration-list', 'cake-decoration-handles', 'cake-price-breakdown', 'cake-design-review', 'cake-flower-variant'];
  const counters = watched.map(id => h.ids.get(id).replacements);
  const first = h.ids.get('cake-decoration-list').children[0]; first.focus();
  for (let i = 0; i < 40; i++) h.api.selectDecoration(i % 2 ? 'a' : 'b');
  assert.deepEqual(clone(h.api.getHistoryStatus()), history);
  assert.equal(h.api.getRevision(), revision);
  assert.equal(h.renderer.updates.length, updateCount);
  assert.equal(h.drawing.clears, slice);
  assert.deepEqual(watched.map(id => h.ids.get(id).replacements), counters);
  assert.equal(h.document.activeElement, first);
});

test('a continuous transform previews many samples but commits one design event and one undo entry', () => {
  const h = createHost(); h.add();
  const before = snapshot(h), depth = h.api.getHistoryStatus().undo, count = designEvents(h).length;
  const review = h.ids.get('cake-design-review').replacements, estimate = h.ids.get('cake-price-breakdown').replacements;
  const token = h.api.beginInteraction();
  for (let rotation = 1; rotation <= 30; rotation++) preview(h, token, { rotation });
  assert.deepEqual(snapshot(h), before);
  assert.equal(h.api.getHistoryStatus().undo, depth);
  assert.equal(designEvents(h).length, count);
  assert.equal(h.ids.get('cake-design-review').replacements, review);
  assert.equal(h.ids.get('cake-price-breakdown').replacements, estimate);
  assert.deepEqual(clone(h.api.commitInteraction(token)), { ok: true, changed: true, revision: h.api.getRevision() });
  assert.equal(selected(h).rotation, 30);
  assert.equal(h.api.getHistoryStatus().undo, depth + 1);
  assert.equal(designEvents(h).length, count + 1);
  assert.equal(h.ids.get('cake-price-breakdown').replacements, estimate);
});

test('cancel restores exact presentation without changing committed data, revision, price, history or camera', () => {
  const h = createHost(); h.add();
  h.renderer.rotateYaw(.7); h.renderer.adjustZoom(.2);
  const before = snapshot(h), view = h.renderer.getView(), history = clone(h.api.getHistoryStatus());
  const revision = h.api.getRevision(), price = h.api.getPrice(), count = designEvents(h).length;
  const token = h.api.beginInteraction(); preview(h, token, { rotation: 37, scale: .8 });
  assert.equal(h.api.cancelInteraction(token), true);
  assert.equal(h.api.cancelInteraction(token), false);
  assert.deepEqual(snapshot(h), before);
  assert.deepEqual(clone(h.api.getPresentationState().decorations), before.decorations);
  assert.deepEqual(clone(h.api.getHistoryStatus()), history);
  assert.equal(h.api.getRevision(), revision); assert.equal(h.api.getPrice(), price);
  assert.equal(designEvents(h).length, count); assert.deepEqual(h.renderer.getView(), view);
  assert.deepEqual(h.renderer.updates.at(-1).decorations, before.decorations);
});

test('no-op gestures and selection preserve redo; a new real design edit clears it', () => {
  const h = createHost(); h.add();
  h.api.setState({ ...h.api.getState(), notes: 'one' }); h.api.undo();
  const history = clone(h.api.getHistoryStatus()), revision = h.api.getRevision();
  const token = h.api.beginInteraction();
  preview(h, token, { rotation: 18 }); preview(h, token, { rotation: 0 });
  assert.equal(h.api.commitInteraction(token).changed, false);
  h.api.selectDecoration(null); h.api.selectDecoration('piece-1');
  h.api.setState(h.api.getState());
  assert.deepEqual(clone(h.api.getHistoryStatus()), history); assert.equal(h.api.getRevision(), revision);
  const cancel = h.api.beginInteraction(); preview(h, cancel, { rotation: 30 }); h.api.cancelInteraction(cancel);
  assert.equal(h.api.getHistoryStatus().redo, 1);
  h.api.setState({ ...h.api.getState(), notes: 'different' });
  assert.equal(h.api.getHistoryStatus().redo, 0); assert.equal(h.api.redo(), false);
});

test('undo/redo restore exact transforms and never rerun placement search or validation', () => {
  const h = createHost(); h.add();
  const before = snapshot(h), token = h.api.beginInteraction();
  preview(h, token, { x: 52.123456789, y: 61.234567891, rotation: 27 }); h.api.commitInteraction(token);
  const after = snapshot(h);
  let calls = 0;
  h.window.DecorationPlacement = { ...h.window.DecorationPlacement,
    find() { calls++; throw Error('History must not search.'); }, validate() { calls++; throw Error('History must not validate.'); } };
  for (let i = 0; i < 10; i++) {
    assert.equal(h.api.undo(), true); assert.deepEqual(snapshot(h), before);
    assert.equal(h.api.redo(), true); assert.deepEqual(snapshot(h), after);
  }
  assert.equal(calls, 0);
});

test('old tokens and overlapping interactions cannot affect a newer interaction', () => {
  const h = createHost(); h.add(); const first = h.api.beginInteraction();
  assert.equal(h.api.beginInteraction(), null);
  preview(h, first, { rotation: 7 }); h.api.cancelInteraction(first);
  const second = h.api.beginInteraction();
  assert.notEqual(second, first);
  assert.equal(h.api.previewInteraction(first, [{ id: 'piece-1', rotation: 90 }]).reason, 'expired');
  assert.equal(h.api.commitInteraction(first).reason, 'expired'); assert.equal(h.api.cancelInteraction(first), false);
  preview(h, second, { rotation: 8 }); assert.equal(h.api.commitInteraction(second).ok, true);
  assert.equal(selected(h).rotation, 8);
});

test('invalid previews keep the last valid preview but cannot commit a rejected final sample', () => {
  const h = createHost(); h.add(); const before = snapshot(h), token = h.api.beginInteraction();
  preview(h, token, { rotation: 14 });
  for (const patch of [{ x: NaN }, { scale: Infinity }, { scale: 999 }, { unknown: 3 }, { type: 'candle' }, { tint: 'bad' }, { variant: 'missing' }]) {
    assert.equal(h.api.previewInteraction(token, [{ id: 'piece-1', ...patch }]).ok, false);
    assert.equal(h.api.commitInteraction(token).ok, false);
    assert.deepEqual(snapshot(h), before);
    assert.equal(h.api.getPresentationState().decorations[0].rotation, 14);
  }
  assert.equal(h.api.previewInteraction(token, [{ id: 'missing', rotation: 12 }]).ok, false);
  preview(h, token, { rotation: 15 }); assert.equal(h.api.commitInteraction(token).ok, true);
  assert.equal(selected(h).rotation, 15);
});

test('batch validation is atomic and a multi-object gesture is one undoable action', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  const before = snapshot(h), depth = h.api.getHistoryStatus().undo;
  const token = h.api.beginInteraction({ ids: ['a', 'b'], label: 'Group edit' });
  const collision = h.api.previewInteraction(token, [{ id: 'a', x: 50, y: 50 }, { id: 'b', x: 50, y: 50 }]);
  assert.equal(collision.ok, false); assert.deepEqual(snapshot(h), before);
  assert.deepEqual(clone(h.api.getPresentationState().decorations), before.decorations);
  const result = h.api.previewInteraction(token, [{ id: 'a', tint: '#AABBCC' }, { id: 'b', tint: '#112233' }]);
  assert.equal(result.ok, true, result.reason); assert.equal(h.api.commitInteraction(token).ok, true);
  assert.equal(h.api.getHistoryStatus().undo, depth + 1);
  const after = snapshot(h); h.api.undo(); assert.deepEqual(snapshot(h), before);
  h.api.redo(); assert.deepEqual(snapshot(h), after);
});

test('editing A cannot mutate B or previously captured state/history snapshots', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  h.api.selectDecoration('a'); const before = snapshot(h), b = clone(before.decorations[1]);
  const token = h.api.beginInteraction(), patches = [{ id: 'a', tint: '#ABCDEF' }];
  assert.equal(h.api.previewInteraction(token, patches).ok, true); patches[0].tint = '#000000';
  h.api.commitInteraction(token);
  assert.equal(selected(h).tint, '#ABCDEF'); assert.deepEqual(clone(h.api.getState().decorations[1]), b);
  h.api.getState().decorations[1].x = 0;
  h.api.undo(); assert.deepEqual(snapshot(h), before);
});

test('selection change cancels the old target gesture rather than applying it to the new selection', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b'); h.api.selectDecoration('a');
  const before = snapshot(h), count = designEvents(h).length;
  const token = h.api.beginInteraction(); preview(h, token, { tint: '#AABBCC' });
  h.api.selectDecoration('b');
  assert.equal(h.api.getInteraction(), null); assert.deepEqual(snapshot(h), before);
  assert.equal(h.api.getState().selectedId, 'b'); assert.equal(designEvents(h).length, count);
  assert.equal(h.api.commitInteraction(token).reason, 'expired');
});

test('undo/redo during a preview only cancels it; the following command traverses history', () => {
  const h = createHost(); h.add(); const before = snapshot(h), depth = h.api.getHistoryStatus().undo;
  let token = h.api.beginInteraction(); preview(h, token, { rotation: 20 });
  assert.equal(h.api.undo(), true); assert.deepEqual(snapshot(h), before); assert.equal(h.api.getHistoryStatus().undo, depth);
  assert.equal(h.api.undo(), true); assert.equal(h.api.getState().decorations.length, 0);
  h.api.redo(); token = h.api.beginInteraction(); preview(h, token, { rotation: 30 });
  assert.equal(h.api.redo(), true); assert.deepEqual(snapshot(h), before);
});

test('per-tier colors retain selected decoration IDs, transforms, other colors and exact undo/redo state', () => {
  const h = createHost(); h.add('fig', 'fig-one');
  h.api.setState({ ...h.api.getState(), tiers: 2, tierColors: ['#112233', '#445566', null, null, null] });
  const before = snapshot(h), selectedId = h.api.getState().selectedId;
  const target = h.ids.get('cake-color-target'); target.value = '1'; target.emit('change');
  const color = h.ids.get('cake-color-options'); color.value = '#ABCDEF'; color.emit('change');
  assert.deepEqual(clone(h.api.getState().decorations), before.decorations);
  assert.equal(h.api.getState().selectedId, selectedId);
  assert.equal(h.api.getState().tierColors[0], '#112233'); assert.equal(h.api.getState().tierColors[1], '#ABCDEF');
  const after = snapshot(h); h.api.undo(); assert.deepEqual(snapshot(h), before);
  h.api.redo(); assert.deepEqual(snapshot(h), after);
});

test('changing the color-control target alone does not rebuild review, pricing, slice or history', () => {
  const h = createHost(); h.api.setState({ ...h.api.getState(), tiers: 2 });
  const before = [h.ids.get('cake-design-review').replacements, h.ids.get('cake-price-breakdown').replacements, h.drawing.clears, h.api.getRevision()];
  const target = h.ids.get('cake-color-target'); target.value = '1'; target.emit('change');
  assert.deepEqual([h.ids.get('cake-design-review').replacements, h.ids.get('cake-price-breakdown').replacements, h.drawing.clears, h.api.getRevision()], before);
});

test('a supported variant change retains identity, position, selection and unrelated state; undo restores it exactly', () => {
  const h = createHost(); h.add('fig', 'fig-one');
  const before = snapshot(h), control = h.ids.get('cake-flower-variant');
  control.value = 'half'; control.emit('change');
  assert.equal(selected(h).variant, 'half'); assert.equal(selected(h).id, 'fig-one');
  assert.equal(selected(h).x, before.decorations[0].x); assert.equal(selected(h).y, before.decorations[0].y);
  const after = snapshot(h); h.api.undo(); assert.deepEqual(snapshot(h), before);
  h.api.redo(); assert.deepEqual(snapshot(h), after);
});

test('a rejected variant change leaves design, selection, pricing and history unchanged', () => {
  const h = createHost(); h.add('fig', 'fig-one');
  const before = snapshot(h), history = clone(h.api.getHistoryStatus()), price = h.api.getPrice();
  // A real intersecting legacy fixture must be rejected by the real Phase 1 validator.
  h.api.setState({ ...h.api.getState(), decorations: [selected(h), { ...selected(h), id: 'blocking-copy' }] });
  const occupied = snapshot(h), depth = h.api.getHistoryStatus().undo;
  const control = h.ids.get('cake-flower-variant'); control.value = 'half'; control.emit('change');
  assert.deepEqual(snapshot(h), occupied); assert.equal(h.api.getHistoryStatus().undo, depth);
  assert.equal(h.api.getState().selectedId, 'fig-one');
  h.api.undo(); assert.deepEqual(snapshot(h), before); assert.equal(h.api.getPrice(), price);
  assert.equal(h.api.getHistoryStatus().undo, history.undo);
});

test('structural edits cancel previews, preserve IDs/requested scales and restore exact prior attachments on undo', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('blueberry', 'b');
  const before = snapshot(h), view = h.renderer.getView();
  const token = h.api.beginInteraction(); preview(h, token, { rotation: 5 });
  h.api.setState({ ...h.api.getState(), shape: 'square', tiers: 3 });
  assert.equal(h.api.getInteraction(), null);
  assert.deepEqual(Array.from(h.api.getState().decorations, piece => [piece.id, piece.scale]), before.decorations.map(piece => [piece.id, piece.scale]));
  const after = snapshot(h); h.api.undo(); assert.deepEqual(snapshot(h), before);
  h.api.redo(); assert.deepEqual(snapshot(h), after); assert.deepEqual(h.renderer.getView(), view);
});

test('delete undo/redo restores stable identities and valid selection rather than stale DOM references', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  const before = snapshot(h); h.ids.get('cake-decoration-remove').click();
  assert.equal(h.api.getState().selectedId, null); assert.equal(h.api.getState().decorations.length, 1);
  h.api.undo(); assert.deepEqual(snapshot(h), before); assert.equal(h.api.getState().selectedId, 'b');
  assert.equal(h.ids.get('cake-decoration-list').children[1].getAttribute('aria-pressed'), 'true');
  h.api.redo(); assert.equal(h.api.getState().selectedId, null); assert.equal(h.api.getState().decorations.length, 1);
});

test('duplicate remains a Phase 1 placement operation and undoes/redoes once with the same copied ID', () => {
  const h = createHost(); h.add('rose', 'a');
  const before = snapshot(h); assert.equal(h.window.BuilderWorkspace.duplicate(), true);
  const after = snapshot(h), copiedId = h.api.getState().selectedId;
  assert.notEqual(copiedId, 'a'); assert.notDeepEqual(after.decorations[0], after.decorations[1]);
  h.window.BuilderWorkspace.undo(); assert.deepEqual(snapshot(h), before);
  h.window.BuilderWorkspace.redo(); assert.deepEqual(snapshot(h), after); assert.equal(h.api.getState().selectedId, copiedId);
});

test('redo works through Ctrl/Cmd+Shift+Z and Ctrl+Y without stealing native text undo', () => {
  const h = createHost(); h.add();
  h.api.setState({ ...h.api.getState(), notes: 'edited' });
  const normal = new h.Element('button');
  assert.equal(h.document.emit('keydown', { key: 'z', ctrlKey: true, target: normal }).prevented, true);
  assert.equal(h.api.getState().notes, '');
  assert.equal(h.document.emit('keydown', { key: 'Z', metaKey: true, shiftKey: true, target: normal }).prevented, true);
  assert.equal(h.api.getState().notes, 'edited'); h.api.undo();
  assert.equal(h.document.emit('keydown', { key: 'y', ctrlKey: true, target: normal }).prevented, true);
  for (const tag of ['input', 'textarea', 'select']) {
    const target = new h.Element(tag), before = snapshot(h);
    assert.equal(h.document.emit('keydown', { key: 'z', ctrlKey: true, target }).prevented, undefined);
    assert.deepEqual(snapshot(h), before);
  }
  const editable = new h.Element(); editable.isContentEditable = true;
  assert.equal(h.document.emit('keydown', { key: 'z', metaKey: true, target: editable }).prevented, undefined);
});

test('numeric input uses preview/input plus one final change, retaining focus and unrelated controls', () => {
  const h = createHost(); h.add(); const before = snapshot(h), depth = h.api.getHistoryStatus().undo;
  const input = h.ids.get('cake-flower-rotation'); input.focus();
  const unrelated = ['cake-color-target', 'cake-flower-variant', 'cake-flower-scale', 'cake-price-breakdown', 'cake-design-review'];
  const counters = unrelated.map(id => h.ids.get(id).replacements);
  for (let value = 1; value <= 20; value++) { input.value = String(value); input.emit('input'); }
  assert.deepEqual(snapshot(h), before); assert.deepEqual(unrelated.map(id => h.ids.get(id).replacements), counters);
  assert.equal(h.document.activeElement, input); assert.equal(input.value, '20');
  input.value = '23'; input.emit('change'); input.emit('blur');
  assert.equal(selected(h).rotation, 23); assert.equal(h.api.getHistoryStatus().undo, depth + 1);
  assert.equal(h.api.getInteraction(), null);
});

test('Escape cancels input and a trailing native change cannot recommit the cancelled value', () => {
  const h = createHost(); h.add(); const before = snapshot(h), depth = h.api.getHistoryStatus().undo;
  const input = h.ids.get('cake-flower-rotation'); input.focus(); input.value = '24'; input.emit('input');
  assert.equal(input.emit('keydown', { key: 'Escape' }).prevented, true);
  assert.equal(input.value, '0'); input.value = '24'; input.emit('change');
  assert.deepEqual(snapshot(h), before); assert.equal(h.api.getHistoryStatus().undo, depth);
});

test('an invalid blank input cancels and restores both the original model and the displayed control value', () => {
  const h = createHost(); h.add(); const before = snapshot(h);
  const input = h.ids.get('cake-flower-rotation'); input.focus(); input.value = ''; input.emit('input'); input.emit('change');
  assert.equal(h.api.getInteraction(), null); assert.deepEqual(snapshot(h), before); assert.equal(input.value, '0');
});

test('pointer cancellation, capture loss, step change and page hide cancel a live interaction', () => {
  for (const cause of ['pointercancel', 'lostpointercapture', 'escape', 'pagehide']) {
    const h = createHost(); h.add(); const before = snapshot(h);
    const input = h.ids.get('cake-flower-rotation'); input.focus(); input.value = '24'; input.emit('input');
    if (cause === 'escape') h.document.emit('keydown', { key: 'Escape' });
    else if (cause === 'pagehide') h.window.emit('pagehide', { persisted: true });
    else input.emit(cause);
    assert.equal(h.api.getInteraction(), null, cause); assert.deepEqual(snapshot(h), before, cause); assert.equal(input.value, '0', cause);
  }
  const h = createHost(); h.add(); const token = h.api.beginInteraction(); preview(h, token, { rotation: 12 });
  h.ids.get('cake-step-next').click(); assert.equal(h.api.getInteraction(), null); assert.equal(selected(h).rotation, 0);
});

test('selection interrupts a numeric preview and late change events cannot edit the newly selected piece', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b'); h.api.selectDecoration('a');
  const before = snapshot(h), input = h.ids.get('cake-flower-rotation');
  input.value = '14'; input.emit('input'); h.api.selectDecoration('b');
  input.value = '99'; input.emit('change');
  assert.deepEqual(snapshot(h), before); assert.equal(h.api.getState().selectedId, 'b');
});

test('committed event metadata distinguishes selection, includes affected IDs, and revisions advance through history', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  const revision = h.api.getRevision(); h.api.selectDecoration('a');
  let event = h.events.filter(e => e.type === 'builder:change').at(-1).detail;
  assert.equal(event.designChanged, false); assert.equal(event.kind, 'selection'); assert.equal(event.revision, revision);
  const token = h.api.beginInteraction(); preview(h, token, { tint: '#112233' }); h.api.commitInteraction(token);
  event = designEvents(h).at(-1).detail;
  assert.deepEqual(clone(event.changes.decorationIds), ['a']); assert.equal(event.changes.priceChanged, false);
  assert.equal(event.revision, revision + 1); event.state.decorations[0].scale = 100;
  assert.notEqual(h.api.getState().decorations[0].scale, 100);
  h.api.undo(); assert.equal(h.api.getRevision(), revision + 2); assert.equal(designEvents(h).at(-1).detail.fromHistory, true);
  h.api.redo(); assert.equal(h.api.getRevision(), revision + 3);
});

test('pricing calculation is cached across selection, previews, color and spatial commits, then invalidated for real price dependencies', () => {
  const h = createHost(); h.add();
  require('node:vm').runInContext(`window.priceReads = 0; const originalFormats = PRICES.formats;
    Object.defineProperty(PRICES, 'formats', { get() { window.priceReads++; return originalFormats; } });`, h.context);
  const initial = h.api.getPriceBreakdown(); initial[0].amount = -999;
  const token = h.api.beginInteraction();
  for (let i = 1; i <= 15; i++) preview(h, token, { rotation: i });
  h.api.commitInteraction(token); h.api.selectDecoration(null); h.api.getPriceInfo(); h.api.getPrice();
  h.api.setState({ ...h.api.getState(), color: '#ABCDEF' });
  assert.equal(h.window.priceReads, 0); assert.notEqual(h.api.getPriceBreakdown()[0].amount, -999);
  h.api.setState({ ...h.api.getState(), filling: 'ube' });
  assert.equal(h.window.priceReads, 1);
  h.api.getPrice(); h.api.getPriceInfo(); h.api.getPriceBreakdown(); assert.equal(h.window.priceReads, 1);
});

test('active previews cannot leak into save/share or an explicit snapshot export', async () => {
  const h = createHost(); h.add(); const before = snapshot(h), token = h.api.beginInteraction();
  preview(h, token, { rotation: 44 });
  h.ids.get('design-name').value = 'Committed design'; assert.equal(h.window.BuilderWorkspace.save(), true);
  const saved = JSON.parse(h.records.get('ccl-saved-designs'))[0].state;
  assert.deepEqual(saved.decorations, before.decorations);
  const shared = h.window.BuilderCustomization.decode(h.window.BuilderCustomization.encode(h.api.getState()));
  assert.deepEqual(clone(shared.decorations), before.decorations); assert.equal(shared.selectedId, null);
  await assert.rejects(h.api.snapshot(), /Finish or cancel/);
  h.api.cancelInteraction(token); assert.match(await h.api.snapshot(), /^data:image/);
});

test('asynchronous exports ignore selection-only changes but reject a newer committed revision', async () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b');
  function delayAssets() {
    let release, entered;
    const waiting = new Promise(resolve => { entered = resolve; });
    h.renderer.waitForDecorationAssets = () => new Promise(resolve => { release = resolve; entered(); });
    return { waiting, release: () => release() };
  }
  const first = delayAssets(), image = h.api.snapshot(); await first.waiting;
  h.api.selectDecoration('a'); first.release(); assert.match(await image, /^data:image/);
  const second = delayAssets(), changed = h.api.snapshot(); await second.waiting;
  h.api.setState({ ...h.api.getState(), notes: 'New committed revision' }); second.release();
  await assert.rejects(changed, /design changed/);
});

test('synchronous notification reentrancy is rejected without corrupting committed state/history', () => {
  const h = createHost(); h.add(); let rejected = 0;
  h.document.addEventListener('builder:change', () => {
    assert.throws(() => h.api.setState({ ...h.api.getState(), notes: 'nested' }), /Schedule Builder edits/); rejected++;
  });
  const depth = h.api.getHistoryStatus().undo;
  h.api.setState({ ...h.api.getState(), notes: 'outer' });
  assert.equal(rejected, 1); assert.equal(h.api.getState().notes, 'outer'); assert.equal(h.api.getHistoryStatus().undo, depth + 1);
  h.api.undo(); assert.equal(h.api.getState().notes, '');
});

test('history remains bounded at 50 states and runtime limits cannot be changed through returned objects', () => {
  const h = createHost(); const limits = h.api.getLimits();
  assert.equal(limits.decorations, 20); assert.equal(limits.historyStates, 50); limits.decorations = 999;
  for (let i = 0; i < 60; i++) h.api.setState({ ...h.api.getState(), notes: String(i) });
  assert.equal(h.api.getLimits().decorations, 20); assert.equal(h.api.getHistoryStatus().undo, 49);
  let count = 0; while (h.api.undo()) count++; assert.equal(count, 49);
  count = 0; while (h.api.redo()) count++; assert.equal(count, 49); assert.equal(h.api.getState().notes, '59');
});


test('native cake controls preserve selection and exact undo context across structural and nonstructural changes', () => {
  for (const [id, value] of [['cake-shape-options', 'square'], ['cake-tier-options', '2'],
    ['cake-weight-options', '2kg'], ['cake-filling-options', 'ube']]) {
    const h = createHost(); h.add(); const before = snapshot(h), selection = h.api.getState().selectedId;
    const control = h.ids.get(id); control.value = value; control.emit('change');
    assert.equal(h.api.getState().selectedId, selection, id);
    const after = snapshot(h); assert.notDeepEqual(after, before);
    h.api.undo(); assert.deepEqual(snapshot(h), before); assert.equal(h.api.getState().selectedId, selection);
    h.api.redo(); assert.deepEqual(snapshot(h), after); assert.equal(h.api.getState().selectedId, selection);
  }
});

test('malformed transaction starts and prototype variant names are rejected without history or state loss', () => {
  const h = createHost(); h.add(); const before = snapshot(h), depth = h.api.getHistoryStatus().undo;
  for (const options of [null, [], false, 'bad', { ids: [] }, { ids: ['missing'] }, { ids: ['piece-1', 'piece-1'] }])
    assert.equal(h.api.beginInteraction(options), null);
  const token = h.api.beginInteraction();
  for (const variant of ['__proto__', 'constructor', 'toString']) {
    assert.equal(h.api.previewInteraction(token, [{ id: 'piece-1', variant }]).ok, false);
    assert.equal(h.api.commitInteraction(token).ok, false);
  }
  h.api.cancelInteraction(token);
  assert.deepEqual(snapshot(h), before); assert.equal(h.api.getHistoryStatus().undo, depth);
});

test('editing an unselected decoration does not rewrite the selected inspector', () => {
  const h = createHost(); h.add('rose', 'a'); h.add('rose', 'b'); h.api.selectDecoration('a');
  const inspector = h.ids.get('cake-decoration-selected');
  const before = inspector.replacements;
  const token = h.api.beginInteraction({ ids: ['b'] });
  preview(h, token, { tint: '#112233' }, 'b'); h.api.commitInteraction(token);
  assert.equal(inspector.replacements, before);
  assert.equal(h.api.getState().selectedId, 'a');
});


test('focused message/notes typing previews live, then creates one committed action on change/blur', () => {
  for (const [field, limit] of [['message', 30], ['notes', 300]]) {
    const h = createHost(), input = h.ids.get('cake-' + field);
    const before = snapshot(h), depth = h.api.getHistoryStatus().undo, review = h.ids.get('cake-design-review').replacements;
    input.focus(); input.emit('focus');
    for (let i = 1; i <= 20; i++) { input.value = 'x'.repeat(i); input.emit('input'); }
    assert.equal(h.api.getState()[field], ''); assert.equal(h.api.getPresentationState()[field], 'x'.repeat(20));
    assert.equal(h.api.getHistoryStatus().undo, depth); assert.equal(h.ids.get('cake-design-review').replacements, review);
    input.value = 'x'.repeat(limit + 10); input.emit('input'); input.emit('change'); input.emit('blur');
    assert.equal(h.api.getState()[field].length, limit); assert.equal(h.api.getHistoryStatus().undo, depth + 1);
    h.api.undo(); assert.deepEqual(snapshot(h), before); h.api.redo(); assert.equal(h.api.getState()[field].length, limit);
  }
});

test('focused text cancellation restores exact text, leaves history intact, and ignores a trailing change', () => {
  const h = createHost(), input = h.ids.get('cake-message');
  h.api.setState({ ...h.api.getState(), message: 'Original' }); const before = snapshot(h), depth = h.api.getHistoryStatus().undo;
  input.focus(); input.emit('focus'); input.value = 'Temporary'; input.emit('input');
  input.emit('keydown', { key: 'Escape' }); input.emit('change'); input.emit('blur');
  assert.deepEqual(snapshot(h), before); assert.equal(input.value, 'Original'); assert.equal(h.api.getHistoryStatus().undo, depth);
});

test('text transactions reject other fields, wrong input types, and decoration patches without committing partial data', () => {
  const h = createHost(); h.add(); const before = snapshot(h);
  assert.equal(h.api.beginInteraction({ field: 'shape' }), null);
  assert.equal(h.api.beginInteraction({ field: 'message', ids: ['piece-1'] }), null);
  const token = h.api.beginInteraction({ field: 'message' });
  assert.equal(h.api.previewTextInteraction(token, 42).ok, false);
  assert.equal(h.api.commitInteraction(token).ok, false);
  assert.equal(h.api.previewInteraction(token, [{ id: 'piece-1', rotation: 30 }]).ok, false);
  assert.equal(h.api.previewTextInteraction(token, 'Hello').ok, true);
  h.api.cancelInteraction(token); assert.deepEqual(snapshot(h), before);
});

test('side attachment transactions retain exact u/v poses across cancel, undo and redo on round and square cakes', () => {
  for (const shape of ['round', 'square']) {
    const h = createHost(); h.api.setState({ ...h.api.getState(), shape, tiers: 2 });
    const result = h.window.DecorationPlacement.find(h.api.getState(), { id: 'side-a', type: 'rose', surface: 'side', tier: 1 });
    assert.ok(result.piece, result.reason);
    h.api.setState({ ...h.api.getState(), decorations: [result.piece], selectedId: 'side-a' });
    const before = snapshot(h), token = h.api.beginInteraction(), p = selected(h);
    preview(h, token, { u: p.u + .02, v: p.v + .01, rotation: 17 }); h.api.commitInteraction(token);
    const after = snapshot(h); assert.equal(selected(h).surface, 'side'); assert.equal(selected(h).tier, 1);
    assert.equal(selected(h).scale, p.scale);
    h.api.undo(); assert.deepEqual(snapshot(h), before); h.api.redo(); assert.deepEqual(snapshot(h), after);
    const cancelled = h.api.beginInteraction(); preview(h, cancelled, { rotation: 28 }); h.api.cancelInteraction(cancelled);
    assert.deepEqual(snapshot(h), after);
  }
});

test('commit revalidates against the placement owner and rejects a newly invalid draft atomically', () => {
  const h = createHost(); h.add(); const before = snapshot(h), depth = h.api.getHistoryStatus().undo;
  const token = h.api.beginInteraction(); preview(h, token, { rotation: 17 });
  h.window.DecorationPlacement = { ...h.window.DecorationPlacement, validate: () => ({ reason: 'occupied' }) };
  assert.equal(h.api.commitInteraction(token).reason, 'occupied');
  assert.deepEqual(snapshot(h), before); assert.equal(h.api.getHistoryStatus().undo, depth);
  assert.equal(h.api.getInteraction().valid, false); h.api.cancelInteraction(token);
  assert.deepEqual(clone(h.api.getPresentationState().decorations), before.decorations);
});
