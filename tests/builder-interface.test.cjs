/* Workspace 5: native Node unit/source-contract checks, NOT a layout engine or a
 * WebGL/browser acceptance result. Run with node --test tests/*.test.cjs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { normalizeSearch, matchesSearch, describeAsset, mount } = require('../js/builder-interface.js');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const catalogContext = vm.createContext({ window: {} });
for (const file of ['js/decoration-pack-data.js', 'js/decoration-catalog.js']) vm.runInContext(read(file), catalogContext);
const catalog = catalogContext.window.DecorationCatalog;

class Element {
  constructor(tag = 'div', doc) {
    this.tagName = tag.toUpperCase(); this.ownerDocument = doc; this.children = [];
    this.attributes = new Map(); this.events = new Map(); this._text = '';
    this.hidden = false; this.value = ''; this.open = false; this.complete = false;
    this.classList = {
      add: name => { this.className = [this.className, name].filter(Boolean).join(' '); },
      contains: name => this.className.split(' ').includes(name)
    };
  }
  get id() { return this.getAttribute('id') || ''; }
  set id(value) { this.setAttribute('id', value); }
  get className() { return this.getAttribute('class') || ''; }
  set className(value) { this.setAttribute('class', value); }
  get textContent() { return this._text + this.children.map(node => node.textContent).join(''); }
  set textContent(value) { this._text = String(value); this.children = []; }
  appendChild(child) { this.children.push(child); child.parentNode = this; return child; }
  append(...nodes) { nodes.forEach(node => this.appendChild(node)); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  hasAttribute(name) { return this.attributes.has(name); }
  removeAttribute(name) { this.attributes.delete(name); }
  toggleAttribute(name, force) { if (force) this.setAttribute(name, ''); else this.removeAttribute(name); }
  matches(selector) {
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    if (selector.startsWith('#')) return this.id === selector.slice(1);
    const attr = selector.match(/^\[([^=\]]+)(?:="([^\"]*)")?\]$/);
    if (attr) return this.hasAttribute(attr[1]) && (attr[2] === undefined || this.getAttribute(attr[1]) === attr[2]);
    return this.tagName === selector.toUpperCase();
  }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  addEventListener(type, callback, capture = false) {
    if (!this.events.has(type)) this.events.set(type, []);
    this.events.get(type).push({ callback, capture: Boolean(capture) });
  }
  removeEventListener(type, callback) { this.events.set(type, (this.events.get(type) || []).filter(item => item.callback !== callback)); }
  emit(type, extra = {}) {
    const event = { target: this, prevented: false, preventDefault() { this.prevented = true; }, ...extra };
    const chain = []; for (let node = this; node; node = node.parentNode) chain.push(node);
    for (const node of [...chain].reverse()) for (const item of node.events.get(type) || []) if (item.capture) item.callback(event);
    for (const node of chain) for (const item of node.events.get(type) || []) if (!item.capture) item.callback(event);
    return event;
  }
  click() { return this.emit('click'); }
  focus() { this.ownerDocument.activeElement = this; }
  scrollIntoView(options) { this.scrollOptions = options; }
}
function host() {
  const doc = new Element('document'); doc.ownerDocument = doc;
  doc.createElement = tag => new Element(tag, doc);
  doc.getElementById = id => doc.querySelector('#' + id);
  const root = doc.appendChild(doc.createElement('section')); root.className = 'cake-builder';
  const node = (id, tag = 'div', parent = root) => { const n = doc.createElement(tag); n.id = id; parent.appendChild(n); return n; };
  const state = { decorations: [], selectedId: null };
  const win = new Element('window', doc); const microtasks = [], observers = [], focusSteps = [];
  win.queueMicrotask = fn => microtasks.push(fn);
  win.Builder = { getState: () => structuredClone(state), setState: () => { throw Error('UI must not change authoritative state'); } };
  win.DecorationCatalog = catalog;
  win.BuilderWorkspace = { focusStep: heading => { focusSteps.push(heading.id); heading.focus(); return true; } };
  win.MutationObserver = class {
    constructor(fn) { this.fn = fn; this.disconnected = false; observers.push(this); }
    observe(target, options) { this.target = target; this.options = options; }
    disconnect() { this.disconnected = true; }
  };
  const palette = node('cake-decoration-palette');
  const categories = node('cake-decoration-categories');
  const cardMap = new Map(); let originalAdds = 0;
  for (const asset of catalog.entries) {
    const card = doc.createElement('button'); card.className = 'cake-builder__decoration-choice';
    card.hidden = asset.category !== 'flowers'; card.setAttribute('aria-label', 'Add ' + asset.name + ' - Studio quote');
    const img = doc.createElement('img'); img.setAttribute('src', asset.thumbnail);
    const title = doc.createElement('strong'); title.textContent = asset.name;
    const price = doc.createElement('span'); price.textContent = 'Studio quote';
    card.append(img, title, price); palette.appendChild(card); cardMap.set(asset.id, card);
    card.addEventListener('click', () => { originalAdds++; });
  }
  const categoryMap = new Map();
  for (const category of catalog.categories.filter(item => catalog.entries.some(asset => asset.category === item.id))) {
    const button = doc.createElement('button'); button.textContent = category.name;
    button.setAttribute('aria-pressed', String(category.id === 'flowers'));
    button.addEventListener('click', () => {
      for (const [id, control] of categoryMap) control.setAttribute('aria-pressed', String(id === category.id));
      for (const asset of catalog.entries) cardMap.get(asset.id).hidden = asset.category !== category.id;
    });
    categories.appendChild(button); categoryMap.set(category.id, button);
  }
  node('cake-decoration-search-tools'); node('cake-decoration-search', 'input');
  node('cake-decoration-search-clear', 'button'); node('cake-catalog-results', 'p'); node('cake-catalog-empty', 'p');
  const inspector = node('cake-selection-region', 'section');
  node('cake-selection-heading', 'h4', inspector); node('cake-selected-thumbnail', 'img', inspector);
  const controls = node('cake-decoration-position', 'div', inspector); controls.hidden = true;
  node('cake-decoration-remove', 'button', controls);
  node('cake-decoration-selected', 'p', inspector); node('cake-selection-summary', 'p'); node('cake-edit-selection', 'button');
  const pieces = node('cake-piece-list', 'details'); node('cake-decoration-list', 'div', pieces);
  const feedback = node('cake-interface-feedback');
  for (const id of ['cake-tools-status', 'tools-status', 'cake-decoration-placement-status']) node(id, 'p', feedback).setAttribute('role', 'status');
  const step = node('decoration-step', 'button'); step.setAttribute('data-builder-step', '3');
  const panel = node('cake-step-decorations', 'section'); panel.setAttribute('data-builder-panel', ''); panel.hidden = true;
  node('cake-step-decorations-heading', 'h3', panel);
  const otherPanel = node('cake-step-size', 'section'); otherPanel.setAttribute('data-builder-panel', '');
  node('cake-step-size-heading', 'h3', otherPanel);
  step.addEventListener('click', () => { panel.hidden = false; otherPanel.hidden = true; });
  node('cake-jump-options', 'button');
  const ui = mount(doc, win);
  const visible = () => [...cardMap].filter(([,c]) => !c.hidden && !c.hasAttribute('data-interface-filtered')).map(([id]) => id);
  return { doc, win, state, ui, observers, microtasks, focusSteps, root, cards: cardMap, categories: categoryMap,
    $: doc.getElementById, visible, originalAdds: () => originalAdds,
    flush: () => { microtasks.splice(0).forEach(fn => fn()); },
    search: query => { doc.getElementById('cake-decoration-search').value = query; doc.getElementById('cake-decoration-search').emit('input'); },
    select(id, type = 'rose', variant = 'standard') {
      state.decorations = id ? [{ id, type, variant }] : []; state.selectedId = id;
      controls.hidden = !id;
      doc.getElementById('cake-decoration-selected').textContent = id ? 'Selected: ' + type + ' 1' : '';
      doc.emit('builder:change');
    }
  };
}

test('search handles case, whitespace, accents and literal punctuation without regex or HTML interpretation', () => {
  assert.equal(normalizeSearch('  CAF\u00c9  ROSE '), 'cafe rose');
  assert.equal(matchesSearch('Cherry Blossom - standard', 'BLOSSOM cherry'), true);
  assert.equal(matchesSearch('Rose', '<script>'), false);
  assert.equal(matchesSearch('Rose', '.*'), false);
  assert.equal(matchesSearch('Rose', ''), true);
  assert.equal(matchesSearch('a'.repeat(200) + ' wedge', 'wedge'), true);
});
test('the real registry indexes all 57 entries and 101 variants without mutation', () => {
  const before = JSON.stringify(catalog.entries);
  assert.equal(catalog.entries.length, 57);
  assert.equal(new Set(catalog.entries.map(asset => asset.name)).size, 57, 'catalog titles must remain unique for the existing-card adapter');
  assert.equal(catalog.entries.reduce((n, asset) => n + describeAsset(asset, asset.name).variantCount, 0), 101);
  for (const asset of catalog.entries) for (const v of Object.values(asset.variants)) {
    assert.ok(matchesSearch(describeAsset(asset, asset.name).text, v.name || v.id), asset.id + '/' + v.id);
  }
  assert.equal(JSON.stringify(catalog.entries), before);
});
test('mount preserves every original Add handler, category hidden flags and price label', () => {
  const h = host(); assert.equal(h.visible().length, 15);
  h.cards.get('rose').click(); assert.equal(h.originalAdds(), 1);
  assert.equal(h.cards.get('rose').querySelector('span').textContent, 'Studio quote');
  const hidden = [...h.cards.values()].map(card => card.hidden);
  h.search('rose'); assert.deepEqual(h.visible(), ['rose', 'rosebud']);
  assert.deepEqual([...h.cards.values()].map(card => card.hidden), hidden);
  assert.equal(h.$('cake-catalog-results').textContent, '2 matches in Flowers');
});
test('category changes keep the query and restrict matches to real variants in that category', () => {
  const h = host(); h.search('half'); assert.equal(h.visible().length, 0);
  h.categories.get('fruit').click();
  assert.ok(h.visible().includes('lemon')); assert.ok(!h.visible().includes('rose'));
  assert.equal(h.$('cake-decoration-search').value, 'half');
  assert.ok(h.cards.get('lemon').getAttribute('aria-label').includes('4 variants'));
  assert.equal(h.cards.get('rose').querySelector('.cake-interface__variants'), null);
});
test('no-result messages, Clear and Escape restore the category without design/history writes', () => {
  const h = host(); const original = JSON.stringify(h.state);
  h.search('not-a-real-decoration'); assert.equal(h.$('cake-catalog-empty').hidden, false);
  assert.match(h.$('cake-catalog-empty').textContent, /Clear the search/);
  h.$('cake-decoration-search-clear').click();
  assert.equal(h.doc.activeElement, h.$('cake-decoration-search'));
  assert.equal(h.visible().length, 15); assert.equal(h.$('cake-catalog-empty').hidden, true);
  h.search('rose'); const e = h.$('cake-decoration-search').emit('keydown', { key: 'Escape' });
  assert.equal(e.prevented, true); assert.equal(h.visible().length, 15);
  assert.equal(JSON.stringify(h.state), original);
});
test('selection uses the actual variant thumbnail and focus jump routes through the existing step', () => {
  const h = host(); h.select('d-1', 'lemon', 'half');
  assert.equal(h.$('cake-selection-region').hidden, false);
  assert.equal(h.$('cake-edit-selection').hidden, false);
  assert.equal(h.$('cake-selected-thumbnail').getAttribute('src'), catalog.variant(catalog.get('lemon'), 'half').thumbnail);
  h.$('cake-edit-selection').click();
  assert.equal(h.$('cake-step-decorations').hidden, false);
  assert.equal(h.doc.activeElement.id, 'cake-selection-heading');
  assert.deepEqual(h.focusSteps, ['cake-selection-heading']);
});
test('deselection and reselection of the same piece does not leave its thumbnail hidden', () => {
  const h = host(); h.select('d-1'); h.select(null); h.select('d-1');
  assert.equal(h.$('cake-selected-thumbnail').hidden, false);
  h.$('cake-selected-thumbnail').emit('error'); assert.equal(h.$('cake-selected-thumbnail').hidden, true);
  h.doc.emit('builder:change'); assert.equal(h.$('cake-selected-thumbnail').hidden, true);
  h.select('d-2', 'lemon', 'whole'); assert.equal(h.$('cake-selected-thumbnail').hidden, false);
});
test('failed catalog thumbnails keep truthful text and the original Add action', () => {
  const h = host(); const card = h.cards.get('rose'); const image = card.querySelector('img');
  image.emit('error'); image.emit('error');
  assert.equal(image.hidden, true);
  assert.equal(card.querySelectorAll('.cake-interface__image-missing').length, 1);
  assert.equal(card.querySelector('.cake-interface__image-missing').textContent, 'No thumbnail');
  card.click(); assert.equal(h.originalAdds(), 1);
});
test('delete restores keyboard focus to search, or to an existing piece without selecting it', () => {
  const h = host(); h.select('d-1'); const remove = h.$('cake-decoration-remove');
  remove.addEventListener('click', () => h.select(null));
  remove.focus(); remove.click(); h.flush(); assert.equal(h.doc.activeElement.id, 'cake-decoration-search');
  const other = h.doc.createElement('button'); other.textContent = 'Lemon 1';
  h.$('cake-decoration-list').appendChild(other); h.select('d-1');
  remove.focus(); remove.click(); h.flush();
  assert.equal(h.$('cake-piece-list').open, true); assert.equal(h.doc.activeElement, other);
  assert.equal(h.state.selectedId, null);
});
test('empty and error feedback use the original owner-written status strings', () => {
  const h = host(); assert.equal(h.$('cake-interface-feedback').hidden, true);
  h.$('cake-decoration-placement-status').textContent = 'No space at the requested size.';
  h.ui.refreshFeedback(); assert.equal(h.$('cake-interface-feedback').hidden, false);
  assert.equal(h.$('cake-decoration-placement-status').textContent, 'No space at the requested size.');
});
test('twenty pieces and long labels are not truncated or rewritten by the presentation module', () => {
  const h = host(); const pieces = Array.from({ length: 20 }, (_, n) => ({ id: 'd-' + n, type: 'rose', variant: 'standard' }));
  h.state.decorations = pieces; h.state.selectedId = 'd-19'; h.$('cake-decoration-position').hidden = false;
  const label = 'Selected: ' + 'Long decoration name '.repeat(30);
  h.$('cake-decoration-selected').textContent = label; h.doc.emit('builder:change');
  assert.equal(h.$('cake-selection-summary').textContent, label);
  assert.deepEqual(h.state.decorations, pieces);
});
test('pagehide cleanup respects back-forward cache and removes observers/listeners only on disposal', () => {
  const h = host(); h.win.emit('pagehide', { persisted: true });
  assert.ok(h.observers.every(o => !o.disconnected));
  h.win.emit('pagehide', { persisted: false });
  assert.ok(h.observers.every(o => o.disconnected));
  const before = h.$('cake-catalog-results').textContent;
  h.search('rose'); assert.equal(h.$('cake-catalog-results').textContent, before);
  h.ui.dispose(); // idempotent
});
test('HTML has unique IDs, complete label targets, unchanged six-step contract, supported Redo and no inert drag/group controls', () => {
  const html = read('builder.html');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const match of html.matchAll(/\b(?:for|aria-controls|aria-labelledby|aria-describedby)="([^"]+)"/g)) {
    for (const id of match[1].split(/\s+/)) assert.ok(ids.includes(id), 'Missing target: ' + id);
  }
  assert.equal((html.match(/data-builder-panel\b/g) || []).length, 6);
  assert.equal((html.match(/data-builder-step="/g) || []).length, 6);
  assert.ok(html.indexOf('id="cake-selection-region"') < html.indexOf('id="cake-decoration-palette"'));
  assert.match(html, /id="cake-viewport" role="region" tabindex="0"/);
  assert.match(html, /<button id="redo-btn"[^>]*type="button"[^>]*disabled>Redo<\/button>/);
  assert.doesNotMatch(html, /id="(?:cake-drag-mode|cake-group-selected)"/);
  assert.match(html, /Downloads include private notes\. Share links omit notes but include your cake message/);
});
test('presentation source does not write state/storage or intercept renderer pointer/touch input', () => {
  const source = read('js/builder-interface.js');
  assert.doesNotMatch(source, /\.setState\s*\(|localStorage|sessionStorage|new\s+CakeRenderer|preventDefault\([^)]*pointer|setPointerCapture/);
  assert.doesNotMatch(source, /['"](?:pointerdown|pointermove|touchstart|touchmove|wheel)['"]/);
  assert.match(read('css/builder.css'), /touch-action:\s*none/);
  const studio = read('css/builder-studio.css');
  // Only the mobile price bar is viewport-fixed. Keep pointer surfaces in flow.
  assert.match(studio, /@media\s*\(max-width:\s*900px\)\s*\{[^@]*?\.cake-builder__step-footer\s*\{\s*position:\s*fixed/);
  assert.equal(studio.match(/position:\s*fixed/g)?.length, 1);
  assert.match(read('css/builder-studio.css'), /data-interface-filtered/);
});
test('new DOM module is after its dependencies and all local script/style paths exist', () => {
  const html = read('builder.html');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(match => match[1].split('?')[0]);
  assert.ok(scripts.indexOf('js/builder-interface.js') > scripts.indexOf('js/builder-studio.js'));
  for (const file of scripts) assert.ok(fs.existsSync(path.join(root, file)), file);
  for (const match of html.matchAll(/href="(css\/[^"?]+)(?:\?[^"]*)?"/g)) assert.ok(fs.existsSync(path.join(root, match[1])));
});

test('reindexing existing cards does not duplicate badges or original labels', () => {
  const h = host();
  const observer = h.observers.find(item => item.target === h.$('cake-decoration-palette'));
  const before = h.cards.get('lemon').getAttribute('aria-label');
  observer.fn(); observer.fn();
  assert.equal(h.cards.get('lemon').getAttribute('aria-label'), before);
  assert.equal(h.cards.get('lemon').querySelectorAll('.cake-interface__variants').length, 1);
  assert.equal(h.cards.get('lemon').querySelectorAll('.cake-interface__add-label').length, 1);
});
test('studio text meets the documented 4.5 contrast target on paper, cream and the warm stage', () => {
  const css = read('css/builder-studio.css'), base = read('css/base.css');
  const color = name => base.match(new RegExp('--color-' + name + ':\\s*(#[A-Fa-f0-9]{6})'))[1];
  const paper = css.match(/--studio-paper:\s*(#[A-Fa-f0-9]{6})/)[1];
  const luminance = hex => hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const studioColor = name => css.match(new RegExp('--studio-' + name + ':\\s*(#[A-Fa-f0-9]{6})'))[1];
  for (const foreground of ['text','muted','accent-strong']) for (const background of [paper,color('cream')]) {
    const values = [luminance(color(foreground)), luminance(background)].sort((a,b) => a-b);
    assert.ok((values[1] + .05) / (values[0] + .05) >= 4.5, foreground + '/' + background);
  }
  for (const ink of [color('text'), studioColor('ink-muted'), studioColor('ink-accent')]) {
    const floor = luminance('#ead8ce');
    assert.ok((floor + .05) / (luminance(ink) + .05) >= 4.5, ink + '/stage edge');
  }
  assert.match(css, /\.cake-studio \.cake-builder__preview \{[^}]*background: radial-gradient/);
});

// Display:none feedback must not cause the options/footer to auto-place in the
// wrong rows. This verifies the CSS contract, not computed browser dimensions.
test('bounded layout assigns rows explicitly even when feedback is hidden', () => {
  const css = read('css/builder-studio.css');
  for (const [selector, row] of [['cake-builder__steps', 1], ['cake-interface__feedback', 3],
    ['cake-studio__options', 2], ['cake-builder__step-footer', 4]]) {
    assert.match(css, new RegExp('\\.cake-studio--bounded \\.' + selector + ' \\{[^}]*grid-row: ' + row + ';'), selector);
  }
});
