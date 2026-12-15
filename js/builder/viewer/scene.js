// sets the limits and measurements shared by the viewer
import { PI, clamp } from './math.js';
import { BuilderMotion } from '../ui/motion.js';
import { BuilderCatalog } from '../logic/catalog.js';

const DEFAULT_VIEW = Object.freeze({ yaw: 0.60, pitch: 0.36, zoom: 1 });
// every cake board has its top at this height in model units
const PIVOT_Y = 0.105;
// leave room for a full turn of the tallest cake
const CAMERA_DISTANCE = 7.1;
const wrapAngle = angle => ((angle % (2 * PI)) + 2 * PI) % (2 * PI);
const MIN_ZOOM = 0.65, MAX_ZOOM = 1.70;
const HALF_FOV = 20 * PI / 180;
const HALF_FOV_TAN = Math.tan(HALF_FOV);
const FIT_RATIO = 1.15 / Math.sin(HALF_FOV);
const CLOSE_CLEARANCE = 1.2, FAR_CLEARANCE = 4;
const DRAG_TURN = PI / 2;
const DRAG_SLOP = .0125;
const AXIS_BIAS = 1.2;
const IDLE_TRANSFORM = [1, 1, 0];
const TRANSITION_MS = 160;
const motionDisabled = () => BuilderMotion ? !BuilderMotion.allowed() : window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const WEIGHT_SCALES = Object.freeze({ '1kg': .84, '2kg': .94, '3kg': 1.04 });
const normalizeWeight = weight => typeof weight === 'string' &&
  Object.hasOwn(WEIGHT_SCALES, weight) ? weight : '1kg';
const DEFAULT_COLOR = '#F6E1DC';
const SPATIAL_INDEX_MIN_PROXIES = 32;
const PREVIEW_FIELDS = new Set(['x', 'y', 'u', 'v', 'scale', 'rotation', 'tilt', 'tier', 'surface']);

function normalizeColor(value) {
  if (typeof value !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value))
    return null;
  const hex = value.slice(1);
  return '#' + (hex.length === 3 ? [...hex].map(ch => ch + ch).join('') : hex).toUpperCase();
}

const selection = (shape, tiers) => ({
  shape: shape === 'square' ? 'square' : 'round',
  tiers: clamp(Math.round(Number(tiers) || 1), 1, BuilderCatalog?.maxTiers || 3)
});
export {
  DEFAULT_VIEW, selection, normalizeWeight, WEIGHT_SCALES, normalizeColor, DEFAULT_COLOR,
  motionDisabled, TRANSITION_MS, wrapAngle, PIVOT_Y, HALF_FOV_TAN, CAMERA_DISTANCE,
  CLOSE_CLEARANCE, FAR_CLEARANCE, FIT_RATIO, MIN_ZOOM, MAX_ZOOM, DRAG_SLOP, AXIS_BIAS,
  DRAG_TURN, IDLE_TRANSFORM, SPATIAL_INDEX_MIN_PROXIES, PREVIEW_FIELDS
};
