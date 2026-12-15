// fills the starting controls and applies changes to the cake size
import {
  shapeOptions, data, validPrice, weightOptions, catalog, fillingOptions, colorOptions,
  normalizeHex, MAX_TIERS
} from '../../logic/menu.js';
import { formatPrice } from '../../logic/pricing.js';
import { setText } from '../feedback.js';
import { state, changeStructure, setState, selectedId } from '../../state/store.js';
import { customUI } from '../session.js';

const controls = {
  shape: document.getElementById('cake-shape-options'),
  tiers: document.getElementById('cake-tier-options'),
  weight: document.getElementById('cake-weight-options'),
  filling: document.getElementById('cake-filling-options'),
  color: document.getElementById('cake-color-options')
};
let colorSelectExtra = '';

function fillSelect(control, options, emptyLabel) {
  if (!control)
    return;
  const fragment = document.createDocumentFragment();
  for (const item of options) {
    const option = document.createElement('option');
    option.value = item.value;
    option.textContent = item.label;
    fragment.appendChild(option);
  }
  if (!options.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = emptyLabel;
    fragment.appendChild(option);
  }
  control.replaceChildren(fragment);
  control.disabled = !options.length;
}

function renderShapeOptions() {
  fillSelect(controls.shape, shapeOptions.map(option => {
    const extra = data.prices?.square;
    const price = option.id === 'square' && validPrice(extra) && extra > 0 ? ' — +' + formatPrice(extra) : '';
    return { value: option.id, label: option.name + price };
  }));
}

function renderWeightOptions() {
  fillSelect(controls.weight, weightOptions.map(option => {
    const price = data.prices?.base?.[option.id];
    return {
      value: option.id,
      label: catalog ? option.name : option.name + ' — ' +
        (validPrice(price) ? 'Base ' + formatPrice(price) : 'Custom quote')
    };
  }));
}

function renderFillingOptions() {
  fillSelect(controls.filling, fillingOptions.map(option => ({
    value: option.id,
    label: option.name + (option.extra > 0 ? ' — +' + formatPrice(option.extra) : '')
  })), 'No fillings available');
  setText(document.getElementById('cake-filling-help'), fillingOptions.length ?
    '' : 'Filling options are not available yet.');
}

function renderColorOptions(extra = '') {
  const options = colorOptions.map(option => ({ value: option.hex, label: option.name }));
  if (extra)
    options.push({ value: extra, label: extra === '__mixed__' ? 'Mixed tier colors — choose a solid' : 'Custom color (' + extra + ')' });
  fillSelect(controls.color, options, 'No colors available');
  if (extra === '__mixed__' && controls.color)
    for (const option of controls.color.children)
      if (option.value === '__mixed__') option.disabled = true;
  if (controls.color)
    controls.color.disabled = !colorOptions.length;
  colorSelectExtra = extra;
  setText(document.getElementById('cake-color-help'), colorOptions.length ? '' : 'Preset colors are unavailable.');
}

// read the choices from the cake so undo updates the controls too
function renderControls() {
  for (const key of ['shape', 'tiers', 'weight', 'filling']) {
    if (controls[key])
      controls[key].value = key === 'filling' && !fillingOptions.length ?
      '' : String(state[key]);
  }
  const selectedColor = normalizeHex(customUI?.selectedColor() || state.color);
  const color = colorOptions.find(option => option.hex === selectedColor);
  const mixed = Boolean(catalog) && (customUI?.hasMixedColors() || false);
  const extra = mixed ? '__mixed__' : color ? '' : selectedColor;
  if (extra !== colorSelectExtra)
    renderColorOptions(extra);
  if (controls.color)
    controls.color.value = mixed ? '__mixed__' : selectedColor;
  setText(document.getElementById('cake-current-color'), mixed ? 'Mixed tier colors' : color?.name ||
    (selectedColor === catalog?.collectionPalette?.colors[0] ? 'Porcelain blue' : selectedColor));
  setText(document.getElementById('cake-filling-description'), fillingOptions.find(option => option.id === state.filling)?.description || '');
}

// a size change can affect more than one choice
function mountSize() {
  Object.entries(controls).forEach(([key, control]) => {
    control?.addEventListener('change', () => {
      if (control.disabled)
        return;
      if (key === 'color' && customUI)
        customUI.chooseColor(control.value);
      else if (key === 'shape' || key === 'tiers')
        changeStructure({ [key]: key === 'tiers' ? Number(control.value) : control.value });
      else
        setState({ ...state, selectedId, [key]: control.value });
    });
  });
  renderShapeOptions();
  fillSelect(controls.tiers, Array.from({ length: MAX_TIERS }, (_, i) => ({ value: String(i + 1), label: (i + 1) + (i ? ' tiers' : ' tier') })));
  renderWeightOptions();
  renderFillingOptions();
  renderColorOptions();
}

export { mountSize, renderControls };
