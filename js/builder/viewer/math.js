const PI = Math.PI;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const smoother = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const matIdentity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function matMul(a, b) {
  const o = new Float32Array(16);
  for (let col = 0; col < 4; col++)
    for (let row = 0; row < 4; row++) {
      let n = 0;
      for (let k = 0; k < 4; k++)
        n += a[k * 4 + row] * b[col * 4 + k];
      o[col * 4 + row] = n;
    }
  return o;
}
// Inversion is only needed by explicit picking/projection queries, not every draw.
function inverse(matrix) {
  const rows = Array.from({ length: 4 }, (_, row) => Array.from({ length: 8 }, (_, col) =>
    col < 4 ? matrix[col * 4 + row] : Number(col - 4 === row)));
  for (let col = 0; col < 4; col++) {
    let pivot = col;
    for (let row = col + 1; row < 4; row++)
      if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
    if (Math.abs(rows[pivot][col]) < 1e-12) return null;
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    const divisor = rows[col][col];
    for (let k = 0; k < 8; k++) rows[col][k] /= divisor;
    for (let row = 0; row < 4; row++) if (row !== col) {
      const amount = rows[row][col];
      for (let k = 0; k < 8; k++) rows[row][k] -= amount * rows[col][k];
    }
  }
  // The near plane is now 1/100 of camera distance. Preserve full precision
  // when unprojecting it so the same screen point maps back to the same tier.
  return Float64Array.from({ length: 16 }, (_, i) => rows[i % 4][4 + Math.floor(i / 4)]);
}
function transformPoint(matrix, point, w = 1) {
  return [0, 1, 2, 3].map(row => matrix[row] * point[0] + matrix[4 + row] * point[1]
    + matrix[8 + row] * point[2] + matrix[12 + row] * w);
}
function rayBox(origin, direction, bounds, limit = Infinity) {
  let near = 0, far = limit;
  for (let axis = 0; axis < 3; axis++) {
    const delta = direction[axis], [low, high] = bounds[axis];
    if (Math.abs(delta) < 1e-8) {
      if (origin[axis] < low || origin[axis] > high) return null;
    } else {
      const a = (low - origin[axis]) / delta, b = (high - origin[axis]) / delta;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
      if (near > far) return null;
    }
  }
  return far > 0 && near < limit ? near : null;
}
// Static broad phase rebuilt only when committed attachment geometry changes.
// Leaves keep the existing proxy policy; picking performs a triangle narrow phase.
function boundsTree(items) {
  if (!items.length) return null;
  const bounds = [0, 1, 2].map(axis => [
    Math.min(...items.map(item => item.bounds[axis][0])),
    Math.max(...items.map(item => item.bounds[axis][1]))]);
  if (items.length <= 4) return { bounds, items };
  const widths = bounds.map(([low, high]) => high - low);
  const axis = widths.indexOf(Math.max(...widths));
  const sorted = items.slice().sort((a, b) => a.bounds[axis][0] + a.bounds[axis][1]
    - b.bounds[axis][0] - b.bounds[axis][1]);
  const middle = Math.floor(sorted.length / 2);
  return { bounds, left: boundsTree(sorted.slice(0, middle)), right: boundsTree(sorted.slice(middle)) };
}
function rayTriangles(origin, direction, vertices, indices, stride, limit) {
  // Double-sided, like imported decoration rendering. Cake back faces cannot
  // be the nearest exterior hit when the camera remains outside its bounds.
  let nearest = limit;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * stride, b = indices[i + 1] * stride, c = indices[i + 2] * stride;
    const e1 = [vertices[b] - vertices[a], vertices[b + 1] - vertices[a + 1], vertices[b + 2] - vertices[a + 2]];
    const e2 = [vertices[c] - vertices[a], vertices[c + 1] - vertices[a + 1], vertices[c + 2] - vertices[a + 2]];
    const cross = [direction[1]*e2[2]-direction[2]*e2[1], direction[2]*e2[0]-direction[0]*e2[2], direction[0]*e2[1]-direction[1]*e2[0]];
    const det = e1[0]*cross[0]+e1[1]*cross[1]+e1[2]*cross[2];
    if (Math.abs(det) < 1e-10) continue;
    const t = [origin[0]-vertices[a], origin[1]-vertices[a+1], origin[2]-vertices[a+2]];
    const u = (t[0]*cross[0]+t[1]*cross[1]+t[2]*cross[2])/det;
    if (u < 0 || u > 1) continue;
    const q = [t[1]*e1[2]-t[2]*e1[1], t[2]*e1[0]-t[0]*e1[2], t[0]*e1[1]-t[1]*e1[0]];
    const v = (direction[0]*q[0]+direction[1]*q[1]+direction[2]*q[2])/det;
    if (v < 0 || u+v > 1) continue;
    const distance = (e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])/det;
    if (distance > 1e-7 && distance < nearest) nearest = distance;
  }
  return nearest < limit ? nearest : null;
}
function translate(x, y, z) {
  const m = matIdentity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}
function uniformScale(value) {
  const m = matIdentity();
  m[0] = m[5] = m[10] = value;
  return m;
}
function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), inv = 1 / (near - far), m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * inv;
  m[11] = -1;
  m[14] = 2 * far * near * inv;
  return m;
}
function rotateX(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
}
function rotateY(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}

export { PI, clamp, smoother, matMul, rotateX, rotateY, uniformScale, translate, perspective, rayBox, boundsTree, transformPoint, inverse, rayTriangles };
