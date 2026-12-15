/* Focused Builder integration host, adapted from the existing DOM fixture in
 * cake-renderer.test.cjs. Real Builder/catalog/placement code; no GPU or browser
 * claims. The renderer is a call-counting boundary double, not a replacement. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const clone = value => JSON.parse(JSON.stringify(value));

function createHost({ overrides = {}, configure = null } = {}) {
  let document;
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {};
      this.dataset = {}; this.listeners = new Map(); this._text = ''; this.value = '';
      this.hidden = false; this.disabled = false; this.parentElement = null;
      this.replacements = 0; this.attributeWrites = 0;
      this.style = { setProperty(name, value) { this[name] = value; } };
      const classes = new Set();
      this.classList = {
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        contains: name => classes.has(name),
        toggle(name, force = !classes.has(name)) { force ? classes.add(name) : classes.delete(name); return force; }
      };
    }
    addEventListener(name, callback) {
      if (!this.listeners.has(name)) this.listeners.set(name, new Set());
      this.listeners.get(name).add(callback);
    }
    removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
    emit(type, detail = {}) {
      const event = { type, target: this, preventDefault() { this.prevented = true; }, ...detail };
      for (const fn of this.listeners.get(type) || []) fn(event);
      return event;
    }
    setAttribute(name, value) { this.attributeWrites++; this.attributes[name] = String(value); }
    getAttribute(name) { return this.attributes[name] ?? null; }
    removeAttribute(name) { delete this.attributes[name]; }
    appendChild(node) {
      if (node.fragment) { [...node.children].forEach(child => this.appendChild(child)); return node; }
      node.remove(); node.parentElement = this; this.children.push(node); return node;
    }
    append(...nodes) { nodes.forEach(node => this.appendChild(node)); }
    remove() {
      if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(node => node !== this);
      this.parentElement = null;
    }
    replaceChildren(...nodes) {
      this.replacements++;
      this.children.forEach(node => { node.parentElement = null; }); this.children = []; this._text = '';
      this.append(...nodes);
    }
    get textContent() { return this._text + this.children.map(node => node.textContent).join(''); }
    set textContent(value) { this.replaceChildren(); this._text = String(value); }
    get options() { return this.children; }
    focus() { document.activeElement = this; }
    select() {}
    click() { this.emit('click'); }
    scrollIntoView() {}
    closest() { return null; }
    querySelector() { return null; }
    querySelectorAll() { return []; }
  }
  document = new Element('document'); document.documentElement = new Element('html');
  document.body = new Element('body'); document.hidden = false;
  const ids = new Map();
  const markup = fs.readFileSync(path.join(root, 'builder.html'), 'utf8');
  for (const match of markup.matchAll(/<([a-z0-9-]+)\b[^>]*\bid="([^"]+)"[^>]*>/gi)) {
    const element = new Element(match[1]); element.id = match[2];
    element.parentElement = new Element('label');
    ids.set(element.id, element);
    if (/data-visual="true"/.test(match[0])) element.setAttribute('data-visual', 'true');
  }
  const rootElement = new Element();
  const names = ['size', 'filling', 'color', 'decorations', 'message', 'review'];
  const panels = names.map(name => ids.get('cake-step-' + name));
  const steps = names.map(() => new Element('button'));
  rootElement.querySelectorAll = selector => selector === '[data-builder-panel]' ? panels
    : selector === '[data-builder-step]' ? steps : [];
  panels.forEach(panel => { const heading = new Element('h3'); panel.querySelector = () => heading; });
  document.createElement = tag => new Element(tag);
  document.createDocumentFragment = () => Object.assign(new Element(), { fragment: true });
  document.querySelector = selector => selector === '.cake-builder' ? rootElement : null;
  document.getElementById = id => ids.get(id) || null;
  const events = [], drawing = { clears: 0, clearRect() { this.clears++; }, fillRect() {}, fillText() {} };
  ids.get('cake-filling-slice').getContext = () => drawing;
  document.dispatchEvent = event => { events.push(event); document.emit(event.type, event); };
  const records = new Map(), window = new Element('window');
  Object.assign(window, { location: { href: 'http://example.test/builder.html', hash: '', protocol: 'http:' },
    innerHeight: 900, localStorage: { getItem: key => records.get(key) ?? null,
      setItem: (key, value) => records.set(key, value) } });
  const context = vm.createContext({ window, document, URL, console,
    getComputedStyle: () => ({ getPropertyValue: () => '#F6E1DC' }),
    CustomEvent: class { constructor(type, options = {}) { this.type = type; this.detail = options.detail; } }
  });
  const load = file => vm.runInContext(overrides[file] ?? fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
  for (const name of ['builder-data', 'builder-catalog', 'cake-models', 'decoration-pack-data',
    'decoration-catalog', 'cake-decoration-assets', 'decoration-contact-data', 'decoration-placement', 'builder-customization']) load('js/' + name + '.js');
  let renderer;
  window.CakeRenderer = class {
    constructor() { renderer = this; this.updates = []; this.projections = 0; this.ready = Promise.resolve(); this.view = { yaw: 0, pitch: 0, zoom: 1 }; }
    update(state) { this.updates.push(clone(state)); return Promise.resolve(); }
    projectDecoration(piece) { this.projections++; return { visible: true, x: piece.x, y: piece.y }; }
    getView() { return { ...this.view }; }
    rotateYaw(value) { this.view.yaw += value; }
    rotatePitch(value) { this.view.pitch += value; }
    adjustZoom(value) { this.view.zoom += value; }
    resetView() { this.view = { yaw: 0, pitch: 0, zoom: 1 }; }
    fitView() {}
    dispose() { this.disposed = true; }
    waitForDecorationAssets() { return Promise.resolve(); }
    snapshot() { return 'data:image/png;base64,fixture'; }
  };
  // Optional integration fixture setup; existing tests keep the same boundary double.
  configure?.({ window, document, ids, context, load, Element });
  load('js/builder.js'); load('js/builder-workspace.js');
  const api = window.Builder;
  function add(type = 'rose', id = 'piece-' + (api.getState().decorations.length + 1)) {
    const state = api.getState(), result = window.DecorationPlacement.find(state, { type, id });
    if (!result.piece) throw Error('Fixture placement failed: ' + result.reason);
    api.setState({ ...state, decorations: [...state.decorations, result.piece], selectedId: id });
    return id;
  }
  return { api, window, document, ids, events, renderer, records, drawing, add, load, context, Element, clone };
}
module.exports = { createHost, clone };
