/* Customer controls and optional Builder fields. Builder owns the design state;
 * this module connects those controls to the renderer and the team's cart API. */
(function(global) {
  'use strict';
  const hex = value => typeof value === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)
    ? '#' + (value.length === 4 ? [...value.slice(1)].map(c => c + c).join('') : value.slice(1)).toUpperCase() : null;
  const amount = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
  const bound = (n, a, b) => Math.max(a, Math.min(b, Number.isFinite(n) ? n : a));
  function prepare(data) {
    const frostings = [], decorations = [];
    const suppliedDecorations = Array.isArray(data.decorations) ? data.decorations : [];
    for (const item of Array.isArray(data.frostings) ? data.frostings : []) {
      if (!item || typeof item.id !== 'string' || !/^[a-z\d_-]{1,40}$/i.test(item.id) || frostings.some(o => o.id === item.id))
        continue;
      frostings.push({
        id: item.id, name: String(item.name || item.id).slice(0, 60), extra: amount(item.extra),
        grain: bound(item.grain, 0, .12), ridges: bound(item.ridges, 0, .12), sheen: bound(item.sheen, 0, 1), pattern: bound(item.pattern, 0, 3)
      });
    }
    for (const item of suppliedDecorations) {
      const kind = item && (item.kind || global.BuilderCatalog?.decorationKinds[item.type] || item.type);
      if (!item || global.DecorationCatalog?.get(item.type) || typeof item.type !== 'string' || !/^[a-z\d_-]{1,40}$/i.test(item.type)
        || decorations.some(o => o.type === item.type) || !['candle', 'flower', 'pearl', 'star', 'heart', 'strawberry', 'sprinkles', 'macaron', 'birthday'].includes(kind))
        continue;
      decorations.push({ type: item.type, kind, name: String(item.name || item.type).slice(0, 60), price: amount(item.price) });
    }
    if (global.DecorationCatalog) {
      decorations.unshift(...global.DecorationCatalog.entries.map(asset => ({
        type: asset.id, name: asset.name, kind: 'asset', category: asset.category,
        thumbnail: asset.thumbnail, price: amount(suppliedDecorations.find(item =>
          item?.type === global.DecorationCatalog.variant(asset).priceSource)?.price)
      })));
    }
    return { frostings, decorations };
  }
  function normalize(source, menu) {
    return {
      frosting: menu.frostings.some(o => o.id === source.frosting) ? source.frosting : menu.frostings[0]?.id || 'smooth',
      tierColors: Array.from({ length: global.BuilderCatalog?.maxTiers || 3 }, (_, i) => hex(source.tierColors?.[i])),
      messageStyle: ['topper','plaque',...(global.BuilderCatalog ? ['piped'] : [])].includes(source.messageStyle) ? source.messageStyle : 'plaque',
      ...(global.BuilderCatalog ? {
        messageLettering: global.BuilderCatalog.lettering.some(item=>item.id===source.messageLettering) ? source.messageLettering : 'serif',
        messageColor: global.BuilderCatalog.messageColors.some(item=>item.id===source.messageColor) ? source.messageColor : 'auto'
      } : {})
    };
  }
  function encode(state) {
    if (global.BuilderDesignCodec) return global.BuilderDesignCodec.legacyHash(state);
    const shared = { ...state, notes: '', selectedId: null };
    const hash = '#design=' + encodeURIComponent(JSON.stringify({ v: global.BuilderCatalog ? (state.messageStyle==='piped' || state.messageLettering==='simple' || ['ivory','chocolate'].includes(state.messageColor) ? 3 : 2) : 1, state: shared }));
    if (hash.length > 14000) throw Error('This design link is too long. Download a JSON design file instead.');
    return hash;
  }
  function decode(hash) {
    if (global.BuilderDesignCodec) {
      const document = global.BuilderDesignCodec.decodeHash(hash, { normalize: state => global.Builder.normalizeDesign(state) });
      return document ? global.BuilderDesignCodec.toState(document) : null;
    }
    if (typeof hash !== 'string' || !hash.startsWith('#design='))
      return null;
    if (hash.length > 14000)
      throw Error('This design link is too long.');
    const payload = JSON.parse(decodeURIComponent(hash.slice(8)));
    if (![1, 2, 3].includes(payload?.v) || !payload.state || typeof payload.state !== 'object' || Array.isArray(payload.state))
      throw Error('This design link is not supported.');
    if (Number(payload.state.tiers) > (global.BuilderCatalog?.maxTiers || 3))
      throw Error('This design needs an updated Builder.');
    return { ...payload.state, notes: '', selectedId: null };
  }
  // Ray -> attachment only. Asset picking stays in CakeRenderer; these triangles
  // are the SAME cached cake meshes it draws, including bevels and the board.
  // Never search for a nearby free slot or resize a dragged object.
  function dragSurface(state, ray) {
    const model = global.CAKE_MODELS?.[state.shape];
    const meshes = state.heightProfile === 'tall' ? model?.profiles.tall : model?.meshes;
    if (!meshes || !ray || !Array.isArray(ray.origin) || !Array.isArray(ray.direction)
      || ray.origin.length !== 3 || ray.direction.length !== 3
      || !ray.origin.every(Number.isFinite) || !ray.direction.every(Number.isFinite)
      || !(ray.maxDistance > 0) || !Number.isFinite(ray.maxDistance)) return null;
    let nearest = ray.maxDistance, hit = null;
    const [ox, oy, oz] = ray.origin, [dx, dy, dz] = ray.direction;
    for (let tier = 0; tier <= state.tiers; tier++) {
      const mesh = meshes[tier];
      if (!mesh) return null;
      let near = 0, far = nearest;
      for (let axis = 0; axis < 3; axis++) {
        const [lo, hi] = mesh.surface.bounds[axis], o = ray.origin[axis], d = ray.direction[axis];
        if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) far = -1; }
        else {
          const a = (lo - o) / d, b = (hi - o) / d;
          near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
        }
      }
      if (far < near) continue;
      const p = mesh.positions, indices = mesh.indices;
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
        const ex = p[b] - p[a], ey = p[b+1] - p[a+1], ez = p[b+2] - p[a+2];
        const fx = p[c] - p[a], fy = p[c+1] - p[a+1], fz = p[c+2] - p[a+2];
        const px = dy*fz - dz*fy, py = dz*fx - dx*fz, pz = dx*fy - dy*fx;
        const det = ex*px + ey*py + ez*pz;
        if (Math.abs(det) < 1e-12) continue;
        const tx = ox-p[a], ty = oy-p[a+1], tz = oz-p[a+2];
        const u = (tx*px + ty*py + tz*pz) / det;
        if (u < -1e-9 || u > 1+1e-9) continue;
        const qx = ty*ez - tz*ey, qy = tz*ex - tx*ez, qz = tx*ey - ty*ex;
        const v = (dx*qx + dy*qy + dz*qz) / det;
        if (v < -1e-9 || u+v > 1+1e-9) continue;
        const distance = (fx*qx + fy*qy + fz*qz) / det;
        if (distance < 1e-7 || distance >= nearest) continue;
        nearest = distance;
        hit = { tier, mesh, point: [ox+dx*distance, oy+dy*distance, oz+dz*distance],
          top: Math.abs(p[a+1]-mesh.surface.top) < 1e-9
            && Math.abs(p[b+1]-mesh.surface.top) < 1e-9 && Math.abs(p[c+1]-mesh.surface.top) < 1e-9 };
      }
    }
    // A nearer board, underside or bevel blocks a farther attachable surface.
    if (!hit?.tier) return null;
    const surface = hit.mesh.surface, [x, y, z] = hit.point;
    const geometry = global.CakeGeometry;
    if (hit.top) {
      const above = hit.tier < state.tiers ? meshes[hit.tier+1].surface : null;
      return geometry.isTopExposed(surface, above, x, z)
        ? { tier: hit.tier, surface: 'top', x: 50+100*x/surface.width, y: 50+100*z/surface.width } : null;
    }
    const [bottom, top] = geometry.regions(surface).wall;
    if (y < bottom-1e-7 || y > top+1e-7) return null;
    // Recover the exact tessellated perimeter parameter, including rounded
    // square corners. v is a fraction of the usable wall, not total tier height.
    let best = Infinity, perimeter = 0;
    for (let i = 0; i+1 < surface.perimeter.length; i++) {
      const a = surface.perimeter[i], b = surface.perimeter[i+1];
      const ex = b.x-a.x, ez = b.z-a.z, length2 = ex*ex+ez*ez;
      const t = Math.max(0, Math.min(1, ((x-a.x)*ex+(z-a.z)*ez)/length2));
      const error = (x-a.x-ex*t)**2+(z-a.z-ez*t)**2;
      if (error < best) { best = error; perimeter = a.distance+t*(b.distance-a.distance); }
    }
    if (best > 1e-12) return null;
    return { tier: hit.tier, surface: 'side', u: (perimeter/surface.perimeterLength)%1, v: (y-bottom)/(top-bottom) };
  }

  // Capture-phase arbitration wraps the renderer's existing input listeners.
  // It does not own camera matrices, zoom policy, assets or committed state.
  function createDirectManipulation(context) {
    const { renderer, input, canvas, feedback = () => {} } = context;
    if (!input || !canvas || !global.PointerEvent || !input.setPointerCapture
      || !renderer?.pickDecoration || !renderer.getPickingRay || !renderer.projectPoint
      || !renderer.getInstanceTransform || !renderer.getView || !renderer.setCameraInteractionEnabled) return null;
    const listeners = [], pointers = new Map();
    let gesture = null, forwarding = false, frame = null, disposed = false;
    const listen = (node, type, fn, options) => {
      node.addEventListener(type, fn, options); listeners.push([node, type, fn, options]);
    };
    const say = text => feedback(text);
    const local = event => {
      const r = canvas.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)
        ? { x: (event.clientX-r.left)*canvas.clientWidth/r.width,
          y: (event.clientY-r.top)*canvas.clientHeight/r.height } : null;
    };
    const layout = () => {
      const r = canvas.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height, canvas.clientWidth, canvas.clientHeight];
    };
    const pose = () => Object.values(renderer.getView());
    const equal = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
    const cancelFrame = () => { if (frame !== null) global.cancelAnimationFrame(frame); frame = null; };
    function release() {
      if (!gesture) return null;
      const previous = gesture; gesture = null; cancelFrame();
      input.removeAttribute('data-manipulation');
      input.classList.remove('is-dragging');
      input.style.cursor = previous.cursor;
      try {
        if (input.hasPointerCapture(previous.pointerId)) input.releasePointerCapture(previous.pointerId);
      } catch (_) { /* A cancelled native pointer can already have lost its live ID. */ }
      finally { renderer.setCameraInteractionEnabled(previous.cameraEnabled); }
      return previous;
    }
    function cancel(reason = 'cancelled', announce = true) {
      const previous = release();
      if (!previous) return;
      if (previous.token) context.cancelInteraction(previous.token, reason);
      if (announce) say('Move cancelled. The original position is restored.');
    }
    function invalid(reason) {
      gesture.valid = false;
      context.invalidateInteraction(gesture.token, reason);
      input.setAttribute('data-manipulation', 'invalid');
      say(global.DecorationPlacement.explain(reason) + ' Release to restore the original position.');
    }
    function sample(event) {
      if (!gesture?.token) return;
      if (context.getInteraction()?.token !== gesture.token) { release(); return; }
      if (renderer.contextLost || !equal(gesture.layout, layout()) || !equal(gesture.view, pose())) {
        cancel('view-changed'); return;
      }
      const at = local(event), current = gesture;
      // Both the physical pointer and the offset anchor must remain on canvas.
      if (!at || at.x < 0 || at.y < 0 || at.x > canvas.clientWidth || at.y > canvas.clientHeight) {
        invalid('surface'); return;
      }
      // Returning to the grabbed pixel must restore the EXACT original pose,
      // not add camera-matrix round-trip noise to the canonical coordinates.
      const atStart = Math.hypot(event.clientX-current.start.clientX, event.clientY-current.start.clientY) < .5;
      const ray = renderer.getPickingRay(at.x-current.offset.x, at.y-current.offset.y);
      const original = current.piece;
      const target = atStart ? { tier: original.tier || current.design.tiers,
        surface: original.surface || 'top', x: original.x, y: original.y,
        ...(original.surface === 'side' ? { u: original.u, v: original.v } : {}) }
        : dragSurface(current.design, ray);
      if (!target || (target.surface === 'side' && (target.v < .18 || target.v > .82))) {
        invalid('surface'); return;
      }
      const patch = { id: current.id, ...target,
        tier: !current.piece.tier && target.tier === current.design.tiers ? null : target.tier };
      const result = context.previewInteraction(current.token, [patch]);
      current.valid = result.ok;
      input.setAttribute('data-manipulation', result.ok ? 'dragging' : 'invalid');
      say(result.ok ? 'Moving on tier ' + target.tier + (target.surface === 'top' ? ' top' : ' side')
        + '. Release to place; Escape cancels.'
        : global.DecorationPlacement.explain(result.reason) + ' Release to restore the original position.');
    }
    function guardedSample(event) {
      try { sample(event); }
      catch (_) { cancel('preview-failed', false); say('The move could not be previewed. The original position is kept. Try again.'); }
    }
    const point = event => ({ pointerId: event.pointerId, pointerType: event.pointerType,
      clientX: event.clientX, clientY: event.clientY, isPrimary: event.isPrimary, button: 0, buttons: 1 });
    listen(input, 'pointerdown', event => {
      if (disposed || forwarding || event.button !== 0) return;
      if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
      // Existing control/keyboard handlers keep ownership. A selected marker is
      // an explicit movement aid, never evidence of an unoccluded mesh hit.
      const marker = event.target.closest?.('.cake-builder__handle');
      if (event.target.closest?.('button, input, textarea, select, a') && !marker) return;
      pointers.set(event.pointerId, point(event));
      if (gesture && event.pointerId !== gesture.pointerId) {
        const first = pointers.get(gesture.pointerId);
        const pinch = first?.pointerType === 'touch' && event.pointerType === 'touch' && pointers.size === 2;
        cancel('second-pointer', false);
        if (pinch) {
          // Re-anchor the already-down finger at its CURRENT position. The
          // original second down then bubbles to the renderer, which owns pinch.
          // Only this adapter ignores the replay; no private renderer API is used.
          forwarding = true;
          try { input.dispatchEvent(new global.PointerEvent('pointerdown', { ...first, bubbles: true, cancelable: true })); }
          finally { forwarding = false; }
          say('Move cancelled. Pinch to zoom; the decoration stays in its original position.');
        }
        return;
      }
      if (pointers.size !== 1 || renderer.cameraInteractionEnabled === false || renderer.contextLost) return;
      const at = local(event);
      if (!at) return;
      const selected = context.getState().selectedId;
      const hit = marker && marker.getAttribute('data-decoration-id') === selected
        ? { id: selected } : renderer.pickDecoration(at.x, at.y);
      if (!hit?.id) return; // Empty space, cake and conservative message blockers orbit normally.
      const instance = renderer.getInstanceTransform(hit.id);
      const anchor = instance?.ready && renderer.projectPoint(Array.from(instance.point));
      if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) { context.selectDecoration(hit.id); return; }
      // Blurring an active text/number control finishes its normal edit lifecycle.
      input.focus({ preventScroll: true });
      if (context.getInteraction()) context.cancelInteraction(context.getInteraction().token, 'pointer-selection');
      context.selectDecoration(hit.id);
      const design = context.getCommittedState(), piece = design.decorations.find(p => p.id === hit.id);
      if (!piece) return;
      gesture = { pointerId: event.pointerId, pointerType: event.pointerType, id: piece.id, piece, design,
        start: point(event), latest: point(event), offset: { x: at.x-anchor.x, y: at.y-anchor.y },
        layout: layout(), view: pose(), token: null, valid: true, cursor: input.style.cursor,
        cameraEnabled: renderer.cameraInteractionEnabled !== false };
      renderer.setCameraInteractionEnabled(false);
      try { input.setPointerCapture(event.pointerId); }
      catch (_) { cancel('capture-failed'); return; }
      input.setAttribute('data-manipulation', 'selected');
      input.style.cursor = 'grab';
      say('Decoration selected. Drag to move it; Escape cancels.');
      event.preventDefault();
    }, true);
    listen(input, 'pointermove', event => {
      if (pointers.has(event.pointerId)) pointers.set(event.pointerId, point(event));
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      if (event.pointerType !== 'touch' && event.buttons === 0) { cancel('buttons-released'); return; }
      const current = gesture;
      current.latest = point(event);
      if (!current.token) {
        const distance = Math.hypot(event.clientX-current.start.clientX, event.clientY-current.start.clientY);
        if (distance < (current.pointerType === 'touch' ? 9 : 5)) return;
        current.token = context.beginInteraction({ ids: [current.id], label: 'Move decoration', previewMode: 'transform' });
        if (!current.token) { cancel('busy'); return; }
        input.classList.add('is-dragging'); input.style.cursor = 'grabbing';
      }
      event.preventDefault();
      if (frame === null) frame = global.requestAnimationFrame(() => {
        frame = null; if (gesture) guardedSample(gesture.latest);
      });
    }, true);
    listen(input, 'pointerup', event => {
      pointers.delete(event.pointerId);
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      cancelFrame();
      // Do not trust the last animation frame: the final drop may be invalid.
      if (gesture.token) guardedSample(event);
      const previous = release();
      if (!previous) return;
      if (!previous.token) { say('Decoration selected. Use its controls or drag it to move.'); return; }
      try {
        const result = previous.valid && context.commitInteraction(previous.token);
        if (!result?.ok) {
          context.cancelInteraction(previous.token, 'invalid-drop');
          say('That drop is not valid. The original position is restored.');
        } else say(result.changed ? 'Decoration moved. Undo restores its previous position.' : 'Position unchanged.');
      } catch (_) {
        context.cancelInteraction(previous.token, 'commit-failed');
        say('The move could not be saved. The original position is kept. Try again.');
      }
    }, true);
    for (const type of ['pointercancel', 'lostpointercapture']) listen(input, type, event => {
      pointers.delete(event.pointerId);
      if (gesture?.pointerId === event.pointerId) cancel(type);
    }, true);
    listen(input, 'keydown', event => {
      if (!gesture) return;
      // Workspace Undo/Redo already cancel a live transaction. Pre-cancelling
      // here would make Ctrl+Z also undo the preceding committed design action.
      if (gesture.token && (event.ctrlKey || event.metaKey) && !event.altKey
        && ['z', 'y'].includes(event.key.toLowerCase())) return;
      cancel('keyboard');
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); }
    }, true);
    listen(document, 'builder:interaction', event => {
      if (gesture?.token === event.detail?.token && event.detail.phase !== 'begin') {
        release(); say('Move ended. The committed position is shown.');
      }
    });
    listen(document, 'builder:change', event => {
      if (gesture && (event.detail.designChanged || event.detail.changes?.selectionChanged)) release();
    });
    const interrupt = () => { cancel('interrupted'); pointers.clear(); };
    listen(global, 'blur', interrupt);
    listen(global, 'resize', interrupt);
    listen(global, 'scroll', interrupt, true);
    listen(canvas, 'webglcontextlost', interrupt, true);
    listen(document, 'visibilitychange', () => { if (document.hidden) interrupt(); });
    const observer = global.ResizeObserver ? new global.ResizeObserver(() => {
      if (gesture && !equal(gesture.layout, layout())) interrupt();
    }) : null;
    observer?.observe(canvas);
    function dispose() {
      interrupt(); disposed = true; observer?.disconnect();
      listeners.forEach(([node, type, fn, options]) => node.removeEventListener(type, fn, options));
    }
    listen(global, 'pagehide', event => { if (event.persisted) interrupt(); else dispose(); });
    return { cancel, dispose };
  }

  function mount(context) {
    const { getState, setState, menu, renderer, refreshControls, data } = context;
    const $ = id => document.getElementById(id);
    if (!$('cake-frosting'))
      return null;
    const listen = (id, type, fn) => $(id)?.addEventListener(type, fn);
    const say = text => {
      if ($('cake-tools-status'))
        $('cake-tools-status').textContent = text;
    };
    const placement = global.DecorationPlacement;
    const placementStatus = text => {
      if ($('cake-decoration-placement-status'))
        $('cake-decoration-placement-status').textContent = text;
      else
        say(text);
    };
    function button(text, onClick) {
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = text;
      element.addEventListener('click', onClick);
      return element;
    }
    function option(select, value, text) {
      const element = document.createElement('option');
      element.value = value;
      element.textContent = text;
      select.appendChild(element);
    }
    let target = 'all', tierCount = 0, reviewKey = '', serial = 0, lastState = null;
    const handles = new Map(), rowsById = new Map();
    let piecesById = new Map(), listOrder = null, emptyList = null, controlInteraction = null;
    const maxDecorations = context.getLimits?.().decorations || 20;
    const cancelledControls = new WeakSet();
    let reviewRows = [];
    let addTier = 'top';
    let textInteraction = null;
    const swatches = new Map();
    // View re-renders must not unlock a cart request that is still running.
    let addingToCart = false;
    const direct = createDirectManipulation({ ...context,
      input: $('cake-viewport'), canvas: $('cake-scene'), feedback: placementStatus });
    function renderCartAction() {
      const ready = typeof global.CartStore?.addDesign === 'function';
      $('cake-add-cart').disabled = !ready || addingToCart;
      $('cake-add-cart').setAttribute('aria-busy', String(addingToCart));
      $('cake-cart-help').textContent = ready
        ? 'Add your design to the cart to prepare an inquiry.'
        : 'The cart is not available. You can still download your design.';
    }
    menu.frostings.forEach(o => option($('cake-frosting'), o.id, o.name + (o.extra === null ? ' — price on inquiry' : o.extra ? ' (+₱' + o.extra + ')' : '')));
    const catalog = global.BuilderCatalog;
    if (catalog) {
      for (const [id, key, choices] of [
        ['cake-height-profile', 'heightProfile', catalog.profiles],
        ['cake-edibility', 'edibility', catalog.edibility],
        ['cake-flavor', 'flavor', catalog.flavors],
        ['cake-ganache', 'ganache', catalog.ganaches],
        ['cake-coating', 'coating', [catalog.coating]]
      ]) {
        const select = $(id);
        if (!select)
          continue;
        if (key !== 'heightProfile')
          option(select, key === 'edibility' ? 'unspecified' : '', 'Not specified');
        for (const choice of choices)
          option(select, choice.id, choice.name);
        select.addEventListener('change', () => setState({ ...getState(), [key]: select.value }));
      }
      listen('cake-decoration-tier', 'change', event => {
        addTier = event.target.value;
        placementStatus('');
        if (!$('cake-decoration-selected-tier'))
          changeDecorationTier(event);
      });
      listen('cake-decoration-selected-tier', 'change', changeDecorationTier);
      for (const reference of catalog.references) {
        if (!$('cake-reference-starts'))
          break;
        const start = button('', () => {
          const state = getState();
          setState({
            ...state, ...reference.state, edibility: 'bottom-only', tierColors: Array(catalog.maxTiers).fill(null),
            message: '', notes: '', messageStyle: 'plaque', selectedId: null
          });
          say(reference.name + ' applied.');
        });
        start.className = 'cake-builder__reference';
        const photo = document.createElement('img');
        photo.src = reference.image;
        photo.alt = '';
        photo.width = 96;
        photo.height = 120;
        photo.loading = 'lazy';
        const name = document.createElement('strong');
        name.textContent = reference.name;
        const caption = document.createElement('span');
        caption.textContent = reference.caption;
        start.append(photo, name, caption);
        $('cake-reference-starts').appendChild(start);
      }
      if ($('cake-collection-colors')) {
        const palette = catalog.collectionPalette;
        const use = button('Apply ' + palette.name + ' to all tiers', () => {
          target = 'all';
          $('cake-color-target').value = 'all';
          const state = getState();
          setState({ ...state, color: palette.colors[0], tierColors: Array.from({ length: catalog.maxTiers }, (_, i) => i < state.tiers ? palette.colors[i % palette.colors.length] : null) });
          say(palette.name + ' applied to all tiers.');
        });
        const photo = document.createElement('img');
        photo.src = palette.image;
        photo.alt = '';
        photo.width = 36;
        photo.height = 45;
        photo.loading = 'lazy';
        use.appendChild(photo);
        $('cake-collection-colors').appendChild(use);
      }
    }
    const choiceGroups = [];
    function priceNote(amount) {
      return amount === null ? 'Custom quote' : amount > 0 ? '+₱' + amount.toLocaleString('en-PH') : '';
    }
    function visualChoices(id, selectId, items, key, kind) {
      const host = $(id), select = $(selectId);
      if (!host || !select) return;
      const choices = [];
      for (const item of items) {
        const value = item.id;
        const control = button('', () => setState({...getState(),[key]:value}));
        control.className = 'cake-builder__choice';
        const art = document.createElement('img'); art.alt=''; art.width=64; art.height=64;
        if (global.BuilderPreviews) art.src=global.BuilderPreviews.source(kind,value);
        const title = document.createElement('strong'); title.textContent=item.name;
        const caption = document.createElement('span');
        caption.className = 'cake-studio__option-note';
        const extra = kind === 'flavor' ? '' : priceNote(item.extra);
        control.append(art, title);
        if (extra) {
          caption.textContent = extra;
          control.appendChild(caption);
        }
        host.appendChild(control);
        choices.push({ value, control });
      }
      if (choices.length) { select.hidden=true; choiceGroups.push({key,choices}); }
    }
    visualChoices('cake-flavor-choices','cake-flavor',catalog?.flavors || [],'flavor','flavor');
    visualChoices('cake-filling-choices','cake-filling-options',menu.fillings || [],'filling','filling');
    visualChoices('cake-finish-choices','cake-frosting',menu.frostings,'frosting','finish');
    if ($('cake-coating-spec')) {
      $('cake-coating').hidden = true;
    }
    for (const [id,key,items] of [
      ['cake-message-lettering','messageLettering',catalog?.lettering],
      ['cake-message-color','messageColor',catalog?.messageColors]
    ]) {
      if (!$(id)) continue;
      for (const item of items || []) option($(id),item.id,item.name);
      listen(id,'change',event=>setState({...getState(),[key]:event.target.value}));
    }
    listen('cake-colors-reset','click',()=>{
      const state=getState();setState({...state,tierColors:Array(catalog?.maxTiers || 3).fill(null)});
      say('All tiers now use the whole-cake solid color.');
    });
    function hasMixedColors() {
      const state=getState();
      return target==='all' && new Set(Array.from({length:state.tiers},(_,i)=>hex(state.tierColors[i] || state.color))).size>1;
    }
    $('cake-frosting').disabled = !menu.frostings.length;
    if (!menu.frostings.length)
      option($('cake-frosting'), 'smooth', 'Finish options unavailable');
    listen('cake-frosting', 'change', e => setState({ ...getState(), frosting: e.target.value }));
    listen('cake-color-target', 'change', e => { target = e.target.value; refreshControls(); render({ fields: [], colorTarget: true }); });
    listen('cake-tier-reset', 'click', () => { const s = getState(), colors = [...s.tierColors]; colors[Number(target)] = null; setState({ ...s, tierColors: colors }); });
    function chooseColor(color) {
      color=hex(color);
      if(!color)return;
      const s = getState();
      if (target === 'all')
        setState({ ...s, color, tierColors: Array(global.BuilderCatalog?.maxTiers || 3).fill(null) });
      else {
        const colors = [...s.tierColors];
        colors[Number(target)] = color;
        setState({ ...s, tierColors: colors });
      }
    }
    function selectedColor() { const s = getState(); return target === 'all' ? s.color : s.tierColors[Number(target)] || s.color; }
    for (const color of menu.colors || []) {
      if (!$('cake-color-swatches'))
        break;
      const swatch = button('', () => chooseColor(color.hex));
      swatch.className = 'cake-builder__swatch';
      swatch.title = color.name;
      swatch.setAttribute('aria-label', color.name);
      const chip = document.createElement('span');
      chip.style.backgroundColor = color.hex;
      chip.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span'); name.className='cake-builder__swatch-name'; name.textContent=color.name;
      swatch.append(chip,name);
      $('cake-color-swatches').appendChild(swatch);
      swatches.set(color.hex, swatch);
    }
    const assetCatalog = global.DecorationCatalog;
    const categoryHost = $('cake-decoration-categories');
    const palette = $('cake-decoration-palette');
    const categoryButtons = new Map(), quoteOnlyCategories = new Set(), cards = [];
    const categoryOf = piece => piece.category || (catalog?.decorationGroups[1]?.types.includes(piece.type) ? 'toppers' : 'accents');
    function showCategory(id) {
      for (const [key, control] of categoryButtons)
        control.setAttribute('aria-pressed', String(id === key));
      for (const [category, card] of cards)
        card.hidden = category !== id;
      const requiresQuote = quoteOnlyCategories.has(id);
      if (requiresQuote) palette.setAttribute('data-quote-only', '');
      else palette.removeAttribute('data-quote-only');
      const quote = $('cake-category-quote');
      if (quote) quote.textContent = requiresQuote ? 'The cake designer will quote these decorations after reviewing your design.' : '';
    }
    if (categoryHost && assetCatalog) {
      for (const category of assetCatalog.categories.filter(group => menu.decorations.some(piece => categoryOf(piece) === group.id))) {
        if (menu.decorations.filter(piece => categoryOf(piece) === category.id).every(piece => piece.price === null))
          quoteOnlyCategories.add(category.id);
        const labels = { toppers: 'Toppers', piping: 'Piping' };
        const control = button(labels[category.id] || category.name, () => showCategory(category.id));
        categoryHost.appendChild(control);
        categoryButtons.set(category.id, control);
      }
    }
    const visualPalette = palette.getAttribute('data-visual') === 'true';
    const oldGroups = new Map();
    if (visualPalette && !categoryHost)
      for (const [index, group] of (catalog?.decorationGroups || []).entries()) {
        const host = document.createElement('div');
        host.id = 'cake-decoration-group-' + index;
        host.className = 'cake-builder__decoration-group';
        const heading = document.createElement('h5');
        heading.textContent = group.name;
        host.appendChild(heading);
        palette.appendChild(host);
        for (const type of group.types) oldGroups.set(type, host);
      }
    menu.decorations.forEach(choice => {
      const price = priceNote(choice.price);
      const card = button(choice.name + (price ? ' · ' + price : ''), () => {
        const state = getState();
        if (state.decorations.length >= maxDecorations) {
          placementStatus('Remove a piece to add another.');
          return;
        }
        const tier = addTier === 'top' ? null : Number(addTier);
        let id;
        do { id = 'd-' + Date.now().toString(36) + '-' + (++serial); }
        while (state.decorations.some(piece => piece.id === id));
        const input = { id, type: choice.type, ...(tier ? { tier, surface: 'top' } : {}) };
        const result = placement.find(state, input, { options: menu.decorations });
        if (!result.piece) {
          placementStatus(placement.explain(result.reason));
          return;
        }
        setState({ ...state, decorations: [...state.decorations, result.piece], selectedId: id });
        placementStatus(choice.name + ' added.');
      });
      if (visualPalette) {
        card.textContent = '';
        card.className = 'cake-builder__decoration-choice';
        card.setAttribute('aria-label', 'Add ' + choice.name + (price ? ' · ' + price : ''));
        const art = document.createElement('img');
        art.alt = ''; art.width = 64; art.height = 64;
        if (choice.thumbnail) {
          art.src = choice.thumbnail;
          art.loading = 'lazy';
        } else if (global.BuilderPreviews) {
          art.src = global.BuilderPreviews.source('decoration', choice.kind);
        }
        const title = document.createElement('strong');
        title.textContent = choice.name;
        const label = document.createElement('span');
        label.className = 'cake-studio__option-note';
        card.append(art, title);
        if (price) {
          label.textContent = price;
          card.appendChild(label);
        }
      }
      (oldGroups.get(choice.type) || palette).appendChild(card);
      cards.push([categoryOf(choice), card]);
    });
    if (categoryButtons.size)
      showCategory(categoryButtons.keys().next().value);
    if (!menu.decorations.length)
      palette.textContent = 'Decoration options are not available yet.';

    function changeDecorationTier({ target }) {
      const tier = target.value === 'top' ? undefined : Number(target.value);
      editDecoration({ tier }, true);
    }
    function editDecoration(changes, relocate = false) {
      const state = getState();
      const piece = state.decorations.find(item => item.id === state.selectedId);
      if (!piece)
        return;
      if (Object.entries(changes).some(([key, value]) => ['x', 'y', 'u', 'v', 'scale', 'rotation', 'tilt'].includes(key) && !Number.isFinite(value))) {
        placementStatus('Enter a valid number. Your piece is unchanged.');
        renderInspector(state, false);
        return;
      }
      let next = { ...piece, ...changes };
      const affectsPlacement = Object.keys(changes).some(key => key !== 'tint');
      if (affectsPlacement) {
        const options = { exceptId: piece.id, nearby: true, options: menu.decorations };
        const result = relocate ? placement.find(state, next, options) : placement.validate(state, next, options);
        if (!result.piece) {
          placementStatus(placement.explain(result.reason));
          render();
          return;
        }
        next = result.piece;
      }
      setState({ ...state, decorations: state.decorations.map(item => item === piece ? next : item) });
      placementStatus('');
    }
    function interactionMessage(reason) {
      return ['surface', 'occupied', 'unsupported'].includes(reason) ? placement.explain(reason)
        : 'Enter a valid value. The original design is kept until you finish the edit.';
    }
    function previewControl(element, key, numeric) {
      const active = context.getInteraction();
      const selected = controlInteraction && active?.token === controlInteraction.token
        ? controlInteraction.id : getState().selectedId;
      if (!selected) return { ok: false, reason: 'expired' };
      if (controlInteraction && (controlInteraction.element !== element || controlInteraction.id !== selected ||
        context.getInteraction()?.token !== controlInteraction.token)) {
        context.cancelInteraction(controlInteraction.token, 'control-changed');
        controlInteraction = null;
      }
      if (!controlInteraction) {
        const token = context.beginInteraction({ ids: [selected], label: 'Change decoration ' + key });
        if (!token) return { ok: false, reason: 'busy' };
        controlInteraction = { token, element, id: selected, key, numeric };
      }
      const value = numeric ? (element.value.trim() === '' ? NaN : Number(element.value)) : element.value;
      const result = context.previewInteraction(controlInteraction.token, [{ id: selected, [key]: value }]);
      placementStatus(result.ok ? '' : interactionMessage(result.reason));
      return result;
    }
    function finishControl(element) {
      if (!controlInteraction || controlInteraction.element !== element) return false;
      const current = controlInteraction;
      if (context.getInteraction()?.token !== current.token) { controlInteraction = null; return true; }
      const result = previewControl(element, current.key, current.numeric);
      controlInteraction = null;
      const committed = result.ok && context.commitInteraction(current.token);
      if (!committed?.ok) context.cancelInteraction(current.token, 'invalid-input');
      return true;
    }
    function cancelControl(element) {
      if (!controlInteraction || controlInteraction.element !== element) return;
      const { token } = controlInteraction;
      cancelledControls.add(element);
      controlInteraction = null;
      context.cancelInteraction(token, 'cancelled-input');
      placementStatus('Edit cancelled.');
    }
    for (const [control, key, numeric, continuous] of [
      ['surface', 'surface'], ['tint', 'tint', false, true], ['scale', 'scale', true],
      ['rotation', 'rotation', true, true], ['tilt', 'tilt', true, true]
    ]) {
      const id = 'cake-flower-' + control;
      if (continuous) {
        listen(id, 'input', event => { cancelledControls.delete(event.target); previewControl(event.target, key, numeric); });
        listen(id, 'blur', event => finishControl(event.target));
        listen(id, 'pointercancel', event => cancelControl(event.target));
        listen(id, 'lostpointercapture', event => cancelControl(event.target));
        listen(id, 'keydown', event => {
          if (event.key === 'Escape' && context.getInteraction()) {
            cancelControl(event.target); event.preventDefault();
          }
        });
      }
      listen(id, 'change', event => {
        if (continuous && cancelledControls.has(event.target)) { cancelledControls.delete(event.target); return; }
        if (continuous && finishControl(event.target)) return;
        editDecoration({ [key]: numeric ? (event.target.value.trim() === '' ? NaN : Number(event.target.value)) : event.target.value }, key === 'surface');
      });
    }
    document.addEventListener('builder:interaction', event => {
      if (event.detail?.phase === 'cancel' && event.detail.token === controlInteraction?.token) {
        cancelledControls.add(controlInteraction.element);
        controlInteraction = null;
      }
    });
    listen('cake-flower-variant', 'change', event => editDecoration({ variant: event.target.value }));
    listen('cake-flower-reset-tint', 'click', () => editDecoration({ tint: null }));
    listen('cake-decoration-retry', 'click', () => renderer?.retryDecorationAssets());
    function showAssetStatus(status) {
      const live = $('cake-decoration-assets-status');
      if (!live || !status)
        return;
      const { loading, failed } = status;
      const filePreview = global.location?.protocol === 'file:';
      live.textContent = [loading.length ? 'Loading ' + loading.join(', ') + '…' : '',
        failed.length ? (filePreview ? 'Open the site through a local web server to preview the decorations.'
          : 'Preview unavailable for ' + failed.join(', ') + '. Your pieces are still in the design.') : '']
        .filter(Boolean).join(' ');
      $('cake-decoration-retry').hidden = failed.length === 0 || filePreview;
    }
    for (const [id, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
      listen('cake-decoration-' + id, 'click', () => {
        const state = getState();
        const selected = state.decorations.find(piece => piece.id === state.selectedId);
        if (!selected)
          return;
        const position = selected.surface === 'side'
          ? { u: selected.u + dx / 32, v: selected.v - dy * .08 }
          : renderer?.moveDecoration
            ? renderer.moveDecoration(selected.x, selected.y, dx, dy, selected.tier)
            : { x: selected.x + dx * 5, y: selected.y + dy * 5 };
        if (!position) {
          placementStatus('Turn the cake so you can see the top of the selected tier before positioning a piece.');
          return;
        }
        editDecoration(position);
      });
    }
    listen('cake-decoration-remove', 'click', () => { const s = getState(); setState({ ...s, decorations: s.decorations.filter(d => d.id !== s.selectedId), selectedId: null }); placementStatus('Piece removed.'); });
    function finishText(element) {
      if (textInteraction?.element !== element) return;
      const { token } = textInteraction;
      textInteraction = null;
      if (!context.previewTextInteraction(token, element.value).ok || !context.commitInteraction(token).ok)
        context.cancelInteraction(token, 'invalid-text');
    }
    for (const field of ['message', 'notes']) {
      const id = 'cake-' + field;
      listen(id, 'focus', event => {
        const token = context.beginInteraction({ field });
        if (token) textInteraction = { token, element: event.target };
      });
      listen(id, 'input', event => {
        // Real focused typing is one draft. Legacy synthetic/programmatic input
        // without a focus lifecycle remains an immediate public setState action.
        if (!textInteraction && document.activeElement === event.target) {
          const token = context.beginInteraction({ field });
          if (token) textInteraction = { token, element: event.target };
        }
        if (textInteraction?.element === event.target)
          context.previewTextInteraction(textInteraction.token, event.target.value);
        else setState({ ...getState(), [field]: event.target.value });
      });
      listen(id, 'change', event => finishText(event.target));
      listen(id, 'blur', event => finishText(event.target));
      listen(id, 'keydown', event => {
        if (event.key === 'Escape' && textInteraction?.element === event.target) {
          const { token } = textInteraction; textInteraction = null;
          context.cancelInteraction(token, 'cancelled-text'); event.preventDefault();
        }
      });
    }
    document.addEventListener('builder:interaction', event => {
      if (event.detail?.token === textInteraction?.token && event.detail.phase !== 'begin') textInteraction = null;
    });
    listen('cake-message-style', 'change', e => setState({ ...getState(), messageStyle: e.target.value }));
    listen('cake-share', 'click', () => {
      try {
        if (global.BuilderPersistence) {
          global.BuilderPersistence.showShare(global.Builder);
          return;
        }
      } catch (error) {
        $('cake-share-link').value = '';
        $('cake-share-result').hidden = true;
        const fallback = $('cake-share-json');
        if (fallback) fallback.hidden = true;
        say(error.message);
        return;
      }
      const url = new URL(global.location.href);
      url.hash = encode(getState());
      $('cake-share-link').value = url.href;
      $('cake-share-result').hidden = false;
      $('cake-share-link').focus();
      $('cake-share-link').select();
      say(url.protocol === 'file:' ? 'Link ready below. To share it with another device, use the hosted website.' : 'Link ready below. Copy it to share your design; notes are excluded.');
    });
    const loadHash = () => {
      if (!global.location.hash.startsWith('#design='))
        return;
      try {
        if (global.BuilderPersistence) {
          global.BuilderPersistence.applyHash(global.Builder, global.location.hash);
          say('Shared design loaded. Notes are excluded.');
          return;
        }
        const shared = decode(global.location.hash);
        if (shared) {
          setState(shared);
          say('Shared design loaded. Notes are excluded.');
        }
      }
      catch (_) {
        say('This design link could not be loaded. Your current design is unchanged.');
      }
    };
    global.addEventListener('hashchange', loadHash);
    listen('cake-preset', 'change', e => {
      if (!e.target.value)
        return;
      const s = getState(), colors = Array.isArray(data.colors) ? data.colors : [];
      const color = id => hex(colors.find(o => o.name === id)?.hex) || s.color;
      const next = { ...s, decorations: [], selectedId: null, message: '', notes: '', tierColors: [null, null, null] };
      if (e.target.value === 'celebration')
        Object.assign(next, { tiers: 2, color: color('Cream'), message: 'Celebrate', messageStyle: 'topper' });
      else
        Object.assign(next, { tiers: 1, messageStyle: 'plaque' });
      setState(next);
      e.target.value = '';
      say('Starter applied. Your view is unchanged.');
    });
    async function capture(size = 240, options = {}, allowStatic = false) {
      if (context.getInteraction()) throw Error('Finish or cancel the current edit before taking a snapshot.');
      if (!renderer || renderer.contextLost) {
        if (allowStatic) {
          const state = getState();
          return 'images/cake-bases/preview-' + state.shape + '-' + (state.heightProfile === 'tall' ? 'tall' : state.tiers) + '.png';
        }
        throw Error('Snapshots need the live 3D preview.');
      }
      try {
        await renderer.ready;
        await document.fonts?.ready;
        const design = getState(), revision = context.getRevision();
        await renderer.update(design);
        await renderer.waitForDecorationAssets?.(design.decorations);
        if (context.getRevision() !== revision || context.getInteraction())
          throw Error('Your design changed. Try again.');
        return renderer.snapshot(size, options);
      }
      catch (error) {
        if (!allowStatic)
          throw error;
        const state = getState();
        return 'images/cake-bases/preview-' + state.shape + '-' + (state.heightProfile === 'tall' ? 'tall' : state.tiers) + '.png';
      }
    }
    listen('cake-snapshot', 'click', async () => {
      const control = $('cake-snapshot');
      if (control.disabled)
        return;
      control.disabled = true;
      control.setAttribute('aria-busy', 'true');
      try {
        say('Preparing your design sheet…');
        if (global.BuilderDelivery) {
          const result = await global.BuilderDelivery.exportSheet(global.Builder);
          global.BuilderDelivery.downloadSheet(result);
          say('Design sheet ready. Open the HTML file to save its PNG or editable JSON. The sheet includes private notes.');
          return;
        }
        const state = getState(), revision = context.getRevision();
        const specifications = reviewRows.map(([label, lines]) => [label, [...lines]]);
        const prices = context.getPriceBreakdown?.() || [];
        const total = context.getPrice();
        const pricing = context.getPriceInfo?.();
        const image = await capture(1200, { highResolution: true });
        if (context.getRevision() !== revision || context.getInteraction())
          throw Error('Your design changed. Please download it again.');
        const url = global.CakeDesignSheet
          ? await global.CakeDesignSheet.create(image, { state, specifications, prices, total, pricing }) : image;
        if (context.getRevision() !== revision || context.getInteraction())
          throw Error('Your design changed. Please download it again.');
        const link = document.createElement('a');
        link.href = url;
        link.download = 'crazy-cake-lady-design-sheet.png';
        document.body?.appendChild(link);
        link.click();
        link.remove?.();
        say('Design sheet ready to download. Notes are included.');
      }
      catch (error) {
        say(error.message);
      }
      finally {
        control.disabled = false;
        control.setAttribute('aria-busy', 'false');
      }
    });
    listen('cake-add-cart', 'click', async () => {
      if (addingToCart)
        return;
      const cart = global.CartStore;
      if (typeof cart?.addDesign !== 'function') {
        say('Ordering is not available in this preview. Your design stays here.');
        return;
      }
      addingToCart = true;
      renderCartAction();
      say('Preparing your design…');
      try {
        if (global.BuilderDelivery) {
          const saved = await global.BuilderDelivery.addToCart(global.Builder);
          say(saved.previewKind === 'reference'
            ? 'Exact design saved to the cart with a static reference image. You can reopen it from the cart.'
            : 'Design added to the cart. You can reopen a copy or prepare your inquiry there.');
          $('cake-cart-link').hidden = false;
          return;
        }
        // Capture a stable design/price pair before awaiting; thumbnail is optional metadata.
        const state = getState(), price = context.getPrice(), revision = context.getRevision();
        const image = await capture(240, {}, true);
        if (context.getRevision() !== revision || context.getInteraction())
          throw Error('Your design changed. Please add it again.');
        say('Adding your design…');
        const details = reviewRows.map(([label, lines]) => label + ': ' + lines.join('; '));
        if (state.notes)
          details.push('Notes: ' + state.notes);
        if (!image.startsWith('data:'))
          details.push('Preview: static blush illustration; the specification records your selected colors.');
        const pricing = context.getPriceInfo?.();
        if(pricing)details.push('Price basis: '+(pricing.guideDate?pricing.guideDate+' · ':'')+pricing.note);
        const saved = await cart.addDesign(state, price, { image, details: details.join(' · '), pricing, silent: true });
        if (saved === false)
          throw Error('Your design could not be saved to the cart. Free some browser storage and try again.');
        say('Design added to cart.');
        $('cake-cart-link').hidden = false;
      }
      catch (error) {
        say(error.message || 'The design could not be added. Please try again.');
      }
      finally {
        addingToCart = false;
        renderCartAction();
      }
    });
    function positionHandles() {
      for (const [id, b] of handles) {
        const d = piecesById.get(id);
        const selected = id === lastState?.selectedId;
        if (direct && !selected) { b.hidden = true; continue; }
        const p = d && (renderer?.projectDecoration ? renderer.projectDecoration(d, { selectedHandle: selected })
          : renderer?.projectTop(d.x, d.y, d.id, d.tier));
        b.hidden = !p?.visible;
        if (p) {
          b.style.left = p.x + 'px';
          b.style.top = p.y + 'px';
        }
      }
    }
    function renderSlice(state) {
      const canvas = $('cake-filling-slice');
      if (!canvas)
        return;
      const filling = (Array.isArray(data.fillings) ? data.fillings : []).find(o => o.id === state.filling);
      const ctx = canvas.getContext('2d');
      if (!ctx)
        return;
      const sponge=catalog?.flavors.find(item=>item.id===state.flavor);
      const ganache=catalog?.ganaches.find(item=>item.id===state.ganache);
      const coating=state.tierColors?.[0] || state.color;
      ctx.clearRect(0,0,640,300);
      ctx.fillStyle=hex(coating)||'#F6E1DC';ctx.fillRect(24,24,240,240);
      ctx.fillStyle=state.ganache==='chocolate'?'#654330':'#EAD9B8';ctx.fillRect(32,32,224,224);
      ctx.fillStyle=sponge?.sliceColor || '#E8C99E';ctx.fillRect(40,40,208,208);
      ctx.fillStyle=hex(filling?.sliceColor)||catalog?.fillingIllustrations[state.filling]||'#B9957B';
      ctx.fillRect(40,104,208,14);ctx.fillRect(40,177,208,14);
      ctx.fillStyle='#3B2418';ctx.font='18px Inter, Arial, sans-serif';
      const labels=[['Coating',state.coating?catalog?.coating.name:'Not specified'],['Ganache',ganache?.name || 'Not specified'],
        ['Sponge',sponge?.name || 'Not specified'],['Filling',filling?.name || 'Not selected']];
      labels.forEach(([label,name],index)=>{ctx.fillText?.(label,300,54+index*54);ctx.fillText?.(name,300,77+index*54);});
      $('cake-slice-caption').textContent=(filling?.name || 'Selected filling')+' · Illustrative layers: '+(sponge?.name || 'Selected')+' sponge; '+(ganache?.name || 'selected')+' ganache.';
    }
    // Use the Builder's validated menu names; keep the review out of the state.
    function renderReview(state) {
      const gallery = global.GalleryCakes?.get(state.inspiredBy?.id);
      const name = (options, id, fallback) => options?.find(option => option.id === id)?.name
        || fallback || id.replace(/[-_]/g, ' ').replace(/^./, letter => letter.toUpperCase());
      const colorName = value => menu.colors?.find(option => option.hex === hex(value))?.name
        || 'Custom ' + hex(value);
      const colors = Array.from({ length: state.tiers }, (_, i) => state.tierColors[i] || state.color);
      const sameColor = new Set(colors.map(hex)).size === 1;
      const colorLines = sameColor ? [colorName(colors[0])] : colors.map((value, i) => {
        const tier = i === 0 ? 'Bottom' : i === state.tiers - 1 ? 'Top' : state.tiers === 3 ? 'Middle' : 'Tier ' + (i + 1);
        return tier + ': ' + colorName(value);
      });
      const pieces = new Map();
      state.decorations.forEach(piece => {
        const name = decorationName(piece);
        const where = catalog ? ' · ' + (piece.tier ? 'Tier ' + piece.tier : 'Top tier') : '';
        const settings = [
          piece.surface === 'side' ? 'side' : '', piece.tint ? 'color ' + piece.tint : '',
          piece.scale && piece.scale !== 1 ? Math.round(piece.scale * 100) + '% size' : '',
          piece.rotation ? piece.rotation + '° turn' : '', piece.tilt ? piece.tilt + '° tilt' : ''
        ].filter(Boolean);
        const key = JSON.stringify([name, where + (settings.length ? ' · ' + settings.join(', ') : '')]);
        pieces.set(key, (pieces.get(key) || 0) + 1);
      });
      const decorationLines = [...pieces].map(([key, count]) => {
        const [name, details] = JSON.parse(key);
        return name + ' × ' + count + details;
      });
      const rows = [
        ['Cake', [(gallery?.shapeLabel || name(menu.shapes, state.shape)) + ' · ' + state.tiers
          + (state.tiers === 1 ? ' tier' : ' tiers') + ' · ' + name(menu.weights, state.weight)]],
        ['Inside', ['Filling: ' + name(menu.fillings, state.filling, 'Not selected')]],
        ['Finish', gallery ? [gallery.title] : [name(menu.frostings, state.frosting) + ' · ' + colorLines[0], ...colorLines.slice(1)]],
        ['Decorations', decorationLines.length ? decorationLines : ['None']],
        ['Message', state.message ? ['“' + state.message + '”',
          state.messageStyle === 'topper' ? 'Standing topper' : state.messageStyle === 'piped' ? 'Icing lettering' : 'Plaque'] : ['None']]
      ];
      if (catalog) {
        if (state.heightProfile === 'tall') rows[0][1].push('Tall profile');
        if (state.tiers > 1) rows[0][1].push(state.edibility === 'all-edible' ? 'All tiers edible'
          : state.edibility === 'bottom-only' ? 'Bottom tier edible · display tiers above' : 'Edible tiers unspecified');
        rows[1][1].unshift('Sponge: ' + (catalog.flavors.find(item => item.id === state.flavor)?.name || 'Not specified'));
        rows[1][1].push('Ganache: ' + (catalog.ganaches.find(item => item.id === state.ganache)?.name || 'Not specified'));
        rows[2][1].push('Coating: ' + (state.coating === catalog.coating.id ? catalog.coating.name : 'Not specified'));
      }
      if (catalog && state.message) rows[4][1].push([
        catalog.lettering.find(item => item.id === state.messageLettering)?.name || 'Classic serif',
        catalog.messageColors.find(item => item.id === state.messageColor)?.name || 'Auto'
      ].join(' · '));
      const key = JSON.stringify(rows);
      reviewRows = rows;
      if (key === reviewKey)
        return;
      reviewKey = key;
      const review = $('cake-design-review');
      review.replaceChildren();
      rows.forEach(([label, values]) => {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        term.textContent = label;
        const description = document.createElement('dd');
        values.forEach(value => {
          const line = document.createElement('span');
          line.textContent = value;
          description.appendChild(line);
        });
        row.append(term, description);
        review.appendChild(row);
      });
    }
    function renderEstimate() {
      const list = $('cake-price-breakdown');
      if (!list || !context.getPriceBreakdown)
        return;
      list.replaceChildren();
      const money = amount => amount === null ? 'Custom quote'
        : amount === 0 ? 'Included' : '₱' + amount.toLocaleString('en-PH');
      for (const item of context.getPriceBreakdown()) {
        const row = document.createElement('div');
        const name = document.createElement('dt');
        name.textContent = item.label + (item.quantity > 1 ? ' × ' + item.quantity : '');
        const price = document.createElement('dd');
        price.textContent = money(item.amount);
        row.append(name, price);
        list.appendChild(row);
      }
      const info = context.getPriceInfo?.();
      const subtotal = $('cake-estimate-subtotal');
      if (subtotal) subtotal.textContent = info?.kind === 'inquiry' && info.knownSubtotal > 0
        ? 'Priced items so far: ' + money(info.knownSubtotal) + '.' : '';
    }
    function decorationName(piece) {
      const definition = assetCatalog?.get(piece.type);
      return definition ? assetCatalog.describe(definition, piece.variant)
        : menu.decorations.find(choice => choice.type === piece.type)?.name || piece.type;
    }
    function setAttribute(element, name, value) {
      value = String(value);
      if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    }
    function syncInput(element, value, preview) {
      if (!(preview && context.getInteraction() && document.activeElement === element) && element.value !== value)
        element.value = value;
    }
    function renderDecorationList(s, changes) {
      const order = s.decorations.map(piece => piece.id);
      const reordered = !listOrder || order.length !== listOrder.length || order.some((id, i) => listOrder[i] !== id);
      const affected = new Set(changes?.decorationIds || order);
      const numbers = new Map();
      for (const d of s.decorations) {
        const number = (numbers.get(d.type) || 0) + 1;
        numbers.set(d.type, number);
        let row = rowsById.get(d.id);
        const created = !row;
        if (!row) {
          const id = d.id;
          const select = () => context.selectDecoration(id);
          const control = button('', select), handle = button('', select);
          control.setAttribute('data-decoration-id', id);
          handle.className = 'cake-builder__handle';
          handle.setAttribute('data-decoration-id', id);
          row = { control, handle };
          rowsById.set(id, row); handles.set(id, handle);
        }
        if (created || reordered || changes?.structural || affected.has(d.id)) {
          const name = decorationName(d), label = name + ' ' + number;
          if (row.control.textContent !== label) row.control.textContent = label;
          setAttribute(row.control, 'aria-label', label + ', ' + (d.tier ? 'tier ' + d.tier + ', ' : 'top tier, ')
            + (d.surface === 'side' ? 'side' : Math.round(d.x) + '% across, ' + Math.round(d.y) + '% from the back'));
          setAttribute(row.handle, 'aria-label', direct ? 'Position handle for ' + name + '. Drag or use the decoration controls.' : 'Select ' + name);
        }
        setAttribute(row.control, 'aria-pressed', d.id === s.selectedId);
        setAttribute(row.handle, 'aria-pressed', d.id === s.selectedId);
      }
      for (const id of rowsById.keys()) if (!piecesById.has(id)) { rowsById.delete(id); handles.delete(id); }
      if (reordered) {
        const active = document.activeElement;
        const focused = active?.getAttribute('data-decoration-id');
        if (!emptyList) { emptyList = document.createElement('p'); emptyList.className = 'hint'; emptyList.textContent = 'No decorations yet.'; }
        $('cake-decoration-list').replaceChildren(...(order.length ? order.map(id => rowsById.get(id).control) : [emptyList]));
        $('cake-decoration-handles').replaceChildren(...order.map(id => handles.get(id)));
        if (focused && rowsById.has(focused)) active.focus({ preventScroll: true });
        listOrder = order;
      }
    }
    function renderGeneralControls(s) {
      if (catalog) {
        for (const [id, key] of [['cake-height-profile', 'heightProfile'], ['cake-edibility', 'edibility'],
        ['cake-flavor', 'flavor'], ['cake-ganache', 'ganache'], ['cake-coating', 'coating']]) {
          if ($(id))
            $(id).value = s[key];
        }
        const profile = $('cake-height-profile');
        if (profile)
          for (const child of profile.children)
            if (child.value === 'tall')
              child.disabled = s.tiers !== 1;
      }
      for (const group of choiceGroups) for(const choice of group.choices) choice.control.setAttribute('aria-pressed',String(s[group.key]===choice.value));

      if($('cake-coating-spec'))$('cake-coating-spec').textContent=s.coating===catalog.coating.id?catalog.coating.name:'Not specified in this saved design';
      for(const [id,key] of [['cake-message-lettering','messageLettering'],['cake-message-color','messageColor']])if($(id))$(id).value=s[key];
      if($('cake-colors-reset'))$('cake-colors-reset').disabled=!s.tierColors.some(Boolean);
      if($('cake-tier-color-summary')) {
        const colors=Array.from({length:s.tiers},(_,i)=>s.tierColors[i]||s.color);
        const colorName=color=>menu.colors.find(item=>item.hex===hex(color))?.name || (hex(color)==='#465562'?'Porcelain blue '+hex(color):hex(color));
        $('cake-tier-color-summary').textContent=colors.map((color,i)=>'Tier '+(i+1)+': '+colorName(color)).join(' · ');
      }
      $('cake-frosting').value = s.frosting;
      if (tierCount !== s.tiers) {
        tierCount = s.tiers;
        $('cake-color-target').replaceChildren();
        option($('cake-color-target'), 'all', 'Whole cake');
        for (let i = 0; i < s.tiers; i++)
          option($('cake-color-target'), String(i), 'Tier ' + (i + 1) + (i === 0 ? ' (bottom)' : i === s.tiers - 1 ? ' (top)' : ''));
        if (Number(target) >= s.tiers)
          target = 'all';
        $('cake-color-target').value = target;
        for (const tierControl of [$('cake-decoration-tier'), $('cake-decoration-selected-tier')].filter(Boolean)) {
          tierControl.replaceChildren();
          option(tierControl, 'top', 'Top tier');
          for (let i = 1; i <= s.tiers; i++)
            option(tierControl, String(i), 'Tier ' + i + (i === 1 ? ' · bottom' : ''));
        }
        if (addTier !== 'top' && Number(addTier) > s.tiers)
          addTier = 'top';
        if ($('cake-decoration-tier'))
          $('cake-decoration-tier').value = addTier;
      }
      $('cake-tier-reset').hidden = target === 'all' || !s.tierColors[Number(target)];
      for (const [color, swatch] of swatches)
        swatch.setAttribute('aria-pressed', String(!hasMixedColors() && color === selectedColor()));
      for (const [id, key] of [['cake-message', 'message'], ['cake-message-style', 'messageStyle'], ['cake-notes', 'notes']])
        if ($(id).value !== s[key])
          $(id).value = s[key];
      $('cake-message-count').textContent = s.message.length + ' / 30';
      $('cake-notes-count').textContent = s.notes.length + ' / 300';
    }
    function renderInspector(s, preview) {
      if ($('cake-decoration-count'))
        $('cake-decoration-count').textContent = s.decorations.length + ' / ' + maxDecorations;
      const selected = s.decorations.find(d => d.id === s.selectedId);
      if (selected) {
        const value = selected.tier ? String(selected.tier) : 'top';
        const control = $('cake-decoration-selected-tier') || $('cake-decoration-tier');
        if (control) control.value = value;
      }
      $('cake-decoration-position').hidden = !selected;
      if ($('cake-flower-controls')) {
        const definition = selected && assetCatalog?.get(selected.type);
        $('cake-flower-controls').hidden = !definition;
        if (definition) {
          const variant = assetCatalog.variant(definition, selected.variant);
          const surface = $('cake-flower-surface');
          const sides = variant.placement.surfaces.includes('side');
          surface.value = selected.surface;
          surface.parentElement.hidden = !sides;
          const variations = $('cake-flower-variant');
          if (variations && variations.dataset.family !== definition.id) {
            variations.replaceChildren();
            for (const item of Object.values(definition.variants))
              option(variations, item.id, item.name || item.id);
            variations.dataset.family = definition.id;
          }
          if (variations) {
            variations.value = variant.id;
            variations.parentElement.hidden = variations.options.length < 2;
          }
          const tint = $('cake-flower-tint');
          const resetTint = $('cake-flower-reset-tint');
          tint.parentElement.hidden = resetTint.hidden = !variant.tintMaterial;
          if (variant.tintMaterial)
            syncInput(tint, selected.tint || global.CakeDecorationAssets.tintHex(variant), preview);
          resetTint.disabled = !selected.tint;
          const scale = $('cake-flower-scale');
          const [min, max] = variant.placement.suggestedScaleRange;
          const values = [...new Set([min, .8, 1, 1.15, max, selected.scale])].filter(value => value >= min && value <= max).sort((a, b) => a - b);
          const scaleKey = values.join(',');
          if (scale.getAttribute('data-values') !== scaleKey) {
            scale.replaceChildren();
            for (const value of values) option(scale, String(value), Math.round(value * 100) + '%');
            scale.setAttribute('data-values', scaleKey);
          }
          scale.value = String(selected.scale);
          syncInput($('cake-flower-rotation'), String(selected.rotation), preview);
          $('cake-flower-tilt').parentElement.hidden = !variant.placement.suggestedTiltDegrees;
          $('cake-flower-tilt').min = -variant.placement.suggestedTiltDegrees;
          $('cake-flower-tilt').max = variant.placement.suggestedTiltDegrees;
          syncInput($('cake-flower-tilt'), String(selected.tilt), preview);
        }
        const side = selected?.surface === 'side';
        $('cake-decoration-move-help').textContent = side
          ? 'Move up, down or around the tier.' : 'Directions follow the preview. Turn the cake to see the selected tier.';
        for (const [id, label] of [['left', 'Left'], ['right', 'Right'], ['up', 'Up'], ['down', 'Down']]) {
          const around = side && (id === 'left' || id === 'right');
          $('cake-decoration-' + id).textContent = around ? 'Around ' + id : label;
          $('cake-decoration-' + id).setAttribute('aria-label', around ? 'Move around the tier ' + id : 'Move decoration ' + id);
        }
      }
      const selectedNumber = selected ? s.decorations.filter(piece => piece.type === selected.type)
        .findIndex(piece => piece.id === selected.id) + 1 : 0;
      $('cake-decoration-selected').textContent = selected ? decorationName(selected) + ' ' + selectedNumber : '';
    }
    function render(changes = null, s = context.getPresentationState(), { preview = false } = {}) {
      const changed = (...fields) => !changes || changes.fields.some(field => fields.includes(field));
      const decorationChange = changed('decorations', 'shape', 'tiers', 'heightProfile');
      if (!lastState || decorationChange) piecesById = new Map(s.decorations.map(piece => [piece.id, piece]));
      const selectionChange = !changes || changes.selectionChanged;
      if (!changes || changes.colorTarget || changes.fields.some(field => field !== 'decorations')) renderGeneralControls(s);
      if (decorationChange || selectionChange) renderDecorationList(s, changes);
      const inspectorChanged = !changes || selectionChange || changes.interactionClosed || changes.structural
        || changes.addedIds?.length || changes.removedIds?.length || changes.decorationIds?.includes(s.selectedId);
      if (inspectorChanged) renderInspector(s, preview);
      if (!preview) {
        if (!changes || changes.fields.some(field => field !== 'notes')) renderReview(s);
        if (!changes || changes.priceChanged) renderEstimate();
        if (!changes || changes.fields.length) renderCartAction();
        if (changed('filling', 'flavor', 'ganache', 'coating', 'color', 'tierColors')) renderSlice(s);
      }
      lastState = s;
      if (decorationChange || selectionChange || changed('weight', 'message', 'messageStyle')) positionHandles();
    }
    render();
    loadHash();
    return { render, chooseColor, selectedColor, hasMixedColors, positionHandles, showAssetStatus };
  }
  global.BuilderCustomization = { prepare, normalize, encode, decode, mount, dragSurface, createDirectManipulation };
})(window);
