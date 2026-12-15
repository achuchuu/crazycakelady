/* The codec, attachment frames, renderer and placement service share the
 * ordinary numeric scale. Only deliberate UI choices pass through this map. */
(function (global) {
  'use strict';
  const catalog = global.DecorationCatalog;
  const levels = Object.freeze(['XS','S','M','L','XL']);
  const names = Object.freeze(['Smallest','Small','Medium','Large','Largest']);
  const profiles = new Map();
  // M retains the authored reference pose. Keep generous headroom for wide
  // blooms, tall stems and signage. Small accents need a visible starting size.
  function stops(def, v) {
    const [lo,hi] = v.behavior.scaleRange;
    const span = Math.max(...v.behavior.intendedDimensions);
    const id = def.id;
    let first=lo, last;
    if (def.category==='foliage') last=hi;
    else if (def.category==='flowers') {
      last = span>.10 ? 1.12 : span>.075 ? 1.18 : span<.04 ? 1.24 : 1.20;
      if (id==='tulip') last=1.14;
      if (id==='rose') last=1.22;
    } else if (def.category==='fruit') {
      last = span>.085 ? 1.10 : span>.055 ? 1.12 : span<.026 ? 1.15 : 1.14;
    } else if (def.category==='toppers') {
      first = id.includes('topper') ? .75 : .70;
      last = span>.095 ? 1.10 : span>.075 ? 1.14 : 1.18;
    } else if (span<.012) {
      first=.75; last=1.30;
    } else if (def.category==='piping') {
      last = span>.04 ? 1.16 : 1.24;
    } else {
      last = span>.06 ? 1.14 : span>.03 ? 1.20 : 1.26;
    }
    // Two progressions joined at the authored scale. Distinct numeric values
    // are checked against each variant's actual supported interval.
    const steps=[first, Math.round(Math.sqrt(first)*100)/100, 1, Math.round(Math.sqrt(last)*100)/100, last];
    if (!steps.every((s,i)=>Number.isFinite(s) && s>=lo && s<=hi && (!i || steps[i-1]<s)))
      throw Error('Invalid decoration sizes for '+id+'/'+v.id);
    return Object.freeze(steps);
  }
  for (const def of catalog.entries) for (const v of Object.values(def.variants))
    profiles.set(v,stops(def,v));
  function profile(type, variant) {
    const def=catalog.get(type);
    return def && profiles.get(def.variants[variant ?? def.defaultVariant]);
  }
  function scale(type,variant,level) {
    return profile(type,variant)?.[levels.indexOf(level)];
  }
  function level(piece) {
    return levels[profile(piece.type,piece.variant)?.indexOf(piece.scale)] || 'Custom';
  }
  function step(piece,direction) {
    const values=profile(piece.type,piece.variant);
    if (direction===1) return values?.find(n=>n>piece.scale);
    if (direction===-1) return values?.findLast(n=>n<piece.scale);
  }
  global.DecorationSizes=Object.freeze({levels,names,profile,scale,level,step});
})(window);
