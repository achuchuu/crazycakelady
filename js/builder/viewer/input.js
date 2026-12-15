import { clamp, PI } from './math.js';
import { DRAG_SLOP, AXIS_BIAS, wrapAngle, DRAG_TURN } from './scene.js';

function moveDecoration(viewer, x, y, screenX, screenY, tier = null) {
    const origin = viewer.projectTop(x, y, null, tier);
    if (!origin?.visible)
      return null;
    const across = viewer.projectTop(x + 1, y, null, tier, true);
    const back = viewer.projectTop(x, y + 1, null, tier, true);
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

function reanchor(viewer) {
    const points = [...viewer.pointers.values()];
    viewer.input.classList.toggle('is-dragging', points.length > 0);
    if (!points.length) {
      viewer.gesture = null;
      return;
    }
    if (points.length === 1) {
      viewer.gesture = {
        ...viewer.view, axis: null, x: points[0].x, y: points[0].y,
        span: Math.max(1, viewer.input.clientWidth, viewer.input.clientHeight),
        slop: Math.max(1, Math.min(viewer.input.clientWidth, viewer.input.clientHeight) * DRAG_SLOP)
      };
    }
    else {
      viewer.gesture = {
        zoom: viewer.view.zoom,
        distance: Math.max(1, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y))
      };
    }
  }

function cancelInput(viewer) {
    const ids = [...viewer.pointers.keys()];
    viewer.pointers.clear();
    viewer._reanchor();
    ids.forEach(id => {
      if (viewer.input.hasPointerCapture(id))
        viewer.input.releasePointerCapture(id);
    });
  }

function canInteract(viewer) {
    return viewer.cameraInteractionEnabled && !viewer.disposed && !viewer.contextLost && viewer.pageVisible && viewer.sceneVisible
      && viewer.models.has(viewer.modelKey()) && viewer.input.clientWidth > 0 && viewer.input.clientHeight > 0;
  }

function setupInput(viewer) {
    const input = viewer.input;
    viewer._listen(input, 'pointerdown', event => {
      if (!viewer._canInteract()
        || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)
        || (event.pointerType === 'mouse' && event.button !== 0) || viewer.pointers.size >= 2
        || (viewer.pointers.size && (event.pointerType !== 'touch'
          || [...viewer.pointers.values()].some(pointer => pointer.type !== 'touch')))
        || event.target.closest('button, input, textarea, select, a, #cake-color-popover'))
        return;
      if (viewer.sceneMove) viewer.sceneMove.manual = true;
      input.focus({ preventScroll: true });
      input.setPointerCapture(event.pointerId);
      viewer.galleryTap = viewer.gallery && !viewer.pointers.size && (viewer.step === 0 || viewer.step === 2);
      viewer.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
      viewer._reanchor();
    });
    viewer._listen(input, 'pointermove', event => {
      if (!viewer.pointers.has(event.pointerId) || !viewer.gesture
        || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY))
        return;
      const pointer = viewer.pointers.get(event.pointerId);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const points = [...viewer.pointers.values()], start = viewer.gesture;
      if (points.length === 2) {
        const distance = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
        const zoom = start.zoom * distance / start.distance;
        viewer._setZoom(zoom);
        // Reverse immediately at either limit, without retracing overshoot.
        if (zoom !== viewer.view.zoom)
          viewer._reanchor();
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
        if (angle !== viewer.view[start.axis]) {
          viewer.view[start.axis] = angle;
          viewer.requestDraw();
        }
      }
    });
    const end = event => {
      if (!viewer.pointers.delete(event.pointerId))
        return;
      if (input.hasPointerCapture(event.pointerId))
        input.releasePointerCapture(event.pointerId);
      const tap = viewer.galleryTap && event.type === 'pointerup' && !viewer.gesture?.axis;
      viewer.galleryTap = false;
      viewer._reanchor();
      if (tap && viewer.gallery) {
        const rect = input.getBoundingClientRect();
        const hit = viewer.pick(event.clientX - rect.left, event.clientY - rect.top);
        if (hit?.partId) input.dispatchEvent(new CustomEvent('gallery:part',
          {detail: {id:viewer.gallery.id, partId:hit.partId}}));
      }
    };
    viewer._listen(input, 'pointerup', end);
    viewer._listen(input, 'pointercancel', end);
    viewer._listen(input, 'lostpointercapture', end);
    viewer._listen(window, 'blur', () => viewer._cancelInput());
    viewer._listen(input, 'wheel', event => {
      if (!viewer._canInteract() || event.ctrlKey || event.metaKey || event.target.closest('button,input,select')) return;
      event.preventDefault();
      viewer.adjustZoom(clamp(-event.deltaY * (event.deltaMode ? .04 : .0015), -.2, .2));
    }, { passive: false });
    // Browser-generated ctrl+wheel pinch and a physical Control+wheel can
    // look identical. Leave both to native page scroll/zoom.
    viewer._listen(input, 'keydown', event => {
      if (!viewer._canInteract() || event.target !== input || event.ctrlKey || event.metaKey || event.altKey)
        return;
      const step = 10 * PI / 180;
      const actions = {
        ArrowLeft: () => viewer.rotateYaw(-step), ArrowRight: () => viewer.rotateYaw(step),
        ArrowUp: () => viewer.rotatePitch(-step), ArrowDown: () => viewer.rotatePitch(step),
        '+': () => viewer.adjustZoom(.08), '=': () => viewer.adjustZoom(.08),
        '-': () => viewer.adjustZoom(-.08)
      };
      if (!Object.hasOwn(actions, event.key))
        return;
      event.preventDefault();
      actions[event.key]();
    });
  }

function setupVisibility(viewer) {
    if (typeof document !== 'undefined') {
      const sync = () => {
        viewer.pageVisible = !document.hidden;
        viewer._visibilityChanged();
      };
      viewer._listen(document, 'visibilitychange', sync);
      viewer.pageVisible = !document.hidden;
    }
    if (typeof IntersectionObserver !== 'undefined') {
      viewer.sceneObserver = new IntersectionObserver(entries => {
        const entry = entries.find(item => item.target === viewer.input);
        if (!entry)
          return;
        viewer.sceneVisible = entry.isIntersecting;
        viewer._visibilityChanged();
      });
      viewer.sceneObserver.observe(viewer.input);
    }
  }

function visibilityChanged(viewer) {
    viewer.motion?.visibility(viewer.pageVisible && viewer.sceneVisible);
    if (viewer.pageVisible && viewer.sceneVisible) {
      viewer.requestDraw();
    }
    else {
      viewer._cancelInput();
      if (viewer.frameId !== null)
        cancelAnimationFrame(viewer.frameId);
      viewer.frameId = null;
    }
  }

export { moveDecoration, reanchor, cancelInput, canInteract, setupInput, setupVisibility, visibilityChanged };
