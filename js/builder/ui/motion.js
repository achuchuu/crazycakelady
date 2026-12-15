// coordinates gentle movement as the customer edits the cake
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 959px)');
const allowed = () => !reduce.matches;
const progress = (time, length) => Math.min(1, Math.max(0, time / length));
const ease = t => t * t * (3 - 2 * t);
const byId = id => document.getElementById(id);
const animations = new Set();
let visible = !document.hidden, priceTick, wake, turning = false;

function play(node, frames, duration, timing = {}) {
  if (!allowed() || !node?.animate) return;
  const a = node.animate(frames, { duration, easing: 'ease-out', ...timing });
  animations.add(a);
  a.onfinish = a.oncancel = () => animations.delete(a);
  if (!visible) a.pause();
  return a;
}

function visibility(active) {
  visible = active;
  for (const a of animations) active ? a.play() : a.pause();
}

function element(parent, tag, name) {
  const el = document.createElement(tag);
  el.className = name;
  el.setAttribute('aria-hidden', 'true');
  parent.append(el);
  return el;
}

const rise = [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }];
const stamp = [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }];
const root = document.querySelector('.cake-builder');
let viewer, marker;
const wall = root.querySelector('.studio-wall');
const light = wall.querySelector('.studio-light');
const awning = document.querySelector('.awning');
const intro = byId('builder-heading');
const canvas = byId('cake-scene');
const panel = root.querySelector('.cake-builder__controls');
const list = panel.querySelector('.cake-builder__steps ol');
const tick = () => viewer?.requestDraw();
let down = false, lastFrame = 0, piece = null, popStart = 0;
let fromMaterial, material, nextMaterial, mix = 1, start, mode;
let initialized = false;
// leave the view still while the customer is working
function pause() {
  turning = false;
  clearTimeout(wake);
  if (!down && allowed()) wake = setTimeout(() => {
    turning = true;
    lastFrame = performance.now();
    tick();
  }, 5000);
}

function entrance() {
  play(intro, rise, 420, { delay: 110, fill: 'backwards' });
  play(canvas, [{ opacity: 0, transform: 'translateY(28px) scale(.94)' }, { opacity: 1, transform: 'none' }],
    650, { fill: 'backwards', delay: 90 });
  play(panel, [{ opacity: 0, transform: small.matches ? 'translateY(25px)' : 'translateX(24px)' }, { opacity: 1, transform: 'none' }],
    450, { delay: 140, fill: 'backwards' });
  for (let i = 0; i < Math.ceil(innerWidth / 40); i++) {
    const part = element(awning, 'i', 'studio-scallop');
    part.style.left = i * 40 + 'px';
    play(part, [{ transform: 'translateY(-100%)' }, { transform: 'none' }], 290, { delay: i * 11, fill: 'backwards' });
  }
  awning.classList.add('opening');
  setTimeout(() => {
    awning.classList.remove('opening');
    awning.replaceChildren();
  }, 340 + Math.ceil(innerWidth / 40) * 11);
}

function ambient() {
  root.classList.toggle('has-motion', allowed());
  wall.querySelectorAll('.studio-star').forEach(node => node.remove());
  wall.removeAttribute('style');
  if (!allowed()) return;
  const loop = { iterations: Infinity, easing: 'ease-in-out' };
  play(light, [{ translate: '-5px 0' }, { translate: '5px 4px' }, { translate: '-5px 0' }], 9000, loop);
  play(awning, [{ transform: 'rotate(0)' }, { transform: 'rotate(.6deg)' }, { transform: 'rotate(0)' }, { transform: 'rotate(-.6deg)' }, { transform: 'rotate(0)' }], 6000, loop);
  for (let i = 0; i < (small.matches ? 8 : 16); i++) {
    const star = element(wall, 'i', 'studio-star');
    star.style.left = (i % 2 ? 76 : 4) + i * 13 % 19 + '%';
    star.style.top = 14 + i * 19 % 67 + '%';
    play(star, [{ transform: 'translate(0,12px) scale(.45)', opacity: .15 },
      { transform: 'translate(5px,-10px) rotate(40deg)', opacity: .7 },
      { transform: 'translate(0,12px) scale(.45)', opacity: .15 }], 4200 + i * 157, { ...loop, delay: -i * 700 });
  }
  if (!initialized) entrance();
  initialized = true;
}

// respect changes to the motion setting even after the page loads
function preference() {
  for (const a of animations) a.cancel();
  animations.clear();
  piece = material = null;
  mix = 1;
  controller.moving = false;
  controller.material = null;
  pause();
  ambient();
  tick();
}

function markerPosition() {
  const active = list.querySelector('[aria-current]');
  if (!active) return;
  const rect = active.getBoundingClientRect(), box = list.parentElement.getBoundingClientRect();
  marker.style.transform = 'translateX(' + (rect.left - box.left + rect.width / 2 - 12) + 'px)';
}

// a new step can interrupt the move to the last one
function step(section) {
  markerPosition();
  if (!allowed()) return;
  play(byId('cake-step-progress'), [{ transform: 'scaleX(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220);
  let index = 0;
  for (const row of section.children) {
    if (!row.hidden && !row.hasAttribute('popover') && row.tagName !== 'DIALOG' && index < 7)
      play(row, rise, 220, { delay: index++ * 40, fill: 'backwards' });
  }
}

function materialFor(state) {
  const frosting = viewer.frostings.find(item => item.id === state.frosting);
  return {
    id: state.frosting,
    pattern: frosting?.pattern || 0,
    colors: Array.from({ length: 5 }, (_, i) => viewer._colorChannels(state.tierColors?.[i] || state.color)),
    finish: frosting ? [frosting.grain, frosting.ridges, frosting.sheen] : [0, 0, 1]
  };
}

const controller = {
  visibility,
  moving: false,
  material: null,
  change(state) {
    mode = state.shape !== viewer.selection.shape ? 'shape' :
      state.heightProfile !== viewer.profile ? 'height' : 'tiers';
    if (!allowed()) return;
    const next = materialFor(state);
    if (allowed() && nextMaterial && (next.id !== nextMaterial.id ||
        next.colors.some((c, i) => c.some((x, k) => x !== nextMaterial.colors[i][k])))) {
      fromMaterial = material || nextMaterial;
      material = materialFor(state);
      mix = 0;
      start = performance.now();
    }
    nextMaterial = next;
  },
  frame(now) {
    if (priceTick && !priceTick(allowed() ? now : Infinity)) priceTick = null;
    const idle = allowed() && turning && !viewer.sceneMove && !viewer.loadingStructure &&
      !viewer.contextLost && !viewer.preview && !viewer.cut && !byId('cake-editor').open;
    if (idle) viewer.view.yaw = (viewer.view.yaw + Math.min(66, Math.max(0, now - lastFrame)) * Math.PI / 20000) % (Math.PI * 2);
    lastFrame = now;
    if (mix < 1) {
      mix = ease(progress(now - start, 300));
      for (let i = 0; i < 5; i++)
        for (let c = 0; c < 3; c++) {
          const from = fromMaterial.colors[i][c];
          material.colors[i][c] = from + (nextMaterial.colors[i][c] - from) * mix;
        }
      for (let c = 0; c < 3; c++) material.finish[c] = fromMaterial.finish[c] + (nextMaterial.finish[c] - fromMaterial.finish[c]) * mix;
      material.pattern = mix < .5 ? fromMaterial.pattern : nextMaterial.pattern;
      material.id = mix < .5 ? fromMaterial.id : nextMaterial.id;
      material.strength = nextMaterial.id === fromMaterial.id ? 1 : Math.abs(mix * 2 - 1);
      if (mix === 1) material = null;
    }
    if (piece && popStart && now - popStart >= 250) piece = null;
    this.material = material;
    this.moving = !!(idle || priceTick || material || (piece && popStart));
  },
  tier(gl, location, mesh, alpha, incoming) {
    let width = 1, height = 1, lift = 0;
    if (alpha < 1 && mesh.material === 'cake') {
      if (mode === 'shape') width = height = .85 + .15 * alpha;
      else if (mode === 'height') height = .76 + .24 * alpha;
      else if (!incoming) width = height = .5 + .5 * alpha;
      else lift = (mesh.top - mesh.bottom) * (.42 * (1 - alpha) ** 2 - .055 * Math.sin(alpha * Math.PI));
    }
    gl.uniform3f(location, width, height, lift + (mesh.bottom || 0) * (1 - height));
  },
  piece(gl, location, id, now) {
    if (piece && piece === id) {
      if (!popStart) {
        popStart = now;
        this.moving = true;
      }
      const t = progress(now - popStart, 250);
      gl.uniform2f(location, -((1 - t) ** 3 * .55) + .12 * Math.sin(Math.PI * t), .32 * (1 - t));
    } else gl.uniform2f(location, 0, 0);
  }
};
// pause motion when the page is out of sight
function watchMotion() {
  const resize = new ResizeObserver(markerPosition);
  resize.observe(list);
  list.addEventListener('scroll', markerPosition, { passive: true });
  const changes = new MutationObserver(events => {
    if (!allowed()) return;
    for (const { target, attributeName } of events) {
      if (attributeName === 'aria-current' && target.hasAttribute('aria-current'))
        step(byId(target.getAttribute('aria-controls')));
      if (attributeName === 'aria-checked' && target.getAttribute('aria-checked') === 'true' ||
        attributeName === 'data-placed' && Number(target.dataset.placed)) play(target, stamp, 230);
    }
  });
  changes.observe(panel, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-checked', 'data-placed'] });
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    changes.disconnect();
    resize.disconnect();
    reduce.removeEventListener('change', preference);
    small.removeEventListener('change', preference);
    for (const animation of animations) animation.cancel();
  });
}

// give the customer control as soon as they touch the preview
function watchInput() {
  document.addEventListener('builder:piece-added', event => {
    if (!allowed()) return;
    piece = event.detail;
    popStart = 0;
    tick();
  });
  document.addEventListener('pointerdown', () => {
    down = true;
    pause();
  }, true);
  for (const type of ['pointerup', 'pointercancel', 'blur'])
    window.addEventListener(type, () => {
      down = false;
      pause();
    }, true);
  for (const type of ['wheel', 'keydown', 'touchstart', 'pointermove'])
    document.addEventListener(type, pause, { capture: true, passive: true });
  byId('cake-preview-region').addEventListener('pointermove', e => {
    if (down || !allowed() || e.pointerType !== 'mouse') return;
    const box = wall.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - .5, y = (e.clientY - box.top) / box.height - .5;
    wall.style.setProperty('--wall-x', x * 20 + 'px');
    wall.style.setProperty('--wall-y', y * 20 + 'px');
    wall.style.setProperty('--light-x', -x * 12 + 'px');
    wall.style.setProperty('--light-y', -y * 12 + 'px');
  }, { passive: true });
}

function mount(scene) {
  viewer = scene;
  marker = element(list.parentElement, 'i', 'studio-marker');
  watchMotion();
  watchInput();
  if (viewer) viewer.motion = controller;
  else document.addEventListener('visibilitychange', () => visibility(!document.hidden));
  reduce.addEventListener('change', preference);
  small.addEventListener('change', preference);
  ambient();
  pause();
  markerPosition();
  BuilderMotion.price = callback => {
    if (!viewer || viewer.contextLost || !allowed() || !viewer.sceneVisible) { callback(Infinity); return; }
    priceTick = callback;
    tick();
  };
}

function success() {
  const toast = element(document.body, 'div', 'studio-toast');
  toast.textContent = 'Added to your sweet list';
  play(toast, rise, 200);
  setTimeout(() => toast.remove(), 2200);
  if (!allowed()) return;
  play(document.querySelector('.nav-cart__count'), [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], 430);
  const field = element(document.body, 'div', 'studio-sprinkles');
  for (let i = 0; i < (small.matches ? 20 : 40); i++) {
    const sprinkle = element(field, 'i', '');
    const x = (Math.random() - .66) * (small.matches ? 230 : 440), y = 60 + Math.random() * 170;
    play(sprinkle, [{ transform: 'none' }, { transform: 'translate(' + x * .55 + 'px,-' + y + 'px) rotate(220deg)', opacity: 1 },
      { transform: 'translate(' + x + 'px,15px) rotate(540deg)', opacity: 0 }], 1200);
  }
  setTimeout(() => field.remove(), 1250);
}

function chip(node, add) {
  if (add) { play(node, rise, 220); return; }
  if (allowed() && node.offsetWidth) {
    const box = node.getBoundingClientRect(), copy = node.cloneNode(true);
    copy.inert = true;
    copy.style.cssText = 'position:fixed;pointer-events:none;left:' + box.left + 'px;top:' + box.top + 'px;z-index:8';
    document.body.append(copy);
    play(copy, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.8)' }], 140);
    setTimeout(() => copy.remove(), 160);
  }
}

export const BuilderMotion = { mount, allowed, chip, success, cancelPrice() { priceTick = null; } };
