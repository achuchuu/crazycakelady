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
  const DRAG_TURN = PI / 2; // Dragging the longer viewport side turns either axis 90 degrees.
  const DRAG_SLOP = .0125; // Ignore initial jitter smaller than 1.25% of the shorter viewport side.
  const AXIS_BIAS = 1.2; // Wait for a clear direction before locking a short drag.
  const TRANSITION_MS = 160;
  // Illustrative presentation sizes, not a mass-to-dimension conversion. The
  // largest scale fits the existing full-turn framing; the camera never refits.
  const WEIGHT_SCALES = Object.freeze({ '1kg': .84, '2kg': .94, '3kg': 1.04 });
  const normalizeWeight = weight => typeof weight === 'string'
    && Object.hasOwn(WEIGHT_SCALES, weight) ? weight : '1kg';
  const DEFAULT_COLOR = '#F6E1DC';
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
    const vertex = `attribute vec3 aPos; attribute vec3 aNorm;
      uniform mat4 uMVP; uniform mat3 uRotation;
      varying vec3 vNorm; varying vec3 vLocalNorm; varying vec3 vPosition;
      void main(){
        vNorm = normalize(uRotation * aNorm);
        vLocalNorm = aNorm; vPosition = aPos;
        gl_Position = uMVP * vec4(aPos,1.0);
      }`;
    const fragment = `precision mediump float;
      uniform vec3 uColor; uniform float uOpacity;
      uniform vec3 uFinish; // grain, horizontal ridges, sheen multiplier
      uniform float uPattern;
      uniform vec3 uSurface; // bottom Y, top Y, board material flag
      uniform vec3 uContact; // upper tier half-widths X/Z, visible opacity
      uniform float uSquare;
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
          vec2 corner = abs(vPosition.xz) - halfSize + vec2(0.08);
          distanceToTier = length(max(corner, 0.0))
            + min(max(corner.x, corner.y), 0.0) - 0.08;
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
        vec3 n = normalize(vNorm);
        vec3 key = normalize(vec3(-0.45,0.88,0.67));
        vec3 fill = normalize(vec3(0.9,0.25,-0.3));
        vec3 ambient = mix(vec3(0.50,0.43,0.39), vec3(0.69,0.68,0.66), n.y*0.5+0.5);
        vec3 light = ambient + vec3(0.34,0.33,0.32)*max(dot(n,key),0.0)
          + vec3(0.09,0.09,0.10)*max(dot(n,fill),0.0);
        float contact = contactShading() * mix(0.11,0.16,uSurface.z);
        float crease = (1.0-smoothstep(0.0,0.06,max(0.0,vPosition.y-uSurface.x)))
          * (1.0-abs(normalize(vLocalNorm).y)) * (1.0-uSurface.z) * 0.04;
        float surface = (1.0-uSurface.z) * (1.0-abs(normalize(vLocalNorm).y));
        float grain = fract(sin(dot(vPosition,vec3(12.9898,7.233,3.719)))*437.58);
        light *= 1.0 - surface * (uFinish.x*grain + uFinish.y*(0.5+0.5*sin(vPosition.y*110.0)));
        float sheen = mix(1.0,uFinish.z,1.0-uSurface.z) * pow(max(dot(n,normalize(key+vec3(0.0,0.0,1.0))),0.0),
          mix(12.0,36.0,uSurface.z)) * mix(0.012,0.032,uSurface.z);
        vec3 base = uColor;
        if (uPattern > 0.5 && uPattern < 1.5) {
          float bark = sin(vPosition.x*26.0 + sin(vPosition.z*19.0)*3.0 + sin(vPosition.y*8.0));
          base *= .85 + .15 * smoothstep(-.7,.7,bark);
        } else if (uPattern > 1.5 && uPattern < 2.5) {
          float wash = .5+.5*sin(vPosition.x*3.0 + sin(vPosition.y*4.0)*1.6 + vPosition.z*2.0);
          base = mix(base, mix(base,vec3(1.0),.5),wash*.65);
        } else if (uPattern > 2.5) {
          float vein = abs(sin(vPosition.x*7.0 + vPosition.y*3.0 + sin(vPosition.z*4.0)*2.0));
          base *= 1.0 - (1.0-smoothstep(.025,.12,vein))*.25;
        }
        vec3 rgb = toDisplay((toLinear(base)*light + vec3(1.0,0.97,0.94)*sheen)
          * (1.0-contact-crease));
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
      this.view = { ...DEFAULT_VIEW };
      this.autoFitStructure = options.autoFitStructure === true;
      this.framedStructure = null;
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
      this.details = global.CakeDetails ? new global.CakeDetails(this.gl) : null;
      document.fonts?.ready.then(() => {
        if (this.disposed)
          return;
        if (this.details) {
          this.details.key = '';
          this.details.decorationKey = '';
        }
        this.requestDraw();
      });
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
      this._setupInput();
      if (options.observeVisibility !== false)
        this._setupVisibility();
      this._listen(canvas, 'webglcontextlost', event => {
        event.preventDefault();
        this.contextLost = true;
        this.requestVersion++;
        this.generation++;
        this._cancelInput();
        if (this.frameId !== null)
          cancelAnimationFrame(this.frameId);
        this.frameId = null;
        this.onStatus('3D preview interrupted. Waiting for graphics to recover.', true);
      });
      this._listen(canvas, 'webglcontextrestored', () => {
        this.contextLost = false;
        this.details = global.CakeDetails ? new global.CakeDetails(this.gl) : null;
        this.models.clear();
        this.loads.clear();
        this.current = [];
        this.transition = null;
        try {
          this._setupGL();
          this.select(this.selection.shape, this.selection.tiers, this.profile).catch(() => { });
        }
        catch (error) {
          this.contextLost = true;
          this.onStatus(error.message, true);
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
    _setupGL() {
      const gl = this.gl;
      this.program = createProgram(gl);
      this.loc = {
        pos: gl.getAttribLocation(this.program, 'aPos'),
        normal: gl.getAttribLocation(this.program, 'aNorm'),
        mvp: gl.getUniformLocation(this.program, 'uMVP'),
        rotation: gl.getUniformLocation(this.program, 'uRotation'),
        color: gl.getUniformLocation(this.program, 'uColor'),
        finish: gl.getUniformLocation(this.program, 'uFinish'),
        pattern: gl.getUniformLocation(this.program, 'uPattern'),
        opacity: gl.getUniformLocation(this.program, 'uOpacity'),
        surface: gl.getUniformLocation(this.program, 'uSurface'),
        contact: gl.getUniformLocation(this.program, 'uContact'),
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
          const p = mesh.positions, n = mesh.normals;
          const data = new Float32Array(p.length * 2);
          const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
          for (let i = 0; i < p.length / 3; i++) {
            for (let axis = 0; axis < 3; axis++) {
              data[i * 6 + axis] = p[i * 3 + axis];
              data[i * 6 + axis + 3] = n[i * 3 + axis];
              low[axis] = Math.min(low[axis], p[i * 3 + axis]);
              high[axis] = Math.max(high[axis], p[i * 3 + axis]);
            }
          }
          const prepared = {
            buffer: gl.createBuffer(), index: gl.createBuffer(),
            name: mesh.name, material: mesh.material, count: mesh.indices.length,
            center: low.map((v, i) => (v + high[i]) / 2),
            bottom: low[1], top: high[1],
            halfSize: [Math.max(Math.abs(low[0]), Math.abs(high[0])),
            Math.max(Math.abs(low[2]), Math.abs(high[2]))],
            square: raw.shape === 'square', contactCaster: null,
            radiusXZ: Math.sqrt(p.reduce((maximum, value, index) => index % 3 === 0 ? Math.max(maximum, value * value + p[index + 2] * p[index + 2]) : maximum, 0))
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
        // Classic script data also works on file://; no fetch, modules or library.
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
    async select(shape, tiers, profile = 'standard') {
      const desired = selection(shape, tiers), token = ++this.requestVersion;
      this.profile = profile === 'tall' && desired.tiers === 1 ? 'tall' : 'standard';
      this.selection = desired;
      if (!this.models.has(this.modelKey()))
        this.onStatus('Loading 3D cake…', false);
      try {
        const model = await this._load(desired.shape, this.profile);
        if (this.disposed || this.contextLost || token !== this.requestVersion)
          return this.getSelection();
        if (model.meshes.length <= desired.tiers)
          throw Error('This cake configuration needs the updated model package.');
        const target = model.meshes.slice(0, desired.tiers + 1);
        const now = performance.now(), visible = this._weightsAt(now);
        const noMotion = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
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
        // Reframe only after a structural selection, never while dragging or coloring.
        const structure = this.modelKey() + ':' + desired.tiers;
        if (this.autoFitStructure && structure !== this.framedStructure) {
          this.fitView({ settle: false });
          this.framedStructure = structure;
        }
        this.onStatus('3D preview ready.', false);
        this.requestDraw();
        return this.getSelection();
      }
      catch (error) {
        if (!this.disposed && token === this.requestVersion)
          this.onStatus(error.message, true);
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
    modelKey(shape = this.selection.shape, profile = this.profile) {
      return shape + (profile === 'tall' ? '-tall' : '');
    }
    getRotationMatrix() { return matMul(rotateX(this.view.pitch), rotateY(this.view.yaw)); }
    // Builder owns the design. Only a different shape/tier selection changes
    // which cached meshes are drawn; color and weight update uniforms/transforms.
    update(state) {
      this.setWeight(state.weight);
      this.setColor(state.color);
      const tierColors = Array.from({ length: global.BuilderCatalog?.maxTiers || 3 }, (_, i) => normalizeColor(state.tierColors?.[i]));
      const frosting = this.frostings.find(item => item.id === state.frosting);
      const finish = frosting ? [frosting.grain, frosting.ridges, frosting.sheen] : [0, 0, 1];
      const details = { decorations: state.decorations || [], message: state.message || '', messageStyle: state.messageStyle || 'plaque', ...(state.message ? {messageLettering:state.messageLettering,messageColor:state.messageColor,surfaceColor:tierColors[Math.max(0,Number(state.tiers)-1)] || normalizeColor(state.color) || this.color} : {}) };
      const pattern = frosting?.pattern || 0;
      if (JSON.stringify([tierColors, finish, details, pattern]) !== JSON.stringify([this.tierColors, this.finish, this.detailState, this.pattern])) {
        this.tierColors = tierColors;
        this.finish = finish;
        this.pattern = pattern;
        this.detailState = JSON.parse(JSON.stringify(details));
        this.requestDraw();
      }
      const next = selection(state.shape, state.tiers);
      const profile = state.heightProfile === 'tall' && next.tiers === 1 ? 'tall' : 'standard';
      if (next.shape !== this.selection.shape || next.tiers !== this.selection.tiers || profile !== this.profile) {
        return this.select(next.shape, next.tiers, profile);
      }
      return Promise.resolve(this.getSelection());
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
      if (immediate || global.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        || Math.abs(from - to) < 1e-8) {
        this.sizeScale = to;
        this.sizeTransition = null;
      }
      else {
        this.sizeTransition = { from, to, started: now, duration: TRANSITION_MS };
      }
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
    // Source vertices stay unchanged. Scale the cake and board together around
    // the common board-top anchor, separately from camera zoom and orientation.
    getMatrices(aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight), now = performance.now()) {
      aspect = Math.max(.1, aspect);
      const pitch = rotateX(this.view.pitch), yaw = rotateY(this.view.yaw);
      const model = matMul(yaw, matMul(uniformScale(this._sizeAt(now)), translate(0, -(this.view.pivotY ?? PIVOT_Y), 0)));
      const view = matMul(translate(0, 0, -CAMERA_DISTANCE / this.view.zoom), pitch);
      const fov = 2 * Math.atan(Math.tan(20 * PI / 180) / Math.min(1, aspect));
      const projection = perspective(fov, aspect, .1, 70);
      projection[9] = .04; // Keep the board anchor at 52% of the preview, clear of the caption.
      return { model, view, projection, mvp: matMul(matMul(projection, view), model) };
    }
    rotateYaw(radians) {
      if (!Number.isFinite(radians))
        return;
      this.view.yaw = wrapAngle(this.view.yaw + radians);
      this._reanchor();
      this.requestDraw();
    }
    rotatePitch(radians) {
      if (!Number.isFinite(radians))
        return;
      this.view.pitch = wrapAngle(this.view.pitch + radians);
      this._reanchor();
      this.requestDraw();
    }
    _setZoom(value) {
      if (!Number.isFinite(value))
        return;
      const zoom = clamp(value, MIN_ZOOM, MAX_ZOOM);
      if (zoom === this.view.zoom)
        return;
      this.view.zoom = zoom;
      this.requestDraw();
    }
    adjustZoom(delta) {
      if (Number.isFinite(delta))
        this._setZoom(this.view.zoom + delta);
      this._reanchor();
    }
    resetView() {
      this.view = { ...DEFAULT_VIEW };
      if (this.autoFitStructure) this.fitView();
      this._reanchor();
      this.requestDraw();
    }
    // Explicit customer action: fit the current stack without changing its pose.
    // Nothing calls this during rotation, resizing, or option changes.
    fitView({ settle = true } = {}) {
      const stack = this.models.get(this.modelKey())?.meshes;
      if (!stack || this.disposed || this.contextLost)
        return;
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
      const across = this.projectTop(x + 1, y, null, tier);
      const back = this.projectTop(x, y + 1, null, tier);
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
      return !this.disposed && !this.contextLost && this.pageVisible && this.sceneVisible
        && this.models.has(this.selection.shape);
    }
    _setupInput() {
      const input = this.input;
      this._listen(input, 'pointerdown', event => {
        if (!this._canInteract()
          || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)
          || (event.pointerType === 'mouse' && event.button !== 0) || this.pointers.size >= 2
          || event.target.closest('button, input, textarea, select, a'))
          return;
        input.focus({ preventScroll: true });
        input.setPointerCapture(event.pointerId);
        this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        this._reanchor();
      });
      this._listen(input, 'pointermove', event => {
        if (!this.pointers.has(event.pointerId) || !this.gesture
          || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY))
          return;
        this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        const points = [...this.pointers.values()], start = this.gesture;
        if (points.length === 2) {
          const distance = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
          this._setZoom(start.zoom * distance / start.distance);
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
        this._reanchor();
      };
      this._listen(input, 'pointerup', end);
      this._listen(input, 'pointercancel', end);
      this._listen(input, 'lostpointercapture', end);
      this._listen(global, 'blur', () => this._cancelInput());
      this._listen(input, 'wheel', event => {
        // Trackpad pinch is encoded as ctrl+wheel; ordinary scrolling stays native.
        if (!this._canInteract() || !event.ctrlKey || !Number.isFinite(event.deltaY))
          return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? input.clientHeight : 1;
        this._setZoom(this.view.zoom * Math.exp(-clamp(event.deltaY * unit, -1000, 1000) * .001));
        this._reanchor();
      }, { passive: false });
      this._listen(input, 'keydown', event => {
        if (!this._canInteract() || event.target !== input)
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
      const c = this.canvas, width = Math.max(1, c.clientWidth), height = Math.max(1, c.clientHeight);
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
      return width / height;
    }
    _drawMesh(mesh, opacity, visibleOpacity) {
      const gl = this.gl;
      const tier = Number(mesh.name?.replace('tier_', '')) - 1;
      gl.uniform3fv(this.loc.color, mesh.color || (mesh.material === 'board' ? [.962, .922, .860]
        : this.tierColors[tier] ? this._colorChannels(this.tierColors[tier]) : this.cakeColor));
      gl.uniform1f(this.loc.pattern, mesh.material === 'cake' ? this.pattern : 0);
      gl.uniform3fv(this.loc.finish, mesh.material === 'board' || mesh.material === 'detail' ? [0, 0, 1] : this.finish);
      gl.uniform3fv(this.loc.surface, [mesh.bottom, mesh.top, mesh.material === 'board' || mesh.material === 'detail' ? 1 : 0]);
      const caster = mesh.material === 'board'
        ? this.models.get(this.modelKey())?.meshes[1] || mesh.contactCaster : mesh.contactCaster;
      gl.uniform3fv(this.loc.contact, caster
        ? [...caster.halfSize, visibleOpacity.get(caster) || 0] : [1, 1, 0]);
      gl.uniform1f(this.loc.square, mesh.square ? 1 : 0);
      gl.uniform1f(this.loc.opacity, opacity);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.enableVertexAttribArray(this.loc.pos);
      gl.vertexAttribPointer(this.loc.pos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(this.loc.normal);
      gl.vertexAttribPointer(this.loc.normal, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
    _draw(now, force = false) {
      if (this.disposed || this.contextLost || (!force && (!this.pageVisible || !this.sceneVisible)))
        return;
      const gl = this.gl, aspect = this._resize();
      const { model, view, mvp } = this.getMatrices(aspect, now), rotation = this.getRotationMatrix();
      const visible = this._weightsAt(now);
      const visibleOpacity = new Map(visible.map(item => [item.mesh, item.opacity]));
      gl.useProgram(this.program);
      gl.uniformMatrix4fv(this.loc.mvp, false, mvp);
      gl.uniformMatrix3fv(this.loc.rotation, false, new Float32Array([
        rotation[0], rotation[1], rotation[2], rotation[4], rotation[5], rotation[6],
        rotation[8], rotation[9], rotation[10]
      ]));
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      visible.filter(item => item.opacity >= .9999).forEach(item => this._drawMesh(item.mesh, 1, visibleOpacity));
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
      const top = this.models.get(this.modelKey())?.meshes[this.selection.tiers];
      const opacity = top ? visibleOpacity.get(top) || 0 : 0;
      if (this.details && top) {
        try {
          const surfaces = this.models.get(this.modelKey()).meshes.slice(1, this.selection.tiers + 1);
          this.details.update(this.detailState, top, this.decorationOptions, surfaces);
          const alphaFor = tier => visibleOpacity.get(surfaces[(tier || surfaces.length) - 1]) || 0;
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          for (const mesh of this.details.meshes) {
            const alpha = alphaFor(mesh.anchorTier);
            gl.depthMask(alpha >= .9999);
            if (alpha > 0)
              this._drawMesh(mesh, alpha, visibleOpacity);
          }
          gl.depthMask(false);
          this.details.drawText(mvp, alphaFor);
        }
        catch (error) {
          if (force)
            throw error;
          this.onStatus('The customized preview could not draw. Please reload the page.', true);
          return;
        }
        finally {
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
      }
      this.onFrame();
      if (this.transition || this.sizeTransition)
        this.requestDraw();
    }
    // Highest-tier anchors are projected through the exact model/view/projection.
    // Convex top-face handles are hidden from the underside; GPU depth handles the actual objects.
    projectTop(x, y, decorationId = null, tier = null) {
      if (!Number.isFinite(x) || !Number.isFinite(y))
        return null;
      tier = Number.isInteger(tier) ? clamp(tier, 1, this.selection.tiers) : this.selection.tiers;
      const top = this.models.get(this.modelKey())?.meshes[tier];
      if (!top || this.contextLost || this.disposed)
        return null;
      const point = [(x / 50 - 1) * top.halfSize[0], top.top + .01, (y / 50 - 1) * top.halfSize[1]];
      const { mvp, view, model } = this.getMatrices();
      const mv = matMul(view, model);
      const cameraY = mv[1] * point[0] + mv[5] * point[1] + mv[9] * point[2] + mv[13];
      const cameraZ = mv[2] * point[0] + mv[6] * point[1] + mv[10] * point[2] + mv[14];
      const facing = mv[5] * (-cameraY) + mv[6] * (-cameraZ);
      const clip = [0, 1, 2, 3].map(row => mvp[row] * point[0] + mvp[4 + row] * point[1] + mvp[8 + row] * point[2] + mvp[12 + row]);
      const [cx, cy, cz, cw] = clip;
      let blocked = false;
      {
        const scale2 = mv[0] * mv[0] + mv[1] * mv[1] + mv[2] * mv[2];
        const eye = [0, 1, 2].map(i => -(mv[i * 4] * mv[12] + mv[i * 4 + 1] * mv[13] + mv[i * 4 + 2] * mv[14]) / scale2);
        const direction = point.map((v, i) => v - eye[i]);
        const upper = this.models.get(this.modelKey()).meshes.slice(tier + 1, this.selection.tiers + 1)
          .map(mesh => ({ bounds: [[-mesh.halfSize[0], mesh.halfSize[0]], [mesh.bottom, mesh.top], [-mesh.halfSize[1], mesh.halfSize[1]]] }));
        const details = decorationId && this.details
          ? [...this.details.meshes, ...this.details.labels.map(label => label.mesh), ...(this.details.text ? [this.details.text.mesh] : [])] : [];
        const meshes = [...upper, ...details];
        blocked = meshes.some(mesh => {
          if (mesh.owner === decorationId || !mesh.bounds)
            return false;
          let near = 0, far = .999;
          for (let axis = 0; axis < 3; axis++) {
            const [lo, hi] = mesh.bounds[axis], delta = direction[axis];
            if (Math.abs(delta) < 1e-8) {
              if (eye[axis] < lo || eye[axis] > hi)
                return false;
              continue;
            }
            const a = (lo - eye[axis]) / delta, b = (hi - eye[axis]) / delta;
            near = Math.max(near, Math.min(a, b));
            far = Math.min(far, Math.max(a, b));
            if (near > far)
              return false;
          }
          return far > 0 && near < .999;
        });
      }
      const alpha = this._weightsAt(performance.now()).find(item => item.mesh === top)?.opacity || 0;
      return {
        x: (cx / cw * .5 + .5) * this.input.clientWidth, y: (.5 - cy / cw * .5) * this.input.clientHeight,
        visible: cw > 0 && Math.abs(cx) <= cw && Math.abs(cy) <= cw && Math.abs(cz) <= cw && facing > 0 && alpha > .95 && !blocked
      };
    }
    snapshot(size = 240, { highResolution = false } = {}) {
      if (this.disposed || this.contextLost || !this.current.length)
        throw Error('A live 3D preview is needed for a snapshot.');
      size = clamp(Math.round(Number(size) || 240), 96, highResolution ? 1600 : 512);
      const now = performance.now() + TRANSITION_MS + 1;
      try {
        // Re-render at export resolution; enlarging a small PNG would stay blurry.
        if (highResolution)
          this.snapshotSize = size;
        this._draw(now, true);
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
        if (highResolution) {
          this.snapshotSize = null;
          this._draw(now, true);
        }
      }
    }
    dispose() {
      if (this.disposed)
        return;
      this.disposed = true;
      this.generation++;
      this.requestVersion++;
      if (this.frameId !== null)
        cancelAnimationFrame(this.frameId);
      this.observer?.disconnect();
      this.sceneObserver?.disconnect();
      this.listeners.forEach(([el, name, fn, options]) => el.removeEventListener(name, fn, options));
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
      this.details?.dispose();
      this.gl.deleteProgram(this.program);
      this.models.clear();
      this.current = [];
      this.transition = null;
      this.sizeTransition = null;
    }
  }
  global.CakeRenderer = CakeRenderer;
})(window);
