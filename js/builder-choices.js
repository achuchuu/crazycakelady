/* Presentation helpers. Selection always goes through the original Builder actions. */
(function (global) {
  'use strict';
  function group(host, label, variant = '', onArrow = item => item.click()) {
    host.setAttribute('role', 'radiogroup');
    if (label) host.setAttribute('aria-label', label);
    host.classList.add('design-choices');
    if (variant) host.classList.add(variant);
    const cards = () => [...host.children].filter(el => el.matches('button:enabled:not([hidden])'));
    function sync(isSelected) {
      const items = cards();
      const selected = items.find(isSelected);
      for (const item of items) {
        item.setAttribute('role', 'radio');
        item.setAttribute('aria-checked', String(item === selected));
        item.tabIndex = item === (selected || items[0]) ? 0 : -1;
      }
    }
    host.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const items = cards(), index = items.indexOf(event.target);
      const next = { ArrowUp: index - 1, ArrowLeft: index - 1, ArrowRight: index + 1,
        ArrowDown: index + 1, Home: 0, End: items.length - 1 }[event.key];
      if (index < 0 || next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      const item = items[(next + items.length) % items.length];
      item.focus();
      onArrow(item);
    });
    return sync;
  }

  function chip(text) {
    const note = document.createElement('span');
    note.className = 'cake-studio__option-note';
    note.textContent = text;
    return note;
  }
  function card(host, value, label, action, artwork, price) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.value = value;
    const title = document.createElement('strong');
    title.textContent = label;
    if (artwork) button.append(artwork);
    button.append(title);
    if (price) button.append(chip(price));
    button.addEventListener('click', action);
    host.append(button);
    return button;
  }
  // The same slice colors feed the cutaway and the illustrations. Shapes use
  // fixed coordinates and catalog pigments only, never user-entered strings.
  function illustration(kind, item) {
    const catalog = global.BuilderCatalog;
    const filling = kind === 'filling';
    const color = filling ? catalog.fillingIllustrations[item.id] : item.sliceColor;
    const crumb = filling ? catalog.flavors[0].sliceColor : color;
    const key = kind + '-' + item.id;
    const bands = [47, 69].map(y =>
      '<path d="M0 ' + y + ' q8 -2 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 v9 H0Z"/>').join('');
    const cream = filling ? color : '#FFF8F0';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 160 120" aria-hidden="true">
      <defs>
        <linearGradient id="wall-${key}" x2="1" y2=".5">
          <stop stop-color="#fff" stop-opacity=".18"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/>
          <stop offset="1" stop-color="#3B2418" stop-opacity=".14"/>
        </linearGradient>
        <pattern id="crumb-${key}" width="17" height="11" patternUnits="userSpaceOnUse">
          <g fill="#3B2418" opacity=".26"><ellipse cx="3" cy="3" rx="1.1" ry=".8"/><circle cx="11" cy="6" r="1"/>
          <circle cx="6" cy="9" r=".7"/><circle cx="15" cy="2" r=".65"/></g>
          <path stroke="#fff" opacity=".44" d="M6 5h1m5 3h2m-4-6h1M1 8h1"/>
        </pattern>
      </defs>
      <rect width="160" height="120" fill="#FFF8F0"/>
      <ellipse cx="80" cy="83" rx="77" ry="32" fill="#F6E1DC"/>
      <ellipse cx="80" cy="81" rx="76" ry="31" fill="#fff"/>
      <ellipse cx="80" cy="82" rx="66" ry="24" fill="#3B2418" opacity=".08"/>
      <g transform="translate(24 -5) skewY(12)">
        <rect y="34" width="83" height="58" fill="${crumb}"/>
        <rect y="34" width="83" height="58" fill="url(#crumb-${key})"/>
        <g fill="${cream}">${bands}</g>
        <rect y="34" width="83" height="58" fill="url(#wall-${key})"/>
        <path d="M0 34v-7l63-24q36-1 49 2L83 27v7Z" fill="${cream}"/>
        <path d="M0 27h83l29-22-49-2Z" fill="#fff" opacity=".25"/>
        <path d="M83 27 112 5v61Q106 82 83 92Z" fill="${cream}"/>
        <path d="M83 27 112 5v61Q106 82 83 92Z" fill="#3B2418" opacity=".24"/>
        <path d="M89 28q16-8 20-18M90 45q15-9 19-20M90 65q15-9 19-20" fill="none" stroke="#fff" stroke-width="2" opacity=".26"/>
      </g>
      <g transform="translate(101 25)" fill="${cream}" stroke="#3B2418" stroke-opacity=".14">
        <path d="M-16 4Q-19-2-10-4Q-13-9-3-11Q3-12 2-17Q10-13 10-7Q17-6 15 0C24 10-10 15-16 4Z"/>
        <path d="M-12 3Q3 6 13-2M-8-5Q1-3 7-8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-linecap="round" stroke-width="3"/>
      </g>
    </svg>`;
  }

  function flavor(kind, item) {
    const frame = document.createElement('span');
    frame.className = 'design-flavor';
    frame.innerHTML = illustration(kind, item);
    if (item.image) {
      const image = document.createElement('img');
      image.width = 400; image.height = 300; image.alt = '';
      image.loading = 'lazy';
      image.addEventListener('load', () => { image.className = 'ready'; }, { once: true });
      image.addEventListener('error', () => image.remove(), { once: true });
      image.src = item.image;
      frame.append(image);
    }
    return frame;
  }
  global.BuilderChoices = { group, card, chip, flavor, illustration };
})(window);
