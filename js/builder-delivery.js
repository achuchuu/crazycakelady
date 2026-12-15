/* Workspace 3: one immutable capture for export, cart, and quotation references.
 * Native browser APIs only. No pricing formula, placement or camera policy lives here.
 */
(function (global) {
  'use strict';
  const TIMEOUT_MS = 15000;
  const json = () => global.CCLDesignJSON;
  const codec = () => global.BuilderDesignCodec;
  const fail = (code, message) => Object.assign(new Error(message), { code });
  function check(ok, code, message) { if (!ok) throw fail(code, message); }
  const money = n => n === null ? 'Price on inquiry' : '\u20b1' + n.toLocaleString('en-PH', { maximumFractionDigits: 2 });
  const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function stateOf(api) {
    check(!api.getInteraction?.() && !api.isDesignTransactionActive?.(), 'PREVIEW_ACTIVE',
      'Finish or cancel the current edit before saving or exporting.');
    return typeof api.getCommittedState === 'function' ? api.getCommittedState() : api.getState();
  }
  function documentOf(api) {
    check(codec() && json() && typeof api?.getDesignCapacity === 'function', 'INTEGRATION_REQUIRED', 'The complete Builder persistence tools are required. Reload the Builder; your current design is unchanged.');
    return codec().validate(codec().capture(stateOf(api)), { capacity: api.getDesignCapacity() });
  }
  const bakerNotes = state => global.GalleryCakes?.bakerNotes(state) ?? state.notes;
  function specifications(state) {
    const gallery = global.GalleryCakes?.get(state.inspiredBy?.id);
    const catalog = global.BuilderCatalog, registry = global.DecorationCatalog;
    const name = (list, id) => list?.find(o => o.id === id)?.name || id || 'Not specified';
    const colors = typeof COLORS === 'undefined' ? [] : COLORS;
    const color = value => (colors.find(o => o.hex.toLowerCase() === value.toLowerCase())?.name || 'Custom color') + ' (' + value + ')';
    const groups = new Map();
    for (const p of state.decorations) {
      const definition = registry?.get(p.type);
      const label = definition ? registry.describe(definition, p.variant) : p.type;
      const settings = [(p.tier ? 'Tier ' + p.tier : 'Following top tier'), p.surface || 'top',
        ...(p.scale !== undefined ? ['size ' + p.scale + '\u00d7'] : []),
        ...(p.rotation ? [p.rotation + '\u00b0 turn'] : []), ...(p.tilt ? [p.tilt + '\u00b0 tilt'] : []),
        ...(p.tint ? ['tint ' + p.tint] : [])].join(' \u00b7 ');
      const key = JSON.stringify([label, settings]);
      groups.set(key, (groups.get(key) || 0) + 1);
    }
    const pieces = [...groups].map(([key, count]) => {
      const [label, settings] = JSON.parse(key); return label + ' \u00d7 ' + count + ' \u00b7 ' + settings;
    });
    const messageStyles = { plaque: 'Flat plaque', topper: 'Standing topper', piped: 'Piped icing (visual approximation)' };
    return [
      ['Cake', [(gallery?.shapeLabel || name(typeof SHAPES === 'undefined' ? [] : SHAPES, state.shape)) + ' \u00b7 ' + state.tiers + (state.tiers === 1 ? ' tier' : ' tiers'),
        gallery?.title || name(catalog.profiles, state.heightProfile), name(typeof WEIGHTS === 'undefined' ? [] : WEIGHTS, state.weight) + ' requested (illustrative preview size)',
        'Edible tiers: ' + (state.edibility === 'unspecified' ? 'Not specified in this saved design'
          : state.tiers === 1 ? 'One edible tier' : name(catalog.edibility, state.edibility))]],
      ['Inside', ['Cake flavor: ' + name(catalog.flavors, state.flavor),
        'Filling: ' + name(typeof FILLINGS === 'undefined' ? [] : FILLINGS, state.filling), 'Ganache: ' + name(catalog.ganaches, state.ganache)]],
      ['Finish', [gallery ? 'Gallery design' : name(catalog.appearances, state.frosting), 'Coating: ' + (state.coating === catalog.coating.id ? catalog.coating.name : 'Not specified')]],
      ['Tier colors', gallery ? gallery.tiers.map(part => part.label + ': ' + color(state.inspiredBy.partColors[part.partId] || part.defaultColor))
        : Array.from({ length: state.tiers }, (_, i) => 'Tier ' + (i + 1) + ': ' + color(state.tierColors[i] || state.color))],
      ['Decorations', [state.decorations.length + ' pieces total', ...(pieces.length ? pieces : ['None added'])]],
      ['Message', state.message ? [state.message, messageStyles[state.messageStyle],
        'Lettering: ' + name(catalog.lettering, state.messageLettering), 'Letter color: ' + name(catalog.messageColors, state.messageColor)] : ['None added']]
    ];
  }
  function assertCurrent(api, bundle) {
    check(codec().serialize(documentOf(api)) === bundle.key, 'STALE_DESIGN', 'Your design changed during preparation. No stale design was saved or downloaded. Try again.');
  }
  function capture(api = global.Builder) {
    const document = documentOf(api), key = codec().serialize(document);
    const prices = json().clone(api.getPriceBreakdown());
    const total = api.getPrice(), pricing = json().clone(api.getPriceInfo());
    let known = 0, unknown = false;
    check(prices.length > 0, 'INVALID_PRICE', 'The itemized estimate is unavailable. Your design can still be kept as JSON.');
    for (const row of prices) {
      check(typeof row.label === 'string' && Number.isSafeInteger(row.quantity) && row.quantity > 0 &&
        (row.unitPrice === null || typeof row.unitPrice === 'number' && Number.isFinite(row.unitPrice) && row.unitPrice >= 0) &&
        row.amount === (row.unitPrice === null ? null : row.unitPrice * row.quantity),
      'INVALID_PRICE', 'An estimate row has inconsistent quantities or amounts. No quotation was prepared.');
      if (row.amount === null) unknown = true; else known += row.amount;
    }
    check(Number.isFinite(known) && total === (unknown ? null : known) && pricing.knownSubtotal === known &&
      ['starting', 'sample', 'inquiry'].includes(pricing.kind) && (unknown === (pricing.kind === 'inquiry')),
    'PRICE_MISMATCH', 'The displayed estimate and its itemization do not agree. No quotation was prepared.');
    const state = codec().toState(document);
    const bundle = { document, key, state, specifications: specifications(state), prices, total, pricing };
    assertCurrent(api, bundle); return bundle;
  }
  // A timeout/loss invalidates the task. Checks after every awaited stage prevent
  // a late promise from starting a download or cart write after an error message.
  function bounded(task, { timeoutMs = TIMEOUT_MS, canvas = null } = {}) {
    check(Number.isFinite(timeoutMs) && timeoutMs > 0 && timeoutMs <= 60000, 'INVALID_TIMEOUT', 'Invalid export timeout.');
    const controller = new AbortController();
    return new Promise((resolve, reject) => {
      let done = false;
      function finish(error, result) {
        if (done) return; done = true;
        clearTimeout(timer); canvas?.removeEventListener('webglcontextlost', lost);
        if (error) { controller.abort(error); reject(error); } else resolve(result);
      }
      const lost = () => finish(fail('CONTEXT_LOST', 'The graphics context was lost. Keep the exact design with Download JSON, wait for the preview to recover, then retry the sheet.'));
      const timer = setTimeout(() => finish(fail('EXPORT_TIMEOUT', 'The preview/export did not finish. Download JSON to keep the exact design; retry the decoration preview or reload after saving.')), timeoutMs);
      canvas?.addEventListener('webglcontextlost', lost);
      Promise.resolve().then(() => task(controller.signal)).then(value => finish(null, value), error => finish(error));
    });
  }
  async function preview(api, bundle, { size = 1200, highResolution = true, timeoutMs, allowReference = false } = {}) {
    try {
      const image = await bounded(signal => api.snapshot(size, { highResolution, fitDesign: true, signal }),
        { timeoutMs: timeoutMs || TIMEOUT_MS, canvas: document.getElementById('cake-scene') });
      assertCurrent(api, bundle);
      check(typeof image === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=\r\n]+$/.test(image), 'INVALID_PREVIEW', 'The preview image was empty or invalid. Download JSON and retry the preview.');
      return { image, previewKind: 'rendered', warning: '' };
    } catch (error) {
      assertCurrent(api, bundle);
      if (!allowReference) throw fail(error.code || 'PREVIEW_FAILED', error.message +
        (/Download JSON|download.*JSON/i.test(error.message) ? '' : ' Download JSON to keep the exact design, then retry the decoration preview or reload after saving.'));
      const s = bundle.state;
      return { image: global.GalleryCakes?.get(s.inspiredBy?.id)?.previewImage || 'images/cake-bases/preview-' + s.shape + '-' + (s.heightProfile === 'tall' ? 'tall' : s.tiers) + '.png',
        previewKind: 'reference', warning: 'Static reference only; not a rendering of this design. ' + error.message };
    }
  }
  async function addToCart(api = global.Builder, { timeoutMs } = {}) {
    const bundle = capture(api);
    const image = await preview(api, bundle, { size: 240, highResolution: false, allowReference: true, timeoutMs });
    assertCurrent(api, bundle);
    const lines = bundle.specifications.map(([label, values]) => label + ': ' + values.join('; '));
    if (bakerNotes(bundle.state)) lines.push('Notes: ' + bakerNotes(bundle.state));
    lines.push('Price basis: ' + (bundle.pricing.guideDate ? bundle.pricing.guideDate + ' \u00b7 ' : '') + bundle.pricing.note);
    if (image.warning) lines.push(image.warning);
    check(global.CartStore?.addDesign, 'CART_UNAVAILABLE', 'The cart is unavailable. Download the exact design JSON instead.');
    const saved = global.CartStore.addDesign(bundle.state, bundle.total, {
      ...image, document: bundle.document, details: lines.join(' \u00b7 '), pricing: bundle.pricing, prices: bundle.prices, silent: true
    });
    if (saved === false) {
      const error = global.CartStore.getLastError?.();
      throw fail(error?.code || 'CART_FAILED', error?.message || 'The design could not be saved to the cart. Download its JSON file before clearing storage.');
    }
    return { document: bundle.document, ...image };
  }
  function sheetHTML(png, bundle) {
    check(typeof png === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=\r\n]+$/.test(png), 'INVALID_PREVIEW', 'The design sheet image is invalid.');
    const designJSON = codec().serialize(bundle.document);
    const spec = bundle.specifications.map(([label, values]) => '<dt>' + escape(label) + '</dt><dd>' + values.map(escape).join('<br>') + '</dd>').join('');
    const rows = bundle.prices.map(row => '<tr><th scope="row">' + escape(row.label) + '</th><td>' + row.quantity + '</td><td>' + escape(money(row.unitPrice)) + '</td><td>' + escape(money(row.amount)) + '</td></tr>').join('');
    const title = bundle.pricing.kind === 'inquiry' ? 'Price on inquiry' : bundle.pricing.kind === 'starting' ? 'Starting-price guide' : 'Sample estimate';
    // All user text is escaped; the JSON is an encoded download, never executable
    // script. The page works offline and needs no framework, backend or network.
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
      '<title>Crazy Cake Lady - complete design reference</title><style>' +
      'body{font:17px/1.5 system-ui,sans-serif;max-width:1000px;margin:auto;padding:24px;color:#31251d;background:#fffaf4}img{width:100%;height:auto}a{display:inline-block;margin:8px 20px 8px 0}dt{font-weight:700;margin-top:1em}dd{margin-left:0;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse}th,td{padding:8px;border-bottom:1px solid #ccc;text-align:left;overflow-wrap:anywhere}th:first-child{width:55%}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}@media print{.downloads{display:none}body{padding:0}img{max-width:100%}}' +
      '</style></head><body><h1>Crazy Cake Lady: design reference</h1>' +
      '<p><strong>Not an order or confirmed charge. Nothing has been submitted.</strong> The studio confirms availability, feasibility and the final quotation.</p>' +
      '<p>This local file includes private baker notes. Share it only with intended recipients. Public share links omit those notes.</p>' +
      '<div class="downloads"><a download="crazy-cake-lady-design.json" href="data:application/json;charset=utf-8,' + encodeURIComponent(designJSON) + '">Save exact editable design JSON</a>' +
      '<a download="crazy-cake-lady-design-sheet.png" href="' + png + '">Save PNG sheet only</a></div>' +
      '<p>The JSON preserves every supported piece and transform independently of the illustration. Import it in the Builder to edit a copy.</p>' +
      '<img alt="Illustrative cake design sheet; the same specification is available as text below" src="' + png + '">' +
      '<details><summary>Readable configuration and quotation reference</summary><dl>' + spec + '</dl><h2>' + title + '</h2>' +
      '<table><thead><tr><th scope="col">Item per cake</th><th scope="col">Quantity</th><th scope="col">Unit reference</th><th scope="col">Amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p>' + escape(title + ': ' + money(bundle.total)) + '</p>' +
      (bundle.total === null ? '<p>Known subtotal only: ' + escape(money(bundle.pricing.knownSubtotal)) + '; unpriced options still require a quote.</p>' : '') +
      '<p>' + escape((bundle.pricing.guideDate ? bundle.pricing.guideDate + ' \u00b7 ' : '') + bundle.pricing.note) + '</p>' +
      '<h2>Private notes for the baker</h2><pre>' + escape(bakerNotes(bundle.state) || 'None') + '</pre></details></body></html>';
  }
  async function exportSheet(api = global.Builder, { timeoutMs } = {}) {
    const bundle = capture(api);
    const image = await preview(api, bundle, { timeoutMs });
    check(global.CakeDesignSheet?.create, 'SHEET_UNAVAILABLE', 'The design-sheet module is unavailable. Download the exact JSON instead.');
    const png = await bounded(signal => global.CakeDesignSheet.create(image.image, { ...bundle, ...image }, { signal, timeoutMs: timeoutMs || TIMEOUT_MS }), { timeoutMs: timeoutMs || TIMEOUT_MS });
    assertCurrent(api, bundle);
    return { png, json: bundle.key, html: sheetHTML(png, bundle), document: bundle.document, details: bundle };
  }
  function downloadSheet(result) {
    const blob = new Blob([result.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    try { link.href = url; link.download = 'crazy-cake-lady-complete-design.html'; link.hidden = true; document.body.appendChild(link); link.click(); }
    finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
  }
  function reopen(id, api = global.Builder) {
    const doc = global.CartStore.getDesign(id, { capacity: api.getDesignCapacity() });
    // The authoritative apply hook validates before committing and owns history.
    return global.BuilderPersistence.apply(api, doc);
  }
  function loadCartHash() {
    const hash = global.location?.hash || '';
    if (!hash.startsWith('#cart=')) return false;
    const target = document.getElementById('cake-tools-status');
    try {
      check(hash.length <= 500 && !hash.includes('&'), 'INVALID_CART_LINK', 'This local cart link is invalid.');
      const id = decodeURIComponent(hash.slice(6));
      check(/^[A-Za-z0-9_-]{1,160}$/.test(id), 'INVALID_CART_LINK', 'This local cart ID is invalid.');
      reopen(id);
      if (target) target.textContent = 'Cart design reopened as an independent copy, including private notes. The cart item is unchanged; Add design to cart creates a new item.';
      return true;
    } catch (error) { if (target) target.textContent = error.message + ' The current design was not replaced.'; return false; }
  }
  global.BuilderDelivery = Object.freeze({ TIMEOUT_MS, specifications, capture, assertCurrent, bounded,
    preview, addToCart, sheetHTML, exportSheet, downloadSheet, reopen, loadCartHash });
  global.addEventListener('hashchange', loadCartHash);
  // During deferred-script execution readyState is already interactive, but
  // builder.js runs later in the page. Wait for all deferred scripts in that case.
  if (global.Builder && document.readyState !== 'loading') loadCartHash();
  else document.addEventListener('DOMContentLoaded', loadCartHash, { once: true });
})(window);
