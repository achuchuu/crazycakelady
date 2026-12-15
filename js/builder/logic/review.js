// turns saved choices into labels for the receipt
import { shapeOptions, colorOptions, weightOptions, fillingOptions, extras, hex, catalog } from './menu.js';
import { DecorationCatalog } from './decorations.js';
import { GalleryCakes } from './gallery.js';

const reviewMenu = {
  shapes: shapeOptions,
  colors: colorOptions,
  weights: weightOptions,
  fillings: fillingOptions,
  ...extras
};

function decorationName(piece) {
  const definition = DecorationCatalog?.get(piece.type);
  return definition ? DecorationCatalog.describe(definition, piece.variant) :
    reviewMenu.decorations.find(choice => choice.type === piece.type)?.name || piece.type;
}

// use the names from the menu so the receipt matches the choices
function reviewLabels(state) {
  const gallery = GalleryCakes?.get(state.inspiredBy?.id);
  const name = (options, id, fallback) => options?.find(option => option.id === id)?.name ||
    fallback || id.replace(/[-_]/g, ' ').replace(/^./, letter => letter.toUpperCase());
  const colorName = value => reviewMenu.colors?.find(option => option.hex === hex(value))?.name ||
    'Custom ' + hex(value);
  const colors = Array.from({ length: state.tiers }, (_, i) => state.tierColors[i] || state.color);
  const sameColor = new Set(colors.map(hex)).size === 1;
  const colorLines = sameColor ? [colorName(colors[0])] : colors.map((value, i) => {
    const tier = i === 0 ? 'Bottom' : i === state.tiers - 1 ? 'Top' : state.tiers === 3 ? 'Middle' : 'Tier ' + (i + 1);
    return tier + ': ' + colorName(value);
  });
  const count = state.decorations.length;
  const sponge = catalog?.flavors.find(item => item.id === state.flavor)?.name;
  const filling = name(reviewMenu.fillings, state.filling, 'Choose a filling');
  const finish = name(reviewMenu.frostings, state.frosting);
  const style = catalog?.finishName(finish) || finish;
  const color = sameColor ? colorLines[0].replace('Custom #465562', 'Porcelain blue') : 'Mixed colors';
  const size = (gallery?.shapeLabel || name(reviewMenu.shapes, state.shape)) + ' · ' + state.tiers +
    (state.tiers === 1 ? ' tier' : ' tiers') + ' · ' + name(reviewMenu.weights, state.weight);
  const flavor = [sponge && sponge + ' sponge', filling.toLowerCase() + ' filling'].filter(Boolean).join(', ');
  const look = gallery?.title || color + ', ' + style.toLowerCase();
  const personal = [count && count + (count === 1 ? ' decoration' : ' decorations'),
  state.message && '“' + state.message + '”'].filter(Boolean).join(' · ');
  const concise = [
  ['Size', [size + (state.heightProfile === 'tall' ? ' · Tall' : '') +
    (state.tiers > 1 && state.edibility === 'all-edible' ? ' · All edible' : '')]],
  ['Flavors', [flavor]], ['Look', [look]],
  ['Personalize', [personal || 'Add decorations or a message']]
];
  return { concise, personal };
}

export { decorationName, reviewLabels };
