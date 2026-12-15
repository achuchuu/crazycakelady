// shows decoration families and adds pieces to the cake
import { MAX_DECORATIONS, catalog, amount, data } from '../../logic/menu.js';
import { $, assetCatalog, placementStatus, placement, context, menu, button } from '../bindings.js';
import { getState, setState } from '../../state/store.js';
import { DecorationSizes } from '../../logic/sizes.js';
import { priceNote } from './flavors.js';
import { BuilderPreviews } from '../components/previews.js';

let serial = 0;
const maxDecorations = MAX_DECORATIONS;
let addTier = 'auto';

function setAddTier(value) { addTier = value; }
const categoryHost = $('cake-decoration-categories');
const palette = $('cake-decoration-palette');
const categoryButtons = new Map(), quoteOnlyCategories = new Set(), cards = [];
const categoryOf = piece => piece.category || (catalog?.decorationGroups[1]?.types.includes(piece.type) ? 'toppers' : 'accents');
const variantPrice = variant => variant.included ? 0 : amount(Array.isArray(data.decorations) ?
  data.decorations.find(item => item?.type === variant.priceSource)?.price : null);

function quoteOnly(piece) {
  const asset = assetCatalog.get(piece.type);
  return piece.price === null && (!asset || Object.values(asset.variants).every(item => variantPrice(item) === null));
}

function showCategory(id) {
  for (const [key, control] of categoryButtons)
    control.setAttribute('aria-pressed', String(id === key));
  for (const [category, card] of cards)
    card.hidden = category !== id;
  const requiresQuote = quoteOnlyCategories.has(id);
  if (requiresQuote) palette.setAttribute('data-quote-only', '');
  else palette.removeAttribute('data-quote-only');
}

const visualPalette = palette.getAttribute('data-visual') === 'true';
// check the limit before looking for a free spot
function addChoice(choice, family, variant) {
  const state = getState();
  if (family?.category === 'foliage' && assetCatalog.foliageCount(state.decorations) >= assetCatalog.foliageLimit) {
    placementStatus('You can add up to ' + assetCatalog.foliageLimit + ' greenery pieces.');
    return;
  }
  if (state.decorations.length >= maxDecorations) {
    placementStatus(placement.limitMessage(maxDecorations));
    return;
  }
  const tier = Number(addTier) || undefined;
  let id;
  do { id = 'd-' + Date.now().toString(36) + '-' + (++serial); }
  while (state.decorations.some(piece => piece.id === id));
  const scale = DecorationSizes?.scale(choice.type, variant, context.sizeLevel?.());
  const input = { id, type: choice.type, ...(scale ? { scale } : {}), ...(variant ? { variant } : {}), ...(tier ? { tier } : {}) };
  if (family?.category === 'foliage') {
    const seed = (state.decorations.length + 1) * 2.399963;
    const v = assetCatalog.variant(family, variant);
    input.rotation = (360 + Math.round(16 * Math.sin(seed))) % 360;
    input.tilt = Math.round(v.placement.suggestedTiltDegrees * (1 + Math.cos(seed)) / 2);
    const [min, max] = v.placement.suggestedScaleRange;
    input.scale = Math.min(max, Math.max(min, (scale || 1) * (1 + .025 * Math.sin(seed))));
  }
  const result = placement.suggest(state, input, menu.decorations, addTier === 'auto');
  if (!result.piece) {
    placementStatus(result.feedback);
    return;
  }
  try {
    setState({ ...state, decorations: [...state.decorations, result.piece], selectedId: id }, { tile: choice.type });
  } catch (error) {
    if (getState().decorations.some(d => d.id === id)) throw error;
    placementStatus('Couldn’t update the preview. Your cake is unchanged. Try again.');
    return;
  }
  const piece = result.piece;
  placementStatus(choice.name + ' added' + (piece.surface === 'side' ? ' to the side' : '') +
    (piece.tier ? ' on tier ' + piece.tier : '') + '.');
  return true;
}

// show separate prices when variants have different charges
function decorationCard(choice) {
  const family = assetCatalog?.get(choice.type);
  const varying = family && new Set(Object.values(family.variants).map(variantPrice)).size > 1;
  const price = varying ? '' : priceNote(choice.price);
  const card = button(choice.name + (price ? ' · ' + price : ''));
  card.setAttribute('data-family', choice.type);
  if (visualPalette) {
    card.textContent = '';
    card.className = 'cake-builder__decoration-choice';
    card.setAttribute('aria-label', 'Add ' + choice.name + (price ? ' · ' + price : ''));
    const art = document.createElement('img');
    art.alt = '';
    art.width = 64;
    art.height = 64;
    if (choice.thumbnail) {
      art.src = choice.thumbnail;
      art.loading = 'lazy';
    } else if (BuilderPreviews) {
      art.src = BuilderPreviews.source('decoration', choice.kind);
    }
    const title = document.createElement('strong');
    title.textContent = choice.name;
    const label = document.createElement('span');
    label.className = 'cake-studio__option-note';
    card.append(art, title);
    if (price) {
      label.textContent = price;
      if (family && quoteOnly(choice)) label.dataset.quoteOnly = '';
      card.appendChild(label);
    }
  }
  palette.appendChild(card);
  cards.push([categoryOf(choice), card]);
}

// hide empty categories so every tab has something to choose
function mountPalette() {
  if (categoryHost && assetCatalog) {
    for (const category of assetCatalog.categories.filter(group => menu.decorations.some(piece => categoryOf(piece) === group.id))) {
      if (menu.decorations.filter(piece => categoryOf(piece) === category.id).every(quoteOnly))
        quoteOnlyCategories.add(category.id);
      const labels = { toppers: 'Toppers', piping: 'Piping' };
      const control = button(labels[category.id] || category.name, () => showCategory(category.id));
      categoryHost.appendChild(control);
      categoryButtons.set(category.id, control);
    }
  }
  palette.addEventListener('click', event => {
    const card = event.target.closest('button[data-family]:enabled');
    if (!card) return;
    const choice = menu.decorations.find(item => item.type === card.dataset.family);
    const family = assetCatalog.get(choice.type);
    const addPiece = variant => addChoice(choice, family, variant);
    if (!context.choosePiece?.(choice, card, addPiece)) addPiece();
  });
  menu.decorations.forEach(decorationCard);
  if (categoryButtons.size)
    showCategory(categoryButtons.keys().next().value);
  if (!menu.decorations.length)
    palette.textContent = 'Decoration options are not available yet.';
}

export { setAddTier, mountPalette, variantPrice, addTier };
