/* Builder-owned v1 adapter. The session owns recipe intent, Builder owns the
 * only transaction, and only ordinary individual pieces cross the boundary. */
(function (global) {
  'use strict';
  const capabilities = Object.freeze({ transactions: 1, groups: 0, persistenceGroups: 0 });
  const same = (a,b) => global.CCLDesignJSON.stringify(a) === global.CCLDesignJSON.stringify(b);

  function sessionFor(request, api, port, engine, current) {
    let reserved = [];
    const valid = token => token === request.token && current(request);
    const matches = pending => pending.groups.length === 0 && pending.baseRevision === request.revision &&
      same(api.getPresentationState().decorations, pending.decorations);
    const host = {
      contractVersion: 1, capabilities,
      read: () => ({ state: api.getCommittedState(), revision: api.getRevision(), groups: [] }),
      // Claim the token acquired before waiting for the fonts and mesh cache.
      begin: ({ baseRevision }) => current(request) && baseRevision === request.revision
        ? { ok: true, token: request.token } : { ok: false },
      reserveIds(count, kind) {
        if (kind !== 'piece' || !current(request)) return [];
        const start = reserved.length;
        reserved = port.reserve(request.token, start + count);
        return reserved.slice(start);
      },
      preview(token, pending) {
        if (!valid(token) || pending.groups.length || pending.baseRevision !== request.revision) return { ok: false };
        const fixed = api.getCommittedState().decorations;
        const additions = pending.decorations.slice(fixed.length);
        if (!same(fixed, pending.decorations.slice(0, fixed.length)) || additions.length !== reserved.length ||
          additions.some((p,i) => p.id !== reserved[i])) return { ok: false };
        // B1 allocates new IDs itself. Verify exact parity with the session's
        // reservations on both sides of the preview, including all transforms.
        const pieces = [...fixed, ...additions.map(({ id, ...piece }) => piece)];
        return { ok: port.preview(token, pieces).ok && matches(pending) };
      },
      clearPreview: token => valid(token) ? port.clear(token) : { ok: false },
      commit: (token, pending) => valid(token) && matches(pending) ? port.commit(token) : { ok: false },
      cancel: token => ({ ok: token === request.token && api.cancelInteraction(token, 'layout-cancel') })
    };
    return global.DecorationArrangementSession.create({ engine, host });
  }

  const explanations = {
    square: 'Corner flowers need a square cake.',
    ledge: 'Clusters need the top tier.',
    capacity: 'This layout would exceed the editor’s technical limit. Remove pieces or choose a smaller layout.',
    'existing-placement': 'Some existing pieces overlap or lack support. Check “On your cake” before adding a layout.',
    'existing-message': 'Your current pieces may cover the lettering. Check Message to adjust them or keep your arrangement.',
    message: 'No position cleared the message in both checked views. Your text and pieces are unchanged.',
    space: 'No fit found for this layout at the selected size. Try another size or format.',
    loading: 'The models or lettering could not be prepared. Your design is unchanged. Please retry.',
    unavailable: 'This layout needs the live 3D preview and its registered models.',
    changed: 'The design or lettering changed. Preview the layout again.',
    failed: 'The layout could not be applied. Your design is unchanged.'
  };
  function mount({ api, port, renderer, options }) {
    const byId = id => document.getElementById('cake-' + id);
    const panel = byId('layouts'), tier = byId('decoration-tier');
    if (!panel || !tier) return;
    const choices = byId('layout-choices'), status = byId('layout-status'), availability = byId('layout-availability');
    panel.hidden = false;
    if (!renderer?.waitForDecorationAssets || !global.DecorationPlacement?.readingCheck ||
        !global.DecorationComposition || !global.DecorationArrangements || !global.DecorationGroups ||
        !global.DecorationArrangementSession || !global.CakeDetails?.messageBands ||
        !global.CakeDetails?.refreshLettering || !global.DecorationCatalog || !global.CCLDesignJSON ||
        !global.BuilderDesignCodec || !global.CakeDecorationAssets?.load || !port?.begin) {
      status.textContent = explanations.unavailable;
      return;
    }
    const engine = global.DecorationComposition.create(options);
    const buttons = new Map(), failures = new Map();
    let active = null;
    const level = () => byId('decoration-size')?.dataset?.level;
    const selectedTier = () => tier.value === 'auto' || tier.value === 'top' || !tier.value ? undefined : Number(tier.value);
    const current = request => active === request && api.getRevision() === request.revision &&
      api.getInteraction()?.token === request.token && api.getStep() === 3 && panel.open &&
      panel.isConnected !== false && selectedTier() === request.intent.tier && !renderer.contextLost && !renderer.disposed;
    function refresh() {
      const state = api.getCommittedState(), messages = new Set();
      for (const [layout, button] of buttons) {
        const check = engine.describe({ id: layout.id, tier: selectedTier(), level: level() }, state);
        const reason = failures.get(layout.id) || (!check.ok && (explanations[check.reason] || explanations.unavailable));
        button.disabled = Boolean(reason);
        button.title = reason || layout.description;
        button.setAttribute('aria-pressed', String(active?.layout === layout));
        if (reason) messages.add(reason);
      }
      availability.textContent = [...messages].join(' ');
    }
    function reset() {
      active = null;
      choices.setAttribute('aria-busy', 'false');
      for (const button of buttons.values()) button.setAttribute('aria-pressed', 'false');
    }
    function stop(reason = '') {
      const request = active;
      if (request) {
        // The session may still be waiting to take ownership of the token.
        if (request.session) request.session.cancel();
        if (api.getInteraction()?.token === request.token) api.cancelInteraction(request.token, 'layout-cancel');
        if (active === request) reset();
      }
      status.textContent = reason;
    }
    function fail(request, reason) {
      if (active !== request) return;
      const text = explanations[reason] || explanations.failed;
      stop(text);
      if (reason === 'message' || reason === 'space') {
        failures.set(request.layout.id, request.layout.name + ' needs more room on this tier.');
        refresh();
      }

    }
    async function preview(layout) {
      stop();
      if (!panel.open || api.getStep() !== 3) return;
      if (api.isDesignTransactionActive()) {
        status.textContent = 'Finish or discard your current edit before previewing a layout.';
        return;
      }
      const intent = { id: layout.id, tier: selectedTier(), level: level() }, revision = api.getRevision();
      const state = api.getCommittedState();
      const check = engine.describe(intent, state);
      if (!check.ok) { status.textContent = explanations[check.reason] || explanations.unavailable; return; }
      const token = port.begin(revision);
      if (!token) { status.textContent = explanations.unavailable; return; }
      const request = active = { token, revision, intent, layout };
      buttons.get(layout).setAttribute('aria-pressed', 'true');
      choices.setAttribute('aria-busy', 'true');
      status.textContent = 'Checking ' + layout.name.toLowerCase() + '…';
      try {
        const variants = new Set(check.templates.map(t => t.variant));
        // Resolve the same resources the native renderer uses before composing.
        if (state.message) global.CakeDetails.messageBands(state);
        await Promise.all([...variants].map(v => global.CakeDecorationAssets.load(v)));
        if (!current(request)) return fail(request, 'changed');
        await renderer.waitForDecorationAssets([...state.decorations, ...layout.items]);
        await document.fonts?.ready;
        if (!current(request)) return fail(request, 'changed');
        global.CakeDetails.refreshLettering();
        request.session = sessionFor(request, api, port, engine, current);
        const result = request.session.previewRecipe(intent);
        if (!result.ok || !request.session.hasPreview()) return fail(request, result.reason);
        choices.setAttribute('aria-busy', 'false');
        request.ready = true;
        accept();
      } catch (_) { fail(request, 'loading'); }
    }
    for (const layout of global.DecorationComposition.layouts) {
      const button = document.createElement('button'), label = document.createElement('span');
      const image = document.createElement('img'), count = document.createElement('small');
      button.id = 'cake-layout-' + layout.id;
      button.type = 'button';
      button.setAttribute('aria-describedby', 'cake-layout-availability cake-layout-status');
      image.alt = '';
      image.src = global.DecorationCatalog.get(layout.items[0].type)?.thumbnail || '';
      image.loading = 'lazy';
      label.textContent = layout.name;
      count.textContent = layout.quantity + ' pieces';
      label.appendChild(count);
      button.append(image, label);
      choices.appendChild(button);
      buttons.set(layout, button);
      button.addEventListener('click', () => { if (!button.disabled) preview(layout); });
    }
    function accept() {
      const request = active;
      if (!request?.ready) return;
      if (!current(request) || document.fonts?.status === 'loading') return fail(request, 'changed');
      global.CakeDetails.refreshLettering();
      const result = request.session.commit();
      if (!result.ok) {
        stop(explanations[result.reason] || explanations.failed);
        return;
      }
      status.textContent = request.layout.name + ' added. Edit items in “On your cake” or Undo the whole layout.';
    }
    byId('editor')?.addEventListener('close', () => { if (active) stop(); });
    panel.addEventListener('toggle', () => {
      if (!panel.open) stop();
      else refresh();
    });
    byId('decoration-size')?.addEventListener('change', () => { stop(); failures.clear(); refresh(); });
    tier.addEventListener('change', () => { stop(); failures.clear(); refresh(); });
    byId('scene')?.addEventListener('webglcontextlost', () => { if (active) stop(explanations.unavailable); });
    document.fonts?.addEventListener?.('loadingdone', () => {
      if (active?.ready) stop(explanations.changed);
      failures.clear();
      if (panel.open) refresh();
    });
    document.addEventListener('builder:change', event => {
      if (!event.detail.designChanged) return;
      failures.clear();
      status.textContent = '';
      if (panel.open) refresh();
    });
    document.addEventListener('builder:interaction', event => {
      const { token, phase, reason } = event.detail;
      if (!active || token !== active.token || phase === 'begin') return;
      reset();
      status.textContent = reason === 'render-failed' ? explanations.failed : '';

    });
    reset();
    refresh();
  }
  global.BuilderArrangements = Object.freeze({ capabilities, mount });
})(window);
