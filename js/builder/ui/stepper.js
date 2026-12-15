// moves between steps and keeps the current step in focus
import { resetInteraction } from '../state/store.js';
import { root } from './elements.js';
import { clamp } from '../state/validate.js';
import { stepIds } from '../data/steps.js';
import { feedback, setText } from './feedback.js';
import { customUI, composer, renderer } from './session.js';
import { Builder } from '../state/api.js';
import { onClick } from './toolbar.js';

let currentStep = 0;
let reviewEdit = false;
// move focus only when the customer asks for another step
function showStep(index, moveFocus = true) {
  resetInteraction('step-changed');
  const wasMessage = index === 4;
  const returning = reviewEdit && index === 5;
  reviewEdit = Boolean(root.querySelector?.('.cake-studio__edit[data-return]'));
  index = index === 4 ? 3 : clamp(index, 0, 5);
  const active = stepIds.indexOf(index);
  if (currentStep !== index) feedback('');
  currentStep = index;
  const panels = root.querySelectorAll('[data-builder-panel]');
  panels.forEach((panel, i) => { panel.hidden = i !== active; });
  customUI?.setStep(currentStep, panels[active]);
  composer?.step(currentStep, wasMessage);
  renderer?.setStep?.(currentStep);
  root.querySelectorAll('[data-builder-step]').forEach((button, i) => {
    if (i === active) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  const back = document.getElementById('cake-step-back');
  const next = document.getElementById('cake-step-next');
  if (back)
    back.hidden = currentStep === 0 && !reviewEdit;
  if (next) {
    next.hidden = currentStep === 5;
    setText(next, 'Next');
  }
  setText(document.getElementById('cake-step-progress'), `Step ${active + 1} of ${stepIds.length}`);
  const cartAction = document.getElementById('cake-cart-action');
  if (cartAction)
    cartAction.hidden = currentStep !== 5;
  if (moveFocus) {
    const heading = document.getElementById(panels[active]?.getAttribute?.('aria-labelledby')) || panels[active]?.querySelector('h3');
    if (!Builder.workspace?.focusStep(heading))
      heading?.focus();
    if (returning) root.dispatchEvent?.(new Event('builder:return-review'));
  }
}

function mountSteps() {
  root.querySelectorAll('[data-builder-step]').forEach((button, i) => {
    button.addEventListener('click', () => showStep(stepIds[i]));
  });
  onClick('cake-step-back', () => showStep(reviewEdit ? 5 : currentStep === 5 ? 3 : currentStep - 1));
  onClick('cake-step-next', () => showStep(currentStep === 3 ? 5 : currentStep + 1));
}

export { currentStep, mountSteps, showStep };
