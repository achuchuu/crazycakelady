/* Builder capabilities from the group's About guide and gallery references.
 * Core menus/sample extras remain Stacey's builder-data.js.
 * Starting amounts/design references are not confirmed orders. */
(function (global) {
  'use strict';
  // Front-right cascade, authored against the round wall's perimeter (u)
  // and usable height (v). The fullest cluster sits above the bottom tier.
  global.BuilderCatalog = Object.freeze({
    maxTiers: 5,
    SERVINGS_PER_KG: 10,
    tallExtra(prices) {
      const base = profile => prices?.formats?.find(row => row.tiers === 1 && row.profile === profile)?.amount;
      return base('tall') - base('standard');
    },
    servings(weight) { return Math.round(parseFloat(weight) * this.SERVINGS_PER_KG); },
    finishName(name) { return name === 'Fine ridges' ? 'Ridges' : name.replace(/-inspired$/, ''); },
    lettering: [{id:'serif',name:'Classic serif'}, {id:'simple',name:'Simple sans serif'}],
    messageColors: [{id:'auto',name:'Auto'}, {id:'chocolate',name:'Chocolate'}, {id:'ivory',name:'Ivory'}],
    decorationGroups: [
      {name:'Floral',types:['flower']},
      {name:'Candles and toppers',types:['candle','star-topper','heart-topper','happy-birthday-topper']},
      {name:'Small edible accents',types:['strawberry','macaron','sprinkles']}
    ],
    profiles: [{ id: 'standard', name: 'Standard' }, { id: 'tall', name: 'Tall' }],
    edibility: [
      { id: 'all-edible', name: 'All tiers edible' },
      { id: 'bottom-only', name: 'Bottom tier only' }
    ],
    flavors: [
      { id: 'vanilla', image: "assets/flavors/sponge-vanilla.webp", name: 'Vanilla', sliceColor: '#E8C99E' },
      { id: 'chocolate', image: "assets/flavors/sponge-chocolate.webp", name: 'Chocolate', sliceColor: '#734A34' },
      { id: 'carrot', image: "assets/flavors/sponge-carrot.webp", name: 'Carrot', sliceColor: '#C99155' }
    ],
    // Diagram colors explain the choices; they are not photographs or exact recipes.
    fillingIllustrations: { chocolate: '#5B3625', ube: '#9371AD', vanilla: '#F1DFB9',
      mocha: '#9A7557', strawberry: '#D5969C' },
    ganaches: [{ id: 'white-chocolate', name: 'White chocolate' }, { id: 'chocolate', name: 'Chocolate' }],
    coating: { id: 'rice-paste-fondant', name: 'Rice-paste fondant' },
    // Appearance IDs retain old saved designs. Additional appearance fees are unknown.
    appearances: [
      { id: 'smooth', name: 'Smooth', extra: 0, grain: 0, ridges: 0, sheen: .8, pattern: 0 },
      { id: 'rustic', name: 'Soft texture', extra: null, grain: .055, ridges: 0, sheen: .3, pattern: 0 },
      { id: 'ribbed', name: 'Fine ridges', extra: null, grain: 0, ridges: .065, sheen: .5, pattern: 0 },
      { id: 'bark', name: 'Bark-inspired', extra: null, grain: .06, ridges: .09, sheen: .2, pattern: 1 },
      { id: 'watercolor', name: 'Watercolor-inspired', extra: null, grain: .015, ridges: 0, sheen: .5, pattern: 2 },
      { id: 'marble', name: 'Marble-inspired', extra: null, grain: 0, ridges: 0, sheen: .8, pattern: 3 }
    ],
    decorationKinds: Object.freeze({
      candle: 'candle', flower: 'flower', pearl: 'pearl', 'star-topper': 'star',
      'heart-topper': 'heart', strawberry: 'strawberry', sprinkles: 'sprinkles',
      macaron: 'macaron', 'happy-birthday-topper': 'birthday'
    }),
  });
})(window);
