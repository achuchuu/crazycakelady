// sets the starting choices for a custom cake
import { shapeOptions, weightOptions, fillingOptions, colorOptions, catalog } from '../logic/menu.js';

const DEFAULT_STATE = Object.freeze({
  shape: shapeOptions[0].id,
  tiers: 1,
  weight: weightOptions[0].id,
  filling: fillingOptions[0]?.id || 'chocolate',
  color: colorOptions[0]?.hex || '#F6E1DC',
  decorations: Object.freeze([]),
  selectedId: null,
  message: '',
  notes: '',
  ...(catalog ? {
    heightProfile: 'standard',
    edibility: 'bottom-only',
    flavor: 'vanilla',
    ganache: 'white-chocolate',
    coating: catalog.coating.id,
    messageStyle: 'piped',
    messageLettering: 'serif',
    messageColor: 'auto'
  } : {})
});
export { DEFAULT_STATE };
