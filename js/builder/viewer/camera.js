import { rotateX, rotateY, matMul, uniformScale, translate, clamp, perspective } from './math.js';
import { PIVOT_Y, HALF_FOV_TAN, CAMERA_DISTANCE, CLOSE_CLEARANCE, FAR_CLEARANCE, FIT_RATIO, MIN_ZOOM, MAX_ZOOM, wrapAngle, DEFAULT_VIEW, TRANSITION_MS, WEIGHT_SCALES } from './scene.js';

function getMatrices(viewer, aspect = viewer.canvas.clientWidth / Math.max(1, viewer.canvas.clientHeight), now = performance.now()) {
    aspect = Number.isFinite(aspect) && aspect > 0 ? aspect : viewer.viewportSize?.aspect || 1;
    const pitch = rotateX(viewer.view.pitch), yaw = rotateY(viewer.view.yaw);
    const scale = viewer._sizeAt(now);
    const pivot = viewer.cameraBounds?.center || [0, viewer.view.pivotY ?? PIVOT_Y, 0];
    const drop = viewer.cameraBounds ? viewer.cut * viewer.cameraBounds.structuralRadius * .02 : 0;
    const model = matMul(yaw, matMul(uniformScale(scale), translate(-pivot[0], drop - pivot[1], -pivot[2])));
    let fov = 2 * Math.atan(HALF_FOV_TAN / Math.min(1, aspect));
    let distance = CAMERA_DISTANCE / viewer.view.zoom;
    let near = .1, far = 70;
    if (viewer.cameraBounds) {
      const radius = viewer.cameraBounds.visualRadius * scale;
      distance = clamp(viewer._fitDistance(scale, aspect) / viewer.view.zoom,
        radius * CLOSE_CLEARANCE, radius * FAR_CLEARANCE);
      // Very narrow canvases run out of dolly travel at 4R. Widen the
      // vertical lens only for the remaining portrait compensation.
      fov = 2 * Math.atan(HALF_FOV_TAN * Math.max(1, FIT_RATIO / (FAR_CLEARANCE * aspect)));
      const depth = viewer._depthRadius() * scale;
      distance = Math.max(distance, depth * CLOSE_CLEARANCE);
      near = distance / 100;
      far = distance + depth * 1.15;
    }
    const view = matMul(translate(0, 0, -distance), pitch);
    const projection = perspective(fov, aspect, near, far);
    if (!viewer.cameraBounds)
      projection[9] = .04; // Preserve the optional legacy board-anchor view.
    return { model, view, projection, mvp: matMul(matMul(projection, view), model) };
  }

function structureRadius(viewer, mesh, center) {
    const vertical = Math.max(Math.abs(mesh.bottom - center[1]), Math.abs(mesh.top - center[1]));
    return Math.hypot(mesh.radiusXZ + Math.hypot(center[0], center[2]), vertical);
  }

function setCameraStructure(viewer, meshes) {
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
    viewer.cameraBounds = { center, structuralRadius: radius, visualRadius: radius,
      baselineRadius: radius, detailsKey: null };
    viewer.view.pivotY = center[1];
  }

function updateCameraDetails(viewer, { constrain = true } = {}) {
    const bounds = viewer.cameraBounds;
    const model = viewer.models.get(viewer.modelKey());
    const top = model?.meshes[viewer.selection.tiers];
    if (!bounds || !viewer.details || !top)
      return;
    viewer._prepareDetails(top, model.meshes.slice(1, viewer.selection.tiers + 1));
    if (bounds.detailsKey === viewer.details.key && bounds.previewRevision === viewer.previewRevision)
      return;
    bounds.detailsKey = viewer.details.key;
    bounds.previewRevision = viewer.previewRevision;
    const attached = [...viewer.details.meshes, ...viewer._renderInstances(), ...viewer.details.labels.map(label => label.mesh)];
    if (viewer.details.text)
      attached.push(viewer.details.text.mesh);
    bounds.visualRadius = bounds.structuralRadius;
    for (const mesh of attached) {
      const extents = mesh.bounds.map(([low, high], axis) =>
        Math.max(Math.abs(low - bounds.center[axis]), Math.abs(high - bounds.center[axis])));
      const radius = Math.hypot(...extents);
      if (Number.isFinite(radius))
        bounds.visualRadius = Math.max(bounds.visualRadius, radius);
    }
    if (constrain && !viewer.previews.size)
      viewer._constrainZoom();
  }

function prepareDetails(viewer, top, surfaces) {
    if (viewer.renderedDetailState === viewer.detailState && viewer.renderedDetailTop === top && viewer.details.key)
      return;
    viewer.details.update(viewer.detailState, top, viewer.decorationOptions, surfaces);
    viewer.onDecorationStatus?.(viewer.details.assetStatus);
    viewer.renderedDetailState = viewer.detailState;
    viewer.renderedDetailTop = top;
  }

function depthRadius(viewer) {
    const bounds = viewer.cameraBounds;
    let radius = bounds.visualRadius;
    // Outgoing tiers also need depth clearance until their existing fade ends.
    for (const item of viewer.transition?.entries || [])
      if (item.from > 0 && item.to === 0)
        radius = Math.max(radius, viewer._structureRadius(item.mesh, bounds.center));
    return radius;
  }

function fitDistance(viewer, scale, aspect = viewer.viewportSize?.aspect || 1) {
    const ratio = Math.min(FAR_CLEARANCE, FIT_RATIO / Math.min(1, aspect));
    return viewer.cameraBounds.baselineRadius * scale * ratio;
  }

function minZoom(viewer) {
    return viewer.cameraBounds ? viewer._fitDistance(1) / (viewer.cameraBounds.visualRadius * FAR_CLEARANCE) : MIN_ZOOM;
  }

function maxZoom(viewer) {
    return viewer.cameraBounds ? viewer._fitDistance(1) / (viewer.cameraBounds.visualRadius * CLOSE_CLEARANCE) : MAX_ZOOM;
  }

function reportZoomLimits(viewer) {
    const limits = [viewer.view.zoom <= viewer._minZoom(), viewer.view.zoom >= viewer._maxZoom()];
    if (limits[0] !== viewer.zoomLimits?.[0] || limits[1] !== viewer.zoomLimits?.[1]) {
      viewer.zoomLimits = limits;
      viewer.onZoomLimits?.({ min: limits[0], max: limits[1] });
    }
  }

function constrainZoom(viewer) {
    viewer._setZoom(viewer.view.zoom);
  }

function refreshFitBaseline(viewer) {
    viewer.cameraBounds.baselineRadius = viewer.cameraBounds.visualRadius;
    if (viewer.sceneMove) viewer.sceneMove.oldZoom = 1;
    viewer._setZoom(1);
  }

function rotateYaw(viewer, radians) {
    if (!Number.isFinite(radians))
      return;
    if (viewer.sceneMove) viewer.sceneMove.manual = true;
    viewer.view.yaw = wrapAngle(viewer.view.yaw + radians);
    viewer._reanchor();
    viewer.requestDraw();
  }

function rotatePitch(viewer, radians) {
    if (!Number.isFinite(radians))
      return;
    if (viewer.sceneMove) viewer.sceneMove.manual = true;
    viewer.view.pitch = wrapAngle(viewer.view.pitch + radians);
    viewer._reanchor();
    viewer.requestDraw();
  }

function setZoom(viewer, value) {
    if (!Number.isFinite(value))
      return;
    const zoom = clamp(value, viewer._minZoom(), viewer._maxZoom());
    if (zoom !== viewer.view.zoom) {
      viewer.view.zoom = zoom;
      viewer.requestDraw();
    }
    viewer._reportZoomLimits();
  }

function adjustZoom(viewer, delta) {
    if (viewer.sceneMove) viewer.sceneMove.manual = true;
    if (Number.isFinite(delta))
      viewer._setZoom(viewer.cameraBounds ? viewer.view.zoom * Math.exp(clamp(delta, -20, 20)) : viewer.view.zoom + delta);
    viewer._reanchor();
  }

function resetView(viewer) {
    viewer._cancelInput();
    viewer.sceneMove = null;
    const { yaw, pitch, cut } = viewer._stepView();
    viewer.cut = cut;
    viewer.view = { yaw, pitch, zoom: 1 };
    if (viewer.cameraBounds) {
      viewer.view.pivotY = viewer.cameraBounds.center[1];
      viewer.fitView();
    }
    viewer._reportZoomLimits();
    viewer.requestDraw();
  }

function fitView(viewer, { settle = true } = {}) {
    const stack = viewer.models.get(viewer.modelKey())?.meshes;
    if (!stack || viewer.disposed || viewer.contextLost)
      return;
    if (viewer.cameraBounds) {
      viewer._updateCameraDetails({ constrain: false });
      viewer.view.zoom = DEFAULT_VIEW.zoom;
      viewer._refreshFitBaseline();
      viewer._reanchor();
      viewer.requestDraw();
      return;
    }
    if (settle) viewer._draw(performance.now() + TRANSITION_MS + 1, true);
    const cake = stack.slice(0, viewer.selection.tiers + 1);
    if (!settle && viewer.details) {
      viewer.details.update(viewer.detailState, cake[cake.length - 1], viewer.decorationOptions, cake.slice(1));
    }
    const attached = viewer.details ? [...viewer.details.meshes,
    ...viewer.details.labels.map(label => label.mesh),
    ...(viewer.details.text ? [viewer.details.text.mesh] : [])] : [];
    const boxes = [...cake.map(mesh => [[-mesh.halfSize[0], mesh.halfSize[0]],
    [mesh.bottom, mesh.top], [-mesh.halfSize[1], mesh.halfSize[1]]]),
    ...attached.map(mesh => mesh.bounds)];
    const bottom = Math.min(...boxes.map(box => box[1][0]));
    const top = Math.max(...boxes.map(box => box[1][1]));
    viewer.view.pivotY = (bottom + top) / 2;
    let radiusSquared = 0;
    for (const mesh of cake) {
      const height = Math.max(Math.abs(mesh.bottom - viewer.view.pivotY), Math.abs(mesh.top - viewer.view.pivotY));
      radiusSquared = Math.max(radiusSquared, mesh.radiusXZ * mesh.radiusXZ + height * height);
    }
    for (const mesh of attached)
      for (const x of mesh.bounds[0])
        for (const y of mesh.bounds[1])
          for (const z of mesh.bounds[2])
            radiusSquared = Math.max(radiusSquared, x * x + (y - viewer.view.pivotY) ** 2 + z * z);
    // A sphere fits at every yaw/pitch, so a full turn needs no camera follow.
    const { projection } = viewer.getMatrices();
    const scale = settle ? viewer.sizeScale : Math.max(viewer._sizeAt(), WEIGHT_SCALES[viewer.weight]);
    const radius = Math.sqrt(radiusSquared) * scale;
    const lens = Math.max(projection[0], projection[5]);
    const distance = radius * Math.sqrt(1 + (lens / .88) ** 2);
    viewer._setZoom(CAMERA_DISTANCE / Math.max(distance, 1));
    viewer._reanchor();
    viewer.requestDraw();
  }

export { getMatrices, structureRadius, setCameraStructure, updateCameraDetails, prepareDetails, depthRadius, fitDistance, minZoom, maxZoom, reportZoomLimits, constrainZoom, refreshFitBaseline, rotateYaw, rotatePitch, setZoom, adjustZoom, resetView, fitView };
