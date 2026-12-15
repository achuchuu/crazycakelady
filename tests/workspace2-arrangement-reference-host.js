/* DEVELOPMENT FIXTURE ONLY. Not Builder state/history or canonical persistence.
 * Simulates the proposed owner port to test atomicity without editing teammates. */
(function (global) {
  'use strict';
  const copy = x => JSON.parse(JSON.stringify(x));
  function create(engine, initial, onView = () => {}, capabilities = {}) {
    let state = copy(initial), groups = [], revision = 0, serial = 0, tokenNumber = 0, active = null, overlay = null;
    const undo = [], redo = [], allocated = new Set(state.decorations.map(p => p.id));
    const effects = { commits: 0, previews: 0, cancellations: 0 };
    const fail = reason => ({ ok: false, reason });
    const snapshot = () => ({ state: copy(state), groups: copy(groups) });
    const notify = () => onView(copy(overlay ? { ...state, decorations: overlay.decorations } : state));
    function replace(next) {
      const result = engine.validateScene(next.state), metadata = global.DecorationGroups.validate(next.groups, next.state.decorations);
      if (!result.ok) return result;
      if (!metadata.ok) return metadata;
      undo.push(snapshot()); redo.length = 0;
      state = copy(next.state); groups = copy(next.groups); revision++;
      overlay = null; effects.commits++; notify(); return { ok: true };
    }
    const host = {
      contractVersion: 1, capabilities: { transactions: 1, groups: 1, persistenceGroups: 1, ...capabilities },
      read: () => ({ revision, ...snapshot() }),
      reserveIds(count, kind) {
        return Array.from({ length: count }, () => {
          let id;
          do { id = 'phase7-' + kind + '-' + (++serial); } while (allocated.has(id));
          allocated.add(id); return id;
        });
      },
      begin({ baseRevision, label }) {
        if (active || baseRevision !== revision) return fail('busy-or-stale');
        active = { token: 'tx-' + (++tokenNumber), baseRevision, label };
        return { ok: true, token: active.token };
      },
      preview(token, payload) {
        if (active?.token !== token || active.baseRevision !== revision) return fail('stale');
        overlay = copy(payload); effects.previews++; notify(); return { ok: true };
      },
      clearPreview(token) {
        if (active?.token !== token) return fail('token');
        overlay = null; notify(); return { ok: true };
      },
      cancel(token) {
        if (active?.token !== token) return fail('token');
        active = null; overlay = null; effects.cancellations++; notify(); return { ok: true };
      },
      commit(token, payload) {
        if (active?.token !== token || active.baseRevision !== revision || payload.baseRevision !== revision) return fail('stale');
        const result = replace({ state: { ...state, decorations: payload.decorations }, groups: payload.groups });
        if (result.ok) active = null;
        return result;
      }
    };
    return {
      host,
      inspect: () => ({ undo: undo.length, redo: redo.length, effects: copy(effects), active: Boolean(active), overlay: copy(overlay) }),
      structure(patch) { return replace({ state: { ...state, ...copy(patch), decorations: copy(state.decorations) }, groups }); },
      undo() {
        if (active || !undo.length) return fail('busy-or-empty');
        redo.push(snapshot()); const next = undo.pop(); state = next.state; groups = next.groups; revision++; notify(); return { ok: true };
      },
      redo() {
        if (active || !redo.length) return fail('busy-or-empty');
        undo.push(snapshot()); const next = redo.pop(); state = next.state; groups = next.groups; revision++; notify(); return { ok: true };
      },
      exportFixture() {
        return JSON.stringify({ schema: 'ccl-arrangement-test-fixture', version: 1, design: state,
          arrangements: global.DecorationGroups.encode(groups, state.decorations).extension });
      },
      importFixture(text) {
        try {
          const raw = JSON.parse(text);
          if (raw.schema !== 'ccl-arrangement-test-fixture' || raw.version !== 1 || !Array.isArray(raw.design?.decorations)) return fail('fixture-version');
          const decoded = global.DecorationGroups.decode(raw.arrangements, raw.design.decorations);
          return decoded.ok ? replace({ state: raw.design, groups: decoded.groups }) : decoded;
        } catch { return fail('fixture-json'); }
      }
    };
  }
  global.Workspace2ArrangementReferenceHost = Object.freeze({ create });
})(window);
