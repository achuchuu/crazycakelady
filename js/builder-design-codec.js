/* CCL canonical design v1, grounded in the post-Phase-1 Builder state.
 * Pure transport/schema functions: no placement search, renderer, pricing or storage.
 * New geometry/group/message fields require an agreed schema version, not silent dropping.
 */
(function (global) {
  'use strict';
  const json = global.CCLDesignJSON;
  if (!json) throw Error('Load ccl-design-json.js before builder-design-codec.js.');
  const { requireThat: check, PersistenceError: Failure } = json;
  const FORMAT = 'ccl.design';
  const VERSION = 1;
  const SCHEMA = Object.freeze({ id: 'ccl.builder', version: 1 });
  const TRANSPORT_PIECES = 200;
  const MAX_LINK_CHARACTERS = 8000; // Full new-link policy, not a browser guarantee.
  const LEGACY_HASH_CHARACTERS = 14000; // Preserve the existing v1-v3 read budget.
  const DESIGN_FIELDS = Object.freeze(['shape', 'tiers', 'weight', 'filling', 'color',
    'heightProfile', 'edibility', 'flavor', 'ganache', 'coating', 'frosting', 'tierColors',
    'message', 'messageStyle', 'messageLettering', 'messageColor', 'decorations']);
  const PIECE_FIELDS = Object.freeze(['id', 'type', 'x', 'y', 'tier', 'surface', 'variant',
    'u', 'v', 'scale', 'rotation', 'tilt', 'tint']);
  // Append optional fields after all original c4 bits. Old snapshots require none of them.
  const ALLOWED_FIELDS = [...DESIGN_FIELDS, 'inspiredBy'];
  const COMPACT_FIELDS = Object.freeze(ALLOWED_FIELDS.filter(key => key !== 'decorations'));
  const own = (o, key) => Object.hasOwn(o, key);
  const record = o => o !== null && typeof o === 'object' && !Array.isArray(o);
  const number = n => typeof n === 'number' && Number.isFinite(n);
  const hex = s => typeof s === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(s);
  const identity = s => typeof s === 'string' && s.length > 0 && s.length <= 80;
  function fields(o, allowed, required, path) {
    check(record(o), 'INVALID_DATA', path + ' must be an object.');
    check(Object.keys(o).every(key => allowed.includes(key)), 'UNSUPPORTED_FIELD', path + ' contains an unsupported field.');
    check(required.every(key => own(o, key)), 'MISSING_FIELD', path + ' is missing a required field.');
  }
  function oneOf(value, values, path) {
    check(values.includes(value), 'UNSUPPORTED_VALUE', path + ' is unsupported.');
  }
  function range(value, min, max, path, integer = false) {
    check(number(value) && value >= min && value <= max && (!integer || Number.isInteger(value)),
      'INVALID_VALUE', path + ' is outside the supported range.');
  }
  function string(value, max, path) {
    check(typeof value === 'string' && value.length <= max, 'INVALID_VALUE', path + ' is too long or is not text.');
  }
  function capabilities() {
    const catalog = global.BuilderCatalog;
    check(catalog && global.DecorationCatalog && global.CakeDecorationAssets && global.CakeGeometry,
      'DEPENDENCY_MISSING', 'The Builder catalog and decoration registry must be loaded.');
    return catalog;
  }
  function validateTopAnchor(p, design) {
    const geometry = global.CakeGeometry;
    const stack = geometry.getStack(design.shape, design.heightProfile);
    const target = p.tier || design.tiers;
    const projected = geometry.decorationPercent(stack[target], target < design.tiers ? stack[target + 1] : null, p.x, p.y);
    check(Math.abs(projected[0] - p.x) <= 1e-7 && Math.abs(projected[1] - p.y) <= 1e-7,
      'INVALID_ATTACHMENT', 'Stored top anchor is outside its supported tier surface. No position was corrected.');
  }
  function validatePiece(p, design, partial, seen) {
    fields(p, PIECE_FIELDS, ['id', 'type', 'x', 'y'], 'Decoration');
    check(identity(p.id) && !seen.has(p.id), 'INVALID_ID', 'Decoration IDs must be nonempty, unique and at most 80 characters.');
    seen.add(p.id);
    check(typeof p.type === 'string' && /^[a-z0-9_-]{1,40}$/i.test(p.type), 'INVALID_ASSET', 'Invalid decoration asset ID.');
    range(p.x, 0, 100, 'Decoration x'); range(p.y, 0, 100, 'Decoration y');
    if (own(p, 'tier')) range(p.tier, 1, design.tiers, 'Decoration tier', true);
    const definition = global.DecorationCatalog.get(p.type);
    if (!definition) {
      // The existing procedural pearl is the only documented unregistered legacy asset.
      check(p.type === 'pearl', 'UNKNOWN_ASSET', 'This decoration asset is not supported.');
      fields(p, ['id', 'type', 'x', 'y', 'tier', 'surface'], ['id', 'type', 'x', 'y'], 'Legacy pearl');
      if (own(p, 'surface')) oneOf(p.surface, ['top'], 'Pearl surface');
      if (!partial) {
        check(own(p, 'tier') === own(p, 'surface'), 'INVALID_ATTACHMENT', 'A fixed pearl tier requires its top surface.');
        validateTopAnchor(p, design);
      }
      return;
    }
    if (!partial) {
      check(p.type === definition.id, 'LEGACY_ALIAS', 'Legacy asset aliases require explicit migration.');
      fields(p, PIECE_FIELDS, ['id', 'type', 'x', 'y', 'variant', 'surface', 'scale', 'rotation', 'tilt'], 'Decoration');
    }
    const variantId = own(p, 'variant') ? p.variant : definition.defaultVariant;
    check(typeof variantId === 'string' && own(definition.variants, variantId), 'UNKNOWN_VARIANT', 'This decoration variant is not supported.');
    const variant = definition.variants[variantId];
    const surface = own(p, 'surface') ? p.surface : 'top';
    oneOf(surface, ['top', 'side'], 'Decoration surface');
    check(surface !== 'side' || variant.placement.surfaces.includes('side'), 'UNSUPPORTED_SURFACE', 'This variant does not support a side attachment.');
    if (surface === 'side') {
      if (!partial) check(own(p, 'u') && own(p, 'v'), 'MISSING_FIELD', 'Side attachment requires u and v.');
      if (own(p, 'u')) { range(p.u, 0, 1, 'Side u'); check(p.u < 1, 'INVALID_VALUE', 'Side u must be less than one.'); }
      if (own(p, 'v')) range(p.v, 0, 1, 'Side v');
    } else check(!own(p, 'u') && !own(p, 'v'), 'INVALID_ATTACHMENT', 'Top attachments must not contain unused side coordinates.');
    if (own(p, 'scale')) range(p.scale, variant.placement.suggestedScaleRange[0], variant.placement.suggestedScaleRange[1], 'Requested scale');
    if (own(p, 'rotation')) range(p.rotation, 0, 359, 'Rotation', true);
    if (own(p, 'tilt')) range(p.tilt, -variant.behavior.manualTiltDegrees, variant.behavior.manualTiltDegrees, 'Tilt', true);
    if (!partial && surface === 'top') validateTopAnchor(p, design);
    if (own(p, 'tint')) check(Boolean(variant.tintMaterial) && typeof p.tint === 'string' && /^#[0-9a-f]{6}$/i.test(p.tint),
      'INVALID_TINT', 'This tint or tint target is unsupported.');
  }
  function validateDesign(value, { partial = false, capacity = TRANSPORT_PIECES } = {}) {
    const catalog = capabilities();
    check(Number.isInteger(capacity) && capacity >= 0 && capacity <= TRANSPORT_PIECES,
      'INVALID_CAPACITY', 'Supply a supported capacity without changing the production limit.');
    const required = partial ? ['shape', 'tiers', 'weight', 'filling', 'color'] : DESIGN_FIELDS;
    fields(value, ALLOWED_FIELDS, required, 'Design');
    oneOf(value.shape, ['round', 'square'], 'Cake shape');
    range(value.tiers, 1, catalog.maxTiers, 'Tier count', true);
    oneOf(value.weight, ['1kg', '2kg', '3kg'], 'Weight request');
    const fillings = typeof FILLINGS !== 'undefined' && Array.isArray(FILLINGS) ? FILLINGS.map(item => item.id) : [];
    check(fillings.includes(value.filling), 'UNKNOWN_FILLING', 'This filling is not in the authoritative menu.');
    check(hex(value.color), 'INVALID_COLOR', 'Cake color must be a supported hex color.');
    const validateOptional = (key, fn) => { if (own(value, key)) fn(value[key]); };
    validateOptional('heightProfile', v => {
      oneOf(v, catalog.profiles.map(item => item.id), 'Height profile');
      check(v !== 'tall' || value.tiers === 1, 'INVALID_PROFILE', 'Tall profile supports exactly one tier.');
    });
    validateOptional('edibility', v => oneOf(v, ['unspecified', ...catalog.edibility.map(item => item.id)], 'Edibility'));
    validateOptional('flavor', v => oneOf(v, ['', ...catalog.flavors.map(item => item.id)], 'Flavor'));
    validateOptional('ganache', v => oneOf(v, ['', ...catalog.ganaches.map(item => item.id)], 'Ganache'));
    validateOptional('coating', v => oneOf(v, ['', catalog.coating.id], 'Coating'));
    validateOptional('frosting', v => oneOf(v, catalog.appearances.map(item => item.id), 'Finish'));
    validateOptional('message', v => string(v, 30, 'Cake message'));
    validateOptional('messageStyle', v => oneOf(v, ['plaque', 'topper', 'piped'], 'Message style'));
    validateOptional('messageLettering', v => oneOf(v, catalog.lettering.map(item => item.id), 'Lettering'));
    validateOptional('messageColor', v => oneOf(v, catalog.messageColors.map(item => item.id), 'Message color'));
    validateOptional('tierColors', v => check(Array.isArray(v) &&
      (partial ? v.length <= catalog.maxTiers : v.length === catalog.maxTiers) && v.every(c => c === null || hex(c)),
    'INVALID_COLOR', 'Tier colors must preserve the supported bottom-to-top color slots.'));
    validateOptional('inspiredBy', ref => check(global.GalleryCakes?.valid(ref),
      'INVALID_REFERENCE', 'Unknown cake, part or reference color.'));
    validateOptional('decorations', pieces => {
      check(Array.isArray(pieces), 'INVALID_DECORATIONS', 'Decorations must be an array.');
      check(pieces.length <= capacity, 'CAPACITY_EXCEEDED', 'This design exceeds the supported ' + capacity + '-piece limit. No pieces were loaded.',
        { count: pieces.length, limit: capacity });
      const registry = global.DecorationCatalog;
      if (registry.foliageCount) check(registry.foliageCount(pieces) <= registry.foliageLimit,
        'CAPACITY_EXCEEDED', 'Too many greenery pieces.');
      const ids = new Set(); pieces.forEach(piece => validatePiece(piece, value, partial, ids));
    });
    return value;
  }
  function validate(document, options) {
    const doc = json.clone(document);
    fields(doc, ['format', 'version', 'schema', 'design', 'privateData'], ['format', 'version', 'schema', 'design'], 'Design file');
    check(doc.format === FORMAT, 'UNSUPPORTED_FORMAT', 'Unsupported design-file format.');
    check(doc.version === VERSION, 'UNSUPPORTED_VERSION', 'Unsupported design-file version.');
    fields(doc.schema, ['id', 'version'], ['id', 'version'], 'Schema');
    check(doc.schema.id === SCHEMA.id && doc.schema.version === SCHEMA.version, 'UNSUPPORTED_SCHEMA', 'This file needs a supported Builder schema.');
    validateDesign(doc.design, options);
    if (own(doc, 'privateData')) {
      fields(doc.privateData, ['notes'], ['notes'], 'Private data'); string(doc.privateData.notes, 300, 'Private notes');
    }
    return doc;
  }
  function capture(state) {
    const raw = json.clone(state);
    fields(raw, [...ALLOWED_FIELDS, 'notes', 'selectedId'], DESIGN_FIELDS, 'Builder snapshot');
    if (own(raw, 'notes')) string(raw.notes, 300, 'Private notes');
    if (own(raw, 'selectedId')) check(raw.selectedId === null || identity(raw.selectedId), 'INVALID_SELECTION', 'Invalid transient selection.');
    const design = Object.fromEntries(ALLOWED_FIELDS.filter(key=>own(raw,key)).map(key => [key, raw[key]]));
    return validate({ format: FORMAT, version: VERSION, schema: SCHEMA, design, privateData: { notes: raw.notes ?? '' } });
  }
  function toState(document, options) {
    const doc = validate(document, options);
    return { ...doc.design, notes: doc.privateData?.notes ?? '', selectedId: null };
  }
  function publicDocument(document) {
    const doc = validate(document);
    // All design keys were allowlisted; private notes are never in this subtree.
    return { format: FORMAT, version: VERSION, schema: { ...SCHEMA }, design: doc.design };
  }
  function migrateLegacy(state, { normalize } = {}) {
    const raw = json.clone(state);
    fields(raw, [...ALLOWED_FIELDS, 'notes', 'selectedId'], ['shape', 'tiers', 'weight', 'filling', 'color'], 'Legacy state');
    if (own(raw, 'notes')) string(raw.notes, 300, 'Private notes');
    if (own(raw, 'selectedId')) check(raw.selectedId === null || identity(raw.selectedId), 'INVALID_SELECTION', 'Invalid legacy selection.');
    const design = { ...raw }; delete design.notes; delete design.selectedId;
    validateDesign(design, { partial: true });
    check(typeof normalize === 'function', 'LEGACY_ADAPTER_REQUIRED', 'The authoritative pure legacy normalizer is required.');
    // Only the existing Builder determines old defaults/aliases/anchor meaning.
    // Validation above rejects oversized/unsupported data before normalization.
    return capture(normalize(raw));
  }
  function parse(text, options = {}) {
    const raw = json.parse(text);
    if (record(raw) && own(raw, 'format')) return validate(raw, options);
    if (record(raw) && own(raw, 'v')) {
      fields(raw, ['v', 'state'], ['v', 'state'], 'Legacy wrapper');
      oneOf(raw.v, [1, 2, 3], 'Legacy version');
      return migrateLegacy(raw.state, options);
    }
    return migrateLegacy(raw, options);
  }
  function serialize(document) { return json.stringify(validate(document)); }
  function pack(o, keys) {
    let mask = 0; const values = [];
    keys.forEach((key, index) => { if (own(o, key)) { mask += 2 ** index; values.push(o[key]); } });
    return [mask, ...values];
  }
  function unpack(tuple, keys) {
    check(Array.isArray(tuple) && Number.isInteger(tuple[0]) && tuple[0] >= 0 && tuple[0] < 2 ** keys.length,
      'INVALID_COMPACT_DATA', 'Invalid compact field mask.');
    const result = {}; let at = 1;
    keys.forEach((key, index) => { if (tuple[0] & 2 ** index) result[key] = tuple[at++]; });
    check(at === tuple.length, 'INVALID_COMPACT_DATA', 'Compact field count does not match its mask.');
    return result;
  }
  function base64(bytes) {
    let raw = '';
    for (let i = 0; i < bytes.length; i += 16384) raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unbase64(text) {
    check(typeof text === 'string' && /^[A-Za-z0-9_-]+$/.test(text) && text.length % 4 !== 1,
      'INVALID_SHARE', 'Malformed base64url share data.');
    let raw;
    try { raw = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4)); }
    catch { throw new Failure('INVALID_SHARE', 'Malformed base64url share data.'); }
    const bytes = Uint8Array.from(raw, ch => ch.charCodeAt(0));
    check(base64(bytes) === text, 'INVALID_SHARE', 'Noncanonical base64url share data.');
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw new Failure('INVALID_UTF8', 'Share data is not valid UTF-8.'); }
  }
  function buildCompactHash(document) {
    const doc = publicDocument(document);
    const data = { s: pack(doc.design, COMPACT_FIELDS), d: doc.design.decorations.map(p => pack(p, PIECE_FIELDS)) };
    return '#design=c4.' + base64(new TextEncoder().encode(json.stringify(data)));
  }
  function compactHash(document) {
    const hash = buildCompactHash(document);
    check(hash.length <= MAX_LINK_CHARACTERS, 'LINK_TOO_LONG', 'This compact design link is too long. Download the JSON design file instead.');
    return hash;
  }
  function legacyHash(state) {
    const snapshot = toState(publicDocument(capture(state)));
    const v = snapshot.messageStyle === 'piped' || snapshot.messageLettering === 'simple' ||
      ['ivory', 'chocolate'].includes(snapshot.messageColor) ? 3 : 2;
    const hash = '#design=' + encodeURIComponent(JSON.stringify({ v, state: snapshot }));
    check(hash.length <= LEGACY_HASH_CHARACTERS, 'LINK_TOO_LONG', 'This design link is too long. Download the JSON design file instead.');
    return hash;
  }
  function decodeHash(hash, options = {}) {
    if (typeof hash !== 'string' || !hash.startsWith('#design=')) return null;
    if (hash.startsWith('#design=c4.')) {
      check(hash.length <= MAX_LINK_CHARACTERS, 'LINK_TOO_LONG', 'This compact design link is too long.');
      const compact = json.parse(unbase64(hash.slice(11)));
      fields(compact, ['s', 'd'], ['s', 'd'], 'Compact design');
      check(Array.isArray(compact.d) && compact.d.length <= TRANSPORT_PIECES, 'CAPACITY_EXCEEDED', 'Compact design has too many pieces.');
      const design = unpack(compact.s, COMPACT_FIELDS);
      design.decorations = compact.d.map(tuple => unpack(tuple, PIECE_FIELDS));
      return validate({ format: FORMAT, version: VERSION, schema: SCHEMA, design });
    }
    check(!/^#design=c\d+\./.test(hash), 'UNSUPPORTED_VERSION', 'Unsupported compact share version.');
    check(hash.length <= LEGACY_HASH_CHARACTERS, 'LINK_TOO_LONG', 'This design link is too long.');
    let text;
    try { text = decodeURIComponent(hash.slice(8)); }
    catch { throw new Failure('INVALID_SHARE', 'Malformed URI encoding in design link.'); }
    const raw = json.parse(text);
    fields(raw, ['v', 'state'], ['v', 'state'], 'Legacy share');
    oneOf(raw.v, [1, 2, 3], 'Legacy share version');
    const document = migrateLegacy(raw.state, options);
    return publicDocument(document); // Never restore notes from public legacy links.
  }
  function share(state, baseUrl) {
    const document = publicDocument(capture(state));
    let url;
    try { url = new URL(baseUrl); } catch { throw new Failure('INVALID_URL', 'A valid Builder URL is required.'); }
    const hash = buildCompactHash(document);
    const hosted = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    url.search = ''; url.hash = hash;
    if (!hosted || url.href.length > MAX_LINK_CHARACTERS) return {
      kind: 'file', reason: hosted ? 'LINK_TOO_LONG' : 'NOT_HOSTED', text: serialize(document),
      filename: 'crazy-cake-lady-public-design.json', characters: url.href.length, limit: MAX_LINK_CHARACTERS
    };
    return { kind: 'link', url: url.href, hash };
  }
  global.BuilderDesignCodec = Object.freeze({ FORMAT, VERSION, SCHEMA, DESIGN_FIELDS, PIECE_FIELDS,
    TRANSPORT_PIECES, MAX_LINK_CHARACTERS, LEGACY_HASH_CHARACTERS,
    capture, validate, toState, publicDocument, migrateLegacy, parse, serialize, compactHash,
    legacyHash, decodeHash, share });
})(typeof window === 'object' ? window : globalThis);
