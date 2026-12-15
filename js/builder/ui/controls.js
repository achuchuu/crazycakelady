// connects the step panels to the decoration editor
import { $, menu, context, listen, placementStatus, placement, setContext } from './bindings.js';
import { reviewLayout, renderReview, renderEstimate } from './steps/details.js';
import { getState, setState } from '../state/store.js';
import { option, priceNote, mountFlavors } from './steps/flavors.js';
import { catalog } from '../logic/menu.js';
import { setAddTier, mountPalette, variantPrice } from './steps/personalize.js';
import {
  changeDecorationTier, editDecoration, removeSelected, bindInspector, bindMovement,
  showAssetStatus
} from './pieceEdits.js';
import { sizeMap, sizeButtons, renderGeneralControls, renderDecorationList, renderInspector } from './inspector.js';
import { decorationName } from '../logic/review.js';
import { BuilderCanvas } from './canvas.js';
import { viewport } from './elements.js';
import { renderer } from './session.js';
import { syncText, mountText, hasTextDraft } from './steps/text.js';
import { renderCartAction, mountShare, mountDownloads, mountCart } from './steps/checkout.js';
import { BuilderMessage } from './steps/message.js';
import { createDirectManipulation } from './drag.js';
import { mountColors, chooseColor, selectedColor, hasMixedColors } from './steps/look.js';

let messageCheck, direct, swatchGroup, overlay;
let piecesById = new Map(), lastState = null;
let reviewing = false, decorating = false, cutaway = false;

function setStep(index, panel) {
  direct?.interrupt();
  reviewing = index === 5;
  cutaway = index === 1;
  decorating = index === 3;
  const instructions = $('cake-preview-instructions-summary');
  if (instructions) instructions.textContent = reviewing ?
    'Review mode. Drag to turn the cake or use arrow keys. Plus and minus zoom. Return to Decorate to move pieces.' :
    'Drag to turn or move a decoration. Arrow keys turn the cake. Plus and minus zoom.';
  messageCheck?.moveTo(panel);
  if (reviewing) reviewLayout(getState());
  positionHandles();
}

function bindChoices() {
  menu.frostings.forEach(o => option($('cake-frosting'), o.id, o.name + ' — ' + priceNote(o.extra)));
  if (catalog) {
    for (const [id, key, choices] of [
      ['cake-height-profile', 'heightProfile', catalog.profiles],
      ['cake-edibility', 'edibility', catalog.edibility],
      ['cake-flavor', 'flavor', catalog.flavors],
      ['cake-ganache', 'ganache', catalog.ganaches],
      ['cake-coating', 'coating', [catalog.coating]]
    ]) {
      const select = $(id);
      if (!select)
        continue;
      if (key !== 'heightProfile')
        option(select, key === 'edibility' ? 'unspecified' : '', 'Not specified');
      for (const choice of choices)
        option(select, choice.id, choice.name);
      select.addEventListener('change', () => key === 'heightProfile' ?
        context.changeStructure({ heightProfile: select.value }) :
        setState({ ...getState(), [key]: select.value }));
    }
    listen('cake-decoration-tier', 'change', event => {
      setAddTier(event.target.value);
      placementStatus('');
      if (!$('cake-decoration-selected-tier'))
        changeDecorationTier(event);
    });
    listen('cake-decoration-selected-tier', 'change', changeDecorationTier);
  }
}

// the next size depends on the model and its current scale
function resizePiece(delta) {
  const state = getState(), piece = state.decorations.find(p => p.id === state.selectedId);
  if (!piece || !sizeMap || reviewing || context.getInteraction()) return;
  const scale = sizeMap.step(piece, delta);
  if (scale === undefined) return;
  const label = decorationName(piece), level = sizeMap.level({ ...piece, scale });
  const token = context.beginInteraction({ ids: [piece.id], label: 'Resize ' + label, previewMode: 'transform' });
  if (!token) return;
  try {
    const result = context.previewInteraction(token, [{ id: piece.id, scale }]);
    if (result.ok && context.commitInteraction(token).ok) {
      placementStatus(label + ' · Size ' + level);
      return;
    }
    context.cancelInteraction(token, 'invalid-resize');
    placementStatus(level + ' does not fit here. ' + placement.explain(result.detail || result.reason));
  } catch (_) {
    context.cancelInteraction(token, 'resize-failed');
    placementStatus('Could not resize this piece. Its original size is kept.');
  }
}

function bindOverlay() {
  overlay = BuilderCanvas?.mount({
    inDecorate: () => decorating,
    colors: menu.colors || [],
    resize: resizePiece,
    edit: editDecoration,
    canEdit: () => !reviewing && !cutaway && !context.getInteraction() && !viewport.hasAttribute('data-manipulation'),
    remove: () => {
      removeSelected();
      viewport.focus({ preventScroll: true });
    },
    deselect: () => {
      context.selectDecoration(null);
      viewport.focus({ preventScroll: true });
    }
  });
  for (const [id, delta] of sizeButtons) listen(id, 'click', () => resizePiece(delta));
  document.addEventListener('builder:interaction', event => {
    if (event.detail?.phase !== 'begin' || event.detail.mode) {
      const list = $('cake-piece-list');
      if (list) list.inert = context.getInteraction()?.mode === 'proposal';
      positionHandles();
    }
  });
}

// keep the handles lined up with the selected piece
function positionHandles() {
  messageCheck?.syncView();
  const piece = !reviewing && !cutaway && context.getInteraction()?.mode !== 'proposal' &&
    piecesById.get(lastState?.selectedId);
  const box = piece && renderer?.projectDecoration?.(piece, { selectedHandle: true })?.outline;
  overlay?.position(piece, box, box && decorationName(piece));
}

// a draft can move the preview before the rest of the form changes
function render(changes = null, s = context.getPresentationState(), { preview = false } = {}) {
  const changed = (...fields) => !changes || changes.fields.some(field => fields.includes(field));
  messageCheck?.render(s, changes, preview);
  const decorationChange = changed('decorations', 'shape', 'tiers', 'heightProfile');
  if (!lastState || decorationChange) piecesById = new Map(s.decorations.map(piece => [piece.id, piece]));
  const selectionChange = !changes || changes.selectionChanged;
  if (preview && changes?.fields.length === 1 && ['message', 'notes'].includes(changes.fields[0])) {
    syncText(changes.fields[0], s);
  } else if (!changes || changes.colorTarget || changes.fields.some(field => field !== 'decorations')) renderGeneralControls(s, swatchGroup);
  if (!preview && (decorationChange || selectionChange)) renderDecorationList(s, changes, piecesById);
  const inspectorChanged = !changes || selectionChange || changes.interactionClosed || changes.structural ||
    changes.addedIds?.length || changes.removedIds?.length || changes.decorationIds?.includes(s.selectedId);
  if (inspectorChanged && (!preview || !viewport?.hasAttribute?.('data-manipulation'))) renderInspector(s, preview, editDecoration, lastState);
  if (!preview) {
    if (!changes || changes.fields.some(field => field !== 'notes')) renderReview(s);
    if (reviewing && (!changes || decorationChange || changes.structural)) reviewLayout(s);
    if (!changes || changes.priceChanged) renderEstimate();
    if (!changes || changes.fields.length) renderCartAction();
  }
  lastState = s;
  if (decorationChange || selectionChange || changed('weight', 'message', 'messageStyle')) positionHandles();
}

function mountControls(options) {
  setContext(options);
  messageCheck = BuilderMessage.mount(context, decorationName);
  direct = createDirectManipulation({
    ...context,
    canEdit: () => !reviewing && !cutaway && context.getInteraction()?.mode !== 'proposal',
    describe: text => overlay?.describe(text),
    hideOverlay: () => overlay?.position(null),
    input: $('cake-viewport'),
    canvas: $('cake-scene'),
    feedback: placementStatus
  });
  bindChoices();
  mountFlavors();
  swatchGroup = mountColors();
  mountPalette();
  bindInspector();
  bindMovement();
  mountText();
  const loadHash = mountShare();
  mountDownloads();
  mountCart();
  bindOverlay();
  render();
  loadHash();
  return { refreshControls: context.refreshControls, render, setStep, variantPrice, priceNote, hasTextDraft, chooseColor, selectedColor, hasMixedColors, positionHandles, showAssetStatus };
}

export { mountControls };
