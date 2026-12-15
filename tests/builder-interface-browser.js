/* Optional real-browser QA. No libraries, storage writes or network submission.
 * This harness itself is not included by builder.html. */
(function () {
  'use strict';
  const frame = document.getElementById('subject');
  const resultsNode = document.getElementById('results');
  const status = document.getElementById('status');
  const run = document.getElementById('run');
  const download = document.getElementById('download');
  let evidence = null;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function waitFor(test, description, timeout = 15000) {
    const started = performance.now();
    while (!test()) {
      if (performance.now() - started > timeout) throw Error('Timed out: ' + description);
      await delay(50);
    }
  }
  const shown = element => Boolean(element?.getClientRects().length)
    && element.ownerDocument.defaultView.getComputedStyle(element).visibility !== 'hidden';
  const check = (condition, label) => { if (!condition) throw Error(label); };
  function dimensions(doc) {
    return { width: doc.documentElement.clientWidth, scrollWidth: doc.documentElement.scrollWidth,
      height: doc.documentElement.clientHeight };
  }
  function noOverflow(doc, label) {
    const size = dimensions(doc);
    check(size.scrollWidth <= size.width + 1, label + ': horizontal overflow ' + JSON.stringify(size));
  }
  function separatedControls(doc) {
    for (const selector of ['#cake-history-actions', '#cake-camera-actions', '.cake-builder__step-actions',
      '#cake-decoration-categories', '.cake-builder__move-buttons']) {
      const host = doc.querySelector(selector);
      const elements = [...(host?.querySelectorAll('button, summary') || [])].filter(shown);
      for (let i = 0; i < elements.length; i++) for (let j = i + 1; j < elements.length; j++) {
        const a = elements[i].getBoundingClientRect(), b = elements[j].getBoundingClientRect();
        const intersection = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
          && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        check(!intersection, 'Overlapping controls in ' + selector + ': ' + elements[i].id + ' / ' + elements[j].id);
      }
      for (const element of elements) {
        check(element.getBoundingClientRect().height >= 43, 'Control shorter than 44 CSS px: ' + (element.id || element.textContent));
      }
    }
  }
  async function fresh(width, height) {
    frame.width = width; frame.height = height;
    frame.src = '../builder.html?ws5-check=' + Date.now();
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Builder frame did not load')), 20000);
      frame.onload = () => { clearTimeout(timer); resolve(); };
    });
    const win = frame.contentWindow, doc = win.document;
    await waitFor(() => win.Builder && doc.querySelector('.cake-interface'), 'Builder interface initialization');
    await delay(150);
    return { win, doc, $: id => doc.getElementById(id) };
  }
  async function step(h, index) {
    h.doc.querySelector('[data-builder-step="' + index + '"]').click(); await delay(80);
  }
  async function responsiveCase(width, height) {
    const h = await fresh(width, height), { win, doc, $ } = h;
    const phases = [];
    for (let index = 0; index < 6; index++) {
      await step(h, index); noOverflow(doc, 'step ' + index); separatedControls(doc);
      if (doc.querySelector('.cake-studio--bounded')) {
        const actions = doc.querySelector('.cake-builder__step-footer').getBoundingClientRect();
        check(actions.bottom <= height + 1, 'Step actions sit below the editor');
        check($('cake-scene').getBoundingClientRect().height >= 350, 'Desktop canvas is too short');
      }
      phases.push('step-' + index);
    }
    const undo = $('undo-btn'), redo = $('redo-btn');
    const initial = win.Builder.getCommittedState();
    check(undo.disabled && redo.disabled, 'Initial history availability');
    win.Builder.setState({ ...initial, notes: 'Responsive history fixture' });
    check(!undo.disabled && redo.disabled, 'History after an authored change');
    undo.click();
    check(!redo.disabled && win.Builder.getCommittedState().notes === initial.notes, 'Undo enables Redo and restores the design');
    redo.click();
    check(redo.disabled && win.Builder.getCommittedState().notes === 'Responsive history fixture', 'Redo restores the edit and updates availability');
    for (const button of [undo, redo]) {
      const rect = button.getBoundingClientRect();
      check(shown(button) && rect.width >= 43 && rect.height >= 43, 'History button lacks a 44px target: ' + button.id);
      check(rect.left >= 0 && rect.right <= doc.documentElement.clientWidth + 1, 'History button is clipped: ' + button.id);
    }
    phases.push('history-controls');
    await step(h, 3);
    const before = JSON.stringify(win.Builder.getState());
    $('cake-decoration-search').value = 'rose';
    $('cake-decoration-search').dispatchEvent(new win.Event('input', { bubbles: true }));
    check([...$('cake-decoration-palette').querySelectorAll('button')].filter(shown).length === 2, 'Rose search results');
    $('cake-decoration-search').value = 'not-a-decoration';
    $('cake-decoration-search').dispatchEvent(new win.Event('input', { bubbles: true }));
    check(shown($('cake-catalog-empty')), 'No-results state visible');
    $('cake-decoration-search-clear').click();
    check(doc.activeElement === $('cake-decoration-search'), 'Clear returns focus to search');
    check(JSON.stringify(win.Builder.getState()) === before, 'Search changed authoritative state');
    phases.push('search-empty-clear-state-invariant');

    // Place twenty real, small registered pieces using Phase 1, not fabricated poses.
    let state = { ...win.Builder.getState(), decorations: [], selectedId: null, tiers: 1,
      message: 'A'.repeat(30), messageStyle: 'piped',
      notes: 'Long customer notes. '.repeat(20).slice(0, 300) };
    for (let n = 0; n < 20; n++) {
      const result = win.DecorationPlacement.find(state, { id: 'ws5-check-' + n, type: 'pearls', variant: 'single' });
      check(Boolean(result.piece), 'Twenty-piece fixture could not be placed: ' + result.reason);
      state.decorations.push(result.piece);
    }
    win.Builder.setState(state);
    await delay(100);
    const canvasBounds = () => {
      const { width, height } = $('cake-scene').getBoundingClientRect();
      return [width, height].join('/');
    };
    const previousBounds = canvasBounds();
    win.Builder.selectDecoration(state.decorations[19].id);
    await delay(50);
    check(canvasBounds() === previousBounds, 'Selection resized the drag surface');
    check($('cake-decoration-list').querySelectorAll('button').length === 20, 'Twenty pieces retained');
    $('cake-piece-list').open = true;
    $('cake-decoration-position').querySelector('details').open = true;
    noOverflow(doc, 'twenty pieces'); separatedControls(doc); phases.push('twenty-pieces');
    await step(h, 0); $('cake-edit-selection').click(); await delay(80);
    check(doc.activeElement === $('cake-selection-heading'), 'Edit piece focus destination');
    check(!$('cake-step-decorations').hidden, 'Edit piece opens Decorations');
    $('cake-decoration-remove').focus(); $('cake-decoration-remove').click(); await delay(20);
    check(doc.activeElement.hasAttribute('data-decoration-id'), 'Delete focus recovery');
    phases.push('selection-and-delete-focus');

    // Explicit UI text fixtures: NOT claims of actual model/storage/network failures.
    $('cake-tools-status').textContent = 'Test fixture: design could not be saved. ' + 'Long recovery guidance. '.repeat(10);
    $('cake-decoration-assets-status').textContent = 'Test fixture: preview unavailable for several decorations. Your pieces remain in the design.';
    $('cake-decoration-retry').hidden = false;
    await delay(30); noOverflow(doc, 'long error fixture'); separatedControls(doc);
    phases.push('long-error-fixture');
    $('cake-view-controls').open = true; await delay(50);
    noOverflow(doc, 'open camera controls'); separatedControls(doc); phases.push('camera-disclosure');
    await step(h, 5); noOverflow(doc, 'long review'); phases.push('long-review');
    return { viewport: [width, height], status: 'PASS', checks: phases,
      actualGraphicsStatus: $('cake-status').textContent, dimensions: dimensions(doc) };
  }
  run.addEventListener('click', async () => {
    run.disabled = true; download.disabled = true;
    evidence = { userAgent: navigator.userAgent, date: new Date().toISOString(),
      evidenceType: 'real-browser DOM/layout checks; synthetic input and explicit error fixtures', cases: [],
      notTested: ['physical gestures', 'native Tab/Shift+Tab order', 'screen reader', 'GPU performance', 'cross-browser parity', 'real storage failure', 'quotation submission'] };
    for (const [width, height] of [[1440,1000],[1024,768],[768,1024],[390,844],[320,740],[844,390]]) {
      status.textContent = 'Testing ' + width + ' x ' + height;
      try { evidence.cases.push(await responsiveCase(width, height)); }
      catch (error) { evidence.cases.push({ viewport: [width,height], status: 'FAIL', message: error.message }); }
      resultsNode.textContent = JSON.stringify(evidence, null, 2);
    }
    const failed = evidence.cases.filter(item => item.status === 'FAIL').length;
    status.textContent = failed ? failed + ' viewport cases failed. Inspect the JSON before integrating.'
      : 'All six viewport cases passed in this browser. Complete the manual checks below.';
    run.disabled = false; download.disabled = false;
  });
  download.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'ccl-ws5-browser-results.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();
