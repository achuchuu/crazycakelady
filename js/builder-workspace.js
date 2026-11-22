/* Builder-owned tools companion. Shanti's builder-tools.js stays intact.
 * Uses the agreed state/history event and ccl-saved-designs storage contract.
 * Remove this companion when Shanti supplies the complete tools implementation. */
(function (global) {
  'use strict';
  const api = global.Builder;
  const root = document.querySelector('.cake-builder');
  const byId = id => document.getElementById(id);
  if (!api || !root || !byId('undo-btn')) return;

  const KEY = 'ccl-saved-designs';
  const MAX_HISTORY = 50;
  const MAX_SAVED = 10;
  const history = [JSON.stringify(api.getState())];
  let serial = 0;
  const say = message => { byId('tools-status').textContent = message; };

  function updateButtons() {
    const state = api.getState();
    byId('undo-btn').disabled = history.length < 2;
    byId('duplicate-btn').disabled = state.decorations.length >= 20
      || !state.decorations.some(piece => piece.id === state.selectedId);
  }

  function undo() {
    if (history.length < 2) return false;
    history.pop();
    api.setState(JSON.parse(history[history.length - 1]), { fromHistory: true });
    updateButtons();
    say('Last design change undone.');
    return true;
  }

  function duplicate() {
    const state = api.getState();
    const selected = state.decorations.find(piece => piece.id === state.selectedId);
    if (!selected || state.decorations.length >= 20) return false;
    let id;
    do { id = 'copy-' + Date.now().toString(36) + '-' + (++serial); }
    while (state.decorations.some(piece => piece.id === id));
    const piece = { ...selected, id, x: Math.min(100, selected.x + 5),
      y: Math.min(100, selected.y + 5) };
    api.setState({ ...state, decorations: [...state.decorations, piece], selectedId: id });
    say('Selected piece duplicated. Use the direction buttons to position it.');
    return true;
  }

  function readSaved() {
    try {
      const raw = global.localStorage.getItem(KEY);
      if (!raw) return [];
      if (raw.length > 250000) throw Error('Saved data is too large.');
      const designs = JSON.parse(raw);
      if (!Array.isArray(designs)) throw Error('Invalid saved data.');
      return designs.filter(design => design && typeof design.id === 'string'
        && design.id.length <= 80 && typeof design.name === 'string'
        && design.name.length <= 60 && design.state && typeof design.state === 'object'
        && !Array.isArray(design.state)).slice(0, MAX_SAVED);
    } catch (_) {
      say('Saved designs could not be read in this browser. You can still download or share your design.');
      return [];
    }
  }

  function writeSaved(designs) {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(designs));
      renderSaved();
      return true;
    } catch (_) {
      say('This browser could not save the design. Free some storage, or download a design sheet instead.');
      return false;
    }
  }

  function save() {
    const name = byId('design-name').value.trim().slice(0, 60);
    if (!name) {
      say('Enter a name for this design before saving.');
      byId('design-name').focus();
      return false;
    }
    const designs = readSaved();
    if (designs.length >= MAX_SAVED) {
      say('You have 10 saved designs. Delete one before saving another.');
      return false;
    }
    const design = { id: 'saved-' + Date.now().toString(36) + '-' + (++serial),
      name, savedAt: new Date().toISOString(), state: api.getState() };
    if (!writeSaved([...designs, design])) return false;
    say('“' + name + '” saved in this browser, including its notes.');
    return true;
  }

  function renderSaved() {
    const list = byId('saved-list');
    list.replaceChildren();
    const designs = readSaved();
    if (!designs.length) {
      const empty = document.createElement('li');
      empty.className = 'hint'; empty.textContent = 'No saved designs in this browser yet.';
      list.appendChild(empty);
    }
    for (const design of designs) {
      const row = document.createElement('li');
      const title = document.createElement('span'); title.textContent = design.name;
      const savedDate = new Date(design.savedAt);
      if (Number.isFinite(savedDate.getTime())) {
        const date = document.createElement('time');
        date.dateTime = savedDate.toISOString();
        date.textContent = savedDate.toLocaleDateString('en-PH', { day:'numeric', month:'short', year:'numeric' });
        title.appendChild(date);
      }
      const load = document.createElement('button'); load.type = 'button'; load.textContent = 'Load';
      load.setAttribute('aria-label', 'Load ' + design.name);
      load.addEventListener('click', () => {
        api.setState(design.state);
        say('“' + design.name + '” loaded. Your view stays the same; Undo restores the previous design.');
      });
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Delete';
      remove.setAttribute('aria-label', 'Delete ' + design.name);
      remove.addEventListener('click', () => {
        if (writeSaved(readSaved().filter(item => item.id !== design.id))) {
          say('“' + design.name + '” deleted from this browser.');
          byId('design-name').focus();
        }
      });
      row.append(title, load, remove); list.appendChild(row);
    }
  }

  document.addEventListener('builder:change', event => {
    const detail = event.detail;
    if (!detail?.state) return;
    const serialized = JSON.stringify(detail.state);
    if (!detail.fromHistory && serialized !== history[history.length - 1]) {
      history.push(serialized);
      if (history.length > MAX_HISTORY) history.shift();
    }
    updateButtons();
  });
  document.addEventListener('keydown', event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const target = event.target;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName) || target?.isContentEditable
      || target?.closest?.('[contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if ((key === 'z' && undo()) || (key === 'd' && duplicate())) event.preventDefault();
  });
  byId('undo-btn').addEventListener('click', undo);
  byId('duplicate-btn').addEventListener('click', duplicate);
  byId('save-design-btn').addEventListener('click', save);
  global.addEventListener('storage', event => { if (event.key === KEY) renderSaved(); });

  // Only Builder CSS consumes these measurements; shared header files stay untouched.
  const header = document.querySelector('.site-header');
  const preview = document.querySelector('.cake-builder__preview');
  const measure = () => {
    if (!header || !preview) return;
    root.style.setProperty('--builder-header-height', Math.ceil(header.getBoundingClientRect().height) + 'px');
    root.style.setProperty('--builder-preview-height', Math.ceil(preview.getBoundingClientRect().height) + 'px');
    root.classList.toggle('is-short-view', (global.visualViewport?.height || global.innerHeight || 800) < 640);
    root.classList.toggle('is-navigation-open', header.querySelector('.nav-toggle')?.getAttribute('aria-expanded') === 'true');
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  if (header && preview) { observer?.observe(header); observer?.observe(preview); measure(); }
  global.addEventListener('resize',measure);
  global.visualViewport?.addEventListener('resize',measure);
  global.addEventListener('pagehide', event => {
    if (event.persisted) return;
    observer?.disconnect();
    global.removeEventListener('resize',measure);
    global.visualViewport?.removeEventListener('resize',measure);
  });

  function focusStep(heading) {
    if (!heading) return true;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', behavior: 'auto' });
    return true;
  }

  global.BuilderWorkspace = { undo, duplicate, save, focusStep };
  renderSaved(); updateButtons();
})(window);
