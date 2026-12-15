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

  global.BuilderChoices = { group };
})(window);
