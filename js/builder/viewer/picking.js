import { transformPoint, rayBox, rayTriangles, inverse } from './math.js';
import { CakeDecorationAssets } from './assets.js';
import { DecorationCatalog } from '../logic/decorations.js';
import { PREVIEW_FIELDS } from './scene.js';
import { DecorationContactData } from '../data/contacts.js';

function getPickingRay(viewer, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const camera = viewer.getCameraProjection();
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

function getInstanceTransform(viewer, id) {
    if (!viewer._syncQueryDetails()) return null;
    const instance = viewer._sceneIndex().byOwner.get(id)?.instance;
    return instance ? { id, matrix: new Float32Array(instance.matrix),
      bounds: instance.bounds.map(pair => pair.slice()), normal: instance.normal.slice(),
      point: instance.point.slice(), tier: instance.anchorTier, ready: Boolean(instance.mesh),
      preview: viewer.previews.has(id) } : null;
  }

function previewDecoration(viewer, id, pose) {
    if (!viewer._syncQueryDetails() || !pose || typeof pose !== 'object') return false;
    const original = viewer._sceneIndex().pieces.get(id);
    const instance = viewer._sceneIndex().byOwner.get(id)?.instance;
    const api = CakeDecorationAssets, catalog = DecorationCatalog;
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
    const tier = next.tier == null ? viewer.selection.tiers : next.tier;
    if (!Number.isInteger(tier) || tier < 1 || tier > viewer.selection.tiers) return false;
    const stack = viewer.models.get(viewer.modelKey()).meshes;
    const definition = catalog.get(original.type), variant = catalog.variant(definition, original.variant);
    const placement = api.attachment(next, variant, stack[tier].surface, stack[1].surface.width,
      DecorationContactData?.[definition.id + '/' + variant.id]);
    if (!placement || !placement.matrix.every(Number.isFinite)) return false;
    viewer.previews.set(id, { ...instance, ...placement, anchorTier: tier });
    viewer.previewRevision++;
    viewer.sceneIndex = null;
    viewer.requestDraw();
    return true;
  }

function clearDecorationPreview(viewer, id = null) {
    const changed = id === null ? viewer.previews.size > 0 : viewer.previews.has(id);
    if (!changed) return false;
    if (id === null) viewer.previews.clear(); else viewer.previews.delete(id);
    viewer.previewRevision++;
    viewer.sceneIndex = null;
    viewer.renderInstances = null;
    viewer.requestDraw();
    return true;
  }

function setCameraInteractionEnabled(viewer, enabled) {
    viewer.cameraInteractionEnabled = Boolean(enabled);
    if (!viewer.cameraInteractionEnabled) {
      // A captured piece owns the current projection, just like a manual orbit.
      // A pending step transition may finish its cutaway, but must not turn the ray.
      if (viewer.sceneMove) viewer.sceneMove.manual = true;
      viewer._cancelInput();
    }
  }

function pickDecoration(viewer, x, y) {
    const hit = viewer.pick(x, y);
    return hit?.kind === 'decoration' ? hit : null;
  }

function pick(viewer, x, y) {
    const ray = viewer.getPickingRay(x, y);
    if (!ray) return null;
    const scene = viewer._sceneIndex();
    let limit = ray.maxDistance, hit = null;
    const accept = (distance, item, kind, approximate = false) => {
      if (distance === null || distance >= limit) return;
      limit = distance;
      hit = { id: item.owner || null, kind, tier: item.anchorTier || null, distance,
        point: ray.origin.map((value, axis) => value + ray.direction[axis] * distance), approximate };
      if (kind === 'cake' && item.id) hit.partId = item.id;
    };
    const opacity = new Map(viewer._weightsAt(performance.now()).map(item => [item.mesh, item.opacity]));
    const { meshes:surfaces, parts } = viewer.models.get(viewer.modelKey());
    // Use the same camera ray and depth limit for Gallery pieces (including
    // locked foreground objects) and editable attachments.
    for (const mesh of parts || opacity.keys()) {
      if ((!parts && opacity.get(mesh) <= .95) || rayBox(ray.origin, ray.direction, mesh.bounds, limit) === null) continue;
      accept(rayTriangles(ray.origin, ray.direction, mesh.vertices, mesh.indices, 3, limit), mesh, 'cake');
    }
    viewer._visitProxyCandidates(ray.origin, ray.direction, limit, (item, near) => {
      const tier = item.anchorTier || viewer.selection.tiers;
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

export { getPickingRay, getInstanceTransform, previewDecoration, clearDecorationPreview, setCameraInteractionEnabled, pickDecoration, pick };
