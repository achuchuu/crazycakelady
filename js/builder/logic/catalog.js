// adds display names and price details to the menu choices
import { cakeOptions } from '../data/catalog.js';
import { servings } from './servings.js';

export const BuilderCatalog = Object.freeze({
  ...cakeOptions,
  servings,
  tallExtra(prices) {
    const base = profile => prices?.formats?.find(row => row.tiers === 1 && row.profile === profile)?.amount;
    return base('tall') - base('standard');
  },
  finishName(name) { return name === 'Fine ridges' ? 'Ridges' : name.replace(/-inspired$/, ''); },
});
