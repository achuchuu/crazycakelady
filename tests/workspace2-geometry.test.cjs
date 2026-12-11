const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { root, read, json, context, inspectVariant, transform } = require('./workspace2-asset-tools.cjs');
const window = context();
const { DecorationCatalog: catalog, CakeDecorationAssets: assets, DecorationPlacement: placement,
  DecorationContactData: contacts, CakeGeometry: geometry, CakeDetails: Details } = window;
const plain = value => JSON.parse(JSON.stringify(value));
const cake = (shape = 'round', tiers = 1) => ({ shape, tiers, heightProfile: 'standard', decorations: [] });
const variants = catalog.entries.flatMap(entry => Object.values(entry.variants).map(variant => ({ entry, variant })));
const close = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`);

// This reads the actual GLBs, buffers, nodes and meshes, not just header strings.
test('workspace 2: every original GLB structurally matches its registered runtime geometry', () => {
  assert.equal(catalog.entries.length, 57); assert.equal(variants.length, 101);
  for (const { entry, variant } of variants) {
    const record = inspectVariant(entry, variant, assets);
    assert.ok(record.triangleCount > 0);
  }
});

test('workspace 2: metadata generation is reproducible and preserves the source anchor definitions', () => {
  execFileSync(process.execPath, ['tests/build-workspace2-metadata.cjs', '--check'], { cwd: root });
  for (const { entry, variant } of variants) {
    const b = variant.behavior, supplied = json(variant.metadata);
    assert.equal(b.version, 1); assert.ok(Object.isFrozen(b));
    assert.deepEqual(plain(b.intendedDimensions), plain(variant.dimensions));
    assert.deepEqual(plain(b.bounds), plain(variant.bounds));
    assert.deepEqual(plain(b.localFrame.outward), [0, 1, 0]);
    assert.deepEqual(plain(b.scaleRange), plain(variant.placement.suggestedScaleRange));
    assert.deepEqual(plain(b.tiltDegrees), [-variant.placement.suggestedTiltDegrees || 0, variant.placement.suggestedTiltDegrees]);
    assert.equal(b.supportedSurfaces.includes('side'), variant.placement.surfaces.includes('side'));
    if (supplied.anchors) assert.deepEqual(plain(b.anchors), supplied.anchors);
    assert.ok(b.collisionProxy && b.overlap.distinctAnchors);
    if (entry.category === 'toppers' || entry.category === 'piping') assert.equal(b.tiltDegrees[1], 0);
  }
  assert.equal(variants.filter(({ entry, variant }) => entry.category !== 'flowers' && variant.behavior.tiltDegrees[1] > 0).length, 48);
  assert.equal(catalog.get('eucalyptus'), undefined, 'do not invent a standalone foliage asset');
  for (const [id, variantId] of [['calamansi', 'branch_cluster'], ['passion_fruit', 'stem_leaves']]) {
    const b = catalog.variant(catalog.get(id), variantId).behavior;
    assert.ok(b.overlap.botanicalParts.some(part => part.role === 'rigid-stem'));
    assert.ok(b.overlap.botanicalParts.some(part => part.role === 'soft-foliage'));
    assert.equal(b.overlap.branchAwareCollision, false, 'do not claim an unintegrated narrow phase');
  }
});

test('workspace 2: every exposed packed tilt stays within the existing insertion/contact envelope', () => {
  for (const { entry, variant } of variants.filter(item => item.entry.category !== 'flowers')) {
    const limit = variant.placement.suggestedTiltDegrees;
    const points = json(variant.mesh).meshes.flatMap(part => part.positions);
    for (let angle = -limit; angle <= limit; angle++) {
      const c = Math.cos(angle * Math.PI / 180), s = Math.sin(angle * Math.PI / 180);
      const min = points.reduce((low, p) => Math.min(low,
        c*(p[1] - variant.origin[1]) - s*(p[2] - variant.origin[2])), Infinity);
      assert.ok(min >= -.0018 - 1e-8, entry.id + '/' + variant.id + ' at ' + angle);
    }
  }
});

test('workspace 2: all packed leaning endpoints use Phase 1 validation on top and advertised side surfaces', () => {
  for (const shape of ['round', 'square']) for (const { entry, variant } of variants) {
    const limit = variant.placement.suggestedTiltDegrees;
    if (entry.category === 'flowers' || !limit) continue;
    for (const tilt of [-limit, limit]) for (const surface of variant.behavior.supportedSurfaces.filter(s => s !== 'tier_ledge')) {
      const state = cake(shape), input = { id: 'lean', type: entry.id, variant: variant.id, surface, tilt, rotation: 37, scale: 1 };
      const found = placement.find(state, input);
      assert.ok(found.piece, entry.id + '/' + variant.id + ' ' + shape + '/' + surface + '/' + tilt + ': ' + found.reason);
      assert.equal(found.piece.tilt, tilt); assert.equal(found.piece.scale, 1);
      state.decorations.push(found.piece);
      assert.ok(placement.validate(state, found.piece, { exceptId: 'lean' }).piece);
    }
  }
});

test('workspace 2: pose proposals use existing fields and failed edits leave their inputs untouched', () => {
  const state = cake('square');
  const found = placement.find(state, { id: 'berry', type: 'blueberry' });
  assert.ok(found.piece); state.decorations.push(found.piece);
  const before = JSON.stringify(state);
  const proposal = assets.proposePose(state, found.piece, 'lean-right');
  assert.ok(proposal.piece); assert.equal(proposal.piece.id, 'berry');
  assert.ok(proposal.piece.tilt > 0); assert.equal(proposal.piece.scale, found.piece.scale);
  assert.equal(assets.proposePose(state, found.piece, 'invented').reason, 'unsupported');
  assert.equal(JSON.stringify(state), before);
  const crowded = { ...state, decorations: [...state.decorations, { ...found.piece, id: 'blocker' }] };
  const saved = JSON.stringify(crowded);
  assert.equal(assets.proposePose(crowded, found.piece, 'lean-left').reason, 'occupied');
  assert.equal(JSON.stringify(crowded), saved);
});

test('workspace 2: inserted toppers retain their bearing point, requested scale and upright axes at every turn', () => {
  for (const { entry, variant } of variants.filter(item => item.entry.category === 'toppers')) {
    const surface = geometry.getStack('round')[1];
    for (const rotation of [0, 90, 137, 270]) {
      const piece = assets.normalize({ id: 'stem', variant: variant.id, rotation, tilt: 30, scale: 1 }, entry, null, surface, null);
      assert.equal(piece.tilt, 0);
      const pose = assets.attachment(piece, variant, surface, surface.width, contacts[entry.id + '/' + variant.id]);
      assert.ok(pose); close(pose.scale, surface.width / .28);
      transform(pose.matrix, pose.bearing).forEach((value, axis) => close(value, pose.point[axis]));
      close(pose.axes[1][0], 0); close(pose.axes[1][1], 1); close(pose.axes[1][2], 0);
    }
  }
});

test('workspace 2: preflight reports removed tiers and invalid layouts without dropping or shrinking any object', () => {
  const state = cake('square', 3), found = placement.find(state, { id: 'fixed', type: 'candle', tier: 3, scale: 1.2 });
  assert.ok(found.piece); state.decorations.push(found.piece);
  assert.equal(assets.validateRetainedDecorations(state).valid, true);
  const candidate = { ...state, tiers: 2 }, before = JSON.stringify(candidate);
  const result = assets.validateRetainedDecorations(candidate);
  assert.equal(result.valid, false); assert.equal(result.issues[0].reason, 'missing-tier');
  assert.equal(JSON.stringify(candidate), before); assert.equal(candidate.decorations[0].scale, 1.2);
  for (const shape of ['round', 'square']) for (const profile of ['standard', 'tall']) {
    const stack = geometry.getStack(shape, profile), variant = catalog.variant(catalog.get('orange'), 'whole');
    const piece = { id: 'large', type: 'orange', variant: 'whole', surface: 'top', x: 50, y: 50, rotation: 0, tilt: 0, scale: 1.1 };
    for (let tier = 1; tier < stack.length; tier++) {
      const pose = assets.attachment(piece, variant, stack[tier], stack[1].width, contacts['orange/whole']);
      assert.ok(pose); close(pose.scale, 1.1 * stack[1].width / .28);
    }
  }
});

test('workspace 2: legacy message dimensions and centered Phase 1 collision boxes retain their meaning', () => {
  for (const shape of ['round', 'square']) for (const tiers of [1, 2, 3, 4, 5]) for (const style of ['piped', 'plaque', 'topper']) {
    const state = { ...cake(shape, tiers), message: 'Happy birthday', messageStyle: style };
    const stack = geometry.getStack(shape), top = stack[tiers];
    const old = geometry.messageLayout(top, top.halfSize, style), actual = Details.messageGeometry(state);
    close(actual.width, old.width); close(actual.height, old.height); close(actual.support, old.support);
    assert.equal(actual.reason, null); assert.equal(actual.tier, tiers);
    close(actual.frame.origin[0], 0); close(actual.frame.origin[1], top.top); close(actual.frame.origin[2], 0);
    const center = style === 'topper' ? [0, top.top + (old.support + old.height)/2, .008] : [0, top.top + .008, 0];
    actual.body.center.forEach((n, i) => close(n, center[i]));
    const attachment = Details.createMessageAttachment(state), restored = Details.messageGeometry({ ...state, messageAttachment: attachment });
    actual.points.forEach((n, i) => close(n, restored.points[i]));
  }
});

test('workspace 2: message geometry moves, turns, scales and changes tiers independently without automatic fitting', () => {
  const base = { ...cake('square', 3), message: 'Hello', messageStyle: 'plaque', tierColors: ['#222222', '#FF0000', '#FFFFFF'] };
  const initial = Details.createMessageAttachment(base);
  const attachment = { ...initial, tier: 1, x: 50, y: 94, rotation: 90, widthM: .012, heightM: .012, scale: 1.3 };
  const state = { ...base, messageAttachment: attachment }, before = JSON.stringify(state);
  const result = Details.messageGeometry(state);
  assert.equal(JSON.stringify(state), before); assert.equal(result.tier, 1);
  assert.equal(result.backgroundColor, '#222222'); assert.equal(result.frame.axes[0][2], -1);
  assert.equal(result.reason, null);
  const moved = Details.messageGeometry({ ...state, messageAttachment: { ...attachment, x: 96, y: 50, rotation: 0 } });
  assert.notDeepEqual(plain(moved.points), plain(result.points)); close(moved.width, result.width);
  for (const tiers of [1, 2, 3, 4, 5]) {
    const next = Details.messageGeometry({ ...state, tiers, messageAttachment: { ...attachment, tier: null, x: 50, y: 50 } });
    close(next.width, result.width); close(next.height, result.height);
  }
  const ledgeTooWide = Details.messageGeometry({ ...state, messageAttachment: { ...attachment, widthM: .018, y: 96 } });
  assert.equal(ledgeTooWide.reason, 'surface', 'a label spanning the upper tier or bevel is not a supported ledge pose');
  const enlarged = Details.messageGeometry({ ...state, messageAttachment: { ...attachment, widthM: .9, heightM: .9 } });
  assert.equal(enlarged.reason, 'surface'); assert.ok(enlarged.width > result.width);
});

test('workspace 2: message bounds contain all text and support geometry; missing tiers remain explicit', () => {
  const state = { ...cake('round', 3), message: 'Standing', messageStyle: 'topper' };
  const attachment = { ...Details.createMessageAttachment(state), tier: 3, rotation: 42, x: 45, y: 55 };
  const actual = Details.messageGeometry({ ...state, messageAttachment: attachment });
  for (let i = 0; i < actual.points.length; i += 3) for (let axis = 0; axis < 3; axis++) {
    const value = actual.points[i + axis], [min, max] = actual.bounds[axis];
    assert.ok(value >= min - 1e-6 && value <= max + 1e-6);
  }
  const missing = Details.messageGeometry({ ...state, tiers: 2, messageAttachment: attachment });
  assert.equal(missing.reason, 'missing-tier'); assert.equal(missing.requestedTier, 3);
  assert.ok(missing.points.length, 'preserve a visible preview for the owner to flag');
  assert.equal(attachment.tier, 3);
  for (const input of [{}, { ...attachment, version: 99 }, { ...attachment, surface: 'side' },
    { ...attachment, x: NaN }, { ...attachment, widthM: -1 }, { ...attachment, tier: 1.2 }])
    assert.throws(() => Details.normalizeMessageAttachment(input));
  assert.equal(Details.normalizeMessageAttachment(null), null);
  assert.equal(Details.messageGeometry({ ...state, messageAttachment: {} }).reason, 'invalid-message-attachment');
});

test('workspace 2: plaque ink contrasts with its paper, piped ink with icing, and standing ink with its outline', () => {
  const ink = (state, upright = false) => Details.prototype.messageInk(state, upright);
  for (const surfaceColor of ['#000000', '#FFFFFF', '#3B2418', '#FFF8F0'])
    assert.equal(ink({ messageStyle: 'plaque', messageColor: 'ivory', surfaceColor }), '#3B2418');
  assert.equal(ink({ messageStyle: 'piped', messageColor: 'auto', surfaceColor: '#3B2418' }), '#FFF8F0');
  assert.equal(ink({ messageStyle: 'piped', messageColor: 'ivory', surfaceColor: '#FFFFFF' }), '#3B2418');
  assert.equal(ink({ messageStyle: 'topper', messageColor: 'ivory' }, true), '#FFF8F0');
  const operations = [], drawing = { fillRect() {}, clearRect() {}, measureText: text => ({ width: text.length * 20 }),
    fillText(text) { operations.push({ op: 'fill', text, color: this.fillStyle }); },
    strokeText(text) { operations.push({ op: 'outline', text, color: this.strokeStyle }); } };
  const document = { documentElement: {}, createElement: () => ({ getContext: () => drawing }) };
  const hosted = context();
  vm.runInNewContext(read('js/cake-details.js').toString(), { window: hosted, document });
  let serial = 0;
  const gl = { createBuffer: () => ++serial, createTexture: () => ++serial, bindBuffer() {}, bufferData() {},
    bindTexture() {}, pixelStorei() {}, texImage2D() {}, texParameteri() {}, deleteBuffer() {}, deleteTexture() {} };
  const details = new hosted.CakeDetails(gl), top = geometry.getStack('round')[1];
  details.makeMessage({ message: 'Hello', messageStyle: 'topper', messageColor: 'ivory' }, top);
  assert.deepEqual(operations, [{ op: 'outline', text: 'Hello', color: '#3B2418' }, { op: 'fill', text: 'Hello', color: '#FFF8F0' }]);
  assert.equal(details.text.tier, 1); assert.ok(details.meshes.every(mesh => mesh.anchorTier === 1));
  details.dispose();
});

test('workspace 2: message bounds also contain very small or zero-height support bars', () => {
  const state = { ...cake('square'), message: 'A', messageStyle: 'topper' };
  const attachment = { ...Details.createMessageAttachment(state), widthM: .001, heightM: .001, supportM: 0, rotation: 63 };
  const result = Details.messageGeometry({ ...state, messageAttachment: attachment });
  for (const [x, y, z, width, height, depth] of result.posts) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const local = [x + sx*width/2, y + sy*height/2, z + sz*depth/2];
    const point = result.frame.origin.map((n, axis) => n + local.reduce((sum, value, i) => sum + value*result.frame.axes[i][axis], 0));
    point.forEach((value, i) => assert.ok(value >= result.bounds[i][0] - 1e-6 && value <= result.bounds[i][1] + 1e-6));
  }
});

test('workspace 2: piped lettering has a true high-contrast fallback on mid-tone icing', () => {
  const luminance = hex => {
    const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)/255)
      .map(c => c <= .04045 ? c/12.92 : ((c + .055)/1.055)**2.4);
    return rgb[0]*.2126 + rgb[1]*.7152 + rgb[2]*.0722;
  };
  let fallbackCount = 0;
  for (let channel = 0; channel < 256; channel++) {
    const color = '#' + channel.toString(16).padStart(2, '0').repeat(3);
    const ink = Details.prototype.messageInk({ messageStyle: 'piped', messageColor: 'auto', surfaceColor: color }, false);
    const l1 = luminance(color), l2 = luminance(ink);
    assert.ok((Math.max(l1, l2) + .05)/(Math.min(l1, l2) + .05) >= 4.5, color + ' / ' + ink);
    if (['#000000', '#FFFFFF'].includes(ink)) fallbackCount++;
  }
  assert.ok(fallbackCount > 0);
  assert.equal(Details.prototype.messageInk({ messageStyle: 'piped', surfaceColor: '#000' }, false), '#FFF8F0');
});
