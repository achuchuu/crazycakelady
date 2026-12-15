// provides a still picture of the current design
import { isDesignTransactionActive, state, revision } from '../state/store.js';
import { renderer } from '../ui/session.js';

async function snapshot(size = 240, options = {}) {
  if (isDesignTransactionActive()) throw Error('Finish or cancel the current edit before taking a snapshot.');
  if (!renderer)
    throw Error('Snapshots need the live 3D preview.');
  const design = state, snapshotRevision = revision, generation = renderer.generation;
  const checkSnapshot = () => {
    if (options.signal?.aborted)
      throw options.signal.reason || Error('Snapshot cancelled.');
    if (renderer.contextLost || renderer.disposed || generation !== renderer.generation)
      throw Error('The graphics preview is unavailable. Download JSON to keep the exact design.');
    if (revision !== snapshotRevision || isDesignTransactionActive())
      throw Error('The design changed while preparing the preview. Try again.');
  };
  checkSnapshot();
  await renderer.ready;
  checkSnapshot();
  await document.fonts?.ready;
  checkSnapshot();
  await renderer.update(design);
  checkSnapshot();
  await renderer.waitForDecorationAssets(design.decorations);
  checkSnapshot();
  if (options.fitDesign) {
    if (!renderer.snapshotDesign)
      throw Error('The export-fit renderer hook is unavailable. Download the design JSON instead.');
    return renderer.snapshotDesign(size, options);
  }
  return renderer.snapshot(size, options);
};
export { snapshot };
