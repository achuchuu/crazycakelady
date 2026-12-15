// Shared by Gallery and Builder. Only studio-supplied settings may prefill a cake.
(function (global) {
  'use strict';
  const catalog = global.BuilderCatalog;
  function starter(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const result = {};
    const menus = {shape:SHAPES, weight:WEIGHTS, filling:FILLINGS, flavor:catalog.flavors,
      ganache:catalog.ganaches, frosting:catalog.appearances, edibility:catalog.edibility,
      heightProfile:catalog.profiles, coating:[catalog.coating]};
    const input = {...raw, frosting:raw.frosting ?? raw.finish,
      heightProfile:raw.heightProfile ?? (raw.tall === true ? 'tall' : raw.tall === false ? 'standard' : undefined)};
    for (const [key,list] of Object.entries(menus))
      if (list.some(item => item.id === input[key])) result[key] = input[key];
    if (Number.isInteger(raw.tiers)) result.tiers = Math.max(1,Math.min(raw.tiers,catalog.maxTiers));
    if (result.tiers > 1 && result.heightProfile === 'tall') delete result.heightProfile;
    const color = typeof raw.color==='string' && COLORS.find(c =>
      [c.hex,c.name].some(v=>v.toLowerCase() === raw.color.toLowerCase()));
    if (color) result.color = color.hex;
    return Object.keys(result).length ? result : null;
  }
  // The exported body groups, not the marketing title, define the cake.
  // Exclude stands, base discs and the tilted vase. The sculpted mech sits on one plinth.
  const entries = new Map(global.GalleryCakeData.map(({builderStarter,...cake}) => {
    const tiers = cake.parts.filter(p => p.group === 'body' && /^(tier_\d+|stone_plinth)$/.test(p.partId));
    const rectangular = cake.id === 'birthday-blueberry-rectangular';
    const shapeLabel = rectangular ? 'Rectangular'
      : tiers[0]?.partId === 'stone_plinth' ? 'Sculpted'
      : cake.parts.some(p => p.partId === 'tilted_vase') ? 'Round with tilted vase' : 'Round';
    // Keep the existing design codec's two placement families. Never stretch the actual model.
    const size = {shape: rectangular ? 'square' : 'round', tiers: tiers.length, heightProfile:'standard'};
    return [cake.id,{...cake,starter:starter(builderStarter),tiers,shapeLabel,size}];
  }));
  function valid(ref) {
    const cake = entries.get(ref?.id);
    const colors = ref?.partColors;
    return !!cake && Object.keys(ref).every(k=>k==='id'||k==='partColors') &&
      !!colors && typeof colors==='object' && !Array.isArray(colors) &&
      Object.entries(colors).every(([id,value]) => cake.parts.some(p=>p.partId===id) &&
        typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value));
  }
  // Derived lines live alongside the private text so a full 300-character note is never truncated.
  function notes(ref) {
    if (!valid(ref)) return [];
    const cake = entries.get(ref.id);
    const colors = cake.parts.filter(p => ref.partColors[p.partId])
      .map(p => p.label+' '+ref.partColors[p.partId]);
    return ['Inspired by: '+cake.title, ...(colors.length ? ['Reference colors: '+colors.join('; ')] : [])];
  }
  const bakerNotes = state => [state.notes,...notes(state.inspiredBy)].filter(Boolean).join('\n');
  async function mount(gl,id,signal) {
    const viewer = await import('./reference-view.js');
    signal.throwIfAborted();
    return viewer.mount(gl,entries.get(id),signal);
  }
  global.GalleryCakes = Object.freeze({get:id=>entries.get(id), starter, valid, notes, bakerNotes, mount});
})(window);
