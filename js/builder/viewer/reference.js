// draws a gallery model with separate colors for its parts
import { CakeGeometry } from './cake.js';
import { CakeDecorationAssets } from './assets.js';
import { StudioGLB } from './glb.js';

const vertex = `
  attribute vec3 point, normal;
  attribute vec4 pigment;
  uniform mat3 view;
  uniform mat4 mvp;
  varying vec3 n, color;
  void main(){
    gl_Position = mvp * vec4(point,1.);
    n = view * normal;
    color = pigment.rgb;
  }`;
const fragment = `
  precision mediump float;
  varying vec3 n, color;
  uniform vec4 base;
  uniform float gloss;
  void main(){
    vec3 N = normalize(n);
    vec3 light = normalize(vec3(-.52,.82,.55));
    float diffuse = .46 + .12*N.y + .52*max(0.,dot(N,light));
    float spec = pow(max(0.,dot(N,normalize(light+vec3(0,0,1)))),26.);
    vec3 rgb = base.rgb * color * diffuse + (.025 + gloss*.18)*spec;
    gl_FragColor = vec4(pow(rgb,vec3(1./2.2)),base.a);
  }`;
let cache;
// load the model only when a gallery cake is chosen
async function load(url, signal) {
  if (cache?.url === url) return cache.buffer;
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error('Gallery model unavailable');
  const buffer = await response.arrayBuffer();
  if (!signal.aborted) cache = { url, buffer };
  return buffer;
}
window.addEventListener('pagehide', () => { cache = null; });
// use the full model bounds to fit the cake in the preview
function boundsOf(vertices) {
  const bounds = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]];
  for (let i = 0; i < vertices.length; i++) {
    const axis = bounds[i % 3];
    axis[0] = Math.min(axis[0], vertices[i]);
    axis[1] = Math.max(axis[1], vertices[i]);
  }
  return bounds;
}

function prepare(cake, parts) {
  for (const p of parts) {
    p.id = cake.parts.find(part => part.nodes.includes(p.node) && part.materials.includes(p.material))?.partId;
    p.bounds = boundsOf(p.positions);
  }
  const bodies = cake.tiers.map(tier => {
    const group = parts.filter(p => p.id === tier.partId);
    if (!group.length) throw Error('Missing Gallery tier');
    const [x, y, z] = [0, 1, 2].map(i => [
      Math.min(...group.map(p => p.bounds[i][0])), Math.max(...group.map(p => p.bounds[i][1]))
    ]);
    return { width: Math.min(x[1] - x[0], z[1] - z[0]), bottom: y[0], top: y[1] };
  });
  const shape = cake.size.shape;
  const scale = CakeGeometry.getStack(shape)[1].width / bodies[0].width;
  for (const p of parts) {
    p.vertices = p.positions.map((v, i) => v * (i % 3 === 1 ? scale : -scale));
    p.bounds = boundsOf(p.vertices);
    p.normals = p.normals.map((v, i) => i % 3 === 1 ? v : -v);
  }
  const tiers = bodies.map(({ width, bottom, top }, i) => {
    const surface = CakeGeometry.describe(shape, 'tier_' + (i + 1), bottom * scale, width * scale, (top - bottom) * scale);
    return { ...surface, surface, square: shape === 'square' };
  });
  return [parts.find(p => p.id === 'cake_board') || parts[0], ...tiers];
}

function linkProgram(gl, program) {
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Gallery shader failed');
}

function uploadParts(gl, parts, buffers) {
  function upload(data, target = gl.ARRAY_BUFFER) {
    const buffer = gl.createBuffer();
    if (!buffer) throw Error('No graphics memory');
    buffers.push(buffer);
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return buffer;
  }
  for (const p of parts) {
    p.xyz = upload(p.vertices);
    p.norm = upload(p.normals);
    p.rgb = upload(p.colors);
    p.index = upload(p.indices, gl.ELEMENT_ARRAY_BUFFER);
    p.color = new Float32Array(p.baseColorFactor);
  }
  parts.sort((a, b) => b.color[3] - a.color[3]);
}

function drawGallery(gl, program, parts) {
  const uniform = name => gl.getUniformLocation(program, name);
  const view = uniform('view'), base = uniform('base'), gloss = uniform('gloss');
  const loc = ['point', 'normal', 'pigment'].map(name => gl.getAttribLocation(program, name));
  const transform = uniform('mvp');
  // draw transparent parts without hiding what is behind them
  return function draw(mvp, rotation) {
    gl.useProgram(program);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const attr of loc) gl.enableVertexAttribArray(attr);
    gl.uniformMatrix4fv(transform, false, mvp);
    gl.uniformMatrix3fv(view, false, rotation);
    for (const p of parts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, p.xyz);
      gl.vertexAttribPointer(loc[0], 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.norm);
      gl.vertexAttribPointer(loc[1], 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.rgb);
      gl.vertexAttribPointer(loc[2], 4, gl.UNSIGNED_BYTE, true, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.index);
      gl.uniform4fv(base, p.color);
      gl.uniform1f(gloss, 1 - p.roughnessFactor);
      gl.depthMask(p.color[3] === 1);
      gl.drawElements(gl.TRIANGLES, p.indices.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    for (const attr of loc) gl.disableVertexAttribArray(attr);
  };
}

// keep the original materials so each part can return to its own color
function renderer(gl, cake, parts) {
  const meshes = prepare(cake, parts);
  const program = gl.createProgram(), buffers = [];

  function dispose() {
    for (const buffer of buffers) gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  }
  try {
    linkProgram(gl, program);
    const draw = drawGallery(gl, program, parts);
    uploadParts(gl, parts, buffers);

    function colors(overrides) {
      for (const p of parts) {
        p.color.set(p.baseColorFactor);
        if (p.id && overrides[p.id]) p.color.set(CakeDecorationAssets.colorLinear(overrides[p.id]));
      }
    }
    return { draw, colors, dispose, meshes, parts };
  } catch (error) { dispose(); throw error; }
}

export async function mount(gl, cake, signal) {
  const buffer = await load(cake.model, signal);
  signal.throwIfAborted();
  return renderer(gl, cake, StudioGLB.parse(buffer));
}
