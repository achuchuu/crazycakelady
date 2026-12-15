/* Builder presentation only. Existing state, prices, persistence and gestures
   remain owned by the original Builder modules. */
(function () {
  'use strict';
  const root = document.querySelector('.cake-builder');
  if (!root || !window.Builder) return;
  const byId = id => document.getElementById(id);
  const nav = root.querySelector('.cake-builder__steps');
  const body = root.querySelector('.cake-studio__options');
  const steps = [...nav.querySelectorAll('[data-builder-step]')];
  const strip = nav.querySelector('ol');
  // Keep the original labelled headings and tab order. Only options scroll.
  const ribbon = byId('cake-step-progress');
  const sections = [...body.querySelectorAll('[data-builder-panel]')];
  const titles = sections.map(section => byId(section.getAttribute('aria-labelledby')));
  ribbon.after(...titles);
  function syncHeading() {
    titles.forEach((title, i) => { title.hidden = sections[i].hidden; });
  }
  // A tall card may exceed the scrollport minus scroll-padding. Keep its
  // focus outline clear of both fades, including when tabbing backwards.
  body.addEventListener('focusin', event => {
    if (!event.target.matches(':focus-visible') || body.scrollHeight <= body.clientHeight) return;
    const box = body.getBoundingClientRect(), control = event.target.getBoundingClientRect();
    const inset = Math.min(14, Math.max(0, (box.height - control.height) / 2));
    if (control.top < box.top + inset) body.scrollTop += control.top - box.top - inset;
    else if (control.bottom > box.bottom - inset) body.scrollTop += control.bottom - box.bottom + inset;
  });
  function updateEdges() {
    body.classList.toggle('has-above', body.scrollTop > 1);
    body.classList.toggle('has-below', body.scrollHeight - body.clientHeight - body.scrollTop > 1);
  }
  const panelObserver = new ResizeObserver(() => {
    body.style.setProperty('--panel-head', nav.getBoundingClientRect().height + 'px');
    updateEdges();
  });
  [nav, body, ...sections].forEach(node => panelObserver.observe(node));
  body.addEventListener('scroll', updateEdges, { passive: true });
  function syncStep() {
    syncHeading();
    const active = steps.find(step => step.getAttribute('aria-current') === 'step');
    if (!active) return;
    const item = active.getBoundingClientRect(), box = strip.getBoundingClientRect();
    if (item.left < box.left || item.right > box.right) {
      strip.scrollTo({ left: strip.scrollLeft + item.left - box.left - (box.width-item.width)/2,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
    const section = byId(active.getAttribute('aria-controls'));
    section.querySelectorAll('img[loading=lazy]').forEach(image => { image.loading = 'eager'; });
  }
  const footer = root.querySelector('.cake-builder__step-footer');
  const footerObserver = new ResizeObserver(() => {
    root.style.setProperty('--design-footer-height', Math.ceil(footer.getBoundingClientRect().height) + 'px');
  });
  footerObserver.observe(footer, {box:'border-box'});
  const stepObserver = new MutationObserver(syncStep);
  steps.forEach(step => stepObserver.observe(step, { attributes: true, attributeFilter: ['aria-current'] }));
  syncStep();

  // Landscape phones may have to scroll the whole page to fit a text field.
  const previewJump = document.createElement('button');
  previewJump.type = 'button';
  previewJump.id = 'cake-jump-preview';
  previewJump.className = 'cake-builder__text-button';
  previewJump.textContent = 'Preview';
  previewJump.setAttribute('aria-controls', 'cake-preview-region');
  previewJump.addEventListener('click', () => {
    const viewport = byId('cake-viewport');
    viewport.focus({preventScroll:true});
    viewport.scrollIntoView({block:'start',behavior:'instant'});
  });
  nav.append(previewJump);
  window.BuilderPanels.mount(root);

  // Both per-tier and whole-cake reset capabilities remain available.
  const colorSelect = byId('cake-color-options');
  const colorLabel = root.querySelector('label[for="cake-color-options"]');
  colorLabel.id = 'cake-studio-color-label';
  byId('cake-color-swatches').setAttribute('aria-labelledby', colorLabel.id);
  const choices = byId('cake-color-swatches').querySelectorAll('button');
  function sync() {
    const state = window.Builder.getState();
    byId('cake-height-profile').closest('.cake-builder__input').hidden = state.tiers !== 1;

    byId('cake-color-scope').hidden = state.tiers === 1 && !state.tierColors.some(Boolean);
    byId('cake-tier-color-summary').hidden = state.tiers === 1 && !state.tierColors.some(Boolean);
    byId('cake-colors-reset').hidden = !state.tierColors.some(Boolean);
    // Preserve imported/custom/mixed colors without a second preset selector.
    colorSelect.hidden = choices.length > 0;

  }
  document.addEventListener('builder:change', sync);
  byId('cake-color-target').addEventListener('change', sync);
  sync();

  // Review links reuse the original step buttons rather than another navigation API.
  const review = byId('cake-design-review');
  const reviewObserver = new MutationObserver(() => {
    [...review.children].forEach(row => {
      if (row.querySelector('.cake-studio__edit')) return;
      const term = row.querySelector('dt');
      const name = term?.textContent;
      const index = { Size: 0, Flavors: 1, Look: 2, Personalize: 3 }[name];
      if (index === undefined) return;
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'cake-studio__edit'; button.textContent = row.classList.contains('is-empty') ? 'Add' : 'Edit';
      button.setAttribute('aria-label', button.textContent + ' ' + name.toLowerCase());
      button.addEventListener('click', () => {
        button.dataset.return = 'true';
        steps[index].click();
        delete button.dataset.return;
      });
      term.append(button);
    });
  });
  reviewObserver.observe(review, { childList: true });
  // Trigger once for the already-rendered review without touching design state.
  review.append(document.createComment('review navigation'));

  let frame = null;
  function measure() {
    frame = null;
    const height = window.visualViewport?.height || window.innerHeight;
    const keyboardOpen = window.innerHeight - height > 140;
    const wasCompact = root.classList.contains('cake-studio--compact');
    previewJump.hidden = !keyboardOpen;
    const compact = window.innerWidth < 960 && !keyboardOpen;
    root.classList.toggle('cake-studio--short', keyboardOpen);
    root.classList.toggle('cake-studio--compact', compact);
    syncStep();
    root.classList.toggle('cake-studio--bounded', window.innerWidth >= 960 && !keyboardOpen);
    // Keep an active editor above the keyboard, including subsequent height
    // changes while the page is already using short-screen flow.
    const focused = document.activeElement;
    if (compact && !wasCompact && body.contains(focused)) {
      // The short keyboard layout may have scrolled the document several
      // screens down. Restore the dock before aligning the inner editor.
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if ((wasCompact !== compact || keyboardOpen) && body.contains(focused) && focused.matches('input,textarea')) {
      const field = focused.getBoundingClientRect();
      const panel = body.getBoundingClientRect();
      const top = window.visualViewport?.offsetTop || 0;
      if (compact) body.scrollTop += field.top - panel.top - (panel.height - field.height) / 2;
      else if (field.top < Math.max(panel.top, top + 56) || field.bottom > Math.min(panel.bottom, top + height))
        focused.scrollIntoView({ block: 'center', behavior: 'instant', container: 'nearest' });
    }
  }
  const schedule = () => { if (frame === null) frame = requestAnimationFrame(measure); };
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  const originalFocus = window.BuilderWorkspace?.focusStep;
  if (window.BuilderWorkspace) window.BuilderWorkspace.focusStep = heading => {
    if (titles.includes(heading)) {
      syncHeading();
      body.scrollTop = 0;
      heading.focus({ preventScroll: true });
      return true;
    }
    if (root.classList.contains('cake-studio--bounded') || root.classList.contains('cake-studio--compact')) {
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      return true;
    }
    return originalFocus?.(heading);
  };
  // A keyboard user can pass the catalog without tabbing through every model.
  const skipCatalog = byId('cake-skip-catalog');
  skipCatalog.hidden = false;
  skipCatalog.addEventListener('click', () => byId('cake-step-next').focus({preventScroll:true}));

  const hint = byId('cake-drag-tip');
  const hintKey = 'ccl:preview-hint:v1';
  let seen = false;
  try { seen = localStorage.getItem(hintKey) === '1'; } catch { /* memory only */ }
  if (!seen) {
    hint.classList.add('is-visible');
    const dismiss = () => {
      hint.classList.remove('is-visible');
      try { localStorage.setItem(hintKey, '1'); } catch { /* storage is optional */ }
      clearTimeout(timer);
      for (const type of ['pointerdown','wheel','keydown']) root.removeEventListener(type, dismiss, true);
    };
    const timer = setTimeout(dismiss, 4000);
    for (const type of ['pointerdown','wheel','keydown']) root.addEventListener(type, dismiss, {capture:true,passive:true});
  }
  // Close floating tools when tabbing out so they cannot cover the next control.
  const floating = ['cake-preview-help','cake-view-controls'].map(byId);
  root.addEventListener('focusin', event => {
    for (const panel of floating) {
      if (panel?.open && !panel.contains(event.target)) panel.open = false;
    }
  });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || window.Builder.getInteraction()) return;
    if (event.target.closest('dialog[open]')) return;
    const panel = event.target.closest('details[open]');
    if (panel) {
      panel.open = false;
      panel.querySelector('summary')?.focus();
      event.preventDefault();
    }
  });
  root.classList.add('cake-studio');
  measure();
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    panelObserver.disconnect();
    body.removeEventListener('scroll', updateEdges);
    footerObserver.disconnect(); stepObserver.disconnect(); reviewObserver.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
    window.removeEventListener('resize', schedule);
    window.visualViewport?.removeEventListener('resize', schedule);
  });
})();
