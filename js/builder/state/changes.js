// finds which parts of a design need to be shown again
const visualFields = ['inspiredBy', 'flavor', 'filling', 'ganache', 'shape', 'tiers', 'heightProfile', 'weight', 'color', 'tierColors',
  'frosting', 'decorations', 'message', 'messageStyle', 'messageLettering', 'messageColor'];
const priceFields = ['shape', 'tiers', 'heightProfile', 'edibility', 'weight', 'filling', 'frosting'];
const transformFields = new Set(['x', 'y', 'u', 'v', 'tier', 'surface', 'scale', 'rotation', 'tilt', 'variant', 'tint']);

function same(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key =>
    Object.prototype.hasOwnProperty.call(b, key) && same(a[key], b[key]));
}

function pricePieces(design) {
  return design.decorations.map(piece => [piece.type, piece.variant || ''].join('/')).sort();
}

// a color change can update the picture without changing the price
function describeChange(before, after, previousId, nextId) {
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(key => !same(before[key], after[key]));
  const previous = new Map(before.decorations.map(piece => [piece.id, piece]));
  const current = new Map(after.decorations.map(piece => [piece.id, piece]));
  const decorationIds = [...new Set([...previous.keys(), ...current.keys()])]
    .filter(id => !same(previous.get(id), current.get(id)));
  return {
    fields,
    decorationIds,
    addedIds: [...current.keys()].filter(id => !previous.has(id)),
    removedIds: [...previous.keys()].filter(id => !current.has(id)),
    structural: fields.some(key => ['shape', 'tiers', 'heightProfile'].includes(key)),
    selectionChanged: previousId !== nextId,
    previousSelectedId: previousId,
    priceChanged: fields.some(key => priceFields.includes(key)) ||
      (fields.includes('decorations') && !same(pricePieces(before), pricePieces(after)))
  };
}

export { describeChange, same, transformFields, visualFields };
