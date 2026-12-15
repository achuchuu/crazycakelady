// describes a cake in words for the review and inquiry
import { weightOptions, shapeOptions, fillingOptions, normalizeHex, colorOptions, extras, catalog } from './menu.js';
import { GalleryCakes } from './gallery.js';

function summarize(state) {
  const labels = {};
  const weight = weightOptions.find(option => option.id === state.weight).name;
  const count = state.decorations.length;
  labels['details'] = count + (count === 1 ? ' decoration.' : ' decorations.') +
    (state.message ? ' Message reads “' + state.message + '”.' : ' No message.');
  const gallery = GalleryCakes?.get(state.inspiredBy?.id);
  labels['shape'] = gallery?.shapeLabel || shapeOptions.find(option => option.id === state.shape).name;
  labels['tiers'] = String(state.tiers);
  labels['tier-unit'] = state.tiers === 1 ? 'tier' : 'tiers';
  labels['weight'] = weight;
  labels['filling'] = fillingOptions.find(option => option.id === state.filling)?.name || 'Filling unavailable';
  if (gallery) {
    labels['color'] = 'Gallery colors';
    labels['finish'] = gallery.title;
    labels.current = GalleryCakes.notes(state.inspiredBy).join(' · ');
    return labels;
  }
  const visibleColors = Array.from({ length: state.tiers }, (_, i) => normalizeHex(state.tierColors?.[i] || state.color));
  const sameColor = new Set(visibleColors).size === 1;
  labels['color'] = sameColor ?
    colorOptions.find(option => option.hex === visibleColors[0])?.name || 'Custom color' :
    'Mixed tier colors';
  const finish = extras.frostings.find(o => o.id === state.frosting)?.name || 'Smooth';
  labels['finish'] = catalog?.finishName(finish) || finish;
  labels.current = [
    state.heightProfile === 'tall' ? 'Tall ' + state.shape : shapeOptions.find(o => o.id === state.shape).name,
    state.tiers + (state.tiers === 1 ? ' tier' : ' tiers'), weight, finish,
    sameColor ? visibleColors[0] : 'Mixed colors', count + (count === 1 ? ' piece' : ' pieces'),
    state.message ? 'With lettering' : 'No lettering'
  ].join(' · ');
  return labels;
}

export { summarize };
