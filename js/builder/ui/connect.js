// connects the editor, receipt, price bar and preview to the cake
import { connectUI, composer, renderer, connectComposer, customUI } from './session.js';
import { mountControls } from './controls.js';
import {
  getState, setState, getPrice, getPriceBreakdown, getPriceInfo, getEstimate,
  getCommittedState, getPresentationState, getRevision, getLimits, getInteraction,
  selectDecoration, beginInteraction, previewInteraction, invalidateInteraction,
  previewTextInteraction, commitInteraction, cancelInteraction, changeStructure,
  correctMessage, layoutPort, subscribe
} from '../state/store.js';
import { showStep } from './stepper.js';
import { feedback } from './feedback.js';
import { extras, shapeOptions, weightOptions, fillingOptions, colorOptions, data } from '../logic/menu.js';
import { renderControls } from './steps/size.js';
import { BuilderArrangements } from './arrangements.js';
import { Builder } from '../state/api.js';
import { BuilderComposer } from './composer.js';
import { updatePreview } from '../viewer/preview.js';
import { renderSummary } from './steps/review.js';
import { renderPrice } from './footer.js';

function setupControls() {
  connectUI(mountControls({
    sizeLevel: () => composer?.level(),
    choosePiece: (...args) => composer?.choose(...args),
    getState, setState, getPrice, getPriceBreakdown, getPriceInfo, getEstimate,
    getCommittedState, getPresentationState, getRevision, getLimits, getInteraction,
    selectDecoration, beginInteraction, previewInteraction, invalidateInteraction,
    previewTextInteraction, commitInteraction, cancelInteraction, showStep,
    changeStructure, correctMessage, feedback,
    menu: { ...extras, shapes: shapeOptions, weights: weightOptions, fillings: fillingOptions, colors: colorOptions },
    data,
    renderer,
    refreshControls: renderControls
  }));
  BuilderArrangements?.mount({ api: Builder, port: layoutPort, renderer });
  connectComposer(BuilderComposer.mount({
    api: Builder,
    port: layoutPort,
    renderer,
    colors: colorOptions,
    price: customUI?.variantPrice,
    priceNote: customUI?.priceNote
  }));
}

function renderEditor(view, changes, preview) {
  customUI?.render(changes, view, { preview });
  if (!changes || changes.fields.some(key => ['shape', 'tiers', 'weight', 'filling', 'color', 'tierColors'].includes(key)))
    renderControls();
}

// skip the price bar while an edit is still a preview
function subscribeViews() {
  subscribe(updatePreview);
  subscribe((view, changes, preview) => {
    if (!preview && (!changes || changes.fields.some(key => key !== 'notes'))) renderSummary();
    if (!preview && (!changes || changes.priceChanged)) renderPrice();
  });
  subscribe(renderEditor);
}

export { setupControls, subscribeViews };
