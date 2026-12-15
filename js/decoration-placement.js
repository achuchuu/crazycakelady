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

  // An oriented envelope is a reject-only broad phase for rounded parts.
  // Project their occupied cores onto the center line and the two local
  // ellipsoid gradients. Keep box support for rigid, non-rounded shapes.
  const rounded = new Set(['pearls','beads','rosette','swirl','macaron']);
  function coreRadius(part, axis, botanicalPair) {
    const body=part.body;
    if (!part.round) return projectRadius(body,axis);
    const r=body.axes.map((v,i)=>dot(v,axis)*body.radii[i]*
      (botanicalPair && i!==1 ? part.petalFactor : 1));
    return Math.hypot(...r);
  }
  function penetrates(a,b) {
    if (a.anchor.every((v,i)=>Math.abs(v-b.anchor[i])<epsilon)) return true;
    if (!boxesOverlap(a.body,b.body)) return false;
    if (!a.round && !b.round) return true;
    const delta=a.body.center.map((v,i)=>v-b.body.center[i]);
    const petals=a.petalFactor && b.petalFactor;
    const separates=axis=>Math.hypot(...axis)>epsilon && Math.abs(dot(axis,delta))>=
      coreRadius(a,axis,petals)+coreRadius(b,axis,petals)-epsilon*Math.hypot(...axis);
    if (separates(delta)) return false;
    for (const part of [a,b]) {
      if (!part.round) continue;
      const {axes,radii}=part.body;
      const weights=axes.map((axis,i)=>dot(axis,delta)/(radii[i]*radii[i]));
      if (separates([0,1,2].map(i=>axes.reduce((sum,v,j)=>sum+v[i]*weights[j],0)))) return false;
    }
    return true;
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
      return { anchor, contact: [anchor],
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
    const overlap=variant.behavior?.overlap;
    const factors = overlap?.coreFactors || categoryCore[category] || categoryCore.ornaments;
    const sideMount = side && variant.sidePlacementHint;
    const radius = variant.contactRadius;
    const samples = radius ? [[radius,0,0],[-radius,0,0],[0,radius,0],[0,-radius,0]] :
      supports?.[sideMount ? 'side' : 'top'] || [pose.bearing];
    // Flowers can spill over an edge. Test the actual small base rather than the petals.
    const contact = samples.map(point => transform(pose, point));
    const lowest = pose.low == null ? null : pose.low + pose.lift;
    // Stems are seated along -Z. Trailing fronds can extend below the
    // attachment in local Y without penetrating the surface.
    const penetration = variant.growth ? Math.max(0, high[2]-variant.origin[2])
      : Math.max(0, -(lowest ?? (sideMount ? 0 : low[1] - variant.origin[1])));
    const shellFactor = category === 'flowers' ? [.70, .83, .70] : category === 'foliage' ? factors : [1, 1, 1];
    return {
      anchor: pose.point, contact,
      // Petal-on-petal contact can reach the inner core. Rigid neighbors
      // retain the larger envelope. Neither changes seating or lettering.
      petalFactor: overlap?.mode==='soft-petal-envelope' ? factors[0] : null,
      round: overlap?.mode==='soft-petal-envelope' || overlap?.mode==='fruit-cluster-envelope' ||
        proxy?.type==='ellipsoid' || rounded.has(piece.type),
      penetration, pose,
      // Use the full petal envelope for reading clearance. The occupied
      // core remains the existing, softer rule between two flowers.
      reading: place.zones && box(transform(pose, midpoint), half.map(radius => radius * pose.scale), pose.axes, .007),
      body: box(transform(pose, midpoint), half.map((radius, axis) => radius * factors[axis] * pose.scale), pose.axes),
      shell: box(transform(pose, midpoint), half.map((radius, axis) => radius * shellFactor[axis] * pose.scale), pose.axes)
    };
  }

  function supported(spec, shape, place) {
    const { surface, above, piece, tier } = spec;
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
    if (shape.pose && shape.penetration > shape.pose.seatingDepth + Number.EPSILON)
      return false;
    return !place.stack.slice(0, place.tiers + 1).some((other, index) =>
      index !== tier && intersectsTier(shape.shell, other));
  }

  // Work in the lettering frame, independently of the customer's camera.
  // Solid supports must stay clear. A shallow reading zone also catches petals
  // which overhang the icing without intersecting the thin texture itself.
  function messageZones(state, stack) {
    if (!state.message?.trim()) return null;
    const details = global.CakeDetails;
    const layout = details?.messageGeometry?.(state);
    if (!layout?.body) {
      // Older standalone placement hosts do not include the texture renderer.
      const top = stack[state.tiers];
      const { upright, width, height, support } = geometry.messageLayout(top, top.halfSize, state.messageStyle);
      const body = upright
        ? box([0, top.top + (support + height) / 2, .008], [width/2, (support + height)/2, .017])
        : box([0, top.top + .008, 0], [width/2, .017, height/2]);
      return { solid: [body], text: [] };
    }
    const { frame, width, height, support, upright, body } = layout;
    const localBox = (point, radii) => box(frame.origin.map((n, axis) =>
      n + point.reduce((sum, value, i) => sum + value * frame.axes[i][axis], 0)), radii, frame.axes);
    const solid = layout.posts.map(([x,y,z,w,h,d]) => localBox([x,y,z], [w/2,h/2,d/2]));
    if (state.messageStyle === 'plaque') solid.push(body);
    const depth = width * (upright ? .10 : .18), margin = width * .018;
    const bands = details.messageBands(state).filter(line => line.across > 0);
    const text = bands.map(line => {
      const half = [line.across * width / 2 + margin, line.height * height / 2 + margin];
      return upright
        ? localBox([0, support + height * (.5 - line.offset), depth/2], [half[0], half[1], depth/2 + body.radii[2]])
        : localBox([0, depth/2, line.offset * height], [half[0], depth/2 + body.radii[1], half[1]]);
    });
    return { solid, text, bands, layout, views: readingViews(state, layout), contrast: details.messageContrast(state, layout) };
  }

  // Model-space approximation of the native 40-degree lens at default zoom.
  // Fit the structural sphere, independent of camera orbit and decoration loads.
  // Raise the standing inspection eye above the tier even on a tall stack.
  function readingViews(state, layout = global.CakeDetails.messageGeometry(state)) {
    const stack = geometry.getStack(state.shape, state.heightProfile);
    const centerY = (stack[state.tiers].top + stack[0].bottom) / 2;
    const radius = Math.hypot(stack[0].radiusXZ, centerY - stack[0].bottom);
    const distance = radius * Math.hypot(1, 1 / (Math.tan(Math.PI / 9) * .92));
    const pitch = layout?.upright ? .07 + Math.asin((layout.body.center[1] - centerY) / distance) : Math.PI/2;
    const eye = (yaw, angle) => [-Math.sin(yaw)*Math.cos(angle)*distance,
      centerY + Math.sin(angle)*distance, Math.cos(yaw)*Math.cos(angle)*distance];
    return { pitch, primary: eye(.60,.36), inspection: eye(0,pitch) };
  }
  const towards = (point, eye) => eye.map((n,i) => n - point[i]);

  // Slab intersections in the oriented envelope's own frame. Geometry wholly
  // behind the sampled lettering cannot mask it, even if its projection overlaps.
  function inFront(point, direction, body) {
    let near = 0, far = Infinity;
    const delta = body.center.map((n,i) => n - point[i]);
    for (let i = 0; i < 3; i++) {
      const distance = dot(delta, body.axes[i]), speed = dot(direction, body.axes[i]);
      const radius = body.radii[i];
      if (Math.abs(speed) < epsilon) {
        if (Math.abs(distance) > radius) return false;
        continue;
      }
      const a = (distance - radius) / speed, b = (distance + radius) / speed;
      near = Math.max(near, Math.min(a,b));
      far = Math.min(far, Math.max(a,b));
      if (near >= far) return false;
    }
    return far > epsilon;
  }

  function letteringSamples(zones) {
    if (!zones?.layout) return [];
    if (zones.samples) return zones.samples;
    const { points } = zones.layout;
    const samples = [];
    for (const band of zones.bands) {
      for (let row = -1; row <= 1; row++) for (let col = -6; col <= 6; col++) {
        const u = .5 + col * band.across / 12, v = .5 - band.offset + row * band.height / 2;
        const point = [0,1,2].map(i => points[i] + u*(points[i+3]-points[i]) + v*(points[i+9]-points[i]));
        samples.push({ point, primary: towards(point, zones.views.primary), inspection: towards(point, zones.views.inspection) });
      }
    }
    return zones.samples = samples;
  }
  function masks(shape, zones, inspection = false) {
    return letteringSamples(zones).some(ray => inFront(ray.point,
      inspection ? ray.inspection : ray.primary, shape.reading || shape.body));
  }

  // Separate optical advice from the original contact/occupied-core verdict.
  // The optional suffix is the set of freshly added pieces to score.
  function readingCheck(state, options, added = 0) {
    if (!added && !state.message?.trim()) return { ok: true, ids: [], lowContrast: false };
    const place = scene(state), { zones } = place;
    const geometric = [], primary = [], inspection = [], ids = [], shapes = [];
    let clearance = Infinity, visible = 0, backdrop = 0;
    if (state.message?.trim() && (!zones?.layout || zones.layout.reason))
      return { ok: false, reason: 'lettering', ids, geometric, primary, inspection, lowContrast: false };
    for (const piece of state.decorations) {
      const spec = pieceSpec(piece, place, options);
      const shape = spec && calculate(spec, place);
      if (!shape) return { ok: false, reason: 'geometry', ids, geometric, primary, inspection };
      shapes.push(shape);
      if (!zones) continue;
      const contact = obstruction(shape, zones);
      const front = masks(shape, zones), review = masks(shape, zones, true);
      if (contact) geometric.push(piece.id);
      if (front) primary.push(piece.id);
      if (review) inspection.push(piece.id);
      if (contact || front || review) ids.push(piece.id);
      if (added && shapes.length > state.decorations.length - added) {
        const body = shape.reading || shape.body;
        // A berry behind transparent standing lettering is not a collision.
        // Prefer fewer busy backgrounds when ranking equally unobstructed views.
        if (zones.layout.upright) for (const ray of letteringSamples(zones)) {
          for (const direction of [ray.primary, ray.inspection])
            if (inFront(ray.point, direction.map(n => -n), body)) backdrop++;
        }
        for (const band of zones.text) {
          const delta = body.center.map((n,i) => n - band.center[i]);
          const gap = Math.max(...band.axes.map((axis,i) =>
            Math.abs(dot(axis, delta)) - band.radii[i] - projectRadius(body, axis)));
          clearance = Math.min(clearance, gap);
        }
      }
    }
    if (added && !ids.length) {
      const views = zones?.views || readingViews(state, null);
      for (const shape of shapes.slice(-added)) {
        for (const eye of [views.primary, views.inspection]) {
          const point = shape.body.center, direction = towards(point, eye);
          const hidden = shapes.some(other => other !== shape && inFront(point, direction, other.body)) ||
            zones?.solid.some(body => inFront(point, direction, body)) ||
            place.stack.slice(1, state.tiers + 1).some(tier => {
              if (tier.top <= point[1]) return false;
              // Sample the ray segment through each higher tier for focal ranking.
              for (const y of [tier.bottom, (tier.top + tier.bottom)/2, tier.top]) {
                const t = (y - point[1]) / direction[1];
                if (t > 0 && geometry.containsFootprint(tier, point[0] + direction[0]*t, point[2] + direction[2]*t)) return true;
              }
              return false;
            });
          if (!hidden) visible++;
        }
      }
    }
    return { ok: !ids.length, ids, geometric, primary, inspection, lowContrast: Boolean(zones?.contrast?.low),
      clearance: Number.isFinite(clearance) ? clearance : 0, visible, backdrop };
  }

  function obstruction(shape, zones) {
    if (!zones) return null;
    if (zones.solid.some(body => boxesOverlap(shape.body, body))) return 'message';
    if (zones.text.some(body => boxesOverlap(shape.reading || shape.body, body))) return 'coverage';
    return null;
  }

  function scene(state, ignoreMessage = false) {
    const stack = geometry.getStack(state.shape, state.heightProfile);
    return { stack, tiers: state.tiers, blockers: [], zones: ignoreMessage ? null : messageZones(state, stack) };
  }

  function messageIssues(state, options) {
    if (!state.message?.trim()) return { ids: [], lowContrast: false };
    const place = scene(state);
    const { zones } = place;
    const ids = [];
    if (zones) for (const piece of state.decorations) {
      const spec = pieceSpec(piece, place, options);
      const shape = spec && calculate(spec, place);
      if (shape && obstruction(shape, zones)) ids.push(piece.id);
    }
    return { ids, lowContrast: Boolean(zones?.contrast?.low) };
  }

  function makeScene(state, exceptId, options) {
    const place = scene(state, true);
    for (const piece of state.decorations) {
      if (piece.id === exceptId)
        continue;
      const spec = pieceSpec(piece, place, options);
      const shape = spec && calculate(spec, place);
      if (shape) place.blockers.push(shape);
    }
    place.zones = messageZones(state, place.stack);
    return place;
  }

  function check(spec, place, allowCoverage = false, remember = false, protectViews = false) {
    if (!spec) return { reason: 'unsupported' };
    const shape = calculate(spec, place);
    if (!shape) return { reason: 'surface', detail: 'outside' };
    if (!supported(spec, shape, place)) return { reason: 'surface', detail: 'geometry' };
    const occupied = place.blockers.some(other=>penetrates(shape,other));
    if (occupied) return { reason: 'occupied', detail: 'collision' };
    const issue = obstruction(shape, place.zones);
    if (issue && !(allowCoverage && issue === 'coverage')) return { reason: 'occupied', detail: issue };
    if (protectViews && place.zones && (masks(shape, place.zones) || masks(shape, place.zones, true)))
      return { reason: 'occupied', detail: 'coverage' };
    if (remember) place.blockers.push(shape);
    return { piece: spec.piece };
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

  function invalidAnchor(state, piece) {
    if (!piece || ['x','y','u','v','scale','rotation','tilt'].some(k=>piece[k]!==undefined && !Number.isFinite(piece[k])) ||
        (piece.scale!==undefined && piece.scale<=0)) return {reason:'orientation'};
    if (piece.tier != null && (!Number.isInteger(piece.tier) || piece.tier < 1 || piece.tier > state.tiers))
      return { reason: 'tier' };
    if (piece.surface && !['top', 'side'].includes(piece.surface)) return { reason: 'unsupported' };
    if (piece.surface === 'side' ? piece.v <= 0 || piece.v >= 1 :
      piece.x < 0 || piece.x > 100 || piece.y < 0 || piece.y > 100) return { reason: 'surface', detail: 'outside' };
  }

  function validate(state, piece, { exceptId, options, allowCoverage = false } = {}) {
    const error = invalidAnchor(state, piece);
    if (error) return error;
    const place = makeScene(state, exceptId, options);
    return check(pieceSpec(piece, place, options), place, allowCoverage);
  }

  function find(state, piece, { exceptId, nearby = false, options, protectViews = false } = {}) {
    if (piece.tier != null && (!Number.isInteger(piece.tier) || piece.tier < 1 || piece.tier > state.tiers))
      return { reason: 'tier' };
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
      const result = check(attempt, place, false, false, protectViews);
      if (result.piece) return result;
      if (result.reason === 'occupied') occupied = true;
    }
    return { reason: occupied ? 'occupied' : 'surface', detail: occupied ? 'space' : 'geometry' };
  }

  // Rank anchors in model space. Balance the existing group around the front
  // of the wall or the top focal point, with a bias toward related pieces.
  function rankedAnchors(surface, ledge, side, fine, item, category, neighbors) {
    const center = side ? .5 : category === 'toppers' ? .42 : .61;
    const offset = u => side ? wrap(u + .25) - .5 : u - .5;
    const related = [], anchors = [];
    let sumX = 0, sumY = 0;
    for (const p of neighbors) {
      const x = offset(side ? p.u : p.x / 100);
      const y = (side ? p.v : p.y / 100) - center;
      sumX += x;
      sumY += y;
      if (p.type === item.type) related.push([x, y]);
    }
    function add(u, v) {
      const x = offset(u), y = v - center;
      let nearest = 1;
      for (const [a, b] of related) nearest = Math.min(nearest, (x-a)**2 + (y-b)**2);
      const imbalance = ((sumX+x)**2 + (sumY+y)**2) / (1 + neighbors.length);
      const score = imbalance + .4 * nearest + (side ? 2 : .15) * (x*x + y*y);
      anchors.push({ score, point: side ? { u, v } : { x: 100*u, y: 100*v } });
    }
    if (side) {
      const steps = fine ? 48 : 20;
      for (let i = 0; i < steps; i++)
        for (const v of fine ? [.2, .35, .5, .65, .8] : [.5, .28, .72])
          add((i + (fine ? .5 : 0)) / steps, v);
    } else if (ledge) {
      const steps = fine ? 64 : 24;
      for (let i = 0; i < steps; i++) {
        const [x,,z] = geometry.side(surface, (i + (fine ? .5 : 0)) / steps, .5).localPosition;
        for (const f of fine ? [.86, .925, .975] : [.9, .96])
          add(.5 + x*f/surface.width, .5 + z*f/surface.width);
      }
    } else {
      if (!fine) add(.5, center);
      const steps = fine ? 20 : 10;
      for (let i = 1; i < steps; i++) for (let j = 1; j < steps; j++)
        if (!fine || i%2 || j%2) add(i/steps, j/steps);
    }
    return anchors.sort((a, b) => a.score - b.score);
  }

  // Share one scene with the manual validator, including all existing blockers
  // and both reading views. A bounded search cannot prove geometric fullness.
  function suggest(state, input, options = [], anyTier = true) {
    const registry = global.DecorationCatalog;
    if (registry?.get(input?.type)?.category === 'foliage' &&
        registry.foliageCount(state.decorations) >= registry.foliageLimit)
      return {reason:'capacity', feedback:'The greenery limit has been reached.'};
    const error = invalidAnchor(state, input);
    if (error) return { ...error, feedback: explain(error.detail || error.reason) };
    const place = makeScene(state, null, options);
    const tiers = input.tier ? [input.tier] :
      Array.from({ length: anyTier ? state.tiers : 1 }, (_, i) => state.tiers - i);
    const groups = tiers.map(tier => ({
      tier, pieces: state.decorations.filter(p => (p.tier || state.tiers) === tier)
    }));
    // Give the crown the first cluster. Then favor less populated tiers so
    // small accents can reach the ledges before the top is completely packed.
    const load = group => group.pieces.length - (group.tier === state.tiers ? 2 : 0);
    const balanced = [...groups].sort((a, b) => load(a) - load(b));

    function search(item, quick = false) {
      const base = pieceSpec(item, place, options);
      if (!base || (item.variant != null && base.piece.variant !== item.variant))
        return { reason: 'unsupported' };
      if (['scale', 'rotation', 'tilt'].some(key => item[key] != null && base.piece[key] !== item[key]))
        return { reason: 'orientation' };
      const sides = base.variant?.placement.surfaces.includes('side');
      const surfaces = item.surface ? [item.surface] : sides ? ['top', 'side'] : ['top'];
      let message = false, collision = false;
      for (const fine of quick ? [false] : [false, true]) {
        for (const { tier, pieces } of base.category === 'toppers' ? groups : balanced) {
          const ledge = tier < state.tiers;
          const fixed = ledge || item.tier ? { tier } : {};
          for (const surface of surfaces) {
            const side = surface === 'side';
            const seed = { ...item, ...fixed, surface };
            const neighbors = pieces.filter(p => (p.surface === 'side') === side);
            const anchors = rankedAnchors(place.stack[tier], ledge, side, fine, item, base.category, neighbors);
            for (const { point } of anchors) {
              const spec = pieceSpec({ ...seed, ...point }, place, options);
              const result = check(spec, place, false, false, true);
              if (result.piece) return result;
              if (result.detail === 'coverage' || result.detail === 'message') message = true;
              if (result.detail === 'collision') collision = true;
            }
          }
        }
      }
      return { reason: message ? 'message' : collision ? 'space' : 'geometry' };
    }

    const result = search(input);
    if (result.piece) return result;
    if (['unsupported', 'orientation'].includes(result.reason))
      return { ...result, feedback: explain(result.reason) };
    const feedback = {
      message: 'No clear position found around your message.',
      space: 'No open spot found for this piece.',
      geometry: 'No supported position found for this piece.'
    }[result.reason];
    // A normal palette click rechecks the suggestion against the latest cake.
    for (const type of ['cherry_blossom', 'pearls', 'blueberry']) {
      const choice = options.find(x => x.type === type);
      const group = global.DecorationCatalog?.categories.find(c => c.id === choice?.category);
      if (!group || type === input.type) continue;
      const sizes=global.DecorationSizes;
      const level=sizes?.level(input);
      const scale=sizes?.scale(type,undefined,level);
      if (sizes && input.scale!==undefined && scale===undefined) continue;
      const alt = search({ id: input.id, type, tier: input.tier, surface: input.surface, scale }, true);
      if (alt.piece) return { ...result, alternative: alt.piece,
        feedback: feedback + ' ' + choice.name + ' fits here. Try it in ' + group.name + '.' };
    }
    return { ...result, feedback: feedback + ' No alternative found. Move or remove a piece, or change the cake size.' };
  }

  const limitMessage = n => 'The design file supports up to ' + n + ' decorations. Remove a piece to add another.';

  // A speculative composition shares the fixed scene and message samples.
  // Only accepted anchors block later candidates in this one trial.
  function trials(state, options) {
    const fixed = makeScene(state, null, options);
    return () => {
      const place = { ...fixed, blockers: fixed.blockers.slice() };
      return piece => invalidAnchor(state, piece) ||
        check(pieceSpec(piece, place, options), place, false, true, true);
    };
  }

  function validateAll(state, options, ignoreMessage = false) {
    // Each accepted shape becomes a blocker, so every pair is tested once.
    const place = scene(state, ignoreMessage);
    for (const piece of state.decorations) {
      const result = invalidAnchor(state, piece) || check(pieceSpec(piece, place, options), place, false, true);
      if (!result.piece) return { ...result, id: piece.id };
    }
    return { ok: true };
  }

  // A proposal never touches the live state. Start with the largest pieces,
  // try the reverse order if crowded, then validate the complete arrangement.
  function clearMessage(state, options) {
    const { ids } = readingCheck(state, options);
    if (!ids.length) return { reason: 'clear' };
    const affected = new Set(ids);
    const fixed = state.decorations.filter(piece => !affected.has(piece.id));
    const size = piece => {
      const definition = global.DecorationCatalog?.get(piece.type);
      return definition ? Math.max(...global.DecorationCatalog.variant(definition, piece.variant).dimensions) * piece.scale : 0;
    };
    const pieces = state.decorations.filter(piece => affected.has(piece.id)).sort((a, b) => size(b) - size(a));
    for (const order of pieces.length === 1 ? [pieces] : [pieces, [...pieces].reverse()]) {
      const draft = { ...state, decorations: [...fixed] };
      const moved = new Map();
      for (const piece of order) {
        const result = find(draft, piece, { nearby: true, options, protectViews: true });
        if (!result.piece) break;
        const { x, y, u, v } = result.piece;
        const next = piece.surface === 'side' ? { ...piece, u, v } : { ...piece, x, y };
        moved.set(piece.id, next);
        draft.decorations.push(next);
      }
      if (moved.size === ids.length && validateAll(draft, options).ok && readingCheck(draft, options).ok)
        return { decorations: state.decorations.map(p => moved.get(p.id) || p) };
    }
    return { reason: 'space' };
  }

  function explain(reason) {
    if (reason === 'outside') return 'Keep the base of the piece on the cake, away from the rim.';
    if (reason === 'geometry') return 'The piece touches an edge or another tier. Try a flatter angle or a wider tier.';
    if (reason === 'collision') return 'These pieces intersect too deeply. Move one slightly or choose a smaller size.';
    if (reason === 'message' || reason === 'coverage') return 'This position would cover the message. Move farther away or try the side.';
    if (reason === 'tier') return 'Choose an available tier on this cake.';
    if (reason === 'orientation') return 'Choose a size and angle within the limits shown for this piece.';
    if (reason === 'space') return 'There isn’t enough space here. Try another tier or move a nearby piece.';
    if (reason === 'unsupported') return 'This piece can’t attach to that surface. Try a tier top or choose another piece.';
    if (reason === 'surface') return 'This piece won’t fit there at its current size or angle. Try a wider tier, move the piece, or choose a smaller size.';
    return 'There’s no room for this piece here. Try another tier or surface, or move something already on the cake.';
  }

  global.DecorationPlacement = Object.freeze({ validate, find, suggest, trials, limitMessage, explain, messageIssues, readingCheck, readingViews, clearMessage, validateAll });
})(window);
