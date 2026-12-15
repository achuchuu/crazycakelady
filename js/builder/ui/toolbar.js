// connects the preview tools and camera buttons
import { renderer } from './session.js';
import { interaction, cancelInteraction } from '../state/store.js';

const onClick = (id, callback) => { document.getElementById(id)?.addEventListener('click', callback); };

function mountToolbar() {
  const ROTATE_STEP = 10 * Math.PI / 180;
  onClick('cake-rotate-left', () => renderer?.rotateYaw(-ROTATE_STEP));
  onClick('cake-rotate-right', () => renderer?.rotateYaw(ROTATE_STEP));
  onClick('cake-tilt-up', () => renderer?.rotatePitch(-ROTATE_STEP));
  onClick('cake-tilt-down', () => renderer?.rotatePitch(ROTATE_STEP));
  onClick('cake-zoom-in', () => renderer?.adjustZoom(.08));
  onClick('cake-zoom-out', () => renderer?.adjustZoom(-.08));
  onClick('cake-fit-view', () => renderer?.resetView());
  onClick('cake-reset-view', () => renderer?.fitView());
  const preset = pitch => {
    if (!renderer) return;
    const view = renderer.getView();
    renderer.rotateYaw(-view.yaw);
    renderer.rotatePitch(pitch - view.pitch);
    viewControls.open = false;
    viewControls.querySelector('summary').focus();
  };
  onClick('cake-front-view', () => preset(.08));
  onClick('cake-top-view', () => preset(Math.PI / 2));
  const viewControls = document.getElementById('cake-view-controls');
  viewControls?.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !viewControls.open)
      return;
    viewControls.open = false;
    viewControls.querySelector('summary').focus();
    event.preventDefault();
  });
  window.addEventListener('pagehide', event => {
    if (interaction) cancelInteraction(interaction.token, 'page-hidden');
    if (!event.persisted)
      renderer?.dispose();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && interaction) {
      cancelInteraction(interaction.token, 'escape');
      event.preventDefault();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && interaction) cancelInteraction(interaction.token, 'page-hidden');
  });
}

export { mountToolbar, onClick };
