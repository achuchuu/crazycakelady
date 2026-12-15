// builds the sponge, filling and finish choices
import { $, menu, listen, say } from '../bindings.js';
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

// keep the text menu in sync with the picture cards
function visualChoices(id, selectId, items, key, kind) {
  const host = $(id), select = $(selectId);
  if (!host || !select) return;
  const choices = [];
  const sync = BuilderChoices.group(host, null, '', item => {
    setState({ ...getState(), [key]: item.dataset.value });
  });
  for (const item of items) {
    const value = item.id;
    const name = kind === 'finish' && catalog ? catalog.finishName(item.name) : item.name;
    const extra = kind === 'flavor' ? '' : priceNote(item.extra);
    let artwork;
    if (kind === 'finish') {
      const art = document.createElement('img');
      art.alt = '';
      art.width = 320;
      art.height = 178;
      art.loading = 'lazy';
      art.setAttribute('data-finish', value);
      artwork = document.createElement('span');
      artwork.className = 'cake-studio__sample';
      artwork.appendChild(art);
    } else {
      artwork = BuilderChoices.flavor(kind, item);
    }
    const control = BuilderChoices.card(host, value, name, artwork, extra);
    control.className = 'cake-builder__choice';
    choices.push({ value, control });
  }
  if (choices.length) {
    select.hidden = true;
    choiceGroups.push({ key, choices, sync });
  }
}

// show the included fillings first without changing their saved ids
function mountFlavors() {
  visualChoices('cake-flavor-choices', 'cake-flavor', catalog?.flavors || [], 'flavor', 'flavor');
  const fillingCards = [...(menu.fillings || [])].sort((a, b) => a.extra - b.extra);
  visualChoices('cake-filling-choices', 'cake-filling-options', fillingCards, 'filling', 'filling');
  visualChoices('cake-finish-choices', 'cake-frosting', menu.frostings, 'frosting', 'finish');
  if ($('cake-coating-spec')) {
    $('cake-coating').hidden = true;
  }
  for (const [id, key, items] of [
    ['cake-message-lettering', 'messageLettering', catalog?.lettering],
    ['cake-message-color', 'messageColor', catalog?.messageColors]
  ]) {
    if (!$(id)) continue;
    for (const item of items || []) option($(id), item.id, item.name);
    listen(id, 'change', event => setState({ ...getState(), [key]: event.target.value }));
  }
  listen('cake-colors-reset', 'click', () => {
    const state = getState();
    setState({ ...state, tierColors: Array(catalog?.maxTiers || 3).fill(null) });
    say('All tiers now use the whole-cake solid color.');
  });
}

export { option, priceNote, mountFlavors, choiceGroups };
