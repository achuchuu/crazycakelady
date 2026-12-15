/* Live catalog. Placement belongs to the recipe engine and edits to Builder. */
(function (global) {
  'use strict';
  const byId = id => document.getElementById('cake-' + id);
  function node(tag, text) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    return el;
  }
  function button(text, action, label) {
    const el = node('button', text);
    el.type = 'button';
    if (label) el.setAttribute('aria-label', label);
    el.addEventListener('click', action);
    return el;
  }
  function diagram(kind, square) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox','0 0 76 48');
    svg.setAttribute('aria-hidden','true');
    function mark(tag, attrs) {
      const el = document.createElementNS(svg.namespaceURI, tag);
      for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
      svg.append(el);
    }
    const outline = { fill:'#fffcf5', stroke:'#cbaa89', 'stroke-width':1.4 };
    if (kind === 'cascade') {
      mark('rect',{...outline,x:10,y:22,width:56,height:22,rx:6});
      mark('rect',{...outline,x:20,y:4,width:36,height:19,rx:5});
    } else mark('rect',{...outline,x:17,y:3,width:42,height:42,rx:square?5:21});
    const dots = {
      cluster:[[34,19,6],[44,24,5],[33,30,4],[40,14,2],[42,33,2]],
      corner:[[25,12,6],[35,10,3],[24,22,3],[30,18,2]],
      cascade:[[30,9,4],[36,15,5],[42,21,4],[44,29,5],[52,33,4],[57,38,2]],
      scatter:[[32,12,3],[46,15,3],[26,25,3],[41,25,3],[36,36,3],[51,31,2]],
      individual:[[38,24,6]]
    }[kind] || [];
    const arc = kind === 'crescent', border = kind === 'border', dense = kind === 'coverage';
    if (!dots.length) {
      const n = dense ? 23 : border ? 18 : arc ? 7 : 11;
      for (let i=0;i<n;i++) {
        const a = dense ? i*2.4 : arc ? 3.5+i*.56 : i*2*Math.PI/n;
        const d = dense ? 3.8*Math.sqrt(i) : border ? 18 : 14;
        const x = Math.cos(a), y = Math.sin(a);
        const r = square && (dense || border) ? d/Math.max(Math.abs(x),Math.abs(y)) : d;
        dots.push([38+r*x,24+r*y,arc ? 5-Math.abs(3-i) : border ? 2.4 : 3.5]);
      }
    }
    dots.forEach(([cx,cy,r],i) => mark('circle',{cx,cy,r,fill:['#924930','#cc7857','#dcab65'][i%3]}));
    return svg;
  }

  function mount({api, port, options}) {
    const catalog = global.DecorationCatalog, recipes = global.DecorationRecipes;
    const palette = byId('decoration-palette'), editor = byId('editor');
    if (!editor || !recipes || !catalog) return;
    const engine = recipes.create(options), sizes = global.DecorationSizes;
    const tray = byId('tray'), chips = byId('chips'), scroller = document.querySelector('.cake-studio__options');
    const tabs = [...byId('subtabs').children], scroll = [0, 0];
    const tiles = new Map(), badges = new Map();
    const tell = text => { byId('live-count').textContent = text; };
    let level = 'XS', format = 'cluster', section = 0, opener, editing = false;
    const sizeGroup = global.BuilderChoices.group(byId('decoration-size'), 'Size for new pieces');
    const formatGroup = global.BuilderChoices.group(byId('formats'), 'Arrangement format');
    const syncSize = () => {
      byId('decoration-size').dataset.level = level;
      sizeGroup(b => b.dataset.size === level);
    };
    sizes.levels.forEach((size, i) => {
      const control = button(size, () => {
        level = size;
        syncSize();
        byId('decoration-size').dispatchEvent(new Event('change'));
      }, size + ' · ' + sizes.names[i]);
      control.dataset.size = size;
      byId('decoration-size').append(control);
    });
    syncSize();
    // Keep the validated placement transaction private and synchronous. A tap
    // never leaves a provisional design on screen, even when no layout fits.
    function place(recipe, members, previous, tile) {
      const state = api.getCommittedState();
      const plan = engine.plan(state, recipe, members, previous);
      if (!plan.ok) return false;
      const token = port.begin(api.getRevision());
      if (!token) return false;
      try {
        if (!port.preview(token, plan.decorations).ok) return false;
        return port.applyRecipe(token, recipe, members, tile).ok;
      } finally {
        if (api.getInteraction()?.token === token) api.cancelInteraction(token, 'placement');
      }
    }
    function announce(type, verb) {
      const pieces = api.getState().decorations;
      const n = pieces.filter(p => p.type === type).length;
      tell(catalog.get(type).name + ' ' + verb + ', ' + n + ' on your cake.');
    }
    function choose(choice, card, addOne) {
      const type = choice.type, def = catalog.get(type);
      if (!def) return false;
      if (api.isDesignTransactionActive()) return true;
      const group = port.arrangements().at(-1);
      const existing = api.getCommittedState().decorations.filter(p => p.type === type).at(-1);
      const variant = existing?.variant || def.defaultVariant;
      const row = { type, variant, quantity:1, scale:sizes.scale(type,variant,level) };
      if (existing?.tint) row.tint = existing.tint;
      let added = false;
      if (format !== 'individual' && ['flowers','foliage'].includes(def.category)) {
        const rows = group?.recipe.rows || [];
        const match = rows.find(r => recipes.key(r) === recipes.key(row));
        if (match) match.quantity++;
        else rows.push(row);
        const members = group?.ids || [];
        const preset = recipes.formats.find(f => f.id === format);
        const minimum = format === 'cascade' ? Math.max(2, api.getState().tiers) : preset.minimum;
        const kind = members.length + 1 < minimum ? 'cluster' : format;
        added = place({format:kind,rows}, members, group?.recipe.format, type);
      }
      if (!added) added = addOne(variant);
      if (added) {
        global.BuilderFeedback('');
        announce(type, 'added');
        const newest = api.getState().decorations.at(-1);
        if (newest) document.dispatchEvent(new CustomEvent('builder:piece-added',{detail:newest.id}));
      }
      return true;
    }
    function remove(type, all = false) {
      const state = api.getState();
      const last = state.decorations.filter(p => p.type === type).at(-1);
      if (!last) return;
      const next = state.decorations.filter(p => all ? p.type !== type : p.id !== last.id);
      api.setState({...state, decorations:next}, {tile:all ? undefined : type});
      announce(type, 'removed');
    }
    function syncFormat() {
      const state = api.getCommittedState();
      if (!recipes.available(format,state)) format = 'cluster';
      for (const el of byId('formats').children) el.hidden = !recipes.available(el.dataset.format,state);
      formatGroup(el => el.dataset.format === format);
      byId('format-current').textContent = recipes.formats.find(f => f.id === format).name;
      byId('placement-choice').hidden = editing || state.tiers === 1 || format !== 'individual';
    }
    function arrange(kind) {
      const state = api.getState(), rows = new Map();
      for (const p of state.decorations) {
        const def = catalog.get(p.type);
        if (!def) return false;
        const row = {type:p.type,variant:p.variant || def.defaultVariant,scale:p.scale || 1,quantity:1};
        if (p.tint) row.tint = p.tint;
        const id = recipes.key(row);
        if (rows.has(id)) rows.get(id).quantity++;
        else rows.set(id,row);
      }
      if (!rows.size || kind === 'individual') return false;
      const recipe = {format:kind, rows:[...rows.values()]};
      return place(recipe,state.decorations.map(p=>p.id),format);
    }
    for (const f of recipes.formats) {
      const control = button(f.name, () => {
        if (api.getState().decorations.length && f.id !== 'individual' && !arrange(f.id))
          byId('arrange-note').textContent = 'This layout needs different pieces or more room. Your cake is unchanged.';
        else byId('arrange-note').textContent = '';
        format = f.id;
        syncFormat();
      });
      control.dataset.format = f.id;
      control.prepend(diagram(f.id,api.getState().shape === 'square'));
      byId('formats').append(control);
    }
    byId('rearrange').onclick = () => {
      const state = api.getState(), before = api.getRevision();
      const formats = recipes.formats.filter(f => recipes.available(f.id,state) && f.id !== 'individual');
      const start = formats.findIndex(f => f.id === format);
      for (let i=1; i<=formats.length; i++) {
        const next = formats[(start+i)%formats.length];
        if (arrange(next.id) && api.getRevision() !== before) {
          format = next.id;
          syncFormat();
          tell('Arranged as ' + next.name);
          return;
        }
      }
      global.BuilderFeedback('No other layout fits these pieces. Try a smaller size.');
    };
    function openEditor(origin, id) {
      opener = origin;
      editing = Boolean(id);
      if (id) api.selectDecoration(id);
      byId('editor-title').textContent = editing ? 'Edit pieces' : 'Arrange your cake';
      byId('composer').hidden = byId('size-picker').hidden = editing;
      byId('piece-list').hidden = !editing;
      byId('piece-list').open = editing;
      byId('format-picker').open = !editing;
      byId('arrange-note').textContent = '';
      syncFormat();
      if (editing) byId('placement-choice').hidden = true;
      editor.showModal();
      editor.scrollTop = 0;
    }
    byId('arrange').onclick = e => openEditor(e.currentTarget);
    byId('edit-pieces').onclick = e => {
      const s = api.getState();
      openEditor(e.currentTarget, s.selectedId || s.decorations.at(-1)?.id);
    };
    byId('close-editor').onclick = () => editor.close();
    editor.addEventListener('close', () => {
      // Native dialog focus can return before this queued event. Don't steal
      // focus back if the visitor has already moved to the next control.
      if (editor.open) return;
      if (document.activeElement === document.body || editor.contains(document.activeElement))
        (opener?.isConnected && !opener.disabled ? opener : byId('arrange')).focus({preventScroll:true});
      editing = false;
    });
    byId('clear-pieces').onclick = () => {
      api.setState({...api.getState(), decorations:[],selectedId:null});
      tell('All decorations removed.');
      tabs[0].focus({preventScroll:true});
    };
    function counter(type, isChip) {
      const name = catalog.get(type).name;
      const controls = node('div'), amount = node('span');
      controls.className = isChip ? 'tray-chip' : 'tile-count';
      const plus = button('+',()=>tiles.get(type).card.click(),'Add another '+name);
      const minus = button('−',()=>remove(type),'Remove one '+name);
      if (isChip) {
        const edit = button('',()=>openEditor(edit,api.getState().decorations.find(p=>p.type===type).id),'Edit '+name);
        edit.append(amount);
        controls.append(edit,minus,plus,button('×',()=>remove(type,true),'Remove all '+name));
      } else controls.append(minus,amount,plus);
      return {controls,amount};
    }
    for (const card of palette.querySelectorAll('[data-family]')) {
      const type = card.dataset.family;
      const family = catalog.get(type);
      if (!family) continue;
      const variants = Object.keys(family.variants).length;
      if (variants > 1) {
        const hint = node('span');
        hint.className = 'cake-interface__variants';
        hint.textContent = variants + ' styles';
        card.append(hint);
        card.setAttribute('aria-description', hint.textContent + '. Choose a style in Edit pieces after adding.');
      }
      const tile = node('div'), count = counter(type,false);
      tile.className = 'flower-tile';
      card.before(tile);
      tile.append(card,count.controls);
      tiles.set(type,{...count,card,tile});
    }
    function refresh() {
      const state = api.getState(), totals = new Map();
      for (const piece of state.decorations) totals.set(piece.type,(totals.get(piece.type)||0)+1);
      for (const [type, entry] of tiles) {
        const qty = totals.get(type) || 0;
        if (entry.card.dataset.placed !== String(qty)) {
          entry.card.dataset.placed = qty;
          entry.card.setAttribute('aria-label','Add '+catalog.get(type).name+(qty?', '+qty+' on cake':''));
          entry.amount.textContent = qty;
          if (!qty && entry.controls.contains(document.activeElement)) entry.card.focus({preventScroll:true});
          entry.controls.hidden = !qty;
        }
        if (qty && !badges.has(type)) {
          const item = counter(type,true);
          badges.set(type,item);
          chips.append(item.controls);
          global.BuilderMotion?.chip(item.controls, true);
        }
        const badge = badges.get(type);
        if (!badge) continue;
        if (!qty) {
          if (badge.controls.contains(document.activeElement)) tabs[0].focus({preventScroll:true});
          global.BuilderMotion?.chip(badge.controls, false);
          badge.controls.remove();
          badges.delete(type);
        } else badge.amount.textContent = catalog.get(type).name+' ×'+qty;
      }
      const total = state.decorations.length;
      tabs[0].textContent = 'Flowers' + (total ? ' · '+total : '');
      tabs[1].textContent = 'Message' + (state.message ? ' · 1' : '');
      byId('edit-pieces').disabled = byId('rearrange').disabled = !total;
      byId('edit-pieces').title = byId('rearrange').title = total ? '' : 'Add a decoration first';
      if (editor.open && editing && !total) editor.close();
      if (editor.open && editing && !state.selectedId && total) byId('decoration-list').querySelector('button')?.focus({preventScroll:true});
      if (editor.open && !editing) byId('piece-list').hidden = true;
      syncFormat();
    }
    function switchTab(next) {
      if (section !== next && !byId('subtabs').hidden) scroll[section] = scroller.scrollTop;
      section = next;
      tabs.forEach((tab,i)=>{
        tab.setAttribute('aria-selected',String(i===next));
        tab.tabIndex = i===next ? 0 : -1;
        document.getElementById(tab.getAttribute('aria-controls')).hidden = i!==next;
      });
      tray.hidden = api.getStep() !== 3 || section !== 0;
      scroller.scrollTop = scroll[next];
    }
    tabs.forEach((tab,i)=>{
      tab.onclick = () => switchTab(i);
      tab.onkeydown = event => {
        if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
        event.preventDefault();
        const to = event.key==='Home' ? 0 : event.key==='End' ? 1 : 1-i;
        switchTab(to);
        tabs[to].focus({preventScroll:true});
      };
    });
    scroller.addEventListener('scroll', () => {
      if (api.getStep() === 3) scroll[section] = scroller.scrollTop;
    });
    document.addEventListener('builder:change',refresh);
    refresh();
    switchTab(0);
    return {choose, level:()=>level, refresh, step(index, message) {
      byId('subtabs').hidden = index!==3;
      tray.hidden = index!==3 || section!==0;
      if (index===3) switchTab(message ? 1 : section);
    }};
  }
  global.BuilderComposer = Object.freeze({mount});
})(window);
