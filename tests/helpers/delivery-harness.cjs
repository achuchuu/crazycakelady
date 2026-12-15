/* Numerical/state test host. DOM, Canvas2D and GL are mocked, never browser proof. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base = require('./persistence-harness.cjs');
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
async function mountDelivery({ mockSnapshot = true } = {}) {
  const h = await base.mount();
  const Element = h.ids.get('cake-tools-status').constructor;
  Object.assign(h.context, { AbortController, TextEncoder, TextDecoder, setTimeout, clearTimeout });
  h.window.document = h.document;
  h.document.body = new Element(); h.document.readyState = 'complete';
  h.downloads = []; h.sheets = []; h.drawCalls = []; h.imageMode = 'load';
  h.context.URL = class extends URL {
    static createObjectURL(blob) { h.lastBlob = blob; return 'blob:mock-export'; }
    static revokeObjectURL() {}
  };
  const create = h.document.createElement;
  h.document.createElement = tag => {
    const element = create(tag); element.dataset = {};
    element.remove = () => {};
    element.click = () => { h.downloads.push({ href: element.href, download: element.download }); element.emit('click'); };
    if (tag === 'canvas') {
      const context = { font: '30px Arial', textAlign: 'left',
        measureText(text) { const n = Number(this.font.match(/(\d+(?:\.\d+)?)px/)?.[1]) || 30; return { width: [...String(text)].length * n * .53 }; },
        fillRect() {}, drawImage(...args) { h.previewDraw = args; },
        fillText(text, x, y) { h.drawCalls.push({ text, x, y, font: this.font, color: this.fillStyle, align: this.textAlign, width: this.measureText(text).width }); }
      };
      element.getContext = () => context; element.toDataURL = () => PNG;
      h.sheets.push(element);
    }
    return element;
  };
  h.context.Image = class {
    width = 1200; height = 900;
    set src(value) {
      this.url = value;
      queueMicrotask(() => {
        if (h.imageMode === 'load') this.onload?.();
        if (h.imageMode === 'error') this.onerror?.();
      });
    }
  };
  h.originalSnapshot = h.api.snapshot;
  if (mockSnapshot) h.api.snapshot = async (size, options) => { h.snapshotOptions = { size, ...options }; return PNG; };
  for (const file of ['cart-store', 'builder-design-sheet', 'builder-delivery'])
    vm.runInContext(fs.readFileSync(path.join(base.root, 'js', file + '.js'), 'utf8'), h.context);
  h.delivery = h.window.BuilderDelivery; h.cart = h.window.CartStore; h.codec = h.window.BuilderDesignCodec;
  h.Element = Element;
  return h;
}
function mixedState(h, { count = 20, shape = 'round', tiers = 5 } = {}) {
  const ids = ['rose', 'lemon', 'birthday_topper', 'butterfly', 'rosette', 'orchid', 'mango', 'number_candle', 'plaque', 'shell',
    'tulip', 'grapes', 'spiral_candle', 'ribbon_bow', 'swag', 'hydrangea', 'strawberry', 'star_topper', 'macaron', 'bow'];
  const initial = base.makeState(h, 0);
  const pieces = [];
  for (let offset = 0; offset < count; offset += 20) {
    const raw = Array.from({ length: Math.min(20, count - offset) }, (_, n) => {
      const i = offset + n, definition = h.window.DecorationCatalog.get(ids[i % ids.length]);
      const variants = Object.values(definition.variants), variant = variants[i % variants.length];
      const side = i % 2 === 1 && variant.placement.surfaces.includes('side');
      return { id: 'mixed-' + i, type: definition.id, variant: variant.id,
        ...(i % 4 ? { tier: i % tiers + 1 } : {}), surface: side ? 'side' : 'top',
        x: 23.45678901234567 + i % 41, y: 32.12345678901234 + i % 23,
        ...(side ? { u: (i % 37 + .123456789) / 38, v: .4321987654321 } : {}),
        scale: (variant.placement.suggestedScaleRange[0] + variant.placement.suggestedScaleRange[1]) / 2,
        rotation: i * 17 % 360, tilt: Math.min(7, variant.placement.suggestedTiltDegrees),
        ...(variant.tintMaterial ? { tint: '#A17B69' } : {}) };
    });
    pieces.push(...h.api.normalizeDesign({ ...initial, shape, tiers, decorations: raw }).decorations);
  }
  return { ...initial, shape, tiers, decorations: pieces, selectedId: pieces[0]?.id || null,
    message: 'A'.repeat(28) + '\ud83c\udf82', notes: 'PRIVATE-' + 'n'.repeat(292) };
}
function mountCartUI(h) {
  const E = h.Element;
  const selectors = new Map(['.cart-empty', '.cart-full', '.cart-list', '.cart-total', '.inquiry-result', '.copy-status',
    '.copy-message', '.clear-cart', '.cart-storage-status', '.cart-recovery', '.receipt__lines', '.receipt__total-value', '.receipt__inquiry', '.receipt__moment-value']
    .map(key => [key, new E()]));
  const ids = new Map(['inquiry-form', 'inquiry-name', 'inquiry-date', 'inquiry-time', 'inquiry-notes', 'inquiry-text',
    'inquiry-name-error', 'inquiry-date-error', 'inquiry-time-error'].map(key => [key, new E()]));
  for (const node of [...selectors.values(), ...ids.values()]) { node.dataset = {}; node.value = ''; node.select = () => {}; node.querySelector = () => new E(); }
  for (const [id, node] of ids) node.id = id;
  const d = new E(); d.activeElement = { dataset: {} }; d.body = new E();
  d.querySelector = s => selectors.get(s); d.getElementById = id => ids.get(id); d.querySelectorAll = () => [];
  d.createElement = tag => Object.assign(new E(), { tagName: tag.toUpperCase(), dataset: {}, remove() {}, click() {} });
  d.dispatchEvent = e => d.emit(e.type, e);
  Object.assign(h.context, { document: d, CartStore: h.cart, navigator: {}, confirm: () => true });
  vm.runInContext(fs.readFileSync(path.join(base.root, 'js/cart.js'), 'utf8'), h.context);
  return { selectors, ids, document: d };
}
module.exports = { ...base, mountDelivery, mixedState, mountCartUI, PNG };
