/* Standalone, opt-in controls for Workspace 5. Not mounted in builder.html.
 * All labels use textContent; all writes go through the explicit session port. */
(function (global) {
  'use strict';
  let nextMount = 0;
  function mount(root, { engine, session, read }) {
    if (!root || !engine || !session || typeof read !== 'function') throw Error('Controls require an owner-bound arrangement session.');
    const doc = root.ownerDocument, prefix = 'ccl-arrange-' + (++nextMount) + '-', fields = {}, listeners = [];
    const selection = new global.DecorationGroups.Selection();
    const node = (tag, text) => { const e = doc.createElement(tag); if (text) e.textContent = text; return e; };
    const listen = (e, event, fn) => { e.addEventListener(event, fn); listeners.push(() => e.removeEventListener(event, fn)); };
    const fieldset = title => { const e = node('fieldset'); e.append(node('legend', title)); root.append(e); return e; };
    const field = (parent, key, label, type, value, attributes = {}) => {
      const box = node('label', label), input = node(type === 'select' ? 'select' : 'input');
      input.id = prefix + key; box.htmlFor = input.id;
      input.dataset.field = key;
      if (type !== 'select') input.type = type;
      for (const [k, v] of Object.entries(attributes)) input.setAttribute(k, String(v));
      if (value != null) input.value = String(value);
      box.append(input); parent.append(box); fields[key] = input; return input;
    };
    const option = (select, value, label) => { const o = node('option', label); o.value = value; select.append(o); return o; };
    const button = (parent, key, text, action) => {
      const b = node('button', text); b.type = 'button'; b.dataset.action = key;
      parent.append(b); fields[key] = b; listen(b, 'click', action); return b;
    };
    const number = key => Number(fields[key].value);
    root.replaceChildren(); root.classList.add('ccl-arrangement-controls');
    root.append(node('p', 'Preview first, then Apply once. Spacing is center-to-center in the existing asset-reference scale, not a physical cake measurement. Nothing is resized or dropped to make a layout fit.'));
    const recipeBox = fieldset('Arrangement');
    const kind = field(recipeBox, 'kind', 'Layout', 'select');
    const titles = { 'floral-cluster': 'Floral cluster', 'floral-foliage': 'Flowers and supplied foliage',
      'fruit-cluster': 'Whole fruit, berries and slices', cluster: 'Mixed cluster', circle: 'Circle / arc',
      symmetric: 'Mirrored pairs', repeat: 'Repeated line', cascade: 'Tier-to-tier floral cascade',
      border: 'Top / ledge piping border', 'side-pattern': 'Sidewall piping pattern' };
    for (const [value, label] of Object.entries(titles)) {
      const o = option(kind, value, label);
      if (value === 'floral-foliage' && !engine.catalog.entries.some(e => e.category === 'foliage')) o.disabled = true;
    }
    field(recipeBox, 'primary', 'Primary piece / variant', 'select');
    field(recipeBox, 'secondary', 'Second piece / variant (cycled; mirrored pairs match)', 'select');
    const distribution = field(recipeBox, 'distribution', 'Distribution', 'select');
    option(distribution, 'count', 'Exact quantity'); option(distribution, 'spacing', 'Cover path using maximum spacing');
    field(recipeBox, 'quantity', 'Quantity (total pieces)', 'number', 7, { min: 1, max: engine.capacity, step: 1 });
    field(recipeBox, 'spacing', 'Center spacing / maximum path pitch (reference mm; blank = metadata)', 'number', '', { min: .1, step: .1 });
    field(recipeBox, 'scale', 'Requested model scale', 'number', 1, { min: .1, max: 4, step: .05 });
    field(recipeBox, 'coverage', 'Path coverage (%)', 'number', 100, { min: .01, max: 100, step: .01 });
    field(recipeBox, 'start', 'Path start (degrees around perimeter)', 'number', 0, { min: 0, max: 360, step: 1 });
    const direction = field(recipeBox, 'direction', 'Direction', 'select');
    option(direction, '1', 'Forward (+perimeter)'); option(direction, '-1', 'Reverse (-perimeter)');
    field(recipeBox, 'angle', 'Turn layout / motif (degrees)', 'number', 0, { min: -360, max: 360, step: 1 });
    field(recipeBox, 'radius', 'Circle radius (reference mm)', 'number', 80, { min: 1, step: 1 });
    const tier = field(recipeBox, 'tier', 'Attachment tier', 'select');
    field(recipeBox, 'endTier', 'Cascade ends at tier', 'number', 1, { min: 1, max: 5, step: 1 });
    field(recipeBox, 'sweep', 'Cascade wrap / sweep (%)', 'number', 8, { min: 0, max: 100, step: .1 });
    field(recipeBox, 'x', 'Top center X (%)', 'number', 50, { min: 0, max: 100, step: 1 });
    field(recipeBox, 'y', 'Top center depth (%)', 'number', 50, { min: 0, max: 100, step: 1 });
    field(recipeBox, 'v', 'Sidewall center height (%)', 'number', 50, { min: 18, max: 82, step: 1 });
    field(recipeBox, 'inset', 'Extra border clearance (reference mm)', 'number', 1, { min: 0, step: .1 });
    const grouped = field(recipeBox, 'grouped', 'Keep new arrangement grouped (requires owner integration)', 'checkbox');
    grouped.disabled = !session.capabilities.groups;
    field(recipeBox, 'label', 'Group label', 'text', 'Arrangement', { maxlength: 80 });
    const status = node('p'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); root.append(status);
    const applyBox = fieldset('Preview transaction');
    function report(result) {
      status.textContent = result.ok ? (result.summary ? 'Ready: ' + result.summary.quantity + ' pieces; center pitch ' +
        (result.summary.actualSpacingM * 1000).toFixed(1) + ' reference mm. Apply or Cancel.' : 'Operation accepted.')
        : global.DecorationArrangements.explain(result) + (result.issues?.length ? ' Affected IDs: ' + result.issues.map(i => i.id).join(', ') : '');
      fields.apply.disabled = !session.hasPreview();
      return result;
    }
    function cancelForEdit() {
      const pending = session.hasPreview(); const result = session.cancel(); fields.apply.disabled = true;
      if (!result.ok) report(result); else if (pending) status.textContent = 'Previous preview cancelled. Preview the changed controls before applying.';
    }
    function item(key) { const [type, variant] = fields[key].value.split('/'); return { type, variant }; }
    function recipe() {
      const r = { kind: kind.value, items: [item('primary')], quantity: number('quantity'), scale: number('scale'),
        distribution: fields.distribution.disabled ? 'count' : fields.distribution.value,
        coverage: number('coverage') / 100, direction: number('direction'), start: number('start') / 360,
        angle: number('angle'), radiusM: number('radius') / 1000, x: number('x'), y: number('y'),
        v: number('v') / 100, insetM: number('inset') / 1000, endTier: number('endTier'),
        sweep: number('sweep') / 100, grouped: grouped.checked, label: fields.label.value };
      if (fields.secondary.value) r.items.push(item('secondary'));
      if (tier.value !== 'top') r.tier = number('tier');
      if (fields.spacing.value !== '') r.spacingM = number('spacing') / 1000;
      return r;
    }
    button(applyBox, 'preview', 'Preview arrangement', () => report(session.previewRecipe(recipe())));
    button(applyBox, 'apply', 'Apply once', () => { const r = report(session.commit()); if (r.ok) refresh(); }); fields.apply.disabled = true;
    button(applyBox, 'cancel', 'Cancel preview', () => report(session.cancel()));
    const groupBox = fieldset('Multi-selection and groups'); groupBox.disabled = !session.capabilities.groups;
    const list = field(groupBox, 'selection', 'Placed pieces (Ctrl / Command or Shift to select several)', 'select', null, { multiple: 'multiple', size: 7 });
    field(groupBox, 'dx', 'Top shift X (reference mm)', 'number', 0, { step: 1 });
    field(groupBox, 'dz', 'Top shift depth (reference mm)', 'number', 0, { step: 1 });
    field(groupBox, 'du', 'Side shift around perimeter (%)', 'number', 0, { min: -100, max: 100, step: .1 });
    field(groupBox, 'dv', 'Side shift vertically (%)', 'number', 0, { min: -100, max: 100, step: .1 });
    field(groupBox, 'turn', 'Group turn (degrees)', 'number', 0, { min: -360, max: 360, step: 1 });
    function transform(duplicate) {
      const ids = selection.values(), pieces = read().state.decorations.filter(p => ids.includes(p.id));
      const operation = pieces[0]?.surface === 'side' ? { du: number('du') / 100, dv: number('dv') / 100 }
        : { dxM: number('dx') / 1000, dzM: number('dz') / 1000 };
      operation.rotation = number('turn'); report(session.previewTransform(ids, operation, { duplicate }));
    }
    button(groupBox, 'move', 'Preview move / turn', () => transform(false));
    button(groupBox, 'duplicate', 'Preview duplicate with offset', () => transform(true));
    button(groupBox, 'group', 'Preview grouping selection', () => report(session.previewGrouping(selection.values(), fields.label.value)));
    const groupList = field(groupBox, 'groups', 'Existing group', 'select');
    button(groupBox, 'select-group', 'Select group members', () => {
      cancelForEdit(); const group = read().groups.find(g => g.id === groupList.value);
      if (group) { selection.set(group.memberIds, read().state.decorations); refresh(); }
    });
    button(groupBox, 'ungroup', 'Preview ungrouping', () => report(session.previewUngroup(groupList.value)));
    root.append(node('p', 'Foliage requires actual supplied meshes and documented usage rights. Side mounts for bow, scroll and swag remain blocked pending their contact corrections. Multi-surface group rotation is not inferred.'));
    function populateAssets() {
      const expected = kind.value === 'floral-cluster' || kind.value === 'cascade' || kind.value === 'floral-foliage' ? ['flowers', 'foliage']
        : kind.value === 'fruit-cluster' ? ['fruit'] : ['border', 'side-pattern'].includes(kind.value) ? ['piping'] : null;
      for (const key of ['primary', 'secondary']) {
        const select = fields[key], old = select.value; select.replaceChildren();
        if (key === 'secondary') option(select, '', 'None');
        for (const entry of engine.catalog.entries.filter(e => !expected || expected.includes(e.category)))
          for (const variant of Object.values(entry.variants)) option(select, entry.id + '/' + variant.id, entry.name + ' / ' + variant.id);
        if ([...select.options].some(o => o.value === old)) select.value = old;
        else if (key === 'primary' && expected?.includes('flowers')) select.value = 'daisy/standard';
        else if (key === 'primary' && expected?.includes('fruit')) select.value = 'blueberry/single';
        else if (key === 'primary' && expected?.includes('piping')) select.value = 'shell/classic';
      }
      const path = ['border', 'side-pattern', 'circle'].includes(kind.value), cascade = kind.value === 'cascade';
      for (const key of ['coverage', 'distribution']) fields[key].disabled = !path;
      fields.quantity.disabled = path && distribution.value === 'spacing';
      fields.start.disabled = !(path || cascade); fields.radius.disabled = kind.value !== 'circle';
      fields.inset.disabled = kind.value !== 'border'; fields.v.disabled = kind.value !== 'side-pattern';
      fields.endTier.disabled = !cascade; fields.sweep.disabled = !cascade;
      fields.x.disabled = fields.y.disabled = ['border', 'side-pattern', 'cascade'].includes(kind.value);
    }
    function refresh() {
      const snapshot = read(), selected = selection.reconcile(snapshot.state.decorations), oldTier = tier.value, oldGroup = groupList.value;
      tier.replaceChildren(); option(tier, 'top', 'Follow current top tier');
      for (let i = 1; i <= snapshot.state.tiers; i++) option(tier, String(i), 'Fixed tier ' + i);
      if ([...tier.options].some(o => o.value === oldTier)) tier.value = oldTier;
      list.replaceChildren();
      for (const p of snapshot.state.decorations) {
        const o = option(list, p.id, p.id + ' - ' + p.type + '/' + (p.variant || 'default')); o.selected = selected.includes(p.id);
      }
      groupList.replaceChildren(); for (const g of snapshot.groups) option(groupList, g.id, g.label);
      if ([...groupList.options].some(o => o.value === oldGroup)) groupList.value = oldGroup;
      fields.apply.disabled = !session.hasPreview();
    }
    for (const [key, input] of Object.entries(fields)) if (input.tagName !== 'BUTTON')
      listen(input, 'input', () => { cancelForEdit(); if (key === 'kind' || key === 'distribution') populateAssets(); });
    listen(list, 'change', () => selection.set([...list.selectedOptions].map(o => o.value), read().state.decorations));
    listen(root, 'keydown', event => { if (event.key === 'Escape') { event.preventDefault(); report(session.cancel()); } });
    populateAssets(); refresh(); status.textContent = 'No preview. Approved capacity: ' + engine.capacity + ' pieces.';
    return Object.freeze({ refresh, dispose() { session.cancel(); listeners.splice(0).forEach(remove => remove()); root.replaceChildren(); } });
  }
  global.DecorationArrangementControls = Object.freeze({ version: 1, mount });
})(window);
