import { $, button, menu, listen, say } from '../bindings.js';
import { BuilderChoices } from '../components/choices.js';
import { setState, getState } from '../../state/store.js';
import { catalog } from '../../logic/menu.js';

function option(select, value, text) {
  const element = document.createElement('option');
  element.value = value;
  element.textContent = text;
  select.appendChild(element);
}
const choiceGroups = [];
function priceNote(amount) {
  return amount > 0 ? '+₱' + amount.toLocaleString('en-PH') : '';
}
function visualChoices(id, selectId, items, key, kind) {
  const host = $(id), select = $(selectId);
  if (!host || !select) return;
  const choices = [];
  const sync = BuilderChoices?.group(host);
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
    } else if (BuilderChoices) {
      artwork = BuilderChoices.flavor(kind, item);
    }
    const control = BuilderChoices
      ? BuilderChoices.card(host, value, name, action, artwork, extra) : button(name, action);
    control.className = 'cake-builder__choice';
    if (!BuilderChoices) host.appendChild(control);
    choices.push({ value, control });
  }
  if (choices.length) { select.hidden=true; choiceGroups.push({key,choices,sync}); }
}
function mountFlavors() {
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

}

export { option, priceNote, mountFlavors, choiceGroups };
