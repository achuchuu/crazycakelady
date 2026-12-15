/* Run separately: node --test tests/workspace2-proposed-integration.cjs
 * Passing this file verifies owner PROPOSALS IN MEMORY, not a merged application. */
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, context } = require('./workspace2-asset-tools.cjs');
const { placementProposal } = require('./workspace2-proposal-fixture.cjs');
const window = context();
vm.runInNewContext(placementProposal(read('js/decoration-placement.js').toString()), { window });
const { CakeDetails: details, DecorationPlacement: placement, DecorationCatalog: catalog } = window;
const cake = () => ({ shape: 'square', tiers: 1, decorations: [], message: 'Hello', messageStyle: 'plaque' });

test('PROPOSAL ONLY: moved message bounds replace, rather than supplement, the legacy centered blocker', () => {
  const state = cake();
  state.messageAttachment = { ...details.createMessageAttachment(state), x: 15, y: 25, widthM: .025, heightM: .012 };
  const before = JSON.stringify(state);
  assert.ok(Object.hasOwn(placement.validateMessage(state), 'attachment'));
  assert.equal(placement.validate(state, { id: 'blocked', type: 'blueberry', x: 15, y: 25 }).reason, 'occupied');
  assert.ok(placement.validate(state, { id: 'free', type: 'blueberry', x: 50, y: 50 }).piece);
  assert.equal(JSON.stringify(state), before);
});

test('PROPOSAL ONLY: message edits reject occupied, invalid and removed-tier poses without changing state', () => {
  const state = cake();
  state.decorations.push(placement.find({ ...state, message: '' }, { id: 'berry', type: 'blueberry', x: 50, y: 50 }, { nearby: true }).piece);
  const before = JSON.stringify(state);
  assert.equal(placement.validateMessage(state).reason, 'occupied');
  const attachment = details.createMessageAttachment(state);
  assert.equal(placement.validateMessage(state, { ...attachment, tier: 3 }).reason, 'missing-tier');
  assert.equal(placement.validateMessage(state, { ...attachment, scale: -1 }).reason, 'invalid-message-attachment');
  assert.equal(placement.validateMessage(state, { ...attachment, widthM: .9 }).reason, 'surface');
  assert.equal(JSON.stringify(state), before);
});

test('PROPOSAL ONLY: a large message enclosing an upper tier is rejected even when all four corners are exposed', () => {
  const state = { ...cake(), tiers: 2 };
  const attachment = { ...details.createMessageAttachment(state), tier: 1, widthM: .2464, heightM: .2464 };
  const geometry = details.messageGeometry({ ...state, messageAttachment: attachment });
  assert.equal(geometry.reason, null, 'the footprint corners alone are exposed');
  assert.equal(placement.validateMessage(state, attachment).reason, 'surface', 'the existing tier/body test catches the enclosed upper tier');
});

test('PROPOSAL ONLY: regenerated contact low arrays preserve all newly permitted packed placements', () => {
  const original = context(), regenerated = context();
  vm.runInNewContext(read('docs/workspace2/proposals/decoration-contact-data.js').toString(), { window: regenerated });
  for (const shape of ['round', 'square']) for (const entry of catalog.entries) for (const variant of Object.values(entry.variants)) {
    if (entry.category === 'flowers') continue;
    for (const tilt of new Set([-variant.placement.suggestedTiltDegrees, 0, variant.placement.suggestedTiltDegrees]))
      for (const surface of variant.behavior.supportedSurfaces.filter(s => s !== 'tier_ledge')) {
        const state = { shape, tiers: 1, decorations: [] }, piece = { type: entry.id, variant: variant.id, tilt, surface, rotation: 37 };
        assert.equal(JSON.stringify(original.DecorationPlacement.find(state, piece)), JSON.stringify(regenerated.DecorationPlacement.find(state, piece)),
          entry.id + '/' + variant.id + '/' + shape + '/' + surface + '/' + tilt);
      }
  }
});
