import { TRANSITION_MS, DEFAULT_VIEW } from './scene.js';
import { clamp } from './math.js';

function snapshotDesign(viewer, size = 1200, options = {}) {
    if (viewer.disposed || viewer.contextLost || !viewer.current.length)
      throw Error('A live 3D preview is needed. Download JSON and retry after the graphics preview recovers.');
    if (!(viewer.canvas.clientWidth > 0 && viewer.canvas.clientHeight > 0))
      throw Error('Show the 3D preview before exporting its image. Download JSON to keep the exact design.');

    const view = { ...viewer.view }, cut = viewer.cut;
    const bounds = viewer.cameraBounds, baseline = bounds?.baselineRadius;
    const now = performance.now() + TRANSITION_MS + 1;
    try {
      // Export a whole cake even from the Flavors inspection camera.
      if (cut) {
        viewer.cut = 0;
        Object.assign(viewer.view, DEFAULT_VIEW);
      }
      viewer._draw(now, true);
      if (bounds) {
        viewer._updateCameraDetails({ constrain: false });
        bounds.baselineRadius = bounds.visualRadius;
        viewer.view.zoom = DEFAULT_VIEW.zoom;
      } else {
        viewer.fitView({ settle: true });
      }
      return viewer.snapshot(size, options);
    } finally {
      viewer.view = view;
      viewer.cut = cut;
      if (bounds) bounds.baselineRadius = baseline;
      if (!viewer.disposed && !viewer.contextLost) {
        viewer._draw(now, true);
        if (viewer.cut) viewer.requestDraw();
        viewer._reportZoomLimits();
      }
    }
  }

function snapshot(viewer, size = 240, { highResolution = false, includePreview = false } = {}) {
    if (viewer.disposed || viewer.contextLost || !viewer.current.length)
      throw Error('A live 3D preview is needed for a snapshot.');
    size = clamp(Math.round(Number(size) || 240), 96, highResolution ? 1600 : 512);
    const now = performance.now() + TRANSITION_MS + 1;
    const previews = !includePreview && viewer.previews.size ? viewer.previews : null;
    if (previews) {
      viewer.previews = new Map();
      viewer.previewRevision++;
      viewer.sceneIndex = null;
      viewer.renderInstances = null;
    }
    try {
      // Re-render at export resolution; enlarging a small PNG would stay blurry.
      if (highResolution)
        viewer.snapshotSize = size;
      viewer._draw(now, true);
      if (viewer._incomplete() || viewer.gl.isContextLost?.() || viewer.gl.getError?.())
        throw Error('The 3D preview is incomplete. Retry or download the exact design JSON.');
      const canvas = document.createElement('canvas');
      const aspect = viewer.canvas.width / viewer.canvas.height;
      canvas.width = Math.round(aspect >= 1 ? size : size * aspect);
      canvas.height = Math.round(aspect >= 1 ? size / aspect : size);
      const ctx = canvas.getContext('2d');
      if (!ctx)
        throw Error('Image export is unavailable in this browser.');
      ctx.fillStyle = '#FFF8F0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(viewer.canvas, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/png');
    }
    finally {
      if (previews) {
        viewer.previews = previews;
        viewer.previewRevision++;
        viewer.sceneIndex = null;
        viewer.renderInstances = null;
      }
      if (highResolution) {
        viewer.snapshotSize = null;
        viewer._draw(now, true);
      }
      if (previews || viewer.cut) viewer.requestDraw();
    }
  }

export { snapshotDesign, snapshot };
