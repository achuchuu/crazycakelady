/* Development-only integration: actual Builder, placement, renderer, input
 * handlers and supplied mesh JSON. DOM event propagation/capture and WebGL are
 * doubles. This is not native-browser or physical-touch evidence. */
const { createHost: builderHost } = require('./builder-state-host.cjs');
const { createHost: rendererHost } = require('./renderer-host.cjs');
const plain = value => JSON.parse(JSON.stringify(value));

function inputEvents(node) {
  const listeners = [], capture = new Set();
  node.clientWidth = 640; node.clientHeight = 480;
  node.rect = { left: 37, top: 61, width: 640, height: 480 };
  node.getBoundingClientRect = () => ({ ...node.rect });
  node.addEventListener = (type, fn, options) => listeners.push({ type, fn, capture: options === true || options?.capture });
  node.removeEventListener = (type, fn) => { const index = listeners.findIndex(x => x.type === type && x.fn === fn); if (index >= 0) listeners.splice(index, 1); };
  node.dispatchEvent = event => {
    event.target ||= node;
    for (const capturing of [true, false]) {
      for (const row of [...listeners].filter(x => x.type === event.type && Boolean(x.capture) === capturing)) {
        row.fn(event); if (event.immediateStopped) break;
      }
      if (event.stopped || event.immediateStopped) break;
    }
    return !event.prevented;
  };
  node.emit = (type, values = {}) => {
    const event = { type, target: node, preventDefault() { this.prevented = true; },
      stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.immediateStopped = true; }, ...values };
    node.dispatchEvent(event); return event;
  };
  node.setPointerCapture = id => capture.add(id);
  node.hasPointerCapture = id => capture.has(id);
  node.releasePointerCapture = id => {
    const had = capture.delete(id);
    if (had) queueMicrotask(() => { if (!capture.has(id)) node.emit('lostpointercapture', { pointerId: id }); });
  };
  return { capture, listeners };
}
async function createHost() {
  const real = await rendererHost(); real.viewer.dispose();
  let viewer, frames = new Map(), serial = 0, input, canvas;
  const h = builderHost({ configure: env => {
    input = env.ids.get('cake-viewport'); inputEvents(input);
    canvas = real.canvas; canvas.getAttribute = () => null;
    canvas.clientWidth = input.clientWidth; canvas.clientHeight = input.clientHeight;
    canvas.getBoundingClientRect = input.getBoundingClientRect;
    env.ids.set('cake-scene', canvas);
    env.window.PointerEvent = class {
      constructor(type, values = {}) { Object.assign(this, { type }, values); }
      preventDefault() { this.prevented = true; }
      stopPropagation() { this.stopped = true; }
    };
    env.window.requestAnimationFrame = callback => { frames.set(++serial, callback); return serial; };
    env.window.cancelAnimationFrame = id => frames.delete(id);
    env.window.CakeRenderer = class {
      constructor(element, options) { viewer = new real.window.CakeRenderer(element, { ...options, observeVisibility: false }); return viewer; }
    };
  } });
  await viewer.ready;
  await viewer.update(h.api.getState()); real.tick();
  async function settle() {
    await viewer.update(h.api.getState()); await viewer.waitForDecorationAssets(h.api.getState().decorations); real.tick();
  }
  function tick() { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn()); real.tick(); }
  function event(type, at, values = {}) {
    return input.emit(type, { target: canvas, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1,
      clientX: input.rect.left + at.x * input.rect.width / canvas.clientWidth,
      clientY: input.rect.top + at.y * input.rect.height / canvas.clientHeight, ...values });
  }
  function hit(id) {
    const transform = viewer.getInstanceTransform(id);
    const box = transform.bounds;
    const center = box.map(([lo, hi]) => (lo+hi)/2), screen = viewer.projectPoint(center);
    for (let radius = 0; radius < 80; radius += 2) {
      for (let i = 0; i < (radius ? 24 : 1); i++) {
        const at = { x: screen.x + radius*Math.cos(i*Math.PI/12), y: screen.y+radius*Math.sin(i*Math.PI/12) };
        if (viewer.pickDecoration(at.x, at.y)?.id === id) return at;
      }
    }
    throw Error('No visible exact hit for fixture '+id);
  }
  function destination(id, grab, xyz) {
    const anchor = viewer.projectPoint(Array.from(viewer.getInstanceTransform(id).point));
    const to = viewer.projectPoint(xyz);
    return { x: to.x + grab.x-anchor.x, y: to.y + grab.y-anchor.y };
  }
  function dispose() { h.window.emit('pagehide', { persisted: false }); real.viewer.dispose(); }
  return { ...h, viewer, input, canvas, real, settle, tick, event, hit, destination, dispose, plain };
}
module.exports = { createHost, inputEvents, plain };
