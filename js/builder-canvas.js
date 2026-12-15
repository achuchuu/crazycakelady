// Screen-space controls for the active instance. The builder owns all edits,
// validation, selection, history and persistence, including during a drag.
(function (global) {
  'use strict';
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const wrap = degrees => ((Math.round(degrees) % 360) + 360) % 360;
  const variantOf = p => global.DecorationCatalog.variant(global.DecorationCatalog.get(p.type), p.variant);

  function begin(tool, piece, start, anchor, box, touch) {
    if (tool === 'resize') {
      const profile = global.DecorationSizes.profile(piece.type, piece.variant);
      const scales = [...new Set([...profile, piece.scale])].sort((a,b) => a-b);
      const origin = scales.indexOf(piece.scale);
      const radius = Math.hypot(box.right-box.left, box.bottom-box.top)/2;
      const dx = start.x-(box.left+box.right)/2, dy = start.y-(box.top+box.bottom)/2;
      const distance = Math.hypot(dx, dy) || 1;
      // Fixed CSS travel per interval, proportional to projected scale change.
      // A custom starting scale is only a return-to-origin stop for this gesture.
      const stops = [0];
      for (let i=1; i<scales.length; i++) {
        const travel = radius * (scales[i]-scales[i-1])/piece.scale;
        stops.push(stops[i-1] + clamp(travel, touch ? 18 : 14, 30));
      }
      let index = origin;
      return at => {
        const travel = stops[origin] + ((at.x-start.x)*dx + (at.y-start.y)*dy)/distance;
        while (index+1<stops.length && travel > (stops[index]+stops[index+1])/2 + 2) index++;
        while (index && travel < (stops[index]+stops[index-1])/2 - 2) index--;
        return { scale: scales[index] };
      };
    }
    if (tool === 'tilt') {
      const limit = variantOf(piece).behavior.manualTiltDegrees;
      return at => ({ tilt: clamp(Math.round(piece.tilt+(start.y-at.y)/2), -limit, limit) });
    }
    // Screen y grows down. The local attachment basis rotates positively
    // around its outward normal, on both the wall and the top.
    const angle = at => Math.atan2(anchor.y-at.y, at.x-anchor.x);
    let previous = angle(start), turn = 0;
    return at => {
      if (Math.hypot(at.x-anchor.x, at.y-anchor.y) > 4) {
        const current = angle(at), delta = current-previous;
        turn += Math.atan2(Math.sin(delta), Math.cos(delta));
        previous = current;
      }
      return { rotation: wrap(piece.rotation + turn*180/Math.PI) };
    };
  }

  function layout(box, width, height, target) {
    const x = (box.left+box.right)/2, y = (box.top+box.bottom)/2;
    const margin = target/2+3;
    const half = Math.min(width/2-margin, Math.max(target+1, (box.right-box.left)/2+9));
    const middle = clamp(x, margin+half, width-margin-half);
    const step = target+1;
    let top = clamp(Math.min(box.top-10,y-target), margin, height-margin-step);
    let bottom = clamp(Math.max(box.bottom+10,y+target), top+step, height-margin);
    // Keep the picked center clear even against the viewport rim.
    const room = margin+step+target/2+2;
    if (y-top < target/2 && height-y >= room) {
      top = Math.max(margin,y+target/2+2);
      bottom = Math.max(bottom,top+step);
    } else if (bottom-y < target/2 && y >= room) {
      bottom = y-target/2-2;
      top = Math.min(top,bottom-step);
    }
    const columns = [middle-half, middle, middle+half];
    // On short phones a 44px handle can cover the entire visible mesh.
    // Split the affected row around the grab point, keeping full hit areas.
    function row(at, preferLeft) {
      const gap = target/2 + 12;
      if (Math.abs(y-at) >= gap || columns.every(cx => Math.abs(cx-x) >= gap)) return columns;
      const left = Math.max(0, 1 + Math.floor((x-gap-margin)/step));
      const right = Math.max(0, 1 + Math.floor((width-margin-x-gap)/step));
      if (left + right < 3) return columns;
      const count = clamp(preferLeft ? 2 : 1, Math.max(0,3-right), Math.min(3,left));
      return columns.map((_,i) => i<count ? x-gap-step*(count-i-1) : x+gap+step*(i-count));
    }
    return { left: columns[0], middle, right: columns[2], top, bottom,
      topRow: row(top,true), bottomRow: row(bottom,false) };
  }

  function mount({ colors, resize, edit, remove, deselect, canEdit, inDecorate }) {
    const el = id => document.getElementById('cake-'+id);
    const layer = el('decoration-handles'), viewport = el('viewport'), outline = el('piece-outline');
    const color = el('piece-color'), panel = el('color-popover'), custom = el('custom-tint');
    const tilt = el('lean-piece'), hint = el('transform-hint');
    const buttons = [el('resize-nw'),el('turn-piece'),el('trash'),color,tilt,el('resize-se')];
    let selected = null;
    function close(focus=false) {
      if (panel.hidden) return;
      panel.hidden = true;
      color.setAttribute('aria-expanded','false');
      if (focus && !layer.hidden) color.focus({preventScroll:true});
    }
    const palette = el('piece-swatches');
    for (const item of colors) {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = item.name;
      b.setAttribute('aria-label',item.name);
      b.style.setProperty('--pigment',item.hex);
      b.addEventListener('click', () => { if (canEdit()) edit({ tint:item.hex }); });
      palette.append(b);
    }
    color.addEventListener('click', () => {
      if (!panel.hidden) return close(true);
      if (!canEdit()) return;
      panel.hidden=false;
      color.setAttribute('aria-expanded','true');
      (palette.querySelector('[aria-pressed=true]') || palette.firstElementChild || custom).focus({ preventScroll:true });
    });
    el('close-tint').addEventListener('click', () => close(true));
    el('original-tint').addEventListener('click', () => { if (canEdit()) edit({ tint:null }); });
    // Require the same selection at press and release. An aborted transform
    // or second contact over the bin must never turn into a removal.
    const trash = el('trash');
    let pressedId;
    trash.addEventListener('pointerdown', event => {
      pressedId = event.isPrimary && canEdit() ? selected?.id : null;
    });
    trash.addEventListener('pointercancel', () => { pressedId=null; });
    trash.addEventListener('click', event => {
      if (selected && (!event.detail || pressedId===selected.id) && canEdit()) remove();
      pressedId=null;
    });
    function outside(event) {
      if (!panel.hidden && !panel.contains(event.target) && !color.contains(event.target)) close();
    }
    document.addEventListener('pointerdown', outside, true);
    // WebKit can focus the viewport between pressing and releasing a swatch.
    document.addEventListener('focusin', event=>{ if (event.target!==viewport) outside(event); });
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (event.target.closest?.('dialog[open],[popover]')) return;
      if (event.key==='Escape' && !panel.hidden) {
        event.preventDefault(); close(true); return;
      }
      if (!selected || !canEdit() || event.target.isContentEditable ||
          event.target.closest?.('input,textarea,select,[role=textbox],[contenteditable]')) return;
      if (event.key==='Escape') { event.preventDefault(); deselect(); }
      else if (inDecorate() && (event.key==='Delete' || event.key==='Backspace')) { event.preventDefault(); remove(); }
    });
    for (const button of buttons.filter(b=>b.dataset.tool)) {
      const step = sign => {
        if (!selected || !canEdit()) return;
        if (button.dataset.tool==='resize') resize(sign);
        else if (button===tilt) {
          const limit = variantOf(selected).behavior.manualTiltDegrees;
          edit({ tilt:clamp(selected.tilt+sign,-limit,limit) });
        } else edit({ rotation:wrap(selected.rotation-sign) });
      };
      button.addEventListener('keydown', event => {
        if (!['ArrowRight','ArrowUp','ArrowDown','ArrowLeft'].includes(event.key)) return;
        event.preventDefault();
        step(['ArrowRight','ArrowUp'].includes(event.key) ? 1 : -1);
      });
      button.addEventListener('click',event=>{ if (!event.detail) step(1); });
    }
    function position(piece, box, label) {
      const w = viewport.clientWidth, h = viewport.clientHeight;
      const target = 44;
      if (!piece || !box || box.bottom<0 || box.right<0 || box.top>h || box.left>w ||
          w<target*3+10 || h<target*2+10) {
        if (!layer.hidden) {
          if (layer.contains(document.activeElement)) viewport.focus({preventScroll:true});
          close(); layer.hidden=true;
        }
        selected=null;
        return;
      }
      if (selected?.id!==piece.id || selected?.type!==piece.type || selected?.variant!==piece.variant) close();
      selected=piece;
      layer.hidden=false;
      const variant = variantOf(piece);
      if (layer.dataset.id!==piece.id || layer.dataset.pieceType!==piece.type || layer.dataset.pieceVariant!==variant.id || layer.dataset.tint!==(piece.tint || '')) {
        layer.dataset.id=piece.id;
        layer.dataset.pieceType=piece.type;
        layer.dataset.pieceVariant=variant.id;
        layer.dataset.tint=piece.tint || '';
        layer.setAttribute('aria-label','Edit '+label);
        tilt.hidden=!variant.behavior.manualTiltDegrees;
        color.hidden=!variant.tintMaterial;
        if (color.hidden) close();
        else {
          const hex=piece.tint || global.CakeDecorationAssets.tintHex(variant);
          color.style.setProperty('--pigment',hex);
          if (custom.value.toLowerCase()!==hex.toLowerCase()) custom.value=hex;
          el('original-tint').disabled=!piece.tint;
          colors.forEach((item,i)=>palette.children[i].setAttribute('aria-pressed',String(hex.toLowerCase()===item.hex.toLowerCase())));
        }
      }
      const level=global.DecorationSizes.level(piece);
      if (layer.dataset.level!==level) layer.dataset.level=level;
      const at = layout(box,w,h,target);
      const place = (node,x,y) => {
        node.style.left=x+'px';
        node.style.top=y+'px';
      };
      place(outline,box.left-4,box.top-4);
      outline.style.width=(box.right-box.left+8)+'px';
      outline.style.height=(box.bottom-box.top+8)+'px';
      buttons.forEach((node,i)=>place(node,(i<3?at.topRow:at.bottomRow)[i%3],i<3?at.top:at.bottom));
      place(hint,at.middle,at.top>target+14 ? at.top-target/2-15 : at.bottom+target/2+15<h ? at.bottom+target/2+15 : at.top+target/2+14);
      // Leave the piece visible while choosing a tint. On a very short
      // screen use the edge with more space, retaining all actions.
      const panelHalf=Math.min(w/2-4,185);
      panel.style.width=panelHalf*2+'px';
      const below = h-at.bottom >= at.top;
      const panelY = below ? at.bottom+target/2+58 : at.top-target/2-58;
      place(panel,clamp(at.middle,panelHalf+3,w-panelHalf-3),clamp(panelY,55,h-55));
    }
    function describe(text) { hint.hidden=!text; hint.textContent=text || ''; }
    return { position, describe };
  }
  global.BuilderCanvas = Object.freeze({ begin, layout, mount });
})(window);
