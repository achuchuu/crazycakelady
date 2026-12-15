/* Builder capabilities from the group's About guide and gallery references.
 * Core menus/sample extras remain Stacey's builder-data.js.
 * Starting amounts/design references are not confirmed orders. */
(function (global) {
  'use strict';
  // Front-right cascade, authored against the round wall's perimeter (u)
  // and usable height (v). The fullest cluster sits above the bottom tier.
  const peachFlowers = [
    ['orchid', 4, .216, .75, .78, 23, '#FFDFD3'],
    ['ranunculus', 4, .3125, .305, .76, 329, '#F59F70'],
    ['cherry_blossom', 4, .375, .518, .88, 25, '#FFF0DF'],
    ['cosmos', 3, .246, .74, .87, 14, '#FFE1A5'],
    ['orchid', 3, .175, .376, .81, 315, '#FFF0E1'],
    ['rose', 2, .292, .75, .89, 41, '#F29965'],
    ['ranunculus', 2, .193, .57, .85, 28, '#FCBD90'],
    ['cherry_blossom', 2, .245, .36, 1, 213, '#FFECDE'],
    ['cherry_blossom', 2, .3625, .785, .78, 319, '#FFF2D9'],
    ['daisy', 2, .4, .66, .71, 92, '#FFE0AD'],
    ['orchid', 1, .337, .81, .91, 347, '#FFE5EA'],
    ['cherry_blossom', 1, .4, .76, 1, 13, '#FFF1DE'],
    ['ranunculus', 1, .23, .66, .73, 76, '#FFA371'],
    ['cherry_blossom', 1, .29, .58, .85, 36, '#FFD8BB'],
    ['cherry_blossom', 3, .268, .25, .88, 0, '#F9C8AA'],
    ['daisy', 2, .317, .2, .8, 0, '#FFF2DD'],
    ['cherry_blossom', 3, .318, .66, .85, 0, '#FFDFC9']
  ].map(([type, tier, u, v, scale, rotation, tint], i) => ({
    id: 'peach-' + (i + 1), type, tier, surface: 'side', u, v, scale, rotation, tint
  }));
  peachFlowers.push({ id: 'peach-crown', type: 'ranunculus', tier: 4, surface: 'top',
    x: 70, y: 73, scale: .9, rotation: 310, tilt: 15, tint: '#FFC28F' });
  global.BuilderCatalog = Object.freeze({
    maxTiers: 5,
    SERVINGS_PER_KG: 10, // TODO(owner): confirm approximate serving size.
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
    references: [
      { id:'peach-flowers',name:'Peach florals',caption:'Four-tier round',
        image:'images/gallery/peach-flower-tall-cake-thumb.jpg',
        state:{shape:'round',tiers:4,heightProfile:'standard',color:'#FFFFFF',frosting:'smooth',
          decorations:peachFlowers}},
      { id:'bark-peony',name:'Bark and peony',caption:'Tall round',
        image:'images/gallery/bark-peony-cake-thumb.jpg',
        state:{shape:'round',tiers:1,heightProfile:'tall',color:'#FFF8F0',frosting:'bark',
          decorations:[{id:'peony',type:'peony',tier:1,surface:'top',x:54,y:73,
            scale:1.25,rotation:325,tilt:18,tint:'#F5D7C9'}]}}
    ],
    collectionPalette: {name:'Porcelain blues',source:'No. 23 · Blue porcelain',
      image:'images/gallery/blue-porcelain-cake-thumb.jpg',colors:['#465562','#FFFFFF']}
  });
})(window);
