import { DecorationCatalog } from '../logic/decorations.js';
import { MAX_DECORATIONS, shapeOptions, fillingOptions, MAX_TIERS, catalog, weightOptions, normalizeExtras, extras } from '../logic/menu.js';
import { GalleryCakes } from '../logic/gallery.js';
import { DEFAULT_STATE } from './defaults.js';
import { CakeGeometry } from '../viewer/cake.js';
import { CakeDecorationAssets } from '../viewer/assets.js';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
// The canonical schema contains only plain records, arrays and primitives.
// Copy snapshots without serializing on selection or round-tripping history values.
const copy = value => Array.isArray(value) ? value.map(copy)
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]))
    : value;
function requireDesignCapacity(source) {
  const registry = DecorationCatalog;
  if (Array.isArray(source.decorations) && registry?.foliageCount?.(source.decorations) > registry?.foliageLimit)
    throw new RangeError('This design exceeds the greenery limit. No pieces were loaded.');
  if (Array.isArray(source.decorations) && source.decorations.length > MAX_DECORATIONS) {
    const error = new RangeError('This design exceeds the supported ' + MAX_DECORATIONS + '-piece limit. No pieces were loaded.');
    error.code = 'CAPACITY_EXCEEDED';
    throw error;
  }
}
function withGallerySize(source) {
  if (!GalleryCakes?.valid(source.inspiredBy)) return source;
  const {size} = GalleryCakes.get(source.inspiredBy.id);
  return Object.keys(size).every(key => size[key] === source[key]) ? source : {...source, ...size};
}

function normalizePieces(source, shape, tiers, specification) {
  const ids = new Set();
  const decorations = [];
  if (Array.isArray(source.decorations)) {
    source.decorations.forEach(item => {
      if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 80
        || ids.has(item.id) || typeof item.type !== 'string'
        || !/^[a-z\d_-]{1,40}$/i.test(item.type))
        return;
      const tier = catalog && Number.isInteger(item.tier) ? clamp(item.tier, 1, tiers) : null;
      const geometry = CakeGeometry;
      const stack = geometry.getStack(shape, specification.heightProfile);
      const targetTier = tier || tiers;
      const above = targetTier < tiers ? stack[targetTier + 1] : null;
      const definition = DecorationCatalog?.get(item.type);
      ids.add(item.id);
      if (definition) {
        decorations.push(CakeDecorationAssets.normalize(item, definition, tier, stack[targetTier], above));
        return;
      }
      // Keep the established anchor rules for built-in pieces.
      let x = clamp(Number.isFinite(item.x) ? item.x : 50, 5, 95);
      let y = clamp(Number.isFinite(item.y) ? item.y : 50, 5, 95);
      if (!above && shape === 'round') {
        // Preserve the existing spacing for pieces placed on the highest round tier.
        const dx = x - 50, dy = y - 50;
        const distance = Math.hypot(dx, dy);
        if (distance > 40) {
          x = 50 + dx * 40 / distance;
          y = 50 + dy * 40 / distance;
        }
      }
      [x, y] = geometry.decorationPercent(stack[targetTier], above, x, y);
      decorations.push({ id: item.id, type: item.type, x, y, ...(tier ? { tier, surface: 'top' } : {}) });
    });
  }
  return { decorations, ids };
}
function normalizeState(input) {
  const source = input && typeof input === 'object' && !Array.isArray(input)
    ? withGallerySize(input) : {};
  requireDesignCapacity(source);
  const shape = shapeOptions.some(option => option.id === source.shape) ? source.shape : DEFAULT_STATE.shape;
  const tierCount = Number(source.tiers);
  const filling = typeof source.filling === 'string'
    && /^[a-z\d_-]{1,40}$/i.test(source.filling) ? source.filling : DEFAULT_STATE.filling;
  const knownFilling = !fillingOptions.length || fillingOptions.some(option => option.id === filling);
  const tiers = Number.isFinite(tierCount) ? clamp(Math.round(tierCount), 1, MAX_TIERS) : 1;
  const specification = catalog ? {
    heightProfile: source.heightProfile === 'tall' && tiers === 1 ? 'tall' : 'standard',
    edibility: catalog.edibility.some(item => item.id === source.edibility) ? source.edibility : 'unspecified',
    flavor: catalog.flavors.some(item => item.id === source.flavor) ? source.flavor : '',
    ganache: catalog.ganaches.some(item => item.id === source.ganache) ? source.ganache : '',
    coating: source.coating === catalog.coating.id ? source.coating : ''
  } : {};
  const { decorations, ids } = normalizePieces(source, shape, tiers, specification);
  return {
    shape,
    tiers,
    ...specification,
    weight: weightOptions.some(option => option.id === source.weight) ? source.weight : DEFAULT_STATE.weight,
    filling: knownFilling ? filling : DEFAULT_STATE.filling,
    color: typeof source.color === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(source.color)
      ? source.color : DEFAULT_STATE.color,
    decorations,
    selectedId: ids.has(source.selectedId) ? source.selectedId : null,
    message: typeof source.message === 'string' ? source.message.slice(0, 30) : '',
    ...(GalleryCakes?.valid(source.inspiredBy) ? {inspiredBy:copy(source.inspiredBy)} : {}),
    notes: typeof source.notes === 'string' ? source.notes.slice(0, 300) : '',
    ...(normalizeExtras(source, extras))
  };
}

export { clamp, normalizeState, copy, requireDesignCapacity, withGallerySize };
