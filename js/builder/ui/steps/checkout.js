// connects the review buttons to sharing, downloads and the cart
import { CartStore } from '../../../shared/cart-store.js';
import { BuilderPersistence } from '../../storage/localDesigns.js';
import { BuilderDelivery } from '../../storage/delivery.js';
import { $, listen, say } from '../bindings.js';
import { Builder } from '../../state/api.js';
import { BuilderMotion } from '../motion.js';

let addingToCart = false;

function renderCartAction() {
  const ready = typeof CartStore?.addDesign === 'function' && (!BuilderPersistence || typeof BuilderDelivery?.addToCart === 'function');
  $('cake-add-cart').disabled = !ready || addingToCart;
  $('cake-add-cart').setAttribute('aria-busy', String(addingToCart));
  $('cake-cart-help').textContent = ready ? '' : 'Inquiry unavailable. Save your design to try again later.';
}

// a public link must leave out the private notes
function mountShare() {
  listen('cake-share', 'click', () => {
    try {
      if (Builder.isDesignTransactionActive()) throw Error('Finish or discard your current edit before sharing.');
      BuilderPersistence.showShare(Builder);
    } catch (error) {
      $('cake-share-link').value = '';
      $('cake-share-result').hidden = true;
      const fallback = $('cake-share-json');
      if (fallback) fallback.hidden = true;
      say(error.message);
      return;
    }
  });
  const loadHash = () => {
    if (!window.location.hash.startsWith('#design='))
      return;
    try {
      BuilderPersistence.applyHash(Builder, window.location.hash);
      say('Shared design loaded. Notes are excluded.');
    } catch (_) {
      say('This design link could not be loaded. Your current design is unchanged.');
    }
  };
  window.addEventListener('hashchange', loadHash);
  return loadHash;
}

function mountDownloads() {
  listen('cake-snapshot', 'click', async () => {
    const control = $('cake-snapshot');
    if (control.disabled)
      return;
    control.disabled = true;
    control.setAttribute('aria-busy', 'true');
    const report = say('Preparing your design sheet…');
    try {
      const result = await BuilderDelivery.exportSheet(Builder);
      await BuilderDelivery.downloadSheet(result, Builder);
      report('Design sheet download requested. The HTML file includes private notes, a PNG and editable JSON.');
    } catch (error) {
      report(error.message);
    } finally {
      control.disabled = false;
      control.setAttribute('aria-busy', 'false');
    }
  });
}

// wait for a saved cart item before showing success
function mountCart() {
  listen('cake-add-cart', 'click', async () => {
    if (addingToCart)
      return;
    const cart = CartStore;
    if (typeof cart?.addDesign !== 'function') {
      say('Inquiry unavailable. Save your design to try again later.');
      return;
    }
    $('cake-cart-link').hidden = true;
    addingToCart = true;
    renderCartAction();
    const report = say('Preparing your design…');
    try {
      const saved = await BuilderDelivery.addToCart(Builder);
      report(saved.previewKind === 'reference' ?
        'Design saved locally. The cart image is a static reference only. Reopen the design for your exact choices.' :
        'Design added to the cart. You can reopen a copy or prepare your inquiry there.');
      $('cake-cart-link').hidden = false;
      BuilderMotion?.success();
    } catch (error) {
      const message = error.message || 'The design could not be added.';
      report(message + (/download/i.test(message) ? '' :
        ' Your design stays here. Save your design to try again later.'));
    } finally {
      addingToCart = false;
      renderCartAction();
    }
  });
}

export { renderCartAction, mountShare, mountDownloads, mountCart };
