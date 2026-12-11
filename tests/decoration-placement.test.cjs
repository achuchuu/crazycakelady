const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const window = {};
for (const file of ['cake-models', 'decoration-pack-data', 'decoration-catalog',
  'cake-decoration-assets', 'decoration-contact-data', 'decoration-placement'])
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js', file + '.js'), 'utf8'), { window });
const { DecorationPlacement: placement, CakeGeometry: geometry, DecorationCatalog: catalog,
  CakeDecorationAssets: assets, DecorationContactData: contacts } = window;

function cake(shape = 'round', tiers = 1) {
  return { shape, tiers, decorations: [] };
}
function add(state, props, nearby = false) {
  return placement.find(state, { ...props, id: 'piece-' + state.decorations.length }, { nearby });
}
function put(state, props, nearby = false) {
  const result = add(state, props, nearby);
  assert.ok(result.piece, props.type + ': ' + result.reason);
  state.decorations.push(result.piece);
  return result.piece;
}
function matrix(piece, shape, tiers) {
  const definition = catalog.get(piece.type);
  const variant = catalog.variant(definition, piece.variant);
  const stack = geometry.getStack(shape);
  return assets.attachment(piece, variant, stack[piece.tier || tiers], stack[1].width, contacts[definition.id + '/' + variant.id]);
}

test('top and ledge search place more than the old slot counts without repeating a pose', () => {
  for (const shape of ['round', 'square'])
    for (const [type, tiers, tier, scale] of [['blueberry', 1], ['daisy', 3, 1, .8], ['candle', 1]]) {
      const state = cake(shape, tiers);
      for (let i = 0; i < 12; i++) put(state, { type, tier, scale });
      assert.equal(new Set(state.decorations.map(piece => [piece.x, piece.y].join(':'))).size, 12);
      for (const piece of state.decorations) {
        assert.ok(placement.validate(state, piece, { exceptId: piece.id }).piece);
        const pose = matrix(piece, shape, tiers);
        assert.equal(pose.scale, piece.scale * geometry.getStack(shape)[1].width / .28);
      }
    }
});

test('duplicates stay on the ledge or wall and keep separate IDs, scale, rotation and tint', () => {
  for (const [shape, tier, type, surface] of [
    ['round', 1, 'butterfly', 'side'], ['square', 2, 'ribbon_bow', 'side'],
    ['round', 1, 'rosette', 'side'], ['square', 1, 'daisy', 'top']
  ]) {
    const state = cake(shape, 3);
    const source = put(state, { tier, type, surface, x: 94, y: 83, u: .96, v: .67, scale: .8, rotation: 15, tint: '#427E97' }, true);
    const saved = JSON.stringify(source);
    let previous = source;
    for (let i = 0; i < 5; i++) {
      const copy = put(state, previous, true);
      assert.equal(copy.type, source.type);
      for (const key of ['tier', 'surface', 'scale', 'rotation', 'tint'])
        assert.equal(copy[key], source[key]);
      assert.notEqual(copy.id, previous.id);
      assert.notDeepEqual(Array.from(matrix(copy, shape, 3).point), Array.from(matrix(previous, shape, 3).point));
      previous = copy;
    }
    const changed = { ...previous, tint: '#712F72' };
    assert.equal(placement.validate(state, changed, { exceptId: previous.id }).piece.tint, '#712F72');
    assert.equal(JSON.stringify(source), saved);
  }
});

test('only appropriate contact footprints fit a ledge, while legacy poses retain their full model size', () => {
  for (const shape of ['round', 'square']) {
    const state = cake(shape, 3);
    const slice = { type: 'orange', variant: 'slice', scale: 1, tier: 2, x: 50, y: 98 };
    assert.equal(add(state, slice).reason, 'surface');
    const top = put(state, { ...slice, tier: undefined });
    const legacy = { ...top, tier: 2, x: 50, y: 98 };
    assert.equal(matrix(legacy, shape, 3).scale, matrix(top, shape, 3).scale);
    assert.equal(top.scale, slice.scale);
    const candle = put(state, { type: 'candle', tier: 1 });
    const stem = matrix(candle, shape, 3);
    assert.ok(stem.matrix[13] < stem.point[1], 'the candle base is intentionally seated in icing');
    assert.equal(add(state, { ...slice, surface: 'side' }).reason, 'unsupported');
  }
});

test('mixed pieces respect message footprints and category-specific visual overlap', () => {
  for (const style of ['piped', 'plaque', 'topper']) {
    const state = { ...cake('square'), message: 'Happy birthday', messageStyle: style };
    assert.equal(placement.validate(state, { id: 'over-message', type: 'orange', variant: 'slice', x: 50, y: 50 }).reason, 'occupied');
    for (const type of ['orange', 'blueberry', 'candle', 'butterfly', 'rosette', 'rose'])
      put(state, { type });
  }
  const flowers = cake('square');
  const first = put(flowers, { type: 'rose', x: 50, y: 50 }, true);
  const original = matrix(first, 'square', 1);
  assert.equal(placement.validate(flowers, { ...first, id: 'overlapping' }).reason, 'occupied');
  const copy = put(flowers, first, true);
  const next = matrix(copy, 'square', 1);
  assert.ok(original.bounds.every(([min, max], axis) =>
    next.bounds[axis][0] < max && next.bounds[axis][1] > min), 'outer petals can still overlap');
});

test('full-surface rejections are explicit, search is deterministic, and validation has no side effects', () => {
  const state = cake('round', 5);
  const input = { type: 'orange', variant: 'whole' };
  const first = add(state, input);
  assert.ok(first.piece);
  assert.deepEqual(add(state, input), first);
  for (let i = 0; i < 10; i++) {
    const before = JSON.stringify(state);
    const result = add(state, input);
    assert.equal(JSON.stringify(state), before);
    if (!result.piece) {
      assert.equal(result.reason, 'occupied');
      assert.ok(placement.explain(result.reason).includes('another tier'));
      return;
    }
    state.decorations.push(result.piece);
  }
  assert.fail('The fifth tier should fill well before the 20-piece cap');
});

test('every registered variant finds a default top pose and any advertised side pose on both shapes', () => {
  for (const shape of ['round', 'square']) {
    const state = cake(shape);
    for (const definition of catalog.entries) for (const variant of Object.values(definition.variants)) {
      const profile = contacts[definition.id + '/' + variant.id];
      assert.ok(profile?.top.length, definition.id + '/' + variant.id + ' lacks a contact profile');
      const properties = { type: definition.id, variant: variant.id };
      assert.ok(add(state, properties).piece, definition.id + '/' + variant.id + ' top on ' + shape);
      if (variant.placement.surfaces.includes('side'))
        assert.ok(add(state, { ...properties, surface: 'side' }).piece,
          definition.id + '/' + variant.id + ' side on ' + shape);
    }
  }
});
