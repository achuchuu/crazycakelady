/* Derived message advice. Neither warnings nor acknowledgements enter a design. */
(function (global) {
  'use strict';
  const relevant = new Set(['shape', 'tiers', 'heightProfile', 'decorations', 'message',
    'messageStyle', 'messageLettering', 'messageColor', 'color', 'tierColors']);
  function mount(context, nameOf) {
    const $ = id => document.getElementById(id);
    const panel = $('cake-message-check'), warning = $('cake-coverage-warning');
    if (!panel || !global.DecorationPlacement?.messageIssues) return null;
    const list = $('cake-conflict-list'), show = $('cake-show-conflicts');
    const actions = $('cake-correction-actions'), error = $('cake-correction-error');
    const title = $('cake-coverage-title'), announcement = $('cake-message-announcement');
    const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
    let signature = '', acknowledged = false, previous = '', pending = '';
    const views = [$('cake-read-message'), $('cake-review-message')].filter(Boolean);
    // Keep the lettering inspection temporary. A manual turn takes priority.
    let inspection = null;
    function syncView() {
      if (!inspection) return;
      const view = context.renderer.getView();
      if (view.yaw !== inspection.angle.yaw || view.pitch !== inspection.angle.pitch) {
        inspection = null;
        for (const button of views) setText(button, 'View lettering');
      }
    }
    function turnTo(target) {
      const view = context.renderer.getView();
      context.renderer.rotateYaw(target.yaw - view.yaw);
      context.renderer.rotatePitch(target.pitch - view.pitch);
    }
    function leaveInspection() {
      syncView();
      if (!inspection) return;
      const { original } = inspection;
      inspection = null;
      turnTo(original);
      for (const button of views) setText(button, 'View lettering');
    }
    for (const button of views) button.addEventListener('click', () => {
      syncView();
      if (inspection) leaveInspection();
      else {
        const original = context.renderer.getView();
        const state = context.getState();
        const upright = state.messageStyle === 'topper';
        turnTo({ yaw: 0, pitch: global.DecorationPlacement.readingViews(state).pitch });
        inspection = { original, upright, angle: context.renderer.getView() };
        for (const control of views) setText(control, 'Return to cake view');
      }
      $('cake-viewport').focus({ preventScroll: true });
      if ($('cake-viewport').getBoundingClientRect?.().bottom < 80)
        $('cake-viewport').scrollIntoView({ block: 'start', behavior: 'auto' });
    });
    function expand(open) {
      list.hidden = !open;
      show.setAttribute('aria-expanded', String(open));
      setText(show, open ? 'Hide affected pieces' : 'Show affected pieces');
      actions.hidden = acknowledged && !open;
    }
    function render(state, changes, draft) {
      if (changes && !changes.fields.some(key => relevant.has(key)) && !changes.interactionClosed) return;
      if (inspection && !draft && (!state.message.trim() || inspection.upright !== (state.messageStyle === 'topper')))
        leaveInspection();
      for (const button of views) button.hidden = !state.message.trim() || !context.renderer?.getView;
      const placement = global.DecorationPlacement;
      const { ids, lowContrast, geometric, primary, inspection: lettering } =
        (placement.readingCheck || placement.messageIssues)(state, context.menu.decorations);
      const labels = state.decorations.flatMap((piece, index) => ids.includes(piece.id)
        ? [{ id: piece.id, label: nameOf(piece) + ' · tier ' + (piece.tier || state.tiers) + ' · piece ' + (index + 1) }] : []);
      const next = JSON.stringify(labels);
      if (signature !== next) {
        signature = next;
        acknowledged = false;
        expand(false);
        list.replaceChildren(...labels.map(({ id, label }) => {
          const adjust = document.createElement('button');
          adjust.type = 'button';
          adjust.textContent = 'Adjust ' + label;
          adjust.addEventListener('click', () => {
            context.showStep(3);
            context.selectDecoration(id);
            if ($('cake-editor')) return $('cake-edit-pieces').click();
            if ($('cake-piece-list')) $('cake-piece-list').open = true;
            const heading = $('cake-selection-heading');
            if (!global.BuilderWorkspace?.focusStep(heading)) heading.focus();
          });
          return adjust;
        }));
      }
      if (!draft && changes?.fields.length) {
        acknowledged = false;
        actions.hidden = false;
        error.hidden = true;
      }
      const viewsOnly = ids.length && geometric?.length === 0;
      const coverage = viewsOnly
        ? 'Your message may be obscured in ' + (primary.length && lettering.length ? 'both checked views.'
          : primary.length ? 'the default view.' : 'the lettering view.')
        : ids.length ? (ids.length === 1 ? 'A decoration may cover your message.'
          : ids.length + ' decorations may cover your message.') : '';
      warning.hidden = !coverage;
      setText(title, coverage);
      $('cake-contrast-warning').hidden = !lowContrast;
      panel.hidden = !coverage && !lowContrast;
      pending = [coverage, lowContrast ? $('cake-contrast-warning').textContent : ''].filter(Boolean).join(' ');
      // During pointer movement and typing only update the visual warning.
      if (!draft) announce();
    }
    function announce() {
      if (previous === pending) return;
      setText(announcement, pending || 'Message checks cleared.');
      previous = pending;
    }
    document.addEventListener('builder:interaction', event => {
      if (event.detail?.phase !== 'begin') announce();
    });
    show.addEventListener('click', () => expand(list.hidden));
    $('cake-keep-placement').addEventListener('click', () => {
      acknowledged = true;
      expand(false);
      show.focus({ preventScroll: true });
      context.feedback('Arrangement kept. You can still adjust the affected pieces.');
    });
    $('cake-fix-message').addEventListener('click', () => {
      const result = context.correctMessage();
      if (!result.ok) {
        error.hidden = false;
        setText(error, 'No clear arrangement was found at these sizes on the same tiers. Move a piece by hand or keep this layout.');
        setText(announcement, error.textContent);
        return;
      }
      context.feedback('Decorations moved clear of the lettering. Undo restores your previous arrangement.');
      const heading = document.querySelector('.cake-builder__step-title:not([hidden])');
      heading?.focus({ preventScroll: true });
    });
    // Keep a single set of controls in the tab order, near the active step.
    function moveTo(activePanel) {
      const anchor = activePanel?.id === 'cake-step-message'
        ? $('cake-message').parentElement
        : activePanel?.querySelector('.cake-studio__decoration-heading') || activePanel?.querySelector('h3');
      if (anchor) anchor.after?.(panel);
      else activePanel?.prepend?.(panel);
    }
    document.fonts?.addEventListener?.('loadingdone', () => {
      global.CakeDetails?.refreshLettering?.();
      render(context.getPresentationState(), null, Boolean(context.getInteraction()));
    });
    return { render, moveTo, syncView, leaveInspection };
  }
  global.BuilderMessage = Object.freeze({ mount });
})(window);
