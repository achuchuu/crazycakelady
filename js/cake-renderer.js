/* Crazy Cake Lady — native WebGL cake renderer.
 * Adapted from Jehna's standalone cake-bases-viewer.js.
 * Model coordinates are unchanged; yaw, camera pitch and a fixed board anchor
 * replace free quaternion accumulation. No inertia or mesh deformation.
 */
(function(global) {
  'use strict';
  const PI = Math.PI;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const smoother = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const matIdentity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function matMul(a, b) {
    const o = new Float32Array(16);
    for (let col = 0; col < 4; col++)
      for (let row = 0; row < 4; row++) {
        let n = 0;
        for (let k = 0; k < 4; k++)
          n += a[k * 4 + row] * b[col * 4 + k];
        o[col * 4 + row] = n;
      }
    return o;
  }
  // Inversion is only needed by explicit picking/projection queries, not every draw.
  function inverse(matrix) {
    const rows = Array.from({ length: 4 }, (_, row) => Array.from({ length: 8 }, (_, col) =>
      col < 4 ? matrix[col * 4 + row] : Number(col - 4 === row)));
    for (let col = 0; col < 4; col++) {
      let pivot = col;
      for (let row = col + 1; row < 4; row++)
        if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
      if (Math.abs(rows[pivot][col]) < 1e-12) return null;
      [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
      const divisor = rows[col][col];
      for (let k = 0; k < 8; k++) rows[col][k] /= divisor;
      for (let row = 0; row < 4; row++) if (row !== col) {
        const amount = rows[row][col];
        for (let k = 0; k < 8; k++) rows[row][k] -= amount * rows[col][k];
      }
    }
    // The near plane is now 1/100 of camera distance. Preserve full precision
    // when unprojecting it so the same screen point maps back to the same tier.
    return Float64Array.from({ length: 16 }, (_, i) => rows[i % 4][4 + Math.floor(i / 4)]);
  }
  function transformPoint(matrix, point, w = 1) {
    return [0, 1, 2, 3].map(row => matrix[row] * point[0] + matrix[4 + row] * point[1]
      + matrix[8 + row] * point[2] + matrix[12 + row] * w);
  }
  function rayBox(origin, direction, bounds, limit = Infinity) {
    let near = 0, far = limit;
    for (let axis = 0; axis < 3; axis++) {
      const delta = direction[axis], [low, high] = bounds[axis];
      if (Math.abs(delta) < 1e-8) {
        if (origin[axis] < low || origin[axis] > high) return null;
      } else {
        const a = (low - origin[axis]) / delta, b = (high - origin[axis]) / delta;
        near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
        if (near > far) return null;
      }
    }
    return far > 0 && near < limit ? near : null;
  }
  // Static broad phase rebuilt only when committed attachment geometry changes.
  // Leaves keep the existing proxy policy; picking performs a triangle narrow phase.
  function boundsTree(items) {
    if (!items.length) return null;
    const bounds = [0, 1, 2].map(axis => [
      Math.min(...items.map(item => item.bounds[axis][0])),
      Math.max(...items.map(item => item.bounds[axis][1]))]);
    if (items.length <= 4) return { bounds, items };
    const widths = bounds.map(([low, high]) => high - low);
    const axis = widths.indexOf(Math.max(...widths));
    const sorted = items.slice().sort((a, b) => a.bounds[axis][0] + a.bounds[axis][1]
      - b.bounds[axis][0] - b.bounds[axis][1]);
    const middle = Math.floor(sorted.length / 2);
    return { bounds, left: boundsTree(sorted.slice(0, middle)), right: boundsTree(sorted.slice(middle)) };
  }
  function rayTriangles(origin, direction, vertices, indices, stride, limit) {
    // Double-sided, like imported decoration rendering. Cake back faces cannot
    // be the nearest exterior hit when the camera remains outside its bounds.
    let nearest = limit;
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * stride, b = indices[i + 1] * stride, c = indices[i + 2] * stride;
      const e1 = [vertices[b] - vertices[a], vertices[b + 1] - vertices[a + 1], vertices[b + 2] - vertices[a + 2]];
      const e2 = [vertices[c] - vertices[a], vertices[c + 1] - vertices[a + 1], vertices[c + 2] - vertices[a + 2]];
      const cross = [direction[1]*e2[2]-direction[2]*e2[1], direction[2]*e2[0]-direction[0]*e2[2], direction[0]*e2[1]-direction[1]*e2[0]];
      const det = e1[0]*cross[0]+e1[1]*cross[1]+e1[2]*cross[2];
      if (Math.abs(det) < 1e-10) continue;
      const t = [origin[0]-vertices[a], origin[1]-vertices[a+1], origin[2]-vertices[a+2]];
      const u = (t[0]*cross[0]+t[1]*cross[1]+t[2]*cross[2])/det;
      if (u < 0 || u > 1) continue;
      const q = [t[1]*e1[2]-t[2]*e1[1], t[2]*e1[0]-t[0]*e1[2], t[0]*e1[1]-t[1]*e1[0]];
      const v = (direction[0]*q[0]+direction[1]*q[1]+direction[2]*q[2])/det;
      if (v < 0 || u+v > 1) continue;
      const distance = (e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])/det;
      if (distance > 1e-7 && distance < nearest) nearest = distance;
    }
    return nearest < limit ? nearest : null;
  }
  function translate(x, y, z) {
    const m = matIdentity();
    m[12] = x;
    m[13] = y;
    m[14] = z;
    return m;
  }
  function uniformScale(value) {
    const m = matIdentity();
    m[0] = m[5] = m[10] = value;
    return m;
  }
  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2), inv = 1 / (near - far), m = new Float32Array(16);
    m[0] = f / aspect;
    m[5] = f;
    m[10] = (far + near) * inv;
    m[11] = -1;
    m[14] = 2 * far * near * inv;
    return m;
  }
  function rotateX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  }
  function rotateY(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  }
  const DEFAULT_VIEW = Object.freeze({ yaw: 0.60, pitch: 0.36, zoom: 1 });
  const PIVOT_Y = 0.105; // Shared top-center of every cake board, in source model units.
  const CAMERA_DISTANCE = 7.1; // Shared framing fits the tallest cake through a full vertical turn.
  const wrapAngle = angle => ((angle % (2 * PI)) + 2 * PI) % (2 * PI);
  const MIN_ZOOM = 0.65, MAX_ZOOM = 1.70;
  const HALF_FOV = 20 * PI / 180;
  const HALF_FOV_TAN = Math.tan(HALF_FOV);
  const FIT_RATIO = 1.15 / Math.sin(HALF_FOV);
  const CLOSE_CLEARANCE = 1.2, FAR_CLEARANCE = 4;
  const DRAG_TURN = PI / 2; // Dragging the longer viewport side turns either axis 90 degrees.
  const DRAG_SLOP = .0125; // Ignore initial jitter smaller than 1.25% of the shorter viewport side.
  const AXIS_BIAS = 1.2; // Wait for a clear direction before locking a short drag.
  const IDLE_TRANSFORM = [1,1,0];
  const TRANSITION_MS = 160;
  const motionDisabled = () => global.BuilderMotion ? !global.BuilderMotion.allowed() : global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Illustrative presentation sizes, not a mass-to-dimension conversion.
  const WEIGHT_SCALES = Object.freeze({ '1kg': .84, '2kg': .94, '3kg': 1.04 });
  const normalizeWeight = weight => typeof weight === 'string'
    && Object.hasOwn(WEIGHT_SCALES, weight) ? weight : '1kg';
  const DEFAULT_COLOR = '#F6E1DC';
  // A profiling threshold, not a decoration capacity or acceptance limit.
  const SPATIAL_INDEX_MIN_PROXIES = 32;
  const PREVIEW_FIELDS = new Set(['x', 'y', 'u', 'v', 'scale', 'rotation', 'tilt', 'tier', 'surface']);
  function normalizeColor(value) {
    if (typeof value !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value))
      return null;
    const hex = value.slice(1);
    return '#' + (hex.length === 3 ? [...hex].map(ch => ch + ch).join('') : hex).toUpperCase();
  }
  const selection = (shape, tiers) => ({
    shape: shape === 'square' ? 'square' : 'round',
    tiers: clamp(Math.round(Number(tiers) || 1), 1, global.BuilderCatalog?.maxTiers || 3)
  });
  function compileShader(gl, type, source) {
    const sh = gl.createShader(type);
    if (!sh)
      throw Error('The browser could not prepare the 3D preview.');
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw Error(msg);
    }
    return sh;
  }
  function createProgram(gl) {
    const vertex = `attribute vec3 aPos; attribute vec3 aNorm; attribute vec2 aPigment;
      attribute vec2 aAssetUv; attribute vec4 aAssetTangent;
      uniform mat4 uMVP; uniform mat3 uRotation;
      uniform vec3 uLift;
      uniform mediump vec2 uPop;
      uniform mediump vec4 uCut;
      uniform mediump vec3 uSurface;
      uniform mediump float uAsset; uniform mat4 uAssetTransform;
      varying mediump vec2 vPigment;
      varying mediump vec2 vAssetUv; varying mediump vec4 vAssetTangent;
      varying vec3 vNorm; varying vec3 vLocalNorm; varying vec3 vPosition;
      void main(){
        vec4 position = vec4(aPos, 1.0);
        vec3 normal = aNorm;
        if (uCut.z > 1.5) {
          float r = mix(uCut.x, uCut.y, aPos.x);
          float y = mix(uSurface.x, uSurface.y, aPos.y);
          position.xyz = aPos.z < .5 ? vec3(-uCut.x, y, r) : vec3(-r, y, uCut.x);
          normal = aPos.z < .5 ? vec3(-1.,0.,0.) : vec3(0.,0.,1.);
        }
        if (uAsset > 0.5) {
          position.xyz *= 1. + uPop.x;
          position = uAssetTransform * position;
          normal = normalize(mat3(uAssetTransform) * normal);
        }
        vNorm = normalize(uRotation * normal);
        vAssetUv = aAssetUv;
        vAssetTangent = vec4(uRotation * mat3(uAssetTransform) * aAssetTangent.xyz, aAssetTangent.w);
        vLocalNorm = normal; vPosition = position.xyz; vPigment = aPigment;
        position.xyz *= uLift.xyx;
        position.y += uLift.z;
        gl_Position = uMVP * position;
      }`;
    const fragment = `precision mediump float;
      uniform vec3 uColor; uniform float uOpacity;
      uniform vec3 uFinish; // grain, horizontal ridges, sheen multiplier
      uniform float uPattern;
      uniform float uStrength;
      uniform mediump vec2 uPop;
      uniform vec4 uCut; // plane offset, reach, mode, half size
      uniform vec3 uSponge, uFilling, uGanache;
      uniform sampler2D uCrumb;
      uniform float uCm;
      uniform sampler2D uIcing;
      uniform float uBump;
      uniform vec3 uSurface; // bottom Y, top Y, board material flag
      uniform vec3 uContact; // upper tier bottom cap half-widths X/Z, visible opacity
      uniform float uContactCorner;
      uniform float uSquare;
      uniform mediump float uAsset; uniform vec3 uIvory;
      uniform vec4 uMaterial; // roughness, metallic, material mode, replace color factor
      uniform sampler2D uAssetBase; uniform sampler2D uAssetNormal; uniform sampler2D uAssetOrm;
      varying mediump vec2 vPigment;
      varying mediump vec2 vAssetUv; varying mediump vec4 vAssetTangent;
      varying vec3 vNorm; varying vec3 vLocalNorm; varying vec3 vPosition;
      vec3 toLinear(vec3 color) {
        return mix(color / 12.92, pow((color + 0.055) / 1.055, vec3(2.4)),
          step(vec3(0.04045), color));
      }
      vec3 toDisplay(vec3 color) {
        color = max(color, vec3(0.0));
        return mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055,
          step(vec3(0.0031308), color));
      }
      float contactShading() {
        vec2 halfSize = max(uContact.xy, vec2(0.01));
        float distanceToTier;
        if (uSquare > 0.5) {
          vec2 corner = abs(vPosition.xz) - halfSize + vec2(uContactCorner);
          distanceToTier = length(max(corner, 0.0))
            + min(max(corner.x, corner.y), 0.0) - uContactCorner;
        } else {
          distanceToTier = (length(vPosition.xz / halfSize) - 1.0)
            * min(halfSize.x, halfSize.y);
        }
        float nearTier = 1.0 - smoothstep(-0.01, 0.10, distanceToTier);
        float upward = smoothstep(0.45, 0.95, normalize(vLocalNorm).y);
        float nearTop = 1.0 - smoothstep(0.025, 0.08, abs(vPosition.y - uSurface.y));
        return nearTier * upward * nearTop * uContact.z;
      }
      void main(){
        if (uCut.z > 1.5) {
          float height = uSurface.y - uSurface.x;
          float h = (vPosition.y - uSurface.x) / height;
          float radius = uSquare > .5 ? max(abs(vPosition.x),abs(vPosition.z)) : length(vPosition.xz);
          float y = vPosition.y - uSurface.x;
          float rim = min(uCut.w - radius, min(y, height - y)) / uCm;
          if (rim < -.01) discard;
          // Match at the join, but sample different crumbs on either face.
          vec2 cm = vec2(vPosition.z + vPosition.x, y) / uCm;
          float wave = .10 * sin(cm.x * 1.2) + .05 * sin(cm.x * 2.3);
          float band = min(abs(cm.y - .34 * height / uCm - wave),
                           abs(cm.y - .66 * height / uCm + wave));
          float crumb = texture2D(uCrumb, cm / 18.).r * 2. - 1.;
          vec3 layer = mix(uFilling, uSponge * (1. + .06 * crumb), smoothstep(.44,.56,band));
          layer = mix(uGanache, layer, smoothstep(.43,.51,rim));
          layer = mix(uColor, layer, smoothstep(.19,.27,rim));
          // Matte cut surfaces use diffuse shading only, with no icing gloss.
          float shade = .84 + .12*step(.5,vLocalNorm.z) + .04*h;
          shade *= .86 + .14*smoothstep(0.,.25,radius);
          gl_FragColor = vec4(layer*shade*uOpacity,uOpacity);
          return;
        }
        if (uCut.z > .5 && vPosition.x < -uCut.x && vPosition.z > uCut.x) discard;
        vec3 n = normalize(vNorm);
        if (uBump > 0.0 && abs(vLocalNorm.y) < .95) {
          // Mipmapped, mirrored swatch height gradients follow the tier wall.
          vec2 uv = vec2(vPosition.x + vPosition.z, vPosition.y) * vec2(.78,1.36);
          vec2 slope = texture2D(uIcing,uv).rg - .5;
          n = normalize(n + vec3(slope*.45*uStrength,0.)*(1.-abs(vLocalNorm.y)));
        }
        if(uAsset > 0.5 && !gl_FrontFacing) n = -n;
        float roughness = uMaterial.x;
        float metallic = uMaterial.y;
        float occlusion = 1.0;
        if (uAsset > 0.5 && uMaterial.z > 1.5) {
          vec3 tangent = normalize(vAssetTangent.xyz - n * dot(n, vAssetTangent.xyz));
          vec3 bitangent = cross(n, tangent) * vAssetTangent.w;
          vec3 mapped = texture2D(uAssetNormal, vAssetUv).rgb * 2.0 - 1.0;
          n = normalize(mat3(tangent, bitangent, n) * vec3(mapped.xy * 0.85, mapped.z));
          vec3 orm = texture2D(uAssetOrm, vAssetUv).rgb;
          occlusion = orm.r;
          roughness = orm.g;
          metallic *= orm.b;
        }
        // Broad studio key and a weaker rear fill. Light and material factors
        // stay linear until display conversion. Keep headroom on pale caps.
        vec3 key = normalize(vec3(-0.64,0.86,0.58));
        vec3 fill = normalize(vec3(0.86,0.38,-0.48));
        float diffuse = max(0.0, (dot(n,key)+0.14)/1.14);
        vec3 ambient = mix(vec3(.315,.302,.294),vec3(.61,.60,.59),n.y*.5+.5);
        vec3 light = ambient + vec3(.445,.438,.43)*diffuse
          + vec3(.105,.105,.11)*max(dot(n,fill),0.0);
        float contact = uContact.z > 0.0 ? contactShading() * mix(.20,.29,uSurface.z) : 0.0;
        float surface = (1.0-uSurface.z) * (1.0-abs(normalize(vLocalNorm).y));
        float foot = max(0.0,vPosition.y-uSurface.x);
        float crease = surface * (.095*(1.0-smoothstep(0.0,.065,foot))
          + .07*(1.0-smoothstep(.0,.34,foot)));
        float facing = max(dot(n,normalize(key+vec3(0.0,0.0,1.0))),0.0);
        float sheen = mix(uFinish.z,1.0,uSurface.z) * pow(facing,mix(14.0,32.0,uSurface.z))
          * mix(.021,.032,uSurface.z);
        vec3 pigment = uAsset > .5 ? mix(uIvory,uColor,vPigment.y)*vPigment.x : toLinear(uColor);
        // Object-space detail follows the cake. Vary the reflected light
        // without changing geometry, UVs or the artist's color factors.
        if (uPattern > .5) {
          vec3 plain = light;
          vec3 p = vPosition;
          float bend = sin(4.1*p.z+2.3*p.y) + .52*sin(5.4*p.x-3.2*p.y);
          if (uPattern < 1.5) {
            float flow = 25.0*p.x+17.0*p.z+2.4*bend+.5*sin(8.0*p.y+3.0*p.x);
            float furrow = sin(flow)+.42*sin(2.1*flow+5.0*p.z)+.22*sin(4.4*flow);
            float bark = .055*furrow-.22*(1.0-smoothstep(.0,.55,abs(furrow+.65)));
            light *= 1.0 + mix(.12,1.0,surface)*bark;
          } else if (uPattern < 2.5) {
            float wash = smoothstep(-1.0,1.0,sin(3.2*p.x+4.0*p.y+bend)+.4*sin(7.3*p.z+2.3*bend));
            pigment = mix(pigment,vec3(1.0),.23*wash*uStrength);
            light *= .855+.145*wash;
          } else {
            float flow = p.x*6.5+p.y*3.6+bend*1.55+.19*sin(14.0*p.z+6.0*p.y);
            float vein = abs(sin(flow));
            light *= .96+.04*sin(flow)-.18*(1.0-smoothstep(.015,.16,vein))
              -.07*(1.0-smoothstep(.0,.37,vein));
          }
          light = mix(plain,light,uStrength);
        }
        if (uFinish.x > 0.0) {
          vec3 p = vPosition*38.0;
          float grain = sin(p.x+sin(p.z))*sin(p.y+sin(p.x+p.z))+.45*sin(2.7*p.y+p.z);
          light *= 1.0+uFinish.x*grain*(.35+.65*surface);
        }
        if (uFinish.y > .0 && uPattern < .5) {
          float band = vPosition.y*110.0;
          light *= 1.0+uFinish.y*surface*(sin(band)-.33*cos(2.0*band));
        }
        if (uAsset > 0.5 && uMaterial.z > 1.5)
          pigment = mix(pigment, vec3(1.0), uMaterial.w) * toLinear(texture2D(uAssetBase, vAssetUv).rgb);
        vec3 highlight = vec3(1.0,0.97,0.94) * sheen;
        if (uAsset > 0.5 && uMaterial.z > 0.5) {
          float gloss = 1.0 - roughness;
          float reflected = pow(facing, mix(8.0, 80.0, gloss));
          float edge = 1.0-max(n.z,0.0);
          highlight = reflected * mix(vec3(.075), pigment*.55, metallic) * gloss
            + pigment * metallic * (.07+.29*edge*edge);
          light *= mix(0.55, 1.0, occlusion);
        }
        vec3 rgb = toDisplay((pigment*light + highlight) * (1.0-contact-crease));
        if (uAsset > .5) rgb = mix(rgb,vec3(1.,.93,.7),uPop.y);
        gl_FragColor = vec4(rgb * uOpacity, uOpacity);
      }`;
    const prog = gl.createProgram();
    if (!prog)
      throw Error('The browser could not prepare the 3D preview.');
    let vs = null, fs = null;
    try {
      vs = compileShader(gl, gl.VERTEX_SHADER, vertex);
      fs = compileShader(gl, gl.FRAGMENT_SHADER, fragment);
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(prog));
      return prog;
    }
    catch (error) {
      gl.deleteProgram(prog);
      throw error;
    }
    finally {
      if (vs)
        gl.deleteShader(vs);
      if (fs)
        gl.deleteShader(fs);
    }
  }
  class CakeRenderer {
    constructor(canvas, options = {}) {
      if (!(canvas instanceof HTMLCanvasElement))
        throw TypeError('Expected a canvas element');
      this.canvas = canvas;
      this.input = options.inputElement || canvas;
      this.onStatus = typeof options.onStatus === 'function' ? options.onStatus : () => { };
      this.gl = canvas.getContext('webgl', {
        alpha: true, antialias: true, depth: true, premultipliedAlpha: true
      });
      if (!this.gl)
        throw Error('The 3D preview is unavailable in this browser.');
      this.step = 0;
      this.cut = 0;
      this.layerColors = new Float32Array(9);
      this.icingTextures = new Map();
      this.view = { ...DEFAULT_VIEW };
      this.autoFitStructure = options.autoFitStructure === true;
      this.cameraBounds = null;
      this.viewportSize = null;
      this.onZoomLimits = options.onZoomLimits;
      this.selection = selection(options.shape, options.tiers);
      this.profile = options.heightProfile === 'tall' && this.selection.tiers === 1 ? 'tall' : 'standard';
      this.weight = normalizeWeight(options.weight);
      this.sizeScale = WEIGHT_SCALES[this.weight];
      this.sizeTransition = null;
      this.color = normalizeColor(options.color) || DEFAULT_COLOR;
      this.cakeColor = this._colorChannels(this.color);
      this.tierColors = Array(global.BuilderCatalog?.maxTiers || 3).fill(null);
      this.pattern = 0;
      this.frostings = Array.isArray(options.frostings) ? options.frostings : [];
      this.decorationOptions = Array.isArray(options.decorations) ? options.decorations : [];
      this.finish = [0, 0, 1];
      this.detailState = { decorations: [], message: '', messageStyle: 'plaque' };
      this.previews = new Map();
      this.previewRevision = 0;
      this.cameraInteractionEnabled = true;
      this.onDecorationStatus = options.onDecorationStatus;
      this.details = this._makeDetails();
      const redrawLettering = () => {
        if (this.disposed)
          return;
        global.CakeDetails?.refreshLettering?.();
        if (!this.details || (!this.detailState.message && !this.details.labels.length)) return;
        this.details.key = '';
        this.details.messageKey = null;
        if (this.details.labels.length) this.details.decorationKey = '';
        this.requestDraw();
      };
      this.onFrame = typeof options.onFrame === 'function' ? options.onFrame : () => { };
      this.models = new Map();
      this.loads = new Map();
      this.current = [];
      this.transition = null;
      this.requestVersion = 0;
      this.generation = 0;
      this.pointers = new Map();
      this.gesture = null;
      this.listeners = [];
      this.frameId = null;
      this.disposed = false;
      this.contextLost = false;
      this.pageVisible = true;
      this.sceneVisible = true;
      this._setupGL();
      // Don't retain a renderer through font events if shader setup failed.
      document.fonts?.ready.then(redrawLettering);
      if (document.fonts?.addEventListener) {
        this._listen(document.fonts, 'loadingdone', redrawLettering);
        this._listen(document.fonts, 'loading', () => {
          if (this.detailState.message && !this.contextLost) this._status('Loading lettering…', 'pending');
        });
      }
      this._setupInput();
      if (options.observeVisibility !== false)
        this._setupVisibility();
      this._listen(canvas, 'webglcontextlost', event => {
        event.preventDefault();
        this.contextLost = true;
        this._releaseGallery();
        this.details?.assets?.dispose(false);
        // Lost-context handles cannot be reused. Drop renderer-owned references;
        // CPU asset promises remain owned by the existing shared asset cache.
        this.details = null;
        this.program = this.loc = this.cutBuffer = this.crumbTexture = null;
        this.icingTextures.clear();
        this.previews.clear();
        this.previewRevision++;
        this.models.clear();
        this.loads.clear();
        this.current = [];
        this.transition = null;
        this._invalidateScene();
        this.requestVersion++;
        this.generation++;
        this._cancelInput();
        if (this.frameId !== null)
          cancelAnimationFrame(this.frameId);
        this.frameId = null;
        this._status('3D preview interrupted. Waiting for graphics to recover.', 'error');
      });
      this._listen(canvas, 'webglcontextrestored', () => {
        this.contextLost = false;
        if (this.cameraBounds)
          this.cameraBounds.detailsKey = null;
        this.models.clear();
        this.loads.clear();
        this.current = [];
        this.transition = null;
        try {
          this._setupGL();
          this._prepareIcing(this.icingId);
          this.details = this._makeDetails();
          this.ready = this.select(this.selection.shape, this.selection.tiers, this.profile);
          this.ready.catch(() => { });
        }
        catch (error) {
          this.contextLost = true;
          this._status(error.message, 'error');
        }
      });
      if (typeof ResizeObserver !== 'undefined') {
        this.observer = new ResizeObserver(() => this.requestDraw());
        this.observer.observe(canvas);
      }
      else {
        this._listen(global, 'resize', () => this.requestDraw());
      }
      this.ready = this.select(this.selection.shape, this.selection.tiers, this.profile);
      // Cache the other shape without changing the visible selection or reporting a false error.
      this.ready.then(() => this._load(this.selection.shape === 'round' ? 'square' : 'round'))
        .catch(() => { });
    }
    _status(message, phase) {
      if (this.disposed || (this.statusPhase === phase && this.statusText === message)) return;
      this.statusPhase = phase;
      this.statusText = message;
      // Retry and the resource list describe the live scene only.
      if (phase === 'error') this.onDecorationStatus?.({ loading: [], failed: [] });
      this.onStatus(message, phase === 'error', phase);
    }
    // A selected model is not necessarily a complete frame. This check also
    // gates readback when exporting between an update and a scheduled draw.
    _incomplete() {
      if (this.loadingStructure || !this.current.length || this.transition || this.sizeTransition)
        return 'Loading 3D cake…';
      const assets = this.details?.assetStatus;
      if (assets?.failed.length) return 'Decoration preview incomplete.';
      if (assets?.loading.length) return 'Loading decorations…';
      if (this.detailState.message && document.fonts?.status === 'loading') return 'Loading lettering…';
      if (this.detailState.message && (!this.details?.text || this.details.messageStatus))
        return 'Lettering preview unavailable.';
      if (!this.details && this.detailState.decorations.length) return 'Decoration preview unavailable.';
      return '';
    }
    _makeDetails() {
      if (!global.CakeDetails)
        return null;
      return new global.CakeDetails(this.gl, () => {
        if (this.disposed || this.contextLost || !this.details)
          return;
        this.details.key = '';
        if (this.cameraBounds)
          this.cameraBounds.detailsKey = null;
        this.requestDraw();
      });
    }
    retryDecorationAssets() { this.details?.assets?.retry(); }
    async waitForDecorationAssets(decorations = this.detailState.decorations) {
      await this.details?.waitForAssets(decorations);
    }
    _setupGL() {
      const gl = this.gl;
      this.program = createProgram(gl);
      this.loc = {
        cut: gl.getUniformLocation(this.program, 'uCut'),
        sponge: gl.getUniformLocation(this.program, 'uSponge'),
        filling: gl.getUniformLocation(this.program, 'uFilling'),
        ganache: gl.getUniformLocation(this.program, 'uGanache'),
        crumb: gl.getUniformLocation(this.program, 'uCrumb'),
        cm: gl.getUniformLocation(this.program, 'uCm'),
        icing: gl.getUniformLocation(this.program, 'uIcing'),
        bump: gl.getUniformLocation(this.program, 'uBump'),
        pos: gl.getAttribLocation(this.program, 'aPos'),
        pigment: gl.getAttribLocation(this.program, 'aPigment'),
        assetUv: gl.getAttribLocation(this.program, 'aAssetUv'),
        assetTangent: gl.getAttribLocation(this.program, 'aAssetTangent'),
        material: gl.getUniformLocation(this.program, 'uMaterial'),
        maps: ['uAssetBase', 'uAssetNormal', 'uAssetOrm'].map(name => gl.getUniformLocation(this.program, name)),
        asset: gl.getUniformLocation(this.program, 'uAsset'),
        assetTransform: gl.getUniformLocation(this.program, 'uAssetTransform'),
        ivory: gl.getUniformLocation(this.program, 'uIvory'),
        normal: gl.getAttribLocation(this.program, 'aNorm'),
        mvp: gl.getUniformLocation(this.program, 'uMVP'),
        rotation: gl.getUniformLocation(this.program, 'uRotation'),
        color: gl.getUniformLocation(this.program, 'uColor'),
        finish: gl.getUniformLocation(this.program, 'uFinish'),
        pattern: gl.getUniformLocation(this.program, 'uPattern'),
        strength: gl.getUniformLocation(this.program, 'uStrength'),
        lift: gl.getUniformLocation(this.program, 'uLift'),
        pop: gl.getUniformLocation(this.program, 'uPop'),
        opacity: gl.getUniformLocation(this.program, 'uOpacity'),
        surface: gl.getUniformLocation(this.program, 'uSurface'),
        contact: gl.getUniformLocation(this.program, 'uContact'),
        contactCorner: gl.getUniformLocation(this.program, 'uContactCorner'),
        square: gl.getUniformLocation(this.program, 'uSquare')
      };
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.clearColor(0, 0, 0, 0);
    }
    _validate(raw, shape) {
      if (!raw || raw.shape !== shape || ![1, 3, 5].includes(raw.tiers) || raw.up_axis !== 'Y'
        || !Array.isArray(raw.meshes) || raw.meshes.length !== raw.tiers + 1) {
        throw Error('The cake model could not be read.');
      }
      raw.meshes.forEach((mesh, i) => {
        const { positions: p, normals: n, indices: ix } = mesh;
        if (mesh.name !== (i === 0 ? 'board' : `tier_${i}`) || !mesh.active
          || !Array.isArray(p) || p.length === 0 || p.length % 3 !== 0
          || !Array.isArray(n) || n.length !== p.length
          || !Array.isArray(ix) || ix.length === 0 || ix.length % 3 !== 0
          || !p.every(Number.isFinite) || !n.every(Number.isFinite)
          || !ix.every(v => Number.isInteger(v) && v >= 0 && v < p.length / 3 && v <= 65535)) {
          throw Error('The cake model contains invalid geometry.');
        }
      });
    }
    _upload(raw, sharedBoard = null) {
      const gl = this.gl, meshes = [];
      try {
        raw.meshes.forEach((mesh, meshIndex) => {
          if (meshIndex === 0 && sharedBoard) {
            meshes.push(sharedBoard);
            return;
          }
          const p = mesh.positions, n = mesh.normals, surface = mesh.surface;
          const data = new Float32Array(p.length * 2);
          const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
          for (let i = 0; i < p.length / 3; i++) {
            for (let axis = 0; axis < 3; axis++) {
              data[i * 6 + axis] = p[i * 3 + axis];
              data[i * 6 + axis + 3] = n[i * 3 + axis];
              if (!surface) {
                low[axis] = Math.min(low[axis], p[i * 3 + axis]);
                high[axis] = Math.max(high[axis], p[i * 3 + axis]);
              }
            }
          }
          const prepared = {
            buffer: gl.createBuffer(), index: gl.createBuffer(),
            name: mesh.name, material: mesh.material, count: mesh.indices.length,
            surface,
            center: surface?.center || low.map((v, i) => (v + high[i]) / 2),
            bounds: surface?.bounds || low.map((v, i) => [v, high[i]]),
            vertices: p, indices: mesh.indices,
            bottom: surface?.bottom ?? low[1], top: surface?.top ?? high[1],
            halfSize: surface?.halfSize || [Math.max(Math.abs(low[0]), Math.abs(high[0])),
            Math.max(Math.abs(low[2]), Math.abs(high[2]))],
            square: raw.shape === 'square', contactCaster: null,
            radiusXZ: surface?.radiusXZ ?? Math.sqrt(p.reduce((maximum, value, index) => index % 3 === 0 ? Math.max(maximum, value * value + p[index + 2] * p[index + 2]) : maximum, 0))
          };
          meshes.push(prepared);
          if (!prepared.buffer || !prepared.index)
            throw Error('Not enough graphics memory for the cake preview.');
          gl.bindBuffer(gl.ARRAY_BUFFER, prepared.buffer);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, prepared.index);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.indices), gl.STATIC_DRAW);
        });
      }
      catch (error) {
        meshes.filter(mesh => mesh !== sharedBoard).forEach(mesh => { gl.deleteBuffer(mesh.buffer); gl.deleteBuffer(mesh.index); });
        throw error;
      }
      // Contact shading uses only the next tier in this source stack. Its visible
      // opacity is supplied at draw time, so an absent/fading tier leaves no dark ring.
      meshes.forEach((mesh, i) => {
        const above = meshes[i + 1];
        if (above && Math.abs(above.bottom - mesh.top) < .025)
          mesh.contactCaster = above;
      });
      return { meshes };
    }
    _load(shape, profile = 'standard') {
      const key = this.modelKey(shape, profile);
      if (this.models.has(key))
        return Promise.resolve(this.models.get(key));
      if (this.loads.has(key))
        return this.loads.get(key);
      const generation = this.generation;
      const pending = (async () => {
        // The classic procedural geometry script also works on file://.
        await Promise.resolve();
        let raw = global.CAKE_MODELS?.[shape];
        if (raw && profile === 'tall') {
          if (!raw.profiles?.tall)
            throw Error('The tall profile needs the updated model package.');
          raw = { ...raw, tiers: 1, meshes: raw.profiles.tall };
        }
        if (!raw)
          throw Error('The cake preview could not load. Please reload the page.');
        this._validate(raw, shape);
        const sharedBoard = profile === 'tall' ? (await this._load(shape, 'standard')).meshes[0] : null;
        if (this.disposed || this.contextLost || generation !== this.generation) {
          throw Error('The graphics context is no longer available.');
        }
        const prepared = this._upload(raw, sharedBoard);
        this.models.set(key, prepared);
        return prepared;
      })();
      this.loads.set(key, pending);
      pending.finally(() => {
        if (this.loads.get(key) === pending)
          this.loads.delete(key);
      }).catch(() => { });
      return pending;
    }
    _releaseGallery() {
      this.galleryRequest?.abort();
      this.galleryRequest = null;
      if (!this.gallery) return;
      const key = this.modelKey();
      if (!this.contextLost) this.models.get(key)?.dispose();
      this.models.delete(key);
    }
    async _loadGallery() {
      const key = this.modelKey();
      const controller = this.galleryRequest = new AbortController();
      try {
        const model = await global.GalleryCakes.mount(this.gl, this.gallery.id, controller.signal);
        if (controller.signal.aborted) {
          model.dispose();
          throw controller.signal.reason;
        }
        model.colors(this.gallery.partColors);
        this.models.set(key, model);
        return model;
      } catch (error) {
        if (controller.signal.aborted) throw error;
        throw Error('This Gallery cake could not load in 3D.');
      }
    }
    // Warm the existing cache without selecting a new shape or moving the camera.
    async prepareStructure({ shape, tiers, heightProfile }) {
      const model = await this._load(shape, heightProfile);
      if (this.contextLost || this.disposed || model.meshes.length <= tiers)
        throw Error('The requested cake preview could not be prepared.');
    }
    async select(shape, tiers, profile = 'standard') {
      const desired = selection(shape, tiers), token = ++this.requestVersion;
      this.profile = profile === 'tall' && desired.tiers === 1 ? 'tall' : 'standard';
      this.selection = desired;
      if (this.disposed || this.contextLost) return this.getSelection();
      this.loadingStructure = true;
      this._status('Loading 3D cake…', this.current.length ? 'pending' : 'poster');
      try {
        const model = this.gallery ? await this._loadGallery() : await this._load(desired.shape, this.profile);
        if (this.disposed || this.contextLost || token !== this.requestVersion)
          return this.getSelection();
        if (model.meshes.length <= desired.tiers)
          throw Error('This cake configuration needs the updated model package.');
        const target = model.meshes.slice(0, desired.tiers + 1);
        const now = performance.now(), visible = this._weightsAt(now);
        const noMotion = motionDisabled();
        if (!visible.length || noMotion) {
          this.current = target.map(mesh => ({ mesh, opacity: 1 }));
          this.transition = null;
        }
        else {
          const from = new Map(visible.map(item => [item.mesh, item.opacity]));
          const wanted = new Set(target);
          const meshes = new Set([...from.keys(), ...target]);
          const entries = [...meshes].map(mesh => ({
            mesh, from: from.get(mesh) || 0, to: wanted.has(mesh) ? 1 : 0
          }));
          if (entries.some(item => item.from !== item.to)) {
            this.transition = { started: now, entries, target, duration: TRANSITION_MS };
          }
          else {
            this.current = target.map(mesh => ({ mesh, opacity: 1 }));
            this.transition = null;
          }
        }
        if (this.autoFitStructure) {
          this._setCameraStructure(model.parts || target);
          this._updateCameraDetails({ constrain: false });
          this._refreshFitBaseline();
          this._reanchor();
        }
        this.loadingStructure = false;
        this.requestDraw();
        return this.getSelection();
      }
      catch (error) {
        if (!this.disposed && token === this.requestVersion)
          this._status(error.message, 'error');
        throw error;
      }
    }
    _weightsAt(now) {
      if (!this.transition)
        return this.current;
      const tr = this.transition, progress = clamp((now - tr.started) / tr.duration, 0, 1);
      if (progress === 1) {
        this.current = tr.target.map(mesh => ({ mesh, opacity: 1 }));
        this.transition = null;
        return this.current;
      }
      const t = smoother(progress);
      return tr.entries.map(item => ({
        mesh: item.mesh, opacity: item.from + (item.to - item.from) * t
      })).filter(item => item.opacity > 0);
    }
    getSelection() { return { ...this.selection }; }
    getView() { return { ...this.view }; }
    modelKey(shape, profile = this.profile) {
      if (shape === undefined && this.gallery) return 'gallery:' + this.gallery.id;
      return (shape ?? this.selection.shape) + (profile === 'tall' ? '-tall' : '');
    }
    getRotationMatrix() { return matMul(rotateX(this.view.pitch), rotateY(this.view.yaw)); }
    // Builder owns the design. Only a different shape/tier selection changes
    // which cached meshes are drawn; color and weight update uniforms/transforms.
    // Presentation-only transitions share the existing on-demand render loop.
    _stepView() {
      if (this.step === 1 && !this.gallery)
        return { yaw: 35 * PI / 180, pitch: 28 * PI / 180, cut: 1 };
      return { yaw: this.gallery || this.step === 3 ? 0 : DEFAULT_VIEW.yaw,
        pitch: this.step === 3 ? .96 : DEFAULT_VIEW.pitch, cut: 0 };
    }
    setStep(step) {
      if (step === this.step) return;
      this.step = step;
      if (this.cameraBounds) this.cameraBounds.baselineRadius = this.cameraBounds.visualRadius;
      this.sceneMove = { start: performance.now(), ...this._stepView(), from: this.cut,
        oldYaw: this.view.yaw, oldPitch: this.view.pitch, oldZoom: this.view.zoom };
      if (motionDisabled())
        this._moveScene(Infinity);
      this.requestDraw();
    }
    _moveScene(now) {
      const move = this.sceneMove;
      if (move) {
        const t = smoother((now - move.start) / 380);
        this.cut = move.from + (move.cut - move.from) * t;
        if (!move.manual) {
          this._setZoom(move.oldZoom + (1 - move.oldZoom) * t);
          this.view.pitch = wrapAngle(move.oldPitch + (wrapAngle(move.pitch - move.oldPitch + PI) - PI)*t);
          this.view.yaw = wrapAngle(move.oldYaw + (wrapAngle(move.yaw - move.oldYaw + PI) - PI)*t);
        }
        if (t >= 1) this.sceneMove = null;
      }
      const fade = this.layerFade;
      if (fade) {
        const t = smoother((now - fade.start) / 200);
        for (let i=0; i<9; i++) this.layerColors[i] = fade.from[i] + (fade.to[i]-fade.from[i])*t;
        if (t >= 1) this.layerFade = null;
      }
    }
    _makeCrumbTexture() {
      const gl = this.gl, canvas = document.createElement('canvas');
      canvas.width = canvas.height = 512;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 512, 512);
      // Seed once per context so the crumb stays put across flavor changes.
      let seed = 717;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 9000; i++) {
        const x = random() * 512, y = random() * 512, r = 1 + 4 * random() ** 3;
        const tone = random() < .5 ? '0,0,0' : '255,255,255';
        const spot = ctx.createRadialGradient(x, y, 0, x, y, r);
        spot.addColorStop(0, 'rgba(' + tone + ',.84)');
        spot.addColorStop(1, 'rgba(' + tone + ',0)');
        ctx.fillStyle = spot;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (.45 + random() * .55), random() * PI, 0, 2 * PI);
        ctx.fill();
      }
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const ext = gl.getExtension('EXT_texture_filter_anisotropic');
      if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT,
        gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
      gl.generateMipmap(gl.TEXTURE_2D);
      return texture;
    }
    _updateLayers(state) {
      const catalog = global.BuilderCatalog;
      if (!catalog?.flavors) return;
      const key = state.flavor + '/' + state.filling + '/' + state.ganache;
      if (key === this.layerKey) return;
      const colors = [
        catalog.flavors.find(item => item.id === state.flavor)?.sliceColor || catalog.flavors[0].sliceColor,
        catalog.fillingIllustrations[state.filling] || '#B9957B',
        state.ganache === 'chocolate' ? '#654330' : '#EAD9B8'
      ].flatMap(color => this._colorChannels(color));
      if (this.layerKey && this.step === 1 && !motionDisabled()) {
        this.layerFade = { start: performance.now(), from: this.layerColors.slice(), to: colors };
      } else {
        this.layerFade = null;
        this.layerColors.set(colors);
      }
      this.layerKey = key;
      if (this.cut || this.step === 1) this.requestDraw();
    }
    _prepareIcing(id) {
      if (!id || id === 'smooth' || this.contextLost || this.icingTextures.has(id) ||
          !global.BuilderCatalog?.appearances.some(item => item.id === id) || !global.Image) return;
      const source = new global.Image(), generation = this.generation;
      this.icingTextures.set(id, null);
      source.onload = () => {
        if (this.disposed || this.contextLost || generation !== this.generation) return;
        const canvas = document.createElement('canvas');
        canvas.width = 256; canvas.height = 128;
        const ctx = canvas.getContext('2d', {willReadFrequently:true});
        if (!ctx) return;
        ctx.drawImage(source,0,0,256,128);
        const pixels = ctx.getImageData(0,0,256,128).data;
        const slopes = new Uint8ClampedArray(pixels.length);
        for (let i=0; i<pixels.length; i+=4) {
          const x = i/4%256;
          slopes[i] = 128 + (x && x<255 ? (pixels[i-3]-pixels[i+5])*6 : 0);
          slopes[i+1] = 128 + (i>=1024 && i<pixels.length-1024 ? (pixels[i-1023]-pixels[i+1025])*6 : 0);
          slopes[i+3] = 255;
        }
        const gl = this.gl, texture = gl.createTexture();
        if (!texture) return;
        gl.activeTexture(gl.TEXTURE0 + 3);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,128,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(slopes.buffer));
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE0);
        this.icingTextures.set(id,texture);
        this.requestDraw();
      };
      source.src = 'images/builder-finishes/' + id + '.png';
    }
    update(state) {
      const changedBase = this.gallery?.id !== state.inspiredBy?.id;
      if (changedBase) {
        this._releaseGallery();
        this.current = [];
        this.transition = null;
        this._invalidateScene();
      }
      this.gallery = state.inspiredBy;
      if (changedBase) {
        this.sceneMove = null;
        const { yaw, pitch, cut } = this._stepView();
        Object.assign(this.view, { yaw, pitch, zoom: 1 });
        this.cut = cut;
      }
      if (this.gallery && !changedBase) {
        this.models.get(this.modelKey())?.colors(this.gallery.partColors);
        this.requestDraw();
      }
      this.motion?.change(state);
      this._updateLayers(state);
      this.icingId = state.frosting;
      this._prepareIcing(this.icingId);
      // A committed snapshot supersedes any temporary render-only preview.
      this.clearDecorationPreview();
      this.setWeight(state.weight);
      this.setColor(state.color);
      const tierColors = Array.from({ length: global.BuilderCatalog?.maxTiers || 3 }, (_, i) => normalizeColor(state.tierColors?.[i]));
      const frosting = this.frostings.find(item => item.id === state.frosting);
      const finish = frosting ? [frosting.grain, frosting.ridges, frosting.sheen] : [0, 0, 1];
      const body = this.gallery && global.GalleryCakes.get(this.gallery.id).tiers.at(-1);
      const surfaceColor = body ? this.gallery.partColors[body.partId] || body.defaultColor
        : tierColors[Math.max(0,Number(state.tiers)-1)] || normalizeColor(state.color) || this.color;
      const details = { decorations: state.decorations || [], message: state.message || '', messageStyle: state.messageStyle || 'plaque', ...(state.message ? {messageLettering:state.messageLettering,messageColor:state.messageColor,surfaceColor} : {}) };
      const pattern = frosting?.pattern || 0;
      if (JSON.stringify([tierColors, finish, details, pattern]) !== JSON.stringify([this.tierColors, this.finish, this.detailState, this.pattern])) {
        this.tierColors = tierColors;
        this.finish = finish;
        this.pattern = pattern;
        this.detailState = JSON.parse(JSON.stringify(details));
        if (!this.contextLost && !this.loadingStructure && this.statusPhase === 'ready')
          this._status('Updating 3D cake…', 'pending');
        this.requestDraw();
      }
      const next = selection(state.shape, state.tiers);
      const profile = state.heightProfile === 'tall' && next.tiers === 1 ? 'tall' : 'standard';
      if (changedBase || next.shape !== this.selection.shape || next.tiers !== this.selection.tiers || profile !== this.profile) {
        this.ready = this.select(next.shape, next.tiers, profile);
        return this.ready;
      }
      return this.loadingStructure ? this.ready : Promise.resolve(this.getSelection());
    }
    _colorChannels(hex) {
      return [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255);
    }
    setColor(value) {
      const next = normalizeColor(value);
      if (!next || next === this.color)
        return this.color;
      this.color = next;
      this.cakeColor = this._colorChannels(next);
      this.requestDraw();
      return this.color;
    }
    setWeight(weight, { immediate = false } = {}) {
      const next = normalizeWeight(weight);
      if (next === this.weight && (!immediate || !this.sizeTransition))
        return this.weight;
      const now = performance.now(), from = this._sizeAt(now), to = WEIGHT_SCALES[next];
      this.weight = next;
      if (immediate || motionDisabled()
        || Math.abs(from - to) < 1e-8) {
        this.sizeScale = to;
        this.sizeTransition = null;
      }
      else {
        this.sizeTransition = { from, to, started: now, duration: TRANSITION_MS };
      }
      if (this.cameraBounds) this._refreshFitBaseline();
      this._reanchor();
      this.requestDraw();
      return this.weight;
    }
    _sizeAt(now = performance.now()) {
      if (!this.sizeTransition)
        return this.sizeScale;
      const tr = this.sizeTransition, progress = clamp((now - tr.started) / tr.duration, 0, 1);
      this.sizeScale = tr.from + (tr.to - tr.from) * smoother(progress);
      if (progress === 1)
        this.sizeTransition = null;
      return this.sizeScale;
    }
    // The two fixed-axis rotations have no look-at pole or accumulated matrix drift.
    // Weight changes the model scale; zoom changes only camera distance.
    getMatrices(aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight), now = performance.now()) {
      aspect = Number.isFinite(aspect) && aspect > 0 ? aspect : this.viewportSize?.aspect || 1;
      const pitch = rotateX(this.view.pitch), yaw = rotateY(this.view.yaw);
      const scale = this._sizeAt(now);
      const pivot = this.cameraBounds?.center || [0, this.view.pivotY ?? PIVOT_Y, 0];
      const drop = this.cameraBounds ? this.cut * this.cameraBounds.structuralRadius * .02 : 0;
      const model = matMul(yaw, matMul(uniformScale(scale), translate(-pivot[0], drop - pivot[1], -pivot[2])));
      let fov = 2 * Math.atan(HALF_FOV_TAN / Math.min(1, aspect));
      let distance = CAMERA_DISTANCE / this.view.zoom;
      let near = .1, far = 70;
      if (this.cameraBounds) {
        const radius = this.cameraBounds.visualRadius * scale;
        distance = clamp(this._fitDistance(scale, aspect) / this.view.zoom,
          radius * CLOSE_CLEARANCE, radius * FAR_CLEARANCE);
        // Very narrow canvases run out of dolly travel at 4R. Widen the
        // vertical lens only for the remaining portrait compensation.
        fov = 2 * Math.atan(HALF_FOV_TAN * Math.max(1, FIT_RATIO / (FAR_CLEARANCE * aspect)));
        const depth = this._depthRadius() * scale;
        distance = Math.max(distance, depth * CLOSE_CLEARANCE);
        near = distance / 100;
        far = distance + depth * 1.15;
      }
      const view = matMul(translate(0, 0, -distance), pitch);
      const projection = perspective(fov, aspect, near, far);
      if (!this.cameraBounds)
        projection[9] = .04; // Preserve the optional legacy board-anchor view.
      return { model, view, projection, mvp: matMul(matMul(projection, view), model) };
    }
    _structureRadius(mesh, center) {
      const vertical = Math.max(Math.abs(mesh.bottom - center[1]), Math.abs(mesh.top - center[1]));
      return Math.hypot(mesh.radiusXZ + Math.hypot(center[0], center[2]), vertical);
    }
    _setCameraStructure(meshes) {
      const center = [0, 1, 2].map(axis => {
        const low = Math.min(...meshes.map(mesh => mesh.bounds[axis][0]));
        const high = Math.max(...meshes.map(mesh => mesh.bounds[axis][1]));
        return (low + high) / 2;
      });
      // A tier's widest rim need not be at either vertical extreme. Measure
      // actual vertices here, once per structure change, for a tighter sphere.
      let radiusSquared = 0;
      for (const { vertices } of meshes)
        for (let i = 0; i < vertices.length; i += 3) {
          const x = vertices[i] - center[0], y = vertices[i+1] - center[1], z = vertices[i+2] - center[2];
          radiusSquared = Math.max(radiusSquared, x*x + y*y + z*z);
        }
      const radius = radiusSquared > 0 && Number.isFinite(radiusSquared) ? Math.sqrt(radiusSquared) : .5;
      this.cameraBounds = { center, structuralRadius: radius, visualRadius: radius,
        baselineRadius: radius, detailsKey: null };
      this.view.pivotY = center[1];
    }
    _updateCameraDetails({ constrain = true } = {}) {
      const bounds = this.cameraBounds;
      const model = this.models.get(this.modelKey());
      const top = model?.meshes[this.selection.tiers];
      if (!bounds || !this.details || !top)
        return;
      this._prepareDetails(top, model.meshes.slice(1, this.selection.tiers + 1));
      if (bounds.detailsKey === this.details.key && bounds.previewRevision === this.previewRevision)
        return;
      bounds.detailsKey = this.details.key;
      bounds.previewRevision = this.previewRevision;
      const attached = [...this.details.meshes, ...this._renderInstances(), ...this.details.labels.map(label => label.mesh)];
      if (this.details.text)
        attached.push(this.details.text.mesh);
      bounds.visualRadius = bounds.structuralRadius;
      for (const mesh of attached) {
        const extents = mesh.bounds.map(([low, high], axis) =>
          Math.max(Math.abs(low - bounds.center[axis]), Math.abs(high - bounds.center[axis])));
        const radius = Math.hypot(...extents);
        if (Number.isFinite(radius))
          bounds.visualRadius = Math.max(bounds.visualRadius, radius);
      }
      if (constrain && !this.previews.size)
        this._constrainZoom();
    }
    _prepareDetails(top, surfaces) {
      if (this.renderedDetailState === this.detailState && this.renderedDetailTop === top && this.details.key)
        return;
      this.details.update(this.detailState, top, this.decorationOptions, surfaces);
      this.onDecorationStatus?.(this.details.assetStatus);
      this.renderedDetailState = this.detailState;
      this.renderedDetailTop = top;
    }
    _depthRadius() {
      const bounds = this.cameraBounds;
      let radius = bounds.visualRadius;
      // Outgoing tiers also need depth clearance until their existing fade ends.
      for (const item of this.transition?.entries || [])
        if (item.from > 0 && item.to === 0)
          radius = Math.max(radius, this._structureRadius(item.mesh, bounds.center));
      return radius;
    }
    _fitDistance(scale, aspect = this.viewportSize?.aspect || 1) {
      const ratio = Math.min(FAR_CLEARANCE, FIT_RATIO / Math.min(1, aspect));
      return this.cameraBounds.baselineRadius * scale * ratio;
    }
    _minZoom() {
      return this.cameraBounds ? this._fitDistance(1) / (this.cameraBounds.visualRadius * FAR_CLEARANCE) : MIN_ZOOM;
    }
    _maxZoom() {
      return this.cameraBounds ? this._fitDistance(1) / (this.cameraBounds.visualRadius * CLOSE_CLEARANCE) : MAX_ZOOM;
    }
    _reportZoomLimits() {
      const limits = [this.view.zoom <= this._minZoom(), this.view.zoom >= this._maxZoom()];
      if (limits[0] !== this.zoomLimits?.[0] || limits[1] !== this.zoomLimits?.[1]) {
        this.zoomLimits = limits;
        this.onZoomLimits?.({ min: limits[0], max: limits[1] });
      }
    }
    _constrainZoom() {
      this._setZoom(this.view.zoom);
    }
    _refreshFitBaseline() {
      this.cameraBounds.baselineRadius = this.cameraBounds.visualRadius;
      if (this.sceneMove) this.sceneMove.oldZoom = 1;
      this._setZoom(1);
    }
    rotateYaw(radians) {
      if (!Number.isFinite(radians))
        return;
      if (this.sceneMove) this.sceneMove.manual = true;
      this.view.yaw = wrapAngle(this.view.yaw + radians);
      this._reanchor();
      this.requestDraw();
    }
    rotatePitch(radians) {
      if (!Number.isFinite(radians))
        return;
      if (this.sceneMove) this.sceneMove.manual = true;
      this.view.pitch = wrapAngle(this.view.pitch + radians);
      this._reanchor();
      this.requestDraw();
    }
    _setZoom(value) {
      if (!Number.isFinite(value))
        return;
      const zoom = clamp(value, this._minZoom(), this._maxZoom());
      if (zoom !== this.view.zoom) {
        this.view.zoom = zoom;
        this.requestDraw();
      }
      this._reportZoomLimits();
    }
    adjustZoom(delta) {
      if (this.sceneMove) this.sceneMove.manual = true;
      if (Number.isFinite(delta))
        this._setZoom(this.cameraBounds ? this.view.zoom * Math.exp(clamp(delta, -20, 20)) : this.view.zoom + delta);
      this._reanchor();
    }
    resetView() {
      this._cancelInput();
      this.sceneMove = null;
      const { yaw, pitch, cut } = this._stepView();
      this.cut = cut;
      this.view = { yaw, pitch, zoom: 1 };
      if (this.cameraBounds) {
        this.view.pivotY = this.cameraBounds.center[1];
        this.fitView();
      }
      this._reportZoomLimits();
      this.requestDraw();
    }
    // Explicit customer action: fit the current stack without changing its pose.
    fitView({ settle = true } = {}) {
      const stack = this.models.get(this.modelKey())?.meshes;
      if (!stack || this.disposed || this.contextLost)
        return;
      if (this.cameraBounds) {
        this._updateCameraDetails({ constrain: false });
        this.view.zoom = DEFAULT_VIEW.zoom;
        this._refreshFitBaseline();
        this._reanchor();
        this.requestDraw();
        return;
      }
      if (settle) this._draw(performance.now() + TRANSITION_MS + 1, true);
      const cake = stack.slice(0, this.selection.tiers + 1);
      if (!settle && this.details) {
        this.details.update(this.detailState, cake[cake.length - 1], this.decorationOptions, cake.slice(1));
      }
      const attached = this.details ? [...this.details.meshes,
      ...this.details.labels.map(label => label.mesh),
      ...(this.details.text ? [this.details.text.mesh] : [])] : [];
      const boxes = [...cake.map(mesh => [[-mesh.halfSize[0], mesh.halfSize[0]],
      [mesh.bottom, mesh.top], [-mesh.halfSize[1], mesh.halfSize[1]]]),
      ...attached.map(mesh => mesh.bounds)];
      const bottom = Math.min(...boxes.map(box => box[1][0]));
      const top = Math.max(...boxes.map(box => box[1][1]));
      this.view.pivotY = (bottom + top) / 2;
      let radiusSquared = 0;
      for (const mesh of cake) {
        const height = Math.max(Math.abs(mesh.bottom - this.view.pivotY), Math.abs(mesh.top - this.view.pivotY));
        radiusSquared = Math.max(radiusSquared, mesh.radiusXZ * mesh.radiusXZ + height * height);
      }
      for (const mesh of attached)
        for (const x of mesh.bounds[0])
          for (const y of mesh.bounds[1])
            for (const z of mesh.bounds[2])
              radiusSquared = Math.max(radiusSquared, x * x + (y - this.view.pivotY) ** 2 + z * z);
      // A sphere fits at every yaw/pitch, so a full turn needs no camera follow.
      const { projection } = this.getMatrices();
      const scale = settle ? this.sizeScale : Math.max(this._sizeAt(), WEIGHT_SCALES[this.weight]);
      const radius = Math.sqrt(radiusSquared) * scale;
      const lens = Math.max(projection[0], projection[5]);
      const distance = radius * Math.sqrt(1 + (lens / .88) ** 2);
      this._setZoom(CAMERA_DISTANCE / Math.max(distance, 1));
      this._reanchor();
      this.requestDraw();
    }
    // Convert a screen direction into a small movement on the top-tier plane.
    // The inverse projection also works when inspecting the cake upside down.
    moveDecoration(x, y, screenX, screenY, tier = null) {
      const origin = this.projectTop(x, y, null, tier);
      if (!origin?.visible)
        return null;
      const across = this.projectTop(x + 1, y, null, tier, true);
      const back = this.projectTop(x, y + 1, null, tier, true);
      if (!across || !back)
        return null;
      const a = across.x - origin.x, b = back.x - origin.x;
      const c = across.y - origin.y, d = back.y - origin.y;
      const determinant = a * d - b * c;
      if (!Number.isFinite(determinant) || Math.abs(determinant) < .001)
        return null;
      const dx = (d * screenX - b * screenY) / determinant;
      const dy = (a * screenY - c * screenX) / determinant;
      const length = Math.hypot(dx, dy);
      if (!Number.isFinite(length) || length === 0)
        return null;
      return {
        x: clamp(x + dx / length * 5, 0, 100),
        y: clamp(y + dy / length * 5, 0, 100)
      };
    }
    _listen(element, name, handler, options) {
      element.addEventListener(name, handler, options);
      this.listeners.push([element, name, handler, options]);
    }
    _reanchor() {
      const points = [...this.pointers.values()];
      this.input.classList.toggle('is-dragging', points.length > 0);
      if (!points.length) {
        this.gesture = null;
        return;
      }
      if (points.length === 1) {
        this.gesture = {
          ...this.view, axis: null, x: points[0].x, y: points[0].y,
          span: Math.max(1, this.input.clientWidth, this.input.clientHeight),
          slop: Math.max(1, Math.min(this.input.clientWidth, this.input.clientHeight) * DRAG_SLOP)
        };
      }
      else {
        this.gesture = {
          zoom: this.view.zoom,
          distance: Math.max(1, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y))
        };
      }
    }
    _cancelInput() {
      const ids = [...this.pointers.keys()];
      this.pointers.clear();
      this._reanchor();
      ids.forEach(id => {
        if (this.input.hasPointerCapture(id))
          this.input.releasePointerCapture(id);
      });
    }
    _canInteract() {
      return this.cameraInteractionEnabled && !this.disposed && !this.contextLost && this.pageVisible && this.sceneVisible
        && this.models.has(this.modelKey()) && this.input.clientWidth > 0 && this.input.clientHeight > 0;
    }
    _setupInput() {
      const input = this.input;
      this._listen(input, 'pointerdown', event => {
        if (!this._canInteract()
          || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)
          || (event.pointerType === 'mouse' && event.button !== 0) || this.pointers.size >= 2
          || (this.pointers.size && (event.pointerType !== 'touch'
            || [...this.pointers.values()].some(pointer => pointer.type !== 'touch')))
          || event.target.closest('button, input, textarea, select, a, #cake-color-popover'))
          return;
        if (this.sceneMove) this.sceneMove.manual = true;
        input.focus({ preventScroll: true });
        input.setPointerCapture(event.pointerId);
        this.galleryTap = this.gallery && !this.pointers.size && (this.step === 0 || this.step === 2);
        this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
        this._reanchor();
      });
      this._listen(input, 'pointermove', event => {
        if (!this.pointers.has(event.pointerId) || !this.gesture
          || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY))
          return;
        const pointer = this.pointers.get(event.pointerId);
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        const points = [...this.pointers.values()], start = this.gesture;
        if (points.length === 2) {
          const distance = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
          const zoom = start.zoom * distance / start.distance;
          this._setZoom(zoom);
          // Reverse immediately at either limit, without retracing overshoot.
          if (zoom !== this.view.zoom)
            this._reanchor();
        }
        else {
          const dx = event.clientX - start.x, dy = event.clientY - start.y;
          if (!start.axis) {
            const x = Math.abs(dx), y = Math.abs(dy);
            if (Math.max(x, y) <= start.slop)
              return;
            if (x >= y * AXIS_BIAS)
              start.axis = 'yaw';
            else if (y >= x * AXIS_BIAS)
              start.axis = 'pitch';
            else if (Math.max(x, y) >= start.slop * 2)
              start.axis = x >= y ? 'yaw' : 'pitch';
            else
              return;
          }
          // Keep one axis for this drag. Small cross-axis hand motion cannot tilt a turn.
          const delta = start.axis === 'yaw' ? dx : dy;
          // Subtract the dead zone so crossing it doesn't replay the ignored jitter.
          const travel = Math.sign(delta) * Math.max(0, Math.abs(delta) - start.slop);
          const angle = wrapAngle(start[start.axis] + travel / start.span * DRAG_TURN);
          // Positive screen Y tilts down: up reveals the bottom, down reveals the top.
          if (angle !== this.view[start.axis]) {
            this.view[start.axis] = angle;
            this.requestDraw();
          }
        }
      });
      const end = event => {
        if (!this.pointers.delete(event.pointerId))
          return;
        if (input.hasPointerCapture(event.pointerId))
          input.releasePointerCapture(event.pointerId);
        const tap = this.galleryTap && event.type === 'pointerup' && !this.gesture?.axis;
        this.galleryTap = false;
        this._reanchor();
        if (tap && this.gallery) {
          const rect = input.getBoundingClientRect();
          const hit = this.pick(event.clientX - rect.left, event.clientY - rect.top);
          if (hit?.partId) input.dispatchEvent(new CustomEvent('gallery:part',
            {detail: {id:this.gallery.id, partId:hit.partId}}));
        }
      };
      this._listen(input, 'pointerup', end);
      this._listen(input, 'pointercancel', end);
      this._listen(input, 'lostpointercapture', end);
      this._listen(global, 'blur', () => this._cancelInput());
      this._listen(input, 'wheel', event => {
        if (!this._canInteract() || event.ctrlKey || event.metaKey || event.target.closest('button,input,select')) return;
        event.preventDefault();
        this.adjustZoom(clamp(-event.deltaY * (event.deltaMode ? .04 : .0015), -.2, .2));
      }, { passive: false });
      // Browser-generated ctrl+wheel pinch and a physical Control+wheel can
      // look identical. Leave both to native page scroll/zoom.
      this._listen(input, 'keydown', event => {
        if (!this._canInteract() || event.target !== input || event.ctrlKey || event.metaKey || event.altKey)
          return;
        const step = 10 * PI / 180;
        const actions = {
          ArrowLeft: () => this.rotateYaw(-step), ArrowRight: () => this.rotateYaw(step),
          ArrowUp: () => this.rotatePitch(-step), ArrowDown: () => this.rotatePitch(step),
          '+': () => this.adjustZoom(.08), '=': () => this.adjustZoom(.08),
          '-': () => this.adjustZoom(-.08)
        };
        if (!Object.hasOwn(actions, event.key))
          return;
        event.preventDefault();
        actions[event.key]();
      });
    }
    _setupVisibility() {
      if (typeof document !== 'undefined') {
        const sync = () => {
          this.pageVisible = !document.hidden;
          this._visibilityChanged();
        };
        this._listen(document, 'visibilitychange', sync);
        this.pageVisible = !document.hidden;
      }
      if (typeof IntersectionObserver !== 'undefined') {
        this.sceneObserver = new IntersectionObserver(entries => {
          const entry = entries.find(item => item.target === this.input);
          if (!entry)
            return;
          this.sceneVisible = entry.isIntersecting;
          this._visibilityChanged();
        });
        this.sceneObserver.observe(this.input);
      }
    }
    _visibilityChanged() {
      this.motion?.visibility(this.pageVisible && this.sceneVisible);
      if (this.pageVisible && this.sceneVisible) {
        this.requestDraw();
      }
      else {
        this._cancelInput();
        if (this.frameId !== null)
          cancelAnimationFrame(this.frameId);
        this.frameId = null;
      }
    }
    requestDraw() {
      if (this.disposed || this.contextLost || !this.pageVisible || !this.sceneVisible
        || this.frameId !== null)
        return;
      this.frameId = requestAnimationFrame(now => { this.frameId = null; this._draw(now); });
    }
    _resize() {
      const c = this.canvas, width = c.clientWidth, height = c.clientHeight;
      if (!(width > 0 && height > 0)) {
        this._cancelInput();
        return null;
      }
      const aspect = width / height;
      if (width !== this.viewportSize?.width || height !== this.viewportSize?.height) {
        this.viewportSize = { width, height, aspect };
        if (this.cameraBounds)
          this._refreshFitBaseline();
        this._reanchor();
      }
      // One ratio for both dimensions avoids distorting the canvas at the pixel cap.
      const ratio = this.snapshotSize
        ? this.snapshotSize / Math.max(width, height)
        : Math.min(2, global.devicePixelRatio || 1, 1600 / Math.max(width, height));
      const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      this.gl.viewport(0, 0, w, h);
      return aspect;
    }
    _drawMesh(mesh, opacity, visibleOpacity) {
      const gl = this.gl;
      gl.uniform1f(this.loc.asset, 0);
      const body = mesh.material === 'cake';
      const slice = body && this.drawCut;
      const half = mesh.halfSize?.[0];
      const offset = slice ? half * (1 - this.cut) * (mesh.square ? 1 : Math.SQRT1_2) : 0;
      const reach = !slice ? 0 : mesh.square ? half : Math.sqrt(Math.max(0,half*half - offset*offset));
      if (this.drawCut) gl.uniform4f(this.loc.cut,offset,reach,slice ? 1 : 0,half || 0);
      const look = this.animating?.material;
      if (this.animating) this.animating.tier(gl,this.loc.lift,mesh,opacity,this.transition?.target.includes(mesh));
      gl.uniform1f(this.loc.bump,body && this.icingTextures.get(look?.id || this.icingId) ? 1 : 0);
      const tier = Number(mesh.name?.replace('tier_', '')) - 1;
      gl.uniform3fv(this.loc.color, mesh.color || (mesh.material === 'board' ? [.962, .922, .860]
        : look?.colors[tier] || (this.tierColors[tier] ? this._colorChannels(this.tierColors[tier]) : this.cakeColor)));
      gl.uniform1f(this.loc.pattern, body ? look?.pattern ?? this.pattern : 0);
      gl.uniform3fv(this.loc.finish, mesh.material === 'board' || mesh.material === 'detail' ? [0, 0, 1] : look?.finish || this.finish);
      gl.uniform3fv(this.loc.surface, [mesh.bottom, mesh.top, mesh.material === 'board' || mesh.material === 'detail' ? 1 : 0]);
      const caster = mesh.material === 'board'
        ? this.models.get(this.modelKey())?.meshes[1] || mesh.contactCaster : mesh.contactCaster;
      const inset = caster?.surface?.lower ?? 0;
      gl.uniform3fv(this.loc.contact, caster
        ? [caster.halfSize[0] - inset, caster.halfSize[1] - inset, visibleOpacity.get(caster) || 0] : [1, 1, 0]);
      gl.uniform1f(this.loc.contactCorner, caster?.surface ? caster.surface.corner - inset : .08);
      gl.uniform1f(this.loc.square, mesh.square ? 1 : 0);
      gl.uniform1f(this.loc.opacity, opacity);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.enableVertexAttribArray(this.loc.pos);
      gl.vertexAttribPointer(this.loc.pos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(this.loc.normal);
      gl.vertexAttribPointer(this.loc.normal, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      if (slice) {
        // Two cut faces share a unit buffer across all tiers and shapes. The
        // shader projects the free edge onto the cylinder or square wall.
        if (!this.cutBuffer) {
          this.cutBuffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER,this.cutBuffer);
          gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([
            0,0,0, 1,0,0, 0,1,0, 0,1,0, 1,0,0, 1,1,0,
            0,0,1, 0,1,1, 1,0,1, 0,1,1, 1,1,1, 1,0,1
          ]),gl.STATIC_DRAW);
        } else gl.bindBuffer(gl.ARRAY_BUFFER,this.cutBuffer);
        gl.vertexAttribPointer(this.loc.pos,3,gl.FLOAT,false,12,0);
        gl.uniform4f(this.loc.cut,offset,reach,2,half);
        gl.drawArrays(gl.TRIANGLES,0,12);
      }
    }
    _drawAssetInstances(instances, alphaFor) {
      if (!instances.some(instance => instance.mesh))
        return;
      const gl = this.gl;
      gl.uniform1f(this.loc.asset, 1);
      gl.uniform3fv(this.loc.lift,IDLE_TRANSFORM);
      gl.uniform1f(this.loc.bump,0);
      gl.uniform1f(this.loc.pattern, 0);
      gl.uniform3fv(this.loc.finish, [0, 0, 1]);
      gl.uniform3fv(this.loc.surface, [0, 0, 1]);
      gl.uniform3fv(this.loc.contact, [1, 1, 0]);
      gl.uniform1f(this.loc.square, 0);
      gl.enableVertexAttribArray(this.loc.pigment);
      gl.disable(gl.CULL_FACE);
      try {
        let mesh = null, previousOpacity = null, previousMaterial = null;
        let previousColor = null, previousIvory = null;
        const sameColor = (a, b) => a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
        const bound = [null, null, null];
        const textured = instances.some(instance => instance.mesh?.groups.some(group => group.textures));
        if (textured)
          this.loc.maps.forEach((location, index) => gl.uniform1i(location, index));
        for (const instance of instances) {
          const opacity = alphaFor(instance.anchorTier);
          if (!instance.mesh || opacity <= 0)
            continue;
          if (opacity !== previousOpacity) {
            gl.depthMask(opacity >= .9999);
            gl.uniform1f(this.loc.opacity, opacity);
            previousOpacity = opacity;
          }
          this.animating?.piece(gl,this.loc.pop,instance.owner,this.drawTime);
          gl.uniformMatrix4fv(this.loc.assetTransform, false, instance.matrix);
          if (mesh !== instance.mesh) {
            mesh = instance.mesh;
            gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
            const stride = mesh.stride * Float32Array.BYTES_PER_ELEMENT;
            gl.vertexAttribPointer(this.loc.pos, 3, gl.FLOAT, false, stride, 0);
            gl.vertexAttribPointer(this.loc.normal, 3, gl.FLOAT, false, stride, 12);
            gl.vertexAttribPointer(this.loc.pigment, 2, gl.FLOAT, false, stride, 24);
            if (mesh.stride > 8) {
              gl.enableVertexAttribArray(this.loc.assetUv);
              gl.enableVertexAttribArray(this.loc.assetTangent);
              gl.vertexAttribPointer(this.loc.assetUv, 2, gl.FLOAT, false, stride, 32);
              gl.vertexAttribPointer(this.loc.assetTangent, 4, gl.FLOAT, false, stride, 40);
            } else {
              gl.disableVertexAttribArray(this.loc.assetUv);
              gl.disableVertexAttribArray(this.loc.assetTangent);
            }
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
          }
          for (const group of mesh.groups) {
            const color = group.tintable && instance.tint ? instance.tint
              : group.ivory ? instance.defaultTint : group.color;
            const ivory = group.ivory || color;
            if (!sameColor(color, previousColor)) gl.uniform3fv(this.loc.color, color);
            if (!sameColor(ivory, previousIvory)) gl.uniform3fv(this.loc.ivory, ivory);
            previousColor = color; previousIvory = ivory;
            if (!previousMaterial || group.roughness !== previousMaterial.roughness
              || group.metallic !== previousMaterial.metallic
              || Boolean(group.textures) !== Boolean(previousMaterial.textures)
              || Boolean(group.replaceFactor) !== Boolean(previousMaterial.replaceFactor))
              gl.uniform4f(this.loc.material, group.roughness ?? 0, group.metallic ?? 0,
                group.textures ? 2 : group.roughness === undefined ? 0 : 1, group.replaceFactor ? 1 : 0);
            previousMaterial = group;
            group.textures?.forEach((texture, index) => {
              if (texture !== bound[index]) {
                gl.activeTexture(gl.TEXTURE0 + index);
                gl.bindTexture(gl.TEXTURE_2D, texture);
                bound[index] = texture;
              }
            });
            gl.drawElements(gl.TRIANGLES, group.count, gl.UNSIGNED_SHORT, group.offset);
          }
        }
      } finally {
        gl.enable(gl.CULL_FACE);
        gl.disableVertexAttribArray(this.loc.pigment);
        gl.disableVertexAttribArray(this.loc.assetUv);
        gl.disableVertexAttribArray(this.loc.assetTangent);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1f(this.loc.asset, 0);
      }
    }
    _draw(now, force = false) {
      if (this.disposed || this.contextLost || (!force && (!this.pageVisible || !this.sceneVisible)))
        return;
      const gl = this.gl, aspect = this._resize();
      if (aspect === null) {
        if (force)
          throw Error('The 3D preview has no drawable area.');
        return;
      }
      const modelToDraw = this.models.get(this.modelKey());
      const top = modelToDraw?.meshes[this.selection.tiers];
      const surfaces = top ? modelToDraw.meshes.slice(1, this.selection.tiers + 1) : [];
      if (this.details && top) {
        try {
          if (this.cameraBounds)
            this._updateCameraDetails();
          else
            this._prepareDetails(top, surfaces);
        }
        catch (error) {
          if (force)
            throw error;
          this._status('The customized preview could not draw. Please reload the page.', 'error');
          return;
        }
      }
      this.animating = force ? null : this.motion;
      this.animating?.frame(now);
      this.drawTime = now;
      if (!force) this._moveScene(now);
      this.drawCut = !this.gallery && !force && this.cut > .0001;
      const visible = this._weightsAt(now);
      const matrices = this.getMatrices(aspect, now);
      const { model, view, mvp } = matrices, rotation = this.getRotationMatrix();
      const visibleOpacity = new Map(visible.map(item => [item.mesh, item.opacity]));
      gl.useProgram(this.program);
      const look = this.animating?.material;
      const icing = this.icingTextures.get(look?.id || this.icingId);
      gl.uniform1f(this.loc.strength,look?.strength ?? 1);
      gl.uniform3fv(this.loc.lift,IDLE_TRANSFORM);
      if (this.motion) gl.uniform2f(this.loc.pop,0,0);
      if (icing) {
        gl.activeTexture(gl.TEXTURE0 + 3);
        gl.bindTexture(gl.TEXTURE_2D,icing);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.uniform1i(this.loc.icing, icing ? 3 : 0);
      if (this.drawCut) {
        gl.activeTexture(gl.TEXTURE0 + 4);
        this.crumbTexture ||= this._makeCrumbTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.crumbTexture);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(this.loc.crumb, 4);
        // Use the same 28 cm reference base as the existing model assets.
        gl.uniform1f(this.loc.cm, surfaces[0].halfSize[0] * 2 / 28);
        const c = this.layerColors;
        gl.uniform3f(this.loc.sponge,c[0],c[1],c[2]);
        gl.uniform3f(this.loc.filling,c[3],c[4],c[5]);
        gl.uniform3f(this.loc.ganache,c[6],c[7],c[8]);
      }
      gl.uniformMatrix4fv(this.loc.mvp, false, mvp);
      const orientation = new Float32Array([
        rotation[0], rotation[1], rotation[2], rotation[4], rotation[5], rotation[6],
        rotation[8], rotation[9], rotation[10]
      ]);
      gl.uniformMatrix3fv(this.loc.rotation, false, orientation);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (modelToDraw?.draw) {
        modelToDraw.draw(mvp, orientation);
        gl.useProgram(this.program);
      } else visible.filter(item => item.opacity >= .9999).forEach(item => this._drawMesh(item.mesh, 1, visibleOpacity));
      const mv = matMul(view, model);
      const depth = mesh => mv[2] * mesh.center[0] + mv[6] * mesh.center[1]
        + mv[10] * mesh.center[2] + mv[14];
      const fading = visible.filter(item => item.opacity > 0 && item.opacity < .9999)
        .sort((a, b) => depth(a.mesh) - depth(b.mesh));
      if (fading.length) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        fading.forEach(item => this._drawMesh(item.mesh, item.opacity, visibleOpacity));
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      if (this.drawCut) gl.uniform4f(this.loc.cut,0,0,0,0);
      if (this.details && top && !this.drawCut) {
        gl.uniform1f(this.loc.bump,0);
        try {
          const alphaFor = tier => visibleOpacity.get(surfaces[(tier || surfaces.length) - 1]) || 0;
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          for (const mesh of this.details.meshes) {
            const alpha = alphaFor(mesh.anchorTier);
            gl.depthMask(alpha >= .9999);
            if (alpha > 0)
              this._drawMesh(mesh, alpha, visibleOpacity);
          }
          this._drawAssetInstances(this._renderInstances(), alphaFor);
          gl.depthMask(false);
          this.details.drawText(mvp, alphaFor);
        }
        catch (error) {
          if (force)
            throw error;
          this._status('The customized preview could not draw. Please reload the page.', 'error');
          return;
        }
        finally {
          // The text program has a different attribute layout and a four-vertex
          // UV buffer. Do not let it feed next frame's indexed cake/asset draw.
          if (this.details.program && (this.details.text || this.details.labels.length)) {
            if (this.textAttributes?.program !== this.details.program)
              this.textAttributes = { program: this.details.program,
                locations: ['aPos', 'aUV'].map(name => gl.getAttribLocation(this.details.program, name)) };
            for (const location of this.textAttributes.locations)
              if (location >= 0) gl.disableVertexAttribArray?.(location);
          }
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
      }
      if (!this.loadingStructure && !this.contextLost && !gl.isContextLost?.()) {
        const issue = this._incomplete();
        if (issue) this._status(issue, issue.startsWith('Loading') ? 'pending' : 'partial');
        else this._status('3D preview ready.', 'ready');
      }
      this.frameMatrices = matrices;
      this.frameProjection = this._projectionContext(matrices, visibleOpacity);
      try {
        this.onFrame();
      }
      finally {
        this.frameMatrices = null;
        this.frameProjection = null;
      }
      if (this.transition || this.sizeTransition || this.sceneMove || this.layerFade || this.animating?.moving)
        this.requestDraw();
    }
    // Top-face handles use the same tier surface as the rendered details.
    // The movement probe samples the plane without clipping the derivative at its edge.
    projectTop(x, y, decorationId = null, tier = null, probe = false) {
      if (!Number.isFinite(x) || !Number.isFinite(y))
        return null;
      tier = Number.isInteger(tier) ? clamp(tier, 1, this.selection.tiers) : this.selection.tiers;
      const top = this.models.get(this.modelKey())?.meshes[tier];
      if (!top || this.contextLost || this.disposed)
        return null;
      const geometry = global.CakeGeometry;
      const [localX, localZ] = top.surface ? geometry.percentToLocal(top.surface, x, y)
        : [(x / 50 - 1) * top.halfSize[0], (y / 50 - 1) * top.halfSize[1]];
      const above = tier < this.selection.tiers ? this.models.get(this.modelKey()).meshes[tier + 1] : null;
      const exposed = probe || !top.surface || geometry.isTopExposed(top.surface, above?.surface, localX, localZ);
      const point = [localX, top.top + .008, localZ];
      return this._projectAttachment(point, [0, 1, 0], top, tier, exposed, decorationId);
    }
    _invalidateScene() {
      this.textAttributes = null;
      this.sceneIndex = null;
      this.proxyIndex = null;
      this.renderInstances = null;
      this.renderedDetailState = null;
      this.renderedDetailTop = null;
      this.frameMatrices = null;
      this.frameProjection = null;
    }
    _renderInstances() {
      const source = this.details?.instances || [];
      if (!this.previews.size) return source;
      if (this.renderInstances?.source !== source || this.renderInstances.revision !== this.previewRevision)
        this.renderInstances = { source, revision: this.previewRevision,
          items: source.map(instance => this.previews.get(instance.owner) || instance) };
      return this.renderInstances.items;
    }
    _sceneIndex() {
      const details = this.details;
      const instances = this._renderInstances();
      if (this.sceneIndex?.instances === instances && this.sceneIndex.meshes === details?.meshes
        && this.sceneIndex.labels === details?.labels && this.sceneIndex.text === details?.text
        && this.sceneIndex.key === details?.key && this.sceneIndex.detailState === this.detailState) return this.sceneIndex;
      const byOwner = new Map(), data = new Map();
      for (const record of details?.assets?.entries.values() || [])
        if (record.gpu && record.data) data.set(record.gpu, record.data);
      for (const instance of instances) byOwner.set(instance.owner, {
        instance, center: instance.bounds.map(([low, high]) => (low + high) / 2), inverse: null });
      const proxies = details ? [...details.meshes, ...instances.filter(item => item.mesh),
        ...details.labels.map(label => label.mesh), ...(details.text ? [details.text.mesh] : [])]
        .filter(item => item.bounds) : [];
      return this.sceneIndex = { instances, meshes: details?.meshes, labels: details?.labels,
        text: details?.text, key: details?.key, detailState: this.detailState,
        pieces: new Map(this.detailState.decorations.map(piece => [piece.id, piece])), byOwner, data, proxies, tree: null };
    }
    // The committed broad phase survives camera motion and preview transforms.
    // Preview owners are tested separately and their committed proxies excluded;
    // this avoids rebuilding a whole tree on every pointer movement. Placement,
    // design validation and authoritative transforms remain outside the renderer.
    _committedProxyIndex() {
      const details = this.details;
      if (!details) return null;
      const index = this.proxyIndex;
      if (index?.instances === details.instances && index.meshes === details.meshes
        && index.labels === details.labels && index.text === details.text && index.key === details.key)
        return index;
      const proxies = [...details.meshes, ...details.instances.filter(item => item.mesh),
        ...details.labels.map(label => label.mesh), ...(details.text ? [details.text.mesh] : [])]
        .filter(item => item.bounds);
      return this.proxyIndex = { instances: details.instances, meshes: details.meshes,
        labels: details.labels, text: details.text, key: details.key, proxies, tree: null,
        byOwner: new Map(details.instances.map(item => [item.owner, item])), occluders: new Map() };
    }
    _visitProxyCandidates(origin, direction, limit, visit) {
      // Return true on an accepted blocker; picking visitors return false to
      // continue searching for the nearest triangle. Keep small-scene scans cheap.
      for (const item of this.previews.values()) {
        if (!item.mesh) continue;
        const near = rayBox(origin, direction, item.bounds, limit);
        if (near !== null && visit(item, near)) return true;
      }
      const index = this._committedProxyIndex();
      if (!index) return false;
      const candidate = item => {
        if (this.previews.has(item.owner)) return false;
        const near = rayBox(origin, direction, item.bounds, limit);
        return near !== null && Boolean(visit(item, near));
      };
      if (index.proxies.length < SPATIAL_INDEX_MIN_PROXIES) return index.proxies.some(candidate);
      if (!index.tree) index.tree = boundsTree(index.proxies);
      const walk = node => {
        if (!node || rayBox(origin, direction, node.bounds, limit) === null) return false;
        if (node.items) return node.items.some(candidate);
        return walk(node.left) || walk(node.right);
      };
      return walk(index.tree);
    }
    _proxyOccluded(origin, direction, decorationId) {
      const proxies = this._sceneIndex().proxies;
      // Preserve the existing inexpensive path at ordinary production counts.
      // Dense low-count fixtures did not consistently benefit from indexing.
      if (proxies.length < SPATIAL_INDEX_MIN_PROXIES)
        return proxies.some(item => item.owner !== decorationId
          && rayBox(origin, direction, item.bounds, .999) !== null);
      const index = this._committedProxyIndex();
      if (!index) return false;
      const cached = index.occluders.get(decorationId);
      // Positive-only temporal coherence: always test the cached bound against
      // this ray. Resolve preview changes/cancellation by stable owner ID, so
      // a moved occluder never leaves a stale invisible marker behind.
      const previous = cached && (this.previews.get(cached.owner) || index.byOwner.get(cached.owner) || cached);
      if (previous && previous.owner !== decorationId
        && rayBox(origin, direction, previous.bounds, .999) !== null) return true;
      let blocker = null;
      const blocked = this._visitProxyCandidates(origin, direction, .999, item => {
        if (item.owner === decorationId) return false;
        blocker = item;
        return true;
      });
      if (blocker) index.occluders.set(decorationId, blocker);
      else index.occluders.delete(decorationId);
      return blocked;
    }
    _projectionContext(matrices = this.frameMatrices || this.getMatrices(), opacity = null) {
      const mv = matMul(matrices.view, matrices.model);
      const scale2 = mv[0] * mv[0] + mv[1] * mv[1] + mv[2] * mv[2];
      const eye = [0, 1, 2].map(i => -(mv[i * 4] * mv[12] + mv[i * 4 + 1] * mv[13]
        + mv[i * 4 + 2] * mv[14]) / scale2);
      return { matrices, eye, opacity: opacity || new Map(this._weightsAt(performance.now())
        .map(item => [item.mesh, item.opacity])) };
    }
    projectDecoration(piece, { selectedHandle = false } = {}) {
      if (!piece || this.disposed || this.contextLost) return null;
      const record = this._sceneIndex().byOwner.get(piece.id);
      if (!record) return this.projectTop(piece.x, piece.y, piece.id, piece.tier);
      const { instance, center } = record;
      if (!instance.mesh) return null;
      const tier = instance.anchorTier, target = this.models.get(this.modelKey())?.meshes[tier];
      const projection = target && this._projectAttachment(center, instance.normal, target, tier, true, piece.id, selectedHandle);
      if (selectedHandle && projection?.visible && instance.bounds) {
        const { matrices: { mvp } } = this.frameProjection || this._projectionContext();
        // Project only the selected, rendered instance. Its live attachment
        // matrix includes bearing, side orientation, inclination and scale.
        const mesh = this._sceneIndex().data.get(instance.mesh);
        if (mesh) {
          const m = matMul(mvp,instance.matrix), v = mesh.vertices;
          const width = this.input.clientWidth, height = this.input.clientHeight;
          let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
          for (let i=0; i<v.length; i+=mesh.stride) {
            const x=v[i], y=v[i+1], z=v[i+2];
            const w=m[3]*x+m[7]*y+m[11]*z+m[15];
            if (w<=0) continue;
            const u=((m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5+.5)*width;
            const t=(.5-(m[1]*x+m[5]*y+m[9]*z+m[13])/w*.5)*height;
            left=Math.min(left,u); right=Math.max(right,u);
            top=Math.min(top,t); bottom=Math.max(bottom,t);
          }
          if (right>=left && bottom>=top && projection.facing) projection.outline={left,top,right,bottom};
        }
      }
      return projection;
    }
    _projectAttachment(point, normal, top, tier, exposed, decorationId, selectedHandle = false) {
      const context = this.frameProjection || this._projectionContext();
      const { matrices: { mvp }, eye, opacity } = context;
      const facing = normal.reduce((sum, value, i) => sum + value * (eye[i] - point[i]), 0);
      const [cx, cy, cz, cw] = transformPoint(mvp, point);
      const alpha = opacity.get(top) || 0;
      const inFrustum = cw > 0 && Math.abs(cx) <= cw && Math.abs(cy) <= cw && Math.abs(cz) <= cw;
      const direction = point.map((value, i) => value - eye[i]);
      let blocked = false;
      // Avoid any occlusion query for a point already rejected by the lens/face.
      if (inFrustum && facing > 0 && alpha > .95 && exposed) {
        const meshes = this.models.get(this.modelKey()).meshes;
        for (let i = tier + 1; i <= this.selection.tiers && !blocked; i++)
          blocked = rayBox(eye, direction, meshes[i].bounds, .999) !== null;
        if (!blocked && decorationId && this.details)
          blocked = this._proxyOccluded(eye, direction, decorationId);
      }
      const anchorVisible = exposed && inFrustum && facing > 0 && alpha > .95 && !blocked;
      return {
        x: (cx / cw * .5 + .5) * this.input.clientWidth,
        y: (.5 - cy / cw * .5) * this.input.clientHeight,
        // A selected handle is an explicit UI affordance, NOT a mesh-visibility
        // test. The default preserves the original conservative anchor policy.
        visible: selectedHandle ? inFrustum && alpha > .95 : anchorVisible,
        anchorVisible, inFrustum, facing: facing>0, occluded: blocked, visibilityApproximate: true
      };
    }
    _syncQueryDetails() {
      if (this.disposed || this.contextLost) return false;
      const model = this.models.get(this.modelKey()), top = model?.meshes[this.selection.tiers];
      if (!top) return false;
      if (this.details) this._prepareDetails(top, model.meshes.slice(1, this.selection.tiers + 1));
      return true;
    }
    // New integration APIs use CANVAS-local CSS pixels and original cake units.
    // They never select an object or commit/validate a design action.
    getCameraProjection() {
      if (!this._syncQueryDetails()) return null;
      if (this.cameraBounds) this._updateCameraDetails();
      const matrices = this.getMatrices();
      const inverseMVP = inverse(matrices.mvp);
      if (!inverseMVP) return null;
      return { ...matrices, inverseMVP, width: this.canvas.clientWidth, height: this.canvas.clientHeight };
    }
    projectPoint(point) {
      if (!Array.isArray(point) || point.length !== 3 || !point.every(Number.isFinite)) return null;
      const camera = this.getCameraProjection();
      if (!camera || !(camera.width > 0 && camera.height > 0)) return null;
      const [x, y, z, w] = transformPoint(camera.mvp, point);
      if (Math.abs(w) < 1e-10) return null;
      return { x: (x / w * .5 + .5) * camera.width, y: (.5 - y / w * .5) * camera.height,
        depth: z / w, visible: w > 0 && Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= w };
    }
    getPickingRay(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      const camera = this.getCameraProjection();
      if (!camera || !(camera.width > 0 && camera.height > 0)
        || x < 0 || y < 0 || x > camera.width || y > camera.height) return null;
      const points = [-1, 1].map(z => {
        const p = transformPoint(camera.inverseMVP, [x / camera.width * 2 - 1, 1 - y / camera.height * 2, z]);
        return p.slice(0, 3).map(value => value / p[3]);
      });
      const delta = points[1].map((value, i) => value - points[0][i]), length = Math.hypot(...delta);
      if (!Number.isFinite(length) || length < 1e-10) return null;
      return { origin: points[0], direction: delta.map(value => value / length), maxDistance: length };
    }
    getInstanceTransform(id) {
      if (!this._syncQueryDetails()) return null;
      const instance = this._sceneIndex().byOwner.get(id)?.instance;
      return instance ? { id, matrix: new Float32Array(instance.matrix),
        bounds: instance.bounds.map(pair => pair.slice()), normal: instance.normal.slice(),
        point: instance.point.slice(), tier: instance.anchorTier, ready: Boolean(instance.mesh),
        preview: this.previews.has(id) } : null;
    }
    previewDecoration(id, pose) {
      if (!this._syncQueryDetails() || !pose || typeof pose !== 'object') return false;
      const original = this._sceneIndex().pieces.get(id);
      const instance = this._sceneIndex().byOwner.get(id)?.instance;
      const api = global.CakeDecorationAssets, catalog = global.DecorationCatalog;
      if (!original || !instance?.mesh || !api || !catalog) return false;
      for (const key of Object.keys(pose))
        if (!PREVIEW_FIELDS.has(key) && pose[key] !== original[key]) return false;
      // Geometry/variant swaps belong to committed asset loading, not a drag.
      if ((pose.id !== undefined && pose.id !== id) || (pose.type !== undefined && pose.type !== original.type)
        || (pose.variant !== undefined && pose.variant !== original.variant)) return false;
      const next = { ...original, ...pose };
      for (const key of ['x', 'y', 'u', 'v', 'scale', 'rotation', 'tilt', 'tier'])
        if (next[key] !== undefined && !(key === 'tier' && next[key] === null) && !Number.isFinite(next[key])) return false;
      if (!(next.scale > 0) || (next.surface !== 'top' && next.surface !== 'side')) return false;
      const tier = next.tier == null ? this.selection.tiers : next.tier;
      if (!Number.isInteger(tier) || tier < 1 || tier > this.selection.tiers) return false;
      const stack = this.models.get(this.modelKey()).meshes;
      const definition = catalog.get(original.type), variant = catalog.variant(definition, original.variant);
      const placement = api.attachment(next, variant, stack[tier].surface, stack[1].surface.width,
        global.DecorationContactData?.[definition.id + '/' + variant.id]);
      if (!placement || !placement.matrix.every(Number.isFinite)) return false;
      this.previews.set(id, { ...instance, ...placement, anchorTier: tier });
      this.previewRevision++;
      this.sceneIndex = null;
      this.requestDraw();
      return true;
    }
    clearDecorationPreview(id = null) {
      const changed = id === null ? this.previews.size > 0 : this.previews.has(id);
      if (!changed) return false;
      if (id === null) this.previews.clear(); else this.previews.delete(id);
      this.previewRevision++;
      this.sceneIndex = null;
      this.renderInstances = null;
      this.requestDraw();
      return true;
    }
    setCameraInteractionEnabled(enabled) {
      this.cameraInteractionEnabled = Boolean(enabled);
      if (!this.cameraInteractionEnabled) {
        // A captured piece owns the current projection, just like a manual orbit.
        // A pending step transition may finish its cutaway, but must not turn the ray.
        if (this.sceneMove) this.sceneMove.manual = true;
        this._cancelInput();
      }
    }
    pickDecoration(x, y) {
      const hit = this.pick(x, y);
      return hit?.kind === 'decoration' ? hit : null;
    }
    pick(x, y) {
      const ray = this.getPickingRay(x, y);
      if (!ray) return null;
      const scene = this._sceneIndex();
      let limit = ray.maxDistance, hit = null;
      const accept = (distance, item, kind, approximate = false) => {
        if (distance === null || distance >= limit) return;
        limit = distance;
        hit = { id: item.owner || null, kind, tier: item.anchorTier || null, distance,
          point: ray.origin.map((value, axis) => value + ray.direction[axis] * distance), approximate };
        if (kind === 'cake' && item.id) hit.partId = item.id;
      };
      const opacity = new Map(this._weightsAt(performance.now()).map(item => [item.mesh, item.opacity]));
      const { meshes:surfaces, parts } = this.models.get(this.modelKey());
      // Use the same camera ray and depth limit for Gallery pieces (including
      // locked foreground objects) and editable attachments.
      for (const mesh of parts || opacity.keys()) {
        if ((!parts && opacity.get(mesh) <= .95) || rayBox(ray.origin, ray.direction, mesh.bounds, limit) === null) continue;
        accept(rayTriangles(ray.origin, ray.direction, mesh.vertices, mesh.indices, 3, limit), mesh, 'cake');
      }
      this._visitProxyCandidates(ray.origin, ray.direction, limit, (item, near) => {
        const tier = item.anchorTier || this.selection.tiers;
        if (near >= limit || (opacity.get(surfaces[tier]) || 0) <= .95) return false;
        const data = scene.data.get(item.mesh);
        if (!data) {
          // Procedural/message geometry exposes bounds only in the supplied
          // CakeDetails contract. Preserve its conservative blocker policy.
          accept(near, item, 'proxy-blocker', true);
          return false;
        }
        const record = scene.byOwner.get(item.owner);
        const inv = record.inverse || (record.inverse = inverse(item.matrix));
        if (!inv) return false;
        const origin = transformPoint(inv, ray.origin).slice(0, 3);
        // Keep this direction unnormalized: t stays in original cake units.
        const direction = transformPoint(inv, ray.direction, 0).slice(0, 3);
        accept(rayTriangles(origin, direction, data.vertices, data.elements, data.stride, limit), item, 'decoration');
        return false;
      });
      return hit;
    }
    snapshotDesign(size = 1200, options = {}) {
      if (this.disposed || this.contextLost || !this.current.length)
        throw Error('A live 3D preview is needed. Download JSON and retry after the graphics preview recovers.');
      if (!(this.canvas.clientWidth > 0 && this.canvas.clientHeight > 0))
        throw Error('Show the 3D preview before exporting its image. Download JSON to keep the exact design.');

      const view = { ...this.view }, cut = this.cut;
      const bounds = this.cameraBounds, baseline = bounds?.baselineRadius;
      const now = performance.now() + TRANSITION_MS + 1;
      try {
        // Export a whole cake even from the Flavors inspection camera.
        if (cut) {
          this.cut = 0;
          Object.assign(this.view, DEFAULT_VIEW);
        }
        this._draw(now, true);
        if (bounds) {
          this._updateCameraDetails({ constrain: false });
          bounds.baselineRadius = bounds.visualRadius;
          this.view.zoom = DEFAULT_VIEW.zoom;
        } else {
          this.fitView({ settle: true });
        }
        return this.snapshot(size, options);
      } finally {
        this.view = view;
        this.cut = cut;
        if (bounds) bounds.baselineRadius = baseline;
        if (!this.disposed && !this.contextLost) {
          this._draw(now, true);
          if (this.cut) this.requestDraw();
          this._reportZoomLimits();
        }
      }
    }
    snapshot(size = 240, { highResolution = false, includePreview = false } = {}) {
      if (this.disposed || this.contextLost || !this.current.length)
        throw Error('A live 3D preview is needed for a snapshot.');
      size = clamp(Math.round(Number(size) || 240), 96, highResolution ? 1600 : 512);
      const now = performance.now() + TRANSITION_MS + 1;
      const previews = !includePreview && this.previews.size ? this.previews : null;
      if (previews) {
        this.previews = new Map();
        this.previewRevision++;
        this.sceneIndex = null;
        this.renderInstances = null;
      }
      try {
        // Re-render at export resolution; enlarging a small PNG would stay blurry.
        if (highResolution)
          this.snapshotSize = size;
        this._draw(now, true);
        if (this._incomplete() || this.gl.isContextLost?.() || this.gl.getError?.())
          throw Error('The 3D preview is incomplete. Retry or download the exact design JSON.');
        const canvas = document.createElement('canvas');
        const aspect = this.canvas.width / this.canvas.height;
        canvas.width = Math.round(aspect >= 1 ? size : size * aspect);
        canvas.height = Math.round(aspect >= 1 ? size / aspect : size);
        const ctx = canvas.getContext('2d');
        if (!ctx)
          throw Error('Image export is unavailable in this browser.');
        ctx.fillStyle = '#FFF8F0';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(this.canvas, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png');
      }
      finally {
        if (previews) {
          this.previews = previews;
          this.previewRevision++;
          this.sceneIndex = null;
          this.renderInstances = null;
        }
        if (highResolution) {
          this.snapshotSize = null;
          this._draw(now, true);
        }
        if (previews || this.cut) this.requestDraw();
      }
    }
    dispose() {
      if (this.disposed)
        return;
      this.disposed = true;
      this._releaseGallery();
      this.generation++;
      this.requestVersion++;
      if (this.frameId !== null)
        cancelAnimationFrame(this.frameId);
      this.observer?.disconnect();
      this.sceneObserver?.disconnect();
      this.listeners.forEach(([el, name, fn, options]) => el.removeEventListener(name, fn, options));
      this.listeners.length = 0;
      this.frameId = null;
      this._cancelInput();
      const released = new Set();
      for (const model of this.models.values())
        for (const mesh of model.meshes) {
          if (released.has(mesh))
            continue;
          released.add(mesh);
          this.gl.deleteBuffer(mesh.buffer);
          this.gl.deleteBuffer(mesh.index);
        }
      if (this.cutBuffer) this.gl.deleteBuffer(this.cutBuffer);
      if (this.crumbTexture) this.gl.deleteTexture(this.crumbTexture);
      for (const texture of this.icingTextures.values()) if (texture) this.gl.deleteTexture(texture);
      this.icingTextures.clear();
      this.details?.dispose();
      this.details = null;
      this.previews.clear();
      this._invalidateScene();
      if (this.program) this.gl.deleteProgram(this.program);
      this.program = null;
      this.loc = null;
      this.cameraBounds = null;
      this.onFrame = () => {};
      this.onStatus = () => {};
      this.onDecorationStatus = null;
      this.onZoomLimits = null;
      this.loads.clear();
      this.models.clear();
      this.current = [];
      this.transition = null;
      this.sizeTransition = null;
    }
  }
  global.CakeRenderer = CakeRenderer;
})(window);
