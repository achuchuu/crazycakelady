// shows the chosen options and estimated charges on review
import { $, placement, menu, context } from '../bindings.js';
import { decorationName, reviewLabels } from '../../logic/review.js';

let reviewKey = '';
// warn about a crowded layout without moving any pieces
function reviewLayout(state) {
  const warning = $('cake-layout-warning');
  if (!warning || !placement?.validateAll) return;
  const check = placement.validateAll(state, menu.decorations, true);
  warning.hidden = Boolean(check.ok);
  const piece = state.decorations.find(item => item.id === check.id);
  warning.textContent = check.ok ? '' : 'Check ' + (piece ? decorationName(piece) + ' on tier ' +
      (piece.tier || state.tiers) : 'the layout') + '. ' + placement.explain(check.detail || check.reason) +
    ' You can edit Decorations or keep this layout for studio review.';
}

function renderReview(state) {
  const { concise, personal } = reviewLabels(state);
  const key = JSON.stringify(concise);
  if (key === reviewKey)
    return;
  reviewKey = key;
  const review = $('cake-design-review');
  review.replaceChildren();
  concise.forEach(([label, values]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label;
    term.className = 'receipt__name';
    const description = document.createElement('dd');
    values.forEach(value => {
      const line = document.createElement('span');
      line.textContent = value;
      if (label === 'Personalize' && state.message) line.className = 'cake-studio__dedication';
      if (label === 'Personalize' && !personal) row.className = 'is-empty';
      description.appendChild(line);
    });
    row.append(term, description);
    review.appendChild(row);
  });
}

// keep choices that still need a quote on the receipt
function renderEstimate() {
  const list = $('cake-price-breakdown');
  if (!list || !context.getEstimate) return;
  const estimate = context.getEstimate();
  const summary = $('cake-review-pricing');
  if (summary) {
    summary.textContent = estimate.rows[0]?.pending ? 'Ask us' :
      'From ' + estimate.amount + (estimate.pending.length ? ' + custom quote' : '');
  }
  list.replaceChildren();
  for (const item of estimate.rows) {
    const row = document.createElement('div');
    const name = document.createElement('dt');
    name.textContent = item.label;
    const price = document.createElement('dd');
    price.textContent = item.amount;
    row.append(name, price);
    list.appendChild(row);
  }
}

export { reviewLayout, renderReview, renderEstimate };
