// opens the builder welcome screen when the visit needs it
import { Builder } from '../state/api.js';
import { GalleryCakes } from '../logic/gallery.js';
import { BuilderPersistence } from '../storage/localDesigns.js';

export function showWelcome() {
  const start = document.getElementById('cake-start');
  const welcome = document.getElementById('cake-welcome');
  // skip the welcome screen for a cake opened from a link
  const key = 'ccl:window:started';
  const params = new URLSearchParams(location.search);
  if (!start || !Builder || location.hash || GalleryCakes?.get(params.get('from')) || params.get('discard') === '1' ||
    Builder.getRevision() || Builder.isDesignTransactionActive()) return;
  try {
    if (sessionStorage.getItem(key) || BuilderPersistence.getStore().list().length) return;
  } catch { return; }
  const region = document.querySelector('.cake-builder');
  const dismiss = (focus) => {
    if (welcome.hidden) return;
    welcome.hidden = true;
    try { sessionStorage.setItem(key, '1'); } catch {}
    if (focus) document.getElementById('cake-step-size-heading').focus({ preventScroll: true });
    document.removeEventListener('keydown', escape);
    region.removeEventListener('pointerdown', outside, true);
    region.removeEventListener('focusin', outside);
  };

  function escape(e) { if (e.key === 'Escape') dismiss(true); }

  function outside(e) { if (!welcome.contains(e.target)) dismiss(false); }
  welcome.hidden = false;
  start.addEventListener('click', () => dismiss(true), { once: true });
  document.addEventListener('keydown', escape);
  region.addEventListener('pointerdown', outside, true);
  region.addEventListener('focusin', outside);
  document.addEventListener('builder:change', () => dismiss(false), { once: true });
  start.focus({ preventScroll: true });
}
