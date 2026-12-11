/* Isolated stress fixtures using real assets at requested size. NOT a production capacity policy. */
(function (global) {
  'use strict';
  const counts = Object.freeze([1, 10, 20, 50, 100, 200]);
  const kinds = Object.freeze(['repeated', 'unique-textured', 'unique-all']);
  function pool(inventory, kind) {
    if (kind === 'repeated') return inventory.entries.filter(row => row.type === 'rose' && row.variant === 'standard');
    if (kind === 'unique-textured') return inventory.entries.filter(row => row.textured);
    if (kind === 'unique-all') return inventory.entries;
    throw Error('Unknown stress fixture: ' + kind);
  }
  function state(count, kind, inventory, api = global) {
    if (!counts.includes(count)) throw Error('Use an isolated, documented stress-test count.');
    const variants = pool(inventory, kind);
    if (!variants.length) throw Error('No matching supplied assets.');
    const stack = api.CakeGeometry.getStack('round');
    const side = Math.ceil(Math.sqrt(count));
    const decorations = Array.from({length:count}, (_, i) => {
      const row = variants[i % variants.length], definition = api.DecorationCatalog.get(row.type);
      return api.CakeDecorationAssets.normalize({id:'scale-' + i, variant:row.variant,
        x:side === 1 ? 50 : 10 + 80 * (i % side) / (side - 1),
        y:side === 1 ? 50 : 10 + 80 * Math.floor(i / side) / (side - 1),
        rotation:i * 37 % 360, scale:1, surface:'top'}, definition, 1, stack[1], null);
    });
    return {shape:'round', tiers:1, heightProfile:'standard', weight:'1kg', color:'#F6E1DC', decorations, message:''};
  }
  const api = Object.freeze({counts, kinds, pool, state});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.RendererScaleFixtures = api;
})(typeof window === 'undefined' ? globalThis : window);
