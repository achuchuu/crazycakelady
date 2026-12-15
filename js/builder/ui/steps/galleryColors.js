// lets customers recolor individual parts of a gallery cake
import { GalleryCakes } from '../../logic/gallery.js';
import { Builder } from '../../state/api.js';
import { BuilderChoices } from '../components/choices.js';
import { COLORS } from '../../data/options.js';

const host = document.getElementById('cake-gallery-colors');
const notes = document.getElementById('cake-reference-notes');
const gallery = GalleryCakes, api = Builder;
const size = document.getElementById('cake-gallery-size');
const preview = document.getElementById('preview-heading');
const defaultHeading = preview.textContent;
let current;

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function button(text, action, label) {
  const el = element('button', text);
  el.type = 'button';
  if (label) el.setAttribute('aria-label', label);
  if (action) el.addEventListener('click', action);
  return el;
}

// group parts by name so related pieces are easy to find
function partButtons(cake, list, select) {
  const buttons = new Map();
  const groups = new Map();
  for (const part of cake.parts) {
    if (!groups.has(part.group)) {
      const group = element('div');
      group.append(element('strong', part.group.replace(/^./, s => s.toUpperCase())));
      list.append(group);
      groups.set(part.group, group);
    }
    const item = button(part.label);
    item.dataset.part = part.partId;
    buttons.set(part.partId, item);
    groups.get(part.group).append(item);
  }
  list.addEventListener('click', event => {
    const item = event.target.closest('button[data-part]');
    if (item) select(item.dataset.part);
  });
  return buttons;
}

function colorPalette(palette, paint) {
  const syncPalette = BuilderChoices.group(palette, 'Cake part color', '', item => paint(item.dataset.hex));
  for (const { hex, name } of COLORS) {
    const swatch = button('', null, name);
    const dot = element('span');
    dot.style.backgroundColor = hex;
    swatch.append(dot);
    swatch.dataset.hex = hex;
    swatch.title = name;
    palette.append(swatch);
  }
  return syncPalette;
}

// a part without a color choice uses the original model color
function syncParts(cake, buttons, colors, selected) {
  for (const part of cake.parts) {
    const item = buttons.get(part.partId);
    item.style.setProperty('--part', colors[part.partId] || part.defaultColor);
    item.setAttribute('aria-pressed', String(selected === part));
  }
}

function colorsPanel(cake) {
  let selected, overrides;
  const details = element('details'), summary = element('summary', 'Colors');
  const list = element('div', null, 'ref-parts'), editor = element('div', null, 'ref-editor');
  const partLabel = element('strong'), palette = element('div', null, 'design-swatches');
  const custom = element('input');
  custom.type = 'color';
  custom.setAttribute('aria-label', 'Custom part color');

  function change(colors) {
    const state = api.getState();
    if (state.inspiredBy?.id !== cake.id) return;
    state.inspiredBy = { id: cake.id, partColors: colors };
    api.setState(state, { label: 'Edit cake colors' });
  }

  function paint(value) {
    const next = { ...overrides };
    if (value) next[selected.partId] = value.toUpperCase();
    else delete next[selected.partId];
    change(next);
  }
  const syncPalette = colorPalette(palette, paint);
  custom.addEventListener('change', () => paint(custom.value));
  const reset = button('Reset part', () => paint(null));
  const resetAll = button('Reset all', () => change({}));
  const actions = element('div', null, 'ref-actions');
  actions.append(custom, reset, resetAll);
  editor.append(partLabel, palette, actions);
  editor.hidden = true;

  function sync(colors) {
    overrides = colors;
    syncParts(cake, buttons, colors, selected);
    if (selected) {
      const color = colors[selected.partId] || selected.defaultColor;
      partLabel.textContent = selected.label;
      custom.value = color;
      syncPalette(el => el.dataset.hex === color.toUpperCase());
      reset.disabled = !colors[selected.partId];
    }
    resetAll.disabled = !Object.keys(colors).length;
  }
  // bring the matching row into view after a tap on the cake
  function select(id) {
    selected = cake.parts.find(part => part.partId === id);
    if (!selected) return;
    details.open = true;
    editor.hidden = false;
    sync(overrides);
    const item = buttons.get(id);
    list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.offsetHeight / 2;
  }
  const buttons = partButtons(cake, list, select);
  details.append(summary, editor, list);
  details.open = true;
  host.replaceChildren(element('p', 'Choose a part on the cake or in the list.', 'hint'), details);
  return { id: cake.id, sync, select };
}

function render(ref) {
  if (current?.id !== ref?.id) {
    const cake = gallery.get(ref?.id);
    host.replaceChildren();
    current = cake && colorsPanel(cake);
    preview.textContent = cake?.title || defaultHeading;
    document.getElementById('cake-gallery-title').textContent = cake?.title || '';
    document.getElementById('cake-gallery-shape').textContent = cake?.shapeLabel || '';
    document.getElementById('cake-gallery-tiers').textContent = cake?.size.tiers || '';
    document.getElementById('cake-shape-options').closest('.cake-builder__input').hidden = !!cake;
    document.getElementById('cake-size-controls').hidden = !!cake;
  }
  notes.textContent = gallery.notes(ref).join('\n');
  size.hidden = notes.hidden = host.hidden = !ref;
  current?.sync(ref.partColors);
}

// remove the gallery link when switching so refresh keeps a custom cake
export function mountGalleryColors() {
  document.getElementById('cake-switch-custom').addEventListener('click', () => {
    api.switchToCustomCake();
    const url = new URL(location.href);
    if (url.searchParams.has('from')) {
      url.searchParams.delete('from');
      window.history.replaceState(window.history.state, '', url);
    }
    document.getElementById('cake-step-size-heading').focus({ preventScroll: true });
  });
  document.getElementById('cake-viewport').addEventListener('gallery:part', ({ detail }) => {
    if (!current || current.id !== detail.id) return;
    if (api.getStep() !== 2) document.getElementById('cake-step-button-color').click();
    current.select(detail.partId);
  });
  document.addEventListener('builder:change', ({ detail }) => {
    if (detail.changes.fields.includes('inspiredBy')) render(detail.state.inspiredBy);
  });
  const cake = gallery.get(new URLSearchParams(location.search).get('from'));
  if (cake && !location.hash && !api.getRevision()) {
    api.setState({ ...api.getState(), ...cake.starter, inspiredBy: { id: cake.id, partColors: {} } }, { label: 'Customize Gallery cake' });
  } else render(api.getState().inspiredBy);
}
