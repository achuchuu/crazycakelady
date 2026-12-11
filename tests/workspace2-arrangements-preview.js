/* Browser acceptance harness. Its host is deliberately NOT installed in Builder. */
(function () {
  'use strict';
  const get = id => document.getElementById(id);
  const engine = DecorationArrangements.create();
  let viewer = null, controls = null, sequence = 0;
  const initial = { shape: 'round', tiers: 1, heightProfile: 'standard', color: '#F9D1D1',
    weight: '1kg', frosting: 'smooth', message: '', messageStyle: 'plaque', decorations: [], notes: '' };
  async function render(state) {
    const current = ++sequence;
    if (!viewer) return;
    try {
      viewer.update(state); await viewer.waitForDecorationAssets(state.decorations);
      if (current === sequence) get('render-status').textContent = 'Preview uses real supplied assets. Inspect contact, corners and orientation from several views.';
    } catch (error) { get('render-status').textContent = 'Renderer/asset failure: ' + error.message; console.error(error); }
  }
  const owner = Workspace2ArrangementReferenceHost.create(engine, initial, render);
  const session = DecorationArrangementSession.create({ engine, host: owner.host });
  controls = DecorationArrangementControls.mount(get('controls'), { engine, session, read: owner.host.read });
  function report(result) {
    controls.refresh(); get('evidence').textContent = JSON.stringify({ result, history: owner.inspect(), committed: owner.host.read() }, null, 2);
  }
  get('structure').onclick = () => { session.cancel(); report(owner.structure({ shape: get('shape').value,
    tiers: Number(get('tiers').value), heightProfile: get('height').value })); };
  get('undo').onclick = () => { session.cancel(); report(owner.undo()); };
  get('redo').onclick = () => { session.cancel(); report(owner.redo()); };
  get('save-fixture').onclick = () => { get('fixture').value = owner.exportFixture(); };
  get('load-fixture').onclick = () => { session.cancel(); report(owner.importFixture(get('fixture').value)); };
  get('turn-view').onclick = () => { viewer?.rotateYaw(Math.PI / 2); viewer?.rotatePitch(.2); };
  get('fit-view').onclick = () => viewer?.resetView();
  window.addEventListener('pagehide', () => { controls.dispose(); viewer?.dispose(); }, { once: true });
  // Exposed only on this development page for reproducible browser assertions.
  window.Workspace2Phase7Harness = { engine, owner, session, controls, render };
  (async () => {
    try {
      viewer = new CakeRenderer(get('preview'), { autoFitStructure: true, observeVisibility: false, shape: 'round', tiers: 1 });
      await viewer.ready; await render(initial); viewer.resetView();
    } catch (error) { get('render-status').textContent = 'Native WebGL unavailable: ' + error.message; console.error(error); }
  })();
})();
