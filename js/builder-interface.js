/* Workspace 5: presentation only. No design mutations, storage, pricing, placement
 * or renderer input handlers. Original buttons retain their original listeners.
 * Search adds its OWN visibility flag; categories still own the hidden property.
 */
(function (global) {
  'use strict';

  function normalizeSearch(value) {
    return String(value || '').normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function matchesSearch(text, query) {
    const haystack = normalizeSearch(text);
    return normalizeSearch(query).split(' ').filter(Boolean).every(word => haystack.includes(word));
  }
  function describeAsset(asset, fallback) {
    const variants = Object.values(asset?.variants || {});
    return {
      text: [fallback, asset?.name, ...variants.map(item => item.name || item.id)].filter(Boolean).join(' '),
      variantCount: variants.length
    };
  }
  function setText(node, value) {
    if (node && node.textContent !== value) node.textContent = value;
  }

  function mount(doc, win) {
    const root = doc.querySelector('.cake-builder');
    const byId = id => doc.getElementById(id);
    const palette = byId('cake-decoration-palette');
    const search = byId('cake-decoration-search');
    if (!root || !palette || !search || !win.Builder?.getState) return null;
    const categories = byId('cake-decoration-categories');
    const results = byId('cake-catalog-results');
    const empty = byId('cake-catalog-empty');
    const clear = byId('cake-decoration-search-clear');
    const selectedRegion = byId('cake-selection-region');
    const selectedControls = byId('cake-decoration-position');
    const selectedImage = byId('cake-selected-thumbnail');
    const feedback = byId('cake-interface-feedback');
    const disposers = [], observers = [], indexed = new WeakMap();
    let cards = [], disposed = false, failedThumbnail = '';

    function listen(node, type, callback, options) {
      if (!node) return;
      node.addEventListener(type, callback, options);
      disposers.push(() => node.removeEventListener(type, callback, options));
    }
    function observe(node, callback, options) {
      if (!node || !win.MutationObserver) return;
      const observer = new win.MutationObserver(callback);
      observer.observe(node, options);
      observers.push(observer);
    }
    function focus(node) {
      if (!node) return;
      node.focus({ preventScroll: true });
      if (!node.closest?.('.cake-studio__options')) node.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
    function focusStep(node) {
      if (!node) return;
      if (!win.BuilderWorkspace?.focusStep?.(node)) focus(node);
    }
    function imageFallback(image, card) {
      if (!image) return;
      // A failed thumbnail is not a failed model. Keep the real Add action usable.
      const failed = () => {
        image.hidden = true;
        if (!card.querySelector('.cake-interface__image-missing')) {
          const note = doc.createElement('span');
          note.className = 'cake-interface__image-missing';
          note.textContent = 'No thumbnail';
          card.appendChild(note);
        }
      };
      listen(image, 'error', failed);
      if (image.complete && !image.naturalWidth) failed();
      image.decoding = 'async';
    }
    function indexCards() {
      const byName = new Map((win.DecorationCatalog?.entries || []).map(asset => [asset.name, asset]));
      cards = [...palette.querySelectorAll('button')].filter(card => !card.closest?.('.tile-count')).map(card => {
        if (indexed.has(card)) return indexed.get(card);
        const title = card.querySelector('strong')?.textContent || card.textContent;
        const asset = byName.get(title);
        const category = win.DecorationCatalog?.categories?.find(item => item.id === asset?.category);
        const entry = { card, category: category?.name, ...describeAsset(asset, title) };
        if (entry.variantCount > 1 && !card.closest?.('.flower-tile')) {
          const count = doc.createElement('span');
          count.className = 'cake-interface__variants';
          count.textContent = 'Choose';
          card.appendChild(count);
          const label = card.getAttribute('aria-label') || title;
          const variants = entry.variantCount + ' variants.';
          if (!label.includes(variants)) card.setAttribute('aria-label', label + '. ' + variants);
        }
        const add = doc.createElement('span');
        add.className = 'cake-interface__add-label';
        add.textContent = '+';
        add.setAttribute('aria-hidden', 'true');
        card.appendChild(add);
        imageFallback(card.querySelector('img'), card);
        indexed.set(card, entry);
        return entry;
      });
      filterCards();
    }
    function filterCards() {
      const query = search.value.trim();
      let total = 0, shown = 0;
      const elsewhere = new Set();
      for (const { card, text, category } of cards) {
        const matches = matchesSearch(text, query);
        // Never overwrite category visibility or recreate a card's Add listener.
        card.toggleAttribute('data-interface-filtered', !matches);
        if (!card.hidden) { total++; if (matches) shown++; }
        else if (query && matches && category) elsewhere.add(category);
      }
      const category = categories?.querySelector('[aria-pressed="true"]')?.textContent.trim() || 'Decorations';
      setText(results, query ? shown + (shown === 1 ? ' match' : ' matches') + ' in ' + category : '');
      if (empty) {
        empty.hidden = shown !== 0;
        setText(empty, elsewhere.size ? 'Try ' + [...elsewhere].join(' or ') + ' for matches. Clear the search to see all ' + category.toLowerCase() + '.'
          : total ? 'No matches. Clear the search or try a shorter name, such as “rose”.'
          : 'Choose another category to browse decorations.');
      }
      if (clear) clear.hidden = !query;
    }
    function refreshFeedback() {
      if (feedback) feedback.hidden = ![...feedback.querySelectorAll('[role="status"]')]
        .some(node => node.textContent.trim());
    }
    function refreshSelection() {
      const state = win.Builder.getState();
      const selected = state.decorations?.find(piece => piece.id === state.selectedId);
      const available = Boolean(selected && selectedControls && !selectedControls.hidden);
      if (selectedRegion) selectedRegion.hidden = !available;
      if (selectedImage) {
        const asset = selected && win.DecorationCatalog?.get(selected.type);
        const variant = asset && win.DecorationCatalog.variant(asset, selected.variant);
        const source = variant?.thumbnail || asset?.thumbnail;
        if (available && source) {
          selectedImage.hidden = failedThumbnail === source;
          if (selectedImage.getAttribute('src') !== source) selectedImage.setAttribute('src', source);
        } else selectedImage.hidden = true;
      }
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      observers.forEach(observer => observer.disconnect());
      disposers.forEach(disposeListener => disposeListener());
    }

    // If a status clears while the catalog is at its scroll limit, the
    // options row grows and the browser would scroll the last card down.
    // Keep just enough room below the cards until the customer browses again.
    const options = root.querySelector('.cake-studio__options');
    const decorations = byId('cake-step-decorations');
    function keepCatalogPosition() {
      if (!options || decorations.hidden || !options.scrollTop) return;
      decorations.style.minHeight = 'calc(100% + '+options.scrollTop+'px)';
    }
    function resumeBrowsing() {
      if (decorations?.style?.minHeight) decorations.style.minHeight='';
    }
    listen(byId('cake-viewport'), 'focusin', keepCatalogPosition);
    listen(options, 'click', resumeBrowsing);
    listen(options, 'keydown', resumeBrowsing);
    listen(options, 'scroll', () => {
      if (!options.scrollTop) resumeBrowsing();
      else if (byId('cake-viewport')?.contains(doc.activeElement)) keepCatalogPosition();
    });
    listen(win, 'resize', resumeBrowsing);
    listen(search, 'input', filterCards);
    listen(search, 'keydown', event => {
      if (event.key !== 'Escape' || !search.value) return;
      event.preventDefault(); search.value = ''; filterCards();
    });
    listen(clear, 'click', () => { search.value = ''; filterCards(); focus(search); });
    listen(categories, 'click', filterCards); // The original category listener runs first.
    observe(categories, filterCards, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    observe(palette, indexCards, { childList: true });
    // Only explicit activation in the list transfers focus to its controls.
    listen(byId('cake-decoration-list'), 'click', event => {
      if (event.target.closest('button[data-decoration-id]') && !selectedControls.hidden)
        focusStep(byId('cake-selection-heading'));
    });
    listen(selectedImage, 'error', () => {
      failedThumbnail = selectedImage.getAttribute('src');
      selectedImage.hidden = true;
    });
    listen(selectedImage, 'load', () => {
      failedThumbnail = '';
      selectedImage.hidden = Boolean(selectedRegion?.hidden);
    });
    listen(byId('cake-jump-options'), 'click', () => {
      const panel = [...root.querySelectorAll('[data-builder-panel]')].find(node => !node.hidden);
      focusStep(byId(panel?.getAttribute('aria-labelledby')));
    });
    const remove = byId('cake-decoration-remove');
    listen(remove, 'click', () => {
      // Capture focus BEFORE the owner's delete handler hides the inspector.
      const hadFocus = doc.activeElement === remove;
      win.queueMicrotask(() => {
        if (disposed || !hadFocus || !selectedControls?.hidden || byId('cake-editor')) return;
        const firstPiece = byId('cake-decoration-list')?.querySelector('button');
        if (firstPiece) {
          byId('cake-piece-list').open = true;
          focus(firstPiece); // Focus only; selection/history still belong to Builder.
        } else focus(search);
      });
    }, true);
    listen(doc, 'builder:change', refreshSelection);
    observe(selectedControls, refreshSelection, { attributes: true, attributeFilter: ['hidden'] });
    for (const status of feedback?.querySelectorAll('[role="status"]') || []) {
      observe(status, refreshFeedback, { childList: true, subtree: true, characterData: true });
    }
    listen(win, 'pagehide', event => { if (!event.persisted) dispose(); });
    byId('cake-decoration-search-tools').hidden = false;
    if (byId('cake-jump-options')) byId('cake-jump-options').hidden = false;
    root.classList.add('cake-interface');
    indexCards(); refreshSelection(); refreshFeedback();
    return { refreshSelection, filterCards, refreshFeedback, dispose };
  }

  // Native Node tests use these pure helpers and a small DOM host. No test library
  // or CommonJS loader is needed (or loaded) by the customer page.
  if (typeof module !== 'undefined' && module.exports) module.exports = { normalizeSearch, matchesSearch, describeAsset, mount };
  if (global.document) mount(global.document, global);
})(typeof window === 'undefined' ? globalThis : window);
