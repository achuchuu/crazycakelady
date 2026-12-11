/* Optional group records, UI-only selection and pure group-transform proposals.
 * This file does not add fields to the canonical design or persist anything. */
(function (global) {
  'use strict';
  const VERSION = 1, EPS = 1e-7, RAD = Math.PI / 180;
  const copy = x => JSON.parse(JSON.stringify(x));
  const fail = (reason, detail = {}) => ({ ok: false, reason, ...detail });
  const idOK = x => typeof x === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
  const finite = x => typeof x === 'number' && Number.isFinite(x);
  const wrap = x => ((x % 1) + 1) % 1;
  const yaw = x => Math.round(wrap(x / 360) * 360) % 360;
  const rotate = (x, y, angle) => {
    const c = Math.cos(angle * RAD), s = Math.sin(angle * RAD);
    return [c * x + s * y, -s * x + c * y];
  };

  // Members' current decoration transforms are authoritative. Metadata is never
  // a seed for regenerating them on restore, so later individual edits survive.
  function makeRecord(id, memberIds, label = 'Arrangement', kind = null) {
    if (!idOK(id) || !Array.isArray(memberIds) || memberIds.length < 2 ||
        memberIds.some(v => typeof v !== 'string' || !v) || new Set(memberIds).size !== memberIds.length ||
        typeof label !== 'string' || !label.trim() || label.length > 80 ||
        (kind != null && !global.DecorationArrangements.kinds.includes(kind))) return fail('group-record');
    return { ok: true, group: { version: VERSION, id, label: label.trim(), memberIds: memberIds.slice(),
      ...(kind ? { origin: { generator: 'ccl-arrangements', version: VERSION, kind } } : {}) } };
  }
  function validate(groups, decorations) {
    if (!Array.isArray(groups) || !Array.isArray(decorations)) return fail('group-schema');
    const pieceIds = new Set(decorations.map(p => p.id)), ids = new Set(), membership = new Set();
    if (pieceIds.size !== decorations.length) return fail('duplicate-or-missing-id');
    for (const group of groups) {
      if (!group || Object.keys(group).some(k => !['version', 'id', 'label', 'memberIds', 'origin'].includes(k)) ||
          group.version !== VERSION || !makeRecord(group.id, group.memberIds, group.label).ok ||
          ids.has(group.id)) return fail('group-record');
      if (group.origin != null && (Object.keys(group.origin).some(k => !['generator', 'version', 'kind'].includes(k)) || group.origin.generator !== 'ccl-arrangements' || group.origin.version !== VERSION ||
          !global.DecorationArrangements.kinds.includes(group.origin.kind))) return fail('group-version');
      ids.add(group.id);
      for (const id of group.memberIds) {
        if (!pieceIds.has(id)) return fail('missing-member', { groupId: group.id, id });
        if (membership.has(id)) return fail('overlapping-groups', { id });
        membership.add(id);
      }
    }
    return { ok: true };
  }
  function encode(groups, decorations) {
    const result = validate(groups, decorations);
    return result.ok ? { ok: true, extension: { version: VERSION, groups: copy(groups) } } : result;
  }
  function decode(extension, decorations) {
    if (extension == null) return { ok: true, groups: [] }; // Legacy: no grouping.
    if (Array.isArray(extension) || extension.version !== VERSION || !Array.isArray(extension.groups) ||
        Object.keys(extension).some(k => !['version', 'groups'].includes(k))) return fail('group-version');
    const result = validate(extension.groups, decorations);
    return result.ok ? { ok: true, groups: copy(extension.groups) } : result;
  }

  class Selection {
    constructor() { this.ids = new Set(); }
    set(ids, decorations) {
      const live = new Set(decorations.map(p => p.id));
      if (!Array.isArray(ids) || ids.some(id => !live.has(id))) return fail('selection');
      this.ids = new Set(ids);
      return { ok: true, ids: this.values() };
    }
    toggle(id, decorations) {
      if (!decorations.some(p => p.id === id)) return fail('selection');
      if (this.ids.has(id)) this.ids.delete(id); else this.ids.add(id);
      return { ok: true, ids: this.values() };
    }
    reconcile(decorations) {
      const live = new Set(decorations.map(p => p.id));
      this.ids = new Set([...this.ids].filter(id => live.has(id)));
      return this.values();
    }
    values() { return [...this.ids]; }
    clear() { this.ids.clear(); }
  }

  function selected(state, ids) {
    if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) return fail('selection');
    const map = new Map(state.decorations.map(p => [p.id, p]));
    if (ids.some(id => !map.has(id))) return fail('selection');
    return { ok: true, pieces: ids.map(id => map.get(id)) };
  }
  function transform(engine, state, ids, operation = {}, newIds = null) {
    const found = selected(state, ids);
    if (!found.ok) return found;
    const { pieces } = found;
    const stack = engine.geometry.getStack(state.shape, state.heightProfile);
    if (!stack || !Number.isInteger(state.tiers) || state.tiers < 1 || state.tiers >= stack.length) return fail('invalid-state');
    if (pieces.some(p => p.tier != null && (p.tier < 1 || p.tier > state.tiers))) return fail('missing-tier');
    const side = pieces[0].surface === 'side';
    if (pieces.some(p => (p.surface === 'side') !== side)) return fail('mixed-surfaces');
    const angle = operation.rotation ?? 0;
    if (!Number.isInteger(angle) || Math.abs(angle) > 36000) return fail('orientation');
    if (newIds != null && (!Array.isArray(newIds) || newIds.length !== pieces.length || newIds.some(id => !idOK(id))))
      return fail('ids');
    const units = stack[1].width / .28;
    let candidates;
    if (!side) {
      const dx = operation.dxM ?? 0, dz = operation.dzM ?? 0;
      if (!finite(dx) || !finite(dz) || Math.abs(dx) > 10 || Math.abs(dz) > 10 ||
          operation.du != null || operation.dv != null) return fail('coordinates');
      const points = pieces.map(p => engine.geometry.percentToLocal(stack[p.tier || state.tiers], p.x, p.y));
      const center = points.reduce((sum, p) => [sum[0] + p[0] / points.length, sum[1] + p[1] / points.length], [0, 0]);
      candidates = pieces.map((p, i) => {
        const surface = stack[p.tier || state.tiers];
        const [x, z] = rotate(points[i][0] - center[0], points[i][1] - center[1], angle);
        return { ...p, id: newIds ? newIds[i] : p.id,
          x: 50 + (x + center[0] + dx * units) / surface.width * 100,
          y: 50 + (z + center[1] + dz * units) / surface.width * 100,
          rotation: yaw((p.rotation || 0) + angle) };
      });
      if (candidates.some(p => p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100)) return fail('surface');
    } else {
      const tier = pieces[0].tier || state.tiers;
      const mixedTiers = pieces.some(p => (p.tier || state.tiers) !== tier);
      if (mixedTiers && angle) return fail('mixed-tiers');
      const du = operation.du ?? 0, dv = operation.dv ?? 0;
      if (!finite(du) || !finite(dv) || Math.abs(du) > 1 || Math.abs(dv) > 1 ||
          operation.dxM != null || operation.dzM != null ||
          pieces.some(p => !finite(p.u) || !finite(p.v))) return fail('coordinates');
      if (mixedTiers) {
        candidates = pieces.map((p, i) => ({ ...p, id: newIds ? newIds[i] : p.id,
          u: wrap(p.u + du), v: p.v + dv }));
        if (candidates.some(p => p.v < .18 || p.v > .82)) return fail('side-height');
        return engine.validateBatch(state, candidates, newIds ? [] : ids);
      }
      const surface = stack[tier], [bottom, top] = engine.geometry.regions(surface).wall;
      const us = pieces.map(p => wrap(p.u)).sort((a, b) => a - b);
      let cut = us[0], largest = -1;
      for (let i = 0; i < us.length; i++) {
        const gap = (i === us.length - 1 ? us[0] + 1 : us[i + 1]) - us[i];
        if (gap > largest) { largest = gap; cut = us[(i + 1) % us.length]; }
      }
      // Surface-space rotation has no unique short unwrapping for a group
      // spanning more than half a wall. Translation alone remains unambiguous.
      if (angle && 1 - largest > .5 + EPS) return fail('side-span');
      const points = pieces.map(p => [wrap(p.u - cut) * surface.perimeterLength, p.v * (top - bottom)]);
      const center = points.reduce((s, p) => [s[0] + p[0] / pieces.length, s[1] + p[1] / pieces.length], [0, 0]);
      candidates = pieces.map((p, i) => {
        const [x, y] = rotate(points[i][0] - center[0], points[i][1] - center[1], angle);
        return { ...p, id: newIds ? newIds[i] : p.id,
          u: wrap(cut + (x + center[0]) / surface.perimeterLength + du),
          v: (y + center[1]) / (top - bottom) + dv, rotation: yaw((p.rotation || 0) + angle) };
      });
      if (candidates.some(p => p.v < .18 || p.v > .82)) return fail('side-height');
    }
    return engine.validateBatch(state, candidates, newIds ? [] : ids);
  }
  function regroup(groups, decorations, ids, groupId, label) {
    const check = validate(groups, decorations);
    if (!check.ok) return check;
    if (groups.some(g => g.memberIds.some(id => ids.includes(id)))) return fail('already-grouped');
    const made = makeRecord(groupId, ids, label);
    if (!made.ok) return made;
    const next = [...groups, made.group], result = validate(next, decorations);
    return result.ok ? { ok: true, groups: copy(next) } : result;
  }
  function ungroup(groups, decorations, groupId) {
    if (!groups.some(g => g.id === groupId)) return fail('group-not-found');
    const next = groups.filter(g => g.id !== groupId), result = validate(next, decorations);
    return result.ok ? { ok: true, groups: copy(next) } : result;
  }
  function duplicateRecords(groups, ids, newIds, groupIds) {
    const mapping = new Map(ids.map((id, i) => [id, newIds[i]]));
    const full = groups.filter(g => g.memberIds.every(id => mapping.has(id)));
    if (!Array.isArray(groupIds) || groupIds.length !== full.length) return fail('ids');
    // A partial group copy is intentionally ungrouped; originals are unchanged.
    return { ok: true, groups: [...copy(groups), ...full.map((g, i) => ({ ...copy(g), id: groupIds[i],
      label: (g.label + ' copy').slice(0, 80), memberIds: g.memberIds.map(id => mapping.get(id)) }))] };
  }
  global.DecorationGroups = Object.freeze({ version: VERSION, Selection, makeRecord, validate, encode, decode,
    transform, regroup, ungroup, duplicateRecords });
})(window);
