/* Native WebGL attachments in the original cake coordinates.
 * Related primitives are combined by owner/color, so a flower uses a few draws.
 * DOM handles are selection aids; the real meshes use the scene's depth buffer. */
(function(global) {
  'use strict';
  const messagePaper = '#FFF8F0', messageDark = '#3B2418';
  const turn = degrees => ((degrees % 360) + 360) % 360;
  const messagePoint = (frame, point) => frame.origin.map((n, axis) =>
    n + point.reduce((sum, value, i) => sum + value * frame.axes[i][axis], 0));
  const messageVector = (frame, vector) => [0, 1, 2].map(axis =>
    vector.reduce((sum, value, i) => sum + value * frame.axes[i][axis], 0));

  // The optional attachment is an integration interface, not a second Builder
  // state store. Width/height/support are captured once in reference metres so
  // changing the target tier does not silently fit/shrink a positioned message.
  function normalizeMessageAttachment(input) {
    if (input == null) return null;
    if (typeof input !== 'object' || Array.isArray(input) || input.version !== 1 || input.surface !== 'top')
      throw Error('Unsupported message attachment.');
    const finite = (key, fallback, min, max) => {
      const value = input[key] == null ? fallback : input[key];
      if (!Number.isFinite(value) || value < min || value > max)
        throw Error('Invalid message ' + key + '.');
      return value;
    };
    if (input.tier != null && (!Number.isInteger(input.tier) || input.tier < 1))
      throw Error('Invalid message tier.');
    return { version: 1, surface: 'top', tier: input.tier ?? null,
      x: finite('x', 50, 0, 100), y: finite('y', 50, 0, 100),
      rotation: turn(finite('rotation', 0, -360000, 360000)), scale: finite('scale', 1, .25, 4),
      widthM: finite('widthM', NaN, .001, 1), heightM: finite('heightM', NaN, .001, 1),
      supportM: finite('supportM', 0, 0, 1) };
  }
  function messageSurfaces(state, supplied) {
    return supplied?.length ? supplied : global.CakeGeometry.getStack(state.shape, state.heightProfile).slice(1, state.tiers + 1);
  }
  const rawSurface = value => value.surface || value;
  function createMessageAttachment(state, supplied) {
    const surfaces = messageSurfaces(state, supplied);
    if (!surfaces.length) throw Error('A message needs at least one cake tier.');
    const top = rawSurface(surfaces[surfaces.length - 1]);
    const layout = global.CakeGeometry.messageLayout(top, top.halfSize, state.messageStyle);
    const units = rawSurface(surfaces[0]).width / .28;
    return normalizeMessageAttachment({ version: 1, surface: 'top', tier: null,
      widthM: layout.width / units, heightM: layout.height / units, supportM: layout.support / units });
  }
  function messageGeometry(state, supplied) {
    if (!state.message) return null;
    const geometry = global.CakeGeometry, surfaces = messageSurfaces(state, supplied);
    if (!surfaces.length) return { reason: 'missing-tier' };
    let attachment;
    try { attachment = normalizeMessageAttachment(state.messageAttachment); }
    catch (error) { return { reason: 'invalid-message-attachment', detail: error.message }; }
    const requestedTier = attachment?.tier || surfaces.length;
    // Preserve a visible preview and report the missing tier; never rewrite it.
    const tier = Math.min(requestedTier, surfaces.length), target = surfaces[tier - 1];
    const surface = rawSurface(target), halfSize = target.halfSize;
    const legacy = geometry.messageLayout(surface, halfSize, state.messageStyle);
    const scale = attachment?.scale || 1;
    const units = (rawSurface(surfaces[0]).width || halfSize[0] * 2) / .28 * scale;
    const width = attachment ? attachment.widthM * units : legacy.width;
    const height = attachment ? attachment.heightM * units : legacy.height;
    const support = attachment ? attachment.supportM * units : legacy.support;
    const x = attachment?.x ?? 50, z = attachment?.y ?? 50;
    const local = surface.shape ? geometry.percentToLocal(surface, x, z)
      : [(x / 50 - 1) * halfSize[0], (z / 50 - 1) * halfSize[1]];
    const topFrame = surface.shape ? geometry.top(surface, ...local) : null;
    const angle = (attachment?.rotation || 0) * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
    const frame = { origin: [local[0], topFrame?.position[1] ?? target.top, local[1]],
      axes: [[c, 0, -s], [0, 1, 0], [s, 0, c]] };
    const upright = legacy.upright, offset = .008 * scale, stem = .012 * scale;
    const points = (upright
      ? [[-width/2, support, offset], [width/2, support, offset], [width/2, support + height, offset], [-width/2, support + height, offset]]
      : [[-width/2, offset, height/2], [width/2, offset, height/2], [width/2, offset, -height/2], [-width/2, offset, -height/2]])
      .map(point => messagePoint(frame, point));
    const posts = upright ? [
      [-width*.30, support/2, 0, stem, support, stem],
      [width*.30, support/2, 0, stem, support, stem],
      [0, support, 0, width, stem, .014*scale]
    ] : [];
    const feet = upright ? [-1, 1].flatMap(sign => [-1, 1].flatMap(dx => [-1, 1].map(dz =>
      [sign*width*.30 + dx*stem/2, 0, dz*stem/2])))
      : [[-width/2, 0, -height/2], [-width/2, 0, height/2], [width/2, 0, -height/2], [width/2, 0, height/2]];
    const contact = feet.map(point => messagePoint(frame, point));
    // Same oriented-box representation and legacy safety thickness as Phase 1.
    const bottom = upright ? Math.min(0, support - stem/2) : 0;
    const highest = Math.max(support + height, support + stem/2);
    const radii = upright ? [Math.max(width/2, width*.30 + stem/2), (highest - bottom)/2, .017*scale]
      : [width/2, .017*scale, height/2];
    const center = messagePoint(frame, upright ? [0, (highest + bottom)/2, offset] : [0, offset, 0]);
    const extent = [0, 1, 2].map(axis => radii.reduce((sum, r, i) => sum + r*Math.abs(frame.axes[i][axis]), 0));
    const body = { center, radii, axes: frame.axes, extent };
    const above = tier < surfaces.length ? rawSurface(surfaces[tier]) : null;
    const reason = requestedTier > surfaces.length ? 'missing-tier'
      : surface.shape && (!topFrame || !contact.every(([px,,pz]) => geometry.isTopExposed(surface, above, px, pz))) ? 'surface' : null;
    // Only direct icing text uses the actual selected-tier pigment. Opaque
    // plaques have their own background; standing text receives a contrast outline.
    const backgroundColor = state.tierColors?.[tier - 1] || (tier === surfaces.length ? state.surfaceColor : null) || state.color || null;
    return { tier, requestedTier, attachment, frame, upright, width, height, support, points: points.flat(),
      normal: messageVector(frame, upright ? [0, 0, 1] : [0, 1, 0]), posts, contact, body,
      bounds: center.map((n, i) => [n - extent[i], n + extent[i]]), backgroundColor, reason };
  }

  // Share the 768 × 240 texture layout with placement. Only the most recent
  // string is cached, so moving pieces does not repeatedly measure the font.
  let measurement, lastLabel;
  function letteringLayout(message, lettering, transparent, drawing) {
    const simple = lettering === 'simple';
    const key = JSON.stringify([message, simple, transparent, global.document?.fonts?.status]);
    if (lastLabel?.key === key) return lastLabel;
    const token = simple ? '--font-body' : '--font-heading';
    const family = global.getComputedStyle?.(document.documentElement)?.getPropertyValue(token).trim()
      || (simple ? 'Arial' : 'Georgia');
    if (!drawing && !measurement) measurement = global.document?.createElement('canvas').getContext?.('2d');
    const context = drawing || measurement;
    let size = 78;
    const font = () => '600 ' + size + 'px ' + family;
    const measure = line => {
      if (!context?.measureText) return Array.from(line).length * size * .55;
      context.font = font();
      return context.measureText(line).width;
    };
    let lines = [message];
    if (transparent && measure(message) > 710) {
      // Prefer a balanced word break, including spaces after the midpoint.
      const breaks = [...message.matchAll(/\s+/gu)].map(match => match.index)
        .filter(i => i > 0 && i < message.trimEnd().length);
      const longest = i => Math.max(measure(message.slice(0, i)), measure(message.slice(i).trim()));
      const characters = Array.from(message);
      const split = breaks.length ? breaks.sort((a, b) => longest(a) - longest(b))[0]
        : characters.slice(0, Math.ceil(characters.length / 2)).join('').length;
      lines = [message.slice(0, split).trim(), message.slice(split).trim()];
    }
    while (size > 24 && lines.some(line => measure(line) > 710)) size--;
    const bands = lines.map((line, i) => ({
      across: Math.min(710, measure(line)) / 768,
      height: size / 240, offset: lines.length === 1 ? 0 : (i * 90 - 45) / 240
    }));
    lastLabel = { key, lines, bands, font: font() };
    return lastLabel;
  }

  // FontFaceSet.ready may resolve with the same status string after a late
  // load. Explicitly invalidate the single measurement cached by the renderer.
  function refreshLettering() { lastLabel = null; }

  function messageBands(state) {
    return letteringLayout(state.message, state.messageLettering, state.messageStyle !== 'plaque').bands;
  }

  function messageContrast(state, layout) {
    const requested = state.messageColor === 'ivory' ? messagePaper : state.messageColor === 'chocolate' ? messageDark : null;
    const recommended = CakeDetails.prototype.messageInk({ ...state, surfaceColor: layout.backgroundColor }, layout.upright);
    return { requested, recommended, low: Boolean(requested && requested !== recommended) };
  }

  class CakeDetails {
    constructor(gl, onAssetsChanged) {
      this.gl = gl;
      this.key = '';
      this.decorationKey = '';
      this.meshes = [];
      this.labels = [];
      this.text = null;
      this.messageStatus = null;
      this.decorationCount = 0;
      this.batch = null;
      this.instances = [];
      this.assetRevision = 0;
      this.assets = global.CakeDecorationAssets ? new global.CakeDecorationAssets.SceneAssets(gl, () => {
        this.assetRevision++;
        onAssetsChanged?.();
      }) : null;
      this.assetStatus = { loading: [], failed: [] };
    }
    deleteLabel(label) {
      if (!label)
        return;
      this.gl.deleteTexture(label.texture);
      this.gl.deleteBuffer(label.mesh.buffer);
      this.gl.deleteBuffer(label.mesh.index);
    }
    clear() {
      for (const mesh of this.meshes) {
        this.gl.deleteBuffer(mesh.buffer);
        this.gl.deleteBuffer(mesh.index);
      }
      for (const label of this.labels)
        this.deleteLabel(label);
      this.deleteLabel(this.text);
      this.meshes = [];
      this.labels = [];
      this.text = null;
      this.messageStatus = null;
      this.messageKey = null;
    }
    mesh(positions, normals, indices, color) {
      if (this.batch) {
        const key = color.join(',');
        const group = this.batch.get(key) || { positions: [], normals: [], indices: [], color };
        const offset = group.positions.length / 3;
        group.positions.push(...positions);
        group.normals.push(...normals);
        group.indices.push(...indices.map(index => index + offset));
        this.batch.set(key, group);
        return null;
      }
      const gl = this.gl, data = new Float32Array(positions.length * 2);
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      for (let vertex = 0; vertex < positions.length / 3; vertex++) {
        for (let axis = 0; axis < 3; axis++) {
          const value = positions[vertex * 3 + axis];
          data[vertex * 6 + axis] = value;
          data[vertex * 6 + axis + 3] = normals[vertex * 3 + axis];
          low[axis] = Math.min(low[axis], value);
          high[axis] = Math.max(high[axis], value);
        }
      }
      const mesh = {
        buffer: gl.createBuffer(), index: gl.createBuffer(), count: indices.length,
        color, bounds: low.map((value, axis) => [value, high[axis]]),
        material: 'detail', bottom: 0, top: 0, halfSize: [0, 0], square: false, contactCaster: null
      };
      if (!mesh.buffer || !mesh.index) {
        gl.deleteBuffer(mesh.buffer);
        gl.deleteBuffer(mesh.index);
        throw Error('Not enough graphics memory for decorations.');
      }
      this.meshes.push(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      return mesh;
    }
    ellipsoid(x, y, z, rx, ry, rz, color, angle = 0) {
      const positions = [], normals = [], indices = [], rows = 8, columns = 16;
      const cosine = Math.cos(angle), sine = Math.sin(angle);
      for (let row = 0; row <= rows; row++)
        for (let column = 0; column <= columns; column++) {
          const latitude = row / rows * Math.PI, longitude = column / columns * 2 * Math.PI;
          const vx = Math.sin(latitude) * Math.cos(longitude), vy = Math.cos(latitude);
          const vz = Math.sin(latitude) * Math.sin(longitude);
          positions.push(x + cosine * rx * vx - sine * rz * vz, y + ry * vy, z + sine * rx * vx + cosine * rz * vz);
          const nx = vx / rx, ny = vy / ry, nz = vz / rz, length = Math.hypot(nx, ny, nz);
          normals.push((cosine * nx - sine * nz) / length, ny / length, (sine * nx + cosine * nz) / length);
          if (row < rows && column < columns) {
            const index = row * (columns + 1) + column;
            indices.push(index, index + 1, index + columns + 1, index + 1, index + columns + 2, index + columns + 1);
          }
        }
      this.mesh(positions, normals, indices, color);
    }
    box(x, y, z, width, height, depth, color, frame = null) {
      const positions = [], normals = [], indices = [];
      const faces = [
        [[1, 0, 0], [1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]],
        [[-1, 0, 0], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]],
        [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
        [[0, -1, 0], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
        [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
        [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]
      ];
      for (const [normal, ...points] of faces) {
        const start = positions.length / 3;
        for (const point of points) {
          positions.push(x + point[0] * width / 2, y + point[1] * height / 2, z + point[2] * depth / 2);
          normals.push(...normal);
        }
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
      if (frame) {
        for (let i = 0; i < positions.length; i += 3) {
          positions.splice(i, 3, ...messagePoint(frame, positions.slice(i, i + 3)));
          normals.splice(i, 3, ...messageVector(frame, normals.slice(i, i + 3)));
        }
      }
      this.mesh(positions, normals, indices, color);
    }
    // A star/heart is a thin solid shape, not an image floating above the cake.
    extrude(points, x, y, z, depth, color) {
      const positions = [], normals = [], indices = [];
      const area = points.reduce((sum, point, i) => {
        const next = points[(i + 1) % points.length];
        return sum + point[0] * next[1] - next[0] * point[1];
      }, 0);
      if (area < 0)
        points = [...points].reverse();
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        let start = positions.length / 3;
        positions.push(x, y, z + depth / 2, x + a[0], y + a[1], z + depth / 2, x + b[0], y + b[1], z + depth / 2);
        normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1);
        indices.push(start, start + 1, start + 2);
        start = positions.length / 3;
        positions.push(x, y, z - depth / 2, x + b[0], y + b[1], z - depth / 2, x + a[0], y + a[1], z - depth / 2);
        normals.push(0, 0, -1, 0, 0, -1, 0, 0, -1);
        indices.push(start, start + 1, start + 2);
        const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
        start = positions.length / 3;
        positions.push(x + a[0], y + a[1], z - depth / 2, x + b[0], y + b[1], z - depth / 2, x + b[0], y + b[1], z + depth / 2, x + a[0], y + a[1], z + depth / 2);
        for (let j = 0; j < 4; j++)
          normals.push(dy / length, -dx / length, 0);
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
      this.mesh(positions, normals, indices, color);
    }
    // Closed, cupped petal shells retain depth/culling during underside inspection.
    petal(x, y, z, angle, length, width, lift, color) {
      const p = [], n = [], ix = [], rows = 7, columns = 8;
      const c = Math.cos(angle), s = Math.sin(angle);
      const point = (u, v, side) => {
        const breadth = Math.sin(Math.PI * (.04 + .92 * u)) * width;
        const along = u * length;
        const across = v * breadth;
        const height = lift * u * u + .022 * v * v * Math.sin(Math.PI * u)
          + .003 * Math.sin(u * Math.PI * 3 + v * 2) + side * .002;
        return [x + c * along - s * across, y + height, z + s * along + c * across];
      };
      for (const side of [1, -1]) {
        const base = p.length / 3;
        for (let r = 0; r <= rows; r++) for (let col = 0; col <= columns; col++) {
          const u = r / rows, v = col / columns * 2 - 1;
          const pos = point(u, v, side), du = point(u + .001, v, side), dv = point(u, v + .001, side);
          const a = du.map((q, i) => q - pos[i]), b = dv.map((q, i) => q - pos[i]);
          const normal = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
          const scale = -side / (Math.hypot(...normal) || 1);
          p.push(...pos); n.push(...normal.map(value => value * scale));
          if (r < rows && col < columns) {
            const i = base + r * (columns + 1) + col;
            const triangles = [i, i+columns+1, i+1, i+1, i+columns+1, i+columns+2];
            ix.push(...(side === -1 ? triangles : [triangles[0],triangles[2],triangles[1],triangles[3],triangles[5],triangles[4]]));
          }
        }
      }
      const count = (rows+1)*(columns+1);
      const edge = [];
      for(let j=0;j<=columns;j++) edge.push(j);
      for(let r=1;r<=rows;r++) edge.push(r*(columns+1)+columns);
      for(let j=columns-1;j>=0;j--) edge.push(rows*(columns+1)+j);
      for(let r=rows-1;r>0;r--) edge.push(r*(columns+1));
      for(let j=0;j<edge.length;j++) {const a=edge[j], b=edge[(j+1)%edge.length];ix.push(a,b,a+count,b,b+count,a+count);}
      this.mesh(p, n, ix, color);
    }
    flower(x, y, z) {
      const leaf = [.40, .53, .36];
      this.ellipsoid(x - .12, y + .018, z + .04, .14, .012, .038, leaf, -.3);
      this.ellipsoid(x + .10, y + .018, z + .06, .13, .012, .036, leaf, .7);
      for (let ring = 0; ring < 3; ring++) {
        const count = [9,7,5][ring], radius = [.015,.012,.006][ring];
        for (let i = 0; i < count; i++) {
          const a = i / count * Math.PI * 2 + ring * .47;
          this.petal(x + Math.cos(a)*radius, y + .022 + ring*.019, z + Math.sin(a)*radius,
            a, [.18,.125,.075][ring], [.065,.049,.032][ring], [.045,.06,.065][ring],
            [[.91,.64,.62],[.96,.75,.70],[.96,.75,.70]][ring]);
        }
      }
      this.ellipsoid(x, y + .085, z, .023, .018, .023, [.86, .65, .32]);
    }
    lathe(x,y,z,profile,color) {
      const positions=[],normals=[],indices=[],columns=24;
      for(let row=0;row<profile.length;row++) {
        const [height,radius]=profile[row];
        const before=profile[Math.max(0,row-1)],after=profile[Math.min(profile.length-1,row+1)];
        const slope=(after[1]-before[1])/Math.max(.0001,after[0]-before[0]);
        for(let col=0;col<=columns;col++) {
          const a=col/columns*Math.PI*2,nx=Math.cos(a),nz=Math.sin(a),length=Math.hypot(1,slope);
          positions.push(x+radius*nx,y+height,z+radius*nz);normals.push(nx/length,-slope/length,nz/length);
          if(row<profile.length-1 && col<columns){const i=row*(columns+1)+col;indices.push(i,i+columns+1,i+1,i+1,i+columns+1,i+columns+2);}
        }
      }
      this.mesh(positions,normals,indices,color);
    }
    addPiece(kind, x, y, z) {
      const cream = [1, .973, .94], gold = [.79, .62, .27];
      if (kind === 'flower')
        this.flower(x, y, z);
      else if (kind === 'pearl')
        this.ellipsoid(x, y + .045, z, .045, .045, .045, cream);
      else if (kind === 'candle') {
        this.lathe(x,y,z,[[0,0],[0,.027],[.18,.027],[.18,0]],[.98,.86,.77]);
        this.box(x,y+.188,z,.006,.02,.006,[.24,.18,.14]);
        this.ellipsoid(x, y + .205, z, .019, .03, .019, [1, .64, .2]);
      }
      else if (kind === 'star' || kind === 'heart') {
        this.box(x, y + .09, z, .015, .18, .015, gold);
        const points = [];
        const count = kind === 'star' ? 10 : 40;
        for (let i = 0; i < count; i++) {
          const angle = Math.PI / 2 + i / count * Math.PI * 2;
          if (kind === 'star') {
            const radius = i % 2 ? .065 : .14;
            points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
          }
          else {
            const t = i / count * Math.PI * 2;
            points.push([Math.pow(Math.sin(t), 3) * .14,
            (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 * .14]);
          }
        }
        this.extrude(points, x, y + .25, z, .025, kind === 'star' ? gold : [.84, .43, .46]);
      }
      else if (kind === 'strawberry') {
        this.lathe(x,y,z,[[0,0],[.02,.024],[.06,.052],[.10,.064],[.13,.05],[.143,0]],[.72,.18,.18]);
        for(let row=0;row<3;row++)for(let i=0;i<5;i++){
          const angle=i/5*Math.PI*2+row*.5,radius=[.031,.054,.061][row];
          this.ellipsoid(x+Math.cos(angle)*radius,y+.03+row*.033,z+Math.sin(angle)*radius,.003,.005,.003,[.93,.79,.49]);
        }
        for (let i = 0; i < 5; i++) {
          const angle = i / 5 * Math.PI * 2;
          this.ellipsoid(x + Math.cos(angle) * .035, y + .143, z + Math.sin(angle) * .035, .045, .008, .018, [.35, .5, .27], angle);
        }
      }
      else if (kind === 'macaron') {
        this.ellipsoid(x, y + .034, z, .09, .034, .09, [.83, .65, .71]);
        this.ellipsoid(x, y + .06, z, .085, .014, .085, cream);
        this.ellipsoid(x, y + .087, z, .09, .034, .09, [.89, .72, .77]);
      }
      else if (kind === 'sprinkles') {
        const colors = [[.9, .55, .5], [.91, .78, .48], [.48, .66, .6], [.69, .58, .76]];
        for (let i = 0; i < 12; i++) {
          const angle = i * 2.39996, radius = .035 + Math.sqrt(i / 12) * .12;
          this.box(x + Math.cos(angle) * radius, y + .012, z + Math.sin(angle) * radius, i % 2 ? .012 : .035, .014, i % 2 ? .035 : .012, colors[i % colors.length]);
        }
      }
      else if (kind === 'birthday') {
        this.box(x - .10, y + .075, z, .012, .15, .012, gold);
        this.box(x + .10, y + .075, z, .012, .15, .012, gold);
        this.box(x, y + .21, z, .44, .15, .025, cream);
      }
    }
    async waitForAssets(pieces) {
      if (!this.assets)
        return;
      const catalog = global.DecorationCatalog;
      const variants = new Set();
      for (const piece of pieces) {
        const definition = catalog.get(piece.type);
        if (definition)
          variants.add(catalog.variant(definition, piece.variant));
      }
      const loaded = await Promise.all([...variants].map(variant => this.assets.request(variant).promise));
      if (this.assets.disposed || loaded.some(mesh => !mesh))
        throw Error('Some decorations could not load. Retry the decoration preview before downloading.');
      for (const variant of variants)
        if (!this.assets.gpu(variant))
          throw Error('Some decorations could not draw. Retry the decoration preview before downloading.');
    }
    update(state, top, options, surfaces = [top]) {
      const shape = surfaces.map(surface => [surface.square, surface.top, ...surface.halfSize]);
      const decorationKey = JSON.stringify([state.decorations, shape, options]);
      const messageKey = JSON.stringify([state.message, state.messageStyle, state.messageLettering,
        state.messageColor, state.surfaceColor, state.messageAttachment, state.tierColors, state.color]);
      const key = JSON.stringify([decorationKey, this.assetRevision, messageKey]);
      if (key === this.key)
        return;
      const sameDecorations = decorationKey === this.decorationKey;
      // An asynchronous asset arrival changes the instance list only. Keep
      // the existing lettering texture and any standing supports together.
      const reuseLabels = sameDecorations && this.messageKey === messageKey;
      if (!reuseLabels) {
        const keep = sameDecorations ? this.meshes.splice(0, this.decorationCount) : [];
        const keepLabels = sameDecorations ? this.labels.splice(0) : [];
        this.clear();
        this.meshes = keep;
        this.labels = keepLabels;
      }
      this.key = key;
      this.decorationKey = decorationKey;
      this.instances = [];
      this.assetStatus = { loading: [], failed: [] };
      const foliage = new Set();
      for (const piece of state.decorations || []) {
        const tier = Math.min(surfaces.length, Math.max(1, piece.tier || surfaces.length));
        const surface = surfaces[tier - 1] || top;
        const catalog = global.DecorationCatalog;
        const definition = catalog?.get(piece.type);
        if (definition && (!this.assets || !surface.surface)) {
          if (!this.assetStatus.failed.includes(definition.name)) this.assetStatus.failed.push(definition.name);
          continue;
        }
        if (definition) {
          const api = global.CakeDecorationAssets;
          const variant = catalog.variant(definition, piece.variant);
          if (variant.growth) foliage.add(variant.mesh);
          const record = this.assets.request(variant);
          const mesh = this.assets.gpu(variant);
          const pose = piece.variant ? piece
            : api.normalize(piece, definition, piece.tier, surface.surface, surfaces[tier]?.surface);
          const supports = global.DecorationContactData?.[definition.id + '/' + variant.id];
          const placement = api.attachment(pose, variant, surface.surface, surfaces[0].surface.width, supports);
          if (placement) this.instances.push({ ...placement, mesh, owner: piece.id, anchorTier: tier,
            tint: piece.tint ? api.colorLinear(piece.tint) : null, defaultTint: variant.defaultTintLinear });
          if (!mesh || !placement) {
            const names = record.error || !placement ? this.assetStatus.failed : this.assetStatus.loading;
            if (!names.includes(definition.name)) names.push(definition.name);
          }
          continue;
        }
        if (sameDecorations)
          continue;
        const option = options.find(item => item.type === piece.type);
        if (!option)
          continue;
        const geometry = global.CakeGeometry;
        const [localX, localZ] = surface.surface ? geometry.percentToLocal(surface.surface, piece.x, piece.y)
          : [(piece.x / 50 - 1) * surface.halfSize[0], (piece.y / 50 - 1) * surface.halfSize[1]];
        const anchor = surface.surface ? geometry.top(surface.surface, localX, localZ)?.position
          : [localX, surface.top, localZ];
        if (!anchor)
          continue;
        const [x, elevation, z] = anchor;
        const y = elevation + .008;
        this.batch = new Map();
        this.addPiece(option.kind, x, y, z);
        const groups = [...this.batch.values()];
        this.batch = null;
        for (const group of groups) {
          const mesh = this.mesh(group.positions, group.normals, group.indices, group.color);
          mesh.owner = piece.id;
          mesh.anchorTier = tier;
        }
        if (option.kind === 'birthday') {
          const label = this.makeLabel('Happy Birthday', [x - .22, y + .135, z + .014, x + .22, y + .135, z + .014,
          x + .22, y + .285, z + .014, x - .22, y + .285, z + .014], [0, 0, 1]);
          if (label) {
            label.tier = tier;
            label.mesh.owner = piece.id;
            this.labels.push(label);
          }
        }
      }
      this.assets?.retainFoliage?.(foliage);
      if (!reuseLabels) {
        this.decorationCount = this.meshes.length;
        if (state.message) this.makeMessage(state, top, surfaces);
        this.messageKey = messageKey;
      }
    }
    makeLabel(message, points, normal, appearance = {}) {
      const gl = this.gl, canvas = document.createElement('canvas');
      // WebGL 1 needs power-of-two dimensions for mipmaps. Keep all layout
      // and obstruction measurements in the original 768 × 240 space.
      canvas.width = 1024;
      canvas.height = 256;
      const context = canvas.getContext('2d');
      if (!context)
        throw Error('Lettering needs a working canvas.');
      context.scale?.(canvas.width / 768, canvas.height / 240);
      const transparent=appearance.transparent===true;
      if(!transparent){context.fillStyle=messagePaper;context.fillRect(0,0,768,240);}
      else context.clearRect(0,0,768,240);
      context.fillStyle=appearance.color || '#3B2418';
      context.textAlign='center';context.textBaseline='middle';
      const { lines, font } = letteringLayout(message, appearance.lettering, transparent, context);
      context.font = font;
      if(transparent){context.shadowColor='rgba(59,36,24,.28)';context.shadowBlur=2;context.shadowOffsetY=2;}
      // Keep the requested ink where the canvas can supply its contrasting edge.
      if (appearance.outline && appearance.requested && context.strokeText)
        context.fillStyle = appearance.requested;
      if (appearance.outline) {
        context.strokeStyle = [messagePaper, '#FFFFFF'].includes(context.fillStyle.toUpperCase()) ? messageDark : messagePaper;
        context.lineWidth = 6;
        context.lineJoin = 'round';
      }
      lines.forEach((line, index) => {
        const baseline = lines.length === 1 ? 120 : 75 + index * 90;
        if (appearance.outline) context.strokeText?.(line, 384, baseline, 710);
        context.fillText(line, 384, baseline, 710);
      });
      const mesh = this.mesh(points, [...normal, ...normal, ...normal, ...normal], [0, 1, 2, 0, 2, 3], [1, .973, .94]);
      this.meshes.pop();
      const texture = gl.createTexture();
      if (!texture) {
        gl.deleteBuffer(mesh.buffer);
        gl.deleteBuffer(mesh.index);
        throw Error('Message texture could not be allocated.');
      }
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        // Filter coverage together with the ink, including at oblique angles.
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.generateMipmap?.(gl.TEXTURE_2D);
        return { mesh, texture };
      } catch (error) {
        this.deleteLabel({mesh, texture});
        throw error;
      } finally {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      }
    }
    messageInk(state, upright) {
      const hex = value => /^#[0-9a-f]{6}$/i.test(value || '') ? value
        : /^#[0-9a-f]{3}$/i.test(value || '') ? '#' + [...value.slice(1)].map(c => c + c).join('') : '#F6E1DC';
      const luminance = value => {
        const channels = [1, 3, 5].map(i => parseInt(hex(value).slice(i, i + 2), 16) / 255)
          .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
        return channels[0]*.2126 + channels[1]*.7152 + channels[2]*.0722;
      };
      const requested = state.messageColor === 'ivory' ? messagePaper : state.messageColor === 'chocolate' ? messageDark : null;
      // A transparent standing label has no single camera-independent backdrop.
      // Pair its requested ink with the opposite outline in makeLabel instead.
      if (upright) return requested || messageDark;
      const background = luminance(state.messageStyle === 'piped' ? state.surfaceColor : messagePaper);
      const ratio = value => {
        const foreground = luminance(value);
        return (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05);
      };
      if (requested && ratio(requested) >= 4.5) return requested;
      const themed = ratio(messageDark) >= ratio(messagePaper) ? messageDark : messagePaper;
      // Mid-tone icing can have insufficient contrast with BOTH themed inks.
      return ratio(themed) >= 4.5 ? themed : ratio('#000000') >= ratio('#FFFFFF') ? '#000000' : '#FFFFFF';
    }
    makeMessage(state, top, surfaces = [top]) {
      const layout = messageGeometry(state, surfaces);
      this.messageStatus = layout?.reason || null;
      if (!layout?.points) return;
      const first = this.meshes.length;
      for (const post of layout.posts)
        this.box(...post, [.70, .53, .32], layout.frame);
      for (const mesh of this.meshes.slice(first)) mesh.anchorTier = layout.tier;
      const ink = messageContrast(state, layout);
      this.text = this.makeLabel(state.message, layout.points, layout.normal, {
        transparent: state.messageStyle === 'piped' || layout.upright,
        lettering: state.messageLettering,
        color: ink.recommended, requested: ink.requested,
        outline: ink.low || layout.upright || (state.messageStyle === 'piped' && !layout.backgroundColor)
      });
      if (this.text) {
        this.text.tier = layout.tier;
        this.text.mesh.anchorTier = layout.tier;
      }
    }
    prepareTextProgram() {
      if (this.program)
        return;
      const gl = this.gl, shaders = [], program = gl.createProgram();
      try {
        const sources = [
          [gl.VERTEX_SHADER, 'attribute vec3 aPos; attribute vec2 aUV; uniform mat4 uMVP; varying vec2 uv; void main(){uv=aUV;gl_Position=uMVP*vec4(aPos,1.0);}'],
          [gl.FRAGMENT_SHADER, 'precision mediump float; uniform sampler2D uText; uniform float uOpacity; varying vec2 uv; void main(){vec4 c=texture2D(uText,uv,-0.45);if(c.a<0.03)discard;gl_FragColor=c*uOpacity;}']
        ];
        for (const [type, source] of sources) {
          const shader = gl.createShader(type);
          shaders.push(shader);
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            throw Error('Message shader could not compile.');
          gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
          throw Error('Message shader could not link.');
        this.uv = gl.createBuffer();
        if (!this.uv) throw Error('Lettering could not be prepared.');
        this.program = program;
        this.textLocations = {
          mvp:gl.getUniformLocation(program, 'uMVP'), opacity:gl.getUniformLocation(program, 'uOpacity'),
          texture:gl.getUniformLocation(program, 'uText'), position:gl.getAttribLocation(program, 'aPos'),
          uv:gl.getAttribLocation(program, 'aUV')
        };
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uv);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
      }
      catch (error) {
        gl.deleteProgram(program);
        throw error;
      }
      finally {
        shaders.forEach(shader => gl.deleteShader(shader));
      }
    }
    drawText(mvp, opacity) {
      const labels = [...this.labels, ...(this.text ? [this.text] : [])];
      if (!labels.length)
        return;
      this.prepareTextProgram();
      const gl = this.gl, loc = this.textLocations;
      gl.useProgram(this.program);
      gl.uniformMatrix4fv(loc.mvp, false, mvp);
      for (const label of labels) {
        const alpha = typeof opacity === 'function' ? opacity(label.tier) : opacity;
        if (alpha <= 0)
          continue;
        gl.depthMask(alpha >= .9999);
        gl.uniform1f(loc.opacity, alpha);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, label.texture);
        gl.uniform1i(loc.texture, 0);
        const {position, uv} = loc;
        gl.bindBuffer(gl.ARRAY_BUFFER, label.mesh.buffer);
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uv);
        gl.enableVertexAttribArray(uv);
        gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 8, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, label.mesh.index);
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
      }
    }
    dispose() {
      this.assets?.dispose();
      this.clear();
      if (this.program)
        this.gl.deleteProgram(this.program);
      if (this.uv)
        this.gl.deleteBuffer(this.uv);
    }
  }
  Object.assign(CakeDetails, { normalizeMessageAttachment, createMessageAttachment, messageGeometry, messageBands, messageContrast, refreshLettering });
  global.CakeDetails = CakeDetails;
})(window);
