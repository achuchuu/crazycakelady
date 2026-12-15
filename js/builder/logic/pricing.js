// works out the estimate and which choices still need a quote
import { validPrice, data, catalog, fillingOptions, extras } from './menu.js';
import { DecorationCatalog } from './decorations.js';

const pesos = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 0, maximumFractionDigits: 2 });

function formatPrice(value) { return pesos.format(value); }
// only the studio can confirm a final price
function presentEstimate(prices, total, pricing) {
  const { kind, guideDate, knownSubtotal } = pricing;
  const reference = amount => amount === 0 ? 'Included' : validPrice(amount) ? formatPrice(amount) : 'Custom quote';
  const rows = prices.map((item, index) => ({
    label: item.label + (item.quantity > 1 ? ' × ' + item.quantity : ''),
    basis: item.amount > 0 ? (index === 0 && guideDate ? 'Starting guide' : 'Sample') : '',
    unit: reference(item.unitPrice),
    amount: reference(item.amount),
    pending: item.amount === null
  }));
  const pending = rows.filter(row => row.pending).map(row => row.label);
  const certainty = total > 0 ? 'reference' : knownSubtotal > 0 ? 'partial' : 'unestimated';
  const heading = certainty === 'partial' ? 'Priced items so far' :
    certainty === 'unestimated' ? 'Price to be confirmed' :
    kind === 'starting' ? 'Starting-price guide' : 'Sample estimate';
  const amount = certainty === 'unestimated' ? 'Custom quote' : formatPrice(total ?? knownSubtotal);
  const samples = prices.some((row, i) => row.amount > 0 && (i > 0 || !guideDate));
  const source = guideDate ? guideDate + ' guide' + (samples ? ' + samples' : '') :
    samples ? 'Based on sample prices' : '';
  const basis = !source ? 'The cake designer reviews your design before pricing it.' :
    rows[0]?.pending ? source + ' · base needs a quote' :
    pending.length ? source + ' · quote needed' : source;
  const summary = certainty === 'unestimated' ? heading : heading + ' · ' + amount;
  return { kind, guideDate, certainty, heading, amount, basis, summary, rows, pending };
}

function totalPrice(rows) {
  if (rows.some(row => row.amount === null))
    return null;
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  return Number.isFinite(total) ? total : null;
}

// group repeated pieces so the receipt shows a quantity
function priceDecorations(state, add) {
  const pieces = new Map();
  const registry = DecorationCatalog;
  const decorationOptions = Array.isArray(data.decorations) ? data.decorations : [];
  for (const piece of state.decorations) {
    const definition = registry?.get(piece.type);
    const variant = definition && registry.variant(definition, piece.variant);
    const option = decorationOptions.find(item => item?.type === (definition ? variant.priceSource : piece.type));
    const label = definition ? registry.describe(definition, piece.variant) : option?.name || piece.type;
    const key = JSON.stringify([piece.type, variant?.id]);
    const existing = pieces.get(key);
    if (existing) existing.count++;
    else pieces.set(key, { label, price: variant?.included ? 0 : option?.price, count: 1 });
  }
  for (const { label, price, count } of pieces.values())
    add(label, price, count);
}

// a choice without a price still needs a line on the receipt
function calculatePriceBreakdown(state) {
  const prices = data.prices;
  const rows = [];
  const add = (label, unitPrice, quantity = 1) => {
    const amount = validPrice(unitPrice) ? unitPrice * quantity : null;
    rows.push({
      label,
      quantity,
      unitPrice: validPrice(unitPrice) ? unitPrice : null,
      amount: Number.isFinite(amount) ? amount : null
    });
  };
  if (catalog && state.edibility !== 'unspecified') {
    const format = (prices?.formats || []).find(item => item.tiers === state.tiers && item.profile === state.heightProfile);
    const known = state.tiers === 1 || state.edibility === 'bottom-only';
    add((state.heightProfile === 'tall' ? 'Tall' : 'Standard') + ' ' + state.tiers +
      (state.tiers === 1 ? '-tier base' : state.edibility === 'all-edible' ? '-tier all-edible base' : '-tier semi-edible base'), known ? format?.amount : null);
  } else {
    add('Base cake · ' + state.weight.replace('kg', ' kg'), catalog && state.tiers > 3 ? null : prices?.base?.[state.weight]);
    if (state.tiers > 1)
      add('Additional tiers', prices?.extraTier, state.tiers - 1);
  }
  if (state.shape === 'square')
    add('Square shape', prices?.square);
  const filling = fillingOptions.find(option => option.id === state.filling);
  add('Filling · ' + (filling?.name || 'Not selected'), filling?.extra);
  const finish = extras.frostings.find(option => option.id === state.frosting);
  if (finish)
    add('Finish · ' + finish.name, finish.extra);
  priceDecorations(state, add);
  return rows;
}

// a missing amount makes the known total only part of the quote
function priceInfo(state, rows) {
  const incomplete = rows.some(row => row.amount === null);
  const guide = catalog && state.edibility !== 'unspecified';
  const adjusted = guide && rows.slice(1).some(row => row.amount > 0);
  return {
    kind: incomplete ? 'inquiry' : guide && !adjusted ? 'starting' : 'sample',
    guideDate: guide ? data.prices?.guideDate || null : null,
    knownSubtotal: rows.reduce((sum, row) => sum + (row.amount || 0), 0),
    note: incomplete ? 'Some options need a studio quote.' : guide && !adjusted ?
      (data.prices?.guideDate || 'Studio') + ' starting-price guide. The studio confirms your final quote.' :
      guide ? 'Starting guide with sample add-ons. The studio confirms your final quote.' :
      'Sample estimate. The studio confirms your final quote.'
  };
}

export function calculatePrice(design) {
  const rows = calculatePriceBreakdown(design);
  return { total: totalPrice(rows), rows, info: priceInfo(design, rows) };
}

export { presentEstimate, formatPrice };
