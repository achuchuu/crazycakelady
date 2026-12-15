// prepares the menu choices that the builder can use
import { BuilderCatalog } from './catalog.js';
import { BuilderDesignCodec } from './serialize.js';
import { DecorationCatalog } from './decorations.js';
import { SHAPES, WEIGHTS, FILLINGS, COLORS, DECORATIONS } from '../data/options.js';
import { PRICES } from '../data/prices.js';

const catalog = BuilderCatalog;
const MAX_TIERS = catalog?.maxTiers || 3;
const MAX_DECORATIONS = BuilderDesignCodec?.TRANSPORT_PIECES ?? 200;
const WEIGHT_IDS = Object.freeze(['1kg', '2kg', '3kg']);
const hex = value => typeof value === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value) ?
  '#' + (value.length === 4 ? [...value.slice(1)].map(c => c + c).join('') : value.slice(1)).toUpperCase() : null;
const amount = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
const bound = (n, a, b) => Math.max(a, Math.min(b, Number.isFinite(n) ? n : a));
// keep a consistent list of choices for the form and the saved design
function prepare(data) {
  const frostings = [], decorations = [];
  const suppliedDecorations = Array.isArray(data.decorations) ? data.decorations : [];
  for (const item of Array.isArray(data.frostings) ? data.frostings : []) {
    if (!item || typeof item.id !== 'string' || !/^[a-z\d_-]{1,40}$/i.test(item.id) || frostings.some(o => o.id === item.id))
      continue;
    frostings.push({
      id: item.id,
      name: String(item.name || item.id).slice(0, 60),
      extra: amount(item.extra),
      grain: bound(item.grain, 0, .12),
      ridges: bound(item.ridges, 0, .12),
      sheen: bound(item.sheen, 0, 1),
      pattern: bound(item.pattern, 0, 3)
    });
  }
  for (const item of suppliedDecorations) {
    const kind = item && (item.kind || BuilderCatalog?.decorationKinds[item.type] || item.type);
    if (!item || DecorationCatalog?.get(item.type) || typeof item.type !== 'string' || !/^[a-z\d_-]{1,40}$/i.test(item.type) ||
      decorations.some(o => o.type === item.type) || !['candle', 'flower', 'pearl', 'star', 'heart', 'strawberry', 'sprinkles', 'macaron', 'birthday'].includes(kind))
      continue;
    decorations.push({ type: item.type, kind, name: String(item.name || item.type).slice(0, 60), price: amount(item.price) });
  }
  if (DecorationCatalog) {
    decorations.unshift(...DecorationCatalog.entries.map(asset => ({
      type: asset.id,
      name: asset.name,
      kind: 'asset',
      category: asset.category,
      thumbnail: asset.thumbnail,
      price: DecorationCatalog.variant(asset).included ? 0 : amount(suppliedDecorations.find(item =>
        item?.type === DecorationCatalog.variant(asset).priceSource)?.price)
    })));
  }
  return { frostings, decorations };
}

// a missing price needs a quote and is different from zero
function normalizeExtras(source, menu) {
  return {
    frosting: menu.frostings.some(o => o.id === source.frosting) ? source.frosting : menu.frostings[0]?.id || 'smooth',
    tierColors: Array.from({ length: BuilderCatalog?.maxTiers || 3 }, (_, i) => hex(source.tierColors?.[i])),
    messageStyle: ['topper', 'plaque', ...(BuilderCatalog ? ['piped'] : [])].includes(source.messageStyle) ? source.messageStyle : 'plaque',
    ...(BuilderCatalog ? {
      messageLettering: BuilderCatalog.lettering.some(item => item.id === source.messageLettering) ? source.messageLettering : 'serif',
      messageColor: BuilderCatalog.messageColors.some(item => item.id === source.messageColor) ? source.messageColor : 'auto'
    } : {})
  };
}

const data = {
  shapes: SHAPES,
  weights: WEIGHTS,
  fillings: FILLINGS,
  colors: COLORS,
  prices: PRICES,
  decorations: DECORATIONS,
  frostings: catalog.appearances
};
const extras = prepare(data);
const shapeOptions = readSizeOptions(data.shapes, ['round', 'square']);
const weightOptions = readSizeOptions(data.weights, WEIGHT_IDS);
const fillingOptions = readFillings(data.fillings);
const colorOptions = readColors(data.colors);

function normalizeHex(value) {
  if (typeof value !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value))
    return null;
  const hex = value.slice(1);
  return '#' + (hex.length === 3 ? [...hex].map(ch => ch + ch).join('') : hex).toUpperCase();
}

function friendlyId(id) {
  const text = id.replace(/[-_]/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ignore choices that cannot describe a cake size
function readSizeOptions(table, supported) {
  const options = [];
  if (Array.isArray(table)) {
    for (const option of table) {
      if (!option || !supported.includes(option.id) ||
        options.some(existing => existing.id === option.id))
        continue;
      options.push({
        id: option.id,
        name: typeof option.name === 'string' && option.name.trim() ?
          option.name.trim() : (option.id.endsWith('kg') ? option.id.replace('kg', ' kg') : friendlyId(option.id))
      });
    }
  }
  return options.length ? options : supported.map(id => ({
    id,
    name: id.endsWith('kg') ? id.replace('kg', ' kg') : friendlyId(id)
  }));
}

function readFillings(table) {
  const options = [];
  if (!Array.isArray(table))
    return options;
  for (const item of table) {
    if (!item || typeof item.id !== 'string' || !/^[a-z\d_-]{1,40}$/i.test(item.id) ||
      options.some(option => option.id === item.id))
      continue;
    options.push({
      id: item.id,
      name: typeof item.name === 'string' && item.name.trim() ?
        item.name.trim() : friendlyId(item.id),
      image: item.image,
      description: typeof item.description === 'string' ?
        item.description.trim().slice(0, 80) : '',
      extra: typeof item.extra === 'number' && Number.isFinite(item.extra) && item.extra >= 0 ? item.extra : null
    });
  }
  return options;
}

// use the same color values for swatches and the preview
function readColors(table) {
  const options = [];
  if (!Array.isArray(table))
    return options;
  for (const item of table) {
    const hex = normalizeHex(item?.hex);
    if (!hex || options.some(option => option.hex === hex))
      continue;
    options.push({ hex, name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : hex });
  }
  return options;
}

function validPrice(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export {
  MAX_DECORATIONS, catalog, extras, shapeOptions, weightOptions, fillingOptions, colorOptions,
  data, normalizeHex, validPrice, MAX_TIERS, normalizeExtras, hex, amount
};
