/* CCL persistence services. Classic vanilla JS; no backend and no global Builder rewrite.
 * Existing saved designs stay untouched. New saves use one atomic storage key each.
 */
(function (global) {
  'use strict';
  const json = global.CCLDesignJSON, codec = global.BuilderDesignCodec;
  if (!json || !codec) throw Error('Load the CCL JSON and design codec before persistence.');
  const { requireThat: check, PersistenceError: Failure } = json;
  const LEGACY_KEY = 'ccl-saved-designs';
  const SAVE_PREFIX = 'ccl-design:v1:';
  const MAX_SAVES = 10;
  const MAX_RECORDS = 100; // Recovery/read budget; never truncate a record list.
  const record = o => o !== null && typeof o === 'object' && !Array.isArray(o);
  const byId = id => global.document?.getElementById(id);
  function storageError(error) {
    if (error instanceof Failure) return error;
    return new Failure(error?.name === 'QuotaExceededError' ? 'STORAGE_FULL' : 'STORAGE_UNAVAILABLE',
      error?.name === 'QuotaExceededError' ? 'Browser storage is full. Download a JSON design file instead.'
        : 'Browser storage is unavailable. Download a JSON design file instead.');
  }
  function randomId() {
    check(global.crypto?.getRandomValues, 'STORAGE_UNAVAILABLE', 'Secure save identifiers are unavailable. Download a JSON file instead.');
    const bytes = global.crypto.getRandomValues(new Uint8Array(16));
    return 'saved-' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }
  function createStore(options = {}) {
    const getStorage = options.getStorage || (() => global.localStorage);
    const normalize = options.normalize || (state => {
      check(typeof global.Builder?.normalizeDesign === 'function', 'LEGACY_ADAPTER_REQUIRED', 'The Builder legacy adapter is not installed.');
      return global.Builder.normalizeDesign(state);
    });
    const makeId = options.makeId || randomId;
    function storage() {
      try {
        const s = getStorage();
        check(s && typeof s.getItem === 'function' && typeof s.setItem === 'function' &&
          typeof s.removeItem === 'function' && typeof s.key === 'function', 'STORAGE_UNAVAILABLE',
        'Browser storage is unavailable. Download a JSON design file instead.');
        return s;
      } catch (error) { throw storageError(error); }
    }
    function read(key) { try { return storage().getItem(key); } catch (error) { throw storageError(error); } }
    function metadata(raw, legacy = false) {
      check(record(raw) && typeof raw.id === 'string' && raw.id.length > 0 && raw.id.length <= 80 &&
        typeof raw.name === 'string' && raw.name.trim().length > 0 && raw.name.length <= 60,
      'INVALID_SAVE', 'A saved design has invalid identity or name data. The original is retained.');
      if (!legacy) check(typeof raw.savedAt === 'string' && Number.isFinite(Date.parse(raw.savedAt)) &&
        new Date(raw.savedAt).toISOString() === raw.savedAt, 'INVALID_SAVE', 'A saved design has an invalid date.');
    }
    function readAll() {
      const output = [], ids = new Set();
      function add(item) {
        check(!ids.has(item.id), 'DUPLICATE_SAVE_ID', 'Saved designs contain an ambiguous duplicate ID. The originals are retained.');
        check(output.length < MAX_RECORDS, 'TOO_MANY_SAVES', 'Stored record count exceeds the recovery budget. No records were removed.');
        ids.add(item.id); output.push(item);
      }
      const legacyText = read(LEGACY_KEY);
      if (legacyText !== null) {
        const legacy = json.parse(legacyText);
        check(Array.isArray(legacy), 'INVALID_SAVE', 'Legacy saved designs are not a list. The original is retained.');
        check(legacy.length <= MAX_RECORDS, 'TOO_MANY_SAVES', 'Legacy saved-design list is too large. No records were removed.');
        for (const item of legacy) {
          metadata(item, true);
          const document = codec.migrateLegacy(item.state, { normalize });
          add({ id: item.id, name: item.name, savedAt: item.savedAt || '', document, origin: 'legacy' });
        }
      }
      const s = storage(); const keys = [];
      try {
        for (let i = 0, size = s.length; i < size; i++) {
          const key = s.key(i);
          if (typeof key === 'string' && key.startsWith(SAVE_PREFIX)) keys.push(key);
        }
      } catch (error) { throw storageError(error); }
      check(keys.length <= MAX_RECORDS, 'TOO_MANY_SAVES', 'Stored record count exceeds the recovery budget. No records were removed.');
      for (const key of new Set(keys)) {
        const text = read(key); if (text === null) continue;
        const item = json.parse(text); metadata(item);
        check(Object.keys(item).every(k => ['format', 'version', 'id', 'name', 'savedAt', 'document'].includes(k)) &&
          item.format === 'ccl.named-design' && item.version === 1 && key === SAVE_PREFIX + encodeURIComponent(item.id),
        'INVALID_SAVE', 'Unsupported or mismatched saved-design record. The original is retained.');
        add({ id: item.id, name: item.name, savedAt: item.savedAt, document: codec.validate(item.document), origin: 'v1' });
      }
      return output;
    }
    function save(name, document) {
      check(typeof name === 'string' && name.trim().length > 0 && name.length <= 60 && !/[\u0000-\u001f\u007f]/.test(name),
        'INVALID_NAME', 'Enter a design name of 1 to 60 characters.');
      const doc = codec.validate(document);
      check(readAll().length < MAX_SAVES, 'SAVE_LIMIT', 'You have 10 saved designs. Delete one before saving another.');
      let id, key;
      for (let attempts = 0; attempts < 8; attempts++) {
        id = makeId();
        check(typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id), 'INVALID_SAVE_ID', 'Could not create a valid save identifier.');
        key = SAVE_PREFIX + encodeURIComponent(id);
        if (read(key) === null && !readAll().some(item => item.id === id)) break;
        key = null;
      }
      check(key, 'SAVE_CONFLICT', 'Could not allocate a unique save. Try again.');
      const item = { format: 'ccl.named-design', version: 1, id, name: name.trim(),
        savedAt: new Date().toISOString(), document: doc };
      const text = json.stringify(item);
      // A new unique key never overwrites another design or a malformed legacy list.
      try { storage().setItem(key, text); } catch (error) { throw storageError(error); }
      return json.clone(item);
    }
    function load(id) {
      const item = readAll().find(value => value.id === id);
      check(item, 'SAVE_NOT_FOUND', 'This saved design was not found.');
      return codec.validate(item.document);
    }
    function remove(id) {
      const item = readAll().find(value => value.id === id);
      check(item, 'SAVE_NOT_FOUND', 'This saved design was not found.');
      if (item.origin === 'legacy') {
        const before = read(LEGACY_KEY), items = json.parse(before);
        check(items.some(value => value.id === id), 'SAVE_CONFLICT', 'The legacy save list changed. Reload it before deleting.');
        const next = json.stringify(items.filter(value => value.id !== id));
        check(read(LEGACY_KEY) === before, 'SAVE_CONFLICT', 'The legacy save list changed. Reload it before deleting.');
        try { storage().setItem(LEGACY_KEY, next); } catch (error) { throw storageError(error); }
      } else {
        try { storage().removeItem(SAVE_PREFIX + encodeURIComponent(id)); } catch (error) { throw storageError(error); }
      }
      return true;
    }
    return Object.freeze({ list: readAll, save, load, remove });
  }
  let store;
  function getStore() { return store || (store = createStore()); }
  function assertNoDraft(api) {
    check(!api.getInteraction?.() && !api.isDesignTransactionActive?.(), 'ACTIVE_EDIT', 'Finish or cancel the current edit before saving, importing, or sharing a design.');
  }
  function committedState(api) { return api.getCommittedState?.() || api.getState(); }
  function capture(api) {
    assertNoDraft(api);
    return codec.capture(committedState(api));
  }
  // A later file choice or restore can supersede a read without changing
  // the design revision (for example, choosing the current design again).
  const latestRead = new WeakMap();
  function apply(api, document) {
    check(typeof api.applyDesign === 'function' && typeof api.getDesignCapacity === 'function', 'INTEGRATION_REQUIRED',
      'The authoritative Builder persistence hooks are not installed.');
    const checked = codec.validate(document, { capacity: api.getDesignCapacity() });
    latestRead.delete(api);
    return api.applyDesign(checked);
  }
  function importText(api, text) {
    const doc = codec.parse(text, { normalize: state => api.normalizeDesign(state) });
    return apply(api, doc);
  }
  async function importFile(api, file) {
    const request = {};
    latestRead.set(api, request);
    check(file && typeof file.arrayBuffer === 'function' && Number.isSafeInteger(file.size) && file.size >= 0,
      'INVALID_FILE', 'Choose a JSON design file.');
    check(file.size <= json.DEFAULT_LIMITS.maxBytes, 'TOO_LARGE', 'This design file exceeds the 2 MiB limit.');
    const active = api.getInteraction?.();
    if (active?.mode === 'proposal') api.cancelInteraction(active.token, 'restore');
    assertNoDraft(api);
    const revision = api.getRevision?.();
    const before = revision === undefined ? codec.serialize(capture(api)) : null;
    let bytes;
    try { bytes = new Uint8Array(await file.arrayBuffer()); }
    catch { throw new Failure('FILE_READ_FAILED', 'The selected design file could not be read.'); }
    check(latestRead.get(api) === request, 'STALE_IMPORT', 'A newer design was chosen. This file was ignored.');
    check(bytes.byteLength <= json.DEFAULT_LIMITS.maxBytes, 'TOO_LARGE', 'This design file exceeds the 2 MiB limit.');
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw new Failure('INVALID_UTF8', 'The design file is not valid UTF-8.'); }
    const doc = codec.parse(text, { normalize: state => api.normalizeDesign(state) });
    const unchanged = revision === undefined ? codec.serialize(capture(api)) === before : api.getRevision() === revision;
    check(unchanged, 'STALE_IMPORT', 'Your design changed while reading the file. Import it again when ready.');
    assertNoDraft(api);
    return apply(api, doc);
  }
  function restore(api, id) { return apply(api, getStore().load(id)); }
  function applyHash(api, hash) {
    const doc = codec.decodeHash(hash, { normalize: state => api.normalizeDesign(state) });
    return doc ? apply(api, doc) : null;
  }
  // Bind deferred file actions to an immutable serialization and revision.
  // Undo back to matching bytes still invalidates an in-flight request.
  function exportSnapshot(api) {
    const revision = api.getRevision?.();
    const document = capture(api);
    const text = codec.serialize(document);
    function current() {
      assertNoDraft(api);
      check(revision === api.getRevision?.() && text === codec.serialize(capture(api)), 'STALE_DESIGN',
        'Your design changed. Create a new link or download the current design.');
    }
    return Object.freeze({ text, current, share: () => Object.freeze(codec.share(codec.toState(document), global.location.href)) });
  }
  async function downloadFile(text, filename, current) {
    const sheet = filename === 'crazy-cake-lady-complete-design.html';
    check(typeof text === 'string' && (sheet || /^[a-z0-9._-]{1,100}\.json$/i.test(filename)),
      'INVALID_DOWNLOAD', 'Invalid design-file download.');
    const unavailable = 'Download unavailable. Save in this browser or retry the download in a supported browser.';
    check(global.document?.body && typeof Blob === 'function' && typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function' && typeof URL.revokeObjectURL === 'function',
      'DOWNLOAD_UNAVAILABLE', unavailable);
    const anchor = global.document.createElement('a');
    check('download' in anchor && typeof anchor.click === 'function', 'DOWNLOAD_UNAVAILABLE', unavailable);
    let url;
    try {
      const type = sheet ? 'text/html;charset=utf-8' : 'application/json;charset=utf-8';
      url = URL.createObjectURL(new Blob([text], { type }));
      check(typeof url === 'string' && url.startsWith('blob:'), 'DOWNLOAD_UNAVAILABLE', unavailable);
      // Only dereference our local blob. A revoked URL can otherwise fail
      // silently after click(), even when the download attribute exists.
      if (global.fetch) {
        const response = await global.fetch(url);
        await response.body?.cancel();
        check(response.ok, 'DOWNLOAD_UNAVAILABLE', unavailable);
      }
      current?.();
      anchor.href = url;
      anchor.download = filename;
      anchor.hidden = true;
      global.document.body.appendChild(anchor);
      anchor.click();
    } catch (error) {
      if (error instanceof Failure || error?.code === 'STALE_DESIGN' || error?.code === 'PREVIEW_ACTIVE') throw error;
      throw new Failure('DOWNLOAD_UNAVAILABLE', unavailable);
    } finally {
      anchor.remove();
      if (url) setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  }
  function download(text, filename = 'crazy-cake-lady-design.json', current) {
    check(typeof filename === 'string' && /\.json$/i.test(filename), 'INVALID_DOWNLOAD', 'Invalid design-file download.');
    return downloadFile(text, filename, current);
  }
  function say(message) {
    if (global.BuilderFeedback) return global.BuilderFeedback(message);
    const target = byId('cake-tools-status') || byId('tools-status');
    if (target) target.textContent = message;
    return say;
  }
  function showShare(api) {
    const snapshot = exportSnapshot(api);
    const result = snapshot.share();
    snapshot.current();
    const field = byId('cake-share-link'), holder = byId('cake-share-result');
    let fallback = byId('cake-share-json');
    if (result.kind === 'link') {
      if (fallback) fallback.hidden = true;
      if (field && holder) { field.value = result.url; holder.hidden = false; field.focus(); field.select(); }
      const report = say('Link ready to copy.');
      if (global.navigator?.clipboard?.writeText) {
        global.navigator.clipboard.writeText(result.url).then(() => {
          if (holder && field?.value === result.url) holder.hidden = true;
          report('Link copied.');
        }, () => report('Select and copy the link below.'));
      }
    } else {
      if (field) field.value = ''; if (holder) holder.hidden = true;
      if (!fallback && byId('cake-share')?.parentElement) {
        fallback = global.document.createElement('button'); fallback.id = 'cake-share-json';
        fallback.type = 'button'; fallback.className = 'btn btn-secondary';
        fallback.textContent = 'Download shared design'; byId('cake-share').parentElement.appendChild(fallback);
      }
      if (fallback) {
        fallback.hidden = false;
        fallback.onclick = async () => {
          const report = say('Preparing shared design…');
          try {
            snapshot.current();
            await download(result.text, result.filename, snapshot.current);
            report('Shared design ready. Notes stay private.');
          } catch (error) { report(error.message); }
        };
      }
      say(result.reason === 'LINK_TOO_LONG' ? 'This design is too large for a link. Download a copy to share.'
        : 'Download a copy to share from this device.');
    }
    return result;
  }
  function mountFileTools(api) {
    let host = byId('cake-snapshot')?.parentElement;
    if (!host || byId('cake-export-json')) return false;
    const sheet = byId('cake-share-panel');
    if (sheet) {
      if (new URLSearchParams(global.location.search).get('dev') !== '1') return false;
      host = global.document.createElement('div');
      const heading = global.document.createElement('h4');
      heading.textContent = 'Developer';
      host.appendChild(heading);
      sheet.appendChild(host);
    }
    const makeButton = (id, label) => {
      const node = global.document.createElement('button'); node.id = id; node.type = 'button';
      node.className = 'btn btn-secondary'; node.textContent = label; host.appendChild(node); return node;
    };
    const output = makeButton('cake-export-json', 'Download editable file');
    const input = global.document.createElement('input'); input.id = 'cake-import-json-file';
    input.type = 'file'; input.accept = '.json,application/json'; input.hidden = true; host.appendChild(input);
    const open = makeButton('cake-import-json', 'Import editable file');
    output.addEventListener('click', async () => {
      const report = say('Preparing editable file…');
      try {
        const snapshot = exportSnapshot(api);
        await download(snapshot.text, 'crazy-cake-lady-design.json', snapshot.current);
        report('JSON download requested. Anyone receiving this file can read your private notes.');
      } catch (error) { report(error.message); }
    });
    open.addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      const file = input.files?.[0]; if (!file) return;
      const report = say('Reading your design…');
      try { await importFile(api, file); say('JSON design restored. Your view is unchanged; Undo restores the previous design.'); }
      catch (error) { report(error.message + ' The existing design was not replaced.'); }
      finally { input.value = ''; }
    });
    return true;
  }
  global.BuilderPersistence = Object.freeze({ LEGACY_KEY, SAVE_PREFIX, MAX_SAVES,
    createStore, getStore, capture, apply, importText, importFile, restore, applyHash,
    exportJSON: api => codec.serialize(capture(api)), download, downloadFile, showShare, mountFileTools });
})(typeof window === 'object' ? window : globalThis);
