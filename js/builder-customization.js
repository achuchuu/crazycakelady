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
    for (const item of Array.isArray(data.frostings) ? data.frostings : []) {
      if (!item || typeof item.id !== 'string' || !/^[a-z\d_-]{1,40}$/i.test(item.id) || frostings.some(o => o.id === item.id))
        continue;
      frostings.push({
        id: item.id, name: String(item.name || item.id).slice(0, 60), extra: amount(item.extra),
        grain: bound(item.grain, 0, .12), ridges: bound(item.ridges, 0, .12), sheen: bound(item.sheen, 0, 1), pattern: bound(item.pattern, 0, 3)
      });
    }
    for (const item of Array.isArray(data.decorations) ? data.decorations : []) {
      const kind = item && (item.kind || global.BuilderCatalog?.decorationKinds[item.type] || item.type);
      if (!item || typeof item.type !== 'string' || !/^[a-z\d_-]{1,40}$/i.test(item.type)
        || decorations.some(o => o.type === item.type) || !['candle', 'flower', 'pearl', 'star', 'heart', 'strawberry', 'sprinkles', 'macaron', 'birthday'].includes(kind))
        continue;
      decorations.push({ type: item.type, kind, name: String(item.name || item.type).slice(0, 60), price: amount(item.price) });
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
    const shared = { ...state, notes: '', selectedId: null };
    return '#design=' + encodeURIComponent(JSON.stringify({ v: global.BuilderCatalog ? (state.messageStyle==='piped' || state.messageLettering==='simple' || ['ivory','chocolate'].includes(state.messageColor) ? 3 : 2) : 1, state: shared }));
  }
  function decode(hash) {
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
    let target = 'all', tierCount = 0, listKey = '', reviewKey = '', serial = 0, handles = new Map(), lastState = null;
    let reviewRows = [];
    let addTier = 'top';
    const swatches = new Map();
    // View re-renders must not unlock a cart request that is still running.
    let addingToCart = false;
    function renderCartAction() {
      const ready = typeof global.CartStore?.addDesign === 'function';
      $('cake-add-cart').disabled = !ready || addingToCart;
      $('cake-add-cart').setAttribute('aria-busy', String(addingToCart));
      $('cake-cart-help').textContent = ready
        ? 'Add your cake specification and estimate to the cart.'
        : 'Ordering is not available in this preview. Download or share your design to keep a copy.';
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
        const state = getState();
        if (state.selectedId)
          setState({
            ...state, decorations: state.decorations.map(piece => {
              if (piece.id !== state.selectedId)
                return piece;
              const next = { ...piece };
              if (addTier === 'top') {
                delete next.tier;
                delete next.surface;
              }
              else {
                next.tier = Number(addTier);
                next.surface = 'top';
              }
              return next;
            })
          });
      });
      for (const reference of catalog.references) {
        if (!$('cake-reference-starts'))
          break;
        const start = button('', () => {
          const state = getState();
          setState({
            ...state, ...reference.state, edibility: 'bottom-only', tierColors: Array(catalog.maxTiers).fill(null),
            message: '', notes: '', messageStyle: 'plaque', selectedId: null
          });
          say(reference.name + ' reference applied. The preview is a starting point; your view stays the same.');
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
          say(palette.name + ' applied to every visible tier. Each tier color is listed in Finish & color. Undo restores previous colors.');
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
        caption.textContent = kind==='filling' ? (item.extra ? 'Sample +₱'+item.extra : 'Included in sample estimate')
          : kind==='finish' ? (item.extra===null?'Appearance reference · quote needed':'Smooth finish') : 'Sponge';
        control.append(art,title,caption);host.appendChild(control);choices.push({value,control});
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
    listen('cake-color-target', 'change', e => { target = e.target.value; refreshControls(); render(); });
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
    if ($('cake-decoration-palette').getAttribute('data-visual')==='true') {
      for(const [index,group] of (catalog?.decorationGroups || []).entries()) {
        const host=document.createElement('div');host.id='cake-decoration-group-'+index;host.className='cake-builder__decoration-group';
        const heading=document.createElement('h5');heading.textContent=group.name;host.appendChild(heading);$('cake-decoration-palette').appendChild(host);
      }
    }
    menu.decorations.forEach(o => {
      const b = button(o.name + (o.price === null ? ' · Price on inquiry' : ' · ₱' + o.price), () => {
        const s = getState();
        if (s.decorations.length >= 20) {
          say('Maximum 20 decorations. Remove one before adding another.');
          return;
        }
        const id = 'd-' + Date.now().toString(36) + '-' + (++serial);
        setState({
          ...s, decorations: [...s.decorations, {
            id, type: o.type, x: 50, y: 50,
            ...(addTier === 'top' ? {} : { tier: Number(addTier), surface: 'top' })
          }], selectedId: id
        });
        say(o.name + ' added. Choose a direction to position it.');
      });
      if ($('cake-decoration-palette').getAttribute('data-visual')==='true') {
        b.textContent='';b.className='cake-builder__decoration-choice';
        const art=document.createElement('img');art.alt='';art.width=64;art.height=64;
        if(global.BuilderPreviews)art.src=global.BuilderPreviews.source('decoration',o.kind);
        const title=document.createElement('strong');title.textContent=o.name;
        const price=document.createElement('span');price.textContent=o.price===null?'Price on inquiry':'Sample '+(o.price?'₱'+o.price:'included');
        const detail=document.createElement('span');detail.textContent=global.BuilderPreviews?.description(o.kind) || 'Illustrative top-surface piece';
        b.append(art,title,price,detail);
      }
      const group=catalog?.decorationGroups.find(group=>group.types.includes(o.type));
      let host=$('cake-decoration-palette');
      if(host.getAttribute('data-visual')==='true' && group) {
        let groupHost=$('cake-decoration-group-'+catalog.decorationGroups.indexOf(group));
        if(!groupHost){
          groupHost=document.createElement('div');groupHost.id='cake-decoration-group-'+catalog.decorationGroups.indexOf(group);groupHost.className='cake-builder__decoration-group';
          const heading=document.createElement('h5');heading.textContent=group.name;groupHost.appendChild(heading);host.appendChild(groupHost);
        }
        host=groupHost;
      }
      host.appendChild(b);
    });
    if (!menu.decorations.length)
      $('cake-decoration-palette').textContent = 'Decoration options are not available yet.';
    for (const [id, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
      listen('cake-decoration-' + id, 'click', () => {
        const state = getState();
        const selected = state.decorations.find(piece => piece.id === state.selectedId);
        if (!selected)
          return;
        const position = renderer?.moveDecoration
          ? renderer.moveDecoration(selected.x, selected.y, dx, dy, selected.tier)
          : { x: selected.x + dx * 5, y: selected.y + dy * 5 };
        if (!position) {
          say('Turn the cake so you can see the top of the selected tier before positioning a piece.');
          return;
        }
        setState({ ...state, decorations: state.decorations.map(piece => piece.id === state.selectedId ? { ...piece, ...position } : piece) });
      });
    }
    listen('cake-decoration-remove', 'click', () => { const s = getState(); setState({ ...s, decorations: s.decorations.filter(d => d.id !== s.selectedId), selectedId: null }); say('Piece removed.'); });
    listen('cake-message', 'input', e => setState({ ...getState(), message: e.target.value }));
    listen('cake-message-style', 'change', e => setState({ ...getState(), messageStyle: e.target.value }));
    listen('cake-notes', 'input', e => setState({ ...getState(), notes: e.target.value }));
    listen('cake-share', 'click', () => {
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
        await renderer.update(getState());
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
        const state = getState();
        const specifications = reviewRows.map(([label, lines]) => [label, [...lines]]);
        const prices = context.getPriceBreakdown?.() || [];
        const total = context.getPrice();
        const pricing = context.getPriceInfo?.();
        const image = await capture(1200, { highResolution: true });
        if (JSON.stringify(getState()) !== JSON.stringify(state))
          throw Error('Your design changed. Please download it again.');
        const url = global.CakeDesignSheet
          ? await global.CakeDesignSheet.create(image, { state, specifications, prices, total, pricing }) : image;
        if (JSON.stringify(getState()) !== JSON.stringify(state))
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
        // Capture a stable design/price pair before awaiting; thumbnail is optional metadata.
        const state = getState(), price = context.getPrice();
        const image = await capture(240, {}, true);
        if (JSON.stringify(getState()) !== JSON.stringify(state))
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
        const d = lastState?.decorations.find(o => o.id === id), p = d && renderer?.projectTop(d.x, d.y, d.id, d.tier);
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
      $('cake-slice-caption').textContent=(filling?.name || 'Selected filling')+' · Illustrative cross-section. '
        +(sponge?.name || 'Unspecified')+' sponge; '+(ganache?.name || 'unspecified')+' ganache beneath the coating. Not a verified recipe or a cut through the 3D model.';
    }
    // Use the Builder's validated menu names; keep the review out of the state.
    function renderReview(state) {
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
        const key = piece.type + '|' + (piece.tier || 'top');
        pieces.set(key, (pieces.get(key) || 0) + 1);
      });
      const decorationLines = [...pieces].map(([key, count]) => {
        const [type, tier] = key.split('|');
        return (menu.decorations.find(option => option.type === type)?.name || type) + ' × ' + count
          + (catalog ? ' · ' + (tier === 'top' ? 'Top tier' : 'Tier ' + tier) : '');
      });
      const rows = [
        ['Cake', [name(menu.shapes, state.shape) + ' · ' + state.tiers
          + (state.tiers === 1 ? ' tier' : ' tiers') + ' · ' + name(menu.weights, state.weight)]],
        ['Filling', [name(menu.fillings, state.filling, 'Not selected')]],
        ['Finish', [name(menu.frostings, state.frosting)]],
        ['Color', colorLines],
        ['Decorations', decorationLines.length ? decorationLines : ['None added']],
        ['Message', state.message ? ['“' + state.message + '”',
        state.messageStyle === 'topper' ? 'Standing topper' : state.messageStyle==='piped'?'Piped icing · visual approximation':'Flat plaque'] : ['None added']]
      ];
      if (catalog) {
        rows[0][1].push((state.heightProfile === 'tall' ? 'Tall profile' : 'Standard profile'), 'Edible tiers: ' + (state.edibility === 'bottom-only' ? state.tiers === 1 ? 'One edible tier' : 'Bottom only; upper tiers are for display'
          : state.edibility === 'all-edible' ? 'All tiers' : 'Not specified'));
        rows[1][1].push('Cake flavor: ' + (catalog.flavors.find(item => item.id === state.flavor)?.name || 'Not specified'), 'Ganache: ' + (catalog.ganaches.find(item => item.id === state.ganache)?.name || 'Not specified'));
        rows[2][1].push('Coating: ' + (state.coating === catalog.coating.id ? catalog.coating.name : 'Not specified'));
      }
      if (catalog && state.message) rows[5][1].push(
        'Lettering: '+(catalog.lettering.find(item=>item.id===state.messageLettering)?.name || 'Classic serif'),
        'Letter color: '+(catalog.messageColors.find(item=>item.id===state.messageColor)?.name || 'Automatic contrast'),
        'Illustrative lettering; contrast is adjusted when needed.');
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
      const money = amount => amount === null ? 'Price on inquiry'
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
      if ($('cake-price-basis')) {
        const info=context.getPriceInfo?.();
        $('cake-price-basis').textContent=(info?.kind==='inquiry' && info.knownSubtotal>0
          ? 'Guide/sample subtotal: ₱'+info.knownSubtotal.toLocaleString('en-PH')+'. ' : '')+(info?.note || '');
      }
    }
    function render() {
      const s = getState();
      lastState = s;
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
      if($('cake-weight-help'))$('cake-weight-help').textContent=s.edibility==='unspecified'?'Edible-cake request. This legacy sample estimate uses the selected weight.':'Weight is the edible-cake request. It changes illustrative sizing, not the format-based starting guide.';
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
        const tierControl = $('cake-decoration-tier');
        if (tierControl) {
          tierControl.replaceChildren();
          option(tierControl, 'top', 'Top tier (follows the stack)');
          for (let i = 1; i <= s.tiers; i++)
            option(tierControl, String(i), 'Tier ' + i + (i === 1 ? ' · Bottom' : ''));
          if (addTier !== 'top' && Number(addTier) > s.tiers)
            addTier = 'top';
          tierControl.value = addTier;
        }
      }
      $('cake-tier-reset').hidden = target === 'all' || !s.tierColors[Number(target)];
      for (const [color, swatch] of swatches)
        swatch.setAttribute('aria-pressed', String(!hasMixedColors() && color === selectedColor()));
      for (const [id, key] of [['cake-message', 'message'], ['cake-message-style', 'messageStyle'], ['cake-notes', 'notes']])
        if ($(id).value !== s[key])
          $(id).value = s[key];
      $('cake-message-count').textContent = s.message.length + ' / 30';
      $('cake-notes-count').textContent = s.notes.length + ' / 300';
      const key = JSON.stringify([s.decorations, s.selectedId]);
      if (key !== listKey) {
        const active = document.activeElement;
        const focused = active?.getAttribute('data-decoration-id');
        const wasHandle = active?.className === 'cake-builder__handle';
        listKey = key;
        $('cake-decoration-list').replaceChildren();
        $('cake-decoration-handles').replaceChildren();
        handles = new Map();
        const numbers = new Map();
        for (const d of s.decorations) {
          const name = menu.decorations.find(o => o.type === d.type)?.name || d.type;
          const select = () => setState({ ...getState(), selectedId: d.id });
          const number = (numbers.get(d.type) || 0) + 1;
          numbers.set(d.type, number);
          const b = button(name + ' ' + number, select);
          b.setAttribute('aria-label', name + ' ' + number + ', ' + (d.tier ? 'tier ' + d.tier + ', ' : 'top tier, ') + Math.round(d.x) + '% across, ' + Math.round(d.y) + '% from the back');
          b.setAttribute('data-decoration-id', d.id);
          b.setAttribute('aria-pressed', String(d.id === s.selectedId));
          $('cake-decoration-list').appendChild(b);
          const h = button('', select);
          h.className = 'cake-builder__handle';
          h.setAttribute('data-decoration-id', d.id);
          h.setAttribute('aria-label', 'Select ' + name);
          h.setAttribute('aria-pressed', String(d.id === s.selectedId));
          $('cake-decoration-handles').appendChild(h);
          handles.set(d.id, h);
          if (focused === d.id)
            (wasHandle ? h : b).focus({ preventScroll: true });
        }
        if (!s.decorations.length) {
          const empty = document.createElement('p');
          empty.className = 'hint';
          empty.textContent = 'No decorations yet.';
          $('cake-decoration-list').appendChild(empty);
        }
      }
      if ($('cake-decoration-count'))
        $('cake-decoration-count').textContent = s.decorations.length + ' / 20';
      const selected = s.decorations.find(d => d.id === s.selectedId);
      if (selected && $('cake-decoration-tier')) {
        addTier = selected.tier ? String(selected.tier) : 'top';
        $('cake-decoration-tier').value = addTier;
      }
      $('cake-decoration-position').hidden = !selected;
      const selectedNumber = selected ? s.decorations.filter(piece => piece.type === selected.type)
        .findIndex(piece => piece.id === selected.id) + 1 : 0;
      $('cake-decoration-selected').textContent = selected
        ? 'Selected: ' + (menu.decorations.find(o => o.type === selected.type)?.name || selected.type) + ' ' + selectedNumber
        : s.decorations.length ? 'Choose a piece to move or remove it.' : '';
      renderReview(s);
      renderEstimate();
      renderCartAction();
      renderSlice(s);
      positionHandles();
    }
    render();
    loadHash();
    return { render, chooseColor, selectedColor, hasMixedColors, positionHandles };
  }
  global.BuilderCustomization = { prepare, normalize, encode, decode, mount };
})(window);
