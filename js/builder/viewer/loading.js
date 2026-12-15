import { CakeDetails } from './details.js';
import { createProgram } from './shaders.js';
import { CAKE_MODELS } from './cake.js';
import { GalleryCakes } from '../logic/gallery.js';
import { selection, motionDisabled, TRANSITION_MS } from './scene.js';

function status(viewer, message, phase) {
    if (viewer.disposed || (viewer.statusPhase === phase && viewer.statusText === message)) return;
    viewer.statusPhase = phase;
    viewer.statusText = message;
    // Retry and the resource list describe the live scene only.
    if (phase === 'error') viewer.onDecorationStatus?.({ loading: [], failed: [] });
    viewer.onStatus(message, phase === 'error', phase);
  }

function incomplete(viewer) {
    if (viewer.loadingStructure || !viewer.current.length || viewer.transition || viewer.sizeTransition)
      return 'Loading 3D cake…';
    const assets = viewer.details?.assetStatus;
    if (assets?.failed.length) return 'Decoration preview incomplete.';
    if (assets?.loading.length) return 'Loading decorations…';
    if (viewer.detailState.message && document.fonts?.status === 'loading') return 'Loading lettering…';
    if (viewer.detailState.message && (!viewer.details?.text || viewer.details.messageStatus))
      return 'Lettering preview unavailable.';
    if (!viewer.details && viewer.detailState.decorations.length) return 'Decoration preview unavailable.';
    return '';
  }

function makeDetails(viewer) {
    if (!CakeDetails)
      return null;
    return new CakeDetails(viewer.gl, () => {
      if (viewer.disposed || viewer.contextLost || !viewer.details)
        return;
      viewer.details.key = '';
      if (viewer.cameraBounds)
        viewer.cameraBounds.detailsKey = null;
      viewer.requestDraw();
    });
  }

function retryDecorationAssets(viewer) { viewer.details?.assets?.retry(); }

async function waitForDecorationAssets(viewer, decorations = viewer.detailState.decorations) {
    await viewer.details?.waitForAssets(decorations);
  }

function setupGL(viewer) {
    const gl = viewer.gl;
    viewer.program = createProgram(gl);
    viewer.loc = {
      cut: gl.getUniformLocation(viewer.program, 'uCut'),
      sponge: gl.getUniformLocation(viewer.program, 'uSponge'),
      filling: gl.getUniformLocation(viewer.program, 'uFilling'),
      ganache: gl.getUniformLocation(viewer.program, 'uGanache'),
      crumb: gl.getUniformLocation(viewer.program, 'uCrumb'),
      cm: gl.getUniformLocation(viewer.program, 'uCm'),
      icing: gl.getUniformLocation(viewer.program, 'uIcing'),
      bump: gl.getUniformLocation(viewer.program, 'uBump'),
      pos: gl.getAttribLocation(viewer.program, 'aPos'),
      pigment: gl.getAttribLocation(viewer.program, 'aPigment'),
      assetUv: gl.getAttribLocation(viewer.program, 'aAssetUv'),
      assetTangent: gl.getAttribLocation(viewer.program, 'aAssetTangent'),
      material: gl.getUniformLocation(viewer.program, 'uMaterial'),
      maps: ['uAssetBase', 'uAssetNormal', 'uAssetOrm'].map(name => gl.getUniformLocation(viewer.program, name)),
      asset: gl.getUniformLocation(viewer.program, 'uAsset'),
      assetTransform: gl.getUniformLocation(viewer.program, 'uAssetTransform'),
      ivory: gl.getUniformLocation(viewer.program, 'uIvory'),
      normal: gl.getAttribLocation(viewer.program, 'aNorm'),
      mvp: gl.getUniformLocation(viewer.program, 'uMVP'),
      rotation: gl.getUniformLocation(viewer.program, 'uRotation'),
      color: gl.getUniformLocation(viewer.program, 'uColor'),
      finish: gl.getUniformLocation(viewer.program, 'uFinish'),
      pattern: gl.getUniformLocation(viewer.program, 'uPattern'),
      strength: gl.getUniformLocation(viewer.program, 'uStrength'),
      lift: gl.getUniformLocation(viewer.program, 'uLift'),
      pop: gl.getUniformLocation(viewer.program, 'uPop'),
      opacity: gl.getUniformLocation(viewer.program, 'uOpacity'),
      surface: gl.getUniformLocation(viewer.program, 'uSurface'),
      contact: gl.getUniformLocation(viewer.program, 'uContact'),
      contactCorner: gl.getUniformLocation(viewer.program, 'uContactCorner'),
      square: gl.getUniformLocation(viewer.program, 'uSquare')
    };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(0, 0, 0, 0);
  }

function validate(viewer, raw, shape) {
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

function upload(viewer, raw, sharedBoard = null) {
    const gl = viewer.gl, meshes = [];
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

function load(viewer, shape, profile = 'standard') {
    const key = viewer.modelKey(shape, profile);
    if (viewer.models.has(key))
      return Promise.resolve(viewer.models.get(key));
    if (viewer.loads.has(key))
      return viewer.loads.get(key);
    const generation = viewer.generation;
    const pending = (async () => {
      // The classic procedural geometry script also works on file://.
      await Promise.resolve();
      let raw = CAKE_MODELS?.[shape];
      if (raw && profile === 'tall') {
        if (!raw.profiles?.tall)
          throw Error('The tall profile needs the updated model package.');
        raw = { ...raw, tiers: 1, meshes: raw.profiles.tall };
      }
      if (!raw)
        throw Error('The cake preview could not load. Please reload the page.');
      viewer._validate(raw, shape);
      const sharedBoard = profile === 'tall' ? (await viewer._load(shape, 'standard')).meshes[0] : null;
      if (viewer.disposed || viewer.contextLost || generation !== viewer.generation) {
        throw Error('The graphics context is no longer available.');
      }
      const prepared = viewer._upload(raw, sharedBoard);
      viewer.models.set(key, prepared);
      return prepared;
    })();
    viewer.loads.set(key, pending);
    pending.finally(() => {
      if (viewer.loads.get(key) === pending)
        viewer.loads.delete(key);
    }).catch(() => { });
    return pending;
  }

function releaseGallery(viewer) {
    viewer.galleryRequest?.abort();
    viewer.galleryRequest = null;
    if (!viewer.gallery) return;
    const key = viewer.modelKey();
    if (!viewer.contextLost) viewer.models.get(key)?.dispose();
    viewer.models.delete(key);
  }

async function loadGallery(viewer) {
    const key = viewer.modelKey();
    const controller = viewer.galleryRequest = new AbortController();
    try {
      const model = await GalleryCakes.mount(viewer.gl, viewer.gallery.id, controller.signal);
      if (controller.signal.aborted) {
        model.dispose();
        throw controller.signal.reason;
      }
      model.colors(viewer.gallery.partColors);
      viewer.models.set(key, model);
      return model;
    } catch (error) {
      if (controller.signal.aborted) throw error;
      throw Error('This Gallery cake could not load in 3D.');
    }
  }

async function prepareStructure(viewer, { shape, tiers, heightProfile }) {
    const model = await viewer._load(shape, heightProfile);
    if (viewer.contextLost || viewer.disposed || model.meshes.length <= tiers)
      throw Error('The requested cake preview could not be prepared.');
  }

async function select(viewer, shape, tiers, profile = 'standard') {
    const desired = selection(shape, tiers), token = ++viewer.requestVersion;
    viewer.profile = profile === 'tall' && desired.tiers === 1 ? 'tall' : 'standard';
    viewer.selection = desired;
    if (viewer.disposed || viewer.contextLost) return viewer.getSelection();
    viewer.loadingStructure = true;
    viewer._status('Loading 3D cake…', viewer.current.length ? 'pending' : 'poster');
    try {
      const model = viewer.gallery ? await viewer._loadGallery() : await viewer._load(desired.shape, viewer.profile);
      if (viewer.disposed || viewer.contextLost || token !== viewer.requestVersion)
        return viewer.getSelection();
      if (model.meshes.length <= desired.tiers)
        throw Error('This cake configuration needs the updated model package.');
      const target = model.meshes.slice(0, desired.tiers + 1);
      const now = performance.now(), visible = viewer._weightsAt(now);
      const noMotion = motionDisabled();
      if (!visible.length || noMotion) {
        viewer.current = target.map(mesh => ({ mesh, opacity: 1 }));
        viewer.transition = null;
      }
      else {
        const from = new Map(visible.map(item => [item.mesh, item.opacity]));
        const wanted = new Set(target);
        const meshes = new Set([...from.keys(), ...target]);
        const entries = [...meshes].map(mesh => ({
          mesh, from: from.get(mesh) || 0, to: wanted.has(mesh) ? 1 : 0
        }));
        if (entries.some(item => item.from !== item.to)) {
          viewer.transition = { started: now, entries, target, duration: TRANSITION_MS };
        }
        else {
          viewer.current = target.map(mesh => ({ mesh, opacity: 1 }));
          viewer.transition = null;
        }
      }
      if (viewer.autoFitStructure) {
        viewer._setCameraStructure(model.parts || target);
        viewer._updateCameraDetails({ constrain: false });
        viewer._refreshFitBaseline();
        viewer._reanchor();
      }
      viewer.loadingStructure = false;
      viewer.requestDraw();
      return viewer.getSelection();
    }
    catch (error) {
      if (!viewer.disposed && token === viewer.requestVersion)
        viewer._status(error.message, 'error');
      throw error;
    }
  }

export { status, incomplete, makeDetails, retryDecorationAssets, waitForDecorationAssets, setupGL, validate, upload, load, releaseGallery, loadGallery, prepareStructure, select };
