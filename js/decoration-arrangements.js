/* Workspace 2: pure arrangement proposals. No Builder, storage or renderer writes.
 * Distances ending in M use the existing 0.28 m asset-reference mapping, not a
 * physical/edible cake-size promise. All-or-nothing validation is intentional. */
(function (global) {
  'use strict';
  const VERSION = 1, EPS = 1e-7, RAD = Math.PI / 180;
  const wrap = x => ((x % 1) + 1) % 1;
  const yaw = x => Math.round(wrap(x / 360) * 360) % 360;
  const copy = x => JSON.parse(JSON.stringify(x));
  const fail = (reason, detail = {}) => ({ ok: false, reason, ...detail });
  const finite = (x, min, max) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
  const identifier = x => typeof x === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
  const rotate = (x, z, degrees) => {
    const c = Math.cos(degrees * RAD), s = Math.sin(degrees * RAD);
    return [c * x + s * z, -s * x + c * z];
  };
  const kinds = Object.freeze(['cluster', 'floral-cluster', 'floral-foliage', 'fruit-cluster',
    'circle', 'symmetric', 'repeat', 'cascade', 'border', 'side-pattern']);

  // Offset the ACTUAL convex tier polygon using inward half-planes. Unlike
  // subtracting normals at each vertex, this cannot invert a square corner
  // when the inset is greater than its authored rounding radius.
  function insetPath(surface, inset) {
    const outer = surface.perimeter.slice(0, -1).map(p => [p.x, p.z]);
    let points = outer.map(p => p.slice());
    for (let i = 0; i < outer.length && points.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = (b[1] - a[1]) / length, nz = (a[0] - b[0]) / length;
      const limit = nx * a[0] + nz * a[1] - inset;
      const next = [];
      for (let j = 0; j < points.length; j++) {
        const p = points[j], q = points[(j + 1) % points.length];
        const dp = nx * p[0] + nz * p[1] - limit, dq = nx * q[0] + nz * q[1] - limit;
        if (dp <= EPS) next.push(p);
        if ((dp <= EPS) !== (dq <= EPS)) {
          const t = dp / (dp - dq);
          next.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
        }
      }
      points = next;
    }
    points = points.filter((p, i) => Math.hypot(p[0] - points[(i + points.length - 1) % points.length][0],
      p[1] - points[(i + points.length - 1) % points.length][1]) > EPS);
    if (points.length < 3) return null;
    const segments = points.map((a, i) => {
      const b = points[(i + 1) % points.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { a, b, length, tangent: [(b[0] - a[0]) / length, (b[1] - a[1]) / length] };
    });
    const length = segments.reduce((n, s) => n + s.length, 0);
    // Begin at the point nearest the middle of the +X face, on either shape.
    let offset = 0, travelled = 0, distance = Infinity;
    for (const s of segments) {
      const t = Math.max(0, Math.min(1, ((surface.width / 2 - s.a[0]) * (s.b[0] - s.a[0]) -
        s.a[1] * (s.b[1] - s.a[1])) / s.length ** 2));
      const d = Math.hypot(s.a[0] + t * (s.b[0] - s.a[0]) - surface.width / 2,
        s.a[1] + t * (s.b[1] - s.a[1]));
      if (d < distance) { distance = d; offset = travelled + t * s.length; }
      travelled += s.length;
    }
    function at(fraction) {
      let d = wrap(fraction + offset / length) * length;
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        if (d > s.length + EPS) { d -= s.length; continue; }
        const t = Math.max(0, Math.min(1, d / s.length));
        let tangent = s.tangent;
        // Exact corners get ONE instance, turned along the tangent bisector.
        if (d < EPS || s.length - d < EPS) {
          const other = segments[(i + (d < EPS ? segments.length - 1 : 1)) % segments.length].tangent;
          const v = [tangent[0] + other[0], tangent[1] + other[1]], n = Math.hypot(...v);
          if (n > EPS) tangent = v.map(x => x / n);
        }
        return { x: s.a[0] + t * (s.b[0] - s.a[0]), z: s.a[1] + t * (s.b[1] - s.a[1]), tangent };
      }
      throw Error('Invalid perimeter sample.');
    }
    return { length, points, at };
  }

  function create(dependencies = {}) {
    const geometry = dependencies.geometry || global.CakeGeometry;
    const catalog = dependencies.catalog || global.DecorationCatalog;
    const placement = dependencies.placement || global.DecorationPlacement;
    if (!geometry || !catalog || typeof placement?.validate !== 'function')
      throw Error('Arrangement tools require the shared geometry, catalog and placement validator.');
    // The live Builder, the v1 codec and standalone fixtures use the same
    // transport ceiling. A standalone host may specify a smaller budget.
    const approval = dependencies.capacityApproval;
    const liveLimit = global.Builder?.getDesignCapacity?.();
    const transport = global.BuilderDesignCodec?.TRANSPORT_PIECES ?? 200;
    let capacity = liveLimit ?? transport;
    if (approval != null) {
      if (approval.version !== 1 || approval.owner !== 'workspace4' || approval.approved !== true ||
          !Number.isSafeInteger(approval.maxDecorations) || approval.maxDecorations < 1 || approval.maxDecorations > transport ||
          typeof approval.reference !== 'string' || !approval.reference.trim())
        throw Error('Invalid standalone capacity or approval reference.');
      capacity = liveLimit ?? approval.maxDecorations;
    }
    const foliageRights = dependencies.foliageRights || {};

    function structure(state) {
      if (!state || !['round', 'square'].includes(state.shape) || !Number.isInteger(state.tiers) ||
          state.tiers < 1 || state.tiers > 5 || !Array.isArray(state.decorations) ||
          (state.heightProfile != null && !['standard', 'tall'].includes(state.heightProfile)) ||
          (state.heightProfile === 'tall' && state.tiers !== 1)) return fail('invalid-state');
      if (state.message && state.messageAttachment && dependencies.messageBoundsReady !== true)
        return fail('message-integration-gate');
      const seen = new Set();
      for (const p of state.decorations) {
        if (!p || typeof p.id !== 'string' || !p.id || seen.has(p.id)) return fail('duplicate-or-missing-id');
        seen.add(p.id);
        if (p.tier != null && (!Number.isInteger(p.tier) || p.tier < 1 || p.tier > state.tiers))
          return fail('missing-tier', { id: p.id, tier: p.tier });
      }
      return { ok: true };
    }
    function faithful(input, normalized) {
      // Catch hidden clamping by an older/shared validator. Never accept a
      // silently resized, remapped, re-typed or relocated requested piece.
      for (const k of ['id', 'type', 'variant', 'surface', 'tier', 'scale', 'tilt', 'x', 'y', 'u', 'v']) {
        if (input[k] == null) continue;
        if (k === 'type' && catalog.get(input.type)?.id === normalized.type) continue;
        if (typeof input[k] === 'number' ? !finite(normalized[k], -Infinity, Infinity) ||
          Math.abs(input[k] - normalized[k]) > EPS : input[k] !== normalized[k]) return false;
      }
      return input.rotation == null || yaw(input.rotation) === normalized.rotation;
    }
    function validateScene(state) {
      const check = structure(state);
      if (!check.ok) return check;
      if (state.decorations.length > capacity)
        return fail('capacity', { required: state.decorations.length, allowed: capacity });
      const issues = [];
      for (const p of state.decorations) {
        const result = placement.validate(state, p, { exceptId: p.id, options: dependencies.options });
        if (!result.piece) issues.push({ id: p.id, reason: result.reason || 'placement', ...(result.detail ? { detail: result.detail } : {}) });
        else if (!faithful(p, result.piece)) issues.push({ id: p.id, reason: 'normalization-change' });
      }
      return issues.length ? fail('placement', { issues }) : { ok: true };
    }
    function validateBatch(state, additions, replacingIds = []) {
      const check = structure(state);
      if (!check.ok) return check;
      const replacing = new Set(replacingIds), live = new Set(state.decorations.map(p => p.id));
      if (replacing.size !== replacingIds.length || replacingIds.some(id => !live.has(id)) ||
          replacing.size && (additions.length !== replacing.size || additions.some(p => !replacing.has(p.id))))
        return fail('invalid-replacement');
      const existing = state.decorations.filter(p => !replacing.has(p.id));
      const ids = new Set(existing.map(p => p.id));
      for (const p of additions) {
        if (!p || (replacing.has(p.id) ? typeof p.id !== 'string' || !p.id : !identifier(p.id)) || ids.has(p.id)) return fail('duplicate-or-missing-id');
        ids.add(p.id);
      }
      // Replacements retain list order, which avoids unrelated UI/serialization churn.
      const byId = new Map(additions.map(p => [p.id, p]));
      const decorations = replacing.size ? state.decorations.map(p => byId.get(p.id) || p) : [...existing, ...additions];
      const result = validateScene({ ...state, decorations });
      return result.ok ? { ok: true, pieces: copy(additions), decorations: copy(decorations) } : result;
    }
    function template(input, scale) {
      const definition = input && catalog.get(input.type);
      if (!definition || definition.id !== input.type) return fail('unknown-asset', { type: input?.type });
      if (input.variant != null && !Object.hasOwn(definition.variants, input.variant)) return fail('unknown-variant');
      const variant = catalog.variant(definition, input.variant), behavior = variant.behavior;
      if (behavior?.version !== 1) return fail('behavior-metadata', { type: definition.id });
      const size = input.scale ?? scale;
      if (!finite(size, ...behavior.scaleRange)) return fail('scale', { type: definition.id, range: behavior.scaleRange });
      const tilt = input.tilt ?? 0, rotation = input.rotation ?? 0;
      if (!Number.isInteger(tilt) || !finite(tilt, ...behavior.tiltDegrees) || !finite(rotation, -36000, 36000))
        return fail('orientation');
      if (input.tint != null && (!variant.tintMaterial || !/^#[0-9a-f]{6}$/i.test(input.tint))) return fail('tint');
      return { ok: true, definition, variant, behavior, piece: { type: definition.id, variant: variant.id,
        scale: size, rotation: yaw(rotation), tilt, ...(input.tint ? { tint: input.tint.toUpperCase() } : {}) } };
    }
    function describe(recipe, state) {
      const check = structure(state);
      if (!check.ok) return check;
      if (!recipe || !kinds.includes(recipe.kind) || !Array.isArray(recipe.items) ||
          !recipe.items.length || recipe.items.length > capacity) return fail('recipe');
      const scale = recipe.scale ?? 1;
      const templates = recipe.items.map(p => template(p, scale));
      const invalid = templates.find(t => !t.ok);
      if (invalid) return invalid;
      const categories = templates.map(t => t.definition.category);
      if ((recipe.kind === 'floral-cluster' || recipe.kind === 'cascade') && categories.some(c => c !== 'flowers' && c !== 'foliage'))
        return fail('category', { expected: 'flowers or approved foliage' });
      if (recipe.kind === 'fruit-cluster' && categories.some(c => c !== 'fruit')) return fail('category', { expected: 'fruit' });
      if (['border', 'side-pattern'].includes(recipe.kind) && categories.some(c => c !== 'piping'))
        return fail('category', { expected: 'piping' });
      // These rear-mount concerns were identified but NOT fixed in Round 1.
      if (recipe.kind === 'side-pattern' && templates.some(t => ['bow', 'scroll', 'swag'].includes(t.definition.id)))
        return fail('asset-contact-gate', { assets: ['bow', 'scroll', 'swag'], owner: 'workspace1/workspace2' });
      for (const t of templates.filter(t => t.definition.category === 'foliage')) {
        const rights = foliageRights[t.definition.id + '/' + t.variant.id];
        if (!rights || rights.approved !== true || typeof rights.source !== 'string' || !rights.source.trim() ||
            typeof rights.usageRights !== 'string' || !rights.usageRights.trim())
          return fail('foliage-rights', { type: t.definition.id });
      }
      if (recipe.kind === 'floral-foliage' && (!categories.includes('flowers') || !categories.includes('foliage')))
        return fail('foliage-unavailable', { required: 'Registered real foliage mesh and documented usage rights' });
      const tier = recipe.tier == null ? state.tiers : recipe.tier;
      if (!Number.isInteger(tier) || tier < 1 || tier > state.tiers) return fail('missing-tier', { tier });
      const surface = geometry.getStack(state.shape, state.heightProfile)[tier];
      const units = geometry.getStack(state.shape, state.heightProfile)[1].width / .28;
      const direction = recipe.direction ?? 1, coverage = recipe.coverage ?? 1, start = recipe.start ?? 0;
      const angle = recipe.angle ?? 0, x = recipe.x ?? 50, y = recipe.y ?? 50;
      if (![1, -1].includes(direction) || !finite(coverage, .0001, 1) || !finite(start, 0, 1) ||
          !finite(angle, -36000, 36000) || !finite(x, 0, 100) || !finite(y, 0, 100)) return fail('coordinates');
      const spacingM = recipe.spacingM ?? Math.max(...templates.map(t =>
        t.piece.scale * Math.max(t.variant.placement.suggestedSpacingMeters || 0, Math.max(t.variant.dimensions[0], t.variant.dimensions[2]) * 1.12)));
      if (!finite(spacingM, .0001, 10)) return fail('spacing');
      const spacing = spacingM * units;
      let path = null, length = null;
      const side = ['cascade', 'side-pattern'].includes(recipe.kind);
      if (side && templates.some(t => !t.behavior.supportedSurfaces.includes('side'))) return fail('unsupported');
      if (recipe.kind === 'border') {
        const insetM = recipe.insetM ?? .001;
        if (!finite(insetM, 0, 1)) return fail('inset');
        const radius = Math.max(...templates.map(t => {
          const b = t.variant.bounds, o = t.variant.origin;
          return Math.hypot(Math.max(Math.abs(b[0][0] - o[0]), Math.abs(b[1][0] - o[0])),
            Math.max(Math.abs(b[0][2] - o[2]), Math.abs(b[1][2] - o[2]))) * t.piece.scale * units;
        }));
        path = insetPath(surface, surface.upper + radius + insetM * units + EPS);
        if (!path) return fail('surface');
        length = path.length * coverage;
      } else if (recipe.kind === 'side-pattern') length = surface.perimeterLength * coverage;
      else if (recipe.kind === 'circle') {
        const radiusM = recipe.radiusM ?? .08;
        if (!finite(radiusM, .0001, 1)) return fail('radius');
        length = 2 * Math.PI * radiusM * units * coverage;
      }
      const distribution = recipe.distribution ?? 'count';
      if (!['count', 'spacing'].includes(distribution) || (distribution === 'spacing' && length == null)) return fail('distribution');
      const closed = coverage === 1;
      // Spacing mode is a maximum desired pitch: close exactly, with the count
      // shown before commit. No tail is discarded and no endpoint is duplicated.
      const quantity = distribution === 'spacing'
        ? Math.max(closed ? 3 : 2, Math.ceil(length / spacing) + (closed ? 0 : 1)) : recipe.quantity;
      if (!Number.isSafeInteger(quantity) || quantity < 1) return fail('quantity');
      if (quantity + state.decorations.length > capacity)
        return fail('capacity', { required: quantity + state.decorations.length, requested: quantity, allowed: capacity });
      if (closed && length != null && quantity < 3) return fail('quantity', { minimum: 3 });
      // Never omit a requested ingredient by giving it zero occurrences.
      const slots = recipe.kind === 'symmetric' ? Math.ceil(quantity / 2) : quantity;
      if (slots < templates.length) return fail('quantity', { minimum: recipe.kind === 'symmetric' ? 2 * templates.length - 1 : templates.length });
      return { ok: true, templates, tier, surface, units, direction, coverage, start, angle, x, y,
        spacing, spacingM, path, length, side, closed, quantity,
        actualSpacingM: length == null ? spacingM : length / units / (closed ? quantity : Math.max(1, quantity - 1)) };
    }
    function plan(state, recipe, ids) {
      const d = describe(recipe, state);
      if (!d.ok) return d;
      if (!Array.isArray(ids) || ids.length !== d.quantity) return fail('ids', { required: d.quantity });
      const { templates, units, quantity: n, surface, spacing, direction, angle } = d;
      const center = geometry.percentToLocal(surface, d.x, d.y);
      const fixedTier = recipe.tier != null;
      let hex = [[0, 0]];
      if (['cluster', 'floral-cluster', 'fruit-cluster', 'floral-foliage'].includes(recipe.kind)) {
        const dirs = [[-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0], [0, 1]];
        for (let ring = 1; hex.length < n; ring++) {
          let q = ring, r = 0;
          for (const [dq, dr] of dirs) for (let k = 0; k < ring; k++) {
            if (hex.length < n) hex.push([q + r / 2, r * Math.sqrt(3) / 2]);
            q += dq; r += dr;
          }
        }
      }
      let cascadeTiers = 0;
      if (recipe.kind === 'cascade') {
        const endTier = recipe.endTier ?? 1;
        if (!Number.isInteger(endTier) || endTier < 1 || endTier > d.tier) return fail('missing-tier');
        cascadeTiers = d.tier - endTier + 1;
        if (n < cascadeTiers) return fail('quantity', { minimum: cascadeTiers });
        if (!finite(recipe.sweep ?? .08, 0, 1)) return fail('coverage');
      }
      const pieces = [];
      for (let i = 0; i < n; i++) {
        const templateIndex = recipe.kind === 'symmetric' ? (n % 2 && i === 0 ? 0 : n % 2 + Math.floor((i - n % 2) / 2)) : i;
        const t = templates[templateIndex % templates.length], p = { id: ids[i], ...t.piece, surface: d.side ? 'side' : 'top', x: 50, y: 50 };
        if (fixedTier) p.tier = d.tier;
        let px = 0, pz = 0, orientation = angle;
        const fraction = n === 1 ? 0 : i / (d.closed ? n : n - 1);
        if (recipe.kind === 'border') {
          const sample = d.path.at(d.start + direction * d.coverage * fraction);
          px = sample.x; pz = sample.z;
          orientation = Math.atan2(-direction * sample.tangent[1], direction * sample.tangent[0]) / RAD + angle;
        } else if (recipe.kind === 'side-pattern') {
          p.u = wrap(d.start + direction * d.coverage * fraction); p.v = recipe.v ?? .5;
          orientation = angle + (direction < 0 ? 180 : 0);
        } else if (recipe.kind === 'cascade') {
          let local = i, row = 0, count = 0;
          for (; row < cascadeTiers; row++) {
            count = Math.floor(n / cascadeTiers) + (row < n % cascadeTiers ? 1 : 0);
            if (local < count) break;
            local -= count;
          }
          p.tier = d.tier - row;
          p.u = wrap(d.start + direction * (recipe.sweep ?? .08) * (n === 1 ? 0 : i / (n - 1)));
          p.v = count === 1 ? .5 : .78 - .56 * local / (count - 1);
        } else if (recipe.kind === 'circle') {
          const theta = (d.start + direction * d.coverage * fraction) * Math.PI * 2;
          px = Math.cos(theta) * (recipe.radiusM ?? .08) * units;
          pz = Math.sin(theta) * (recipe.radiusM ?? .08) * units;
          orientation = -theta / RAD - direction * 90 + angle;
        } else if (recipe.kind === 'repeat') px = direction * (i - (n - 1) / 2) * spacing;
        else if (recipe.kind === 'symmetric') {
          const odd = n % 2, pair = Math.floor((i - odd) / 2), pairs = Math.floor(n / 2);
          if (odd && i === 0) { px = 0; pz = 0; }
          else { px = ((i - odd) % 2 ? -1 : 1) * spacing * (odd ? 1 : .5);
            pz = (pair - (pairs - 1) / 2) * spacing; }
        } else { px = hex[i][0] * spacing; pz = direction * hex[i][1] * spacing; }
        if (!d.side) {
          if (recipe.kind !== 'border') {
            [px, pz] = rotate(px, pz, angle);
            px += center[0]; pz += center[1];
          }
          p.x = 50 + px / surface.width * 100; p.y = 50 + pz / surface.width * 100;
          // Explicit rejection, rather than relying on the validator's clamp.
          if (!finite(p.x, 0, 100) || !finite(p.y, 0, 100)) return fail('surface', { index: i });
        } else if (!finite(p.v, .18, .82)) return fail('side-height');
        p.rotation = yaw(p.rotation + orientation);
        pieces.push(p);
      }
      const validated = validateBatch(state, pieces);
      return validated.ok ? { ...validated, summary: { version: VERSION, kind: recipe.kind, quantity: n,
        actualSpacingM: d.actualSpacingM, capacity, surface: d.side ? 'side' : 'top',
        cornerTreatment: recipe.kind === 'border' && state.shape === 'square' ? 'inset-polygon-bisector' : null } } : validated;
    }
    return Object.freeze({ version: VERSION, capacity, describe, plan, structure, template, insetPath, validateBatch, validateScene,
      geometry, catalog });
  }
  const messages = {
    capacity: 'This layout exceeds the design file limit. Reduce the quantity or remove a piece.',
    placement: 'The entire operation was rejected. One or more pieces lack support or overlap occupied geometry.',
    'missing-tier': 'A requested tier no longer exists. Choose a replacement explicitly; no piece was remapped.',
    'foliage-unavailable': 'No suitable standalone foliage is registered. Supply the real asset and its usage rights.',
    'foliage-rights': 'Foliage usage rights and source approval are required before this asset can be arranged.',
    'asset-contact-gate': 'This side-mounted piping asset needs its contact correction approved first.',
    'behavior-metadata': 'The category-specific Round 1 metadata is missing or unsupported.',
    surface: 'The requested layout does not fit on the selected surface at this size.',
    'normalization-change': 'Validation attempted to change a requested transform; the operation was rejected.'
  };
  global.DecorationArrangements = Object.freeze({ version: VERSION, kinds, create,
    explain: result => (messages[result.reason] || 'Operation rejected: ' + result.reason + '.') +
      (result.reason === 'capacity' ? ' Required: ' + result.required + '; approved: ' + result.allowed + '.' : '') });
})(window);
