/* Searches cake surfaces in model space. Never writes Builder state or changes the requested size. */
(function (global) {
  'use strict';

  const geometry = global.CakeGeometry;
  const assets = global.CakeDecorationAssets;
  const identity = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const wrap = value => ((value % 1) + 1) % 1;
  const epsilon = 1e-6;

  // Procedural pieces still used by older designs or reduced installations.
  // Bounds here are in scene units and match the fallback renderer's geometry.
  const builtIn = {
    flower: [.31, .16, .30, 'flowers'], pearl: [.09, .09, .09, 'ornaments'],
    candle: [.054, .235, .054, 'toppers'], star: [.28, .39, .026, 'toppers'],
    heart: [.28, .39, .026, 'toppers'], birthday: [.44, .285, .028, 'toppers'],
    strawberry: [.16, .151, .16, 'fruit'], macaron: [.18, .121, .18, 'ornaments'],
    sprinkles: [.36, .023, .36, 'ornaments']
  };
  const categoryCore = {
    flowers: [.81, .83, .81], foliage: [.64, .82, .64], fruit: [.86, .88, .86],
    ornaments: [.94, .94, .94], piping: [.92, 1, .92], toppers: [1, 1, 1]
  };

  function box(center, half, axes = identity, minimum = 0) {
    const radii = half.map(value => Math.max(minimum, value));
    return { center, radii, axes, extent: [0, 1, 2].map(axis =>
      radii.reduce((sum, radius, i) => sum + radius * Math.abs(axes[i][axis]), 0)) };
  }

  function projectRadius(box, axis) {
    return box.radii.reduce((sum, radius, i) => sum + radius * Math.abs(dot(box.axes[i], axis)), 0);
  }

  // Cheap axis-aligned rejection, followed by oriented-box separating axes.
  function boxesOverlap(a, b) {
    const delta = a.center.map((value, i) => value - b.center[i]);
    if (delta.some((value, i) => Math.abs(value) >= a.extent[i] + b.extent[i] - epsilon))
      return false;
    const tests = [...a.axes, ...b.axes, ...a.axes.flatMap(x => b.axes.map(y => cross(x, y)))];
    return tests.every(axis => dot(axis, axis) < epsilon ||
      Math.abs(dot(delta, axis)) < projectRadius(a, axis) + projectRadius(b, axis) - epsilon);
  }

  const footprintCache = new WeakMap();
  function footprint(surface) {
    if (!footprintCache.has(surface)) {
      const points = surface.perimeter.slice(0, -1);
      const project = axis => {
        let lo = Infinity, hi = -Infinity;
        for (const point of points) {
          const value = axis[0] * point.x + axis[2] * point.z;
          lo = Math.min(lo, value);
          hi = Math.max(hi, value);
        }
        return [lo, hi];
      };
      const axes = points.map((point, i) => {
        const next = points[(i + 1) % points.length];
        return [next.z - point.z, 0, point.x - next.x];
      });
      footprintCache.set(surface, { project, limits: axes.map(axis => [axis, project(axis)]) });
    }
    return footprintCache.get(surface);
  }

  function intersectsTier(body, surface) {
    const [x, y, z] = body.center, [ex, ey, ez] = body.extent;
    if (y - ey >= surface.top - epsilon || y + ey <= surface.bottom + epsilon ||
      Math.abs(x) - ex >= surface.width / 2 || Math.abs(z) - ez >= surface.depth / 2)
      return false;
    const data = footprint(surface);
    const overlaps = ([axis, [lo, hi]]) => {
      const projected = dot(body.center, axis), radius = projectRadius(body, axis);
      return projected + radius > lo + epsilon && projected - radius < hi - epsilon;
    };
    return data.limits.every(overlaps) && body.axes.map(([x,,z]) => [-z, 0, x])
      .filter(axis => dot(axis, axis) > epsilon).every(axis => overlaps([axis, data.project(axis)]));
  }

  function transform(pose, point) {
    const m = pose.matrix;
    return [0, 1, 2].map(axis => m[12+axis] + m[axis]*point[0] + m[4+axis]*point[1] + m[8+axis]*point[2]);
  }

  function pieceSpec(input, place, options) {
    const { stack, tiers } = place;
    const fixedTier = Number.isInteger(input.tier) ? clamp(input.tier, 1, tiers) : null;
    const tier = fixedTier || tiers;
    const surface = stack[tier], above = tier < tiers ? stack[tier + 1] : null;
    const registry = global.DecorationCatalog;
    const definition = registry?.get(input.type);
    if (definition) {
      const variant = registry.variant(definition, input.variant);
      if (input.surface === 'side' && !variant.placement.surfaces.includes('side'))
        return null;
      const piece = assets.normalize(input, definition, fixedTier, surface, above, false);
      const supports = global.DecorationContactData?.[definition.id + '/' + variant.id];
      return { piece, tier, surface, above, variant, supports, category: definition.category };
    }
    const kind = options?.find(item => item.type === input.type)?.kind ||
      global.BuilderCatalog?.decorationKinds[input.type] || input.type;
    const legacy = builtIn[kind];
    if (!legacy || input.surface === 'side')
      return null;
    const [width, height, depth, category] = legacy;
    const piece = { id: input.id, type: input.type,
      x: clamp(input.x ?? 50, 5, 95), y: clamp(input.y ?? 50, 5, 95),
      ...(fixedTier ? { tier: fixedTier, surface: 'top' } : {}) };
    // Older round-top saves use the 40%-radius editing constraint.
    if (!above && surface.shape === 'round' && Math.hypot(piece.x - 50, piece.y - 50) > 40)
      return null;
    return { piece, tier, surface, above, legacy: [width, height, depth], category };
  }

  function calculate(spec, place) {
    const { piece, surface, variant, supports, category } = spec;
    const side = piece.surface === 'side';
    if (!variant) {
      const anchor = geometry.top(surface, ...geometry.percentToLocal(surface, piece.x, piece.y))?.position;
      if (!anchor)
        return null;
      const [x, y, z] = anchor, [width, height, depth] = spec.legacy;
      return { anchor, contact: [anchor], anchorRadius: .024,
        body: box([x, y + height / 2, z], [width / 2, height / 2, depth / 2]),
        shell: box([x, y + height / 2, z], [width / 2, height / 2, depth / 2]) };
    }
    const pose = assets.attachment(piece, variant, surface, place.stack[1].width, supports);
    if (!pose)
      return null;
    const [low, high] = variant.bounds;
    const proxy = variant.placement.collisionProxy;
    const midpoint = (proxy?.center || low.map((value, i) => (value + high[i]) / 2))
      .map((value, i) => value - variant.origin[i]);
    const half = proxy?.radii || (proxy?.dimensions || variant.dimensions).map(value => value / 2);
    const factors = categoryCore[category] || categoryCore.ornaments;
    const sideMount = side && variant.sidePlacementHint;
    const samples = supports?.[sideMount ? 'side' : 'top'] || [pose.bearing];
    // Flowers can spill over an edge. Test the actual small base rather than the petals.
    const contact = samples.map(point => transform(pose, point));
    const lowest = supports?.low?.[piece.tilt + variant.placement.suggestedTiltDegrees];
    const penetration = sideMount ? 0 : Math.max(0, -(lowest ?? (low[1] - variant.origin[1])));
    const shellFactor = category === 'flowers' ? [.70, .83, .70] : category === 'foliage' ? factors : [1, 1, 1];
    return {
      anchor: pose.point, contact, anchorRadius: Math.max(.009, Math.min(.0045, half[0] * .5, half[2] * .5) * pose.scale),
      penetration, pose,
      body: box(transform(pose, midpoint), half.map((radius, axis) => radius * factors[axis] * pose.scale), pose.axes, .007),
      shell: box(transform(pose, midpoint), half.map((radius, axis) => radius * shellFactor[axis] * pose.scale), pose.axes)
    };
  }

  function supported(spec, shape, place) {
    const { surface, above, piece, tier, category } = spec;
    if (piece.surface === 'side') {
      const [bottom, top] = geometry.regions(surface).wall;
      // The bearing point meets the actual wall. Rear edges may stand off
      // around a curve, but they cannot sink deeply through the icing.
      const allowance = shape.pose.scale * (spec.variant.sidePlacementHint ? .006 : .004);
      if (shape.contact.some(([x, y, z]) => y < bottom - epsilon || y > top + epsilon ||
        geometry.containsFootprint(surface, x, z, allowance)))
        return false;
    } else if (![shape.anchor, ...shape.contact].every(([x,,z]) => geometry.isTopExposed(surface, above, x, z))) {
      return false;
    }
    // Tilt may seat a small portion in icing. Stem depth has its own allowance
    // and is already represented in the matrix.
    if (shape.penetration > (category === 'flowers' || category === 'foliage' ? .005 : .002))
      return false;
    return !place.stack.slice(0, place.tiers + 1).some((other, index) =>
      index !== tier && intersectsTier(shape.shell, other));
  }

  function makeScene(state, exceptId, options) {
    const place = { stack: geometry.getStack(state.shape, state.heightProfile), tiers: state.tiers };
    place.blockers = [];
    for (const piece of state.decorations) {
      if (piece.id === exceptId)
        continue;
      const spec = pieceSpec(piece, place, options);
      const shape = spec && calculate(spec, place);
      if (shape) place.blockers.push(shape);
    }
    if (state.message) {
      const top = place.stack[place.tiers];
      const { upright, width, height, support } = geometry.messageLayout(top, top.halfSize, state.messageStyle);
      const body = upright
        ? box([0, top.top + (support + height) / 2, .008], [width/2, (support + height)/2, .017])
        : box([0, top.top + .008, 0], [width/2, .017, height/2]);
      place.blockers.push({ body });
    }
    return place;
  }

  function check(spec, place) {
    if (!spec) return { reason: 'unsupported' };
    const shape = calculate(spec, place);
    if (!shape || !supported(spec, shape, place))
      return { reason: 'surface' };
    const occupied = place.blockers.some(other => boxesOverlap(shape.body, other.body) ||
      (other.anchor && Math.hypot(...other.anchor.map((value, i) => value - shape.anchor[i])) <
        other.anchorRadius + shape.anchorRadius));
    return occupied ? { reason: 'occupied' } : { piece: spec.piece };
  }

  function candidates(spec, nearby) {
    const { surface, piece } = spec;
    const side = piece.surface === 'side';
    const steps = side ? 80 : 40;
    const horizontal = side ? surface.perimeterLength : surface.width;
    const vertical = side ? surface.height - surface.upper - surface.lower : surface.width;
    const u = side ? (nearby ? piece.u : .25) : (nearby ? piece.x / 100 : .50);
    const v = side ? (nearby ? piece.v : .52) : (nearby ? piece.y / 100 : .61);
    const values = [];
    const add = (x, y) => {
      let dx = Math.abs(x - u);
      if (side) dx = Math.min(dx, 1 - dx);
      const distance = (dx * horizontal) ** 2 + ((y - v) * vertical) ** 2;
      values.push({ x, y, distance });
    };
    add(u, v);
    for (let row = 0; row <= 36; row++)
      for (let col = 0; col <= (side ? steps - 1 : steps); col++)
        add(col / steps, side ? .18 + .64 * row / 36 : row / 36);
    if (!side && spec.above) {
      // Sample the narrow annulus explicitly, including rounded square corners.
      const half = surface.width / 2;
      for (let i = 0; i < 120; i++) {
        const edge = geometry.side(surface, i / 120, .5).localPosition;
        for (const inset of [.035, .07, .105, .14])
          add(.5 + edge[0] / (2*half) * (1-inset), .5 + edge[2] / (2*half) * (1-inset));
      }
    }
    return values.sort((a, b) => a.distance - b.distance ||
      (side ? Math.abs(a.x - .25) - Math.abs(b.x - .25) : b.y - a.y))
      .map(({ x, y }) => side ? { u: wrap(x), v: y } : { x: x * 100, y: y * 100 });
  }

  function validate(state, piece, { exceptId, options } = {}) {
    const place = makeScene(state, exceptId, options);
    return check(pieceSpec(piece, place, options), place);
  }

  function find(state, piece, { exceptId, nearby = false, options } = {}) {
    const place = makeScene(state, exceptId, options);
    // Candidates own the anchor. A stale coordinate from another surface is
    // only a search preference, including for legacy procedural pieces.
    const preferred = pieceSpec(piece, place, options);
    const spec = preferred || pieceSpec({ ...piece, x: 50, y: 50 }, place, options);
    if (!spec) return { reason: 'unsupported' };
    let occupied = false;
    for (const anchor of candidates(spec, nearby)) {
      const attempt = pieceSpec({ ...piece, ...anchor }, place, options);
      if (!attempt) continue;
      const result = check(attempt, place);
      if (result.piece) return result;
      if (result.reason === 'occupied') occupied = true;
    }
    return { reason: occupied ? 'occupied' : 'surface' };
  }

  function explain(reason) {
    if (reason === 'unsupported') return 'This piece can’t attach to that surface. Try a tier top or choose another piece.';
    if (reason === 'surface') return 'This piece won’t fit there at its current size or angle. Try a wider tier, move the piece, or choose a smaller size.';
    return 'There’s no room for this piece here. Try another tier or surface, or move something already on the cake.';
  }

  global.DecorationPlacement = Object.freeze({ validate, find, explain });
})(window);
