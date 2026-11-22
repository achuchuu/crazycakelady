/* Builder capabilities from the group's About guide and gallery references.
 * Core menus/sample extras remain Stacey's builder-data.js.
 * Starting amounts/design references are not confirmed orders. */
(function (global) {
  'use strict';
  global.BuilderCatalog = Object.freeze({
    maxTiers: 5,
    lettering: [{id:'serif',name:'Classic serif'}, {id:'simple',name:'Simple lettering'}],
    messageColors: [{id:'auto',name:'Automatic contrast'}, {id:'chocolate',name:'Chocolate'}, {id:'ivory',name:'Ivory'}],
    decorationGroups: [
      {name:'Floral',types:['flower']},
      {name:'Candles and toppers',types:['candle','star-topper','heart-topper','happy-birthday-topper']},
      {name:'Small edible accents',types:['strawberry','macaron','sprinkles']}
    ],
    profiles: [{ id: 'standard', name: 'Standard' }, { id: 'tall', name: 'Tall one tier' }],
    edibility: [
      { id: 'all-edible', name: 'All tiers edible' },
      { id: 'bottom-only', name: 'Bottom tier edible; upper tiers for display' }
    ],
    flavors: [
      { id: 'vanilla', name: 'Vanilla', sliceColor: '#E8C99E' },
      { id: 'chocolate', name: 'Chocolate', sliceColor: '#734A34' },
      { id: 'carrot', name: 'Carrot', sliceColor: '#C99155' }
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
      { id:'peach-flowers',name:'Peach florals',caption:'Four-tier round start · inspired by No. 01',
        image:'images/gallery/peach-flower-tall-cake-thumb.jpg',
        state:{shape:'round',tiers:4,heightProfile:'standard',color:'#FFFFFF',frosting:'smooth',
          decorations:[1,2,3,4].map(tier=>({id:'peach-'+tier,type:'flower',tier,surface:'top',x:tier===4?50:87,y:tier===4?50:72}))}},
      { id:'bark-peony',name:'Bark and peony',caption:'Tall round start · inspired by No. 16',
        image:'images/gallery/bark-peony-cake-thumb.jpg',
        state:{shape:'round',tiers:1,heightProfile:'tall',color:'#FFFFFF',frosting:'bark',
          decorations:[{id:'peony',type:'flower',x:58,y:45}]}}
    ],
    collectionPalette: {name:'Porcelain blues',source:'No. 23 · Blue porcelain',
      image:'images/gallery/blue-porcelain-cake-thumb.jpg',colors:['#465562','#FFFFFF']}
  });
})(window);
