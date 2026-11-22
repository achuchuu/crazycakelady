/* DEMO DATA ONLY: these flavors, colors and PHP amounts are project examples,
 * not the bakery's verified menu or prices. User-approved demo data, extended for Phase 5.
 * Replace this script with Stacey's builder-data.js when it is supplied.
 * builder.js prefers the team's globals and never mixes them with these tables.
 */
(() => {
  'use strict';
  window.BuilderDemoData = Object.freeze({
    shapes: [{ id: 'round', name: 'Round' }, { id: 'square', name: 'Square' }],
    weights: [{ id: '1kg', name: '1 kg' }, { id: '2kg', name: '2 kg' }, { id: '3kg', name: '3 kg' }],
    fillings: [
      { id: 'chocolate', name: 'Chocolate', description: 'A rich chocolate filling.', sliceColor:'#6B3F2A', extra: 0 },
      { id: 'vanilla', name: 'Vanilla', description: 'A smooth vanilla filling.', sliceColor:'#E6C98F', extra: 0 },
      { id: 'ube', name: 'Ube', description: 'A mellow purple yam filling.', sliceColor:'#9674AD', extra: 100 },
      { id: 'strawberry', name: 'Strawberry', description: 'A fruity strawberry filling.', sliceColor:'#C87283', extra: 150 }
    ],
    colors: [
      { name: 'Blush', hex: '#F6E1DC' }, { name: 'Cream', hex: '#FFF8F0' },
      { name: 'White', hex: '#FFFFFF' }, { name: 'Chocolate', hex: '#6B3F2A' },
      { name: 'Sage', hex: '#9AAA87' }, { name: 'Lavender', hex: '#B8A1CC' },
      { name: 'Peach', hex: '#F1BBA1' }, { name: 'Sky', hex: '#A9C5D5' }
    ],
    prices: { base: { '1kg': 1000, '2kg': 1600, '3kg': 2200 }, extraTier: 350, square: 150 },
    frostings: [
      {id:'smooth',name:'Smooth',extra:0,grain:0,ridges:0,sheen:1},
      {id:'rustic',name:'Rustic buttercream',extra:100,grain:.08,ridges:0,sheen:.35},
      {id:'ribbed',name:'Fine ridges',extra:150,grain:0,ridges:.08,sheen:.6}
    ],
    decorations: [
      {type:'candle',kind:'candle',name:'Candle',price:25},
      {type:'flower',kind:'flower',name:'Sugar flower',price:50},
      {type:'pearl',kind:'pearl',name:'Pearl',price:15}
    ]
  });
})();
