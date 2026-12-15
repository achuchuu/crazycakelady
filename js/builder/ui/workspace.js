// connects undo, redo, shortcuts and saved designs
import { Builder } from '../state/api.js';
import { BuilderPersistence } from '../storage/localDesigns.js';
import { feedback } from './feedback.js';
import { DecorationCatalog } from '../logic/decorations.js';
import { DecorationPlacement } from '../logic/placement.js';

const api = Builder;
const root = document.querySelector('.cake-builder');
const byId = id => document.getElementById(id);
const persistence = BuilderPersistence;
let serial = 0;
const say = message => {
  if (feedback) feedback(message, 'tools-status');
  else byId('tools-status').textContent = message;
};
const sayPlacement = message => {
  const status = byId('cake-decoration-placement-status');
  if (status && feedback) feedback(message, status.id);
  else if (status) status.textContent = message;
  else say(message);
};

function greeneryFull(state, piece) {
  const registry = DecorationCatalog;
  return registry?.get(piece?.type)?.category === 'foliage' &&
    registry.foliageCount(state.decorations) >= registry.foliageLimit;
}

function updateButtons(state = api.getState()) {
  const history = api.getHistoryStatus();
  byId('undo-btn').disabled = !history.canUndo;
  if (byId('redo-btn')) byId('redo-btn').disabled = !history.canRedo;
  byId('duplicate-btn').disabled = state.decorations.length >= api.getLimits().decorations ||
    !state.decorations.some(piece => piece.id === state.selectedId && !greeneryFull(state, piece));
}

function undo() {
  const cancelling = Boolean(api.getInteraction());
  if (!api.undo()) return false;
  updateButtons();
  say(cancelling ? 'Current edit cancelled.' : 'Last design change undone.');
  return true;
}

function redo() {
  const cancelling = Boolean(api.getInteraction());
  if (!api.redo()) return false;
  updateButtons();
  say(cancelling ? 'Current edit cancelled.' : 'Last design change redone.');
  return true;
}

// a copy needs a new id and an open place on the cake
function duplicate() {
  if (api.getStep?.() === 5 || api.getInteraction()) return false;
  const state = api.getState();
  const selected = state.decorations.find(piece => piece.id === state.selectedId);
  if (!selected || greeneryFull(state, selected)) return false;
  if (state.decorations.length >= api.getLimits().decorations) {
    sayPlacement(DecorationPlacement.limitMessage(api.getLimits().decorations));
    return false;
  }
  const placement = DecorationPlacement;
  let id;
  do { id = 'copy-' + Date.now().toString(36) + '-' + (++serial); }
  while (state.decorations.some(piece => piece.id === id));
  const result = placement.find(state, { ...selected, id }, { nearby: true, protectViews: true });
  if (!result.piece) {
    sayPlacement(placement.explain(result.detail || result.reason));
    return false;
  }
  api.setState({ ...state, decorations: [...state.decorations, result.piece], selectedId: id });
  sayPlacement('Selected piece duplicated nearby.');
  return true;
}

// a blocked save should still leave the current design available
function readSaved() {
  try {
    return persistence.getStore().list();
  } catch (_) {
    say('Saved designs could not be read in this browser. You can still download or share your design.');
    return null;
  }
}

function save() {
  try {
    const name = byId('design-name').value.trim();
    persistence.getStore().save(name, persistence.capture(api));
    renderSaved();
    say('Design saved in this browser, including its notes.');
    return true;
  } catch (error) {
    say('This browser could not save the design. ' + error.message);
    return false;
  }
}

function savedRow(design) {
  const row = document.createElement('li');
  const title = document.createElement('span');
  title.textContent = design.name;
  const savedDate = new Date(design.savedAt);
  if (Number.isFinite(savedDate.getTime())) {
    const date = document.createElement('time');
    date.dateTime = savedDate.toISOString();
    date.textContent = savedDate.toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
    title.appendChild(date);
  }
  const load = document.createElement('button');
  load.type = 'button';
  load.textContent = 'Open';
  load.setAttribute('aria-label', 'Open ' + design.name);
  load.addEventListener('click', () => {
    try {
      persistence.restore(api, design.id);
    } catch (error) {
      say('This saved design could not be loaded. ' + error.message);
      return;
    }
    byId('cake-save-panel')?.hidePopover?.();
    say('“' + design.name + '” opened.');
  });
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Delete';
  remove.setAttribute('aria-label', 'Delete ' + design.name);
  remove.addEventListener('click', () => {
    try {
      persistence.getStore().remove(design.id);
      renderSaved();
      say('Saved design deleted from this browser.');
      byId('design-name').focus({ preventScroll: true });
    } catch (error) { say('The saved design was not deleted. ' + error.message); }
  });
  row.append(title, load, remove);
  return row;
}

// rebuild the list after a save or removal
function renderSaved() {
  const list = byId('saved-list');
  const scroll = list.parentElement?.scrollTop;
  const focused = list.contains?.(document.activeElement) && document.activeElement.getAttribute('aria-label');
  list.replaceChildren();
  const designs = readSaved();
  if (designs === null) {
    list.hidden = false;
    const warning = document.createElement('li');
    warning.className = 'hint';
    warning.textContent = 'Saved designs could not be read. Stored data has not been changed.';
    list.appendChild(warning);
    return;
  }
  list.hidden = !designs.length;
  for (const design of designs) list.appendChild(savedRow(design));
  if (focused) {
    const button = [...list.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === focused);
    (button || byId('design-name')).focus({ preventScroll: true });
  }
  if (scroll) list.parentElement.scrollTop = scroll;
}

// leave normal typing shortcuts to the active field
function bindKeys() {
  document.addEventListener('builder:change', event => {
    if (event.detail?.state) updateButtons(event.detail.state);
  });
  document.addEventListener('builder:interaction', () => updateButtons());
  document.addEventListener('keydown', event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const target = event.target;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName) || target?.isContentEditable ||
      target?.closest?.('[contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if (key === 'z' && (event.shiftKey ? redo() : undo())) event.preventDefault();
    if (key === 'y' && !event.shiftKey && redo()) event.preventDefault();
    if (key === 'd' && !event.shiftKey && api.getStep?.() !== 5) {
      const { decorations, selectedId } = api.getState();
      if (decorations.some(piece => piece.id === selectedId)) {
        event.preventDefault();
        duplicate();
      }
    }
  });
  byId('undo-btn').addEventListener('click', undo);
  byId('redo-btn')?.addEventListener('click', redo);
  byId('duplicate-btn').addEventListener('click', duplicate);
  byId('save-design-btn').addEventListener('click', save);
  window.addEventListener('storage', event => {
    if (event.key === persistence.LEGACY_KEY || event.key === null || (event.key?.startsWith(persistence.SAVE_PREFIX))) renderSaved();
  });
}

// the header can change height when the menu wraps
function watchHeader() {
  const header = document.querySelector('.site-header');
  const preview = document.querySelector('.cake-builder__preview');
  const measure = () => {
    if (!header || !preview) return;
    root.style.setProperty('--builder-header-height', Math.ceil(header.getBoundingClientRect().height) + 'px');
    root.style.setProperty('--builder-preview-height', Math.ceil(preview.getBoundingClientRect().height) + 'px');
    root.classList.toggle('is-short-view', (window.visualViewport?.height || window.innerHeight || 800) < 640);
    root.classList.toggle('is-navigation-open', header.querySelector('.nav-toggle')?.getAttribute('aria-expanded') === 'true');
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  if (header && preview) {
    observer?.observe(header);
    observer?.observe(preview);
    measure();
  }
  window.addEventListener('resize', measure);
  window.visualViewport?.addEventListener('resize', measure);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    observer?.disconnect();
    window.removeEventListener('resize', measure);
    window.visualViewport?.removeEventListener('resize', measure);
  });
}

function focusStep(heading) {
  if (!heading) return true;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: 'start', behavior: 'auto' });
  return true;
}

export function mountWorkspace() {
  bindKeys();
  watchHeader();
  Builder.workspace = { undo, redo, duplicate, save, focusStep };
  renderSaved();
  updateButtons();
  persistence?.mountFileTools(api);
}
