import { clamp, rayBox, boundsTree, matMul, transformPoint, inverse } from './math.js';
import { CakeGeometry } from './cake.js';
import { SPATIAL_INDEX_MIN_PROXIES } from './scene.js';

function projectTop(viewer, x, y, decorationId = null, tier = null, probe = false) {
    if (!Number.isFinite(x) || !Number.isFinite(y))
      return null;
    tier = Number.isInteger(tier) ? clamp(tier, 1, viewer.selection.tiers) : viewer.selection.tiers;
    const top = viewer.models.get(viewer.modelKey())?.meshes[tier];
    if (!top || viewer.contextLost || viewer.disposed)
      return null;
    const geometry = CakeGeometry;
    const [localX, localZ] = top.surface ? geometry.percentToLocal(top.surface, x, y)
      : [(x / 50 - 1) * top.halfSize[0], (y / 50 - 1) * top.halfSize[1]];
    const above = tier < viewer.selection.tiers ? viewer.models.get(viewer.modelKey()).meshes[tier + 1] : null;
    const exposed = probe || !top.surface || geometry.isTopExposed(top.surface, above?.surface, localX, localZ);
    const point = [localX, top.top + .008, localZ];
    return viewer._projectAttachment(point, [0, 1, 0], top, tier, exposed, decorationId);
  }

function invalidateScene(viewer) {
    viewer.textAttributes = null;
    viewer.sceneIndex = null;
    viewer.proxyIndex = null;
    viewer.renderInstances = null;
    viewer.renderedDetailState = null;
    viewer.renderedDetailTop = null;
    viewer.frameMatrices = null;
    viewer.frameProjection = null;
  }

function renderInstances(viewer) {
    const source = viewer.details?.instances || [];
    if (!viewer.previews.size) return source;
    if (viewer.renderInstances?.source !== source || viewer.renderInstances.revision !== viewer.previewRevision)
      viewer.renderInstances = { source, revision: viewer.previewRevision,
        items: source.map(instance => viewer.previews.get(instance.owner) || instance) };
    return viewer.renderInstances.items;
  }

function sceneIndex(viewer) {
    const details = viewer.details;
    const instances = viewer._renderInstances();
    if (viewer.sceneIndex?.instances === instances && viewer.sceneIndex.meshes === details?.meshes
      && viewer.sceneIndex.labels === details?.labels && viewer.sceneIndex.text === details?.text
      && viewer.sceneIndex.key === details?.key && viewer.sceneIndex.detailState === viewer.detailState) return viewer.sceneIndex;
    const byOwner = new Map(), data = new Map();
    for (const record of details?.assets?.entries.values() || [])
      if (record.gpu && record.data) data.set(record.gpu, record.data);
    for (const instance of instances) byOwner.set(instance.owner, {
      instance, center: instance.bounds.map(([low, high]) => (low + high) / 2), inverse: null });
    const proxies = details ? [...details.meshes, ...instances.filter(item => item.mesh),
      ...details.labels.map(label => label.mesh), ...(details.text ? [details.text.mesh] : [])]
      .filter(item => item.bounds) : [];
    return viewer.sceneIndex = { instances, meshes: details?.meshes, labels: details?.labels,
      text: details?.text, key: details?.key, detailState: viewer.detailState,
      pieces: new Map(viewer.detailState.decorations.map(piece => [piece.id, piece])), byOwner, data, proxies, tree: null };
  }

function committedProxyIndex(viewer) {
    const details = viewer.details;
    if (!details) return null;
    const index = viewer.proxyIndex;
    if (index?.instances === details.instances && index.meshes === details.meshes
      && index.labels === details.labels && index.text === details.text && index.key === details.key)
      return index;
    const proxies = [...details.meshes, ...details.instances.filter(item => item.mesh),
      ...details.labels.map(label => label.mesh), ...(details.text ? [details.text.mesh] : [])]
      .filter(item => item.bounds);
    return viewer.proxyIndex = { instances: details.instances, meshes: details.meshes,
      labels: details.labels, text: details.text, key: details.key, proxies, tree: null,
      byOwner: new Map(details.instances.map(item => [item.owner, item])), occluders: new Map() };
  }

function visitProxyCandidates(viewer, origin, direction, limit, visit) {
    // Return true on an accepted blocker; picking visitors return false to
    // continue searching for the nearest triangle. Keep small-scene scans cheap.
    for (const item of viewer.previews.values()) {
      if (!item.mesh) continue;
      const near = rayBox(origin, direction, item.bounds, limit);
      if (near !== null && visit(item, near)) return true;
    }
    const index = viewer._committedProxyIndex();
    if (!index) return false;
    const candidate = item => {
      if (viewer.previews.has(item.owner)) return false;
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

function proxyOccluded(viewer, origin, direction, decorationId) {
    const proxies = viewer._sceneIndex().proxies;
    // Preserve the existing inexpensive path at ordinary production counts.
    // Dense low-count fixtures did not consistently benefit from indexing.
    if (proxies.length < SPATIAL_INDEX_MIN_PROXIES)
      return proxies.some(item => item.owner !== decorationId
        && rayBox(origin, direction, item.bounds, .999) !== null);
    const index = viewer._committedProxyIndex();
    if (!index) return false;
    const cached = index.occluders.get(decorationId);
    // Positive-only temporal coherence: always test the cached bound against
    // this ray. Resolve preview changes/cancellation by stable owner ID, so
    // a moved occluder never leaves a stale invisible marker behind.
    const previous = cached && (viewer.previews.get(cached.owner) || index.byOwner.get(cached.owner) || cached);
    if (previous && previous.owner !== decorationId
      && rayBox(origin, direction, previous.bounds, .999) !== null) return true;
    let blocker = null;
    const blocked = viewer._visitProxyCandidates(origin, direction, .999, item => {
      if (item.owner === decorationId) return false;
      blocker = item;
      return true;
    });
    if (blocker) index.occluders.set(decorationId, blocker);
    else index.occluders.delete(decorationId);
    return blocked;
  }

function projectionContext(viewer, matrices = viewer.frameMatrices || viewer.getMatrices(), opacity = null) {
    const mv = matMul(matrices.view, matrices.model);
    const scale2 = mv[0] * mv[0] + mv[1] * mv[1] + mv[2] * mv[2];
    const eye = [0, 1, 2].map(i => -(mv[i * 4] * mv[12] + mv[i * 4 + 1] * mv[13]
      + mv[i * 4 + 2] * mv[14]) / scale2);
    return { matrices, eye, opacity: opacity || new Map(viewer._weightsAt(performance.now())
      .map(item => [item.mesh, item.opacity])) };
  }

function projectDecoration(viewer, piece, { selectedHandle = false } = {}) {
    if (!piece || viewer.disposed || viewer.contextLost) return null;
    const record = viewer._sceneIndex().byOwner.get(piece.id);
    if (!record) return viewer.projectTop(piece.x, piece.y, piece.id, piece.tier);
    const { instance, center } = record;
    if (!instance.mesh) return null;
    const tier = instance.anchorTier, target = viewer.models.get(viewer.modelKey())?.meshes[tier];
    const projection = target && viewer._projectAttachment(center, instance.normal, target, tier, true, piece.id, selectedHandle);
    if (selectedHandle && projection?.visible && instance.bounds) {
      const { matrices: { mvp } } = viewer.frameProjection || viewer._projectionContext();
      // Project only the selected, rendered instance. Its live attachment
      // matrix includes bearing, side orientation, inclination and scale.
      const mesh = viewer._sceneIndex().data.get(instance.mesh);
      if (mesh) {
        const m = matMul(mvp,instance.matrix), v = mesh.vertices;
        const width = viewer.input.clientWidth, height = viewer.input.clientHeight;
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

function projectAttachment(viewer, point, normal, top, tier, exposed, decorationId, selectedHandle = false) {
    const context = viewer.frameProjection || viewer._projectionContext();
    const { matrices: { mvp }, eye, opacity } = context;
    const facing = normal.reduce((sum, value, i) => sum + value * (eye[i] - point[i]), 0);
    const [cx, cy, cz, cw] = transformPoint(mvp, point);
    const alpha = opacity.get(top) || 0;
    const inFrustum = cw > 0 && Math.abs(cx) <= cw && Math.abs(cy) <= cw && Math.abs(cz) <= cw;
    const direction = point.map((value, i) => value - eye[i]);
    let blocked = false;
    // Avoid any occlusion query for a point already rejected by the lens/face.
    if (inFrustum && facing > 0 && alpha > .95 && exposed) {
      const meshes = viewer.models.get(viewer.modelKey()).meshes;
      for (let i = tier + 1; i <= viewer.selection.tiers && !blocked; i++)
        blocked = rayBox(eye, direction, meshes[i].bounds, .999) !== null;
      if (!blocked && decorationId && viewer.details)
        blocked = viewer._proxyOccluded(eye, direction, decorationId);
    }
    const anchorVisible = exposed && inFrustum && facing > 0 && alpha > .95 && !blocked;
    return {
      x: (cx / cw * .5 + .5) * viewer.input.clientWidth,
      y: (.5 - cy / cw * .5) * viewer.input.clientHeight,
      // A selected handle is an explicit UI affordance, NOT a mesh-visibility
      // test. The default preserves the original conservative anchor policy.
      visible: selectedHandle ? inFrustum && alpha > .95 : anchorVisible,
      anchorVisible, inFrustum, facing: facing>0, occluded: blocked, visibilityApproximate: true
    };
  }

function syncQueryDetails(viewer) {
    if (viewer.disposed || viewer.contextLost) return false;
    const model = viewer.models.get(viewer.modelKey()), top = model?.meshes[viewer.selection.tiers];
    if (!top) return false;
    if (viewer.details) viewer._prepareDetails(top, model.meshes.slice(1, viewer.selection.tiers + 1));
    return true;
  }

function getCameraProjection(viewer) {
    if (!viewer._syncQueryDetails()) return null;
    if (viewer.cameraBounds) viewer._updateCameraDetails();
    const matrices = viewer.getMatrices();
    const inverseMVP = inverse(matrices.mvp);
    if (!inverseMVP) return null;
    return { ...matrices, inverseMVP, width: viewer.canvas.clientWidth, height: viewer.canvas.clientHeight };
  }

function projectPoint(viewer, point) {
    if (!Array.isArray(point) || point.length !== 3 || !point.every(Number.isFinite)) return null;
    const camera = viewer.getCameraProjection();
    if (!camera || !(camera.width > 0 && camera.height > 0)) return null;
    const [x, y, z, w] = transformPoint(camera.mvp, point);
    if (Math.abs(w) < 1e-10) return null;
    return { x: (x / w * .5 + .5) * camera.width, y: (.5 - y / w * .5) * camera.height,
      depth: z / w, visible: w > 0 && Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= w };
  }

export { projectTop, invalidateScene, renderInstances, sceneIndex, committedProxyIndex, visitProxyCandidates, proxyOccluded, projectionContext, projectDecoration, projectAttachment, syncQueryDetails, getCameraProjection, projectPoint };
