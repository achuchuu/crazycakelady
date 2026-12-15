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
        thumbnail: asset.thumbnail, price: global.DecorationCatalog.variant(asset).included ? 0 : amount(suppliedDecorations.find(item =>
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
    let emptyTap = null, gesture = null, forwarding = false, frame = null, disposed = false;
    const listen = (node, type, fn, options) => {
      node.addEventListener(type, fn, options); listeners.push([node, type, fn, options]);
    };
    const say = text => feedback(text);
    const describeDrop = reason => {
      gesture.problem = reason;
      say(global.DecorationPlacement.explain(reason) + ' Release to restore the original position.');
    };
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
      context.describe?.();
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
      if (announce) say(previous.tool ? 'Edit cancelled.' : 'Move cancelled. The original position is restored.');
    }
    function invalid(reason) {
      gesture.valid = false;
      context.invalidateInteraction(gesture.token, reason);
      input.setAttribute('data-manipulation', 'invalid');
      describeDrop(reason === 'surface' ? 'outside' : reason);
    }
    function sample(event) {
      if (!gesture?.token) return;
      if (context.getInteraction()?.token !== gesture.token) { release(); return; }
      if (renderer.contextLost || !equal(gesture.layout, layout()) || !equal(gesture.view, pose())) {
        cancel('view-changed'); return;
      }
      const at = local(event), current = gesture;
      // Handle travel may extend outside the viewport under capture. The
      // attachment stays fixed. Only a move needs a new on-cake ray hit.
      if (at && current.adjust) {
        const patch=current.adjust(at);
        const result=context.previewInteraction(current.token,[{ id:current.id, ...patch }]);
        current.valid=result.ok;
        input.setAttribute('data-manipulation',result.ok ? current.tool : 'invalid');
        if (!result.ok) {
          current.problem=result.detail || result.reason;
          context.describe?.('Doesn’t fit');
          say(global.DecorationPlacement.explain(current.problem));
        } else {
          if (current.problem) { say(''); current.problem=null; }
          current.caption=current.tool==='resize' ? 'Size '+global.DecorationSizes.level({...current.piece,...patch})
            : (current.tool==='tilt' ? 'Tilt '+patch.tilt : 'Turn '+patch.rotation)+'°';
          context.describe?.(current.caption);
        }
        return;
      }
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
      if (!target) {
        invalid('surface'); return;
      }
      const patch = { id: current.id, ...target,
        tier: !current.piece.tier && target.tier === current.design.tiers ? null : target.tier };
      const result = context.previewInteraction(current.token, [patch]);
      current.valid = result.ok;
      input.setAttribute('data-manipulation', result.ok ? 'dragging' : 'invalid');
      if (result.ok) say('Moving on tier ' + target.tier + (target.surface === 'top' ? ' top' : ' side')
        + '. Release to place. Escape cancels.');
      else describeDrop(result.detail || result.reason);
    }
    function guardedSample(event) {
      try { sample(event); }
      catch (_) { cancel('preview-failed', false); say('The move could not be previewed. The original position is kept. Try again.'); }
    }
    const point = event => ({ pointerId: event.pointerId, pointerType: event.pointerType,
      clientX: event.clientX, clientY: event.clientY, isPrimary: event.isPrimary, button: 0, buttons: 1 });
    listen(input, 'pointerdown', event => {
      if (disposed || forwarding || event.button !== 0) return;
      if (context.canEdit?.() === false) {
        const at = local(event);
        if (at && context.getInteraction()?.mode==='proposal' && renderer.pickDecoration(at.x,at.y))
          say('Apply or cancel the arrangement before editing pieces.');
        return;
      }
      if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
      const tool = event.target.closest?.('[data-tool]')?.dataset.tool;
      if (!tool && event.target.closest?.('button, input, textarea, select, a, #cake-color-popover')) {
        if (gesture && gesture.pointerId!==event.pointerId) {
          cancel('second-pointer'); event.preventDefault(); event.stopPropagation();
        }
        return;
      }
      emptyTap = null;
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
      const hit = tool ? { id:selected } : renderer.pickDecoration(at.x,at.y);
      if (!hit?.id) {
        if (selected) emptyTap=point(event);
        return; // The renderer owns empty-space orbit.
      }
      const instance = renderer.getInstanceTransform(hit.id);
      const anchor = instance?.ready && renderer.projectPoint(Array.from(instance.point));
      if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) { context.selectDecoration(hit.id); return; }
      // Blurring an active text/number control finishes its normal edit lifecycle.
      input.focus({ preventScroll: true });
      if (context.getInteraction()) context.cancelInteraction(context.getInteraction().token, 'pointer-selection');
      context.selectDecoration(hit.id);
      const design = context.getCommittedState(), piece = design.decorations.find(p => p.id === hit.id);
      if (!piece) return;
      const box=tool && renderer.projectDecoration(piece,{selectedHandle:true})?.outline;
      if (tool && !box) return;
      const adjust=tool && global.BuilderCanvas.begin(tool,piece,at,anchor,box,event.pointerType==='touch');
      gesture = { tool, adjust, pointerId: event.pointerId, pointerType: event.pointerType, id: piece.id, piece, design,
        start: point(event), latest: point(event), offset: { x: at.x-anchor.x, y: at.y-anchor.y },
        layout: layout(), view: pose(), token: null, valid: true, cursor: input.style.cursor,
        cameraEnabled: renderer.cameraInteractionEnabled !== false };
      renderer.setCameraInteractionEnabled(false);
      try { input.setPointerCapture(event.pointerId); }
      catch (_) { cancel('capture-failed'); return; }
      input.setAttribute('data-manipulation', 'selected');
      input.style.cursor = 'grab';
      event.preventDefault();
    }, true);
    listen(input, 'pointermove', event => {
      if (emptyTap && Math.hypot(event.clientX-emptyTap.clientX,event.clientY-emptyTap.clientY)>4) emptyTap=null;
      if (pointers.has(event.pointerId)) pointers.set(event.pointerId, point(event));
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      if (event.pointerType !== 'touch' && event.buttons === 0) { cancel('buttons-released'); return; }
      const current = gesture;
      current.latest = point(event);
      if (!current.token) {
        const distance = Math.hypot(event.clientX-current.start.clientX, event.clientY-current.start.clientY);
        if (distance < (current.pointerType === 'touch' ? 9 : 5)) return;
        current.token = context.beginInteraction({ ids: [current.id], label: ({resize:'Resize',rotate:'Rotate',tilt:'Tilt'}[current.tool] || 'Move')+' decoration', previewMode: 'transform' });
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
      if (emptyTap?.pointerId===event.pointerId) {
        if (Math.hypot(event.clientX-emptyTap.clientX,event.clientY-emptyTap.clientY)<=4)
          context.selectDecoration(null);
        emptyTap=null;
      }
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      cancelFrame();
      // Do not trust the last animation frame: the final drop may be invalid.
      if (gesture.token) guardedSample(event);
      const previous = release();
      if (!previous?.token) return;
      try {
        const result = previous.valid && context.commitInteraction(previous.token);
        if (!result?.ok) {
          context.cancelInteraction(previous.token, 'invalid-drop');
          const reason=global.DecorationPlacement.explain(previous.problem || result?.reason);
          say(previous.tool==='resize' ? 'That size does not fit. '+reason :
            reason + (previous.tool ? ' Edit cancelled.' : ' The original position is restored.'));
        } else if (previous.tool) {
          const success={rotate:'Decoration turned.', tilt:'Decoration tilted.', resize:previous.caption};
          say(result.changed ? success[previous.tool] : '');
        }
        else say(result.changed ? 'Decoration moved. Undo restores its previous position.' : 'Position unchanged.');
      } catch (_) {
        context.cancelInteraction(previous.token, 'commit-failed');
        say('The move could not be saved. The original position is kept. Try again.');
      }
    }, true);
    for (const type of ['pointercancel', 'lostpointercapture']) listen(input, type, event => {
      pointers.delete(event.pointerId);
      emptyTap=null;
      if (gesture?.pointerId === event.pointerId) cancel(type);
    }, true);
    listen(input, 'keydown', event => {
      if (!gesture) return;
      // Workspace Undo/Redo already cancel a live transaction. Pre-cancelling
      // here would make Ctrl+Z also undo the preceding committed design action.
      if (gesture.token && (event.ctrlKey || event.metaKey) && !event.altKey
        && ['z', 'y'].includes(event.key.toLowerCase())) return;
      cancel('keyboard');
      if (['Escape','Delete','Backspace'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); }
    }, true);
    listen(document, 'builder:interaction', event => {
      if (gesture?.token === event.detail?.token && event.detail.phase !== 'begin') {
        release(); say('Move ended. The committed position is shown.');
      }
    });
    listen(document, 'builder:change', event => {
      if (gesture && (event.detail.designChanged || event.detail.changes?.selectionChanged)) release();
    });
    const interrupt = () => { emptyTap=null; cancel('interrupted'); pointers.clear(); };
    listen(global, 'blur', interrupt);
    listen(global, 'resize', interrupt);
    // Catalog scrolling (including layout adjustments when a status clears)
    // cannot change the ray. Only cancel if the viewport itself moved.
    listen(global, 'scroll', () => {
      if (gesture && !equal(gesture.layout, layout())) interrupt();
    }, true);
    listen(document, 'focusin', event => {
      if (gesture && event.target!==input) interrupt();
    });
    listen(canvas, 'webglcontextlost', () => { interrupt(); context.hideOverlay?.(); }, true);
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
    return { cancel, dispose, interrupt };
  }

  function mount(context) {
    const { getState, setState, menu, renderer, refreshControls, data } = context;
    const $ = id => document.getElementById(id);
    if (!$('cake-frosting'))
      return null;
    const listen = (id, type, fn) => $(id)?.addEventListener(type, fn);
    const say = text => context.feedback(text);
    const placement = global.DecorationPlacement;
    const placementStatus = text => context.feedback(text,
      $('cake-decoration-placement-status') ? 'cake-decoration-placement-status' : 'cake-tools-status');
    const messageCheck = global.BuilderMessage?.mount(context, decorationName);
    let reviewing = false, decorating = false, cutaway = false;
    function setStep(index, panel) {
      direct?.interrupt();
      reviewing = index === 5;
      cutaway = index === 1;
      decorating = index === 3;
      const instructions = $('cake-preview-instructions-summary');
      if (instructions) instructions.textContent = reviewing
        ? 'Review mode. Drag to turn the cake or use arrow keys. Plus and minus zoom. Return to Decorate to move pieces.'
        : 'Drag to turn or move a decoration. Arrow keys turn the cake. Plus and minus zoom.';
      messageCheck?.moveTo(panel);
      if (reviewing) reviewLayout(getState());
      positionHandles();
    }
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
    const rowsById = new Map();
    let piecesById = new Map(), listOrder = null, emptyList = null, controlInteraction = null;
    const maxDecorations = context.getLimits().decorations;
    const cancelledControls = new WeakSet();
    let reviewRows = [];
    let addTier = 'auto';
    let textInteraction = null;
    const swatches = new Map();
    // View re-renders must not unlock a cart request that is still running.
    let addingToCart = false;
    const direct = createDirectManipulation({ ...context, canEdit: () => !reviewing && !cutaway && context.getInteraction()?.mode !== 'proposal',
      describe: text => overlay?.describe(text), hideOverlay: () => overlay?.position(null),
      input: $('cake-viewport'), canvas: $('cake-scene'), feedback: placementStatus });
    function renderCartAction() {
      const ready = typeof global.CartStore?.addDesign === 'function' && (!global.BuilderPersistence || typeof global.BuilderDelivery?.addToCart === 'function');
      $('cake-add-cart').disabled = !ready || addingToCart;
      $('cake-add-cart').setAttribute('aria-busy', String(addingToCart));
      $('cake-cart-help').textContent = ready ? '' : 'Inquiry unavailable. Save your design to try again later.';
    }
    const catalog = global.BuilderCatalog;
    menu.frostings.forEach(o => option($('cake-frosting'), o.id, o.name + ' — ' + priceNote(o.extra)));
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
        select.addEventListener('change', () => key === 'heightProfile'
          ? context.changeStructure({ heightProfile: select.value })
          : setState({ ...getState(), [key]: select.value }));
      }
      listen('cake-decoration-tier', 'change', event => {
        addTier = event.target.value;
        placementStatus('');
        if (!$('cake-decoration-selected-tier'))
          changeDecorationTier(event);
      });
      listen('cake-decoration-selected-tier', 'change', changeDecorationTier);
      if ($('cake-collection-colors')) {
        const palette = catalog.collectionPalette;
        const use = button(palette.name, () => {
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
      return amount > 0 ? '+₱' + amount.toLocaleString('en-PH') : '';
    }
    function visualChoices(id, selectId, items, key, kind) {
      const host = $(id), select = $(selectId);
      if (!host || !select) return;
      const choices = [];
      const sync = global.BuilderChoices?.group(host);
      for (const item of items) {
        const value = item.id;
        const action = () => setState({...getState(),[key]:value});
        const name = kind === 'finish' && catalog ? catalog.finishName(item.name) : item.name;
        const extra = kind === 'flavor' ? '' : priceNote(item.extra);
        let artwork;
        if (kind === 'finish') {
          const art = document.createElement('img');
          art.alt = ''; art.width = 320; art.height = 178; art.loading = 'lazy';
          art.setAttribute('data-finish', value); // builder-thumbnails owns the entire source and fallback chain.
          artwork = document.createElement('span');
          artwork.className = 'cake-studio__sample';
          artwork.appendChild(art);
        } else if (global.BuilderChoices) {
          artwork = global.BuilderChoices.flavor(kind, item);
        }
        const control = global.BuilderChoices
          ? global.BuilderChoices.card(host, value, name, action, artwork, extra) : button(name, action);
        control.className = 'cake-builder__choice';
        if (!global.BuilderChoices) host.appendChild(control);
        choices.push({ value, control });
      }
      if (choices.length) { select.hidden=true; choiceGroups.push({key,choices,sync}); }
    }
    visualChoices('cake-flavor-choices','cake-flavor',catalog?.flavors || [],'flavor','flavor');
    // Keep the two standard fillings together without reordering the source menu.
    const fillingCards = [...(menu.fillings || [])].sort((a, b) => a.extra - b.extra);
    visualChoices('cake-filling-choices','cake-filling-options',fillingCards,'filling','filling');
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
    function hasMixedColors(state = getState()) {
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
    function selectedColor(s = getState()) { return target === 'all' ? s.color : s.tierColors[Number(target)] || s.color; }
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
    const swatchGroup = global.BuilderChoices?.group($('cake-color-swatches'), 'Color', 'design-swatches');
    const assetCatalog = global.DecorationCatalog;
    const categoryHost = $('cake-decoration-categories');
    const palette = $('cake-decoration-palette');
    const categoryButtons = new Map(), quoteOnlyCategories = new Set(), cards = [];
    const categoryOf = piece => piece.category || (catalog?.decorationGroups[1]?.types.includes(piece.type) ? 'toppers' : 'accents');
    const variantPrice = variant => variant.included ? 0 : amount(Array.isArray(data.decorations)
      ? data.decorations.find(item => item?.type === variant.priceSource)?.price : null);
    function quoteOnly(piece) {
      const asset = assetCatalog.get(piece.type);
      return piece.price === null && (!asset || Object.values(asset.variants).every(item => variantPrice(item) === null));
    }
    function showCategory(id) {
      for (const [key, control] of categoryButtons)
        control.setAttribute('aria-pressed', String(id === key));
      for (const [category, card] of cards)
        card.hidden = category !== id;
      const requiresQuote = quoteOnlyCategories.has(id);
      if (requiresQuote) palette.setAttribute('data-quote-only', '');
      else palette.removeAttribute('data-quote-only');
    }
    if (categoryHost && assetCatalog) {
      for (const category of assetCatalog.categories.filter(group => menu.decorations.some(piece => categoryOf(piece) === group.id))) {
        if (menu.decorations.filter(piece => categoryOf(piece) === category.id).every(quoteOnly))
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
      const family = assetCatalog?.get(choice.type);
      const varying = family && new Set(Object.values(family.variants).map(variantPrice)).size > 1;
      const price = varying ? '' : priceNote(choice.price);
      const card = button(choice.name + (price ? ' · ' + price : ''), () => {
        if (!context.choosePiece?.(choice, card, addPiece)) addPiece();
      });
      card.setAttribute('data-family', choice.type);
      function addPiece(variant) {
        const state = getState();
        if (family?.category === 'foliage' && assetCatalog.foliageCount(state.decorations) >= assetCatalog.foliageLimit) {
          placementStatus('You can add up to ' + assetCatalog.foliageLimit + ' greenery pieces.');
          return;
        }
        if (state.decorations.length >= maxDecorations) {
          placementStatus(placement.limitMessage(maxDecorations));
          return;
        }
        const tier = Number(addTier) || undefined;
        let id;
        do { id = 'd-' + Date.now().toString(36) + '-' + (++serial); }
        while (state.decorations.some(piece => piece.id === id));
        const scale=global.DecorationSizes?.scale(choice.type,variant,context.sizeLevel?.());
        const input = { id, type: choice.type, ...(scale ? {scale} : {}), ...(variant ? { variant } : {}), ...(tier ? { tier } : {}) };
        if (family?.category === 'foliage') {
          // Stable variation for individual additions. Arrangements choose
          // their own rotations and keep exact recipe sizes.
          const seed = (state.decorations.length + 1) * 2.399963;
          const v = assetCatalog.variant(family,variant);
          input.rotation = (360 + Math.round(16*Math.sin(seed))) % 360;
          input.tilt = Math.round(v.placement.suggestedTiltDegrees*(1+Math.cos(seed))/2);
          const [min,max] = v.placement.suggestedScaleRange;
          input.scale = Math.min(max,Math.max(min,(scale || 1)*(1+.025*Math.sin(seed))));
        }
        const result = placement.suggest(state, input, menu.decorations, addTier === 'auto');
        if (!result.piece) {
          placementStatus(result.feedback);
          return;
        }
        try {
          setState({ ...state, decorations: [...state.decorations, result.piece], selectedId: id }, { tile: choice.type });
        } catch (error) {
          if (getState().decorations.some(d => d.id === id)) throw error;
          placementStatus('Couldn’t update the preview. Your cake is unchanged. Try again.');
          return;
        }
        const piece = result.piece;
        placementStatus(choice.name + ' added' + (piece.surface === 'side' ? ' to the side' : '') +
          (piece.tier ? ' on tier ' + piece.tier : '') + '.');
        return true;
      }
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
          if (family && quoteOnly(choice)) label.dataset.quoteOnly = '';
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
      const definition = assetCatalog?.get(next.type);
      const variant = definition && assetCatalog.variant(definition, next.variant);
      if (variant) {
        if (changes.variant && global.DecorationSizes) {
          const previous=global.DecorationSizes.level(piece);
          next.scale=global.DecorationSizes.scale(next.type,next.variant,previous) ?? piece.scale;
        }
        const { suggestedScaleRange: [min, max] } = variant.placement;
        const limit = variant.behavior.manualTiltDegrees;
        if (next.scale < min || next.scale > max || Math.abs(next.tilt) > limit || !Number.isInteger(next.tilt)
          || !Number.isInteger(next.rotation) || next.rotation < 0 || next.rotation > 359) {
          placementStatus(placement.explain('orientation'));
          renderInspector(state, false);
          return;
        }
      }
      const affectsPlacement = Object.keys(changes).some(key => key !== 'tint');
      if (affectsPlacement) {
        const options = { exceptId: piece.id, nearby: true, options: menu.decorations, allowCoverage: true };
        const result = relocate ? placement.find(state, next, options) : placement.validate(state, next, options);
        if (!result.piece) {
          placementStatus(placement.explain(result.detail || result.reason));
          render();
          return;
        }
        next = result.piece;
      }
      setState({ ...state, decorations: state.decorations.map(item => item === piece ? next : item) });
      placementStatus('Decoration updated.');
    }
    function interactionMessage(reason) {
      return ['surface', 'occupied', 'unsupported', 'geometry', 'outside', 'orientation', 'tier', 'collision', 'message'].includes(reason) ? placement.explain(reason)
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
      placementStatus(result.ok ? '' : interactionMessage(result.detail || result.reason));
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
      ['surface', 'surface'], ['tint', 'tint', false, true], ['custom-tint', 'tint', false, true],
      ['rotation', 'rotation', true, true], ['tilt', 'tilt', true, true]
    ]) {
      const id = control==='custom-tint' ? 'cake-custom-tint' : 'cake-flower-' + control;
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
      const text = [loading.length ? 'Loading ' + loading.join(', ') + '…' : '',
        failed.length ? (filePreview ? 'Open the site through a local web server to preview the decorations.'
          : 'Preview unavailable for ' + failed.join(', ') + '. Your pieces are still in the design.') : '']
        .filter(Boolean).join(' ');
      if (live.textContent !== text) live.textContent = text;
      $('cake-decoration-retry').hidden = failed.length === 0 || filePreview;
    }
    function moveOnWall(state, piece, dx, dy) {
      const surface = global.CakeGeometry.getStack(state.shape, state.heightProfile)[piece.tier || state.tiers];
      const point = (u, v) => renderer?.projectPoint?.(global.CakeGeometry.side(surface, u, v).position);
      const left = point(piece.u - .005, piece.v), right = point(piece.u + .005, piece.v);
      const top = point(piece.u, piece.v + .02), bottom = point(piece.u, piece.v - .02);
      const horizontal = left && right && right.x < left.x ? -1 : 1;
      const vertical = top && bottom && top.y > bottom.y ? 1 : -1;
      return { u: piece.u + dx * horizontal / 64, v: piece.v + dy * vertical * .05 };
    }
    // Only the distance preference is transient. Each button move still
    // goes through the existing surface, support, message and collision checks.
    let stride = 1;
    const distances = $('cake-move-distance');
    for (const choice of distances?.children || []) {
      choice.addEventListener('click', () => {
        stride = Number(choice.dataset.stride);
        for (const option of distances.children) setAttribute(option, 'aria-pressed', choice === option);
      });
    }
    for (const [id, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
      listen('cake-decoration-' + id, 'click', () => {
        const state = getState();
        const selected = state.decorations.find(piece => piece.id === state.selectedId);
        if (!selected)
          return;
        const position = selected.surface === 'side'
          ? moveOnWall(state, selected, dx * stride, dy * stride)
          : renderer?.moveDecoration
            ? renderer.moveDecoration(selected.x, selected.y, dx, dy, selected.tier)
            : { x: selected.x + dx * 5, y: selected.y + dy * 5 };
        if (!position) {
          placementStatus('Turn the cake so you can see the top of the selected tier before positioning a piece.');
          return;
        }
        if (stride !== 1 && selected.surface !== 'side') {
          position.x = selected.x + (position.x - selected.x) * stride;
          position.y = selected.y + (position.y - selected.y) * stride;
        }
        editDecoration(position);
      });
    }
    listen('cake-deselect', 'click', () => {
      context.selectDecoration(null);
      $('cake-editor')?.close();
    });
    function removeSelected() {
      const s=getState();
      if (!s.selectedId || reviewing || context.getInteraction()) return;
      setState({ ...s, decorations:s.decorations.filter(d=>d.id!==s.selectedId), selectedId:null });
      placementStatus('Piece removed. Undo to restore it.');
    }
    listen('cake-decoration-remove', 'click', removeSelected);
    // The textareas own unresolved text, even across step changes and renders.
    // Only the field names escape the editor. No raw draft goes into history.
    const drafts = new Set();
    const hasTextDraft = () => drafts.size > 0;
    function syncText(field, design) {
      const element = $('cake-' + field);
      if (!drafts.has(field) && textInteraction?.field !== field && element.value !== design[field])
        element.value = design[field];
      $('cake-' + field + '-count').textContent = element.value.length + (field === 'message' ? ' / 30' : ' / 300');
    }
    function draftFeedback(field, reason) {
      const id = 'cake-' + field, limit = field === 'message' ? 30 : 300;
      const error = $(id + '-error'), discard = $(id + '-discard');
      if (reason) {
        drafts.add(field);
        for (const result of [$('cake-share-result'), $('cake-share-json')]) if (result) result.hidden = true;
      } else drafts.delete(field);
      if (error) {
        const hint = reason === 'too-long' ? 'Shorten to ' + limit + ' characters.'
          : reason === 'composing' ? 'Finish entering your text.'
          : field === 'message' ? 'Use one line without tabs or control characters.' : 'Remove unsupported control characters.';
        error.textContent = reason ? 'Draft only. ' + hint : '';
        if (reason && reason !== 'composing') $(id).setAttribute('aria-invalid', 'true');
        else $(id).removeAttribute('aria-invalid');
        discard.hidden = !reason;
      }
      const status = $('cake-draft-status');
      if (status) {
        status.textContent = drafts.size ? 'Unapplied ' + [...drafts].join(' and ') + ' draft. Edit or discard before saving or sharing.' : '';
        $('cake-edit-draft').hidden = !drafts.size;
      }
    }
    function startText(field) {
      if (textInteraction?.field === field) return textInteraction;
      const token = context.beginInteraction({ field });
      if (!token) return null;
      textInteraction = { token, field, composing: false, blurred: false, edited: drafts.has(field) };
      return textInteraction;
    }
    function previewText(edit) {
      const { token, field } = edit;
      const result = context.previewTextInteraction(token, $('cake-' + field).value);
      draftFeedback(field, result.reason);
      syncText(field, context.getPresentationState());
      return result.ok;
    }
    function finishText(field, blur = false) {
      const edit = textInteraction;
      if (edit?.field !== field) return;
      if (edit.composing) { if (blur) edit.blurred = true; return; }
      // An untouched editor may display normalized line endings from a legacy file.
      if (!edit.edited) return context.cancelInteraction(edit.token, 'unchanged-text');
      if (!previewText(edit) || !context.commitInteraction(edit.token).ok)
        context.cancelInteraction(edit.token, 'invalid-text');
    }
    function discardText(field) {
      draftFeedback(field);
      if (textInteraction?.field === field) context.cancelInteraction(textInteraction.token, 'cancelled-text');
      syncText(field, getState());
    }
    listen('cake-edit-draft', 'click', () => {
      const [field] = drafts;
      if (!field) return;
      context.showStep(field === 'message' ? 4 : 5);
      $('cake-' + field).focus();
    });
    for (const field of ['message', 'notes']) {
      const id = 'cake-' + field;
      listen(id, 'focus', () => startText(field));
      listen(id, 'compositionstart', () => {
        const edit = startText(field);
        if (edit) {
          edit.composing = true;
          context.invalidateInteraction(edit.token);
        }
      });
      listen(id, 'compositionend', () => {
        const edit = textInteraction;
        if (edit?.field !== field || !edit.composing) return;
        edit.composing = false;
        edit.edited = true;
        if (edit.blurred) finishText(field);
        else previewText(edit);
      });
      listen(id, 'input', event => {
        const edit = startText(field);
        if (!edit) return;
        edit.edited = true;
        if (edit.composing || event.isComposing) {
          edit.composing = true;
          context.invalidateInteraction(edit.token);
          draftFeedback(field, 'composing');
          syncText(field, getState());
        } else if (document.activeElement === event.target) previewText(edit);
        else finishText(field);
      });
      listen(id, 'change', () => finishText(field));
      listen(id, 'blur', () => finishText(field, true));
      listen(id + '-discard', 'click', () => {
        discardText(field);
        $(id).focus();
      });
      listen(id, 'keydown', event => {
        if (event.key === 'Escape' && !event.isComposing && (textInteraction?.field === field || drafts.has(field))) {
          discardText(field);
          event.preventDefault();
        }
      });
    }
    document.addEventListener('builder:interaction', event => {
      if (!textInteraction || event.detail?.token !== textInteraction.token || event.detail.phase === 'begin') return;
      const { field } = textInteraction;
      textInteraction = null;
      if (event.detail.reason === 'escape') draftFeedback(field);
      syncText(field, getState());
    });
    listen('cake-message-style', 'change', e => setState({ ...getState(), messageStyle: e.target.value }));
    listen('cake-share', 'click', () => {
      try {
        if (global.Builder.isDesignTransactionActive()) throw Error('Finish or discard your current edit before sharing.');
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
      url.search = '';
      url.hash = encode(getState());
      $('cake-share-link').value = url.href;
      $('cake-share-result').hidden = false;
      $('cake-share-link').focus();
      $('cake-share-link').select();
      say((url.protocol === 'file:' ? 'Use the hosted website to share with another device.' : 'Link ready below.') +
        ' Notes are excluded. Anyone with the link can read your cake message.');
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
    async function capture(size = 240, options = {}, allowStatic = false) {
      if (global.Builder.isDesignTransactionActive()) throw Error('Finish or cancel the current edit before taking a snapshot.');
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
        if (context.getRevision() !== revision || global.Builder.isDesignTransactionActive())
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
      const report = say('Preparing your design sheet…');
      try {
        if (global.BuilderDelivery) {
          const result = await global.BuilderDelivery.exportSheet(global.Builder);
          await global.BuilderDelivery.downloadSheet(result, global.Builder);
          report('Design sheet download requested. The HTML file includes private notes, a PNG and editable JSON.');
          return;
        }
        if (global.BuilderPersistence) throw Error('Design sheet unavailable. Download the editable JSON file instead.');
        const state = getState(), revision = context.getRevision();
        const specifications = reviewRows.map(([label, lines]) => [label, [...lines]]);
        const prices = context.getPriceBreakdown?.() || [];
        const total = context.getPrice();
        const pricing = context.getPriceInfo?.();
        const image = await capture(1200, { highResolution: true });
        if (context.getRevision() !== revision || global.Builder.isDesignTransactionActive())
          throw Error('Your design changed. Please download it again.');
        const url = global.CakeDesignSheet
          ? await global.CakeDesignSheet.create(image, { state, specifications, prices, total, pricing }) : image;
        if (context.getRevision() !== revision || global.Builder.isDesignTransactionActive())
          throw Error('Your design changed. Please download it again.');
        const link = document.createElement('a');
        link.href = url;
        link.download = 'crazy-cake-lady-design-sheet.png';
        document.body?.appendChild(link);
        link.click();
        link.remove?.();
        report('Design sheet ready. It contains your notes.');
      }
      catch (error) {
        report(error.message);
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
        say('Inquiry unavailable. Save your design to try again later.');
        return;
      }
      $('cake-cart-link').hidden = true;
      addingToCart = true;
      renderCartAction();
      const report = say('Preparing your design…');
      try {
        if (global.BuilderDelivery) {
          const saved = await global.BuilderDelivery.addToCart(global.Builder);
          report(saved.previewKind === 'reference'
            ? 'Design saved locally. The cart image is a static reference only. Reopen the design for your exact choices.'
            : 'Design added to the cart. You can reopen a copy or prepare your inquiry there.');
          $('cake-cart-link').hidden = false;
          global.BuilderMotion?.success();
          return;
        }
        if (global.BuilderPersistence) throw Error('Cart adapter unavailable.');
        // Capture a stable design/price pair before awaiting; thumbnail is optional metadata.
        const state = getState(), price = context.getPrice(), revision = context.getRevision();
        const image = await capture(240, {}, true);
        if (context.getRevision() !== revision || global.Builder.isDesignTransactionActive())
          throw Error('Your design changed. Please add it again.');
        report('Adding your design…');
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
        report('Design added to cart.');
        $('cake-cart-link').hidden = false;
        global.BuilderMotion?.success();
      }
      catch (error) {
        const message = error.message || 'The design could not be added.';
        report(message + (/download/i.test(message) ? '' :
          ' Your design stays here. Save your design to try again later.'));
      }
      finally {
        addingToCart = false;
        renderCartAction();
      }
    });
    const sizeMap=global.DecorationSizes;
    const viewport=$('cake-viewport');
    const overlay=global.BuilderCanvas?.mount({
      inDecorate:()=>decorating, colors:menu.colors || [], resize:resizePiece, edit:editDecoration,
      canEdit:()=>!reviewing && !cutaway && !context.getInteraction() && !viewport.hasAttribute('data-manipulation'),
      remove:()=>{ removeSelected(); viewport.focus({preventScroll:true}); },
      deselect:()=>{ context.selectDecoration(null); viewport.focus({preventScroll:true}); }
    });
    function syncSizeButtons(piece) {
      if (!sizeMap || !piece) return;
      const name=sizeMap.level(piece);
      const target=$('cake-piece-level');
      if (target && target.textContent!==name) target.textContent=name;
      for (const [id,delta] of sizeButtons) {
        const b=$(id);
        if (b) b.disabled=sizeMap.step(piece,delta)===undefined;
      }
    }
    function resizePiece(delta) {
      const state=getState(), piece=state.decorations.find(p=>p.id===state.selectedId);
      if (!piece || !sizeMap || reviewing || context.getInteraction()) return;
      const scale=sizeMap.step(piece,delta);
      if (scale===undefined) return;
      const label=decorationName(piece), level=sizeMap.level({...piece,scale});
      const token=context.beginInteraction({ids:[piece.id],label:'Resize '+label,previewMode:'transform'});
      if (!token) return;
      try {
        const result=context.previewInteraction(token,[{id:piece.id,scale}]);
        if (result.ok && context.commitInteraction(token).ok) {
          placementStatus(label+' · Size '+level);
          return;
        }
        context.cancelInteraction(token,'invalid-resize');
        placementStatus(level+' does not fit here. '+placement.explain(result.detail || result.reason));
      } catch (_) {
        context.cancelInteraction(token,'resize-failed');
        placementStatus('Could not resize this piece. Its original size is kept.');
      }
    }
    const sizeButtons=[['cake-piece-smaller',-1],['cake-piece-larger',1]];
    for (const [id,delta] of sizeButtons) listen(id,'click',()=>resizePiece(delta));
    document.addEventListener('builder:interaction',event=>{
      if (event.detail?.phase!=='begin' || event.detail.mode) {
        const list=$('cake-piece-list');
        if (list) list.inert=context.getInteraction()?.mode==='proposal';
        positionHandles();
      }
    });
    function positionHandles() {
      messageCheck?.syncView();
      const piece = !reviewing && !cutaway && context.getInteraction()?.mode!=='proposal'
        && piecesById.get(lastState?.selectedId);
      const box = piece && renderer?.projectDecoration?.(piece,{selectedHandle:true})?.outline;
      overlay?.position(piece,box,box && decorationName(piece));
    }
    // Existing message advice travels with the step. Check piece spacing
    // separately, without correcting stored anchors or requiring a resolution.
    function reviewLayout(state) {
      const warning = $('cake-layout-warning');
      if (!warning || !placement?.validateAll) return;
      const check = placement.validateAll(state, menu.decorations, true);
      warning.hidden = Boolean(check.ok);
      const piece = state.decorations.find(item => item.id === check.id);
      warning.textContent = check.ok ? '' : 'Check ' + (piece ? decorationName(piece) + ' on tier ' +
        (piece.tier || state.tiers) : 'the layout') + '. ' + placement.explain(check.detail || check.reason) +
        ' You can edit Decorations or keep this layout for studio review.';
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
          piece.scale && global.DecorationSizes ? 'Size '+global.DecorationSizes.level(piece) : '',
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
        ['Finish', [name(menu.frostings, state.frosting) + ' · ' + colorLines[0], ...colorLines.slice(1)]],
        ['Decorations', decorationLines.length ? decorationLines : ['None']],
        ['Message', state.message ? [state.message,
          state.messageStyle === 'topper' ? 'Standing topper' : state.messageStyle === 'piped' ? 'Icing lettering' : 'Plaque'] : ['None']]
      ];
      if (catalog) {
        rows[0][1].push(name(catalog.profiles, state.heightProfile) + ' profile');
        if (state.tiers === 1 && state.edibility === 'unspecified') rows[0][1].push('Edible tiers unspecified');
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
      // Keep detailed specifications for the baker. The panel is a short projection.
      const count = state.decorations.length;
      const sponge = catalog?.flavors.find(item => item.id === state.flavor)?.name;
      const filling = name(menu.fillings, state.filling, 'Choose a filling');
      const finish = name(menu.frostings, state.frosting);
      const style = catalog?.finishName(finish) || finish;
      const color = sameColor ? colorLines[0].replace('Custom #465562', 'Porcelain blue') : 'Mixed colors';
      const size = rows[0][1][0];
      const flavor = [sponge && sponge + ' sponge', filling.toLowerCase() + ' filling'].filter(Boolean).join(', ');
      const look = gallery?.title || color + ', ' + style.toLowerCase();
      const personal = [count && count + (count === 1 ? ' decoration' : ' decorations'),
        state.message && '“' + state.message + '”'].filter(Boolean).join(' · ');
      const concise = [
        ['Size', [size + (state.heightProfile === 'tall' ? ' · Tall' : '') +
          (state.tiers > 1 && state.edibility === 'all-edible' ? ' · All edible' : '')]],
        ['Flavors', [flavor]], ['Look', [look]],
        ['Personalize', [personal || 'Add decorations or a message']]
      ];
      concise.forEach(([label, values]) => {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        term.textContent = label;
        term.className = 'receipt__name';
        const description = document.createElement('dd');
        values.forEach(value => {
          const line = document.createElement('span');
          line.textContent = value;
          if (label === 'Personalize' && state.message) line.className = 'cake-studio__dedication';
          if (label === 'Personalize' && !personal) row.className = 'is-empty';
          description.appendChild(line);
        });
        row.append(term, description);
        review.appendChild(row);
      });
    }
    function renderEstimate() {
      const list = $('cake-price-breakdown');
      if (!list || !context.getEstimate) return;
      const estimate = context.getEstimate();
      const summary = $('cake-review-pricing');
      if (summary) {
        summary.textContent = estimate.rows[0]?.pending ? 'Ask us'
          : 'From ' + estimate.amount + (estimate.pending.length ? ' + custom quote' : '');
      }
      list.replaceChildren();
      for (const item of estimate.rows) {
        const row = document.createElement('div');
        const name = document.createElement('dt');
        name.textContent = item.label;
        const price = document.createElement('dd');
        price.textContent = item.amount;
        row.append(name, price);
        list.appendChild(row);
      }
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
          const control = button('', select);
          control.setAttribute('data-decoration-id', id);
          row = { control };
          rowsById.set(id, row);
        }
        if (created || reordered || changes?.structural || affected.has(d.id)) {
          const name = decorationName(d), label = name + ' ' + number;
          if (row.control.textContent !== label) row.control.textContent = label;
          setAttribute(row.control, 'aria-label', label + ', ' + (d.tier ? 'tier ' + d.tier + ', ' : 'top tier, ')
            + (d.surface === 'side' ? 'side' : Math.round(d.x) + '% across, ' + Math.round(d.y) + '% from the back'));
        }
        setAttribute(row.control, 'aria-pressed', d.id === s.selectedId);
      }
      for (const id of rowsById.keys()) if (!piecesById.has(id)) rowsById.delete(id);
      if (reordered) {
        const active = document.activeElement;
        const focused = active?.getAttribute('data-decoration-id');
        if (!emptyList) { emptyList = document.createElement('p'); emptyList.className = 'hint'; emptyList.textContent = 'No decorations yet.'; }
        $('cake-decoration-list').replaceChildren(...(order.length ? order.map(id => rowsById.get(id).control) : [emptyList]));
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
        const note = $('cake-structure-note');
        if (note) {
          note.hidden = s.tiers === 1;
          note.textContent = 'Multiple tiers use standard height. Tall is available for a single tier.';
        }
        const profile = $('cake-height-profile');
        if (profile)
          for (const child of profile.children)
            if (child.value === 'tall')
              child.disabled = s.tiers !== 1;
      }
      for (const group of choiceGroups) {
        if (group.sync) group.sync(item => item.dataset.value === s[group.key]);
        else for (const choice of group.choices) choice.control.setAttribute('aria-pressed', String(s[group.key] === choice.value));
      }

      if ($('cake-ganache-summary')) $('cake-ganache-summary').textContent =
        catalog?.ganaches.find(g => g.id === s.ganache)?.name || 'Not specified';
      if($('cake-coating-spec'))$('cake-coating-spec').textContent=s.coating===catalog.coating.id?catalog.coating.name:'Not specified in this saved design';
      for(const [id,key] of [['cake-message-lettering','messageLettering'],['cake-message-color','messageColor']])if($(id))$(id).value=s[key];
      if($('cake-colors-reset'))$('cake-colors-reset').disabled=!s.tierColors.some(Boolean);
      if($('cake-tier-color-summary')) {
        const colors=Array.from({length:s.tiers},(_,i)=>s.tierColors[i]||s.color);
        const colorName=color=>menu.colors.find(item=>item.hex===hex(color))?.name || (hex(color)==='#465562'?'Porcelain blue '+hex(color):hex(color));
        $('cake-tier-color-summary').textContent=colors.map((color,i)=>'Tier '+(i+1)+': '+colorName(color)).join(' · ');
      }
      $('cake-frosting').value = s.frosting;
      if ($('cake-finish-demo')) $('cake-finish-demo').hidden = menu.frostings.find(item => item.id === s.frosting)?.extra !== null;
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
          if (tierControl === $('cake-decoration-tier')) option(tierControl, 'auto', 'Automatic · any tier');
          option(tierControl, 'top', 'Top tier');
          for (let i = 1; i <= s.tiers; i++)
            option(tierControl, String(i), 'Tier ' + i + (i === 1 ? ' · bottom' : ''));
        }
        if ($('cake-placement-choice')) $('cake-placement-choice').hidden = s.tiers === 1;
        if (s.tiers === 1 || Number(addTier) > s.tiers)
          addTier = 'auto';
        if ($('cake-decoration-tier'))
          $('cake-decoration-tier').value = addTier;
      }
      $('cake-tier-reset').hidden = target === 'all' || !s.tierColors[Number(target)];
      if (swatchGroup) swatchGroup(item => !hasMixedColors(s) && swatches.get(selectedColor(s)) === item);
      else for (const [color, swatch] of swatches)
        swatch.setAttribute('aria-pressed', String(!hasMixedColors(s) && color === selectedColor(s)));
      if (s.tiers === 1 && !s.tierColors.some(Boolean) && target !== 'all' && $('cake-color-scope')) {
        target = 'all';
        $('cake-color-target').value = target;
      }
      if ($('cake-message-style').value !== s.messageStyle) $('cake-message-style').value = s.messageStyle;
      syncText('message', s);
      syncText('notes', s);
    }
    function renderInspector(s, preview) {
      if ($('cake-piece-list')) $('cake-piece-list').hidden = !s.decorations.length;
      if ($('cake-decoration-count'))
        $('cake-decoration-count').textContent = s.decorations.length + (s.decorations.length === 1 ? ' decoration' : ' decorations');
      const selected = s.decorations.find(d => d.id === s.selectedId);
      if (selected) {
        const value = selected.tier ? String(selected.tier) : 'top';
        const control = $('cake-decoration-selected-tier') || $('cake-decoration-tier');
        if (control) control.value = value;
        if ($('cake-decoration-selected-tier')) control.parentElement.hidden=s.tiers===1;
      }
      $('cake-decoration-position').hidden = !selected;
      if ($('cake-flower-controls')) {
        const definition = selected && assetCatalog?.get(selected.type);
        $('cake-flower-controls').hidden = !definition;
        if ($('cake-angle-controls')) $('cake-angle-controls').hidden = !definition;
        if (definition) {
          const variant = assetCatalog.variant(definition, selected.variant);
          const surface = $('cake-flower-surface');
          const sides = variant.placement.surfaces.includes('side');
          surface.value = selected.surface;
          surface.parentElement.hidden = !sides;
          const variations = $('cake-flower-variant');
          const cards = $('cake-variant-choices');
          if (variations && variations.dataset.pieceFamily !== definition.id) {
            if (cards) {
              const variants = Object.values(definition.variants);
              cards.hidden = variants.length < 2 || variants.some(item => !item.thumbnail);
              const uniform = new Set(variants.map(variantPrice)).size === 1;
              const heading = $('cake-variant-label');
              heading.hidden = cards.hidden;
              heading.textContent = 'Change variant' + (uniform ? ' · ' + priceNote(variantPrice(variants[0])) : '');
              cards.replaceChildren();
              if (!cards.hidden) for (const item of variants) {
                const choice = button('', () => editDecoration({ variant: item.id }));
                choice.dataset.variant = item.id;
                const image = document.createElement('img'), label = document.createElement('span');
                image.alt = '';
                image.src = item.thumbnail;
                image.loading = 'lazy';
                label.textContent = item.name || item.id;
                choice.append(image, label);
                if (!uniform) {
                  const note = document.createElement('span');
                  note.className = 'cake-studio__option-note';
                  note.textContent = priceNote(variantPrice(item));
                  choice.appendChild(note);
                }
                cards.appendChild(choice);
              }
            }
            variations.replaceChildren();
            for (const item of Object.values(definition.variants))
              option(variations, item.id, (item.name || item.id) + ' — ' + priceNote(variantPrice(item)));
            variations.dataset.pieceFamily = definition.id;
          }
          if (variations) {
            variations.value = variant.id;
            variations.parentElement.hidden = variations.options.length < 2 || Boolean(cards && !cards.hidden);
            if (cards) for (const choice of cards.children)
              setAttribute(choice, 'aria-pressed', choice.dataset.variant === variant.id);
          }
          const tint = $('cake-flower-tint');
          const resetTint = $('cake-flower-reset-tint');
          tint.parentElement.hidden = resetTint.hidden = !variant.tintMaterial;
          if (variant.tintMaterial)
            syncInput(tint, selected.tint || global.CakeDecorationAssets.tintHex(variant), preview);
          resetTint.disabled = !selected.tint;
          syncSizeButtons(selected);
          syncInput($('cake-flower-rotation'), String(selected.rotation), preview);
          $('cake-flower-tilt').parentElement.hidden = !variant.behavior.manualTiltDegrees;
          const fit = $('cake-flower-fit');
          if (fit) {
            const limit = variant.behavior.manualTiltDegrees;
            fit.textContent = 'Turn 0–359°' + (limit ? ' · Tilt −' + limit + '° to ' + limit + '°' : '');
          }
          $('cake-flower-tilt').min = -variant.behavior.manualTiltDegrees;
          $('cake-flower-tilt').max = variant.behavior.manualTiltDegrees;
          syncInput($('cake-flower-tilt'), String(selected.tilt), preview);
        }
        const side = selected?.surface === 'side';
        const location = $('cake-piece-location');
        if (location && selected) location.textContent = side
          ? Math.round(selected.u * 100) + '% around, ' + Math.round(selected.v * 100) + '% up the side'
          : Math.round(selected.x) + '% across, ' + Math.round(selected.y) + '% from the back';
        $('cake-decoration-move-help').textContent = side
          ? 'Move up, down or around the tier.' : 'Directions follow the preview. Try a larger step to move past nearby pieces.';
        for (const [id, label] of [['left', 'Left'], ['right', 'Right'], ['up', 'Up'], ['down', 'Down']]) {
          const around = side && (id === 'left' || id === 'right');
          $('cake-decoration-' + id).textContent = around ? 'Around ' + id : label;
          $('cake-decoration-' + id).setAttribute('aria-label', around ? 'Move around the tier ' + id : 'Move decoration ' + id);
        }
      }
      const selectedNumber = selected ? s.decorations.filter(piece => piece.type === selected.type)
        .findIndex(piece => piece.id === selected.id) + 1 : 0;
      const name = selected ? decorationName(selected) + ' ' + selectedNumber : '';
      if ($('cake-decoration-selected').textContent !== name) $('cake-decoration-selected').textContent = name;
      if (!preview && lastState?.selectedId!==s.selectedId && $('cake-piece-announcement'))
        $('cake-piece-announcement').textContent=selected ? name+' selected.' : 'Selection cleared.';
    }
    function render(changes = null, s = context.getPresentationState(), { preview = false } = {}) {
      const changed = (...fields) => !changes || changes.fields.some(field => fields.includes(field));
      messageCheck?.render(s, changes, preview);
      const decorationChange = changed('decorations', 'shape', 'tiers', 'heightProfile');
      if (!lastState || decorationChange) piecesById = new Map(s.decorations.map(piece => [piece.id, piece]));
      const selectionChange = !changes || changes.selectionChanged;
      if (preview && changes?.fields.length === 1 && ['message', 'notes'].includes(changes.fields[0])) {
        syncText(changes.fields[0], s);
      } else if (!changes || changes.colorTarget || changes.fields.some(field => field !== 'decorations')) renderGeneralControls(s);
      if (!preview && (decorationChange || selectionChange)) renderDecorationList(s, changes);
      const inspectorChanged = !changes || selectionChange || changes.interactionClosed || changes.structural
        || changes.addedIds?.length || changes.removedIds?.length || changes.decorationIds?.includes(s.selectedId);
      if (inspectorChanged && (!preview || !viewport?.hasAttribute?.('data-manipulation'))) renderInspector(s, preview);
      if (!preview) {
        if (!changes || changes.fields.some(field => field !== 'notes')) renderReview(s);
        if (reviewing && (!changes || decorationChange || changes.structural)) reviewLayout(s);
        if (!changes || changes.priceChanged) renderEstimate();
        if (!changes || changes.fields.length) renderCartAction();

      }
      lastState = s;
      if (decorationChange || selectionChange || changed('weight', 'message', 'messageStyle')) positionHandles();
    }
    render();
    loadHash();
    return { render, setStep, variantPrice, priceNote, hasTextDraft, chooseColor, selectedColor, hasMixedColors, positionHandles, showAssetStatus };
  }
  global.BuilderCustomization = { prepare, normalize, encode, decode, mount, dragSurface, createDirectManipulation };
})(window);
