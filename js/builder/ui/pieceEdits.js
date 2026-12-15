// applies changes to a decoration from the editing tools
import { getState, setState } from '../state/store.js';
import { placementStatus, assetCatalog, placement, menu, context, listen, $ } from './bindings.js';
import { renderInspector, setAttribute } from './inspector.js';
import { DecorationSizes } from '../logic/sizes.js';
import { customUI, renderer } from './session.js';
import { CakeGeometry } from '../viewer/cake.js';
import { Builder } from '../state/api.js';

let controlInteraction = null;
const cancelledControls = new WeakSet();

function changeDecorationTier({ target }) {
  const tier = target.value === 'top' ? undefined : Number(target.value);
  editDecoration({ tier }, true);
}

// check the new position before replacing the piece
function editDecoration(changes, relocate = false) {
  const state = getState();
  const piece = state.decorations.find(item => item.id === state.selectedId);
  if (!piece)
    return;
  if (Object.entries(changes).some(([key, value]) => ['x', 'y', 'u', 'v', 'scale', 'rotation', 'tilt'].includes(key) && !Number.isFinite(value))) {
    placementStatus('Enter a valid number. Your piece is unchanged.');
    renderInspector(state, false, editDecoration, state);
    return;
  }
  let next = { ...piece, ...changes };
  const definition = assetCatalog?.get(next.type);
  const variant = definition && assetCatalog.variant(definition, next.variant);
  if (variant) {
    if (changes.variant && DecorationSizes) {
      const previous = DecorationSizes.level(piece);
      next.scale = DecorationSizes.scale(next.type, next.variant, previous) ?? piece.scale;
    }
    const { suggestedScaleRange: [min, max] } = variant.placement;
    const limit = variant.behavior.manualTiltDegrees;
    if (next.scale < min || next.scale > max || Math.abs(next.tilt) > limit || !Number.isInteger(next.tilt) ||
      !Number.isInteger(next.rotation) || next.rotation < 0 || next.rotation > 359) {
      placementStatus(placement.explain('orientation'));
      renderInspector(state, false, editDecoration, state);
      return;
    }
  }
  const affectsPlacement = Object.keys(changes).some(key => key !== 'tint');
  if (affectsPlacement) {
    const options = { exceptId: piece.id, nearby: true, options: menu.decorations, allowCoverage: true };
    const result = relocate ? placement.find(state, next, options) : placement.validate(state, next, options);
    if (!result.piece) {
      placementStatus(placement.explain(result.detail || result.reason));
      customUI.render();
      return;
    }
    next = result.piece;
  }
  setState({ ...state, decorations: state.decorations.map(item => item === piece ? next : item) });
  placementStatus('Decoration updated.');
}

function interactionMessage(reason) {
  return ['surface', 'occupied', 'unsupported', 'geometry', 'outside', 'orientation', 'tier', 'collision', 'message'].includes(reason) ? placement.explain(reason) :
    'Enter a valid value. The original design is kept until you finish the edit.';
}

// keep a slider drag in one undo step
function previewControl(element, key, numeric) {
  const active = context.getInteraction();
  const selected = controlInteraction && active?.token === controlInteraction.token ?
    controlInteraction.id : getState().selectedId;
  if (!selected) return { ok: false, reason: 'expired' };
  if (controlInteraction && (controlInteraction.element !== element || controlInteraction.id !== selected ||
      context.getInteraction()?.token !== controlInteraction.token)) {
    context.cancelInteraction(controlInteraction.token, 'control-changed');
    controlInteraction = null;
  }
  if (!controlInteraction) {
    const token = context.beginInteraction({ ids: [selected], label: 'Change decoration ' + key });
    if (!token) return { ok: false, reason: 'busy' };
    controlInteraction = { token, element, id: selected, key, numeric };
  }
  const value = numeric ? (element.value.trim() === '' ? NaN : Number(element.value)) : element.value;
  const result = context.previewInteraction(controlInteraction.token, [{ id: selected, [key]: value }]);
  placementStatus(result.ok ? '' : interactionMessage(result.detail || result.reason));
  return result;
}

function finishControl(element) {
  if (!controlInteraction || controlInteraction.element !== element) return false;
  const current = controlInteraction;
  if (context.getInteraction()?.token !== current.token) { controlInteraction = null; return true; }
  const result = previewControl(element, current.key, current.numeric);
  controlInteraction = null;
  const committed = result.ok && context.commitInteraction(current.token);
  if (!committed?.ok) context.cancelInteraction(current.token, 'invalid-input');
  return true;
}

function cancelControl(element) {
  if (!controlInteraction || controlInteraction.element !== element) return;
  const { token } = controlInteraction;
  cancelledControls.add(element);
  controlInteraction = null;
  context.cancelInteraction(token, 'cancelled-input');
  placementStatus('Edit cancelled.');
}

function bindInspector() {
  for (const [control, key, numeric, continuous] of [
    ['surface', 'surface'], ['tint', 'tint', false, true], ['custom-tint', 'tint', false, true],
    ['rotation', 'rotation', true, true], ['tilt', 'tilt', true, true]
  ]) {
    const id = control === 'custom-tint' ? 'cake-custom-tint' : 'cake-flower-' + control;
    if (continuous) {
      listen(id, 'input', event => {
        cancelledControls.delete(event.target);
        previewControl(event.target, key, numeric);
      });
      listen(id, 'blur', event => finishControl(event.target));
      listen(id, 'pointercancel', event => cancelControl(event.target));
      listen(id, 'lostpointercapture', event => cancelControl(event.target));
      listen(id, 'keydown', event => {
        if (event.key === 'Escape' && context.getInteraction()) {
          cancelControl(event.target);
          event.preventDefault();
        }
      });
    }
    listen(id, 'change', event => {
      if (continuous && cancelledControls.has(event.target)) { cancelledControls.delete(event.target); return; }
      if (continuous && finishControl(event.target)) return;
      editDecoration({
        [key]: numeric ? (event.target.value.trim() === '' ? NaN : Number(event.target.value)) : event.target.value }, key === 'surface');
    });
  }
  document.addEventListener('builder:interaction', event => {
    if (event.detail?.phase === 'cancel' && event.detail.token === controlInteraction?.token) {
      cancelledControls.add(controlInteraction.element);
      controlInteraction = null;
    }
  });
  listen('cake-flower-variant', 'change', event => editDecoration({ variant: event.target.value }));
  listen('cake-flower-reset-tint', 'click', () => editDecoration({ tint: null }));
  listen('cake-decoration-retry', 'click', () => renderer?.retryDecorationAssets());
}

// show loading problems next to the affected piece
function showAssetStatus(status) {
  const live = $('cake-decoration-assets-status');
  if (!live || !status)
    return;
  const { loading, failed } = status;
  const filePreview = window.location?.protocol === 'file:';
  const text = [loading.length ? 'Loading ' + loading.join(', ') + '…' : '',
    failed.length ? (filePreview ? 'Open the site through a local web server to preview the decorations.' :
        'Preview unavailable for ' + failed.join(', ') + '. Your pieces are still in the design.') : '']
    .filter(Boolean).join(' ');
  if (live.textContent !== text) live.textContent = text;
  $('cake-decoration-retry').hidden = failed.length === 0 || filePreview;
}

// wrap around the tier when a move crosses the seam
function moveOnWall(state, piece, dx, dy) {
  const surface = CakeGeometry.getStack(state.shape, state.heightProfile)[piece.tier || state.tiers];
  const point = (u, v) => renderer?.projectPoint?.(CakeGeometry.side(surface, u, v).position);
  const left = point(piece.u - .005, piece.v), right = point(piece.u + .005, piece.v);
  const top = point(piece.u, piece.v + .02), bottom = point(piece.u, piece.v - .02);
  const horizontal = left && right && right.x < left.x ? -1 : 1;
  const vertical = top && bottom && top.y > bottom.y ? 1 : -1;
  return { u: piece.u + dx * horizontal / 64, v: piece.v + dy * vertical * .05 };
}

let stride = 1;
const distances = $('cake-move-distance');

function removeSelected() {
  const s = getState();
  if (!s.selectedId || Builder.getStep() === 5 || context.getInteraction()) return;
  setState({ ...s, decorations: s.decorations.filter(d => d.id !== s.selectedId), selectedId: null });
  placementStatus('Piece removed. Undo to restore it.');
}

// arrow directions depend on the current view of the cake
function bindMovement() {
  for (const choice of distances?.children || []) {
    choice.addEventListener('click', () => {
      stride = Number(choice.dataset.stride);
      for (const option of distances.children) setAttribute(option, 'aria-pressed', choice === option);
    });
  }
  for (const [id, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
    listen('cake-decoration-' + id, 'click', () => {
      const state = getState();
      const selected = state.decorations.find(piece => piece.id === state.selectedId);
      if (!selected)
        return;
      const position = selected.surface === 'side' ?
        moveOnWall(state, selected, dx * stride, dy * stride) :
        renderer?.moveDecoration ?
        renderer.moveDecoration(selected.x, selected.y, dx, dy, selected.tier) :
        { x: selected.x + dx * 5, y: selected.y + dy * 5 };
      if (!position) {
        placementStatus('Turn the cake so you can see the top of the selected tier before positioning a piece.');
        return;
      }
      if (stride !== 1 && selected.surface !== 'side') {
        position.x = selected.x + (position.x - selected.x) * stride;
        position.y = selected.y + (position.y - selected.y) * stride;
      }
      editDecoration(position);
    });
  }
  listen('cake-deselect', 'click', () => {
    context.selectDecoration(null);
    $('cake-editor')?.close();
  });
  listen('cake-decoration-remove', 'click', removeSelected);
}

export {
  changeDecorationTier, editDecoration, removeSelected, bindInspector, bindMovement,
  showAssetStatus
};
