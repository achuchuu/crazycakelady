/* Workspace 5 test-only bridge: actual production state, placement, UI handlers,
 * codec and persistence; mocked DOM, renderer, localStorage and file boundaries.
 * No browser layout, GPU performance, download or physical input is simulated
 * as a verified customer outcome. Never include this helper in builder.html. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { createHost } = require('./builder-state-host.cjs');
const { MemoryStorage } = require('./persistence-harness.cjs');
const root = path.resolve(__dirname, '../..');
const code = file => fs.readFileSync(path.join(root, file), 'utf8');
function createIntegratedHost() {
  // Placement must load after the asset adapter, as it does in builder.html.
  // The state host respects that order. Only defer Workspace initialization
  // until this fixture has supplied native JSON/file APIs and its storage double.
  const prefix = ['js/ccl-design-json.js', 'js/builder-design-codec.js', 'js/builder-persistence.js'].map(code).join('\n');
  const h = createHost({ overrides: {
    'js/builder.js': prefix + '\n' + code('js/builder.js'),
    'js/builder-workspace.js': '/* Deferred by the test host, not changed in production. */'
  } });
  Object.assign(h.context, { TextEncoder, TextDecoder, URL, Blob, Uint8Array, btoa, atob, setTimeout, clearTimeout });
  h.window.document = h.document; h.window.crypto = webcrypto;
  h.storage = new MemoryStorage(); h.window.localStorage = h.storage;
  h.evaluateFile = file => vm.runInContext(code(file), h.context, { filename: file });
  h.evaluateFile('js/builder-workspace.js');
  h.close = () => h.renderer.dispose();
  return h;
}
module.exports = { createIntegratedHost, root };
