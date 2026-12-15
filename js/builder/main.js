// starts the cake builder and connects the controls to the preview
import { Builder } from './state/api.js';
import {
  subscribe, getState, setState, getPrice, getPriceBreakdown, getPriceInfo, getCommittedState,
  getPresentationState, getRevision, getLimits, getHistoryStatus, isDesignTransactionActive,
  beginDecorationProposal, previewDecorationProposal, normalizeDesign, applyDesign,
  switchToCustomCake, changeStructure, correctMessage, selectDecoration, undo, redo,
  beginInteraction, previewInteraction, invalidateInteraction, previewTextInteraction,
  commitInteraction, cancelInteraction, getInteraction, state, selectedId, render
} from './state/store.js';
import { snapshot } from './viewer/snapshot.js';
import { BuilderDesignCodec } from './logic/serialize.js';
import { CCLDesignJSON } from './logic/json.js';
import { GalleryCakes } from './logic/gallery.js';
import { presentEstimate } from './logic/pricing.js';
import { currentStep, mountSteps, showStep } from './ui/stepper.js';
import { MAX_DECORATIONS } from './logic/menu.js';
import { startHistory } from './state/history.js';
import { mountSize } from './ui/steps/size.js';
import { mountToolbar } from './ui/toolbar.js';
import { startViewer } from './viewer/preview.js';
import { setupControls, subscribeViews } from './ui/connect.js';
import { BuilderMotion } from './ui/motion.js';
import { renderer } from './ui/session.js';
import { root } from './ui/elements.js';
import { mountWorkspace } from './ui/workspace.js';
import { mountLayout } from './ui/layout.js';
import { mountGalleryColors } from './ui/steps/galleryColors.js';
import { showWelcome } from './ui/welcome.js';
import { loadThumbnails } from './ui/components/thumbnails.js';
import { mountInterface } from './ui/interface.js';
import { watchCartLinks } from './storage/delivery.js';

// keep the same browser tools for saved designs and downloads
Object.assign(Builder, {
  subscribe, snapshot,
  codec: BuilderDesignCodec,
  json: CCLDesignJSON,
  gallery: GalleryCakes,
  getState, setState, getPrice, getPriceBreakdown, getPriceInfo, presentEstimate,
  getCommittedState, getPresentationState, getRevision, getLimits,
  getHistoryStatus, isDesignTransactionActive, beginDecorationProposal,
  previewDecorationProposal, normalizeDesign, applyDesign, switchToCustomCake,
  changeStructure, correctMessage,
  getStep: () => currentStep,
  getDesignCapacity: () => MAX_DECORATIONS,
  selectDecoration, undo, redo, beginInteraction, previewInteraction,
  invalidateInteraction, previewTextInteraction, commitInteraction,
  cancelInteraction,
  getInteraction
});
window.Builder = Builder;
// the first undo needs a copy of the untouched cake
startHistory(state, selectedId);
mountSize();
mountSteps();
mountToolbar();
startViewer();
setupControls();
BuilderMotion.mount(renderer, root);
subscribeViews();
showStep(0, false);
render();
mountWorkspace();
mountLayout();
mountGalleryColors();
showWelcome();
loadThumbnails();
mountInterface();
watchCartLinks();
