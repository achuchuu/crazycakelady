/* Enhance native inputs after the state owner has filled them. */
(function (global) {
  'use strict';
  const { group, card, chip } = global.BuilderChoices;
  const catalog = global.BuilderCatalog;
  const $ = id => document.getElementById('cake-' + id);
  const extra = n => n > 0 ? '+₱' + n.toLocaleString('en-PH') : '';

  function diagram(shape, tiers) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 64 52');
    if (shape) {
      svg.innerHTML = shape === 'round'
        ? '<circle cx="32" cy="26" r="22"/><circle cx="32" cy="26" r="17" class="icing"/>'
        : '<rect x="11" y="5" width="42" height="42" rx="5"/><rect x="16" y="10" width="32" height="32" rx="3" class="icing"/>';
    } else {
      for (let i = 0; i < tiers; i++) {
        const x = 4 + 4 * i, y = 40 - 8 * i;
        svg.innerHTML += '<rect x="' + x + '" y="' + y + '" width="' + (64-2*x) + '" height="8" rx="2"/>';
      }
    }
    return svg;
  }
  function mount(root) {
    const prices = typeof PRICES === 'undefined' ? null : PRICES;
    const updates = [];
    function radios(id, label, variant, decorate = () => {}) {
      const select = $(id);
      const host = document.createElement('div');
      host.id = select.id + '-cards';
      const sync = group(host, label, variant);
      for (const option of select.options) {
        if (!option.value && id !== 'ganache') continue;
        const [title, price] = option.textContent.split(' — ');
        const item = card(host, option.value, title, () => {
          select.value = option.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }, null, price);
        decorate(item, option.value);
      }
      select.after(host);
      select.hidden = true;
      updates.push(() => sync(item => item.dataset.value === select.value));
      return host;
    }
    radios('shape-options', 'Shape', 'cake-studio__shapes', (item, value) => {
      item.dataset.shape = value;
      item.prepend(diagram(value));
    });
    radios('tier-options', 'Tiers', 'design-tiers', (item, value) => {
      item.firstChild.textContent = value;
      item.prepend(diagram(null, Number(value)));
      const amount = prices?.formats?.find(row => row.tiers === Number(value) && row.profile === 'standard')?.amount;
      if (amount > 0) {
        const small = document.createElement('small');
        small.textContent = '₱' + amount / 1000 + 'k';
        item.append(small);
      }
    });
    const height = $('height-profile');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.id = 'cake-tall';
    toggle.setAttribute('role', 'switch');
    toggle.textContent = 'Tall cake';
    const premium = extra(catalog.tallExtra(prices));
    if (premium) toggle.append(chip(premium));
    height.hidden = true;
    height.after(toggle);
    toggle.addEventListener('click', () => global.Builder.changeStructure({
      heightProfile: height.value === 'tall' ? 'standard' : 'tall'
    }));
    const tierNote = $('tier-note');
    const normal = tierNote.querySelector('p');
    // An existing all-edible or unspecified design must retain its selection.
    const edible = $('edibility');
    updates.push(state => {
      toggle.setAttribute('aria-checked', String(state.heightProfile === 'tall'));
      tierNote.hidden = state.tiers === 1;
      normal.hidden = state.edibility !== 'bottom-only';
      edible.hidden = !normal.hidden;
    });
    radios('weight-options', 'How many people?', 'design-three', (item, value) => {
      const kg = document.createElement('small');
      kg.textContent = item.textContent;
      item.firstChild.textContent = 'Serves ~' + catalog.servings(value);
      item.append(kg);
    });
    radios('ganache','Under the fondant','design-three');
    const style = radios('message-style','Style','design-three');
    style.setAttribute('aria-describedby','cake-message-help');
    radios('message-lettering','Lettering');
    radios('message-color','Letter color','design-swatches', (item, value) => {
      if (value === 'auto') return;
      item.setAttribute('aria-label', item.textContent);
      item.title = item.textContent;
      const dot = document.createElement('span');
      dot.style.backgroundColor = value === 'ivory' ? 'var(--color-cream)' : 'var(--color-text)';
      item.replaceChildren(dot);
    });
    function typeOptions() {
      const message = $('message').value;
      $('type-options').hidden = !message && $('message-lettering').value === 'serif' &&
        $('message-color').value === 'auto' && $('message-style').value === 'piped';
      const warning = $('count-warning');
      const emoji = [...message].find(c => c.length === 2 && /\p{Extended_Pictographic}/u.test(c));
      warning.hidden = !emoji;
      warning.textContent = emoji ? 'That emoji counts as 2' : '';
    }
    // maxlength may reject a keystroke without firing an input event.
    const input = $('message');
    input.addEventListener('beforeinput', event => {
      if (event.isComposing || !event.data || !event.inputType.startsWith('insert')) return;
      const replaced = input.selectionEnd - input.selectionStart;
      if (input.value.length - replaced + event.data.length > input.maxLength) {
        const warning = $('count-warning');
        warning.textContent = 'Keep your message to ' + input.maxLength + ' characters.';
        warning.hidden = false;
      }
    });
    input.addEventListener('input', typeOptions);
    input.addEventListener('blur', typeOptions);
    updates.push(typeOptions);
    function refresh() {
      const state = global.Builder.getState();
      for (const update of updates) update(state);
    }
    document.addEventListener('builder:change', refresh);
    $('color-target').addEventListener('change', refresh);
    refresh();
    const share = $('share-panel'), save = $('save-panel');
    for (const panel of [share,save]) {
      const result = document.createElement('p');
      result.className = 'hint';
      result.setAttribute('role', 'status');
      panel.append(result);
      panel.addEventListener('toggle', () => { result.textContent = ''; });
      panel.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return;
        const targets = [...panel.querySelectorAll('button:enabled,input:enabled,a[href]')].filter(el => el.offsetWidth);
        const end = event.shiftKey ? targets[0] : targets.at(-1);
        if (event.target === end) {
          event.preventDefault();
          (event.shiftKey ? targets.at(-1) : targets[0]).focus();
        }
      });
      new MutationObserver(() => {
        if (panel.matches(':popover-open')) result.textContent = [$('tools-status'),document.getElementById('tools-status')]
          .find(el => el?.textContent)?.textContent || '';
      }).observe($('interface-feedback'), { childList:true, subtree:true });
    }
  }
  global.BuilderPanels = { mount };
})(window);
