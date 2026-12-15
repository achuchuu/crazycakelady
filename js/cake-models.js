/* Native procedural geometry. Dimensions are preview units, independent of edible weight. */
(function (global) {
  'use strict';

  const baseWidth = 2.5;
  const widthStep = .8;
  const heightRatios = [.46, .49, .52, .55, .58];
  const tallRatio = .91;
  const boardWidth = baseWidth * 1.128;
  const boardHeight = .105;
  const roundSegments = 112;
  const cornerSegments = 12;
  const bevelSegments = 5;
  const descriptors = {};
  const modelCache = {};
  const epsilon = 1e-9;

  function outline(shape, half, corner) {
    const points = [];
    function add(angle, cx, cz) {
      const nx = Math.cos(angle), nz = Math.sin(angle);
      const previous = points[points.length - 1];
      const x = cx + corner * nx, z = cz + corner * nz;
      points.push({ x, z, nx, nz, distance: previous
        ? previous.distance + Math.hypot(x - previous.x, z - previous.z) : 0 });
    }
    if (shape === 'round') {
      for (let i = 0; i < roundSegments; i++)
        add(i * 2 * Math.PI / roundSegments, 0, 0);
    } else {
      const center = half - corner;
      for (let quadrant = 0; quadrant < 4; quadrant++) {
        const cx = quadrant === 0 || quadrant === 3 ? center : -center;
        const cz = quadrant < 2 ? center : -center;
        for (let i = 0; i <= cornerSegments; i++)
          add((quadrant + i / cornerSegments) * Math.PI / 2, cx, cz);
      }
    }
    const first = points[0], last = points[points.length - 1];
    const length = last.distance + Math.hypot(first.x - last.x, first.z - last.z);
    points.push({ ...first, distance: length });
    return points;
  }

  function rimProfile(height, lower, upper) {
    const rings = [];
    for (let i = 0; i <= bevelSegments; i++) {
      const angle = i * Math.PI / (2 * bevelSegments);
      rings.push({ y: lower * (1 - Math.cos(angle)), inset: lower * (1 - Math.sin(angle)),
        horizontal: Math.sin(angle), vertical: -Math.cos(angle) });
    }
    for (let i = 0; i <= bevelSegments; i++) {
      const angle = i * Math.PI / (2 * bevelSegments);
      rings.push({ y: height - upper + upper * Math.sin(angle), inset: upper * (1 - Math.cos(angle)),
        horizontal: Math.cos(angle), vertical: Math.sin(angle) });
    }
    // Give shared horizontal planes exact endpoints despite trigonometric rounding.
    rings[0] = { y: 0, inset: lower, horizontal: 0, vertical: -1 };
    rings[rings.length - 1] = { y: height, inset: upper, horizontal: 0, vertical: 1 };
    return rings;
  }

  function describe(shape, name, bottom, width, height) {
    const isBoard = name === 'board';
    const half = width / 2;
    const corner = shape === 'round' ? half : width * (isBoard ? .033 : .041);
    const rimLimit = Math.min(corner * .8, height * .24);
    const lower = Math.min(width * (isBoard ? .008 : .011), rimLimit);
    const upper = Math.min(width * (isBoard ? .009 : .014), rimLimit);
    const top = bottom + height;
    const perimeter = outline(shape, half, corner);
    return {
      name, shape, width, depth: width, height, bottom, top, corner, lower, upper,
      center: [0, bottom + height / 2, 0], halfSize: [half, half],
      bounds: [[-half, half], [bottom, top], [-half, half]],
      radiusXZ: Math.max(...perimeter.map(point => Math.hypot(point.x, point.z))),
      // Tier-local origin is the center of its base. Rotation/scaling are inherited from the assembly.
      translation: [0, bottom, 0],
      perimeter, perimeterLength: perimeter[perimeter.length - 1].distance,
      rings: rimProfile(height, lower, upper)
    };
  }

  function getStack(shape, profile = 'standard') {
    if (shape !== 'round' && shape !== 'square')
      return null;
    if (!descriptors[shape]) {
      const board = describe(shape, 'board', 0, boardWidth, boardHeight);
      let bottom = board.top;
      const tiers = heightRatios.map((ratio, index) => {
        const width = baseWidth * widthStep ** index;
        const tier = describe(shape, 'tier_' + (index + 1), bottom, width, width * ratio);
        bottom = tier.top;
        return tier;
      });
      const tall = describe(shape, 'tier_1', board.top, baseWidth, baseWidth * tallRatio);
      descriptors[shape] = { standard: [board, ...tiers], tall: [board, tall] };
    }
    return descriptors[shape][profile === 'tall' ? 'tall' : 'standard'];
  }

  function makeMesh(surface) {
    const { perimeter, perimeterLength, rings } = surface;
    const positions = [], normals = [], uvs = [], indices = [];
    const columns = perimeter.length;
    const half = surface.width / 2;
    const add = (x, y, z, nx, ny, nz, u, v) => {
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    };
    for (const ring of rings) {
      for (const point of perimeter) {
        add(point.x - point.nx * ring.inset, surface.bottom + ring.y, point.z - point.nz * ring.inset,
          point.nx * ring.horizontal, ring.vertical, point.nz * ring.horizontal,
          point.distance / perimeterLength, ring.y / surface.height);
      }
    }
    for (let row = 0; row + 1 < rings.length; row++) {
      for (let column = 0; column + 1 < columns; column++) {
        const a = row * columns + column, b = a + 1, c = a + columns, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    // Each cap owns a planar UV island. Its boundary welds to the bevel by position.
    for (const isTop of [false, true]) {
      const base = positions.length / 3;
      const y = isTop ? surface.top : surface.bottom;
      const inset = isTop ? surface.upper : surface.lower;
      const sign = isTop ? 1 : -1;
      add(0, y, 0, 0, sign, 0, .5, .5);
      for (const point of perimeter.slice(0, -1)) {
        const x = point.x - point.nx * inset, z = point.z - point.nz * inset;
        add(x, y, z, 0, sign, 0, .5 + x / (2 * half), .5 - sign * z / (2 * half));
      }
      const edgeCount = columns - 1;
      for (let i = 0; i < edgeCount; i++) {
        const a = base + 1 + i, b = base + 1 + (i + 1) % edgeCount;
        indices.push(base, isTop ? b : a, isTop ? a : b);
      }
    }
    return { name: surface.name, active: true, material: surface.name === 'board' ? 'board' : 'cake',
      surface, positions, normals, uvs, indices };
  }

  function footprintRadius(surface, x, z, inset) {
    // Intersect a ray with the exact tessellated cap or outer footprint.
    let radius = Infinity;
    const points = surface.perimeter;
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i], b = points[i + 1];
      const ax = a.x - a.nx * inset, az = a.z - a.nz * inset;
      const bx = b.x - b.nx * inset, bz = b.z - b.nz * inset;
      const nx = bz - az, nz = ax - bx;
      const crossing = nx * x + nz * z;
      if (crossing > epsilon)
        radius = Math.min(radius, (nx * ax + nz * az) / crossing);
    }
    return radius;
  }

  // Distance from an exterior point to the upper tier's widest footprint.
  function footprintDistance(surface, x, z) {
    if (within(surface, x, z, 0))
      return 0;
    let distance = Infinity;
    const points = surface.perimeter;
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i], b = points[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      distance = Math.min(distance, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return distance;
  }

  function within(surface, x, z, inset) {
    const distance = Math.hypot(x, z);
    return distance <= epsilon || distance <= footprintRadius(surface, x / distance, z / distance, inset) + epsilon;
  }

  function frame(surface, localPosition, normal, tangent, bitangent) {
    const position = localPosition.map((value, axis) => value + surface.translation[axis]);
    return { tier: surface.name, localPosition, position, normal, tangent, bitangent };
  }

  // Uses signed tier-local X/Z distances, in preview units. Missing points lie beyond the flat cap.
  function top(surface, x, z) {
    if (!surface || !Number.isFinite(x) || !Number.isFinite(z) || !within(surface, x, z, surface.upper))
      return null;
    return frame(surface, [x, surface.height, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
  }

  function percentToLocal(surface, x, y) {
    const half = surface.width / 2;
    return [(x / 50 - 1) * half, (y / 50 - 1) * half];
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  const normalized = values => {
    const length = Math.hypot(...values);
    return values.map(value => value / length);
  };

  function side(surface, u, v) {
    if (!surface || !Number.isFinite(u) || !Number.isFinite(v) || v < 0 || v > 1)
      return null;
    const wrapped = u % 1;
    const distance = (wrapped < 0 ? wrapped + 1 : wrapped) * surface.perimeterLength;
    const points = surface.perimeter;
    const last = points.findIndex(point => point.distance >= distance && point.distance > 0);
    const a = points[last - 1], b = points[last];
    const t = (distance - a.distance) / (b.distance - a.distance);
    const y = v * surface.height;
    const upper = surface.rings.findIndex(ring => ring.y >= y);
    const r0 = surface.rings[Math.max(0, upper - 1)], r1 = surface.rings[upper];
    const s = r0 === r1 ? 0 : (y - r0.y) / (r1.y - r0.y);
    const inset = lerp(r0.inset, r1.inset, s);
    const nx = lerp(a.nx, b.nx, t), nz = lerp(a.nz, b.nz, t);
    const horizontal = lerp(r0.horizontal, r1.horizontal, s);
    const normal = normalized([nx * horizontal, lerp(r0.vertical, r1.vertical, s), nz * horizontal]);
    const tangent = normalized([-nz, 0, nx]);
    const bitangent = [normal[1] * tangent[2], normal[2] * tangent[0] - normal[0] * tangent[2],
      -normal[1] * tangent[0]];
    return frame(surface, [lerp(a.x, b.x, t) - nx * inset, y, lerp(a.z, b.z, t) - nz * inset],
      normal, tangent, bitangent);
  }

  function regions(surface, above = null) {
    return {
      flatTop: { elevation: surface.top, inset: surface.upper },
      // Occlusion uses the upper tier's widest projection. Contact uses its actual bottom cap.
      occupiedTop: above ? { surface: above, contactInset: above.lower, projectionInset: 0 } : null,
      wall: [surface.bottom + surface.lower, surface.top - surface.upper],
      upperRim: [surface.top - surface.upper, surface.top],
      lowerRim: [surface.bottom, surface.bottom + surface.lower]
    };
  }

  function isTopExposed(surface, above, x, z) {
    return Boolean(top(surface, x, z)) && (!above || !within(above, x, z, 0));
  }

  function decorationPercent(surface, above, x, y) {
    const half = surface.width / 2;
    const [localX, localZ] = percentToLocal(surface, x, y);
    const distance = Math.hypot(localX, localZ);
    if (isTopExposed(surface, above, localX, localZ))
      return [x, y];
    const directionX = distance > epsilon ? localX / distance : 0;
    const directionZ = distance > epsilon ? localZ / distance : 1;
    const max = footprintRadius(surface, directionX, directionZ, surface.upper);
    const min = above ? footprintRadius(above, directionX, directionZ, 0) : 0;
    const clearance = Math.min(surface.width * .018, (max - min) / 3);
    const adjusted = Math.max(min + clearance, Math.min(max - clearance, distance));
    return [50 + 50 * directionX * adjusted / half, 50 + 50 * directionZ * adjusted / half];
  }

  function messageLayout(surface, halfSize, style) {
    const upright = style === 'topper';
    const width = Math.min(1.04, (Math.min(...halfSize) - (surface?.upper || 0)) * 1.5);
    return { upright, width, height: width * (upright ? .25 : .32), support: width * .055 };
  }

  function model(shape) {
    if (!modelCache[shape]) {
      const meshes = getStack(shape).map(makeMesh);
      const tall = [meshes[0], makeMesh(getStack(shape, 'tall')[1])];
      modelCache[shape] = { shape, tiers: meshes.length - 1, up_axis: 'Y', meshes, profiles: { tall } };
    }
    return modelCache[shape];
  }

  global.CakeGeometry = Object.freeze({ getStack, describe, top, side, regions, isTopExposed, footprintDistance, percentToLocal, decorationPercent, messageLayout, containsFootprint: within });
  global.CAKE_MODELS = Object.freeze({ get round() { return model('round'); }, get square() { return model('square'); } });
})(window);
