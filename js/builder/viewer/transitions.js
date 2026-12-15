// moves the view smoothly between cake choices and steps
import { clamp, smoother, matMul, rotateX, rotateY, PI } from './math.js';
import { DEFAULT_VIEW, motionDisabled, wrapAngle } from './scene.js';

// start a new move where the previous one left off
function weightsAt(viewer, now) {
  if (!viewer.transition)
    return viewer.current;
  const tr = viewer.transition, progress = clamp((now - tr.started) / tr.duration, 0, 1);
  if (progress === 1) {
    viewer.current = tr.target.map(mesh => ({ mesh, opacity: 1 }));
    viewer.transition = null;
    return viewer.current;
  }
  const t = smoother(progress);
  return tr.entries.map(item => ({ mesh: item.mesh, opacity: item.from + (item.to - item.from) * t })).filter(item => item.opacity > 0);
}

function getSelection(viewer) { return { ...viewer.selection }; }

function getView(viewer) { return { ...viewer.view }; }

function modelKey(viewer, shape, profile = viewer.profile) {
  if (shape === undefined && viewer.gallery) return 'gallery:' + viewer.gallery.id;
  return (shape ?? viewer.selection.shape) + (profile === 'tall' ? '-tall' : '');
}

function getRotationMatrix(viewer) { return matMul(rotateX(viewer.view.pitch), rotateY(viewer.view.yaw)); }

function stepView(viewer) {
  if (viewer.step === 1 && !viewer.gallery)
    return { yaw: 35 * PI / 180, pitch: 28 * PI / 180, cut: 1 };
  return {
    yaw: viewer.gallery || viewer.step === 3 ? 0 : DEFAULT_VIEW.yaw,
    pitch: viewer.step === 3 ? .96 : DEFAULT_VIEW.pitch,
    cut: 0
  };
}

// some steps need a closer look at the cake
function setStep(viewer, step) {
  if (step === viewer.step) return;
  viewer.step = step;
  if (viewer.cameraBounds) viewer.cameraBounds.baselineRadius = viewer.cameraBounds.visualRadius;
  viewer.sceneMove = {
    start: performance.now(),
    ...viewer._stepView(),
    from: viewer.cut,
    oldYaw: viewer.view.yaw,
    oldPitch: viewer.view.pitch,
    oldZoom: viewer.view.zoom
  };
  if (motionDisabled())
    viewer._moveScene(Infinity);
  viewer.requestDraw();
}

function moveScene(viewer, now) {
  const move = viewer.sceneMove;
  if (move) {
    const t = smoother((now - move.start) / 380);
    viewer.cut = move.from + (move.cut - move.from) * t;
    if (!move.manual) {
      viewer._setZoom(move.oldZoom + (1 - move.oldZoom) * t);
      viewer.view.pitch = wrapAngle(move.oldPitch + (wrapAngle(move.pitch - move.oldPitch + PI) - PI) * t);
      viewer.view.yaw = wrapAngle(move.oldYaw + (wrapAngle(move.yaw - move.oldYaw + PI) - PI) * t);
    }
    if (t >= 1) viewer.sceneMove = null;
  }
  const fade = viewer.layerFade;
  if (fade) {
    const t = smoother((now - fade.start) / 200);
    for (let i = 0; i < 9; i++) viewer.layerColors[i] = fade.from[i] + (fade.to[i] - fade.from[i]) * t;
    if (t >= 1) viewer.layerFade = null;
  }
}

export { weightsAt, getSelection, getView, modelKey, getRotationMatrix, stepView, setStep, moveScene };
