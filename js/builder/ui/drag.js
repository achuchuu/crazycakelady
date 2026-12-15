// translates a pointer drag into an edit on the cake
import { CAKE_MODELS, CakeGeometry } from '../viewer/cake.js';
import { DecorationPlacement } from '../logic/placement.js';
import { DecorationSizes } from '../logic/sizes.js';
import { BuilderCanvas } from './canvas.js';

// skip the triangles when the ray misses the whole tier
function crossesTier(mesh, ray, nearest) {
  let near = 0, far = nearest;
  for (let axis = 0; axis < 3; axis++) {
    const [lo, hi] = mesh.surface.bounds[axis], o = ray.origin[axis], d = ray.direction[axis];
    if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) far = -1; } else {
      const a = (lo - o) / d, b = (hi - o) / d;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
  }
  return far >= near;
}

function nearestFace(mesh, ray, nearest, tier) {
  let hit = null;
  const [ox, oy, oz] = ray.origin, [dx, dy, dz] = ray.direction;
  const p = mesh.positions, indices = mesh.indices;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ex = p[b] - p[a], ey = p[b + 1] - p[a + 1], ez = p[b + 2] - p[a + 2];
    const fx = p[c] - p[a], fy = p[c + 1] - p[a + 1], fz = p[c + 2] - p[a + 2];
    const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx;
    const det = ex * px + ey * py + ez * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = ox - p[a], ty = oy - p[a + 1], tz = oz - p[a + 2];
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < -1e-9 || u > 1 + 1e-9) continue;
    const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex;
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < -1e-9 || u + v > 1 + 1e-9) continue;
    const distance = (fx * qx + fy * qy + fz * qz) / det;
    if (distance < 1e-7 || distance >= nearest) continue;
    nearest = distance;
    hit = {
      tier, distance,
      mesh,
      point: [ox + dx * distance, oy + dy * distance, oz + dz * distance],
      top: Math.abs(p[a + 1] - mesh.surface.top) < 1e-9 &&
        Math.abs(p[b + 1] - mesh.surface.top) < 1e-9 && Math.abs(p[c + 1] - mesh.surface.top) < 1e-9
    };
  }
  return hit;
}

function surfacePoint(hit, meshes, state) {
  // a nearer board or rim can hide a surface behind it
  if (!hit?.tier) return null;
  const surface = hit.mesh.surface, [x, y, z] = hit.point;
  const geometry = CakeGeometry;
  if (hit.top) {
    const above = hit.tier < state.tiers ? meshes[hit.tier + 1].surface : null;
    return geometry.isTopExposed(surface, above, x, z) ?
      { tier: hit.tier, surface: 'top', x: 50 + 100 * x / surface.width, y: 50 + 100 * z / surface.width } : null;
  }
  const [bottom, top] = geometry.regions(surface).wall;
  if (y < bottom - 1e-7 || y > top + 1e-7) return null;
  let best = Infinity, perimeter = 0;
  for (let i = 0; i + 1 < surface.perimeter.length; i++) {
    const a = surface.perimeter[i], b = surface.perimeter[i + 1];
    const ex = b.x - a.x, ez = b.z - a.z, length2 = ex * ex + ez * ez;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / length2));
    const error = (x - a.x - ex * t) ** 2 + (z - a.z - ez * t) ** 2;
    if (error < best) {
      best = error;
      perimeter = a.distance + t * (b.distance - a.distance);
    }
  }
  if (best > 1e-12) return null;
  return { tier: hit.tier, surface: 'side', u: (perimeter / surface.perimeterLength) % 1, v: (y - bottom) / (top - bottom) };
}

// find the first visible surface under the pointer
function dragSurface(state, ray) {
  const model = CAKE_MODELS?.[state.shape];
  const meshes = state.heightProfile === 'tall' ? model?.profiles.tall : model?.meshes;
  if (!meshes || !ray || !Array.isArray(ray.origin) || !Array.isArray(ray.direction) ||
    ray.origin.length !== 3 || ray.direction.length !== 3 ||
    !ray.origin.every(Number.isFinite) || !ray.direction.every(Number.isFinite) ||
    !(ray.maxDistance > 0) || !Number.isFinite(ray.maxDistance)) return null;
  let nearest = ray.maxDistance, hit = null;
  for (let tier = 0; tier <= state.tiers; tier++) {
    const mesh = meshes[tier];
    if (!mesh) return null;
    if (!crossesTier(mesh, ray, nearest)) continue;
    const candidate = nearestFace(mesh, ray, nearest, tier);
    if (candidate) {
      nearest = candidate.distance;
      hit = candidate;
    }
  }
  return surfacePoint(hit, meshes, state);
}

let context, renderer, input, canvas, feedback, observer;
const listeners = [], pointers = new Map();
let emptyTap = null, gesture = null, forwarding = false, frame = null, disposed = false;
const listen = (node, type, fn, options) => {
  node.addEventListener(type, fn, options);
  listeners.push([node, type, fn, options]);
};
const say = text => feedback(text);
const describeDrop = reason => {
  gesture.problem = reason;
  say(DecorationPlacement.explain(reason) + ' Release to restore the original position.');
};
const local = event => {
  const r = canvas.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && Number.isFinite(event.clientX) && Number.isFinite(event.clientY) ?
    {
      x: (event.clientX - r.left) * canvas.clientWidth / r.width,
      y: (event.clientY - r.top) * canvas.clientHeight / r.height
    } : null;
};
const layout = () => {
  const r = canvas.getBoundingClientRect();
  return [r.left, r.top, r.width, r.height, canvas.clientWidth, canvas.clientHeight];
};
const pose = () => Object.values(renderer.getView());
const equal = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
const cancelFrame = () => { if (frame !== null) window.cancelAnimationFrame(frame); frame = null; };
// the browser can release the pointer before the edit ends
function release() {
  if (!gesture) return null;
  const previous = gesture;
  gesture = null;
  cancelFrame();
  context.describe?.();
  input.removeAttribute('data-manipulation');
  input.classList.remove('is-dragging');
  input.style.cursor = previous.cursor;
  try {
    if (input.hasPointerCapture(previous.pointerId)) input.releasePointerCapture(previous.pointerId);
  } catch (_) {} finally { renderer.setCameraInteractionEnabled(previous.cameraEnabled); }
  return previous;
}

function cancel(reason = 'cancelled', announce = true) {
  const previous = release();
  if (!previous) return;
  if (previous.token) context.cancelInteraction(previous.token, reason);
  if (announce) say(previous.tool ? 'Edit cancelled.' : 'Move cancelled. The original position is restored.');
}

function invalid(reason) {
  gesture.valid = false;
  context.invalidateInteraction(gesture.token, reason);
  input.setAttribute('data-manipulation', 'invalid');
  describeDrop(reason === 'surface' ? 'outside' : reason);
}

// turning a piece needs no new point on the cake
function sample(event) {
  if (!gesture?.token) return;
  if (context.getInteraction()?.token !== gesture.token) { release(); return; }
  if (renderer.contextLost || !equal(gesture.layout, layout()) || !equal(gesture.view, pose())) {
    cancel('view-changed');
    return;
  }
  const at = local(event), current = gesture;
  if (at && current.adjust) {
    const patch = current.adjust(at);
    const result = context.previewInteraction(current.token, [{ id: current.id, ...patch }]);
    current.valid = result.ok;
    input.setAttribute('data-manipulation', result.ok ? current.tool : 'invalid');
    if (!result.ok) {
      current.problem = result.detail || result.reason;
      context.describe?.('Doesn’t fit');
      say(DecorationPlacement.explain(current.problem));
    } else {
      if (current.problem) {
        say('');
        current.problem = null;
      }
      current.caption = current.tool === 'resize' ? 'Size ' + DecorationSizes.level({ ...current.piece, ...patch }) :
        (current.tool === 'tilt' ? 'Tilt ' + patch.tilt : 'Turn ' + patch.rotation) + '°';
      context.describe?.(current.caption);
    }
    return;
  }
  if (!at || at.x < 0 || at.y < 0 || at.x > canvas.clientWidth || at.y > canvas.clientHeight) {
    invalid('surface');
    return;
  }
  const atStart = Math.hypot(event.clientX - current.start.clientX, event.clientY - current.start.clientY) < .5;
  const ray = renderer.getPickingRay(at.x - current.offset.x, at.y - current.offset.y);
  const original = current.piece;
  const target = atStart ? {
      tier: original.tier || current.design.tiers,
      surface: original.surface || 'top',
      x: original.x,
      y: original.y,
      ...(original.surface === 'side' ? { u: original.u, v: original.v } : {})
    } :
    dragSurface(current.design, ray);
  if (!target) {
    invalid('surface');
    return;
  }
  const patch = {
    id: current.id,
    ...target,
    tier: !current.piece.tier && target.tier === current.design.tiers ? null : target.tier
  };
  const result = context.previewInteraction(current.token, [patch]);
  current.valid = result.ok;
  input.setAttribute('data-manipulation', result.ok ? 'dragging' : 'invalid');
  if (result.ok) say('Moving on tier ' + target.tier + (target.surface === 'top' ? ' top' : ' side') +
    '. Release to place. Escape cancels.');
  else describeDrop(result.detail || result.reason);
}

function guardedSample(event) {
  try { sample(event); } catch (_) {
    cancel('preview-failed', false);
    say('The move could not be previewed. The original position is kept. Try again.');
  }
}

const point = event => ({
  pointerId: event.pointerId,
  pointerType: event.pointerType,
  clientX: event.clientX,
  clientY: event.clientY,
  isPrimary: event.isPrimary,
  button: 0,
  buttons: 1
});

// a second finger hands the gesture back to the camera
function handOffPinch(event) {
  const first = pointers.get(gesture.pointerId);
  const pinch = first?.pointerType === 'touch' && event.pointerType === 'touch' && pointers.size === 2;
  cancel('second-pointer', false);
  if (pinch) {
    forwarding = true;
    try { input.dispatchEvent(new window.PointerEvent('pointerdown', { ...first, bubbles: true, cancelable: true })); } finally { forwarding = false; }
    say('Move cancelled. Pinch to zoom; the decoration stays in its original position.');
  }
}

function capturePiece(event, at, hit, tool) {
  const instance = renderer.getInstanceTransform(hit.id);
  const anchor = instance?.ready && renderer.projectPoint(Array.from(instance.point));
  if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) { context.selectDecoration(hit.id); return; }
  input.focus({ preventScroll: true });
  if (context.getInteraction()) context.cancelInteraction(context.getInteraction().token, 'pointer-selection');
  context.selectDecoration(hit.id);
  const design = context.getCommittedState(), piece = design.decorations.find(p => p.id === hit.id);
  if (!piece) return;
  const box = tool && renderer.projectDecoration(piece, { selectedHandle: true })?.outline;
  if (tool && !box) return;
  const adjust = tool && BuilderCanvas.begin(tool, piece, at, anchor, box, event.pointerType === 'touch');
  gesture = {
    tool,
    adjust,
    pointerId: event.pointerId,
    pointerType: event.pointerType,
    id: piece.id,
    piece,
    design,
    start: point(event),
    latest: point(event),
    offset: { x: at.x - anchor.x, y: at.y - anchor.y },
    layout: layout(),
    view: pose(),
    token: null,
    valid: true,
    cursor: input.style.cursor,
    cameraEnabled: renderer.cameraInteractionEnabled !== false
  };
  renderer.setCameraInteractionEnabled(false);
  try { input.setPointerCapture(event.pointerId); } catch (_) { cancel('capture-failed'); return; }
  input.setAttribute('data-manipulation', 'selected');
  input.style.cursor = 'grab';
  event.preventDefault();
}

// decide who owns the pointer before the camera starts to turn
function beginDrag(event) {
  if (disposed || forwarding || event.button !== 0) return;
  if (context.canEdit?.() === false) {
    const at = local(event);
    if (at && context.getInteraction()?.mode === 'proposal' && renderer.pickDecoration(at.x, at.y))
      say('Apply or cancel the arrangement before editing pieces.');
    return;
  }
  if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
  const tool = event.target.closest?.('[data-tool]')?.dataset.tool;
  if (!tool && event.target.closest?.('button, input, textarea, select, a, #cake-color-popover')) {
    if (gesture && gesture.pointerId !== event.pointerId) {
      cancel('second-pointer');
      event.preventDefault();
      event.stopPropagation();
    }
    return;
  }
  emptyTap = null;
  pointers.set(event.pointerId, point(event));
  if (gesture && event.pointerId !== gesture.pointerId) {
    handOffPinch(event);
    return;
  }
  if (pointers.size !== 1 || renderer.cameraInteractionEnabled === false || renderer.contextLost) return;
  const at = local(event);
  if (!at) return;
  const selected = context.getState().selectedId;
  const hit = tool ? { id: selected } : renderer.pickDecoration(at.x, at.y);
  if (!hit?.id) {
    if (selected) emptyTap = point(event);
    return;
  }
  capturePiece(event, at, hit, tool);
}

// use the latest position so quick moves do not build up a delay
function moveDrag(event) {
  if (emptyTap && Math.hypot(event.clientX - emptyTap.clientX, event.clientY - emptyTap.clientY) > 4) emptyTap = null;
  if (pointers.has(event.pointerId)) pointers.set(event.pointerId, point(event));
  if (!gesture || event.pointerId !== gesture.pointerId) return;
  if (event.pointerType !== 'touch' && event.buttons === 0) { cancel('buttons-released'); return; }
  const current = gesture;
  current.latest = point(event);
  if (!current.token) {
    const distance = Math.hypot(event.clientX - current.start.clientX, event.clientY - current.start.clientY);
    if (distance < (current.pointerType === 'touch' ? 9 : 5)) return;
    current.token = context.beginInteraction({ ids: [current.id], label: ({ resize: 'Resize', rotate: 'Rotate', tilt: 'Tilt' } [current.tool] || 'Move') + ' decoration', previewMode: 'transform' });
    if (!current.token) { cancel('busy'); return; }
    input.classList.add('is-dragging');
    input.style.cursor = 'grabbing';
  }
  event.preventDefault();
  if (frame === null) frame = window.requestAnimationFrame(() => {
    frame = null;
    if (gesture) guardedSample(gesture.latest);
  });
}

// keep one undo step for the entire drag
function endDrag(event) {
  pointers.delete(event.pointerId);
  if (emptyTap?.pointerId === event.pointerId) {
    if (Math.hypot(event.clientX - emptyTap.clientX, event.clientY - emptyTap.clientY) <= 4)
      context.selectDecoration(null);
    emptyTap = null;
  }
  if (!gesture || event.pointerId !== gesture.pointerId) return;
  cancelFrame();
  if (gesture.token) guardedSample(event);
  const previous = release();
  if (!previous?.token) return;
  try {
    const result = previous.valid && context.commitInteraction(previous.token);
    if (!result?.ok) {
      context.cancelInteraction(previous.token, 'invalid-drop');
      const reason = DecorationPlacement.explain(previous.problem || result?.reason);
      say(previous.tool === 'resize' ? 'That size does not fit. ' + reason :
        reason + (previous.tool ? ' Edit cancelled.' : ' The original position is restored.'));
    } else if (previous.tool) {
      const success = { rotate: 'Decoration turned.', tilt: 'Decoration tilted.', resize: previous.caption };
      say(result.changed ? success[previous.tool] : '');
    } else say(result.changed ? 'Decoration moved. Undo restores its previous position.' : 'Position unchanged.');
  } catch (_) {
    context.cancelInteraction(previous.token, 'commit-failed');
    say('The move could not be saved. The original position is kept. Try again.');
  }
}

const interrupt = () => { emptyTap = null; cancel('interrupted'); pointers.clear(); };
// a lost pointer must not leave a half finished edit on the cake
function watchDragCancel() {
  for (const type of ['pointercancel', 'lostpointercapture']) listen(input, type, event => {
    pointers.delete(event.pointerId);
    emptyTap = null;
    if (gesture?.pointerId === event.pointerId) cancel(type);
  }, true);
  listen(input, 'keydown', event => {
    if (!gesture) return;
    if (gesture.token && (event.ctrlKey || event.metaKey) && !event.altKey &&
      ['z', 'y'].includes(event.key.toLowerCase())) return;
    cancel('keyboard');
    if (['Escape', 'Delete', 'Backspace'].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  listen(document, 'builder:interaction', event => {
    if (gesture?.token === event.detail?.token && event.detail.phase !== 'begin') {
      release();
      say('Move ended. The committed position is shown.');
    }
  });
  listen(document, 'builder:change', event => {
    if (gesture && (event.detail.designChanged || event.detail.changes?.selectionChanged)) release();
  });
}

// the point under the finger can change when the window resizes
function watchViewport() {
  listen(window, 'blur', interrupt);
  listen(window, 'resize', interrupt);
  listen(window, 'scroll', () => {
    if (gesture && !equal(gesture.layout, layout())) interrupt();
  }, true);
  listen(document, 'focusin', event => {
    if (gesture && event.target !== input) interrupt();
  });
  listen(canvas, 'webglcontextlost', () => {
    interrupt();
    context.hideOverlay?.();
  }, true);
  listen(document, 'visibilitychange', () => { if (document.hidden) interrupt(); });
  observer = window.ResizeObserver ? new window.ResizeObserver(() => {
    if (gesture && !equal(gesture.layout, layout())) interrupt();
  }) : null;
  observer?.observe(canvas);
}

function dispose() {
  interrupt();
  disposed = true;
  observer?.disconnect();
  listeners.forEach(([node, type, fn, options]) => node.removeEventListener(type, fn, options));
}

function createDirectManipulation(options) {
  context = options;
  ({ renderer, input, canvas, feedback } = context);
  if (!input || !canvas || !window.PointerEvent || !input.setPointerCapture ||
    !renderer?.pickDecoration || !renderer.getPickingRay || !renderer.projectPoint ||
    !renderer.getInstanceTransform || !renderer.getView || !renderer.setCameraInteractionEnabled) return null;
  listen(input, 'pointerdown', beginDrag, true);
  listen(input, 'pointermove', moveDrag, true);
  listen(input, 'pointerup', endDrag, true);
  watchDragCancel();
  watchViewport();
  listen(window, 'pagehide', event => {
    if (event.persisted) interrupt();
    else dispose();
  });
  return { cancel, dispose, interrupt };
}

export { createDirectManipulation };
