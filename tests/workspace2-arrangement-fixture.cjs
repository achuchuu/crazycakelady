const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
function context() {
  const window = {};
  for (const file of ['js/cake-models.js', 'js/decoration-pack-data.js', 'js/decoration-catalog.js',
    'js/cake-decoration-assets.js', 'js/decoration-contact-data.js', 'js/decoration-placement.js',
    'js/decoration-arrangements.js', 'js/decoration-groups.js', 'js/decoration-arrangement-session.js',
    'tests/workspace2-arrangement-reference-host.js'])
    vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), { window }, { filename: file });
  return window;
}
const plain = x => JSON.parse(JSON.stringify(x));
const cake = (shape = 'round', tiers = 1) => ({ shape, tiers, heightProfile: 'standard', color: '#F9D1D1',
  weight: '1kg', frosting: 'smooth', message: '', messageStyle: 'plaque', decorations: [], notes: '' });
const ids = (n, prefix = 'test') => Array.from({ length: n }, (_, i) => prefix + '-' + i);
function plan(engine, state, recipe, prefix) {
  const description = engine.describe(recipe, state);
  return description.ok ? engine.plan(state, recipe, ids(description.quantity, prefix)) : description;
}
module.exports = { context, plain, cake, ids, plan };
