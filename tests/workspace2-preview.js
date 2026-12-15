/* Manual harness only. No production state/serialization/renderer source is patched. */
(function () {
  'use strict';
  const get = id => document.getElementById(id);
  const rows = DecorationCatalog.entries.flatMap(entry => Object.values(entry.variants).map(variant => ({ entry, variant })));
  for (const [index, { entry, variant }] of rows.entries()) {
    const option = document.createElement('option');
    option.value = String(index); option.textContent = entry.category + ' / ' + entry.id + ' / ' + variant.id;
    get('variant').append(option);
  }
  let viewer, busy = false;
  function sync() {
    const { variant } = rows[Number(get('variant').value)];
    get('scale').min = String(variant.placement.suggestedScaleRange[0]);
    get('scale').max = String(variant.placement.suggestedScaleRange[1]);
    for (const option of get('pose').options) option.disabled = !variant.behavior.posePresets.some(pose => pose.id === option.value);
    if (get('pose').selectedOptions[0].disabled) get('pose').value = 'authored';
    for (const option of get('surface').options) option.disabled = !variant.behavior.supportedSurfaces.includes(option.value);
    if (get('surface').selectedOptions[0].disabled) get('surface').value = 'top';
  }
  function controls(disabled) {
    for (const id of ['render', 'next', 'turn', 'reset']) get(id).disabled = disabled;
  }
  async function render() {
    if (busy || !viewer) return;
    busy = true; controls(true);
    try {
      const { entry, variant } = rows[Number(get('variant').value)];
      const pose = variant.behavior.posePresets.find(item => item.id === get('pose').value);
      const scale = Number(get('scale').value), rotation = Number(get('yaw').value);
      const [min, max] = variant.placement.suggestedScaleRange;
      if (!Number.isFinite(scale) || scale < min || scale > max || !Number.isFinite(rotation))
        throw Error('Choose a finite requested scale in [' + min + ', ' + max + '] and a finite yaw.');
      const surface = get('surface').value;
      const state = { shape: get('shape').value, tiers: surface === 'tier_ledge' ? 2 : 1,
        heightProfile: 'standard', weight: '1kg', color: get('color').value,
        decorations: [], message: get('message').value, messageStyle: get('style').value };
      const input = { id: 'workspace2-inspect', type: entry.id, variant: variant.id,
        surface: surface === 'side' ? 'side' : 'top', tier: surface === 'tier_ledge' ? 1 : null,
        scale, rotation, tilt: pose.tilt };
      const accepted = DecorationPlacement.find(state, input);
      if (!accepted.piece) {
        get('status').textContent = 'REJECTED: ' + DecorationPlacement.explain(accepted.reason) + ' Previous preview is retained.';
        get('report').textContent = JSON.stringify({ rejected: input, reason: accepted.reason }, null, 2);
        return;
      }
      state.decorations = [accepted.piece];
      await viewer.update(state);
      await viewer.waitForDecorationAssets(state.decorations);
      viewer.resetView();
      get('status').textContent = 'Accepted by Phase 1 at the requested scale. Inspect visually; this is not an automatic appearance verdict.';
      get('report').textContent = JSON.stringify({ state, behavior: variant.behavior,
        messageGeometry: state.message ? CakeDetails.messageGeometry(state) : null }, null, 2);
    } catch (error) {
      get('status').textContent = 'ERROR: ' + error.message;
      console.error(error);
    } finally { busy = false; controls(false); }
  }
  get('variant').addEventListener('change', sync);
  get('render').addEventListener('click', render);
  get('next').addEventListener('click', () => { get('variant').selectedIndex = (get('variant').selectedIndex + 1) % rows.length; sync(); render(); });
  get('turn').addEventListener('click', () => { viewer.rotateYaw(Math.PI); viewer.rotatePitch(.2); });
  get('reset').addEventListener('click', () => viewer.resetView());
  window.addEventListener('pagehide', () => viewer?.dispose(), { once: true });
  sync();
  (async () => {
    try {
      viewer = new CakeRenderer(get('preview'), { autoFitStructure: true, observeVisibility: false, shape: 'round', tiers: 1 });
      await viewer.ready; controls(false); await render();
    } catch (error) { get('status').textContent = 'Renderer unavailable: ' + error.message; console.error(error); }
  })();
})();
