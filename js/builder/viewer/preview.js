import { status, viewport, fallback, cake, cameraActions, interactiveLabel } from '../ui/elements.js';
import { GalleryCakes } from '../logic/gallery.js';
import { state, interaction } from '../state/store.js';
import { renderer, customUI, connectViewer } from '../ui/session.js';
import { visualFields } from '../state/changes.js';
import { CakeRenderer } from './renderer.js';
import { catalog, extras } from '../logic/menu.js';

let previewUnavailable = false;
let showingPoster = false;
function showStatus(message, isError = false, phase) {
  const poster = phase === 'poster';
  const busy = poster || phase === 'pending';
  const partial = phase === 'partial';
  if (isError !== previewUnavailable || poster !== showingPoster) {
    previewUnavailable = isError;
    showingPoster = poster;
    renderFallback();
  }
  if (status) {
    status.textContent = isError
      ? message + ' This reference image does not show your design. You can still edit and save.'
      : poster ? 'Loading 3D cake… Reference image only.' : message;
    // Loading pieces have a separate live region with names and Retry.
    status.className = isError ? 'cake-builder__status-error'
      : poster || partial || message === 'Loading lettering…' ? 'cake-studio__preview-status' : 'visually-hidden';
  }
  const summary = document.getElementById('cake-current-summary');
  if (summary) summary.hidden = !(isError || partial);
  viewport.setAttribute('aria-busy', String(busy));
}
function renderFallback() {
  const sample = previewUnavailable || showingPoster;
  if (fallback) {
    fallback.hidden = !sample;
    if (sample) {
      const gallery = GalleryCakes?.get(state.inspiredBy?.id);
      fallback.src = gallery?.previewImage || 'images/cake-bases/preview-' + state.shape + '-'
        + (state.heightProfile === 'tall' ? 'tall' : state.tiers) + '.png';
      fallback.alt = gallery ? gallery.title + '. Original photo, without edits.' : 'Static rendering of a ' + state.shape + ', '
        + state.tiers + '-tier cake in blush. Reference only.';
    }
  }
  cake.hidden = previewUnavailable;
  if (cameraActions)
    cameraActions.hidden = previewUnavailable;
  const tip = document.getElementById('cake-drag-tip');
  if (tip)
    tip.hidden = previewUnavailable;
  viewport.classList.toggle('is-static', previewUnavailable);
  viewport.setAttribute('aria-label', previewUnavailable
    ? 'Static cake preview. Use the customization steps to change your selections.' : interactiveLabel);
}
let letteringTimer;
function renderCake(design = state) {
  if (letteringTimer) window.clearTimeout(letteringTimer);
  if (interaction?.field === 'message' && window.setTimeout &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    letteringTimer = window.setTimeout(() => renderer?.update(design).catch(() => {}), 100);
    return;
  }
  // The renderer reports loading/errors. A failed request does not corrupt design state.
  renderer?.update(design).catch(() => { });
  if (previewUnavailable || showingPoster)
    renderFallback();
}
function renderTransformPreview(view, changes) {
  if (interaction?.previewMode !== 'transform' || !renderer?.previewDecoration || !renderer.clearDecorationPreview
    || changes.fields.some(key => key !== 'decorations')) return false;
  const pieces = changes.decorationIds.map(id => view.decorations.find(piece => piece.id === id));
  const ready = pieces.every(piece => {
    const original = state.decorations.find(item => item.id === piece?.id);
    return original && piece.variant === original.variant && piece.tint === original.tint;
  });
  if (ready && pieces.every(piece => renderer.previewDecoration(piece.id, { ...piece, tier: piece.tier ?? null }))) return true;
  // A geometry/tint change or unloaded mesh needs the existing full path for
  // the rest of this transaction; never mix a draft base with render-only poses.
  interaction.previewMode = 'full';
  renderer.clearDecorationPreview();
  return false;
}

function updatePreview(view, changes, preview) {
  if (!changes || changes.fields.some(key => visualFields.includes(key))) {
    if (!(preview && renderTransformPreview(view, changes))) renderCake(view);
  }
}
function startViewer() {
  try {
    const viewer = new CakeRenderer(cake, {
      autoFitStructure: Boolean(catalog),
      inputElement: viewport, frostings: extras.frostings, decorations: extras.decorations,
      onZoomLimits: ({ min, max }) => {
        for (const [id, disabled] of [['cake-zoom-out', min], ['cake-zoom-in', max]]) {
          const button = document.getElementById(id);
          if (!button) continue;
          button.disabled = disabled;
          button.setAttribute('aria-disabled', String(disabled));
        }
      },
      onFrame: () => customUI?.positionHandles(),
      onDecorationStatus: value => customUI?.showAssetStatus(value),
      shape: state.shape, tiers: state.tiers, heightProfile: state.heightProfile, weight: state.weight, color: state.color, onStatus: showStatus
    });
    connectViewer(viewer);
    viewer.ready.catch(() => { });
  }
  catch (error) {
    showStatus(error.message, true);
  }
}

export { startViewer, updatePreview };
