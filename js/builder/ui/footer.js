// keeps the estimate and navigation in the price bar
import { pricingRows, getPrice, getPriceInfo } from '../state/store.js';
import { setText } from './feedback.js';
import { BuilderMotion } from './motion.js';
import { formatPrice } from '../logic/pricing.js';

const priceLabel = document.getElementById('cake-price');
let lastPrice, chipTimer;
// show the known amount even if other choices need a quote
function renderPrice() {
  if (!priceLabel) return;
  const value = pricingRows()[0].amount === null ? null : getPrice() ?? getPriceInfo().knownSubtotal;
  setText(document.getElementById('cake-price-heading'), value === null ? '' : 'From');
  const quote = document.getElementById('cake-quote');
  if (quote) quote.hidden = value === null || getPrice() !== null;
  const previous = lastPrice;
  lastPrice = value;
  const chip = document.getElementById('cake-price-change');
  if (previous === value) return;
  BuilderMotion?.cancelPrice();
  priceLabel.removeAttribute('aria-busy');
  if (chipTimer) clearTimeout(chipTimer);
  if (chip) chip.hidden = true;
  if (value === null) {
    setText(priceLabel, 'Ask us');
    return;
  }
  if (!chip || previous == null || !BuilderMotion?.price || !window.setTimeout ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    setText(priceLabel, formatPrice(value));
    return;
  }
  chip.textContent = (value > previous ? '+' : '−') + formatPrice(Math.abs(value - previous));
  chip.hidden = false;
  chipTimer = setTimeout(() => { chip.hidden = true; }, 1500);
  const start = performance.now();
  priceLabel.setAttribute('aria-busy', 'true');

  function tick(now) {
    const t = Math.min(1, Math.max(0, (now - start) / 300));
    setText(priceLabel, formatPrice(Math.round(value + (previous - value) * (1 - t) ** 3)));
    if (t >= 1) priceLabel.removeAttribute('aria-busy');
    return t < 1;
  }
  BuilderMotion.price(tick);
}

export { renderPrice };
