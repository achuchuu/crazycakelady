/* Curated, transient commands for the Builder. All dimensions and spacing
 * below are model references. The catalog owns assets, bounds and poses. */
(function (global) {
  'use strict';
  const item = (type, variant = 'standard', scale = 1, tint) =>
    Object.freeze({ type, variant, scale, ...(tint ? { tint } : {}) });
  const blossom = item('cherry_blossom');
  const daisy = item('daisy', 'standard', .9);
  const layouts = [
    { id: 'floral', name: 'Flower cluster', kind: 'floral-cluster',
      items: [item('rose', 'standard', .85, '#F29988'), daisy, blossom],
      description: 'A peach rose, a daisy and a cherry blossom' },
    { id: 'corner', name: 'Corner flowers', kind: 'floral-cluster',
      items: [item('ranunculus', 'standard', .9, '#EF977F'), blossom, daisy, blossom],
      description: 'A ranunculus, a daisy and two cherry blossoms' },
    { id: 'fruit', name: 'Berry cluster', kind: 'fruit-cluster',
      items: [item('strawberry', 'whole'), item('raspberry', 'single'), item('blueberry', 'single'),
        item('blackberry', 'single'), item('blueberry', 'single')],
      description: 'A strawberry, a raspberry, a blackberry and two blueberries' },
    { id: 'border', name: 'Bead border', kind: 'border', quantity: 16,
      items: [item('beads', 'classic')], description: 'Sixteen evenly spaced piping beads' }
  ].map(layout => Object.freeze({ ...layout, items: Object.freeze(layout.items),
    quantity: layout.quantity || layout.items.length }));
  const failure = reason => ({ ok: false, reason });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function candidates(layout, description) {
    // Shift a closed border by fractions of a single pitch. No duplicate endpoint.
    if (layout.kind === 'border') return Array.from({ length: 8 }, (_, i) => ({ start: i / (8 * layout.quantity) }));
    const corner = layout.id === 'corner';
    const result = [];
    // Place the focal flower/berry first. Sweep the supporting arc around it.
    // The corner variant stays on the diagonals of the square.
    const radius = corner ? [.66, .84] : [.50, .70, .86];
    const count = corner ? 4 : 8;
    const span = description.spacing / description.surface.width;
    for (const r of radius) for (let i = 0; i < count; i++) {
      const degrees = (corner ? 45 : 0) + i * 360 / count;
      const radians = degrees * Math.PI / 180;
      const reach = Math.max(.08, r - span * .36) * 50;
      for (const turn of (corner ? [60, 30, 90] : [layout.id === 'fruit' ? 90 : r === .50 ? 30 : r === .70 ? 120 : -60])) {
        result.push({ x: 50 + Math.cos(radians) * reach, y: 50 + Math.sin(radians) * reach,
          angle: turn - degrees });
      }
    }
    return result;
  }
  function rank(state, pieces, reading, description) {
    const centroid = pieces.reduce((p, a) => ({ x: p.x + a.x / pieces.length,
      y: p.y + a.y / pieces.length }), { x: 0, y: 0 });
    const ring = Boolean(description.path);
    const balance = Math.abs(distance(centroid, { x: 50, y: 50 }) - (ring ? 0 : 34));
    const pitch = description.actualSpacingM * description.units / description.surface.width * 100;
    const spacing = pieces.reduce((total, piece) => {
      const nearest = Math.min(...pieces.filter(p => p !== piece).map(p => distance(piece,p)));
      return total + Math.abs(nearest / pitch - 1);
    }, 0);
    const fixed = state.decorations.filter(p => p.surface !== 'side' && (p.tier || state.tiers) === description.tier);
    const gap = Math.min(100, ...fixed.flatMap(a => pieces.map(b => distance(a,b))));
    // Fidelity and zero movement are hard requirements. Remaining comparisons
    // are lexicographic, with sub-micro-unit noise rounded away. First tie wins.
    return [-reading.backdrop, reading.clearance, reading.visible, -balance, -spacing, gap].map(n => Math.round(n * 1e6));
  }
  function better(score, previous) {
    if (!previous) return true;
    const i = score.findIndex((value, index) => value !== previous[index]);
    return i >= 0 && score[i] > previous[i];
  }
  function create(options) {
    const engine = global.DecorationArrangements.create({ options });
    const placement = global.DecorationPlacement;
    function describe(intent, state) {
      const layout = layouts.find(entry => entry.id === intent?.id);
      if (!layout || intent.grouped) return failure('unsupported');
      if (layout.id === 'corner' && state.shape !== 'square') return failure('square');
      const tier = intent.tier ?? state.tiers;
      if (tier < state.tiers && layout.kind !== 'border') return failure('ledge');
      const items = intent.level ? layout.items.map(item=>({...item,
        scale:global.DecorationSizes.scale(item.type,item.variant,intent.level)})) : layout.items;
      const recipe = { kind: layout.kind, items, quantity: layout.quantity,
        tier: intent.tier, insetM: .00025 };
      // Keep the selected sizes. The catalog bounds determine a compact pitch,
      // with the final decision left to the existing occupied-core validator.
      const info = engine.describe(recipe, state);
      if (!info.ok) return info;
      if (info.templates.some(t => !t.behavior.supportedSurfaces.includes(tier < state.tiers ? 'tier_ledge' : 'top')))
        return failure('unsupported');
      if (layout.kind !== 'border') {
        const spans = info.templates.map(t => t.piece.scale * Math.max(t.variant.dimensions[0], t.variant.dimensions[2]));
        recipe.spacingM = Math.max(...spans.slice(1).map(s => (s + spans[0]) / 2)) * 1.04;
      }
      return { ...engine.describe(recipe, state), layout, recipe };
    }
    function validateScene(state) {
      const checked = engine.validateScene(state);
      if (!checked.ok) return checked;
      return placement.readingCheck(state, options).ok ? checked : failure('message');
    }
    function plan(state, intent, ids) {
      const info = describe(intent, state);
      if (!info.ok) return info;
      if (!placement.readingCheck(state, options).ok) return failure('existing-message');
      const base = engine.validateScene(state);
      if (!base.ok) return failure('existing-placement');
      const samples = candidates(info.layout, info);
      let best, bestScore, valid = 0, blocked = false;
      for (const sample of samples) {
        const result = engine.plan(state, { ...info.recipe, ...sample }, ids);
        if (!result.ok) {
          if (result.issues?.some(issue => ['coverage','message'].includes(issue.detail))) blocked = true;
          continue;
        }
        if (result.pieces.length !== info.quantity || result.pieces.some((p, i) => {
          const expected = info.templates[i % info.templates.length].piece;
          return p.id !== ids[i] || p.tier !== info.recipe.tier || p.surface !== 'top' ||
            ['type','variant','scale','tint','tilt'].some(k => p[k] !== expected[k]);
        })) return failure('fidelity');
        const scene = { ...state, decorations: result.decorations };
        const reading = placement.readingCheck(scene, options, info.quantity);
        if (!reading.ok) { blocked = true; continue; }
        valid++;
        const score = rank(state, result.pieces, reading, info);
        if (better(score, bestScore)) { best = result; bestScore = score; }
      }
      if (!best) return failure(blocked ? 'message' : 'space');
      return { ...best, summary: { ...best.summary, tried: samples.length, valid } };
    }
    return Object.freeze({ describe, plan, validateScene });
  }
  global.DecorationComposition = Object.freeze({ layouts: Object.freeze(layouts), create });
})(window);
