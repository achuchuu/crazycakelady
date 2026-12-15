/* Asset instances share mesh buffers. Placement and pigment remain instance-local. */
(function (global) {
  'use strict';

  const cpu = new Map();
  const images = new Map();
  const materialMaps = ['baseColorTexture', 'normalTexture', 'metallicRoughnessTexture'];

  function loadImage(url) {
    if (!images.has(url)) {
      const image = new global.Image();
      const ready = new Promise((resolve, reject) => {
        image.onload = () => resolve(image);
        image.onerror = () => reject(Error('Decoration texture could not load.'));
        image.src = url;
      });
      images.set(url, ready);
      ready.catch(() => images.delete(url));
    }
    return images.get(url);
  }
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const safe = (value, fallback) => Number.isFinite(value) ? value : fallback;
  const wrap = value => {
    const fraction = value % 1;
    return fraction < 0 ? fraction + 1 : fraction;
  };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const normalizeTint = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : null;
  const toLinear = value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  const toDisplay = value => value <= .0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - .055;

  function tintHex(variant) {
    return '#' + variant.defaultTintLinear.map(channel =>
      Math.round(clamp(toDisplay(channel), 0, 1) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  function colorLinear(hex) {
    return [1, 3, 5].map(i => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  }

  function normalize(piece, definition, tier, surface, above, project = true) {
    const { CakeGeometry: geometry, DecorationCatalog: catalog } = global;
    const variant = catalog.variant(definition, piece.variant);
    const { suggestedScaleRange: [min, max], surfaces } = variant.placement;
    const tiltMax = variant.behavior.manualTiltDegrees;
    // A fixed tier retains its ID. Omitted tier continues following the top.
    const position = piece.surface === 'side' && surfaces.includes('side') ? 'side' : 'top';
    const x = clamp(safe(piece.x, 50), 0, 100), y = clamp(safe(piece.y, 50), 0, 100);
    const [across, depth] = project && position === 'top' ? geometry.decorationPercent(surface, above, x, y) : [x, y];
    const tint = variant.tintMaterial ? normalizeTint(piece.tint) : null;
    return {
      id: piece.id, type: definition.id, ...(tier ? { tier } : {}), variant: variant.id,
      surface: position, x: across, y: depth,
      ...(position === 'side' ? { u: wrap(safe(piece.u, .25)), v: clamp(safe(piece.v, .5), 0, 1) } : {}),
      scale: clamp(safe(piece.scale, 1), min, max),
      rotation: Math.round(wrap(safe(piece.rotation, 0) / 360) * 360) % 360,
      tilt: clamp(Math.round(safe(piece.tilt, 0)), -tiltMax, tiltMax),
      ...(tint ? { tint } : {})
    };
  }

  // Representation scale only: the base width maps to a 28 cm reference cake.
  // The existing assembly scale continues to resize cake and all its attachments together.
  function attachment(piece, variant, surface, baseWidth, supports) {
    const geometry = global.CakeGeometry;
    const [x, z] = geometry.percentToLocal(surface, piece.x, piece.y);
    let frame;
    if (piece.surface === 'side') {
      const { wall: [bottom, top] } = geometry.regions(surface);
      const elevation = bottom + (top - bottom) * piece.v;
      frame = geometry.side(surface, piece.u, (elevation - surface.bottom) / surface.height);
    } else {
      frame = geometry.top(surface, x, z);
    }
    if (!frame)
      return null;
    const radians = Math.PI / 180;
    const [normal, tangent] = [frame.normal, frame.tangent];
    const zAxis = cross(tangent, normal);
    const basis = (a, b, c) => [0, 1, 2].map(i => a * tangent[i] + b * normal[i] + c * zAxis[i]);
    // These stems grow in +Y with the leaf face along -Z. Allow a small
    // outward lean without ever pointing the growing tip into the icing.
    const tilt = (variant.growth ? -(variant.placement.suggestedTiltDegrees+piece.tilt) : piece.tilt) * radians;
    const rotation = piece.rotation * radians;
    const cos = Math.cos(rotation), sin = Math.sin(rotation);
    const tc = Math.cos(tilt), ts = Math.sin(tilt);
    let axes = [basis(cos, 0, -sin), basis(sin * ts, tc, cos * ts), basis(sin * tc, -ts, cos * tc)];
    if (variant.growth) {
      // Express the export's right/growth/outward frame in the surface frame.
      const right = cross(variant.outward, variant.growth);
      const [across, outward, along] = axes;
      axes = right.map((r,i) => across.map((x,j) =>
        r*x + variant.growth[i]*along[j] + variant.outward[i]*outward[j]));
    }
    const sideMount = piece.surface === 'side' ? variant.sidePlacementHint : null;
    if (sideMount)
      axes = [axes[0].map(value => -value), axes[2], axes[1]];
    // Validity belongs to the placement service. Saved designs keep the same
    // requested geometry even when loaded onto a surface too small for it.
    const scale = piece.scale * baseWidth / .28;
    const bearing = sideMount ? supports?.sideAnchor || [0, 0, sideMount.contactPlaneZ - variant.origin[2]]
      : [0, variant.insertionDepthM || 0, 0];
    // Tilt around the attachment. If the low edge would cut through the icing,
    // lift only the excess along the surface normal. Profiles use the actual
    // exported vertices, relative to the uninserted base or the rear bearing.
    const profile = sideMount ? supports?.sideLow : supports?.low;
    const zero = profile ? (profile.length - 1) / 2 : 0;
    const low = profile?.[zero + piece.tilt];
    // A rear bearing may already be recessed at zero tilt. Keep its original
    // depth across zero rather than jumping when a one-degree lean starts.
    const depth = Math.max(variant.behavior.maximumSeatingDepth, sideMount ? -(profile?.[zero] || 0) : 0);
    const lift = low == null ? 0 : Math.max(0, -low - depth);
    const position = frame.position.map((value, axis) =>
      value + scale * (normal[axis] * lift - axes.reduce((offset, direction, i) => offset + direction[axis] * bearing[i], 0)));
    const matrix = new Float32Array([
      ...axes[0].map(value => value * scale), 0,
      ...axes[1].map(value => value * scale), 0,
      ...axes[2].map(value => value * scale), 0,
      ...position, 1
    ]);
    const bounds = position.map((value, axis) => {
      let low = value, high = value;
      for (let source = 0; source < 3; source++) {
        const values = variant.bounds.map(point => (point[source] - variant.origin[source]) * matrix[source * 4 + axis]);
        low += Math.min(...values);
        high += Math.max(...values);
      }
      return [low, high];
    });
    return { matrix, bounds, normal, point: frame.position, scale, axes, bearing, low, lift, seatingDepth: depth };
  }

  // A pose preset is a proposed edit, not a new state field or an alternate
  // placement algorithm. The owner commits the returned piece only on success.
  function proposePose(state, piece, presetId, { options } = {}) {
    const definition = global.DecorationCatalog?.get(piece?.type);
    const variant = definition && global.DecorationCatalog.variant(definition, piece.variant);
    const preset = variant?.behavior?.posePresets.find(item => item.id === presetId);
    if (!preset || !global.DecorationPlacement)
      return { reason: 'unsupported' };
    return global.DecorationPlacement.validate(state, { ...piece, tilt: preset.tilt },
      { exceptId: piece.id, options });
  }

  // Structural-change preflight for Workspace 1. Run BEFORE authoritative state
  // normalization, which otherwise clamps a removed fixed tier to the new top.
  // This reports problems; it never fits, drops, remaps or commits an instance.
  // Message validation remains the placement owner's separate responsibility.
  function validateRetainedDecorations(state, { options } = {}) {
    const issues = [];
    if (!global.DecorationPlacement || !Array.isArray(state?.decorations))
      return { valid: false, issues: [{ id: null, reason: 'unavailable' }] };
    for (const piece of state.decorations) {
      if (Number.isInteger(piece.tier) && (piece.tier < 1 || piece.tier > state.tiers)) {
        issues.push({ id: piece.id, reason: 'missing-tier', tier: piece.tier });
        continue;
      }
      const result = global.DecorationPlacement.validate(state, piece, { exceptId: piece.id, options });
      if (!result.piece) issues.push({ id: piece.id, reason: result.reason });
    }
    return { valid: !issues.length, issues };
  }

  function adapt(raw, variant) {
    const vector = (value, n) => Array.isArray(value) && value.length === n && value.every(Number.isFinite);
    const packed = raw?.schemaVersion === '1.1';
    const validAxis = packed
      ? raw.units === 'm' && raw.outwardAxis === '+Y' && raw.coordinateSystem?.handedness === 'right'
      : raw?.units === 'meters' && vector(raw.outwardAxis, 3)
        && raw.outwardAxis.every((value, i) => value === variant.outward[i]);
    if (!validAxis || !Array.isArray(raw.meshes) || !raw.meshes.length)
      throw Error('Invalid decoration mesh format.');
    const size = raw.meshes.reduce((sum, part) => sum + (part.positions?.length || 0), 0);
    if (!size || size > 65535)
      throw Error('Unsupported decoration mesh size.');
    const stride = packed ? 14 : 8;
    const vertices = new Float32Array(size * stride);
    const partIndices = raw.meshes.map(({ indices }) => {
      if (packed && Array.isArray(indices?.[0])) {
        if (!indices.every(face => Array.isArray(face) && face.length === 3))
          throw Error('Invalid decoration triangle list.');
        return indices.flat();
      }
      return indices;
    });
    const elements = new Uint16Array(partIndices.reduce((sum, indices) => sum + (indices?.length || 0), 0));
    const groups = [];
    let vertex = 0, element = 0;
    for (const [partIndex, part] of raw.meshes.entries()) {
      const indices = partIndices[partIndex];
      const color = raw.materials?.[part.material];
      const detail = packed ? raw.materialDetails?.[part.material] : null;
      const count = part.positions?.length;
      const tintable = part.material === variant.tintMaterial;
      const ivory = raw.tintModel?.material === part.material ? raw.tintModel.ivoryLinear : null;
      const maps = detail ? materialMaps.map(key => detail[key]) : [];
      const textured = maps.some(Boolean);
      if (packed && (!detail || !Number.isFinite(detail.roughness) || !Number.isFinite(detail.metallic)
        || part.tangents?.length !== count || (textured && !maps.every(url =>
          typeof url === 'string' && /^\.\.\/textures\/[a-z0-9_-]+\.png$/i.test(url)))))
        throw Error('Invalid decoration surface attributes.');
      if (!vector(color, 4) || color[3] !== 1 || !count || part.normals?.length !== count
        || part.uv?.length !== count || part.colorWeight?.length !== count
        || (ivory && (!vector(ivory, 3) || part.tintWeight?.length !== count || part.vertexColorLinear?.length !== count))
        || !indices?.length || indices.length % 3
        || !indices.every(index => Number.isInteger(index) && index >= 0 && index < count))
        throw Error('Invalid decoration material or attributes.');
      for (let i = 0; i < count; i++) {
        const position = part.positions[i], normal = part.normals[i], weight = part.colorWeight[i];
        const blend = ivory ? part.tintWeight[i] : 1;
        if (!vector(position, 3) || !vector(normal, 3) || Math.abs(Math.hypot(...normal) - 1) > .002
          || !vector(part.uv[i], 2) || !Number.isFinite(weight) || !Number.isFinite(blend) || blend < 0 || blend > 1)
          throw Error('Invalid decoration vertex.');
        const tangent = part.tangents?.[i];
        if (packed && !vector(tangent, 4))
          throw Error('Invalid decoration tangent.');
        const offset = (vertex + i) * stride;
        for (let axis = 0; axis < 3; axis++) {
          vertices[offset + axis] = position[axis] - variant.origin[axis];
          vertices[offset + 3 + axis] = normal[axis];
        }
        vertices[offset + 6] = weight;
        vertices[offset + 7] = blend;
        if (packed) {
          vertices.set(part.uv[i], offset + 8);
          vertices.set(tangent, offset + 10);
        }
      }
      groups.push({ material: part.material, tintable, ivory, color: color.slice(0, 3),
        ...(detail ? {
          roughness: clamp(detail.roughness, 0, 1), metallic: clamp(detail.metallic, 0, 1),
          ...(textured ? { maps, replaceFactor: detail.baseColorTextureReplacesFactor === true } : {})
        } : {}),
        count: indices.length, offset: element * Uint16Array.BYTES_PER_ELEMENT });
      for (const index of indices)
        elements[element++] = vertex + index;
      vertex += count;
    }
    return { vertices, elements, groups, stride };
  }

  // Reuse the existing shared mesh format and pigment shader. Supplied
  // COLOR_0 is grayscale shading, independent of the GLB material color.
  function foliageMesh(buffer, variant) {
    const parts = global.StudioGLB.parse(buffer);
    const vertices = new Float32Array(variant.vertices * 8);
    const elements = new Uint16Array(variant.triangles * 3);
    const groups = [];
    let base = 0, at = 0;
    for (const part of parts) {
      const {positions, normals, colors, indices, baseColorFactor} = part;
      for (let i=0; i<positions.length/3; i++) {
        const offset = (base+i)*8;
        for (let j=0; j<3; j++) {
          vertices[offset+j] = positions[i*3+j]-variant.origin[j];
          vertices[offset+j+3] = normals[i*3+j];
        }
        vertices[offset+6] = colors[i*4]/255;
        vertices[offset+7] = 1;
      }
      groups.push({material:part.material, tintable:false, color:baseColorFactor.slice(0,3),
        roughness:part.roughnessFactor, metallic:part.metallicFactor, count:indices.length, offset:at*2});
      for (const i of indices) elements[at++] = base+i;
      base += positions.length/3;
    }
    if (base!==variant.vertices || at!==elements.length || base>65535) throw Error('Unexpected foliage geometry');
    return {vertices,elements,groups,stride:8};
  }

  function load(variant) {
    if (!cpu.has(variant.mesh)) {
      const pending = Promise.resolve().then(async () => {
        const response = await global.fetch(variant.growth ? variant.glb : variant.mesh);
        if (!response.ok)
          throw Error('Decoration files could not load.');
        if (variant.growth) return foliageMesh(await response.arrayBuffer(), variant);
        const data = adapt(await response.json(), variant);
        if (data.groups.some(group => group.maps)) {
          const base = new URL(variant.mesh, global.document.baseURI);
          await Promise.all(data.groups.filter(group => group.maps).map(async group => {
            group.maps = await Promise.all(group.maps.map(async file => {
              const url = new URL(file, base).href;
              return { url, image: await loadImage(url) };
            }));
          }));
        }
        return data;
      });
      cpu.set(variant.mesh, pending);
      pending.catch(() => { if (cpu.get(variant.mesh) === pending) cpu.delete(variant.mesh); });
    }
    return cpu.get(variant.mesh);
  }

  class SceneAssets {
    constructor(gl, changed = () => {}) {
      this.gl = gl;
      this.changed = changed;
      this.entries = new Map();
      this.textures = new Map();
      this.disposed = false;
    }
    request(variant) {
      let record = this.entries.get(variant.mesh);
      if (record)
        return record;
      record = {foliage:Boolean(variant.growth)};
      this.entries.set(variant.mesh, record);
      record.promise = load(variant).then(data => {
        record.data = data;
        if (!this.disposed && this.entries.get(variant.mesh) === record) this.changed();
        return data;
      }, error => {
        record.error = error;
        if (!this.disposed && this.entries.get(variant.mesh) === record) this.changed();
        return null;
      });
      return record;
    }
    texture({ url, image }) {
      if (this.textures.has(url))
        return this.textures.get(url);
      const gl = this.gl, texture = gl.createTexture();
      if (!texture) throw Error('Not enough graphics memory for decoration textures.');
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        // These maps use glTF UVs. The uploaded first row is v=0.
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        const powerOfTwo = size => (size & (size - 1)) === 0;
        const mipmaps = powerOfTwo(image.width) && powerOfTwo(image.height);
        const wrap = mipmaps ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
        this.textures.set(url, texture);
        return texture;
      } catch (error) {
        gl.deleteTexture(texture);
        throw error;
      } finally {
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
      }
    }
    gpu(variant) {
      const record = this.request(variant);
      if (!record.data || record.error || this.disposed)
        return null;
      if (record.gpu)
        return record.gpu;
      const gl = this.gl, buffer = gl.createBuffer(), index = gl.createBuffer();
      try {
        if (!buffer || !index) throw Error('Not enough graphics memory for this decoration.');
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, record.data.vertices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, record.data.elements, gl.STATIC_DRAW);
        const groups = record.data.groups.map(group => group.maps
          ? { ...group, textures: group.maps.map(map => this.texture(map)) } : group);
        record.gpu = { buffer, index, groups, stride: record.data.stride };
        return record.gpu;
      } catch (error) {
        gl.deleteBuffer(buffer);
        gl.deleteBuffer(index);
        record.error = error;
        return null;
      }
    }
    retainFoliage(active) {
      for (const [key, record] of this.entries) {
        if (!record.foliage || active.has(key)) continue;
        if (record.gpu) {
          this.gl.deleteBuffer(record.gpu.buffer);
          this.gl.deleteBuffer(record.gpu.index);
        }
        this.entries.delete(key);
        cpu.delete(key);
      }
    }
    retry() {
      for (const [key, record] of this.entries)
        if (record.error) this.entries.delete(key);
      this.changed();
    }
    dispose(release = true) {
      this.disposed = true;
      for (const { gpu } of this.entries.values())
        if (release && gpu) {
          this.gl.deleteBuffer(gpu.buffer);
          this.gl.deleteBuffer(gpu.index);
        }
      this.entries.clear();
      if (release)
        for (const texture of this.textures.values())
          this.gl.deleteTexture(texture);
      this.textures.clear();
    }
  }

  global.CakeDecorationAssets = Object.freeze({ adapt, load, SceneAssets, attachment, normalize, tintHex, colorLinear,
    proposePose, validateRetainedDecorations });
})(window);
