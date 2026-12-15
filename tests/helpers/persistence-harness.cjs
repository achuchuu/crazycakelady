/* Reuse the repository's maintained mocked GL/DOM host without registering its tests.
 * Only test-host evaluation is intercepted; application files are never rewritten here.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const modules = ['decoration-pack-data', 'decoration-catalog', 'cake-decoration-assets',
  'decoration-contact-data', 'ccl-design-json', 'builder-design-codec', 'builder-persistence'];
const fakeTest = () => {};
fakeTest.skip = () => {};
const vmProxy = {
  ...vm,
  runInContext(source, context, options) {
    if (source.startsWith('/* Crazy Cake Lady') && source.includes('const MAX_DECORATIONS = 20;')) {
      Object.assign(context, { TextEncoder, TextDecoder, URL, Blob, Uint8Array, btoa, atob, setTimeout, clearTimeout });
      context.window.document = context.document;
      context.window.crypto = webcrypto;
      for (const file of modules) vm.runInContext(fs.readFileSync(path.join(root, 'js', file + '.js'), 'utf8'), context);
    }
    return vm.runInContext(source, context, options);
  }
};
const harnessSource = fs.readFileSync(path.join(root, 'tests/cake-renderer.test.cjs'), 'utf8');
const sandboxModule = { exports: {} };
new Function('require', 'module', 'exports', '__dirname', '__filename', 'process', 'Buffer',
  harnessSource + '\nmodule.exports = { mountBuilder, Element };')(
  id => id === 'node:test' ? fakeTest : id === 'node:vm' ? vmProxy : require(id),
  sandboxModule, sandboxModule.exports, path.join(root, 'tests'), path.join(root, 'tests/cake-renderer.test.cjs'), process, Buffer);

class MemoryStorage {
  values = new Map();
  failWrite = false;
  failRead = false;
  get length() { return this.values.size; }
  key(i) { return [...this.values.keys()][i] ?? null; }
  getItem(key) { if (this.failRead) throw new DOMException('blocked', 'SecurityError'); return this.values.get(key) ?? null; }
  setItem(key, value) { if (this.failWrite) throw new DOMException('full', 'QuotaExceededError'); this.values.set(key, String(value)); }
  removeItem(key) { if (this.failWrite) throw new DOMException('blocked', 'SecurityError'); this.values.delete(key); }
}
async function mount(options = {}) {
  const h = await sandboxModule.exports.mountBuilder({ catalog: true, team: true, phase5: true });
  h.storage = new MemoryStorage(); h.window.localStorage = h.storage;
  if (options.workspace) vm.runInContext(fs.readFileSync(path.join(root, 'js/builder-workspace.js'), 'utf8'), h.context);
  return h;
}
function makeState(h, count = 20) {
  const initial = h.api.getState();
  const variants = h.window.DecorationCatalog.entries.flatMap(definition =>
    Object.values(definition.variants).map(variant => ({ definition, variant })));
  // Only 20 at a time pass through the real pure normalizer. Larger fixtures
  // are synthetic transport snapshots; they are never loaded into production.
  const pieces = [];
  for (let at = 0; at < count; at += 20) {
    const batch = Array.from({ length: Math.min(20, count - at) }, (_, offset) => {
      const i = at + offset, { definition, variant } = variants[i % variants.length];
      const side = i % 3 === 0 && variant.placement.surfaces.includes('side');
      return { id: 'ws3-piece-' + i, type: definition.id, variant: variant.id,
        tier: i % 5 + 1, surface: side ? 'side' : 'top', x: 23.45678901234567 + i % 41,
        y: 32.12345678901234 + i % 23, ...(side ? { u: (i % 37 + .123456789) / 38, v: .4321987654321 } : {}),
        scale: (variant.placement.suggestedScaleRange[0] + variant.placement.suggestedScaleRange[1]) / 2,
        rotation: i * 17 % 360, tilt: variant.placement.suggestedTiltDegrees ? 7 : 0,
        ...(variant.tintMaterial ? { tint: '#A17B69' } : {}) };
    });
    pieces.push(...h.api.normalizeDesign({ ...initial, tiers: 5, heightProfile: 'standard', decorations: batch }).decorations);
  }
  return { ...initial, shape: 'round', tiers: 5, heightProfile: 'standard', edibility: 'bottom-only',
    flavor: 'carrot', ganache: 'chocolate', coating: 'rice-paste-fondant', weight: '3kg', filling: 'ube',
    color: '#ABCDEF', tierColors: ['#112233', null, '#556677', '#8899AA', '#CCDDEE'],
    frosting: 'smooth', message: 'Happy Birthday \ud83c\udf82 Zo\u00eb', messageStyle: 'piped',
    messageLettering: 'simple', messageColor: 'ivory', notes: 'PRIVATE-NOTES-SENTINEL-4821',
    decorations: pieces, selectedId: pieces[0]?.id ?? null };
}
const plain = value => JSON.parse(JSON.stringify(value));
module.exports = { mount, makeState, plain, MemoryStorage, root };
