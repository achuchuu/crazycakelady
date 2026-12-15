// shares the menu and common controls across the editor
import { DecorationCatalog } from '../logic/decorations.js';
import { DecorationPlacement } from '../logic/placement.js';

let context, menu;

function setContext(options) {
  context = options;
  menu = options.menu;
}

const assetCatalog = DecorationCatalog;
const placement = DecorationPlacement;
const $ = id => document.getElementById(id);
const listen = (id, type, fn) => $(id)?.addEventListener(type, fn);
const say = text => context.feedback(text);
const placementStatus = text => context.feedback(text,
  $('cake-decoration-placement-status') ? 'cake-decoration-placement-status' : 'cake-tools-status');

function button(text, onClick) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  if (onClick) element.addEventListener('click', onClick);
  return element;
}

export { $, menu, context, listen, placementStatus, placement, setContext, button, say, assetCatalog };
