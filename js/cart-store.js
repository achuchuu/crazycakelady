// Shared cart storage. New custom items keep a canonical scene, not just a picture.
// This file still loads on every page; the full design codec is needed only when
// adding/reopening a custom design. Existing catalog/freebie callers are unchanged.
(function (global) {
  'use strict';
  const KEY = 'ccl-cart', MAX_QTY = 20;
  const MAX_BYTES = 4 * 1024 * 1024; // Application guard, not a browser quota promise.
  const SNAPSHOT_FORMAT = 'ccl.cart-design';
  let lastError = null, readError = null;
  const validPrice = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const copy = value => JSON.parse(JSON.stringify(value));
  function failure(code, message) { const e = new Error(message); e.code = code; return e; }
  function requireThat(ok, code, message) { if (!ok) throw failure(code, message); }
  function remember(error) {
    lastError = { code: error.code || error.name || 'CART_FAILED', message: error.message };
    return error;
  }
  function storageFailure(error) {
    return failure(error?.name === 'QuotaExceededError' ? 'STORAGE_FULL' : 'STORAGE_UNAVAILABLE',
      'The cart could not be saved or read in this browser. Existing saved data was not replaced. ' +
      'Keep this design by downloading its JSON file, then free browser storage or try an available browser profile.');
  }
  function rawRead() {
    try { return global.localStorage.getItem(KEY); }
    catch (error) { throw storageFailure(error); }
  }
  function fits(text) {
    // UTF-16 length is a cheap first guard. TextEncoder is a native browser API.
    return text.length <= MAX_BYTES && new TextEncoder().encode(text).byteLength <= MAX_BYTES;
  }
  function baseRecord(item) {
    return item && typeof item === 'object' && !Array.isArray(item) &&
      typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 160 &&
      typeof item.name === 'string' && ['catalog', 'custom', 'freebie'].includes(item.type);
  }
  function parse(raw, strict) {
    if (raw === null) return [];
    requireThat(fits(raw), 'CART_TOO_LARGE', 'The saved cart exceeds the read budget. It was retained unchanged; recover a backup before editing it.');
    let items;
    try { items = JSON.parse(raw); }
    catch { throw failure('INVALID_CART', 'The saved cart contains invalid JSON. It was retained unchanged; restore a backup before editing it.'); }
    requireThat(Array.isArray(items), 'INVALID_CART', 'The saved cart is not an item list. It was retained unchanged.');
    const ids = new Set();
    const valid = items.every(item => {
      if (!baseRecord(item) || ids.has(item.id)) return false;
      ids.add(item.id); return true;
    });
    if (!valid) {
      const error = failure('INVALID_CART', 'Some saved cart records are invalid or have duplicate IDs. Valid rows are shown, but no cart changes will overwrite the original data.');
      if (strict) throw error;
      readError = { code: error.code, message: error.message };
    }
    return strict ? items : items.filter(baseRecord);
  }
  function read() {
    readError = null;
    try {
      return parse(rawRead(), false).map(item => ({ ...item,
        qty: item.type === 'freebie' ? 1 : Math.min(MAX_QTY, Math.max(1, Math.round(Number(item.qty)) || 1)),
        price: validPrice(item.price) ? item.price : null,
        image: typeof item.image === 'string' ? item.image : '',
        details: typeof item.details === 'string' ? item.details : ''
      }));
    } catch (error) { readError = { code: error.code || 'INVALID_CART', message: error.message }; return []; }
  }
  function updateCount() {
    const count = read().reduce((n, item) => n + item.qty, 0);
    document.querySelectorAll('.cart-count').forEach(el => { el.textContent = count; });
  }
  function notify() {
    // A broken UI observer must not turn a completed storage write into a false failure.
    try { updateCount(); document.dispatchEvent(new CustomEvent('cart:change')); } catch { /* data is already saved */ }
  }
  function mutate(change) {
    try {
      const before = rawRead(), items = parse(before, true), next = change(items);
      const text = JSON.stringify(next);
      requireThat(fits(text), 'CART_TOO_LARGE', 'The cart is too large to save safely. Nothing was added. Download the design JSON and remove an unneeded cart item.');
      // Detect a changed value before writing. localStorage has no cross-tab CAS:
      // this is a conflict check, not a claim of transaction isolation across tabs.
      requireThat(rawRead() === before, 'CART_CONFLICT', 'The cart changed in another tab. Refresh the cart before trying again.');
      try { global.localStorage.setItem(KEY, text); } catch (error) { throw storageFailure(error); }
      lastError = null; notify(); return true;
    } catch (error) { throw remember(error); }
  }
  function designStatus(item) {
    if (!Object.hasOwn(item, 'designSnapshot')) return 'legacy';
    const s = item.designSnapshot;
    return s?.format === SNAPSHOT_FORMAT && s.version === 1 && typeof s.json === 'string' ? 'available' : 'unsupported';
  }
  function codec() {
    requireThat(global.BuilderDesignCodec && global.CCLDesignJSON, 'CODEC_REQUIRED',
      'The design tools are unavailable. Reload the complete Builder before adding or reopening a design.');
    return global.BuilderDesignCodec;
  }
  function checkedDocument(document, capacity) {
    requireThat(Number.isInteger(capacity), 'CAPACITY_REQUIRED', 'The authoritative Builder capacity is required. No scene was saved or loaded.');
    return codec().validate(document, { capacity });
  }
  function getDesign(id, { capacity = global.Builder?.getDesignCapacity?.() } = {}) {
    const item = parse(rawRead(), true).find(value => value.id === id);
    requireThat(item && item.type === 'custom', 'DESIGN_NOT_FOUND', 'This custom cart design was not found. The current Builder design is unchanged.');
    requireThat(designStatus(item) !== 'legacy', 'LEGACY_CART_ITEM', 'This older cart item has a picture/summary only. Its editable scene was never saved and cannot be reconstructed exactly.');
    requireThat(designStatus(item) === 'available', 'UNSUPPORTED_CART_DESIGN', 'This cart design uses an unsupported snapshot format. The stored item was not changed.');
    // Parse only a canonical envelope. A corrupt snapshot is never treated as a
    // legacy state and normalized into a different cake.
    codec();
    const doc = global.CCLDesignJSON.parse(item.designSnapshot.json);
    return checkedDocument(doc, capacity);
  }
  function newId(items) {
    for (let n = 0; n < 8; n++) {
      const id = 'c-' + (global.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2, 12));
      if (!items.some(item => item.id === id)) return id;
    }
    throw failure('CART_ID_CONFLICT', 'Could not allocate a unique cart ID. Nothing was added; try again.');
  }
  function addItem(item) {
    requireThat(item && ['catalog', 'custom', 'freebie'].includes(item.type) && typeof item.name === 'string', 'INVALID_CART_ITEM', 'This cart item is invalid.');
    if (item.type === 'custom') {
      requireThat(designStatus(item) === 'available', 'SCENE_REQUIRED', 'New custom cake items require a validated editable scene. Use CartStore.addDesign.');
      const c = codec();
      checkedDocument(global.CCLDesignJSON.parse(item.designSnapshot.json), global.Builder?.getDesignCapacity?.());
      requireThat(c.serialize(global.CCLDesignJSON.parse(item.designSnapshot.json)) === item.designSnapshot.json,
        'INVALID_CART_DESIGN', 'The cart scene must use the canonical serialization.');
    }
    const input = copy(item); // Detach all caller-owned objects before saving.
    return mutate(items => {
      const same = items.find(i => input.type === 'catalog' && i.type === 'catalog' && i.name === input.name);
      if (same) return items.map(i => i.id === same.id ? { ...i, qty: Math.min(MAX_QTY,
        Math.max(1, Math.round(Number(i.qty)) || 1) + Math.max(1, Math.round(Number(input.qty)) || 1)) } : i);
      input.qty = input.type === 'freebie' ? 1 : Math.min(MAX_QTY, Math.max(1, Math.round(Number(input.qty)) || 1));
      return [...items, { ...input, id: newId(items) }];
    });
  }
  function quotation(price, preview) {
    const supplied = preview.pricing || {}, rows = preview.prices;
    requireThat(price === null || validPrice(price), 'INVALID_PRICE', 'The design price is not a valid estimate. Nothing was saved.');
    const kind = price === null ? 'inquiry' : ['starting', 'sample'].includes(supplied.kind) ? supplied.kind : 'sample';
    const result = { format: 'ccl.quotation-reference', version: 1, currency: 'PHP', status: 'not-submitted',
      kind, total: price, knownSubtotal: validPrice(supplied.knownSubtotal) ? supplied.knownSubtotal : price,
      guideDate: typeof supplied.guideDate === 'string' ? supplied.guideDate : null,
      note: typeof supplied.note === 'string' ? supplied.note : 'Reference estimate only. The studio confirms the final quotation.',
      complete: Array.isArray(rows), rows: [] };
    if (Array.isArray(rows)) {
      result.rows = rows.map(row => {
        requireThat(row && typeof row.label === 'string' && Number.isSafeInteger(row.quantity) && row.quantity > 0 &&
          (row.unitPrice === null || validPrice(row.unitPrice)) &&
          (row.amount === null || validPrice(row.amount)) &&
          row.amount === (row.unitPrice === null ? null : row.unitPrice * row.quantity), 'INVALID_PRICE', 'A quotation row has inconsistent quantities or amounts. Nothing was saved.');
        return { label: row.label, quantity: row.quantity, unitPrice: row.unitPrice, amount: row.amount };
      });
      const known = result.rows.reduce((sum, row) => sum + (row.amount ?? 0), 0);
      const total = result.rows.some(row => row.amount === null) ? null : known;
      requireThat(Number.isFinite(known) && price === total && (supplied.knownSubtotal === undefined || supplied.knownSubtotal === known),
        'PRICE_MISMATCH', 'The price does not match its itemized estimate. Nothing was saved.');
      result.knownSubtotal = known;
    }
    return result;
  }
  function nameOf(list, id) { return list?.find(option => option.id === id)?.name || id; }
  function addDesign(state, price, preview = {}) {
    try {
      const c = codec(), capacity = global.Builder?.getDesignCapacity?.();
      // Old two-argument calls remain supported. Only explicitly incomplete old
      // schemas use the existing authoritative legacy normalizer.
      const doc = c.DESIGN_FIELDS.every(key => Object.hasOwn(state, key)) ? c.capture(state)
        : c.migrateLegacy(state, { normalize: value => global.Builder.normalizeDesign(value) });
      const checked = checkedDocument(doc, capacity), json = c.serialize(checked);
      if (preview.document) requireThat(c.serialize(checkedDocument(preview.document, capacity)) === json,
        'STALE_CART_DESIGN', 'The preview and editable design differ. Nothing was added; try again.');
      const s = c.toState(checked), count = s.decorations.length;
      const gallery = global.GalleryCakes?.get(s.inspiredBy?.id);
      const parts = [gallery?.shapeLabel || nameOf(typeof SHAPES === 'undefined' ? [] : SHAPES, s.shape), s.tiers + (s.tiers === 1 ? ' tier' : ' tiers'),
        nameOf(typeof WEIGHTS === 'undefined' ? [] : WEIGHTS, s.weight), nameOf(typeof FILLINGS === 'undefined' ? [] : FILLINGS, s.filling),
        gallery?.title || (typeof COLORS === 'undefined' ? [] : COLORS).find(color => color.hex.toLowerCase() === s.color.toLowerCase())?.name || s.color, count + (count === 1 ? ' decoration' : ' decorations')];
      if (s.message) parts.push('Message: ' + s.message);
      if (s.inspiredBy) parts.push(...global.GalleryCakes.notes(s.inspiredBy));
      if (s.notes) parts.push('Notes: ' + s.notes);
      const validImage = typeof preview.image === 'string' && preview.image.length <= 150000 &&
        (/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=\r\n]+$/.test(preview.image) ||
        /^images\/cake-bases\/preview-(round|square)-([1-5]|tall)\.png$/.test(preview.image));
      const image = validImage ? preview.image : gallery?.previewImage || 'images/cake-bases/preview-' + s.shape + '-' + (s.heightProfile === 'tall' ? 'tall' : s.tiers) + '.png';
      const details = typeof preview.details === 'string' ? preview.details : parts.join(' \u00b7 ');
      const reference = quotation(price, preview);
      // No 3000-character truncation. The whole cart write either fits or fails.
      addItem({ type: 'custom', name: 'Custom cake design', price, qty: 1, image, details,
        priceKind: reference.kind, quotation: reference,
        previewKind: image.startsWith('data:') ? 'rendered' : 'reference',
        designSnapshot: { format: SNAPSHOT_FORMAT, version: 1, json } });
      return true;
    } catch (error) {
      remember(error);
      if (!preview.silent && typeof global.alert === 'function') global.alert(error.message);
      return false;
    }
  }
  function updateQty(id, qty) {
    const safe = Math.min(MAX_QTY, Math.max(1, Math.round(Number(qty)) || 1));
    return mutate(items => items.map(i => i.id === id ? { ...i, qty: i.type === 'freebie' ? 1 : safe } : i));
  }
  function removeItem(id) { return mutate(items => items.filter(i => i.id !== id)); }
  function clear() { return mutate(() => []); }
  function total() { return read().reduce((n, i) => n + (i.price === null ? 0 : i.price * i.qty), 0); }
  updateCount();
  global.addEventListener('storage', event => {
    if (event.key === KEY || event.key === null) notify();
  });
  global.CartStore = Object.freeze({ KEY, MAX_QTY, MAX_BYTES, getItems: read, addItem, addDesign,
    updateQty, removeItem, clear, total, getDesign, designStatus,
    getStatus: () => readError ? { ok: false, ...readError } : { ok: true },
    getLastError: () => lastError && { ...lastError }, getRawBackup: rawRead });
})(window);
