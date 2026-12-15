import { DEFAULT_VIEW, selection, normalizeWeight, WEIGHT_SCALES, normalizeColor, DEFAULT_COLOR } from './scene.js';
import { BuilderCatalog } from '../logic/catalog.js';
import { CakeDetails } from './details.js';
import { status, incomplete, makeDetails, retryDecorationAssets, waitForDecorationAssets, setupGL, validate, upload, load, releaseGallery, loadGallery, prepareStructure, select } from './loading.js';
import { weightsAt, getSelection, getView, modelKey, getRotationMatrix, stepView, setStep, moveScene } from './transitions.js';
import { makeCrumbTexture, updateLayers, prepareIcing } from './textures.js';
import { update, colorChannels, setColor, setWeight, sizeAt } from './update.js';
import { getMatrices, structureRadius, setCameraStructure, updateCameraDetails, prepareDetails, depthRadius, fitDistance, minZoom, maxZoom, reportZoomLimits, constrainZoom, refreshFitBaseline, rotateYaw, rotatePitch, setZoom, adjustZoom, resetView, fitView } from './camera.js';
import { moveDecoration, reanchor, cancelInput, canInteract, setupInput, setupVisibility, visibilityChanged } from './input.js';
 
import { drawMesh, drawAssetInstances, draw } from './drawing.js';
import { projectTop, invalidateScene, renderInstances, sceneIndex, committedProxyIndex, visitProxyCandidates, proxyOccluded, projectionContext, projectDecoration, projectAttachment, syncQueryDetails, getCameraProjection, projectPoint } from './projection.js';
import { getPickingRay, getInstanceTransform, previewDecoration, clearDecorationPreview, setCameraInteractionEnabled, pickDecoration, pick } from './picking.js';
import { snapshotDesign, snapshot } from './capture.js';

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
    this._setupDesign(options);
    this._setupFrames(options);
    this._setupGL();
    this._listenForFonts();
    this._setupInput();
    if (options.observeVisibility !== false)
    this._watchContext(canvas);
    this._watchSize(canvas);
  this.ready = this.select(this.selection.shape, this.selection.tiers, this.profile);
  // Cache the other shape without changing the visible selection or reporting a false error.
  this.ready.then(() => this._load(this.selection.shape === 'round' ? 'square' : 'round'))
    .catch(() => { });
}

  _setupDesign(options) {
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
this.tierColors = Array(BuilderCatalog?.maxTiers || 3).fill(null);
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
  }
  _setupFrames(options) {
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
  }
  _listenForFonts() {
const redrawLettering = () => {
  if (this.disposed)
    return;
  CakeDetails?.refreshLettering?.();
  if (!this.details || (!this.detailState.message && !this.details.labels.length)) return;
  this.details.key = '';
  this.details.messageKey = null;
  if (this.details.labels.length) this.details.decorationKey = '';
  this.requestDraw();
};
document.fonts?.ready.then(redrawLettering);
if (document.fonts?.addEventListener) {
  this._listen(document.fonts, 'loadingdone', redrawLettering);
  this._listen(document.fonts, 'loading', () => {
    if (this.detailState.message && !this.contextLost) this._status('Loading lettering…', 'pending');
  });
}
  }
  _watchContext(canvas) {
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
  }
  _watchSize(canvas) {
if (typeof ResizeObserver !== 'undefined') {
  this.observer = new ResizeObserver(() => this.requestDraw());
  this.observer.observe(canvas);
}
else {
  this._listen(window, 'resize', () => this.requestDraw());
}
  }
  _status(message, phase) { return status(this, message, phase); }
  // A selected model is not necessarily a complete frame. This check also
  // gates readback when exporting between an update and a scheduled draw.
  _incomplete() { return incomplete(this); }
  _makeDetails() { return makeDetails(this); }
  retryDecorationAssets() { return retryDecorationAssets(this); }
  waitForDecorationAssets(decorations = this.detailState.decorations) { return waitForDecorationAssets(this, decorations); }
  _setupGL() { return setupGL(this); }
  _validate(raw, shape) { return validate(this, raw, shape); }
  _upload(raw, sharedBoard = null) { return upload(this, raw, sharedBoard); }
  _load(shape, profile = 'standard') { return load(this, shape, profile); }
  _releaseGallery() { return releaseGallery(this); }
  _loadGallery() { return loadGallery(this); }
  // Warm the existing cache without selecting a new shape or moving the camera.
  prepareStructure(...args) { return prepareStructure(this, ...args); }
  select(shape, tiers, profile = 'standard') { return select(this, shape, tiers, profile); }
  _weightsAt(now) { return weightsAt(this, now); }
  getSelection() { return getSelection(this); }
  getView() { return getView(this); }
  modelKey(shape, profile = this.profile) { return modelKey(this, shape, profile); }
  getRotationMatrix() { return getRotationMatrix(this); }
  // Builder owns the design. Only a different shape/tier selection changes
  // which cached meshes are drawn; color and weight update uniforms/transforms.
  // Presentation-only transitions share the existing on-demand render loop.
  _stepView() { return stepView(this); }
  setStep(step) { return setStep(this, step); }
  _moveScene(now) { return moveScene(this, now); }
  _makeCrumbTexture() { return makeCrumbTexture(this); }
  _updateLayers(state) { return updateLayers(this, state); }
  _prepareIcing(id) { return prepareIcing(this, id); }
  update(state) { return update(this, state); }
  _colorChannels(hex) { return colorChannels(this, hex); }
  setColor(value) { return setColor(this, value); }
  setWeight(...args) { return setWeight(this, ...args); }
  _sizeAt(now = performance.now()) { return sizeAt(this, now); }
  // The two fixed-axis rotations have no look-at pole or accumulated matrix drift.
  // Weight changes the model scale; zoom changes only camera distance.
  getMatrices(aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight), now = performance.now()) { return getMatrices(this, aspect, now); }
  _structureRadius(mesh, center) { return structureRadius(this, mesh, center); }
  _setCameraStructure(meshes) { return setCameraStructure(this, meshes); }
  _updateCameraDetails(...args) { return updateCameraDetails(this, ...args); }
  _prepareDetails(top, surfaces) { return prepareDetails(this, top, surfaces); }
  _depthRadius() { return depthRadius(this); }
  _fitDistance(scale, aspect = this.viewportSize?.aspect || 1) { return fitDistance(this, scale, aspect); }
  _minZoom() { return minZoom(this); }
  _maxZoom() { return maxZoom(this); }
  _reportZoomLimits() { return reportZoomLimits(this); }
  _constrainZoom() { return constrainZoom(this); }
  _refreshFitBaseline() { return refreshFitBaseline(this); }
  rotateYaw(radians) { return rotateYaw(this, radians); }
  rotatePitch(radians) { return rotatePitch(this, radians); }
  _setZoom(value) { return setZoom(this, value); }
  adjustZoom(delta) { return adjustZoom(this, delta); }
  resetView() { return resetView(this); }
  // Explicit customer action: fit the current stack without changing its pose.
  fitView(...args) { return fitView(this, ...args); }
  // Convert a screen direction into a small movement on the top-tier plane.
  // The inverse projection also works when inspecting the cake upside down.
  moveDecoration(x, y, screenX, screenY, tier = null) { return moveDecoration(this, x, y, screenX, screenY, tier); }
  _listen(element, name, handler, options) { element.addEventListener(name, handler, options);
    this.listeners.push([element, name, handler, options]); }
  _reanchor() { return reanchor(this); }
  _cancelInput() { return cancelInput(this); }
  _canInteract() { return canInteract(this); }
  _setupInput() { return setupInput(this); }
  _setupVisibility() { return setupVisibility(this); }
  _visibilityChanged() { return visibilityChanged(this); }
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
      : Math.min(2, window.devicePixelRatio || 1, 1600 / Math.max(width, height));
    const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    this.gl.viewport(0, 0, w, h);
    return aspect;
  }
  _drawMesh(mesh, opacity, visibleOpacity) { return drawMesh(this, mesh, opacity, visibleOpacity); }
  _drawAssetInstances(instances, alphaFor) { return drawAssetInstances(this, instances, alphaFor); }
  _draw(now, force = false) { return draw(this, now, force); }
  // Top-face handles use the same tier surface as the rendered details.
  // The movement probe samples the plane without clipping the derivative at its edge.
  projectTop(x, y, decorationId = null, tier = null, probe = false) { return projectTop(this, x, y, decorationId, tier, probe); }
  _invalidateScene() { return invalidateScene(this); }
  _renderInstances() { return renderInstances(this); }
  _sceneIndex() { return sceneIndex(this); }
  // The committed broad phase survives camera motion and preview transforms.
  // Preview owners are tested separately and their committed proxies excluded;
  // this avoids rebuilding a whole tree on every pointer movement. Placement,
  // design validation and authoritative transforms remain outside the renderer.
  _committedProxyIndex() { return committedProxyIndex(this); }
  _visitProxyCandidates(origin, direction, limit, visit) { return visitProxyCandidates(this, origin, direction, limit, visit); }
  _proxyOccluded(origin, direction, decorationId) { return proxyOccluded(this, origin, direction, decorationId); }
  _projectionContext(matrices = this.frameMatrices || this.getMatrices(), opacity = null) { return projectionContext(this, matrices, opacity); }
  projectDecoration(...args) { return projectDecoration(this, ...args); }
  _projectAttachment(point, normal, top, tier, exposed, decorationId, selectedHandle = false) { return projectAttachment(this, point, normal, top, tier, exposed, decorationId, selectedHandle); }
  _syncQueryDetails() { return syncQueryDetails(this); }
  // New integration APIs use CANVAS-local CSS pixels and original cake units.
  // They never select an object or commit/validate a design action.
  getCameraProjection() { return getCameraProjection(this); }
  projectPoint(point) { return projectPoint(this, point); }
  getPickingRay(x, y) { return getPickingRay(this, x, y); }
  getInstanceTransform(id) { return getInstanceTransform(this, id); }
  previewDecoration(id, pose) { return previewDecoration(this, id, pose); }
  clearDecorationPreview(id = null) { return clearDecorationPreview(this, id); }
  setCameraInteractionEnabled(enabled) { return setCameraInteractionEnabled(this, enabled); }
  pickDecoration(x, y) { return pickDecoration(this, x, y); }
  pick(x, y) { return pick(this, x, y); }
  snapshotDesign(size = 1200, options = {}) { return snapshotDesign(this, size, options); }
  snapshot(...args) { return snapshot(this, ...args); }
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


export { CakeRenderer };
