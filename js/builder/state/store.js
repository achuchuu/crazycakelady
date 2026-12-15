import { normalizeState, copy, requireDesignCapacity, withGallerySize } from './validate.js';
import { DEFAULT_STATE } from './defaults.js';
import { calculatePrice, presentEstimate } from '../logic/pricing.js';
import { historyStatus, MAX_HISTORY, arrangementEdit, clearArrangements, remember, moveHistory, arrangements } from './history.js';
import { MAX_DECORATIONS, MAX_TIERS, extras, catalog } from '../logic/menu.js';
import { customUI, composer, renderer } from '../ui/session.js';
import { describeChange, same, transformFields } from './changes.js';
import { feedback } from '../ui/feedback.js';
import { DecorationPlacement } from '../logic/placement.js';
import { DecorationCatalog } from '../logic/decorations.js';
import { BuilderDesignCodec } from '../logic/serialize.js';
import { DecorationRecipes } from '../logic/recipes.js';
import { CCLDesignJSON } from '../logic/json.js';

let state = normalizeState(DEFAULT_STATE);
let selectedId = state.selectedId;
delete state.selectedId;
let revision = 0, interactionSerial = 0, interaction = null, notifying = false;
let priceCache = null;

const subscribers = new Set();
function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}
function render(changes = null, preview = false) {
  const view = presentation();
  for (const update of subscribers) update(view, changes, preview);
}
function resetInteraction(reason) {
  if (interaction) cancelInteraction(interaction.token, reason);
}
function estimate() {
  if (!priceCache) priceCache = calculatePrice(state);
  return priceCache;
}
const pricingRows = () => estimate().rows;
const getPrice = () => estimate().total;
const getPriceInfo = () => ({ ...estimate().info });
const getHistoryStatus = () => historyStatus(interaction);
function getEstimate() { return presentEstimate(pricingRows(), getPrice(), getPriceInfo()); }
function getPriceBreakdown() { return pricingRows().map(row => ({ ...row })); }
function writable() {
  if (notifying) throw Error('Schedule Builder edits after the current change notification.');
}
function emit(type, detail) {
  notifying = true;
  try { document.dispatchEvent(new CustomEvent(type, { detail })); }
  finally { notifying = false; }
}
function presentation() { return { ...(interaction?.preview || state), selectedId }; }
function getState() { return { ...copy(state), selectedId }; }
function getCommittedState() { return copy(state); }
function getPresentationState() { return copy(presentation()); }
function getRevision() { return revision; }
function getLimits() { return { decorations: MAX_DECORATIONS, historyStates: MAX_HISTORY, tiers: MAX_TIERS }; }
function isDesignTransactionActive() {
  return Boolean(interaction || customUI?.hasTextDraft?.());
}
function getInteraction() {
  return interaction ? { token: interaction.token, ids: [...interaction.ids], label: interaction.label,
    ...(interaction.mode ? { mode: interaction.mode } : {}),
    revision: interaction.revision, field: interaction.field || null, valid: !interaction.reason, reason: interaction.reason || null } : null;
}
function validSelection(id, design = state) { return design.decorations.some(piece => piece.id === id) ? id : null; }
function publish(changes, options = {}) {
  emit('builder:change', { state: getState(), fromHistory: Boolean(options.fromHistory),
    designChanged: changes.fields.length > 0, kind: changes.fields.length ? 'design' : 'selection',
    revision, label: options.label || 'Edit design', changes });
}
function selectDecoration(id, options = {}) {
  writable();
  const nextId = validSelection(id);
  if (nextId === selectedId) return getState();
  if (interaction) cancelInteraction(interaction.token, 'selection');
  const changes = describeChange(state, state, selectedId, nextId);
  selectedId = nextId;
  feedback('');
  render(changes);
  publish(changes, options);
  return getState();
}
// Called with already-normalized, private data. History restoration deliberately
// bypasses normalization and the placement search so exact transforms survive.
function commitDesign(next, nextId, options = {}, restoring = false) {
  nextId = validSelection(nextId, next);
  const changes = describeChange(state, next, selectedId, nextId);
  if (!changes.fields.length) {
    if (options[arrangementEdit] === null) {
      clearArrangements();
      composer?.refresh();
    }
    return selectDecoration(nextId, options);
  }
  const previous = { design: state, selectedId, revision, priceCache };
  state = next; selectedId = nextId; revision++;
  if (changes.priceChanged) priceCache = null;
  try { render(changes); }
  catch (error) {
    state = previous.design;
    selectedId = previous.selectedId;
    revision = previous.revision;
    priceCache = previous.priceCache;
    try { render(); } catch (_) { /* Keep the original synchronous failure. */ }
    throw error;
  }
  feedback('');
  for (const id of ['cake-share-result', 'cake-share-json', 'cake-cart-link']) {
    const element = document.getElementById(id);
    if (element) element.hidden = true;
  }

  if (!restoring) remember(next, nextId, options, previous, changes, revision);
  publish(changes, options);
  return getState();
}
function setState(nextState, options = {}) {
  writable();
  const source = nextState && typeof nextState === 'object' && !Array.isArray(nextState) ? nextState : {};
  requireDesignCapacity(source);
  if (interaction) cancelInteraction(interaction.token, 'state-replaced');
  const { selectedId: nextId, ...design } = source;
  // The common legacy selection path must not normalize or serialize every piece.
  if (same(design, state)) return selectDecoration(nextId, options);
  const next = normalizeState(source);
  const normalizedId = next.selectedId;
  delete next.selectedId;
  if (['shape', 'tiers', 'heightProfile'].every(key => next[key] === state[key])) {
    const previous = new Map(state.decorations.map(piece => [piece.id, piece]));
    const supplied = new Map((Array.isArray(source.decorations) ? source.decorations : []).filter(Boolean).map(piece => [piece.id, piece]));
    next.decorations = next.decorations.map(piece => same(previous.get(piece.id), supplied.get(piece.id))
      ? previous.get(piece.id) : piece);
  }
  return commitDesign(next, normalizedId, options);
}
function correctMessage() {
  writable();
  if (interaction) return { ok: false, reason: 'busy' };
  const proposal = DecorationPlacement.clearMessage(state, extras.decorations);
  if (!proposal.decorations) return { ok: false, reason: proposal.reason };
  commitDesign({ ...state, decorations: proposal.decorations }, selectedId, { label: 'Clear message area' });
  return { ok: true };
}
function switchToCustomCake() {
  if (!state.inspiredBy) return;
  const {shape, tiers, heightProfile, weight, edibility} = DEFAULT_STATE;
  const {inspiredBy, ...custom} = getState();
  setState({...custom, shape, tiers, heightProfile, weight, edibility}, {label:'Switch to a custom cake'});
}
// Only interactive sizing uses this preflight. Import and history restore
// exact coordinates, including older arrangements with overlapping pieces.
function changeStructure(patch) {
  writable();
  if (state.inspiredBy) return;
  // Validate the authored anchors. Legacy normalization would clamp a
  // removed tier or project a covered piece onto the new exposed ledge.
  const { shape, tiers, heightProfile } = normalizeState({ ...state, ...patch, decorations: [] });
  const next = { ...state, shape, tiers, ...(catalog ? { heightProfile } : {}) };
  if (next.decorations.length && DecorationPlacement?.validateAll) {
    const result = DecorationPlacement.validateAll(next, extras.decorations, true);
    if (!result.ok) {
      customUI?.refreshControls();
      customUI?.render();
      const piece = next.decorations.find(item => item.id === result.id);
      const name = DecorationCatalog?.get(piece?.type)?.name || 'A decoration';
      const problem = result.reason === 'tier' ? ' is on tier ' + piece.tier : ' won’t fit this size';
      feedback(name + problem + '. Move it in Decorate first. Your cake is unchanged.');
      return;
    }
  }

  if (interaction) cancelInteraction(interaction.token, 'state-replaced');
  commitDesign(next, selectedId, { label: 'Change cake size' });

}
function normalizeDesign(input) { return copy(normalizeState(input)); }
function applyDesign(document, options = {}) {
  writable();
  if (!BuilderDesignCodec) throw Error('The design codec is not installed.');
  if ((interaction && !interaction.mode) || customUI?.hasTextDraft?.()) {
    const error = Error('Finish or cancel the current edit before restoring a design.');
    error.code = 'ACTIVE_EDIT';
    throw error;
  }
  const { selectedId: restoredSelection, ...design } = BuilderDesignCodec.toState(document, { capacity: MAX_DECORATIONS });
  if (interaction) cancelInteraction(interaction.token, 'restore');
  // Old reference cards could have unrelated sizing. Only those need the
  // existing size conversion. Canonical designs retain exact coordinates.
  const sized = withGallerySize(design);
  if (sized !== design) return setState(sized, {...options, [arrangementEdit]: null, label: options.label || 'Restore Gallery cake'});
  return commitDesign(design, restoredSelection, { ...options, [arrangementEdit]: null, label: options.label || 'Restore design' });
}

function restoreHistory(delta, label) {
  writable();
  if (interaction) { resetInteraction(label.toLowerCase()); return true; }
  return moveHistory(delta, (design, id) => commitDesign(design, id, { fromHistory: true, label }, true));
}
const undo = () => restoreHistory(-1, 'Undo');
const redo = () => restoreHistory(1, 'Redo');
function beginInteraction(options = {}) {
  writable();
  if (!options || typeof options !== 'object' || Array.isArray(options)) return null;
  const { field = null, ids = field ? [] : selectedId ? [selectedId] : [],
    label = field ? 'Edit ' + field : 'Transform decoration' } = options;
  if (!Array.isArray(ids) || (field ? !['message', 'notes'].includes(field) || ids.length : !ids.length)
    || new Set(ids).size !== ids.length || ids.some(id => !validSelection(id))) return null;
  return startInteraction({ ids, label, field, previewMode: options.previewMode });
}
function startInteraction({ ids = [], label, field = null, mode = null, previewMode }) {
  writable();
  if (interaction?.mode) cancelInteraction(interaction.token, 'superseded');
  if (interaction) return null;
  interaction = { token: 'interaction-' + (++interactionSerial), ids: [...ids], mode,
    label: String(label).slice(0, 80), field, revision, preview: state, reason: mode ? 'pending' : null,
    previewMode: !field && previewMode === 'transform' ? 'transform' : 'full' };
  emit('builder:interaction', { phase: 'begin', ...getInteraction() });
  return interaction.token;
}
// A proposal supplies the complete ordered list. Surviving IDs are explicit.
// New pieces omit id. Allocation is local to this sample, even on failure.
function beginDecorationProposal(expectedRevision) {
  if (expectedRevision !== revision || !BuilderDesignCodec || !DecorationPlacement?.validateAll) return null;
  return startInteraction({ mode: 'proposal', label: 'Edit decorations' });
}
function proposalIds(count) {
  const reserved = new Set(state.decorations.map(piece => piece.id));
  let serial = 0;
  return Array.from({ length: count }, () => {
    let id;
    do { id = 'proposal-' + (++serial); } while (reserved.has(id));
    return id;
  });
}
// A reviewed layout owns its token through session validation. Other callers
// may cancel it, but cannot substitute a preview or bypass the session's Apply.
const layoutPort = Object.freeze({
  begin(baseRevision) {
    const token = beginDecorationProposal(baseRevision);
    if (token) interaction.owner = layoutPort;
    return token;
  },
  reserve(token, count) {
    if (interaction?.owner !== layoutPort || interaction.token !== token || !Number.isInteger(count) ||
      count < 1 || count + state.decorations.length > MAX_DECORATIONS) return [];
    return proposalIds(count);
  },
  preview: (token, pieces) => previewDecorationProposal(token, pieces, layoutPort),
  clear(token) {
    writable();
    if (interaction?.owner !== layoutPort || interaction.token !== token) return { ok: false };
    showDraft(interaction, state, 'invalid');
    return { ok: true };
  },
  arrangements: () => copy(arrangements()),
  applyRecipe(token, recipe, replace, tile) {
    if (interaction?.owner !== layoutPort || interaction.token !== token || interaction.reason ||
        (replace.length && !same(state.decorations.map(p => p.id), replace) && !arrangements().some(group => same(group.ids, replace)))) return { ok:false };
    const fixed = state.decorations.filter(p => !replace.includes(p.id));
    const ids = new Set(fixed.map(p => p.id));
    const preview = interaction.preview;
    if (!same(fixed, preview.decorations.filter(p => ids.has(p.id))) ||
        !DecorationPlacement.readingCheck(preview, extras.decorations).ok) return { ok:false };
    // A private preview can only record a recipe matching every member.
    const pending = preview.decorations.filter(p => !ids.has(p.id));
    const recipes = DecorationRecipes;
    const requested = recipes.resolve(state, recipe, replace);
    if (!requested.ok || !same(requested.items.map(t => recipes.key(t.piece)).sort(),
        pending.map(recipes.key).sort())) return { ok:false, reason:'recipe' };
    const members = pending.map(p => p.id);
    interaction[arrangementEdit] = copy({ recipe, replace, ids:members });
    interaction.label = 'Arrange decorations';
    interaction.tile = tile;
    return commitInteraction(token, layoutPort);
  },
  commit: token => commitInteraction(token, layoutPort)
});
function validateProposal(pieces, allocate) {
  if (!Array.isArray(pieces)) return { ok: false, reason: 'invalid' };
  if (pieces.length > MAX_DECORATIONS) return { ok: false, reason: 'capacity' };
  try {
    const decorations = CCLDesignJSON.clone(pieces);
    if (allocate) {
      const existing = state.decorations;
      const fresh = proposalIds(decorations.length);
      let last = -1, serial = 0;
      for (const piece of decorations) {
        if (Object.hasOwn(piece, 'id')) {
          const index = existing.findIndex(original => original.id === piece.id && original.type === piece.type);
          if (index <= last) return { ok: false, reason: 'identity' };
          last = index;
        } else {
          piece.id = fresh[serial++];
        }
      }
    }
    const checked = BuilderDesignCodec.capture({ ...state, decorations });
    const design = { ...state, decorations: checked.design.decorations };
    const result = DecorationPlacement.validateAll(design, extras.decorations);
    return result.ok ? { ok: true, design } : { ok: false, reason: result.reason, detail: result.detail };
  } catch (_) { return { ok: false, reason: 'invalid' }; }
}
function showDraft(current, draft, reason = null) {
  const changes = describeChange(current.preview, draft, selectedId, selectedId);
  current.reason = reason;
  current.preview = draft;
  if (changes.fields.length) {
    try { render(changes, true); }
    catch (error) {
      cancelInteraction(current.token, 'render-failed');
      throw error;
    }
    emit('builder:preview', { token: current.token, revision, changes });
  }
  return reason ? { ok: false, reason } : { ok: true, changed: Boolean(changes.fields.length) };
}
function previewDecorationProposal(token, pieces, owner) {
  writable();
  const current = interaction;
  if (current?.mode !== 'proposal' || current.token !== token) return { ok: false, reason: 'expired' };
  if (current.owner && current.owner !== owner) return { ok: false, reason: 'session' };
  if (current.revision !== revision) return showDraft(current, state, 'stale');
  const result = validateProposal(pieces, true);
  return result.ok ? showDraft(current, result.design) : showDraft(current, state, result.reason || 'invalid');
}
function withoutTint(piece) { const { tint, ...pose } = piece; return pose; }
function validateDraft(draft, ids) {
  const originals = new Map(state.decorations.map(piece => [piece.id, piece]));
  const accepted = new Map();
  for (const id of ids) {
    const piece = draft.decorations.find(item => item.id === id), original = originals.get(id);
    if (same(withoutTint(original), withoutTint(piece))) {
      // Existing intersecting legacy layouts may still be recolored or cancelled.
      accepted.set(id, piece);
      continue;
    }
    const result = DecorationPlacement?.validate(draft, piece, { exceptId: id, options: extras.decorations, allowCoverage: true });
    if (!result?.piece) return { ok: false, reason: result?.reason || 'unavailable', detail: result?.detail };
    accepted.set(id, result.piece);
  }
  return { ok: true, design: { ...draft, decorations: draft.decorations.map(piece => accepted.get(piece.id) || piece) } };
}
// A ray can miss every supported surface without producing a pose. Mark that
// sample invalid so an external commit cannot accept an older valid preview.
function invalidateInteraction(token, reason = 'surface') {
  writable();
  if (!interaction || interaction.token !== token) return false;
  interaction.reason = ['surface', 'occupied', 'unsupported', 'unavailable'].includes(reason) ? reason : 'invalid';
  return true;
}
function previewInteraction(token, updates) {
  writable();
  const current = interaction;
  if (!current || token !== current.token) return { ok: false, reason: 'expired' };
  const reject = reason => { current.reason = reason; return { ok: false, reason }; };
  if (current.revision !== revision) return reject('stale');
  if (current.field || !Array.isArray(updates) || !updates.length || updates.length > current.ids.length) return reject('invalid');
  const changes = new Map();
  for (const patch of updates) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch) || !current.ids.includes(patch.id) || changes.has(patch.id))
      return reject('invalid');
    const piece = current.preview.decorations.find(item => item.id === patch.id);
    for (const [key, value] of Object.entries(patch)) {
      if (key === 'id') continue;
      if (!transformFields.has(key)) return reject('invalid');
      if (['x', 'y', 'u', 'v', 'scale', 'rotation', 'tilt'].includes(key) && !Number.isFinite(value)) return reject('invalid');
      if (key === 'tier' && value != null && (!Number.isInteger(value) || value < 1 || value > state.tiers)) return reject('invalid');
      if (key === 'surface' && !['top', 'side'].includes(value)) return reject('unsupported');
      if (key === 'tint' && value != null && (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value))) return reject('invalid');
    }
    const candidate = { ...piece, ...patch };
    const definition = DecorationCatalog?.get(candidate.type);
    if ('variant' in patch && (!definition || !Object.hasOwn(definition.variants, patch.variant))) return reject('unsupported');
    const variant = definition && DecorationCatalog.variant(definition, candidate.variant);
    if (('rotation' in patch && (!Number.isInteger(patch.rotation) || patch.rotation < 0 || patch.rotation >= 360)) ||
      ('tilt' in patch && (!variant || !Number.isInteger(patch.tilt) || Math.abs(patch.tilt) > variant.behavior.manualTiltDegrees)))
      return reject('orientation');
    if ('scale' in patch && (!variant || patch.scale < variant.placement.suggestedScaleRange[0] ||
      patch.scale > variant.placement.suggestedScaleRange[1])) return reject('invalid');
    if ('tint' in patch) {
      if (patch.tint && !variant?.tintMaterial) return reject('unsupported');
      if (patch.tint) candidate.tint = patch.tint.toUpperCase(); else delete candidate.tint;
    }
    if (candidate.tier == null) delete candidate.tier;
    changes.set(piece.id, candidate);
  }
  const draft = { ...current.preview, decorations: current.preview.decorations.map(piece => changes.get(piece.id) || piece) };
  const validated = validateDraft(draft, current.ids);
  if (!validated.ok) return { ...reject(validated.reason), detail: validated.detail };
  current.reason = null;
  const change = describeChange(current.preview, validated.design, selectedId, selectedId);
  if (!change.fields.length) return { ok: true, changed: false };
  current.preview = validated.design;
  render(change, true);
  // No full design snapshot or committed notification for a pointer/input sample.
  emit('builder:preview', { token, revision, changes: change });
  return { ok: true, changed: true };
}
// Text uses the same transaction/history boundary; no new persisted fields.
function previewTextInteraction(token, value) {
  writable();
  const current = interaction;
  if (!current || current.token !== token) return { ok: false, reason: 'expired' };
  if (!current.field || typeof value !== 'string') { current.reason = 'invalid'; return { ok: false, reason: 'invalid' }; }
  if (current.revision !== revision) return { ok: false, reason: 'stale' };
  const limit = current.field === 'message' ? 30 : 300;
  if (value.length > limit) return showDraft(current, state, 'too-long');
  // Count UTF-16 units exactly as v1 does. A paired surrogate is valid with /u.
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ud800-\udfff]/u.test(value)
    || (current.field === 'message' && /[\t\r\n\u2028\u2029]/.test(value)))
    return showDraft(current, state, 'unsupported-text');
  return showDraft(current, { ...state, [current.field]: value });
}
function cancelInteraction(token, reason = 'cancelled') {
  writable();
  if (!interaction || interaction.token !== token) return false;
  const previous = interaction;
  interaction = null;
  renderer?.clearDecorationPreview?.();
  const changes = describeChange(previous.preview, state, selectedId, selectedId);
  changes.interactionClosed = true;
  if (!previous.mode) changes.decorationIds = [...previous.ids];
  try { render(changes, true); }
  finally { emit('builder:interaction', { phase: 'cancel', token, ids: [...previous.ids], reason, revision }); }
  return true;
}
function commitInteraction(token, owner) {
  writable();
  if (!interaction || interaction.token !== token) return { ok: false, reason: 'expired' };
  const current = interaction;
  if (current.owner && current.owner !== owner) return { ok: false, reason: 'session' };
  if (current.reason) return { ok: false, reason: current.reason };
  if (current.revision !== revision) return { ok: false, reason: 'stale' };
  if (current.mode === 'proposal') {
    const result = validateProposal(current.preview.decorations, false);
    if (!result.ok) return showDraft(current, state, result.reason || 'invalid');
    return finishInteraction(current, result.design, selectedId);
  }
  const validated = validateDraft(current.preview, current.ids);
  if (!validated.ok) { current.reason = validated.reason; return validated; }
  return finishInteraction(current, current.preview, selectedId);
}
function finishInteraction(current, design, nextId) {
  const { token } = current;
  const changed = !same(state, design);
  interaction = null;
  try {
    if (changed) commitDesign(design, nextId, { label: current.label, tile: current.tile, [arrangementEdit]: current[arrangementEdit] });
    else {
      renderer?.clearDecorationPreview?.();
      render({ ...describeChange(state, state, selectedId, selectedId), interactionClosed: true }, true);
    }
  } catch (error) {
    emit('builder:interaction', { phase: 'cancel', token, ids: [...current.ids], reason: 'render-failed', revision });
    throw error;
  }
  emit('builder:interaction', { phase: changed ? 'commit' : 'no-op', token, ids: [...current.ids], revision });
  return { ok: true, changed, revision };
}
// One source: teammate data when supplied, otherwise the explicitly labeled demo.

export { subscribe, getState, setState, getPrice, getPriceBreakdown, getPriceInfo, getCommittedState, getPresentationState, getRevision, getLimits, getHistoryStatus, isDesignTransactionActive, beginDecorationProposal, previewDecorationProposal, normalizeDesign, applyDesign, switchToCustomCake, changeStructure, correctMessage, selectDecoration, undo, redo, beginInteraction, previewInteraction, invalidateInteraction, previewTextInteraction, commitInteraction, cancelInteraction, getInteraction, state, selectedId, render, resetInteraction, getEstimate, layoutPort, interaction, pricingRows, revision };
