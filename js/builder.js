/* Crazy Cake Lady — Builder state and page controls.
 * Retains the team's documented Builder API and builder:change event.
 * CakeRenderer owns WebGL and camera input; customization arbitrates object gestures.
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
  // The v1 record ceiling is shared by import, export and CartStore.
  // Isolated legacy hosts may omit the codec. Keep their transport bound.
  const MAX_DECORATIONS = window.BuilderDesignCodec?.TRANSPORT_PIECES ?? 200;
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
  // The canonical schema contains only plain records, arrays and primitives.
  // Copy snapshots without serializing on selection or round-tripping history values.
  const copy = value => Array.isArray(value) ? value.map(copy)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]))
      : value;
  // Committed data never contains selection, camera values or interaction drafts.
  // getState() keeps the legacy selectedId projection for existing consumers.
  let state = normalizeState(DEFAULT_STATE);
  let selectedId = state.selectedId;
  delete state.selectedId;
  const MAX_HISTORY = 50;
  let history = [{ design: copy(state), selectedId }], historyIndex = 0;
  let revision = 0, interactionSerial = 0, interaction = null, notifying = false;
  let priceCache = null;
  let renderer = null;
  let customUI = null, composer = null;
  // Session-only recipe membership travels with the existing history entry.
  // Never attach it to state, exported snapshots, piece IDs or private notes.
  const arrangementEdit = Symbol('arrangement');
  function arrangements() { return history[historyIndex].arrangements || []; }
  let currentStep = 0;
  let previewUnavailable = false;
  let showingPoster = false;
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
        image: item.image,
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
      const price = option.id === 'square' && validPrice(extra) && extra > 0 ? ' — +' + formatPrice(extra) : '';
      return { value: option.id, label: option.name + price };
    }));
  }
  function renderWeightOptions() {
    fillSelect(controls.weight, weightOptions.map(option => {
      const price = data.prices?.base?.[option.id];
      return {
        value: option.id, label: catalog ? option.name : option.name + ' — '
          + (validPrice(price) ? 'Base ' + formatPrice(price) : 'Custom quote')
      };
    }));
  }
  function renderFillingOptions() {
    fillSelect(controls.filling, fillingOptions.map(option => ({
      value: option.id,
      label: option.name + (option.extra > 0 ? ' — +' + formatPrice(option.extra) : '')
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
    setText(document.getElementById('cake-color-help'), colorOptions.length ? '' : 'Preset colors are unavailable.');
  }
  // Loading an older design replaces missing fields with defaults, not old values.
  function requireDesignCapacity(source) {
    const registry = window.DecorationCatalog;
    if (Array.isArray(source.decorations) && registry?.foliageCount?.(source.decorations) > registry?.foliageLimit)
      throw new RangeError('This design exceeds the greenery limit. No pieces were loaded.');
    if (Array.isArray(source.decorations) && source.decorations.length > MAX_DECORATIONS) {
      const error = new RangeError('This design exceeds the supported ' + MAX_DECORATIONS + '-piece limit. No pieces were loaded.');
      error.code = 'CAPACITY_EXCEEDED';
      throw error;
    }
  }
  function withGallerySize(source) {
    if (!window.GalleryCakes?.valid(source.inspiredBy)) return source;
    const {size} = window.GalleryCakes.get(source.inspiredBy.id);
    return Object.keys(size).every(key => size[key] === source[key]) ? source : {...source, ...size};
  }
  function normalizeState(input) {
    const source = input && typeof input === 'object' && !Array.isArray(input)
      ? withGallerySize(input) : {};
    requireDesignCapacity(source);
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
      source.decorations.forEach(item => {
        if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 80
          || ids.has(item.id) || typeof item.type !== 'string'
          || !/^[a-z\d_-]{1,40}$/i.test(item.type))
          return;
        const tier = catalog && Number.isInteger(item.tier) ? clamp(item.tier, 1, tiers) : null;
        const geometry = window.CakeGeometry;
        const stack = geometry.getStack(shape, specification.heightProfile);
        const targetTier = tier || tiers;
        const above = targetTier < tiers ? stack[targetTier + 1] : null;
        const definition = window.DecorationCatalog?.get(item.type);
        ids.add(item.id);
        if (definition) {
          decorations.push(window.CakeDecorationAssets.normalize(item, definition, tier, stack[targetTier], above));
          return;
        }
        // Keep the established anchor rules for built-in pieces.
        let x = clamp(Number.isFinite(item.x) ? item.x : 50, 5, 95);
        let y = clamp(Number.isFinite(item.y) ? item.y : 50, 5, 95);
        if (!above && shape === 'round') {
          // Preserve the existing spacing for pieces placed on the highest round tier.
          const dx = x - 50, dy = y - 50;
          const distance = Math.hypot(dx, dy);
          if (distance > 40) {
            x = 50 + dx * 40 / distance;
            y = 50 + dy * 40 / distance;
          }
        }
        [x, y] = geometry.decorationPercent(stack[targetTier], above, x, y);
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
      ...(window.GalleryCakes?.valid(source.inspiredBy) ? {inspiredBy:copy(source.inspiredBy)} : {}),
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
    setText(document.getElementById('cake-current-color'), mixed ? 'Mixed tier colors' : color?.name ||
      (selectedColor === catalog?.collectionPalette?.colors[0] ? 'Porcelain blue' : selectedColor));
    setText(document.getElementById('cake-filling-description'), fillingOptions.find(option => option.id === state.filling)?.description || '');
  }
  function showStatus(message, isError = false, phase) {
    const poster = phase === 'poster';
    const busy = poster || phase === 'pending';
    const partial = phase === 'partial';
    if (isError !== previewUnavailable || poster !== showingPoster) {
      previewUnavailable = isError;
      showingPoster = poster;
      renderFallback();
    }
    if (status) {
      status.textContent = isError
        ? message + ' This reference image does not show your design. You can still edit and save.'
        : poster ? 'Loading 3D cake… Reference image only.' : message;
      // Loading pieces have a separate live region with names and Retry.
      status.className = isError ? 'cake-builder__status-error'
        : poster || partial || message === 'Loading lettering…' ? 'cake-studio__preview-status' : 'visually-hidden';
    }
    const summary = document.getElementById('cake-current-summary');
    if (summary) summary.hidden = !(isError || partial);
    viewport.setAttribute('aria-busy', String(busy));
  }
  function renderFallback() {
    const sample = previewUnavailable || showingPoster;
    if (fallback) {
      fallback.hidden = !sample;
      if (sample) {
        const gallery = window.GalleryCakes?.get(state.inspiredBy?.id);
        fallback.src = gallery?.previewImage || 'images/cake-bases/preview-' + state.shape + '-'
          + (state.heightProfile === 'tall' ? 'tall' : state.tiers) + '.png';
        fallback.alt = gallery ? gallery.title + '. Original photo, without edits.' : 'Static rendering of a ' + state.shape + ', '
          + state.tiers + '-tier cake in blush. Reference only.';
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
      ? 'Static cake preview. Use the customization steps to change your selections.' : interactiveLabel);
  }
  let letteringTimer;
  function renderCake(design = state) {
    if (letteringTimer) window.clearTimeout(letteringTimer);
    if (interaction?.field === 'message' && window.setTimeout &&
        !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      letteringTimer = window.setTimeout(() => renderer?.update(design).catch(() => {}), 100);
      return;
    }
    // The renderer reports loading/errors. A failed request does not corrupt design state.
    renderer?.update(design).catch(() => { });
    if (previewUnavailable || showingPoster)
      renderFallback();
  }
  function setText(element, value) {
    if (element && element.textContent !== value)
      element.textContent = value;
  }
  // Keep separate live-region destinations for existing consumers, but only
  // one current action. Async completions can only replace their own message.
  let feedbackVersion = 0;
  function feedback(message, destination = 'cake-tools-status') {
    const version = ++feedbackVersion;
    for (const id of ['cake-tools-status', 'tools-status', 'cake-decoration-placement-status'])
      setText(document.getElementById(id), id === destination ? message : '');
    return text => { if (version === feedbackVersion) setText(document.getElementById(destination), text); };
  }
  window.BuilderFeedback = feedback;
  function renderSummary() {
    const weight = weightOptions.find(option => option.id === state.weight).name;
    const count = state.decorations.length;
    setText(document.getElementById('cake-summary-details'), count + (count === 1 ? ' decoration.' : ' decorations.')
      + (state.message ? ' Message reads “' + state.message + '”.' : ' No message.'));
    const gallery = window.GalleryCakes?.get(state.inspiredBy?.id);
    setText(document.getElementById('cake-summary-shape'), gallery?.shapeLabel || shapeOptions.find(option => option.id === state.shape).name);
    setText(document.getElementById('cake-summary-tiers'), String(state.tiers));
    setText(document.getElementById('cake-summary-tier-unit'), state.tiers === 1 ? 'tier' : 'tiers');
    setText(document.getElementById('cake-summary-weight'), weight);
    setText(document.getElementById('cake-summary-filling'), fillingOptions.find(option => option.id === state.filling)?.name || 'Filling unavailable');
    if (gallery) {
      setText(document.getElementById('cake-summary-color'), 'Gallery colors');
      setText(document.getElementById('cake-summary-finish'), gallery.title);
      setText(document.getElementById('cake-current-summary'), window.GalleryCakes.notes(state.inspiredBy).join(' · '));
      return;
    }
    const visibleColors = Array.from({ length: state.tiers }, (_, i) => normalizeHex(state.tierColors?.[i] || state.color));
    const sameColor = new Set(visibleColors).size === 1;
    setText(document.getElementById('cake-summary-color'), sameColor
      ? colorOptions.find(option => option.hex === visibleColors[0])?.name || 'Custom color'
      : 'Mixed tier colors');
    const finish = extras.frostings.find(o => o.id === state.frosting)?.name || 'Smooth';
    setText(document.getElementById('cake-summary-finish'), catalog?.finishName(finish) || finish);
    setText(document.getElementById('cake-current-summary'), [
      state.heightProfile === 'tall' ? 'Tall ' + state.shape : shapeOptions.find(o => o.id === state.shape).name,
      state.tiers + (state.tiers === 1 ? ' tier' : ' tiers'), weight, finish,
      sameColor ? visibleColors[0] : 'Mixed colors', count + (count === 1 ? ' piece' : ' pieces'),
      state.message ? 'With lettering' : 'No lettering'
    ].join(' · '));
  }
  const pesos = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  function formatPrice(value) { return pesos.format(value); }
  // A display projection only. The builder's price owner supplies both numbers.
  // No reference, including a fully itemized guide, establishes a payable price.
  function presentEstimate(prices, total, pricing) {
    const { kind, guideDate, knownSubtotal } = pricing;
    const reference = amount => amount === 0 ? 'Included' : validPrice(amount) ? formatPrice(amount) : 'Custom quote';
    const rows = prices.map((item, index) => ({
      label: item.label + (item.quantity > 1 ? ' × ' + item.quantity : ''),
      basis: item.amount > 0 ? (index === 0 && guideDate ? 'Starting guide' : 'Sample') : '',
      unit: reference(item.unitPrice), amount: reference(item.amount), pending: item.amount === null
    }));
    const pending = rows.filter(row => row.pending).map(row => row.label);
    const certainty = total > 0 ? 'reference' : knownSubtotal > 0 ? 'partial' : 'unestimated';
    const heading = certainty === 'partial' ? 'Priced items so far'
      : certainty === 'unestimated' ? 'Price to be confirmed'
      : kind === 'starting' ? 'Starting-price guide' : 'Sample estimate';
    const amount = certainty === 'unestimated' ? 'Custom quote' : formatPrice(total ?? knownSubtotal);
    const samples = prices.some((row, i) => row.amount > 0 && (i > 0 || !guideDate));
    const source = guideDate ? guideDate + ' guide' + (samples ? ' + samples' : '')
      : samples ? 'Based on sample prices' : '';
    const basis = !source ? 'The cake designer reviews your design before pricing it.'
      : rows[0]?.pending ? source + ' · base needs a quote'
      : pending.length ? source + ' · quote needed' : source;
    const summary = certainty === 'unestimated' ? heading : heading + ' · ' + amount;
    return { kind, guideDate, certainty, heading, amount, basis, summary, rows, pending };
  }
  function getEstimate() { return presentEstimate(pricingRows(), getPrice(), getPriceInfo()); }
  let lastPrice, chipTimer;
  function renderPrice() {
    if (!priceLabel) return;
    // An all-edible stack may have priced extras but no base to quote.
    const value = pricingRows()[0].amount === null ? null : getPrice() ?? getPriceInfo().knownSubtotal;
    setText(document.getElementById('cake-price-heading'), value === null ? '' : 'From');
    const quote = document.getElementById('cake-quote');
    if (quote) quote.hidden = value === null || getPrice() !== null;
    const previous = lastPrice;
    lastPrice = value;
    const chip = document.getElementById('cake-price-change');
    if (previous === value) return;
    window.BuilderMotion?.cancelPrice();
    priceLabel.removeAttribute('aria-busy');
    if (chipTimer) clearTimeout(chipTimer);
    if (chip) chip.hidden = true;
    if (value === null) {
      setText(priceLabel, 'Ask us');
      return;
    }
    if (!chip || previous == null || !window.BuilderMotion?.price || !window.setTimeout ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setText(priceLabel, formatPrice(value));
      return;
    }
    chip.textContent = (value > previous ? '+' : '−') + formatPrice(Math.abs(value - previous));
    chip.hidden = false;
    chipTimer = setTimeout(() => { chip.hidden = true; }, 1500);
    const start = performance.now();
    priceLabel.setAttribute('aria-busy', 'true');
    function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 300));
      setText(priceLabel, formatPrice(Math.round(value + (previous - value) * (1 - t) ** 3)));
      if (t >= 1) priceLabel.removeAttribute('aria-busy');
      return t < 1;
    }
    window.BuilderMotion.price(tick);
  }
  const visualFields = ['inspiredBy', 'flavor', 'filling', 'ganache', 'shape', 'tiers', 'heightProfile', 'weight', 'color', 'tierColors',
    'frosting', 'decorations', 'message', 'messageStyle', 'messageLettering', 'messageColor'];
  const priceFields = ['shape', 'tiers', 'heightProfile', 'edibility', 'weight', 'filling', 'frosting'];
  const transformFields = new Set(['x', 'y', 'u', 'v', 'tier', 'surface', 'scale', 'rotation', 'tilt', 'variant', 'tint']);
  function same(a, b) {
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(key =>
      Object.prototype.hasOwnProperty.call(b, key) && same(a[key], b[key]));
  }
  function writable() {
    if (notifying) throw Error('Schedule Builder edits after the current change notification.');
  }
  function emit(type, detail) {
    notifying = true;
    try { document.dispatchEvent(new CustomEvent(type, { detail })); }
    finally { notifying = false; }
  }
  function pricePieces(design) {
    return design.decorations.map(piece => [piece.type, piece.variant || ''].join('/')).sort();
  }
  function describeChange(before, after, previousId, nextId) {
    const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(key => !same(before[key], after[key]));
    const previous = new Map(before.decorations.map(piece => [piece.id, piece]));
    const current = new Map(after.decorations.map(piece => [piece.id, piece]));
    const decorationIds = [...new Set([...previous.keys(), ...current.keys()])]
      .filter(id => !same(previous.get(id), current.get(id)));
    return {
      fields, decorationIds,
      addedIds: [...current.keys()].filter(id => !previous.has(id)),
      removedIds: [...previous.keys()].filter(id => !current.has(id)),
      structural: fields.some(key => ['shape', 'tiers', 'heightProfile'].includes(key)),
      selectionChanged: previousId !== nextId, previousSelectedId: previousId,
      priceChanged: fields.some(key => priceFields.includes(key)) ||
        (fields.includes('decorations') && !same(pricePieces(before), pricePieces(after)))
    };
  }
  function presentation() { return { ...(interaction?.preview || state), selectedId }; }
  function renderTransformPreview(view, changes) {
    if (interaction?.previewMode !== 'transform' || !renderer?.previewDecoration || !renderer.clearDecorationPreview
      || changes.fields.some(key => key !== 'decorations')) return false;
    const pieces = changes.decorationIds.map(id => view.decorations.find(piece => piece.id === id));
    const ready = pieces.every(piece => {
      const original = state.decorations.find(item => item.id === piece?.id);
      return original && piece.variant === original.variant && piece.tint === original.tint;
    });
    if (ready && pieces.every(piece => renderer.previewDecoration(piece.id, { ...piece, tier: piece.tier ?? null }))) return true;
    // A geometry/tint change or unloaded mesh needs the existing full path for
    // the rest of this transaction; never mix a draft base with render-only poses.
    interaction.previewMode = 'full';
    renderer.clearDecorationPreview();
    return false;
  }
  function render(changes = null, preview = false) {
    const view = presentation();
    if (!changes || changes.fields.some(key => visualFields.includes(key))) {
      if (!(preview && renderTransformPreview(view, changes))) renderCake(view);
    }
    if (!preview && (!changes || changes.fields.some(key => key !== 'notes'))) renderSummary();
    if (!preview && (!changes || changes.priceChanged)) renderPrice();
    customUI?.render(changes, view, { preview });
    if (!changes || changes.fields.some(key => ['shape', 'tiers', 'weight', 'filling', 'color', 'tierColors'].includes(key)))
      renderControls();
  }
  function getState() { return { ...copy(state), selectedId }; }
  function getCommittedState() { return copy(state); }
  function getPresentationState() { return copy(presentation()); }
  function getRevision() { return revision; }
  function getLimits() { return { decorations: MAX_DECORATIONS, historyStates: MAX_HISTORY, tiers: MAX_TIERS }; }
  function getHistoryStatus() {
    return { undo: historyIndex, redo: history.length - historyIndex - 1, limit: MAX_HISTORY,
      canUndo: Boolean(interaction) || historyIndex > 0,
      canRedo: Boolean(interaction) || historyIndex < history.length - 1 };
  }
  function isDesignTransactionActive() {
    return Boolean(interaction || customUI?.hasTextDraft?.());
  }
  function getInteraction() {
    return interaction ? { token: interaction.token, ids: [...interaction.ids], label: interaction.label,
      ...(interaction.mode ? { mode: interaction.mode } : {}),
      revision: interaction.revision, field: interaction.field || null, valid: !interaction.reason, reason: interaction.reason || null } : null;
  }
  function validSelection(id, design = state) { return design.decorations.some(piece => piece.id === id) ? id : null; }
  function publish(changes, options = {}) {
    emit('builder:change', { state: getState(), fromHistory: Boolean(options.fromHistory),
      designChanged: changes.fields.length > 0, kind: changes.fields.length ? 'design' : 'selection',
      revision, label: options.label || 'Edit design', changes });
  }
  function selectDecoration(id, options = {}) {
    writable();
    const nextId = validSelection(id);
    if (nextId === selectedId) return getState();
    if (interaction) cancelInteraction(interaction.token, 'selection');
    const changes = describeChange(state, state, selectedId, nextId);
    selectedId = nextId;
    feedback('');
    render(changes);
    publish(changes, options);
    return getState();
  }
  // Called with already-normalized, private data. History restoration deliberately
  // bypasses normalization and the placement search so exact transforms survive.
  let lastTap;
  function commitDesign(next, nextId, options = {}, restoring = false) {
    nextId = validSelection(nextId, next);
    const changes = describeChange(state, next, selectedId, nextId);
    if (!changes.fields.length) {
      if (options[arrangementEdit] === null) {
        history[historyIndex].arrangements = [];
        composer?.refresh();
      }
      return selectDecoration(nextId, options);
    }
    const previous = { design: state, selectedId, revision, priceCache };
    state = next; selectedId = nextId; revision++;
    if (changes.priceChanged) priceCache = null;
    try { render(changes); }
    catch (error) {
      state = previous.design;
      selectedId = previous.selectedId;
      revision = previous.revision;
      priceCache = previous.priceCache;
      try { render(); } catch (_) { /* Keep the original synchronous failure. */ }
      throw error;
    }
    feedback('');
    for (const id of ['cake-share-result', 'cake-share-json', 'cake-cart-link']) {
      const element = document.getElementById(id);
      if (element) element.hidden = true;
    }
    if (!restoring) {
      history[historyIndex].selectedId = previous.selectedId;
      if (options.fromHistory) {
        // Legacy external restores establish the current history head, not a new edit.
        history = history.slice(0, historyIndex + 1);
        history[historyIndex] = { design: copy(next), selectedId: nextId };
      } else {
        history = history.slice(0, historyIndex + 1);
        const edit = options[arrangementEdit];
        const retained = edit === null || changes.structural ? [] : arrangements().filter(group =>
          !group.ids.some(id => changes.decorationIds.includes(id) || edit?.replace.includes(id)));
        if (edit?.ids.length) retained.push({ ids:edit.ids, recipe:edit.recipe });
        // Coalesce only adjacent taps in this browser session. History entries
        // still hold complete designs and no timing data enters the codec.
        const now = Date.now();
        const merge = options.tile && lastTap?.type === options.tile &&
          lastTap.revision === previous.revision && now - lastTap.time < 600;
        const entry = { design: copy(next), selectedId: nextId, arrangements: retained };
        if (merge) history[historyIndex] = entry;
        else history.push(entry);
        lastTap = options.tile ? { type:options.tile, revision, time:now } : null;
        if (history.length > MAX_HISTORY) history.shift();
        historyIndex = history.length - 1;
      }
    }
    publish(changes, options);
    return getState();
  }
  function setState(nextState, options = {}) {
    writable();
    const source = nextState && typeof nextState === 'object' && !Array.isArray(nextState) ? nextState : {};
    requireDesignCapacity(source);
    if (interaction) cancelInteraction(interaction.token, 'state-replaced');
    const { selectedId: nextId, ...design } = source;
    // The common legacy selection path must not normalize or serialize every piece.
    if (same(design, state)) return selectDecoration(nextId, options);
    const next = normalizeState(source);
    const normalizedId = next.selectedId;
    delete next.selectedId;
    if (['shape', 'tiers', 'heightProfile'].every(key => next[key] === state[key])) {
      const previous = new Map(state.decorations.map(piece => [piece.id, piece]));
      const supplied = new Map((Array.isArray(source.decorations) ? source.decorations : []).filter(Boolean).map(piece => [piece.id, piece]));
      next.decorations = next.decorations.map(piece => same(previous.get(piece.id), supplied.get(piece.id))
        ? previous.get(piece.id) : piece);
    }
    return commitDesign(next, normalizedId, options);
  }
  function correctMessage() {
    writable();
    if (interaction) return { ok: false, reason: 'busy' };
    const proposal = window.DecorationPlacement.clearMessage(state, extras.decorations);
    if (!proposal.decorations) return { ok: false, reason: proposal.reason };
    commitDesign({ ...state, decorations: proposal.decorations }, selectedId, { label: 'Clear message area' });
    return { ok: true };
  }
  function switchToCustomCake() {
    if (!state.inspiredBy) return;
    const {shape, tiers, heightProfile, weight, edibility} = DEFAULT_STATE;
    const {inspiredBy, ...custom} = getState();
    setState({...custom, shape, tiers, heightProfile, weight, edibility}, {label:'Switch to a custom cake'});
  }
  // Only interactive sizing uses this preflight. Import and history restore
  // exact coordinates, including older arrangements with overlapping pieces.
  function changeStructure(patch) {
    writable();
    if (state.inspiredBy) return;
    // Validate the authored anchors. Legacy normalization would clamp a
    // removed tier or project a covered piece onto the new exposed ledge.
    const { shape, tiers, heightProfile } = normalizeState({ ...state, ...patch, decorations: [] });
    const next = { ...state, shape, tiers, ...(catalog ? { heightProfile } : {}) };
    if (next.decorations.length && window.DecorationPlacement?.validateAll) {
      const result = window.DecorationPlacement.validateAll(next, extras.decorations, true);
      if (!result.ok) {
        renderControls();
        customUI?.render();
        const piece = next.decorations.find(item => item.id === result.id);
        const name = window.DecorationCatalog?.get(piece?.type)?.name || 'A decoration';
        const problem = result.reason === 'tier' ? ' is on tier ' + piece.tier : ' won’t fit this size';
        feedback(name + problem + '. Move it in Decorate first. Your cake is unchanged.');
        return;
      }
    }

    if (interaction) cancelInteraction(interaction.token, 'state-replaced');
    commitDesign(next, selectedId, { label: 'Change cake size' });

  }
  function normalizeDesign(input) { return copy(normalizeState(input)); }
  function applyDesign(document, options = {}) {
    writable();
    if (!window.BuilderDesignCodec) throw Error('The design codec is not installed.');
    if ((interaction && !interaction.mode) || customUI?.hasTextDraft?.()) {
      const error = Error('Finish or cancel the current edit before restoring a design.');
      error.code = 'ACTIVE_EDIT';
      throw error;
    }
    const { selectedId: restoredSelection, ...design } = window.BuilderDesignCodec.toState(document, { capacity: MAX_DECORATIONS });
    if (interaction) cancelInteraction(interaction.token, 'restore');
    // Old reference cards could have unrelated sizing. Only those need the
    // existing size conversion. Canonical designs retain exact coordinates.
    const sized = withGallerySize(design);
    if (sized !== design) return setState(sized, {...options, [arrangementEdit]: null, label: options.label || 'Restore Gallery cake'});
    return commitDesign(design, restoredSelection, { ...options, [arrangementEdit]: null, label: options.label || 'Restore design' });
  }
  function undo() {
    lastTap = null;
    writable();
    if (interaction) { cancelInteraction(interaction.token, 'undo'); return true; }
    if (!historyIndex) return false;
    const entry = history[--historyIndex];
    try { commitDesign(copy(entry.design), entry.selectedId, { fromHistory: true, label: 'Undo' }, true); }
    catch (error) { historyIndex++; throw error; }
    return true;
  }
  function redo() {
    lastTap = null;
    writable();
    if (interaction) { cancelInteraction(interaction.token, 'redo'); return true; }
    if (historyIndex >= history.length - 1) return false;
    const entry = history[++historyIndex];
    try { commitDesign(copy(entry.design), entry.selectedId, { fromHistory: true, label: 'Redo' }, true); }
    catch (error) { historyIndex--; throw error; }
    return true;
  }
  function beginInteraction(options = {}) {
    writable();
    if (!options || typeof options !== 'object' || Array.isArray(options)) return null;
    const { field = null, ids = field ? [] : selectedId ? [selectedId] : [],
      label = field ? 'Edit ' + field : 'Transform decoration' } = options;
    if (!Array.isArray(ids) || (field ? !['message', 'notes'].includes(field) || ids.length : !ids.length)
      || new Set(ids).size !== ids.length || ids.some(id => !validSelection(id))) return null;
    return startInteraction({ ids, label, field, previewMode: options.previewMode });
  }
  function startInteraction({ ids = [], label, field = null, mode = null, previewMode }) {
    writable();
    if (interaction?.mode) cancelInteraction(interaction.token, 'superseded');
    if (interaction) return null;
    interaction = { token: 'interaction-' + (++interactionSerial), ids: [...ids], mode,
      label: String(label).slice(0, 80), field, revision, preview: state, reason: mode ? 'pending' : null,
      previewMode: !field && previewMode === 'transform' ? 'transform' : 'full' };
    emit('builder:interaction', { phase: 'begin', ...getInteraction() });
    return interaction.token;
  }
  // A proposal supplies the complete ordered list. Surviving IDs are explicit.
  // New pieces omit id. Allocation is local to this sample, even on failure.
  function beginDecorationProposal(expectedRevision) {
    if (expectedRevision !== revision || !window.BuilderDesignCodec || !window.DecorationPlacement?.validateAll) return null;
    return startInteraction({ mode: 'proposal', label: 'Edit decorations' });
  }
  function proposalIds(count) {
    const reserved = new Set(state.decorations.map(piece => piece.id));
    let serial = 0;
    return Array.from({ length: count }, () => {
      let id;
      do { id = 'proposal-' + (++serial); } while (reserved.has(id));
      return id;
    });
  }
  // A reviewed layout owns its token through session validation. Other callers
  // may cancel it, but cannot substitute a preview or bypass the session's Apply.
  const layoutPort = Object.freeze({
    begin(baseRevision) {
      const token = beginDecorationProposal(baseRevision);
      if (token) interaction.owner = layoutPort;
      return token;
    },
    reserve(token, count) {
      if (interaction?.owner !== layoutPort || interaction.token !== token || !Number.isInteger(count) ||
        count < 1 || count + state.decorations.length > MAX_DECORATIONS) return [];
      return proposalIds(count);
    },
    preview: (token, pieces) => previewDecorationProposal(token, pieces, layoutPort),
    clear(token) {
      writable();
      if (interaction?.owner !== layoutPort || interaction.token !== token) return { ok: false };
      showDraft(interaction, state, 'invalid');
      return { ok: true };
    },
    arrangements: () => copy(arrangements()),
    applyRecipe(token, recipe, replace, tile) {
      if (interaction?.owner !== layoutPort || interaction.token !== token || interaction.reason ||
          (replace.length && !same(state.decorations.map(p => p.id), replace) && !arrangements().some(group => same(group.ids, replace)))) return { ok:false };
      const fixed = state.decorations.filter(p => !replace.includes(p.id));
      const ids = new Set(fixed.map(p => p.id));
      const preview = interaction.preview;
      if (!same(fixed, preview.decorations.filter(p => ids.has(p.id))) ||
          !window.DecorationPlacement.readingCheck(preview, extras.decorations).ok) return { ok:false };
      // A private preview can only record a recipe matching every member.
      const pending = preview.decorations.filter(p => !ids.has(p.id));
      const recipes = window.DecorationRecipes;
      const requested = recipes.create(extras.decorations).resolve(state, recipe, replace);
      if (!requested.ok || !same(requested.items.map(t => recipes.key(t.piece)).sort(),
          pending.map(recipes.key).sort())) return { ok:false, reason:'recipe' };
      const members = pending.map(p => p.id);
      interaction[arrangementEdit] = copy({ recipe, replace, ids:members });
      interaction.label = 'Arrange decorations';
      interaction.tile = tile;
      return commitInteraction(token, layoutPort);
    },
    commit: token => commitInteraction(token, layoutPort)
  });
  function validateProposal(pieces, allocate) {
    if (!Array.isArray(pieces)) return { ok: false, reason: 'invalid' };
    if (pieces.length > MAX_DECORATIONS) return { ok: false, reason: 'capacity' };
    try {
      const decorations = window.CCLDesignJSON.clone(pieces);
      if (allocate) {
        const existing = state.decorations;
        const fresh = proposalIds(decorations.length);
        let last = -1, serial = 0;
        for (const piece of decorations) {
          if (Object.hasOwn(piece, 'id')) {
            const index = existing.findIndex(original => original.id === piece.id && original.type === piece.type);
            if (index <= last) return { ok: false, reason: 'identity' };
            last = index;
          } else {
            piece.id = fresh[serial++];
          }
        }
      }
      const checked = window.BuilderDesignCodec.capture({ ...state, decorations });
      const design = { ...state, decorations: checked.design.decorations };
      const result = window.DecorationPlacement.validateAll(design, extras.decorations);
      return result.ok ? { ok: true, design } : { ok: false, reason: result.reason, detail: result.detail };
    } catch (_) { return { ok: false, reason: 'invalid' }; }
  }
  function showDraft(current, draft, reason = null) {
    const changes = describeChange(current.preview, draft, selectedId, selectedId);
    current.reason = reason;
    current.preview = draft;
    if (changes.fields.length) {
      try { render(changes, true); }
      catch (error) {
        cancelInteraction(current.token, 'render-failed');
        throw error;
      }
      emit('builder:preview', { token: current.token, revision, changes });
    }
    return reason ? { ok: false, reason } : { ok: true, changed: Boolean(changes.fields.length) };
  }
  function previewDecorationProposal(token, pieces, owner) {
    writable();
    const current = interaction;
    if (current?.mode !== 'proposal' || current.token !== token) return { ok: false, reason: 'expired' };
    if (current.owner && current.owner !== owner) return { ok: false, reason: 'session' };
    if (current.revision !== revision) return showDraft(current, state, 'stale');
    const result = validateProposal(pieces, true);
    return result.ok ? showDraft(current, result.design) : showDraft(current, state, result.reason || 'invalid');
  }
  function withoutTint(piece) { const { tint, ...pose } = piece; return pose; }
  function validateDraft(draft, ids) {
    const originals = new Map(state.decorations.map(piece => [piece.id, piece]));
    const accepted = new Map();
    for (const id of ids) {
      const piece = draft.decorations.find(item => item.id === id), original = originals.get(id);
      if (same(withoutTint(original), withoutTint(piece))) {
        // Existing intersecting legacy layouts may still be recolored or cancelled.
        accepted.set(id, piece);
        continue;
      }
      const result = window.DecorationPlacement?.validate(draft, piece, { exceptId: id, options: extras.decorations, allowCoverage: true });
      if (!result?.piece) return { ok: false, reason: result?.reason || 'unavailable', detail: result?.detail };
      accepted.set(id, result.piece);
    }
    return { ok: true, design: { ...draft, decorations: draft.decorations.map(piece => accepted.get(piece.id) || piece) } };
  }
  // A ray can miss every supported surface without producing a pose. Mark that
  // sample invalid so an external commit cannot accept an older valid preview.
  function invalidateInteraction(token, reason = 'surface') {
    writable();
    if (!interaction || interaction.token !== token) return false;
    interaction.reason = ['surface', 'occupied', 'unsupported', 'unavailable'].includes(reason) ? reason : 'invalid';
    return true;
  }
  function previewInteraction(token, updates) {
    writable();
    const current = interaction;
    if (!current || token !== current.token) return { ok: false, reason: 'expired' };
    const reject = reason => { current.reason = reason; return { ok: false, reason }; };
    if (current.revision !== revision) return reject('stale');
    if (current.field || !Array.isArray(updates) || !updates.length || updates.length > current.ids.length) return reject('invalid');
    const changes = new Map();
    for (const patch of updates) {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch) || !current.ids.includes(patch.id) || changes.has(patch.id))
        return reject('invalid');
      const piece = current.preview.decorations.find(item => item.id === patch.id);
      for (const [key, value] of Object.entries(patch)) {
        if (key === 'id') continue;
        if (!transformFields.has(key)) return reject('invalid');
        if (['x', 'y', 'u', 'v', 'scale', 'rotation', 'tilt'].includes(key) && !Number.isFinite(value)) return reject('invalid');
        if (key === 'tier' && value != null && (!Number.isInteger(value) || value < 1 || value > state.tiers)) return reject('invalid');
        if (key === 'surface' && !['top', 'side'].includes(value)) return reject('unsupported');
        if (key === 'tint' && value != null && (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value))) return reject('invalid');
      }
      const candidate = { ...piece, ...patch };
      const definition = window.DecorationCatalog?.get(candidate.type);
      if ('variant' in patch && (!definition || !Object.hasOwn(definition.variants, patch.variant))) return reject('unsupported');
      const variant = definition && window.DecorationCatalog.variant(definition, candidate.variant);
      if (('rotation' in patch && (!Number.isInteger(patch.rotation) || patch.rotation < 0 || patch.rotation >= 360)) ||
        ('tilt' in patch && (!variant || !Number.isInteger(patch.tilt) || Math.abs(patch.tilt) > variant.behavior.manualTiltDegrees)))
        return reject('orientation');
      if ('scale' in patch && (!variant || patch.scale < variant.placement.suggestedScaleRange[0] ||
        patch.scale > variant.placement.suggestedScaleRange[1])) return reject('invalid');
      if ('tint' in patch) {
        if (patch.tint && !variant?.tintMaterial) return reject('unsupported');
        if (patch.tint) candidate.tint = patch.tint.toUpperCase(); else delete candidate.tint;
      }
      if (candidate.tier == null) delete candidate.tier;
      changes.set(piece.id, candidate);
    }
    const draft = { ...current.preview, decorations: current.preview.decorations.map(piece => changes.get(piece.id) || piece) };
    const validated = validateDraft(draft, current.ids);
    if (!validated.ok) return { ...reject(validated.reason), detail: validated.detail };
    current.reason = null;
    const change = describeChange(current.preview, validated.design, selectedId, selectedId);
    if (!change.fields.length) return { ok: true, changed: false };
    current.preview = validated.design;
    render(change, true);
    // No full design snapshot or committed notification for a pointer/input sample.
    emit('builder:preview', { token, revision, changes: change });
    return { ok: true, changed: true };
  }
  // Text uses the same transaction/history boundary; no new persisted fields.
  function previewTextInteraction(token, value) {
    writable();
    const current = interaction;
    if (!current || current.token !== token) return { ok: false, reason: 'expired' };
    if (!current.field || typeof value !== 'string') { current.reason = 'invalid'; return { ok: false, reason: 'invalid' }; }
    if (current.revision !== revision) return { ok: false, reason: 'stale' };
    const limit = current.field === 'message' ? 30 : 300;
    if (value.length > limit) return showDraft(current, state, 'too-long');
    // Count UTF-16 units exactly as v1 does. A paired surrogate is valid with /u.
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ud800-\udfff]/u.test(value)
      || (current.field === 'message' && /[\t\r\n\u2028\u2029]/.test(value)))
      return showDraft(current, state, 'unsupported-text');
    return showDraft(current, { ...state, [current.field]: value });
  }
  function cancelInteraction(token, reason = 'cancelled') {
    writable();
    if (!interaction || interaction.token !== token) return false;
    const previous = interaction;
    interaction = null;
    renderer?.clearDecorationPreview?.();
    const changes = describeChange(previous.preview, state, selectedId, selectedId);
    changes.interactionClosed = true;
    if (!previous.mode) changes.decorationIds = [...previous.ids];
    try { render(changes, true); }
    finally { emit('builder:interaction', { phase: 'cancel', token, ids: [...previous.ids], reason, revision }); }
    return true;
  }
  function commitInteraction(token, owner) {
    writable();
    if (!interaction || interaction.token !== token) return { ok: false, reason: 'expired' };
    const current = interaction;
    if (current.owner && current.owner !== owner) return { ok: false, reason: 'session' };
    if (current.reason) return { ok: false, reason: current.reason };
    if (current.revision !== revision) return { ok: false, reason: 'stale' };
    if (current.mode === 'proposal') {
      const result = validateProposal(current.preview.decorations, false);
      if (!result.ok) return showDraft(current, state, result.reason || 'invalid');
      return finishInteraction(current, result.design, selectedId);
    }
    const validated = validateDraft(current.preview, current.ids);
    if (!validated.ok) { current.reason = validated.reason; return validated; }
    return finishInteraction(current, current.preview, selectedId);
  }
  function finishInteraction(current, design, nextId) {
    const { token } = current;
    const changed = !same(state, design);
    interaction = null;
    try {
      if (changed) commitDesign(design, nextId, { label: current.label, tile: current.tile, [arrangementEdit]: current[arrangementEdit] });
      else {
        renderer?.clearDecorationPreview?.();
        render({ ...describeChange(state, state, selectedId, selectedId), interactionClosed: true }, true);
      }
    } catch (error) {
      emit('builder:interaction', { phase: 'cancel', token, ids: [...current.ids], reason: 'render-failed', revision });
      throw error;
    }
    emit('builder:interaction', { phase: changed ? 'commit' : 'no-op', token, ids: [...current.ids], revision });
    return { ok: true, changed, revision };
  }
  // One source: teammate data when supplied, otherwise the explicitly labeled demo.
  function getPrice() {
    const rows = pricingRows();
    if (rows.some(row => row.amount === null))
      return null;
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    return Number.isFinite(total) ? total : null;
  }
  // Both the estimate and the design sheet use these same validated line items.
  function calculatePriceBreakdown() {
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
    const registry = window.DecorationCatalog;
    const decorationOptions = Array.isArray(data.decorations) ? data.decorations : [];
    for (const piece of state.decorations) {
      const definition = registry?.get(piece.type);
      const variant = definition && registry.variant(definition, piece.variant);
      const option = decorationOptions.find(item => item?.type === (definition ? variant.priceSource : piece.type));
      const label = definition ? registry.describe(definition, piece.variant) : option?.name || piece.type;
      const key = JSON.stringify([piece.type, variant?.id]);
      const existing = pieces.get(key);
      if (existing) existing.count++;
      else pieces.set(key, { label, price: variant?.included ? 0 : option?.price, count: 1 });
    }
    for (const { label, price, count } of pieces.values())
      add(label, price, count);
    return rows;
  }
  function pricingRows() {
    if (!priceCache) priceCache = calculatePriceBreakdown();
    return priceCache;
  }
  function getPriceBreakdown() { return pricingRows().map(row => ({ ...row })); }
  function getPriceInfo() {
    const rows = pricingRows();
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
  window.Builder = Object.assign(window.Builder || {}, { getState, setState, getPrice, getPriceBreakdown, getPriceInfo, presentEstimate,
    getCommittedState, getPresentationState, getRevision, getLimits, getHistoryStatus, isDesignTransactionActive,
    beginDecorationProposal, previewDecorationProposal,
    normalizeDesign, applyDesign, switchToCustomCake, changeStructure, correctMessage, getStep: () => currentStep, getDesignCapacity: () => MAX_DECORATIONS,
    selectDecoration, undo, redo, beginInteraction, previewInteraction, invalidateInteraction, previewTextInteraction, commitInteraction, cancelInteraction, getInteraction });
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
  // Keep the legacy Review id and route old Message actions into Personalize.
  const stepIds = [0, 1, 2, 3, 5];
  let reviewEdit = false;
  function showStep(index, moveFocus = true) {
    if (interaction) cancelInteraction(interaction.token, 'step-changed');
    const wasMessage = index === 4;
    const returning = reviewEdit && index === 5;
    reviewEdit = Boolean(root.querySelector?.('.cake-studio__edit[data-return]'));
    index = index === 4 ? 3 : clamp(index, 0, 5);
    const active = stepIds.indexOf(index);
    if (currentStep !== index) feedback('');
    currentStep = index;
    const panels = root.querySelectorAll('[data-builder-panel]');
    panels.forEach((panel, i) => { panel.hidden = i !== active; });
    customUI?.setStep(currentStep, panels[active]);
    composer?.step(currentStep, wasMessage);
    renderer?.setStep?.(currentStep);
    root.querySelectorAll('[data-builder-step]').forEach((button, i) => {
      if (i === active) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    const back = document.getElementById('cake-step-back');
    const next = document.getElementById('cake-step-next');
    if (back)
      back.hidden = currentStep === 0 && !reviewEdit;
    if (next) { next.hidden = currentStep === 5; setText(next, 'Next'); }
    setText(document.getElementById('cake-step-progress'), `Step ${active + 1} of ${stepIds.length}`);
    const cartAction = document.getElementById('cake-cart-action');
    if (cartAction)
      cartAction.hidden = currentStep !== 5;
    if (moveFocus) {
      const heading = document.getElementById(panels[active]?.getAttribute?.('aria-labelledby')) || panels[active]?.querySelector('h3');
      if (!window.BuilderWorkspace?.focusStep(heading))
        heading?.focus();
      if (returning) root.dispatchEvent?.(new Event('builder:return-review'));
    }
  }
  root.querySelectorAll('[data-builder-step]').forEach((button, i) => {
    button.addEventListener('click', () => showStep(stepIds[i]));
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
  onClick('cake-fit-view', () => renderer?.resetView());
  onClick('cake-reset-view', () => renderer?.fitView());
  const preset = pitch => {
    if (!renderer) return;
    const view = renderer.getView();
    renderer.rotateYaw(-view.yaw);
    renderer.rotatePitch(pitch - view.pitch);
    viewControls.open = false;
    viewControls.querySelector('summary').focus();
  };
  onClick('cake-front-view', () => preset(.08));
  onClick('cake-top-view', () => preset(Math.PI / 2));
  onClick('cake-step-back', () => showStep(reviewEdit ? 5 : currentStep === 5 ? 3 : currentStep - 1));
  onClick('cake-step-next', () => showStep(currentStep === 3 ? 5 : currentStep + 1));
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
      onZoomLimits: ({ min, max }) => {
        for (const [id, disabled] of [['cake-zoom-out', min], ['cake-zoom-in', max]]) {
          const button = document.getElementById(id);
          if (!button) continue;
          button.disabled = disabled;
          button.setAttribute('aria-disabled', String(disabled));
        }
      },
      onFrame: () => customUI?.positionHandles(),
      onDecorationStatus: value => customUI?.showAssetStatus(value),
      shape: state.shape, tiers: state.tiers, heightProfile: state.heightProfile, weight: state.weight, color: state.color, onStatus: showStatus
    });
    renderer.ready.catch(() => { });
  }
  catch (error) {
    showStatus(error.message, true);
  }
  customUI = window.BuilderCustomization?.mount({ sizeLevel: () => composer?.level(), choosePiece: (...args) => composer?.choose(...args), getState, setState, getPrice, getPriceBreakdown, getPriceInfo, getEstimate,
    getCommittedState, getPresentationState, getRevision, getLimits, getInteraction, selectDecoration,
    beginInteraction, previewInteraction, invalidateInteraction, previewTextInteraction, commitInteraction, cancelInteraction,
    showStep, changeStructure, correctMessage, feedback, menu: { ...extras, shapes: shapeOptions, weights: weightOptions, fillings: fillingOptions, colors: colorOptions }, data, renderer, refreshControls: renderControls }) || null;
  window.BuilderArrangements?.mount({ api: window.Builder, port: layoutPort, renderer, options: extras.decorations });
  composer = window.BuilderComposer?.mount({ api: window.Builder, port: layoutPort, renderer,
    colors: colorOptions, options: extras.decorations, price: customUI?.variantPrice, priceNote: customUI?.priceNote });
  window.Builder.snapshot = async (size = 240, options = {}) => {
    if (isDesignTransactionActive()) throw Error('Finish or cancel the current edit before taking a snapshot.');
    if (!renderer)
      throw Error('Snapshots need the live 3D preview.');
    const design = state, snapshotRevision = revision, generation = renderer.generation;
    const checkSnapshot = () => {
      if (options.signal?.aborted)
        throw options.signal.reason || Error('Snapshot cancelled.');
      if (renderer.contextLost || renderer.disposed || generation !== renderer.generation)
        throw Error('The graphics preview is unavailable. Download JSON to keep the exact design.');
      if (revision !== snapshotRevision || isDesignTransactionActive())
        throw Error('The design changed while preparing the preview. Try again.');
    };
    checkSnapshot();
    await renderer.ready;
    checkSnapshot();
    await document.fonts?.ready;
    checkSnapshot();
    await renderer.update(design);
    checkSnapshot();
    await renderer.waitForDecorationAssets(design.decorations);
    checkSnapshot();
    if (options.fitDesign) {
      if (!renderer.snapshotDesign)
        throw Error('The export-fit renderer hook is unavailable. Download the design JSON instead.');
      return renderer.snapshotDesign(size, options);
    }
    return renderer.snapshot(size, options);
  };
  // pagehide also fires for the back/forward cache; resume that page's renderer on return.
  window.addEventListener('pagehide', event => {
    if (interaction) cancelInteraction(interaction.token, 'page-hidden');
    if (!event.persisted)
      renderer?.dispose();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && interaction) {
      cancelInteraction(interaction.token, 'escape');
      event.preventDefault();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && interaction) cancelInteraction(interaction.token, 'page-hidden');
  });
  window.BuilderMotion?.mount(renderer, root);
  showStep(0, false);
  render();
})();
