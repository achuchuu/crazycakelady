// applies a color to one tier or to the whole cake
import { getState, setState } from '../../state/store.js';
import { hex } from '../../logic/menu.js';
import { BuilderCatalog } from '../../logic/catalog.js';
import { $, menu, listen, context, button } from '../bindings.js';
import { option } from './flavors.js';
import { customUI } from '../session.js';
import { BuilderChoices } from '../components/choices.js';

const swatches = new Map();
let target = 'all';

function resetTarget() { target = 'all'; }

function hasMixedColors(state = getState()) {
  return target === 'all' && new Set(Array.from({ length: state.tiers }, (_, i) => hex(state.tierColors[i] || state.color))).size > 1;
}

// keep other tiers unchanged when the customer picks just one
function chooseColor(color) {
  color = hex(color);
  if (!color) return;
  const s = getState();
  if (target === 'all')
    setState({ ...s, color, tierColors: Array(BuilderCatalog?.maxTiers || 3).fill(null) });
  else {
    const colors = [...s.tierColors];
    colors[Number(target)] = color;
    setState({ ...s, tierColors: colors });
  }
}

function selectedColor(s = getState()) { return target === 'all' ? s.color : s.tierColors[Number(target)] || s.color; }

function mountColors() {
  $('cake-frosting').disabled = !menu.frostings.length;
  if (!menu.frostings.length)
    option($('cake-frosting'), 'smooth', 'Finish options unavailable');
  listen('cake-frosting', 'change', e => setState({ ...getState(), frosting: e.target.value }));
  listen('cake-color-target', 'change', e => {
    target = e.target.value;
    context.refreshControls();
    customUI.render({ fields: [], colorTarget: true });
  });
  listen('cake-tier-reset', 'click', () => {
    const s = getState(), colors = [...s.tierColors];
    colors[Number(target)] = null;
    setState({ ...s, tierColors: colors });
  });
  for (const color of menu.colors || []) {
    if (!$('cake-color-swatches'))
      break;
    const swatch = button('');
    swatch.dataset.hex = color.hex;
    swatch.className = 'cake-builder__swatch';
    swatch.title = color.name;
    swatch.setAttribute('aria-label', color.name);
    const chip = document.createElement('span');
    chip.style.backgroundColor = color.hex;
    chip.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'cake-builder__swatch-name';
    name.textContent = color.name;
    swatch.append(chip, name);
    $('cake-color-swatches').appendChild(swatch);
    swatches.set(color.hex, swatch);
  }
  const swatchGroup = BuilderChoices?.group($('cake-color-swatches'), 'Color', 'design-swatches', item => chooseColor(item.dataset.hex));
  return swatchGroup;
}

export { mountColors, chooseColor, selectedColor, hasMixedColors, target, resetTarget, swatches };
