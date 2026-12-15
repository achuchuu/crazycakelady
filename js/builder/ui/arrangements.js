// lets the customer preview and accept a suggested layout
import { CCLDesignJSON } from '../logic/json.js';
import { DecorationComposition } from '../logic/composition.js';
import { CakeDetails } from '../viewer/details.js';
import { DecorationCatalog } from '../logic/decorations.js';
import { CakeDecorationAssets } from '../viewer/assets.js';

const same = (a, b) => CCLDesignJSON.stringify(a) === CCLDesignJSON.stringify(b);
// give the preview its own copy of the current choices
function prepareLayout(request, state, count) {
  const ids = port.reserve(request.token, count);
  if (ids.length !== count) return { ok: false };
  const plan = engine.plan(state, request.intent, ids);
  if (!plan.ok) return plan;
  const fixed = state.decorations;
  const additions = plan.decorations.slice(fixed.length);
  if (!same(fixed, plan.decorations.slice(0, fixed.length)) ||
    additions.length !== count || additions.some((piece, i) => piece.id !== ids[i])) {
    return { ok: false };
  }
  const pieces = [...fixed, ...additions.map(({ id, ...piece }) => piece)];
  const preview = port.preview(request.token, pieces);
  if (!preview.ok || !current(request) ||
    !same(api.getPresentationState().decorations, plan.decorations)) return { ok: false };
  request.pending = plan.decorations;
  return { ok: true };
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
let api, port, renderer, engine;
const byId = id => document.getElementById('cake-' + id);
const panel = byId('layouts'), tier = byId('decoration-tier');
const choices = byId('layout-choices'),
  status = byId('layout-status'),
  availability = byId('layout-availability');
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

// clear the draft before another layout starts
function stop(reason = '') {
  const request = active;
  if (request) {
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
// ignore a late result if the customer has changed the cake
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
    if (state.message) CakeDetails.messageBands(state);
    await Promise.all([...variants].map(v => CakeDecorationAssets.load(v)));
    if (!current(request)) return fail(request, 'changed');
    await renderer.waitForDecorationAssets([...state.decorations, ...layout.items]);
    await document.fonts?.ready;
    if (!current(request)) return fail(request, 'changed');
    CakeDetails.refreshLettering();
    const result = prepareLayout(request, state, check.quantity);
    if (!result.ok) return fail(request, result.reason);
    choices.setAttribute('aria-busy', 'false');
    request.ready = true;
    accept();
  } catch (_) { fail(request, 'loading'); }
}

// add the whole layout as one undo step
function accept() {
  const request = active;
  if (!request?.ready) return;
  if (!current(request) || document.fonts?.status === 'loading') return fail(request, 'changed');
  CakeDetails.refreshLettering();
  const scene = api.getPresentationState();
  const checked = engine.validateScene(scene);
  if (!checked.ok || !same(scene.decorations, request.pending)) return fail(request, checked.reason);
  const result = port.commit(request.token);
  if (!result.ok) {
    stop(explanations[result.reason] || explanations.failed);
    return;
  }
  status.textContent = request.layout.name + ' added. Edit items in “On your cake” or Undo the whole layout.';
}

function bindLayouts() {
  for (const layout of DecorationComposition.layouts) {
    const button = document.createElement('button'), label = document.createElement('span');
    const image = document.createElement('img'), count = document.createElement('small');
    button.id = 'cake-layout-' + layout.id;
    button.type = 'button';
    button.setAttribute('aria-describedby', 'cake-layout-availability cake-layout-status');
    image.alt = '';
    image.src = DecorationCatalog.get(layout.items[0].type)?.thumbnail || '';
    image.loading = 'lazy';
    label.textContent = layout.name;
    count.textContent = layout.quantity + ' pieces';
    label.appendChild(count);
    button.append(image, label);
    choices.appendChild(button);
    buttons.set(layout, button);
    button.addEventListener('click', () => { if (!button.disabled) preview(layout); });
  }
}

// edits elsewhere can make a preview out of date
function watchChanges() {
  byId('editor')?.addEventListener('close', () => { if (active) stop(); });
  panel.addEventListener('toggle', () => {
    if (!panel.open) stop();
    else refresh();
  });
  byId('decoration-size')?.addEventListener('change', () => {
    stop();
    failures.clear();
    refresh();
  });
  tier.addEventListener('change', () => {
    stop();
    failures.clear();
    refresh();
  });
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
}

function mount(settings) {
  ({ api, port, renderer } = settings);
  if (!panel || !tier) return;
  panel.hidden = false;
  if (!renderer?.waitForDecorationAssets) {
    status.textContent = explanations.unavailable;
    return;
  }
  engine = DecorationComposition;
  bindLayouts();
  watchChanges();
  reset();
  refresh();
}

export const BuilderArrangements = Object.freeze({ mount });
