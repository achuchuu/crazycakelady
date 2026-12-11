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
  const picker = document.createElement('div');
  picker.className = 'cake-studio__step-picker';
  const label = document.createElement('label');
  label.htmlFor = 'cake-studio-step';
  label.textContent = 'Step';
  label.className = 'visually-hidden';
  const select = document.createElement('select');
  select.id = 'cake-studio-step';
  select.setAttribute('aria-label', 'Choose a customization step');
  steps.forEach((step, i) => select.add(new Option(`Step ${i + 1} of 6: ${step.textContent.trim().replace(/^\d\s*/, '')}`, String(i))));
  select.addEventListener('change', () => steps[Number(select.value)].click());
  picker.append(label, select);
  const previewJump = document.createElement('button');
  previewJump.type = 'button';
  previewJump.className = 'cake-builder__text-button';
  previewJump.id = 'cake-jump-preview';
  previewJump.textContent = 'Preview';
  previewJump.addEventListener('click', () => {
    const viewport = byId('cake-viewport');
    viewport.focus({ preventScroll: true });
    viewport.scrollIntoView({ block: 'start', behavior: 'auto' });
  });
  picker.append(previewJump);
  nav.prepend(picker);
  function syncStep() {
    select.value = String(Math.max(0, steps.findIndex(step => step.getAttribute('aria-current') === 'step')));
  }
  const stepObserver = new MutationObserver(syncStep);
  steps.forEach(step => stepObserver.observe(step, { attributes: true, attributeFilter: ['aria-current'] }));
  syncStep();

  function disclosure(title, nodes, className = '') {
    const details = document.createElement('details');
    details.className = 'cake-studio__more ' + className;
    const summary = document.createElement('summary');
    summary.textContent = title;
    const content = document.createElement('div');
    nodes[0].before(details);
    content.append(...nodes);
    details.append(summary, content);
    return details;
  }
  disclosure('Layer preview', [root.querySelector('.cake-builder__slice')]);


  const shape = byId('cake-shape-options');
  const shapes = document.createElement('div');
  shapes.className = 'cake-studio__shapes';
  shapes.setAttribute('role', 'group');
  shapes.setAttribute('aria-label', 'Cake shape');
  const shapeButtons = [...shape.options].map(option => {
    const button = document.createElement('button');
    button.type = 'button';
    const [name, adjustment] = option.textContent.split(' — ');
    const title = document.createElement('strong');
    title.textContent = name;
    button.append(title);
    if (adjustment) {
      const note = document.createElement('span');
      note.className = 'cake-studio__option-note';
      note.textContent = adjustment.replace(/^Sample /, '');
      button.append(note);
    }
    button.dataset.shape = option.value;
    button.addEventListener('click', () => window.Builder.setState({ ...window.Builder.getState(), shape: option.value }));
    shapes.append(button);
    return button;
  });
  shape.after(shapes);
  shape.hidden = true;

  // Both per-tier and whole-cake reset capabilities remain available.
  const colorSelect = byId('cake-color-options');
  const colorLabel = root.querySelector('label[for="cake-color-options"]');
  colorLabel.id = 'cake-studio-color-label';
  byId('cake-color-swatches').setAttribute('aria-labelledby', colorLabel.id);
  const choices = byId('cake-color-swatches').querySelectorAll('button');
  function sync() {
    const state = window.Builder.getState();
    shapeButtons.forEach(button => button.setAttribute('aria-pressed', String(state.shape === button.dataset.shape)));
    byId('cake-height-profile').closest('.cake-builder__input').hidden = state.tiers !== 1;
    byId('cake-edibility').closest('.cake-builder__input').hidden = state.tiers === 1;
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
      const index = { Cake: 0, Inside: 1, Finish: 2, Decorations: 3, Message: 4 }[name];
      if (index === undefined) return;
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'cake-studio__edit'; button.textContent = 'Edit';
      button.setAttribute('aria-label', 'Edit ' + name.toLowerCase());
      button.addEventListener('click', () => steps[index].click());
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
    const keyboardOpen = height < 500 || window.innerHeight - height > 140;
    root.classList.toggle('cake-studio--short', keyboardOpen);
    root.classList.toggle('cake-studio--bounded', window.innerWidth >= 960 && height >= 580 && !keyboardOpen);
  }
  const schedule = () => { if (frame === null) frame = requestAnimationFrame(measure); };
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  const originalFocus = window.BuilderWorkspace?.focusStep;
  if (window.BuilderWorkspace) window.BuilderWorkspace.focusStep = heading => {
    if (root.classList.contains('cake-studio--bounded')) {
      heading.focus({ preventScroll: true });
      if (heading.classList.contains('cake-builder__step-title')) body.scrollTop = 0;
      else heading.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      return true;
    }
    return originalFocus?.(heading);
  };
  root.classList.add('cake-studio');
  measure();
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    stepObserver.disconnect(); reviewObserver.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
    window.removeEventListener('resize', schedule);
    window.visualViewport?.removeEventListener('resize', schedule);
  });
})();
