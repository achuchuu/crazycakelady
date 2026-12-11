/* Explicit, injected transaction boundary; NEVER falls back to Builder.setState.
 * The v1 port below is a proposal for the owners, not a claim about their APIs.
 * A reference host lives ONLY in tests/. */
(function (global) {
  'use strict';
  const copy = x => JSON.parse(JSON.stringify(x));
  const fail = (reason, detail = {}) => ({ ok: false, reason, ...detail });
  function create({ engine, host }) {
    const groups = global.DecorationGroups;
    if (!engine || !groups || host?.contractVersion !== 1 || host.capabilities?.transactions !== 1 ||
        ['read', 'reserveIds', 'begin', 'preview', 'clearPreview', 'commit', 'cancel'].some(name => typeof host[name] !== 'function'))
      throw Error('Workspace 1 must supply the reviewed v1 atomic interaction port. No legacy-state fallback is allowed.');
    const capabilities = Object.freeze({ transactions: 1, groups: host.capabilities.groups === 1 &&
      host.capabilities.persistenceGroups === 1 });
    let active = null;
    function read() {
      const snapshot = host.read();
      if (!snapshot || !(typeof snapshot.revision === 'string' || Number.isSafeInteger(snapshot.revision)) ||
          !snapshot.state || !Array.isArray(snapshot.state.decorations) || !Array.isArray(snapshot.groups))
        throw Error('The owner must return an immutable-by-copy committed snapshot and monotonic revision.');
      return copy(snapshot);
    }
    function cancel() {
      if (!active) return { ok: true };
      const token = active.token;
      active = null;
      try { return host.cancel(token)?.ok === true ? { ok: true } : fail('host-cancel'); }
      catch (error) { return fail('host-cancel', { message: error.message }); }
    }
    function start(kind, label) {
      if (active && active.kind !== kind) {
        const cleared = cancel(); if (!cleared.ok) return cleared;
      }
      if (active) {
        if (read().revision !== active.base.revision) { cancel(); return fail('stale'); }
        return { ok: true };
      }
      const base = read(), valid = groups.validate(base.groups, base.state.decorations);
      if (!valid.ok) return valid;
      const begun = host.begin({ baseRevision: base.revision, label });
      if (begun?.ok !== true || begun.token == null) return fail('host-begin');
      active = { token: begun.token, base, kind, label, ids: [], groupIds: [], pending: null };
      return { ok: true };
    }
    function reserve(count, kind) {
      const list = kind === 'piece' ? active.ids : active.groupIds;
      if (list.length < count) {
        const next = host.reserveIds(count - list.length, kind);
        if (!Array.isArray(next) || next.length !== count - list.length || next.some(id => typeof id !== 'string' || !id))
          throw Error('Owner ID allocation failed.');
        list.push(...next);
      }
      return list.slice(0, count);
    }
    function reject(result) {
      if (active) {
        active.pending = null;
        if (host.clearPreview(active.token)?.ok !== true) { cancel(); return fail('host-preview'); }
      }
      return result;
    }
    function show(result, nextGroups) {
      if (!result.ok) return reject(result);
      const checked = groups.validate(nextGroups, result.decorations);
      if (!checked.ok) return reject(checked);
      if (read().revision !== active.base.revision) { cancel(); return fail('stale'); }
      const pending = { decorations: copy(result.decorations), groups: copy(nextGroups),
        baseRevision: active.base.revision, label: active.label };
      if (host.preview(active.token, copy(pending))?.ok !== true) return reject(fail('host-preview'));
      active.pending = pending;
      return { ...copy(result), groups: copy(nextGroups) };
    }
    function guarded(action) {
      try { return action(); }
      catch (error) { cancel(); return fail('host-error', { message: error.message }); }
    }
    function previewRecipe(recipe) {
      return guarded(() => {
        if (recipe?.grouped && !capabilities.groups) return reject(fail('group-integration-gate'));
        const started = start('recipe', 'Create decoration arrangement'); if (!started.ok) return started;
        const base = active.base, description = engine.describe(recipe, base.state);
        if (!description.ok) return reject(description);
        const result = engine.plan(base.state, recipe, reserve(description.quantity, 'piece'));
        if (!result.ok) return reject(result);
        let nextGroups = base.groups;
        if (recipe.grouped) {
          const made = groups.makeRecord(reserve(1, 'group')[0], result.pieces.map(p => p.id), recipe.label || 'Arrangement', recipe.kind);
          if (!made.ok) return reject(made);
          nextGroups = [...nextGroups, made.group];
        }
        return show(result, nextGroups);
      });
    }
    function previewTransform(ids, operation, { duplicate = false } = {}) {
      return guarded(() => {
        if (!capabilities.groups) return reject(fail('group-integration-gate'));
        const started = start(duplicate ? 'duplicate' : 'transform', duplicate ? 'Duplicate decoration selection' : 'Transform decoration selection');
        if (!started.ok) return started;
        const base = active.base, newIds = duplicate ? reserve(ids.length, 'piece') : null;
        const result = groups.transform(engine, base.state, ids, operation, newIds);
        if (!result.ok) return reject(result);
        let nextGroups = base.groups;
        if (duplicate) {
          const count = base.groups.filter(g => g.memberIds.every(id => ids.includes(id))).length;
          const copied = groups.duplicateRecords(base.groups, ids, newIds, reserve(count, 'group'));
          if (!copied.ok) return reject(copied);
          nextGroups = copied.groups;
        }
        return show(result, nextGroups);
      });
    }
    function previewGrouping(ids, label) {
      return guarded(() => {
        if (!capabilities.groups) return reject(fail('group-integration-gate'));
        const started = start('group', 'Group decoration selection'); if (!started.ok) return started;
        const base = active.base;
        const result = groups.regroup(base.groups, base.state.decorations, ids, reserve(1, 'group')[0], label);
        return result.ok ? show({ ok: true, decorations: base.state.decorations }, result.groups) : reject(result);
      });
    }
    function previewUngroup(groupId) {
      return guarded(() => {
        if (!capabilities.groups) return reject(fail('group-integration-gate'));
        const started = start('ungroup', 'Ungroup decorations'); if (!started.ok) return started;
        const base = active.base, result = groups.ungroup(base.groups, base.state.decorations, groupId);
        return result.ok ? show({ ok: true, decorations: base.state.decorations }, result.groups) : reject(result);
      });
    }
    function commit() {
      return guarded(() => {
        if (!active?.pending) return fail('no-preview');
        if (read().revision !== active.base.revision) { cancel(); return fail('stale'); }
        // Recheck against current geometry/capacity before the one atomic owner
        // commit. No expensive pricing/persistence calls happen in previews.
        const checked = engine.validateScene({ ...active.base.state, decorations: active.pending.decorations });
        if (!checked.ok) return reject(checked);
        const metadata = groups.validate(active.pending.groups, active.pending.decorations);
        if (!metadata.ok) return reject(metadata);
        const { token, pending, base } = active;
        if (JSON.stringify([pending.decorations, pending.groups]) === JSON.stringify([base.state.decorations, base.groups])) {
          const result = cancel(); return result.ok ? { ok: true, changed: false } : result;
        }
        const accepted = host.commit(token, copy(pending));
        if (accepted?.ok !== true) { cancel(); return fail('host-commit', { detail: accepted?.reason }); }
        active = null;
        return { ok: true, changed: true };
      });
    }
    return Object.freeze({ capabilities, previewRecipe, previewTransform, previewGrouping, previewUngroup, commit, cancel,
      hasPreview: () => Boolean(active?.pending) });
  }
  global.DecorationArrangementSession = Object.freeze({ version: 1, create });
})(window);
