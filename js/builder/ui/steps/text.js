// groups typing into edits for the message and private notes
import { $, context, listen } from '../bindings.js';
import { getState, setState } from '../../state/store.js';

let textInteraction = null;
const drafts = new Set();
const hasTextDraft = () => drafts.size > 0;

function syncText(field, design) {
  const element = $('cake-' + field);
  if (!drafts.has(field) && textInteraction?.field !== field && element.value !== design[field])
    element.value = design[field];
  $('cake-' + field + '-count').textContent = element.value.length + (field === 'message' ? ' / 30' : ' / 300');
}

// explain a problem while the customer can still fix it
function draftFeedback(field, reason) {
  const id = 'cake-' + field, limit = field === 'message' ? 30 : 300;
  const error = $(id + '-error'), discard = $(id + '-discard');
  if (reason) {
    drafts.add(field);
    for (const result of [$('cake-share-result'), $('cake-share-json')])
      if (result) result.hidden = true;
  } else drafts.delete(field);
  if (error) {
    const hint = reason === 'too-long' ? 'Shorten to ' + limit + ' characters.' :
      reason === 'composing' ? 'Finish entering your text.' :
      field === 'message' ? 'Use one line without tabs or control characters.' : 'Remove unsupported control characters.';
    error.textContent = reason ? 'Draft only. ' + hint : '';
    if (reason && reason !== 'composing') $(id).setAttribute('aria-invalid', 'true');
    else $(id).removeAttribute('aria-invalid');
    discard.hidden = !reason;
  }
  const status = $('cake-draft-status');
  if (status) {
    status.textContent = drafts.size ? 'Unapplied ' + [...drafts].join(' and ') + ' draft. Edit or discard before saving or sharing.' : '';
    $('cake-edit-draft').hidden = !drafts.size;
  }
}

function startText(field) {
  if (textInteraction?.field === field) return textInteraction;
  const token = context.beginInteraction({ field });
  if (!token) return null;
  textInteraction = { token, field, composing: false, blurred: false, edited: drafts.has(field) };
  return textInteraction;
}

function previewText(edit) {
  const { token, field } = edit;
  const result = context.previewTextInteraction(token, $('cake-' + field).value);
  draftFeedback(field, result.reason);
  syncText(field, context.getPresentationState());
  return result.ok;
}

// save the whole edit together so undo works on the completed text
function finishText(field, blur = false) {
  const edit = textInteraction;
  if (edit?.field !== field) return;
  if (edit.composing) { if (blur) edit.blurred = true; return; }
  if (!edit.edited) return context.cancelInteraction(edit.token, 'unchanged-text');
  if (!previewText(edit) || !context.commitInteraction(edit.token).ok)
    context.cancelInteraction(edit.token, 'invalid-text');
}

function discardText(field) {
  draftFeedback(field);
  if (textInteraction?.field === field) context.cancelInteraction(textInteraction.token, 'cancelled-text');
  syncText(field, getState());
}

// wait for the keyboard to finish composing a character
function watchComposition(id, field) {
  listen(id, 'compositionstart', () => {
    const edit = startText(field);
    if (edit) {
      edit.composing = true;
      context.invalidateInteraction(edit.token);
    }
  });
  listen(id, 'compositionend', () => {
    const edit = textInteraction;
    if (edit?.field !== field || !edit.composing) return;
    edit.composing = false;
    edit.edited = true;
    if (edit.blurred) finishText(field);
    else previewText(edit);
  });
}

function watchTextField(field) {
  const id = 'cake-' + field;
  listen(id, 'focus', () => startText(field));
  watchComposition(id, field);
  listen(id, 'input', event => {
    const edit = startText(field);
    if (!edit) return;
    edit.edited = true;
    if (edit.composing || event.isComposing) {
      edit.composing = true;
      context.invalidateInteraction(edit.token);
      draftFeedback(field, 'composing');
      syncText(field, getState());
    } else if (document.activeElement === event.target) previewText(edit);
    else finishText(field);
  });
  listen(id, 'change', () => finishText(field));
  listen(id, 'blur', () => finishText(field, true));
  listen(id + '-discard', 'click', () => {
    discardText(field);
    $(id).focus();
  });
  listen(id, 'keydown', event => {
    if (event.key === 'Escape' && !event.isComposing && (textInteraction?.field === field || drafts.has(field))) {
      discardText(field);
      event.preventDefault();
    }
  });
}

function mountText() {
  listen('cake-edit-draft', 'click', () => {
    const [field] = drafts;
    if (!field) return;
    context.showStep(field === 'message' ? 4 : 5);
    $('cake-' + field).focus();
  });
  for (const field of ['message', 'notes']) watchTextField(field);
  document.addEventListener('builder:interaction', event => {
    if (!textInteraction || event.detail?.token !== textInteraction.token || event.detail.phase === 'begin') return;
    const { field } = textInteraction;
    textInteraction = null;
    if (event.detail.reason === 'escape') draftFeedback(field);
    syncText(field, getState());
  });
  listen('cake-message-style', 'change', e => setState({ ...getState(), messageStyle: e.target.value }));
}

export { syncText, mountText, hasTextDraft };
