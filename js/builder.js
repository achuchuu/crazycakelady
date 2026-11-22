/* Crazy Cake Lady — Builder state and page controls.
 * Retains the team's documented Builder API and builder:change event.
 * CakeRenderer alone owns WebGL, camera, pointer and keyboard handling.
 */
(() => {
  'use strict';
  const viewport = document.getElementById('cake-viewport');
  const cake = document.getElementById('cake-scene');
  const description = document.getElementById('cake-description');
  const root = document.querySelector('.cake-builder');
  const priceLabel = document.getElementById('cake-price');
  const status = document.getElementById('cake-status');
  const fallback = document.getElementById('cake-fallback');
  const cameraActions = document.getElementById('cake-camera-actions');
  if (!root || !viewport || !cake || !description)
    return;
  const interactiveLabel = viewport.getAttribute('aria-label');
  const controls = {
    shape: document.getElementById('cake-shape-options'),
    tiers: document.getElementById('cake-tier-options'),
    weight: document.getElementById('cake-weight-options'),
    filling: document.getElementById('cake-filling-options'),
    color: document.getElementById('cake-color-options')
  };
  const catalog = window.BuilderCatalog;
  const MAX_TIERS = catalog?.maxTiers || 3;
  const MAX_DECORATIONS = 20;
  const WEIGHT_IDS = Object.freeze(['1kg', '2kg', '3kg']);
  const teamDataPresent = typeof SHAPES !== 'undefined' || typeof WEIGHTS !== 'undefined'
    || typeof FILLINGS !== 'undefined' || typeof COLORS !== 'undefined'
    || typeof PRICES !== 'undefined' || typeof DECORATIONS !== 'undefined' || typeof FROSTINGS !== 'undefined';
  // A partial team file stays authoritative: never mix its menu with demo prices.
  const data = teamDataPresent ? {
    shapes: typeof SHAPES !== 'undefined' ? SHAPES : null,
    weights: typeof WEIGHTS !== 'undefined' ? WEIGHTS : null,
    fillings: typeof FILLINGS !== 'undefined' ? FILLINGS : null,
    colors: typeof COLORS !== 'undefined' ? COLORS : null,
    prices: typeof PRICES !== 'undefined' ? PRICES : null,
    decorations: typeof DECORATIONS !== 'undefined' ? DECORATIONS : null,
    frostings: typeof FROSTINGS !== 'undefined' ? FROSTINGS : catalog?.appearances || null
  } : window.BuilderDemoData || {};
  const extras = window.BuilderCustomization?.prepare(data) || { frostings: [], decorations: [] };
  const usingDemo = !teamDataPresent && Boolean(window.BuilderDemoData);
  const shapeOptions = readSizeOptions(data.shapes, ['round', 'square']);
  const weightOptions = readSizeOptions(data.weights, WEIGHT_IDS);
  const fillingOptions = readFillings(data.fillings);
  const colorOptions = readColors(data.colors);
  const themeColor = getComputedStyle(document.documentElement)
    .getPropertyValue('--color-blush').trim();
  const DEFAULT_STATE = Object.freeze({
    shape: shapeOptions[0].id,
    tiers: 1,
    weight: weightOptions[0].id,
    // These are the documented defaults, not a second menu or price table.
    filling: fillingOptions[0]?.id || 'chocolate',
    color: colorOptions[0]?.hex || normalizeHex(themeColor) || '#F6E1DC',
    decorations: Object.freeze([]),
    selectedId: null,
    message: '',
    notes: '',
    ...(catalog ? {
      heightProfile: 'standard', edibility: 'bottom-only',
      flavor: 'vanilla', ganache: 'white-chocolate', coating: catalog.coating.id, messageStyle:'piped',messageLettering:'serif',messageColor:'auto'
    } : {})
  });
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const copy = value => JSON.parse(JSON.stringify(value));
  const surfaceHalfSizes = new Map();
  let state = normalizeState(DEFAULT_STATE);
  let renderer = null;
  let customUI = null;
  let currentStep = 0;
  let previewUnavailable = false;
  let colorSelectExtra = '';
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
  function readSizeOptions(table, supported) {
    const options = [];
    if (Array.isArray(table)) {
      for (const option of table) {
        if (!option || !supported.includes(option.id)
          || options.some(existing => existing.id === option.id))
          continue;
        options.push({
          id: option.id, name: typeof option.name === 'string' && option.name.trim()
            ? option.name.trim() : (option.id.endsWith('kg') ? option.id.replace('kg', ' kg') : friendlyId(option.id))
        });
      }
    }
    // Documented state choices only: no substitute menu or fabricated price table.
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
      if (!item || typeof item.id !== 'string' || !/^[a-z\d_-]{1,40}$/i.test(item.id)
        || options.some(option => option.id === item.id))
        continue;
      options.push({
        id: item.id, name: typeof item.name === 'string' && item.name.trim()
          ? item.name.trim() : friendlyId(item.id),
        description: typeof item.description === 'string' && !/^TODO/i.test(item.description.trim())
          ? item.description.trim().slice(0, 80) : '',
        extra: typeof item.extra === 'number' && Number.isFinite(item.extra) && item.extra >= 0 ? item.extra : null
      });
    }
    return options;
  }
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
  // Use native selects so mouse, keyboard, touch and the open-menu appearance
  // follow the browser/platform. Build options once; later changes sync values.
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
  function validPrice(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
  }
  function renderShapeOptions() {
    fillSelect(controls.shape, shapeOptions.map(option => {
      const extra = data.prices?.square;
      const price = option.id !== 'square' ? '' : !validPrice(extra) ? ' — Price on inquiry'
        : extra > 0 ? ' — ' + (catalog ? 'Sample +' : '+') + formatPrice(extra) : '';
      return { value: option.id, label: option.name + price };
    }));
  }
  function renderWeightOptions() {
    fillSelect(controls.weight, weightOptions.map(option => {
      const price = data.prices?.base?.[option.id];
      return {
        value: option.id, label: catalog ? option.name : option.name + ' — '
          + (validPrice(price) ? 'Base ' + formatPrice(price) : 'Price on inquiry')
      };
    }));
  }
  function renderFillingOptions() {
    fillSelect(controls.filling, fillingOptions.map(option => ({
      value: option.id,
      label: option.name + ' — ' + (option.extra === null ? 'Price on inquiry'
        : option.extra === 0 ? 'Included' : '+' + formatPrice(option.extra))
    })), 'No fillings available');
    setText(document.getElementById('cake-filling-help'), fillingOptions.length
      ? '' : 'Filling options are not available yet.');
  }
  function renderColorOptions(extra = '') {
    const options = colorOptions.map(option => ({ value: option.hex, label: option.name }));
    if (extra)
      options.push({ value: extra, label: extra==='__mixed__'?'Mixed tier colors — choose a solid':'Custom color (' + extra + ')' });
    fillSelect(controls.color, options, 'No colors available');
    if(extra==='__mixed__' && controls.color)for(const option of controls.color.children)if(option.value==='__mixed__')option.disabled=true;
    // Saved/custom colors remain visible without fabricating another menu choice.
    if (controls.color)
      controls.color.disabled = !colorOptions.length;
    colorSelectExtra = extra;
    setText(document.getElementById('cake-color-help'), colorOptions.length
      ? 'Choose the whole cake or one tier.'
      : 'Preset colors are not available yet. Your current color is preserved.');
  }
  // Loading an older design replaces missing fields with defaults, not old values.
  function normalizeState(input) {
    const source = input && typeof input === 'object' && !Array.isArray(input)
      ? input : {};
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
    const ids = new Set();
    const decorations = [];
    if (Array.isArray(source.decorations)) {
      source.decorations.slice(0, MAX_DECORATIONS).forEach(item => {
        if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 80
          || ids.has(item.id) || typeof item.type !== 'string'
          || !/^[a-z\d_-]{1,40}$/i.test(item.type))
          return;
        let x = clamp(Number.isFinite(item.x) ? item.x : 50, 5, 95);
        let y = clamp(Number.isFinite(item.y) ? item.y : 50, 5, 95);
        const tier = catalog && Number.isInteger(item.tier) ? clamp(item.tier, 1, tiers) : null;
        let dx = x - 50, dy = y - 50;
        const lowerTier = tier && tier < tiers;
        const outer = lowerTier ? 45 : 40;
        let distance = shape === 'round' ? Math.hypot(dx, dy) : Math.max(Math.abs(dx), Math.abs(dy));
        if ((shape === 'round' || lowerTier) && distance > outer) {
          dx *= outer / distance;
          dy *= outer / distance;
          distance = outer;
        }
        // A lower tier's center is occupied by the tier above: use its exposed rim.
        if (lowerTier) {
          const meshes = window.CAKE_MODELS?.[shape]?.meshes;
          const half = index => {
            const key = shape + ':' + index;
            if (!surfaceHalfSizes.has(key)) {
              const positions = meshes?.[index]?.positions;
              surfaceHalfSizes.set(key, positions ? Math.max(...positions.filter((_, i) => i % 3 === 0).map(Math.abs)) : 1);
            }
            return surfaceHalfSizes.get(key);
          };
          const inner = Math.min(43, half(tier + 1) / half(tier) * 50 + 2);
          if (distance < inner) {
            if (distance < .001) {
              dx = 0;
              dy = inner;
            }
            else {
              dx *= inner / distance;
              dy *= inner / distance;
            }
          }
        }
        x = 50 + dx;
        y = 50 + dy;
        ids.add(item.id);
        decorations.push({ id: item.id, type: item.type, x, y, ...(tier ? { tier, surface: 'top' } : {}) });
      });
    }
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
      notes: typeof source.notes === 'string' ? source.notes.slice(0, 300) : '',
      ...(window.BuilderCustomization?.normalize(source, extras) || {})
    };
  }
  function renderControls() {
    for (const key of ['shape', 'tiers', 'weight', 'filling']) {
      if (controls[key])
        controls[key].value = key === 'filling' && !fillingOptions.length
          ? '' : String(state[key]);
    }
    const selectedColor = normalizeHex(customUI?.selectedColor() || state.color);
    const color = colorOptions.find(option => option.hex === selectedColor);
    const mixed=Boolean(catalog) && (customUI?.hasMixedColors() || false);
    const extra = mixed?'__mixed__':color ? '' : selectedColor;
    if (extra !== colorSelectExtra)
      renderColorOptions(extra);
    if (controls.color)
      controls.color.value = mixed?'__mixed__':selectedColor;
    const chip = document.getElementById('cake-color-chip');
    if (chip)
      chip.style.backgroundColor = selectedColor;
    if(chip)chip.hidden=mixed;
    setText(document.getElementById('cake-current-color'), mixed ? 'Mixed tier colors. Choosing a solid color applies it to every tier.' : color
      ? 'Selected: ' + color.name : 'Selected: Custom color ' + selectedColor);
    setText(document.getElementById('cake-filling-description'), fillingOptions.find(option => option.id === state.filling)?.description || '');
  }
  function showStatus(message, isError = false) {
    // Loading after context loss retains the sample until graphics are ready.
    if (isError || message === '3D preview ready.') {
      previewUnavailable = isError;
      renderFallback();
    }
    if (status) {
      status.textContent = previewUnavailable
        ? message + ' Showing a static blush sample. Your selections and sample price still update.' : message;
      status.className = previewUnavailable ? 'cake-builder__status-error' : 'visually-hidden';
    }
    viewport.setAttribute('aria-busy', String(message.startsWith('Loading')));
  }
  function renderFallback() {
    if (fallback) {
      fallback.hidden = !previewUnavailable;
      if (previewUnavailable) {
        fallback.src = 'images/cake-bases/preview-' + state.shape + '-'
          + (state.heightProfile === 'tall' ? 'tall' : state.tiers) + '.png';
        fallback.alt = 'Static sample rendering of a ' + state.shape + ', '
          + state.tiers + '-tier cake in blush. Color, weight and view are illustrative.';
      }
    }
    cake.hidden = previewUnavailable;
    if (cameraActions)
      cameraActions.hidden = previewUnavailable;
    const tip = document.getElementById('cake-drag-tip');
    if (tip)
      tip.hidden = previewUnavailable;
    viewport.classList.toggle('is-static', previewUnavailable);
    viewport.setAttribute('aria-label', previewUnavailable
      ? 'Static sample cake preview. Use the customization steps to change your selections.' : interactiveLabel);
  }
  function renderCake() {
    // The renderer reports loading/errors. A failed request does not corrupt design state.
    renderer?.update(state).catch(() => { });
    if (previewUnavailable)
      renderFallback();
  }
  function setText(element, value) {
    if (element && element.textContent !== value)
      element.textContent = value;
  }
  function renderSummary() {
    const weight = weightOptions.find(option => option.id === state.weight).name;
    setText(document.getElementById('cake-summary-shape'), shapeOptions.find(option => option.id === state.shape).name);
    setText(document.getElementById('cake-summary-tiers'), String(state.tiers));
    setText(document.getElementById('cake-summary-tier-unit'), state.tiers === 1 ? 'tier' : 'tiers');
    setText(document.getElementById('cake-summary-weight'), weight);
    setText(document.getElementById('cake-summary-filling'), fillingOptions.find(option => option.id === state.filling)?.name || 'Filling unavailable');
    const visibleColors = Array.from({ length: state.tiers }, (_, i) => normalizeHex(state.tierColors?.[i] || state.color));
    const sameColor = new Set(visibleColors).size === 1;
    setText(document.getElementById('cake-summary-color'), sameColor
      ? colorOptions.find(option => option.hex === visibleColors[0])?.name || 'Custom color'
      : 'Mixed tier colors');
    setText(document.getElementById('cake-summary-finish'), extras.frostings.find(o => o.id === state.frosting)?.name || 'Smooth');
  }
  function formatPrice(value) {
    return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 }).format(value);
  }
  function renderPrice() {
    if (!priceLabel)
      return;
    const price = getPrice();
    const info = getPriceInfo();
    const text = price === null ? (catalog ? 'Price on inquiry' : 'Sample pricing is not available yet.')
      : (info.kind === 'starting' ? 'Starting price: ' : 'Sample price: ') + formatPrice(price);
    setText(priceLabel, text);
  }
  function render() {
    renderCake();
    renderSummary();
    renderPrice();
    customUI?.render();
    renderControls();
  }
  function getState() { return copy(state); }
  function setState(nextState, options = {}) {
    const next = normalizeState(nextState);
    const changed = JSON.stringify(next) !== JSON.stringify(state);
    if (!changed)
      return getState();
    state = next;
    render();
    document.dispatchEvent(new CustomEvent('builder:change', {
      detail: { state: getState(), fromHistory: Boolean(options?.fromHistory) }
    }));
    return getState();
  }
  // One source: teammate data when supplied, otherwise the explicitly labeled demo.
  function getPrice() {
    const rows = getPriceBreakdown();
    if (rows.some(row => row.amount === null))
      return null;
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    return Number.isFinite(total) ? total : null;
  }
  // Both the estimate and the design sheet use these same validated line items.
  function getPriceBreakdown() {
    const prices = data.prices;
    const rows = [];
    const add = (label, unitPrice, quantity = 1) => {
      const amount = validPrice(unitPrice) ? unitPrice * quantity : null;
      rows.push({
        label, quantity, unitPrice: validPrice(unitPrice) ? unitPrice : null,
        amount: Number.isFinite(amount) ? amount : null
      });
    };
    if (catalog && state.edibility !== 'unspecified') {
      const format = (prices?.formats || []).find(item => item.tiers === state.tiers && item.profile === state.heightProfile);
      const known = state.tiers === 1 || state.edibility === 'bottom-only';
      add((state.heightProfile === 'tall' ? 'Tall' : 'Standard') + ' ' + state.tiers
        + (state.tiers === 1 ? '-tier base' : state.edibility === 'all-edible' ? '-tier all-edible base' : '-tier semi-edible base'), known ? format?.amount : null);
    }
    else {
      add('Base cake · ' + state.weight.replace('kg', ' kg'), catalog && state.tiers > 3 ? null : prices?.base?.[state.weight]);
      if (state.tiers > 1)
        add('Additional tiers', prices?.extraTier, state.tiers - 1);
    }
    if (state.shape === 'square')
      add('Square shape', prices?.square);
    const filling = fillingOptions.find(option => option.id === state.filling);
    add('Filling · ' + (filling?.name || 'Not selected'), filling?.extra);
    const finish = extras.frostings.find(option => option.id === state.frosting);
    if (finish)
      add('Finish · ' + finish.name, finish.extra);
    const pieces = new Map();
    for (const piece of state.decorations)
      pieces.set(piece.type, (pieces.get(piece.type) || 0) + 1);
    for (const [type, count] of pieces) {
      const option = Array.isArray(data.decorations)
        ? data.decorations.find(item => item && item.type === type) : null;
      add(option?.name || type, option?.price, count);
    }
    return rows;
  }
  function getPriceInfo() {
    const rows = getPriceBreakdown();
    const incomplete = rows.some(row => row.amount === null);
    const guide = catalog && state.edibility !== 'unspecified';
    const adjusted = guide && rows.slice(1).some(row => row.amount > 0);
    return {
      kind: incomplete ? 'inquiry' : guide && !adjusted ? 'starting' : 'sample',
      guideDate: guide ? data.prices?.guideDate || null : null,
      knownSubtotal: rows.reduce((sum, row) => sum + (row.amount || 0), 0),
      note: incomplete ? 'Some options need a studio quote.' : guide && !adjusted
        ? (data.prices?.guideDate || 'Studio') + ' starting-price guide. The studio confirms your final quote.'
        : guide ? 'Starting guide with sample add-ons. The studio confirms your final quote.'
          : 'Sample estimate. The studio confirms your final quote.'
    };
  }
  // Preserve any other features teammates may have registered on window.Builder.
  window.Builder = Object.assign(window.Builder || {}, { getState, setState, getPrice, getPriceBreakdown, getPriceInfo });
  Object.entries(controls).forEach(([key, control]) => {
    control?.addEventListener('change', () => {
      if (control.disabled)
        return;
      if (key === 'color' && customUI)
        customUI.chooseColor(control.value);
      else
        setState({ ...state, [key]: key === 'tiers' ? Number(control.value) : control.value });
    });
  });
  renderShapeOptions();
  fillSelect(controls.tiers, Array.from({ length: MAX_TIERS }, (_, i) => ({ value: String(i + 1), label: (i + 1) + (i ? ' tiers' : ' tier') })));
  renderWeightOptions();
  renderFillingOptions();
  renderColorOptions();
  setText(document.getElementById('cake-menu-status'), usingDemo
    ? 'Demo menu · Sample prices.'
    : catalog ? 'Studio reference · Guide and sample prices.' : 'Sample menu · Sample prices.');
  function showStep(index, moveFocus = true) {
    const total = root.querySelectorAll('[data-builder-panel]').length;
    currentStep = clamp(index, 0, total - 1);
    const panels = root.querySelectorAll('[data-builder-panel]');
    panels.forEach((panel, i) => { panel.hidden = i !== currentStep; });
    root.querySelectorAll('[data-builder-step]').forEach((button, i) => {
      if (i === currentStep)
        button.setAttribute('aria-current', 'step');
      else
        button.removeAttribute('aria-current');
    });
    const back = document.getElementById('cake-step-back');
    const next = document.getElementById('cake-step-next');
    if (back)
      back.hidden = currentStep === 0;
    if (next) {
      next.hidden = currentStep === total - 1;
      const labels = ['Filling', 'Finish', 'Decorations', 'Message', 'Review'];
      next.textContent = 'Next: ' + (labels[currentStep] || 'Review');
    }
    setText(document.getElementById('cake-step-progress'), `Step ${currentStep + 1} of ${total}`);
    const cartAction = document.getElementById('cake-cart-action');
    if (cartAction)
      cartAction.hidden = currentStep !== total - 1;
    if (moveFocus) {
      const heading = panels[currentStep]?.querySelector('h3');
      if (!window.BuilderWorkspace?.focusStep(heading))
        heading?.focus();
    }
  }
  root.querySelectorAll('[data-builder-step]').forEach((button, i) => {
    button.addEventListener('click', () => showStep(i));
  });
  const onClick = (id, callback) => {
    document.getElementById(id)?.addEventListener('click', callback);
  };
  const ROTATE_STEP = 10 * Math.PI / 180;
  onClick('cake-rotate-left', () => renderer?.rotateYaw(-ROTATE_STEP));
  onClick('cake-rotate-right', () => renderer?.rotateYaw(ROTATE_STEP));
  onClick('cake-tilt-up', () => renderer?.rotatePitch(-ROTATE_STEP));
  onClick('cake-tilt-down', () => renderer?.rotatePitch(ROTATE_STEP));
  onClick('cake-zoom-in', () => renderer?.adjustZoom(.08));
  onClick('cake-zoom-out', () => renderer?.adjustZoom(-.08));
  onClick('cake-reset-view', () => renderer?.resetView());
  onClick('cake-fit-view', () => renderer?.fitView());
  onClick('cake-step-back', () => showStep(currentStep - 1));
  onClick('cake-step-next', () => showStep(currentStep + 1));
  const viewControls = document.getElementById('cake-view-controls');
  viewControls?.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !viewControls.open)
      return;
    viewControls.open = false;
    viewControls.querySelector('summary').focus();
    event.preventDefault();
  });
  try {
    renderer = new window.CakeRenderer(cake, {
      autoFitStructure: Boolean(catalog),
      inputElement: viewport, frostings: extras.frostings, decorations: extras.decorations,
      onFrame: () => customUI?.positionHandles(),
      shape: state.shape, tiers: state.tiers, heightProfile: state.heightProfile, weight: state.weight, color: state.color, onStatus: showStatus
    });
    renderer.ready.catch(() => { });
  }
  catch (error) {
    showStatus(error.message, true);
  }
  customUI = window.BuilderCustomization?.mount({ getState, setState, getPrice, getPriceBreakdown, getPriceInfo, menu: { ...extras, shapes: shapeOptions, weights: weightOptions, fillings: fillingOptions, colors: colorOptions }, data, renderer, refreshControls: renderControls }) || null;
  window.Builder.snapshot = async (size = 240, options = {}) => {
    if (!renderer)
      throw Error('Snapshots need the live 3D preview.');
    await renderer.ready;
    await renderer.update(state);
    return renderer.snapshot(size, options);
  };
  // pagehide also fires for the back/forward cache; resume that page's renderer on return.
  window.addEventListener('pagehide', event => {
    if (!event.persisted)
      renderer?.dispose();
  });
  showStep(0, false);
  render();
})();
