/* Builder-owned tools companion. Shanti's builder-tools.js stays intact.
 * Uses the agreed state/history event and ccl-saved-designs storage contract.
 * Remove this companion when Shanti supplies the complete tools implementation. */
(function (global) {
  'use strict';
  const api = global.Builder;
  const root = document.querySelector('.cake-builder');
  const byId = id => document.getElementById(id);
  if (!api || !root || !byId('undo-btn')) return;

  const persistence = global.BuilderPersistence;
  const KEY = 'ccl-saved-designs';
  const MAX_SAVED = 10;
  let serial = 0;
  const say = message => {
    if (global.BuilderFeedback) global.BuilderFeedback(message, 'tools-status');
    else byId('tools-status').textContent = message;
  };
  const sayPlacement = message => {
    const status = byId('cake-decoration-placement-status');
    if (status && global.BuilderFeedback) global.BuilderFeedback(message, status.id);
    else if (status) status.textContent = message;
    else say(message);
  };

  function greeneryFull(state, piece) {
    const registry = global.DecorationCatalog;
    return registry?.get(piece?.type)?.category === 'foliage' &&
      registry.foliageCount(state.decorations) >= registry.foliageLimit;
  }
  function updateButtons(state = api.getState()) {
    const history = api.getHistoryStatus();
    byId('undo-btn').disabled = !history.canUndo;
    if (byId('redo-btn')) byId('redo-btn').disabled = !history.canRedo;
    byId('duplicate-btn').disabled = state.decorations.length >= api.getLimits().decorations
      || !state.decorations.some(piece => piece.id === state.selectedId && !greeneryFull(state,piece));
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

  function duplicate() {
    if (api.getStep?.() === 5 || api.getInteraction()) return false;
    const state = api.getState();
    const selected = state.decorations.find(piece => piece.id === state.selectedId);
    if (!selected || greeneryFull(state,selected)) return false;
    if (state.decorations.length >= api.getLimits().decorations) {
      sayPlacement(global.DecorationPlacement.limitMessage(api.getLimits().decorations));
      return false;
    }
    const placement = global.DecorationPlacement;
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

  function readSaved() {
    try {
      if (persistence) return persistence.getStore().list();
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
      return persistence ? null : [];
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
    if (persistence) {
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
    const name = byId('design-name').value.trim().slice(0, 60);
    if (!name) {
      say('Enter a name for this design before saving.');
      byId('design-name').focus({preventScroll:true});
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
      const load = document.createElement('button'); load.type = 'button'; load.textContent = 'Open';
      load.setAttribute('aria-label', 'Open ' + design.name);
      load.addEventListener('click', () => {
        try {
          if (persistence) persistence.restore(api, design.id);
          else api.setState(design.state);
        } catch (error) {
          say('This saved design could not be loaded. ' + error.message);
          return;
        }
        byId('cake-save-panel')?.hidePopover?.();
        say('“' + design.name + '” opened.');
      });
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Delete';
      remove.setAttribute('aria-label', 'Delete ' + design.name);
      remove.addEventListener('click', () => {
        if (persistence) {
          try {
            persistence.getStore().remove(design.id);
            renderSaved();
            say('Saved design deleted from this browser.');
            byId('design-name').focus({preventScroll:true});
          } catch (error) { say('The saved design was not deleted. ' + error.message); }
          return;
        }
        if (writeSaved(readSaved().filter(item => item.id !== design.id))) {
          say('“' + design.name + '” deleted from this browser.');
          byId('design-name').focus({preventScroll:true});
        }
      });
      row.append(title, load, remove); list.appendChild(row);
    }
    if (focused) {
      const button = [...list.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === focused);
      (button || byId('design-name')).focus({preventScroll:true});
    }
    if (scroll) list.parentElement.scrollTop = scroll;
  }

  // Builder owns history. Selection notifications only refresh tool availability.
  document.addEventListener('builder:change', event => {
    if (event.detail?.state) updateButtons(event.detail.state);
  });
  document.addEventListener('builder:interaction', () => updateButtons());
  document.addEventListener('keydown', event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const target = event.target;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName) || target?.isContentEditable
      || target?.closest?.('[contenteditable="true"]')) return;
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
  global.addEventListener('storage', event => {
    if (event.key === KEY || event.key === null || (persistence && event.key?.startsWith(persistence.SAVE_PREFIX))) renderSaved();
  });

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

  global.BuilderWorkspace = { undo, redo, duplicate, save, focusStep };
  renderSaved(); updateButtons();
  persistence?.mountFileTools(api);
})(window);
