// shows the current choices and the tools for a selected decoration
import { context, button, $, menu, assetCatalog } from './bindings.js';
import { decorationName } from '../logic/review.js';
import { catalog, hex } from '../logic/menu.js';
import { choiceGroups, option, priceNote } from './steps/flavors.js';
import { target, resetTarget, hasMixedColors, swatches, selectedColor } from './steps/look.js';
import { addTier, setAddTier, variantPrice } from './steps/personalize.js';
import { syncText } from './steps/text.js';
import { CakeDecorationAssets } from '../viewer/assets.js';
import { DecorationSizes } from '../logic/sizes.js';

let tierCount = 0, listOrder = null, emptyList = null;
const rowsById = new Map();

function setAttribute(element, name, value) {
  value = String(value);
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

function syncInput(element, value, preview) {
  if (!(preview && context.getInteraction() && document.activeElement === element) && element.value !== value)
    element.value = value;
}

// reuse rows so keyboard focus stays with the selected piece
function renderDecorationList(s, changes, piecesById) {
  const order = s.decorations.map(piece => piece.id);
  const reordered = !listOrder || order.length !== listOrder.length || order.some((id, i) => listOrder[i] !== id);
  const affected = new Set(changes?.decorationIds || order);
  const numbers = new Map();
  for (const d of s.decorations) {
    const number = (numbers.get(d.type) || 0) + 1;
    numbers.set(d.type, number);
    let row = rowsById.get(d.id);
    const created = !row;
    if (!row) {
      const id = d.id;
      const select = () => context.selectDecoration(id);
      const control = button('', select);
      control.setAttribute('data-decoration-id', id);
      row = { control };
      rowsById.set(id, row);
    }
    if (created || reordered || changes?.structural || affected.has(d.id)) {
      const name = decorationName(d), label = name + ' ' + number;
      if (row.control.textContent !== label) row.control.textContent = label;
      setAttribute(row.control, 'aria-label', label + ', ' + (d.tier ? 'tier ' + d.tier + ', ' : 'top tier, ') +
        (d.surface === 'side' ? 'side' : Math.round(d.x) + '% across, ' + Math.round(d.y) + '% from the back'));
    }
    setAttribute(row.control, 'aria-pressed', d.id === s.selectedId);
  }
  for (const id of rowsById.keys())
    if (!piecesById.has(id)) rowsById.delete(id);
  if (reordered) {
    const active = document.activeElement;
    const focused = active?.getAttribute('data-decoration-id');
    if (!emptyList) {
      emptyList = document.createElement('p');
      emptyList.className = 'hint';
      emptyList.textContent = 'No decorations yet.';
    }
    $('cake-decoration-list').replaceChildren(...(order.length ? order.map(id => rowsById.get(id).control) : [emptyList]));
    if (focused && rowsById.has(focused)) active.focus({ preventScroll: true });
    listOrder = order;
  }
}

// rebuild tier lists only when the number of tiers changes
function syncTierMenus(s) {
  if (tierCount !== s.tiers) {
    tierCount = s.tiers;
    $('cake-color-target').replaceChildren();
    option($('cake-color-target'), 'all', 'Whole cake');
    for (let i = 0; i < s.tiers; i++)
      option($('cake-color-target'), String(i), 'Tier ' + (i + 1) + (i === 0 ? ' (bottom)' : i === s.tiers - 1 ? ' (top)' : ''));
    if (Number(target) >= s.tiers)
      resetTarget();
    $('cake-color-target').value = target;
    for (const tierControl of [$('cake-decoration-tier'), $('cake-decoration-selected-tier')].filter(Boolean)) {
      tierControl.replaceChildren();
      if (tierControl === $('cake-decoration-tier')) option(tierControl, 'auto', 'Automatic · any tier');
      option(tierControl, 'top', 'Top tier');
      for (let i = 1; i <= s.tiers; i++)
        option(tierControl, String(i), 'Tier ' + i + (i === 1 ? ' · bottom' : ''));
    }
    if ($('cake-placement-choice')) $('cake-placement-choice').hidden = s.tiers === 1;
    if (s.tiers === 1 || Number(addTier) > s.tiers)
      setAddTier('auto');
    if ($('cake-decoration-tier'))
      $('cake-decoration-tier').value = addTier;
  }
}

function syncOptions(s) {
  if (catalog) {
    for (const [id, key] of [['cake-height-profile', 'heightProfile'], ['cake-edibility', 'edibility'],
  ['cake-flavor', 'flavor'], ['cake-ganache', 'ganache'], ['cake-coating', 'coating']]) {
      if ($(id))
        $(id).value = s[key];
    }
    const note = $('cake-structure-note');
    if (note) {
      note.hidden = s.tiers === 1;
      note.textContent = 'Multiple tiers use standard height. Tall is available for a single tier.';
    }
    const profile = $('cake-height-profile');
    if (profile)
      for (const child of profile.children)
        if (child.value === 'tall')
          child.disabled = s.tiers !== 1;
  }
  for (const group of choiceGroups) {
    if (group.sync) group.sync(item => item.dataset.value === s[group.key]);
    else
      for (const choice of group.choices) choice.control.setAttribute('aria-pressed', String(s[group.key] === choice.value));
  }
  if ($('cake-ganache-summary')) $('cake-ganache-summary').textContent =
    catalog?.ganaches.find(g => g.id === s.ganache)?.name || 'Not specified';
  if ($('cake-coating-spec')) $('cake-coating-spec').textContent = s.coating === catalog.coating.id ? catalog.coating.name : 'Not specified in this saved design';
  for (const [id, key] of [['cake-message-lettering', 'messageLettering'], ['cake-message-color', 'messageColor']])
    if ($(id)) $(id).value = s[key];
}

// show a shared price once when all variants cost the same
function renderVariants(cards, definition, editDecoration) {
  if (cards) {
    const variants = Object.values(definition.variants);
    cards.hidden = variants.length < 2 || variants.some(item => !item.thumbnail);
    const uniform = new Set(variants.map(variantPrice)).size === 1;
    const heading = $('cake-variant-label');
    heading.hidden = cards.hidden;
    heading.textContent = 'Change variant' + (uniform ? ' · ' + priceNote(variantPrice(variants[0])) : '');
    cards.replaceChildren();
    if (!cards.hidden)
      for (const item of variants) {
        const choice = button('', () => editDecoration({ variant: item.id }));
        choice.dataset.variant = item.id;
        const image = document.createElement('img'), label = document.createElement('span');
        image.alt = '';
        image.src = item.thumbnail;
        image.loading = 'lazy';
        label.textContent = item.name || item.id;
        choice.append(image, label);
        if (!uniform) {
          const note = document.createElement('span');
          note.className = 'cake-studio__option-note';
          note.textContent = priceNote(variantPrice(item));
          choice.appendChild(note);
        }
        cards.appendChild(choice);
      }
  }
}

// keep the menu available when there are no pictures
function syncVariants(definition, variant, selected, editDecoration) {
  const surface = $('cake-flower-surface');
  const sides = variant.placement.surfaces.includes('side');
  surface.value = selected.surface;
  surface.parentElement.hidden = !sides;
  const variations = $('cake-flower-variant');
  const cards = $('cake-variant-choices');
  if (variations && variations.dataset.pieceFamily !== definition.id) {
    renderVariants(cards, definition, editDecoration);
    variations.replaceChildren();
    for (const item of Object.values(definition.variants))
      option(variations, item.id, (item.name || item.id) + ' — ' + priceNote(variantPrice(item)));
    variations.dataset.pieceFamily = definition.id;
  }
  if (variations) {
    variations.value = variant.id;
    variations.parentElement.hidden = variations.options.length < 2 || Boolean(cards && !cards.hidden);
    if (cards)
      for (const choice of cards.children)
        setAttribute(choice, 'aria-pressed', choice.dataset.variant === variant.id);
  }
}

// only offer the angles and colors the model supports
function syncPieceControls(definition, selected, editDecoration, preview) {
  if (definition) {
    const variant = assetCatalog.variant(definition, selected.variant);
    syncVariants(definition, variant, selected, editDecoration);
    const tint = $('cake-flower-tint');
    const resetTint = $('cake-flower-reset-tint');
    tint.parentElement.hidden = resetTint.hidden = !variant.tintMaterial;
    if (variant.tintMaterial)
      syncInput(tint, selected.tint || CakeDecorationAssets.tintHex(variant), preview);
    resetTint.disabled = !selected.tint;
    syncSizeButtons(selected);
    syncInput($('cake-flower-rotation'), String(selected.rotation), preview);
    $('cake-flower-tilt').parentElement.hidden = !variant.behavior.manualTiltDegrees;
    const fit = $('cake-flower-fit');
    if (fit) {
      const limit = variant.behavior.manualTiltDegrees;
      fit.textContent = 'Turn 0–359°' + (limit ? ' · Tilt −' + limit + '° to ' + limit + '°' : '');
    }
    $('cake-flower-tilt').min = -variant.behavior.manualTiltDegrees;
    $('cake-flower-tilt').max = variant.behavior.manualTiltDegrees;
    syncInput($('cake-flower-tilt'), String(selected.tilt), preview);
  }
}

// sideways moves follow the wall when a piece sits on the side
function syncDirections(selected) {
  const side = selected?.surface === 'side';
  const location = $('cake-piece-location');
  if (location && selected) location.textContent = side ?
    Math.round(selected.u * 100) + '% around, ' + Math.round(selected.v * 100) + '% up the side' :
    Math.round(selected.x) + '% across, ' + Math.round(selected.y) + '% from the back';
  $('cake-decoration-move-help').textContent = side ?
    'Move up, down or around the tier.' : 'Directions follow the preview. Try a larger step to move past nearby pieces.';
  for (const [id, label] of [['left', 'Left'], ['right', 'Right'], ['up', 'Up'], ['down', 'Down']]) {
    const around = side && (id === 'left' || id === 'right');
    $('cake-decoration-' + id).textContent = around ? 'Around ' + id : label;
    $('cake-decoration-' + id).setAttribute('aria-label', around ? 'Move around the tier ' + id : 'Move decoration ' + id);
  }
}

function renderGeneralControls(s, swatchGroup) {
  syncOptions(s);
  if ($('cake-colors-reset')) $('cake-colors-reset').disabled = !s.tierColors.some(Boolean);
  if ($('cake-tier-color-summary')) {
    const colors = Array.from({ length: s.tiers }, (_, i) => s.tierColors[i] || s.color);
    const colorName = color => menu.colors.find(item => item.hex === hex(color))?.name || (hex(color) === '#465562' ? 'Porcelain blue ' + hex(color) : hex(color));
    $('cake-tier-color-summary').textContent = colors.map((color, i) => 'Tier ' + (i + 1) + ': ' + colorName(color)).join(' · ');
  }
  $('cake-frosting').value = s.frosting;
  if ($('cake-finish-demo')) $('cake-finish-demo').hidden = menu.frostings.find(item => item.id === s.frosting)?.extra !== null;
  syncTierMenus(s);
  $('cake-tier-reset').hidden = target === 'all' || !s.tierColors[Number(target)];
  if (swatchGroup) swatchGroup(item => !hasMixedColors(s) && swatches.get(selectedColor(s)) === item);
  else
    for (const [color, swatch] of swatches)
      swatch.setAttribute('aria-pressed', String(!hasMixedColors(s) && color === selectedColor(s)));
  if (s.tiers === 1 && !s.tierColors.some(Boolean) && target !== 'all' && $('cake-color-scope')) {
    resetTarget();
    $('cake-color-target').value = target;
  }
  if ($('cake-message-style').value !== s.messageStyle) $('cake-message-style').value = s.messageStyle;
  syncText('message', s);
  syncText('notes', s);
}

// announce a new selection once, even during a long drag
function renderInspector(s, preview, editDecoration, lastState) {
  if ($('cake-piece-list')) $('cake-piece-list').hidden = !s.decorations.length;
  if ($('cake-decoration-count'))
    $('cake-decoration-count').textContent = s.decorations.length + (s.decorations.length === 1 ? ' decoration' : ' decorations');
  const selected = s.decorations.find(d => d.id === s.selectedId);
  if (selected) {
    const value = selected.tier ? String(selected.tier) : 'top';
    const control = $('cake-decoration-selected-tier') || $('cake-decoration-tier');
    if (control) control.value = value;
    if ($('cake-decoration-selected-tier')) control.parentElement.hidden = s.tiers === 1;
  }
  $('cake-decoration-position').hidden = !selected;
  if ($('cake-flower-controls')) {
    const definition = selected && assetCatalog?.get(selected.type);
    $('cake-flower-controls').hidden = !definition;
    if ($('cake-angle-controls')) $('cake-angle-controls').hidden = !definition;
    syncPieceControls(definition, selected, editDecoration, preview);
    syncDirections(selected);
  }
  const selectedNumber = selected ? s.decorations.filter(piece => piece.type === selected.type)
    .findIndex(piece => piece.id === selected.id) + 1 : 0;
  const name = selected ? decorationName(selected) + ' ' + selectedNumber : '';
  if ($('cake-decoration-selected').textContent !== name) $('cake-decoration-selected').textContent = name;
  if (!preview && lastState?.selectedId !== s.selectedId && $('cake-piece-announcement'))
    $('cake-piece-announcement').textContent = selected ? name + ' selected.' : 'Selection cleared.';
}

const sizeMap = DecorationSizes;
const sizeButtons = [['cake-piece-smaller', -1], ['cake-piece-larger', 1]];

function syncSizeButtons(piece) {
  if (!sizeMap || !piece) return;
  const name = sizeMap.level(piece);
  const target = $('cake-piece-level');
  if (target && target.textContent !== name) target.textContent = name;
  for (const [id, delta] of sizeButtons) {
    const b = $(id);
    if (b) b.disabled = sizeMap.step(piece, delta) === undefined;
  }
}

export { sizeMap, sizeButtons, renderGeneralControls, renderDecorationList, renderInspector, setAttribute };
