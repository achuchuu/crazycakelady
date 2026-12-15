// makes the crumb and icing patterns for the preview
import { PI } from './math.js';
import { BuilderCatalog } from '../logic/catalog.js';
import { motionDisabled } from './scene.js';

// vary the crumbs so the cut surface looks different from the icing
function makeCrumbTexture(viewer) {
  const gl = viewer.gl, canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  let seed = 717;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    const x = random() * 512, y = random() * 512, r = 1 + 4 * random() ** 3;
    const tone = random() < .5 ? '0,0,0' : '255,255,255';
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, 'rgba(' + tone + ',.84)');
    spot.addColorStop(1, 'rgba(' + tone + ',0)');
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (.45 + random() * .55), random() * PI, 0, 2 * PI);
    ctx.fill();
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT,
    gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
  gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}

// follow the same filling colors as the menu
function updateLayers(viewer, state) {
  const catalog = BuilderCatalog;
  if (!catalog?.flavors) return;
  const key = state.flavor + '/' + state.filling + '/' + state.ganache;
  if (key === viewer.layerKey) return;
  const colors = [
      catalog.flavors.find(item => item.id === state.flavor)?.sliceColor || catalog.flavors[0].sliceColor,
      catalog.fillingIllustrations[state.filling] || '#B9957B',
      state.ganache === 'chocolate' ? '#654330' : '#EAD9B8'
    ].flatMap(color => viewer._colorChannels(color));
  if (viewer.layerKey && viewer.step === 1 && !motionDisabled()) {
    viewer.layerFade = { start: performance.now(), from: viewer.layerColors.slice(), to: colors };
  } else {
    viewer.layerFade = null;
    viewer.layerColors.set(colors);
  }
  viewer.layerKey = key;
  if (viewer.cut || viewer.step === 1) viewer.requestDraw();
}

// use a plain surface while the pattern is loading
function prepareIcing(viewer, id) {
  if (!id || id === 'smooth' || viewer.contextLost || viewer.icingTextures.has(id) ||
    !BuilderCatalog?.appearances.some(item => item.id === id) || !window.Image) return;
  const source = new window.Image(), generation = viewer.generation;
  viewer.icingTextures.set(id, null);
  source.onload = () => {
    if (viewer.disposed || viewer.contextLost || generation !== viewer.generation) return;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(source, 0, 0, 256, 128);
    const pixels = ctx.getImageData(0, 0, 256, 128).data;
    const slopes = new Uint8ClampedArray(pixels.length);
    for (let i = 0; i < pixels.length; i += 4) {
      const x = i / 4 % 256;
      slopes[i] = 128 + (x && x < 255 ? (pixels[i - 3] - pixels[i + 5]) * 6 : 0);
      slopes[i + 1] = 128 + (i >= 1024 && i < pixels.length - 1024 ? (pixels[i - 1023] - pixels[i + 1025]) * 6 : 0);
      slopes[i + 3] = 255;
    }
    const gl = viewer.gl, texture = gl.createTexture();
    if (!texture) return;
    gl.activeTexture(gl.TEXTURE0 + 3);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(slopes.buffer));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    viewer.icingTextures.set(id, texture);
    viewer.requestDraw();
  };
  source.src = 'images/builder-finishes/' + id + '.png';
}

export { makeCrumbTexture, updateLayers, prepareIcing };
