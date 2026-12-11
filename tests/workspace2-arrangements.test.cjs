const test = require('node:test');
const assert = require('node:assert/strict');
const { context, plain, cake, ids, plan } = require('./workspace2-arrangement-fixture.cjs');
const window = context();
const { DecorationArrangements: A, DecorationGroups: G, DecorationArrangementSession: S,
  Workspace2ArrangementReferenceHost: H, DecorationPlacement: placement } = window;
const engine = A.create();
const berries = { kind: 'fruit-cluster', items: [{ type: 'blueberry', variant: 'single' }], quantity: 7 };
const near = (a, b, e = 1e-7) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b}`);
function accepted(state, recipe, prefix) {
  const result = plan(engine, state, recipe, prefix);
  assert.ok(result.ok, JSON.stringify(result));
  for (const p of result.pieces) assert.ok(placement.validate({ ...state, decorations: result.decorations }, p, { exceptId: p.id }).piece);
  return result;
}
function session(state = cake(), capabilities) {
  const owner = H.create(engine, state, undefined, capabilities);
  return { owner, session: S.create({ engine, host: owner.host }) };
}

for (const shape of ['round', 'square']) {
  test(`phase7 ${shape}: floral, whole-fruit/berry/slice, repeated and symmetric layouts`, () => {
    for (const recipe of [
      { kind: 'floral-cluster', items: [{ type: 'daisy' }, { type: 'cherry_blossom' }], quantity: 7 }, berries,
      { kind: 'fruit-cluster', items: [{ type: 'strawberry', variant: 'whole' }, { type: 'blueberry', variant: 'single' },
        { type: 'kiwi', variant: 'slice' }], quantity: 6, spacingM: .065 },
      { kind: 'repeat', items: [{ type: 'beads' }], quantity: 12, angle: 35 },
      { kind: 'symmetric', items: [{ type: 'cherry_blossom' }, { type: 'daisy' }], quantity: 6, spacingM: .05 },
      { kind: 'circle', items: [{ type: 'daisy' }], quantity: 8, direction: -1 }
    ]) {
      const state = cake(shape), before = JSON.stringify(state), result = accepted(state, recipe);
      assert.equal(result.pieces.length, recipe.quantity);
      assert.equal(new Set(result.pieces.map(p => p.id)).size, recipe.quantity);
      assert.equal(new Set(result.pieces.map(p => `${p.x}/${p.y}`)).size, recipe.quantity);
      assert.equal(JSON.stringify(state), before);
      assert.deepEqual(plain(plan(engine, state, recipe)), plain(result));
      result.pieces.forEach(p => assert.equal(p.scale, 1));
    }
  });
  test(`phase7 ${shape}: complete and partial borders, both directions, with no repeated closing anchor`, () => {
    for (const coverage of [1, .5, .25]) for (const direction of [1, -1]) for (const kind of ['border', 'side-pattern']) {
      const result = accepted(cake(shape), { kind, items: [{ type: 'shell' }], quantity: coverage === 1 ? 20 : 7, coverage, direction });
      const points = result.pieces.map(p => kind === 'border' ? `${p.x}/${p.y}` : `${p.u}/${p.v}`);
      assert.equal(new Set(points).size, result.pieces.length);
      assert.equal(result.summary.cornerTreatment, kind === 'border' && shape === 'square' ? 'inset-polygon-bisector' : null);
    }
  });
  test(`phase7 ${shape}: staggered side cascades attach to each requested tier`, () => {
    const state = cake(shape, 3), result = accepted(state, { kind: 'cascade', items: [{ type: 'cherry_blossom' }],
      tier: 3, endTier: 1, quantity: 9, start: .25, sweep: .08 });
    for (const tier of [1, 2, 3]) assert.equal(result.pieces.filter(p => p.tier === tier).length, 3);
    assert.ok(result.pieces.every(p => p.surface === 'side' && p.v >= .18 && p.v <= .82));
  });
  test(`phase7 ${shape}: ledge border keeps explicit tier and full scale`, () => {
    const state = cake(shape, 3), result = accepted(state, { kind: 'border', items: [{ type: 'beads' }], tier: 1, quantity: 20 });
    assert.ok(result.pieces.every(p => p.tier === 1 && p.scale === 1));
  });
}

test('phase7: square corner orientation uses bisectors and exactly four unique corner samples', () => {
  const result = accepted(cake('square'), { kind: 'border', items: [{ type: 'shell' }], quantity: 8, start: 0 });
  const corners = result.pieces.filter(p => Math.abs(Math.abs(p.x - 50) - Math.abs(p.y - 50)) < 1e-6);
  assert.equal(corners.length, 4);
  assert.deepEqual(plain(corners.map(p => p.rotation).sort((a, b) => a - b)), [45, 135, 225, 315]);
});
test('phase7: mirrored pairs have mirrored anchors and identical template identities', () => {
  const result = accepted(cake('square'), { kind: 'symmetric', items: [{ type: 'blueberry', variant: 'single' },
    { type: 'cherry_blossom' }], quantity: 6, spacingM: .045 });
  for (let i = 0; i < result.pieces.length; i += 2) {
    const a = result.pieces[i], b = result.pieces[i + 1];
    near(a.x + b.x, 100); near(a.y, b.y); assert.equal(a.type, b.type);
  }
});
test('phase7: dense valid mixed layout succeeds; tighter overlaps reject everything', () => {
  const recipe = { kind: 'cluster', items: [{ type: 'blueberry', variant: 'single' }, { type: 'beads' },
    { type: 'cherry_blossom', scale: .65 }], quantity: 19, spacingM: .024 };
  const state = cake('square'), result = accepted(state, recipe);
  assert.equal(result.pieces.length, 19);
  const before = JSON.stringify(state), bad = plan(engine, state, { ...recipe, spacingM: .001 });
  assert.equal(bad.ok, false); assert.equal(bad.reason, 'placement'); assert.equal(bad.pieces, undefined);
  assert.equal(JSON.stringify(state), before);
});
test('phase7: natural-spacing bead borders do not silently truncate to the legacy 20-piece cap', () => {
  for (const shape of ['round', 'square']) {
    const result = plan(engine, cake(shape), { kind: 'border', items: [{ type: 'beads' }], distribution: 'spacing', spacingM: .009 });
    assert.equal(result.reason, 'capacity'); assert.ok(result.required > 20); assert.equal(result.allowed, 20);
    assert.equal(result.pieces, undefined);
  }
});
test('phase7: partial spacing-mode borders close the requested arc and report actual pitch', () => {
  const recipe = { kind: 'border', items: [{ type: 'beads' }], distribution: 'spacing', spacingM: .01, coverage: .1 };
  const result = accepted(cake(), recipe);
  assert.ok(result.pieces.length > 2 && result.pieces.length <= 20);
  assert.ok(result.summary.actualSpacingM <= recipe.spacingM);
});
test('phase7: a caller cannot lift capacity through recipe/import fields', () => {
  const result = plan(engine, cake(), { ...berries, quantity: 21, maxDecorations: 9999, capacityApproved: true });
  assert.equal(result.reason, 'capacity'); assert.throws(() => A.create({ capacityApproval: { maxDecorations: 99 } }));
  // Explicit TEST approval exercises the seam; it is not an actual performance approval.
  const testEngine = A.create({ capacityApproval: { version: 1, owner: 'workspace4', approved: true,
    maxDecorations: 32, reference: 'TEST FIXTURE ONLY - NOT APPROVED FOR PRODUCTION' } });
  assert.equal(testEngine.capacity, 32); assert.equal(engine.capacity, 20);
});
test('phase7: surface, scale, tilt, asset, ingredient-count and existing capacity errors are explicit', () => {
  for (const recipe of [ { ...berries, quantity: 0 }, { ...berries, quantity: 1.2 },
    { ...berries, scale: .1 }, { ...berries, items: [{ type: 'blueberry', variant: 'invented' }] },
    { ...berries, items: [{ type: 'eucalyptus' }] }, { ...berries, items: [{ type: 'blueberry', tilt: 999 }] },
    { ...berries, spacingM: NaN }, { ...berries, direction: 0 }, { ...berries, tier: 5 },
    { ...berries, quantity: 1, items: [{ type: 'blueberry' }, { type: 'strawberry' }] },
    { kind: 'side-pattern', items: [{ type: 'beads' }], quantity: 10, v: .99 },
    { kind: 'repeat', items: [{ type: 'beads' }], quantity: 20, spacingM: .1 }
  ]) assert.equal(plan(engine, cake(), recipe).ok, false, JSON.stringify(recipe));
  const filled = accepted(cake(), { kind: 'border', items: [{ type: 'beads' }], quantity: 20 });
  assert.equal(plan(engine, { ...cake(), decorations: filled.decorations }, { ...berries, quantity: 1 }).reason, 'capacity');
});
test('phase7: unknown standalone foliage stays gated; existing attached leaves are not relabeled', () => {
  assert.equal(window.DecorationCatalog.get('eucalyptus'), undefined);
  const result = plan(engine, cake(), { kind: 'floral-foliage', items: [{ type: 'daisy' }], quantity: 3 });
  assert.equal(result.reason, 'foliage-unavailable');
  assert.equal(window.DecorationCatalog.get('calamansi').category, 'fruit');
});
test('phase7: unresolved rear-contact piping mounts and independent messages fail closed', () => {
  for (const type of ['bow', 'scroll', 'swag']) assert.equal(plan(engine, cake(), {
    kind: 'side-pattern', items: [{ type }], quantity: 6 }).reason, 'asset-contact-gate');
  const state = { ...cake(), message: 'Hello', messageAttachment: { version: 1 } };
  assert.equal(plan(engine, state, berries).reason, 'message-integration-gate');
});
test('phase7: actual Phase 1 validator is called for every piece; silent normalization is rejected', () => {
  let count = 0;
  const spy = A.create({ placement: { validate(state, piece, options) { count++; return placement.validate(state, piece, options); } } });
  const result = plan(spy, cake(), berries); assert.equal(result.ok, true); assert.equal(count, 7);
  const wrong = A.create({ placement: { validate(state, piece) { return { piece: { ...piece, scale: .9 } }; } } });
  const rejected = plan(wrong, cake(), berries);
  assert.equal(rejected.ok, false); assert.ok(rejected.issues.every(i => i.reason === 'normalization-change'));
});
test('phase7: message footprint and existing obstacles reject occupied arrangements without relocating pieces', () => {
  const state = { ...cake(), message: 'Happy birthday', messageStyle: 'plaque' };
  assert.equal(plan(engine, state, berries).ok, false);
  const first = accepted(cake(), berries), occupied = { ...cake(), decorations: first.decorations };
  assert.equal(plan(engine, occupied, berries, 'new').ok, false);
  assert.equal(plan(engine, cake(), berries, '').ok, false);
});
test('phase7: group top translation and rotation preserve distance, identity, tint and size', () => {
  const state = { ...cake('square'), decorations: accepted(cake('square'), berries).decorations }, ids = state.decorations.map(p => p.id);
  const before = JSON.stringify(state), moved = G.transform(engine, state, ids, { dxM: .025, dzM: .025, rotation: 90 });
  assert.ok(moved.ok, JSON.stringify(moved));
  for (let i = 0; i < ids.length; i++) {
    assert.equal(moved.pieces[i].id, ids[i]); assert.equal(moved.pieces[i].scale, state.decorations[i].scale);
    for (let j = 0; j < ids.length; j++) near(Math.hypot(state.decorations[i].x - state.decorations[j].x, state.decorations[i].y - state.decorations[j].y),
      Math.hypot(moved.pieces[i].x - moved.pieces[j].x, moved.pieces[i].y - moved.pieces[j].y));
  }
  assert.equal(JSON.stringify(state), before);
});
test('phase7: group duplication keeps original IDs, creates distinct copies and checks original occupancy', () => {
  const base = accepted(cake(), berries), state = { ...cake(), decorations: base.decorations }, selection = base.pieces.map(p => p.id);
  const blocked = G.transform(engine, state, selection, {}, ids(selection.length, 'copy'));
  assert.equal(blocked.ok, false);
  const result = G.transform(engine, state, selection, { dxM: .08 }, ids(selection.length, 'copy'));
  assert.ok(result.ok, JSON.stringify(result)); assert.equal(result.decorations.length, 14);
  assert.deepEqual(plain(result.decorations.slice(0, 7)), plain(base.pieces));
  assert.equal(new Set(result.decorations.map(p => p.id)).size, 14);
});
test('phase7: side group moves across the U seam and rotates in its unwrapped surface plane', () => {
  const base = accepted(cake(), { kind: 'side-pattern', items: [{ type: 'beads' }], quantity: 3, start: .98, coverage: .04 });
  const state = { ...cake(), decorations: base.pieces }, selection = base.pieces.map(p => p.id);
  const moved = G.transform(engine, state, selection, { du: .03, dv: .01, rotation: 15 });
  assert.ok(moved.ok, JSON.stringify(moved)); assert.ok(moved.pieces.every(p => p.u >= 0 && p.u < 1));
  assert.equal(G.transform(engine, state, selection, { dv: .8 }).reason, 'side-height');
});
test('phase7: mixed-surface and cross-tier side rotations are explicit unsupported operations', () => {
  const state = cake('round', 2);
  state.decorations = [{ id: 'a', type: 'beads', surface: 'top', x: 10, y: 50 },
    { id: 'b', type: 'beads', surface: 'side', u: .2, v: .5, tier: 1 }];
  assert.equal(G.transform(engine, state, ['a', 'b'], { rotation: 30 }).reason, 'mixed-surfaces');
  state.decorations[0] = { ...state.decorations[1], id: 'a', tier: 2 };
  assert.equal(G.transform(engine, state, ['a', 'b'], { rotation: 30 }).reason, 'mixed-tiers');
});
test('phase7: grouping extension is versioned, lossless, strict and never regenerates individual edits', () => {
  const result = accepted(cake(), berries), pieces = result.pieces;
  const record = G.makeRecord('g-1', pieces.map(p => p.id), 'Berry cluster', 'fruit-cluster'); assert.ok(record.ok);
  const encoded = G.encode([record.group], pieces); assert.ok(encoded.ok);
  const edited = plain(pieces); edited[0].rotation = 137;
  const decoded = G.decode(JSON.parse(JSON.stringify(encoded.extension)), edited);
  assert.deepEqual(plain(decoded.groups), plain([record.group])); assert.equal(edited[0].rotation, 137);
  assert.equal(G.decode({ version: 99, groups: [] }, pieces).ok, false);
  assert.equal(G.decode(encoded.extension, pieces.slice(1)).reason, 'missing-member');
  assert.equal(G.validate([record.group, { ...record.group, id: 'g-2' }], pieces).reason, 'overlapping-groups');
  assert.deepEqual(plain(G.decode(null, pieces).groups), []);
});
test('phase7: selection does not write owner state or consume history; deleted members are reconciled', () => {
  const result = accepted(cake(), berries), { owner } = session({ ...cake(), decorations: result.pieces });
  const before = JSON.stringify(owner.host.read()), selection = new G.Selection();
  selection.toggle(result.pieces[0].id, result.pieces); selection.set(result.pieces.map(p => p.id), result.pieces);
  assert.equal(selection.values().length, 7); assert.equal(owner.inspect().undo, 0);
  assert.equal(JSON.stringify(owner.host.read()), before);
  selection.reconcile(result.pieces.slice(2)); assert.equal(selection.values().length, 5);
});
test('phase7: repeated previews reserve stable IDs and commit once; undo/redo are exact in reference host', () => {
  const { owner, session: s } = session();
  const first = s.previewRecipe({ ...berries, grouped: true }); assert.ok(first.ok);
  const idList = plain(first.pieces.map(p => p.id)), groupId = first.groups[0].id;
  for (let i = 0; i < 8; i++) {
    const next = s.previewRecipe({ ...berries, grouped: true, x: 50 + i }); assert.ok(next.ok);
    assert.deepEqual(plain(next.pieces.map(p => p.id)), idList); assert.equal(next.groups[0].id, groupId);
  }
  assert.equal(owner.host.read().state.decorations.length, 0); assert.equal(owner.inspect().undo, 0);
  assert.ok(s.commit().ok); const committed = owner.host.read(); assert.equal(owner.inspect().undo, 1);
  assert.ok(owner.undo().ok); assert.equal(owner.host.read().state.decorations.length, 0);
  assert.ok(owner.redo().ok); assert.deepEqual(plain(owner.host.read().state), plain(committed.state));
  assert.deepEqual(plain(owner.host.read().groups), plain(committed.groups));
});
test('phase7: cancel, invalid re-preview and no-op commit never retain stale preview or create undo', () => {
  const { owner, session: s } = session();
  assert.ok(s.previewRecipe(berries).ok); assert.ok(s.cancel().ok);
  assert.equal(owner.inspect().undo, 0); assert.equal(owner.host.read().state.decorations.length, 0);
  assert.ok(s.previewRecipe(berries).ok); assert.equal(s.previewRecipe({ ...berries, quantity: 21 }).ok, false);
  assert.equal(s.hasPreview(), false); assert.equal(owner.inspect().overlay, null); assert.equal(s.commit().reason, 'no-preview');
  s.cancel(); s.previewRecipe(berries); s.commit();
  const ids = owner.host.read().state.decorations.map(p => p.id), before = owner.inspect().undo;
  assert.ok(s.previewTransform(ids, {}).ok); const noOp = s.commit(); assert.ok(noOp.ok); assert.equal(noOp.changed, false);
  assert.equal(owner.inspect().undo, before);
});
test('phase7: structural changes invalidate a pending transaction instead of overwriting newer state', () => {
  const { owner, session: s } = session(); assert.ok(s.previewRecipe(berries).ok);
  assert.ok(owner.structure({ color: '#123456' }).ok);
  assert.equal(s.commit().reason, 'stale'); assert.equal(owner.host.read().state.color, '#123456');
  assert.equal(owner.host.read().state.decorations.length, 0);
});
test('phase7: structural preflight rejects missing tiers and small-top collisions with no shrink or drop', () => {
  const bottom = accepted(cake('round', 3), { kind: 'border', items: [{ type: 'beads' }], tier: 3, quantity: 10 });
  const owner = H.create(engine, { ...cake('round', 3), decorations: bottom.pieces });
  const before = JSON.stringify(owner.host.read());
  assert.equal(owner.structure({ tiers: 1 }).reason, 'missing-tier'); assert.equal(JSON.stringify(owner.host.read()), before);
  const top = accepted(cake(), { kind: 'circle', items: [{ type: 'daisy' }], quantity: 8, radiusM: .08 });
  const next = H.create(engine, { ...cake(), decorations: top.pieces });
  const snapshot = JSON.stringify(next.host.read()); assert.equal(next.structure({ tiers: 5 }).ok, false);
  assert.equal(JSON.stringify(next.host.read()), snapshot);
});
test('phase7: group/ungroup/duplicate and fixture save/restore retain piece IDs and edited transforms', () => {
  const { owner, session: s } = session(); s.previewRecipe(berries); s.commit();
  const ids = owner.host.read().state.decorations.map(p => p.id);
  assert.ok(s.previewGrouping(ids, 'Berries').ok); assert.ok(s.commit().ok);
  assert.ok(s.previewTransform([ids[0]], { rotation: 137 }).ok); assert.ok(s.commit().ok);
  assert.ok(s.previewTransform(ids, { dxM: .08 }, { duplicate: true }).ok); assert.ok(s.commit().ok);
  const snapshot = owner.host.read(); assert.equal(snapshot.groups.length, 2);
  const second = H.create(engine, cake()); assert.ok(second.importFixture(owner.exportFixture()).ok);
  assert.deepEqual(plain(second.host.read().state), plain(snapshot.state));
  assert.deepEqual(plain(second.host.read().groups), plain(snapshot.groups));
  assert.equal(second.host.read().state.decorations[0].rotation, 137);
  assert.ok(s.previewUngroup(snapshot.groups[0].id).ok); assert.ok(s.commit().ok);
  assert.equal(owner.host.read().state.decorations.length, 14); assert.equal(owner.host.read().groups.length, 1);
});
test('phase7: malformed saved metadata fails atomically instead of dropping groups or pieces', () => {
  const { owner, session: s } = session(); s.previewRecipe({ ...berries, grouped: true }); s.commit();
  const raw = JSON.parse(owner.exportFixture()); raw.arrangements.groups[0].memberIds.push('missing');
  const before = JSON.stringify(owner.host.read()); assert.equal(owner.importFixture(JSON.stringify(raw)).ok, false);
  assert.equal(JSON.stringify(owner.host.read()), before);
});
test('phase7: owner gates cannot be replaced with guessed Builder APIs or an ungated group save', () => {
  assert.throws(() => S.create({ engine, host: { setState() {} } }));
  const { owner, session: s } = session(cake(), { persistenceGroups: 0 });
  assert.equal(s.previewRecipe({ ...berries, grouped: true }).reason, 'group-integration-gate');
  assert.equal(s.previewGrouping(['a', 'b'], 'Group').reason, 'group-integration-gate');
  assert.equal(owner.inspect().undo, 0); assert.ok(s.previewRecipe(berries).ok); s.cancel();
});
test('phase7: owner commit failures and exceptions cancel safely and do not produce module-side writes', () => {
  for (const shouldThrow of [false, true]) {
    const owner = H.create(engine, cake()); owner.host.commit = () => { if (shouldThrow) throw Error('fixture failure'); return { ok: false }; };
    const s = S.create({ engine, host: owner.host }); assert.ok(s.previewRecipe(berries).ok);
    assert.equal(s.commit().ok, false); assert.equal(owner.host.read().state.decorations.length, 0);
    assert.equal(owner.inspect().undo, 0); assert.equal(owner.inspect().overlay, null);
  }
});

test('phase7: a multi-tier cascade translates and duplicates without changing attachment tiers', () => {
  const state = cake('square', 3), base = accepted(state, { kind: 'cascade', items: [{ type: 'cherry_blossom' }],
    quantity: 9, tier: 3, start: .25, sweep: .08 });
  state.decorations = base.pieces;
  const selection = base.pieces.map(p => p.id);
  const moved = G.transform(engine, state, selection, { du: .15 }); assert.ok(moved.ok, JSON.stringify(moved));
  assert.deepEqual(plain(moved.pieces.map(p => p.tier)), plain(base.pieces.map(p => p.tier)));
  const copied = G.transform(engine, state, selection, { du: .5 }, ids(9, 'cascade-copy'));
  assert.ok(copied.ok, JSON.stringify(copied)); assert.equal(copied.decorations.length, 18);
});
test('phase7: requested border motif turn is honored, not ignored by tangent alignment', () => {
  const a = accepted(cake('square'), { kind: 'border', items: [{ type: 'beads' }], quantity: 8 });
  const b = accepted(cake('square'), { kind: 'border', items: [{ type: 'beads' }], quantity: 8, angle: 35 });
  for (let i = 0; i < a.pieces.length; i++) assert.equal(b.pieces[i].rotation, (a.pieces[i].rotation + 35) % 360);
});
test('phase7: valid shape and height changes preserve instance count, identity and scale', () => {
  const base = accepted(cake(), berries), owner = H.create(engine, { ...cake(), decorations: base.pieces });
  assert.ok(owner.structure({ shape: 'square' }).ok);
  assert.ok(owner.structure({ heightProfile: 'tall' }).ok);
  assert.deepEqual(plain(owner.host.read().state.decorations), plain(base.pieces));
  const before = JSON.stringify(owner.host.read());
  assert.equal(owner.structure({ tiers: 3 }).reason, 'invalid-state'); assert.equal(JSON.stringify(owner.host.read()), before);
});
test('phase7: positive optional-capacity fixture validates all 30 pieces rather than slicing to 20', () => {
  let calls = 0;
  const enlarged = A.create({ capacityApproval: { version: 1, owner: 'workspace4', approved: true,
    maxDecorations: 32, reference: 'TEST ONLY - no production approval' },
    placement: { validate(s, p, o) { calls++; return placement.validate(s, p, o); } } });
  const r = plan(enlarged, cake(), { kind: 'border', items: [{ type: 'beads' }], quantity: 30 });
  assert.ok(r.ok, JSON.stringify(r)); assert.equal(r.pieces.length, 30); assert.equal(calls, 30);
});
test('phase7: legacy alias pieces are checked without rewriting their stored type or ID', () => {
  const original = placement.find(cake(), { id: 'legacy-rose', type: 'rose', x: 15, y: 50 }, { nearby: true });
  assert.ok(original.piece);
  const p = { ...original.piece, type: 'flower' }, state = { ...cake(), decorations: [p] };
  assert.ok(engine.validateScene(state).ok); assert.equal(state.decorations[0].type, 'flower');
  assert.equal(state.decorations[0].id, 'legacy-rose');
});
test('phase7: duplicate selection IDs, duplicate reserved IDs and partial replacement requests are rejected', () => {
  const base = accepted(cake(), berries), state = { ...cake(), decorations: base.pieces };
  assert.equal(G.transform(engine, state, [base.pieces[0].id, base.pieces[0].id], {}).reason, 'selection');
  const duplicate = engine.plan(cake(), berries, Array(7).fill('same-id')); assert.equal(duplicate.reason, 'duplicate-or-missing-id');
  assert.equal(engine.validateBatch(state, [base.pieces[0]], [base.pieces[0].id, base.pieces[1].id]).reason, 'invalid-replacement');
});
test('phase7: latest invalid preview cannot commit an older valid grouping or arrangement', () => {
  const { owner, session: s } = session();
  s.previewRecipe(berries); s.commit(); const selected = owner.host.read().state.decorations.map(p => p.id);
  assert.ok(s.previewGrouping(selected, 'Berries').ok);
  assert.equal(s.previewGrouping(['missing'], 'Broken').ok, false); assert.equal(s.commit().reason, 'no-preview');
  assert.equal(owner.host.read().groups.length, 0); assert.equal(owner.inspect().undo, 1);
});
