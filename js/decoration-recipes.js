/* Exact, transient recipes. All fit decisions use the arrangement engine's
 * catalog templates and the same placement service as the individual editor. */
(function (global) {
  'use strict';
  const formats = [
    ['cluster', 'Cluster', 1], ['crescent', 'Crescent', 3], ['wreath', 'Wreath', 4],
    ['corner', 'Corner', 1], ['cascade', 'Cascade', 2], ['scatter', 'Scatter', 1],
    ['border', 'Border', 3], ['coverage', 'Full coverage', 1], ['individual', 'Individual', 1]
  ].map(([id, name, minimum]) => Object.freeze({ id, name, minimum }));
  const tau = Math.PI * 2;
  const wrap = n => n - Math.floor(n);
  const degrees = rad => Math.round(360 * wrap(rad / tau)) % 360;
  const fail = (reason, extra) => ({ ok: false, reason, ...extra });
  const key = p => JSON.stringify([p.type, p.variant, p.tint || '', p.scale]);
  const sideOK = t => t.behavior.supportedSurfaces.includes('side') &&
    !['bow','swag','scroll'].includes(t.definition.id); // existing side-contact gate
  const available = (format, state) => format !== 'corner' || state.shape === 'square';

  function create(options) {
    const engine = global.DecorationArrangements.create({ options });
    const { catalog, geometry, capacity } = engine;
    const placement = global.DecorationPlacement;

    function resolve(state, recipe, members = []) {
      const check = engine.structure(state);
      if (!check.ok) return check;
      const format = formats.find(f => f.id === recipe?.format);
      if (!format || !available(format.id, state)) return fail('shape');
      if (!Array.isArray(recipe.rows) || recipe.rows.length > capacity) return fail('recipe');
      if (!Array.isArray(members) || new Set(members).size !== members.length ||
          members.some(id => !state.decorations.some(p => p.id === id))) return fail('stale');
      const types = new Set(), seen = new Set(), items = [];
      let greenery = catalog.foliageCount?.(state.decorations.filter(p=>!members.includes(p.id))) || 0;
      const remaining = capacity - state.decorations.length + members.length;
      const stack = geometry.getStack(state.shape, state.heightProfile);
      const units = stack[1].width / .28;
      for (const row of recipe.rows) {
        const def = typeof row?.type === 'string' && catalog.get(row.type);
        if (!def || typeof row.variant !== 'string' || !Object.hasOwn(def.variants, row.variant))
          return fail('unknown-variant');
        if (!Number.isSafeInteger(row.quantity) || row.quantity < 0) return fail('quantity');
        if (def.category === 'foliage' && (greenery += row.quantity) > catalog.foliageLimit)
          return fail('capacity', { capacity:catalog.foliageLimit });
        if (row.quantity > remaining - items.length) return fail('capacity', { capacity });
        if ((row.scale !== undefined && !Number.isFinite(row.scale)) ||
            (row.tint !== undefined && typeof row.tint !== 'string')) return fail('appearance');
        const scale = row.scale ?? (recipe.level === undefined ? 1 :
          global.DecorationSizes?.scale(def.id,row.variant,recipe.level));
        if (scale===undefined) return fail('scale');
        const t = engine.template({ type: def.id, variant: row.variant, tint: row.tint, scale }, 1);
        if (!t.ok) return t;
        const identity = key(t.piece);
        if (seen.has(identity)) return fail('duplicate');
        seen.add(identity);
        if (!row.quantity) continue;
        types.add(def.id);
        if (format.id === 'cascade' && !sideOK(t)) return fail('attachment', { name: def.name });
        const [w,h,depth] = t.variant.dimensions;
        const d = t.variant.growth ? h : depth;
        const span = Math.max(w, d) * t.piece.scale * units;
        const role = t.behavior.role;
        const priority = span * (/focal|structural/.test(role) ? 1.4 : /filler/.test(role) ? .8 : 1);
        for (let i = 0; i < row.quantity; i++) items.push({ ...t, piece:{...t.piece}, span, priority, core:Math.min(w,d)*t.piece.scale*units });
      }
      const minimum = format.id === 'cascade' ? Math.max(2, state.tiers) : format.minimum;
      const fixed = state.decorations.filter(p => !members.includes(p.id));
      if (!items.length && members.length) return { ok:true, format, items, fixed, types:0 };
      if (items.length < minimum) return fail('minimum', { minimum, name: format.name, count: items.length });
      items.sort((a,b) => b.priority - a.priority);
      return { ok:true, format, items, fixed, stack, units, types:types.size };
    }

    function* search(state, recipe, members = [], previousFormat) {
      const info = resolve(state, recipe, members);
      if (!info.ok) return info;
      const { items, fixed, stack, format } = info, n = items.length;
      const base = { ...state, decorations: fixed };
      if (!placement.readingCheck(base, options).ok) return fail('existing-message');
      if (!placement.validateAll(base, options).ok) return fail('existing-placement');
      if (!n) return { ...info, pieces:[], decorations:fixed };
      const kind = format.id, tier = state.tiers, top = stack[tier];
      const startTrial = placement.trials(base, options);
      const widest = Math.max(...items.map(t => t.span));
      const radius = (top.width / 2 - top.upper) * .99;
      const old = state.decorations.filter(p => members.includes(p.id));
      const used = new Set(state.decorations.map(p => p.id));
      let serial = 0;
      for (const item of items) {
        const prior = old.find(p => key(p) === key(item.piece) && !items.some(t => t.prior === p));
        if (prior) { item.prior = prior; item.piece.id = prior.id; }
        else {
          let id;
          do { id = 'trial-' + (++serial); } while (used.has(id));
          item.piece.id = id;
        }
      }
      const at = (level, x, z, angle = 0) => ({
        x: 50 + 100*x/stack[level].width, y: 50 + 100*z/stack[level].width,
        surface: 'top', ...(level === tier ? {} : { tier:level }), angle
      });
      const wall = (level, u, v) => ({ surface:'side', tier:level, u:wrap(u), v, x:50, y:50, angle:0 });
      function edge(level, u, ratio) {
        const [x,,z] = geometry.side(stack[level], wrap(u), .5).localPosition;
        return at(level, x*ratio, z*ratio);
      }

      // Spread the largest pieces around a closed path, taper an open arc
      // from the middle. Distances are weighted by actual scaled footprints.
      const open = kind === 'crescent';
      const order = [];
      if (open) items.forEach((t,i) => i%2 ? order.unshift(t) : order.push(t));
      else {
        const rest = items.slice();
        while (rest.length) { order.push(rest.shift()); if (rest.length) order.push(rest.pop()); }
      }
      const lengths = order.map((t,i) => (t.span + order[(i+1)%n].span)/2);
      if (open) lengths.pop();
      const total = lengths.reduce((sum,v) => sum+v, 0);
      const paths = new Map();
      function path(pad) {
        if (!paths.has(pad)) paths.set(pad, engine.insetPath(top, top.upper + widest*pad + .0001));
        return paths.get(pad);
      }
      function curve(k) {
        const distance = new Map();
        const border = kind === 'border';
        const loop = border && path([.52,.35,.68,.2][k%4]);
        if (border && !loop) return distance;
        const arc = open ? [ .52,.62,.44 ][k%3] : 1;
        const r = radius * (open ? [.78,.88,.65,.94][Math.floor(k/3)%4] : [.73,.85,.62,.92][k%4]);
        const length = border ? loop.length : arc*tau*r;
        const slack = (length - total) / lengths.length;
        let d = 0;
        order.forEach((t,i) => {
          const f = d / length;
          if (border) {
            const sample = loop.at(f + Math.floor(k/4)/(6*n));
            if (sample) distance.set(t, at(tier, sample.x, sample.z, -Math.atan2(sample.tangent[1],sample.tangent[0])));
          } else {
            const start = open ? .25 - arc/2 + Math.floor(k/3)*.381966 : Math.floor(k/4)/(6*n);
            const a = tau*(start + f*arc);
            distance.set(t, at(tier, Math.cos(a)*r, Math.sin(a)*r, -a-Math.PI/2));
          }
          d += slack >= 0 ? lengths[i] + slack : lengths[i]*length/total;
        });
        return distance;
      }
      function center(k) {
        if (kind === 'corner') {
          const polygon = path([.51,.32,.68][Math.floor(k/4)%3]);
          if (!polygon) return null;
          const sx = k%2 ? -1 : 1, sz = k%4 < 2 ? 1 : -1;
          const point = polygon.points.reduce((a,b) => (b[0]-a[0])*sx + (b[1]-a[1])*sz > 0 ? b:a);
          return point;
        }
        const a = tau*(.25 + k*.381966);
        const reach = k === 0 ? 0 : (k % 2 ? .58 : .35) * radius;
        return [Math.cos(a)*reach, Math.sin(a)*reach];
      }

      function* cluster(t, i, k, origin, placed, sequence) {
        if (!origin) return;
        const [x,z] = origin;
        if (!i) { yield at(tier,x,z); return; }
        const golden = 2.399963;
        const focus = sequence[0].span;
        // Grow from the focal piece in staggered arcs. Each ring is spaced
        // according to this piece, with more room for larger outer clusters.
        // For a large group probe its growing edge first. Reject obviously
        // coincident centers before constructing an oriented collision box.
        const first = Math.max(0,Math.floor(Math.sqrt(i)*(n>30 ? 1.3:1.05))-(n>30 ? 1:3));
        const pitch=Math.max(t.span*.47,focus*.12);
        // A fixed number of shells exhausted small accent clusters while
        // plenty of usable top remained. Bound expansion by area and demand.
        const rings=Math.max(10,Math.min(Math.ceil(radius/pitch),Math.ceil(Math.sqrt(n)*1.8)));
        for (let pass = 0; pass < rings; pass++) {
          const ring = (first+pass)%rings;
          const r = (focus + t.span)*.47 + ring*pitch;
          const steps = 12 + ring*4;
          for (let j = 0; j < steps; j++) {
            const a = i*golden + k*.63 + ring*.35 + tau*j/steps;
            const px = x + r*Math.cos(a), pz = z + r*Math.sin(a);
            if (kind === 'corner' && (px*x < 0 || pz*z < 0)) continue;
            let connected=false, near=false;
            for (let l=0;l<placed.length;l++) {
              const d=(px-placed[l][0])**2+(pz-placed[l][1])**2;
              if (d < (sequence[l].span+t.span)**2*.77) connected=true;
              if (d < (sequence[l].core+t.core)**2*.045) { near=true; break; }
            }
            if (connected && !near) yield at(tier, px, pz, -a);
          }
        }
      }

      // Reserve one real attachment per level. Give extra pieces to
      // taller walls before crowding a small upper tier.
      const bands = Array.from({length:tier},(_,j)=>({level:tier-j,count:n>=tier*2?2:1}));
      if (kind==='cascade') {
        const gap = b=>stack[b.level].height/b.count;
        for (let i=bands[0].count*tier;i<n;i++)
          bands.reduce((a,b)=>gap(a)>=gap(b)?a:b).count++;
        let first=0;
        for (const b of bands) { b.first=first; first+=b.count; }
      }
      function* cascade(t, i, k) {
        const {first,level,count} = bands.find(b=>i<b.first+b.count);
        const q = count===1 ? .5 : (i-first)/(count-1);
        const u = .25 + [.095,.065,-.065,.12,-.12,0][Math.floor(k/4)] +
          (k%2 ? -1:1) * (k%4<2 ? .16:.105) * (i/(n-1)-.5);
        if (level<tier && count>1 && i===first) yield edge(level,u,.9);
        const stagger = Math.min(.055,t.span/stack[level].perimeterLength);
        for (const drift of [0,.019,-.019,.04,-.04,stagger,-stagger])
          for (const v of [.76-.52*q,.68-.36*q,.59-.18*q])
            yield wall(level,u+drift,v);
      }

      // Scatter spreads out early, visiting different levels even when
      // the crown still has space. Coverage fills staggered inner rings
      // before probing the gaps, exposed ledges and compatible walls.
      function* field(t, i, k) {
        const dense = kind === 'coverage', start = k*.236067;
        if (!dense && tier>1 && i%tier) {
          const level = tier-i%tier;
          for (let j=0;j<8;j++) yield edge(level,start+i*.381966+j*.127,.90);
          if (sideOK(t)) yield wall(level,start+i*.381966,.5);
        }
        if (dense) {
          const pitch = Math.max(t.span*.97,radius/Math.max(1,Math.ceil(Math.sqrt(n/Math.PI))));
          for (let j=i; j<i+Math.max(30,n);j++) {
            if (!j) { yield at(tier,0,0); continue; }
            const ring = Math.ceil((Math.sqrt(1+4*j/3)-1)/2);
            const slot = j-1-3*ring*(ring-1);
            const u = start+(slot+.5*(ring%2))/(6*ring);
            const f = ring*pitch/(radius+t.span*.5);
            if (f>1) break;
            yield edge(tier,u,f);
          }
        }
        for (let j=0;j<Math.max(60,n*3);j++) {
          const u = wrap((i+j)*.381966+start);
          const f = Math.sqrt(wrap((i+.5)/n + j*.618034 + k*.137));
          yield edge(tier,u,dense ? f*.98 : (.24+f*.69));
        }
        for (let level=tier; level>=1; level--) {
          if (level<tier) for (let j=0;j<48;j++) yield edge(level,start+(j+i)/48,.90);
          if (sideOK(t)) for (const v of [.5,.27,.73])
            for (let j=0;j<36;j++) yield wall(level,.25+start+(j+i)/36,v);
        }
      }

      function patternScore(pieces, points) {
        if (kind==='cascade') {
          const sides=pieces.filter(p=>p.surface==='side');
          // Score a flowing diagonal in the two fixed model views, independent
          // of camera gestures. Reward progress and avoid a hidden back seam.
          const front=sides.reduce((sum,p)=>sum+Math.cos(tau*(p.u-.345)),0);
          const sweep=Math.abs(sides[0].u-sides.at(-1).u);
          return front + Math.min(.18,sweep)*8;
        }
        const topPoints = points.filter((_,i)=>pieces[i].surface==='top' && !pieces[i].tier);
        const length = topPoints.length;
        if (!length) return 0;
        const [x,z] = topPoints.reduce(([x,z],[a,b])=>[x+a,z+b],[0,0]);
        const bias = Math.hypot(x,z)/(length*radius);
        if (kind==='corner') return bias;
        if (open) return 0;
        if (kind==='cluster') {
          const extent = Math.max(...topPoints.map(([a,b])=>Math.hypot(a-x/length,b-z/length)));
          return -extent/radius-bias*.65;
        }
        if (kind==='coverage') return length-bias;
        if (kind==='scatter' && length>1) {
          const nearest = topPoints.map(p=>Math.min(...topPoints.filter(q=>q!==p)
            .map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))));
          return Math.min(...nearest)/radius*4-bias;
        }
        return -bias;
      }

      let best, bestScore = -Infinity, message = false, collisions = false, unsupported = false;
      // A saved session group can offer its existing anchors in a separate
      // growth trial. Never borrow these anchors for a different pattern.
      const grow = members.length && kind===previousFormat && n>members.length &&
        items.filter(t=>t.prior).length===members.length &&
        ['cluster','corner','coverage','scatter'].includes(kind);
      const growth = grow && items.slice().sort((a,b)=>Number(!a.prior)-Number(!b.prior));
      const circular = ['border','crescent','wreath'].includes(kind);
      const attempts = circular || kind === 'cascade' ? 24 : kind === 'corner' ? 12 :
        ['scatter','coverage'].includes(kind) ? 4 : kind === 'individual' ? 1 : n>20 ? 4 : 10;
      let probes=0;
      for (let pass = grow ? -1:0; pass < attempts; pass++) {
        const preserve = pass===-1, k=Math.max(0,pass);
        const sequence = preserve ? growth : items;
        const place = startTrial(), pieces = [], placed = [];
        const points = circular && curve(k);
        const origin = ['cluster','corner'].includes(kind) &&
          (preserve ? geometry.percentToLocal(top,sequence[0].prior.x,sequence[0].prior.y):center(k));
        let kept = 0, drift = 0;
        for (const [i,t] of sequence.entries()) {
          const anchors = preserve && t.prior ? [t.prior] : circular ? [points.get(t)] : origin ? cluster(t,i,k,origin,placed,sequence) :
            kind === 'cascade' ? cascade(t,i,k) : kind === 'individual' ?
              [placement.suggest({ ...base, decorations:fixed.concat(pieces) }, t.piece, options).piece] :
              ['scatter','coverage'].includes(kind) ? field(t,i,k) : [];
          let accepted, tries = 0;
          for (const anchor of anchors) {
            // Yield by candidate count, never choose a result by elapsed time.
            if (++probes%24===0) yield;
            if (!anchor) break;
            if (kind === 'cascade' && anchor.surface === 'side') {
              const last = pieces.at(-1);
              if (last?.surface === 'side' && last.tier === anchor.tier && last.v < anchor.v) continue;
            }
            const { angle, ...pose } = anchor;
            const category = t.definition.category;
            // Keep lettering upright and fruit cuts in their authored frame.
            // Piping follows the tangent, flowers turn through the group.
            const rotation = category === 'piping' ? degrees(angle || 0) :
              category === 'foliage' ? degrees(i*2.399963 + k*.17) :
              category === 'flowers' && (kind !== 'cascade' || k%2) ? degrees(i*2.399963 + k*.27) : 0;
            const result = place({ ...t.piece, rotation, ...pose });
            if (result.piece) { accepted = result.piece; break; }
            if (['message','coverage'].includes(result.detail)) message = true;
            if (result.detail==='collision') collisions=true;
            if (result.reason==='surface' || result.reason==='unsupported') unsupported=true;
            tries++;
          }
          if (!accepted) break;
          if (key(accepted) !== key(t.piece)) return fail('appearance');
          if (t.prior && ['x','y','u','v','rotation','tier','surface'].every(prop => t.prior[prop] === accepted[prop])) kept++;
          pieces.push(accepted);
          placed.push(geometry.percentToLocal(top,accepted.x,accepted.y));
          drift += tries;
        }
        if (pieces.length !== n) continue;
        const reading = placement.readingCheck({ ...base, decorations:fixed.concat(pieces) }, options, n);
        if (!reading.ok) { message = true; continue; }
        const score = patternScore(pieces,placed) + kept*100 + reading.visible*2 - reading.backdrop*2 + reading.clearance -
          drift*.003 - k*.015;
        if (score > bestScore) { best = pieces; bestScore = score; }
      }
      if (!best) {
        // A rejected anchor near lettering alone does not establish that
        // the message was decisive. Check the same geometry without text.
        if (message && state.message && (yield* search({...state,message:''},recipe,members,previousFormat)).ok)
          return fail('message');
        return fail(unsupported && !collisions && !message ? 'support' : 'space');
      }
      const byId = new Map(best.map(p => [p.id,p]));
      if (byId.size !== n) return fail('identity');
      // Keep retained IDs in their original list order for Builder validation.
      const decorations = state.decorations.flatMap(p => !members.includes(p.id) ? [p] :
        byId.has(p.id) ? [byId.get(p.id)] : []);
      for (const p of best) if (!members.includes(p.id)) {
        const { id, ...fresh } = p;
        decorations.push(fresh);
      }
      return { ok:true, pieces:best, decorations, fixed, types:info.types };
    }
    function plan(...args) {
      const trials=search(...args);
      let step;
      do { step=trials.next(); } while (!step.done);
      return step.value;
    }
    // Keep large previews interruptible. A newer revision, quantity or Cancel
    // discards this iterator and its private trial geometry.
    async function preview(state,recipe,members,previousFormat,current) {
      const trials=search(state,recipe,members,previousFormat);
      let start=performance.now();
      while (current()) {
        const step=trials.next();
        if (step.done) return step.value;
        if (performance.now()-start>=9) {
          await new Promise(resolve=>setTimeout(resolve,0));
          start=performance.now();
        }
      }
      return fail('stale');
    }
    return Object.freeze({ resolve, plan, preview, capacity });
  }
  global.DecorationRecipes = Object.freeze({ formats:Object.freeze(formats), available, create, key });
})(window);
