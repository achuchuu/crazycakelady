// draws the cake, board, models and lettering in order
import { IDLE_TRANSFORM } from './scene.js';
import { matMul } from './math.js';

function drawMesh(viewer, mesh, opacity, visibleOpacity) {
  const gl = viewer.gl;
  gl.uniform1f(viewer.loc.asset, 0);
  const body = mesh.material === 'cake';
  const slice = body && viewer.drawCut;
  const half = mesh.halfSize?.[0];
  const offset = slice ? half * (1 - viewer.cut) * (mesh.square ? 1 : Math.SQRT1_2) : 0;
  const reach = !slice ? 0 : mesh.square ? half : Math.sqrt(Math.max(0, half * half - offset * offset));
  if (viewer.drawCut) gl.uniform4f(viewer.loc.cut, offset, reach, slice ? 1 : 0, half || 0);
  const look = viewer.animating?.material;
  if (viewer.animating) viewer.animating.tier(gl, viewer.loc.lift, mesh, opacity, viewer.transition?.target.includes(mesh));
  gl.uniform1f(viewer.loc.bump, body && viewer.icingTextures.get(look?.id || viewer.icingId) ? 1 : 0);
  const tier = Number(mesh.name?.replace('tier_', '')) - 1;
  gl.uniform3fv(viewer.loc.color, mesh.color || (mesh.material === 'board' ? [.962, .922, .860] :
    look?.colors[tier] || (viewer.tierColors[tier] ? viewer._colorChannels(viewer.tierColors[tier]) : viewer.cakeColor)));
  gl.uniform1f(viewer.loc.pattern, body ? look?.pattern ?? viewer.pattern : 0);
  gl.uniform3fv(viewer.loc.finish, mesh.material === 'board' || mesh.material === 'detail' ? [0, 0, 1] : look?.finish || viewer.finish);
  gl.uniform3fv(viewer.loc.surface, [mesh.bottom, mesh.top, mesh.material === 'board' || mesh.material === 'detail' ? 1 : 0]);
  const caster = mesh.material === 'board' ?
    viewer.models.get(viewer.modelKey())?.meshes[1] || mesh.contactCaster : mesh.contactCaster;
  const inset = caster?.surface?.lower ?? 0;
  gl.uniform3fv(viewer.loc.contact, caster ?
    [caster.halfSize[0] - inset, caster.halfSize[1] - inset, visibleOpacity.get(caster) || 0] : [1, 1, 0]);
  gl.uniform1f(viewer.loc.contactCorner, caster?.surface ? caster.surface.corner - inset : .08);
  gl.uniform1f(viewer.loc.square, mesh.square ? 1 : 0);
  gl.uniform1f(viewer.loc.opacity, opacity);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
  gl.enableVertexAttribArray(viewer.loc.pos);
  gl.vertexAttribPointer(viewer.loc.pos, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(viewer.loc.normal);
  gl.vertexAttribPointer(viewer.loc.normal, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
  gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  if (slice) {
    if (!viewer.cutBuffer) {
      viewer.cutBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, viewer.cutBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
          0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0,
          0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1
        ]), gl.STATIC_DRAW);
    } else gl.bindBuffer(gl.ARRAY_BUFFER, viewer.cutBuffer);
    gl.vertexAttribPointer(viewer.loc.pos, 3, gl.FLOAT, false, 12, 0);
    gl.uniform4f(viewer.loc.cut, offset, reach, 2, half);
    gl.drawArrays(gl.TRIANGLES, 0, 12);
  }
}

function bindModel(viewer, mesh) {
  const gl = viewer.gl;
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
  const stride = mesh.stride * Float32Array.BYTES_PER_ELEMENT;
  gl.vertexAttribPointer(viewer.loc.pos, 3, gl.FLOAT, false, stride, 0);
  gl.vertexAttribPointer(viewer.loc.normal, 3, gl.FLOAT, false, stride, 12);
  gl.vertexAttribPointer(viewer.loc.pigment, 2, gl.FLOAT, false, stride, 24);
  if (mesh.stride > 8) {
    gl.enableVertexAttribArray(viewer.loc.assetUv);
    gl.enableVertexAttribArray(viewer.loc.assetTangent);
    gl.vertexAttribPointer(viewer.loc.assetUv, 2, gl.FLOAT, false, stride, 32);
    gl.vertexAttribPointer(viewer.loc.assetTangent, 4, gl.FLOAT, false, stride, 40);
  } else {
    gl.disableVertexAttribArray(viewer.loc.assetUv);
    gl.disableVertexAttribArray(viewer.loc.assetTangent);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
}

// reuse each color and texture until a part needs a different one
function drawGroups(viewer, instance, last) {
  const { gl } = viewer;
  const { bound } = last;
  let { previousColor, previousIvory, previousMaterial } = last;
  const sameColor = (a, b) => a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  for (const group of instance.mesh.groups) {
    const color = group.tintable && instance.tint ? instance.tint :
      group.ivory ? instance.defaultTint : group.color;
    const ivory = group.ivory || color;
    if (!sameColor(color, previousColor)) gl.uniform3fv(viewer.loc.color, color);
    if (!sameColor(ivory, previousIvory)) gl.uniform3fv(viewer.loc.ivory, ivory);
    previousColor = color;
    previousIvory = ivory;
    if (!previousMaterial || group.roughness !== previousMaterial.roughness ||
      group.metallic !== previousMaterial.metallic ||
      Boolean(group.textures) !== Boolean(previousMaterial.textures) ||
      Boolean(group.replaceFactor) !== Boolean(previousMaterial.replaceFactor))
      gl.uniform4f(viewer.loc.material, group.roughness ?? 0, group.metallic ?? 0,
        group.textures ? 2 : group.roughness === undefined ? 0 : 1, group.replaceFactor ? 1 : 0);
    previousMaterial = group;
    group.textures?.forEach((texture, index) => {
      if (texture !== bound[index]) {
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        bound[index] = texture;
      }
    });
    gl.drawElements(gl.TRIANGLES, group.count, gl.UNSIGNED_SHORT, group.offset);
  }
  Object.assign(last, { previousColor, previousIvory, previousMaterial });
}

function drawModels(viewer, instances, alphaFor) {
  const gl = viewer.gl;
  const last = { previousColor: null, previousIvory: null, previousMaterial: null, bound: [null, null, null] };
  let mesh = null, previousOpacity = null;
  const textured = instances.some(instance => instance.mesh?.groups.some(group => group.textures));
  if (textured)
    viewer.loc.maps.forEach((location, index) => gl.uniform1i(location, index));
  for (const instance of instances) {
    const opacity = alphaFor(instance.anchorTier);
    if (!instance.mesh || opacity <= 0)
      continue;
    if (opacity !== previousOpacity) {
      gl.depthMask(opacity >= .9999);
      gl.uniform1f(viewer.loc.opacity, opacity);
      previousOpacity = opacity;
    }
    viewer.animating?.piece(gl, viewer.loc.pop, instance.owner, viewer.drawTime);
    gl.uniformMatrix4fv(viewer.loc.assetTransform, false, instance.matrix);
    if (mesh !== instance.mesh) {
      mesh = instance.mesh;
      bindModel(viewer, mesh);
    }
    drawGroups(viewer, instance, last);
  }
}

// draw each copy with its own position and tint
function drawAssetInstances(viewer, instances, alphaFor) {
  if (!instances.some(instance => instance.mesh))
    return;
  const gl = viewer.gl;
  gl.uniform1f(viewer.loc.asset, 1);
  gl.uniform3fv(viewer.loc.lift, IDLE_TRANSFORM);
  gl.uniform1f(viewer.loc.bump, 0);
  gl.uniform1f(viewer.loc.pattern, 0);
  gl.uniform3fv(viewer.loc.finish, [0, 0, 1]);
  gl.uniform3fv(viewer.loc.surface, [0, 0, 1]);
  gl.uniform3fv(viewer.loc.contact, [1, 1, 0]);
  gl.uniform1f(viewer.loc.square, 0);
  gl.enableVertexAttribArray(viewer.loc.pigment);
  gl.disable(gl.CULL_FACE);
  try {
    drawModels(viewer, instances, alphaFor);
  } finally {
    gl.enable(gl.CULL_FACE);
    gl.disableVertexAttribArray(viewer.loc.pigment);
    gl.disableVertexAttribArray(viewer.loc.assetUv);
    gl.disableVertexAttribArray(viewer.loc.assetTangent);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(viewer.loc.asset, 0);
  }
}

// keep the surface pattern in step with the chosen finish
function setMaterials(viewer, surfaces) {
  const gl = viewer.gl;
  gl.useProgram(viewer.program);
  const look = viewer.animating?.material;
  const icing = viewer.icingTextures.get(look?.id || viewer.icingId);
  gl.uniform1f(viewer.loc.strength, look?.strength ?? 1);
  gl.uniform3fv(viewer.loc.lift, IDLE_TRANSFORM);
  if (viewer.motion) gl.uniform2f(viewer.loc.pop, 0, 0);
  if (icing) {
    gl.activeTexture(gl.TEXTURE0 + 3);
    gl.bindTexture(gl.TEXTURE_2D, icing);
    gl.activeTexture(gl.TEXTURE0);
  }
  gl.uniform1i(viewer.loc.icing, icing ? 3 : 0);
  if (viewer.drawCut) {
    gl.activeTexture(gl.TEXTURE0 + 4);
    viewer.crumbTexture ||= viewer._makeCrumbTexture();
    gl.bindTexture(gl.TEXTURE_2D, viewer.crumbTexture);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(viewer.loc.crumb, 4);
    gl.uniform1f(viewer.loc.cm, surfaces[0].halfSize[0] * 2 / 28);
    const c = viewer.layerColors;
    gl.uniform3f(viewer.loc.sponge, c[0], c[1], c[2]);
    gl.uniform3f(viewer.loc.filling, c[3], c[4], c[5]);
    gl.uniform3f(viewer.loc.ganache, c[6], c[7], c[8]);
  }
}

// the gallery model takes the place of the plain cake
function drawBase(viewer, modelToDraw, matrices, visible, visibleOpacity) {
  const gl = viewer.gl;
  const { model, view, mvp } = matrices, rotation = viewer.getRotationMatrix();
  gl.uniformMatrix4fv(viewer.loc.mvp, false, mvp);
  const orientation = new Float32Array([
    rotation[0], rotation[1], rotation[2], rotation[4], rotation[5], rotation[6],
    rotation[8], rotation[9], rotation[10]
  ]);
  gl.uniformMatrix3fv(viewer.loc.rotation, false, orientation);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (modelToDraw?.draw) {
    modelToDraw.draw(mvp, orientation);
    gl.useProgram(viewer.program);
  } else visible.filter(item => item.opacity >= .9999).forEach(item => viewer._drawMesh(item.mesh, 1, visibleOpacity));
  const mv = matMul(view, model);
  const depth = mesh => mv[2] * mesh.center[0] + mv[6] * mesh.center[1] +
    mv[10] * mesh.center[2] + mv[14];
  const fading = visible.filter(item => item.opacity > 0 && item.opacity < .9999)
    .sort((a, b) => depth(a.mesh) - depth(b.mesh));
  if (fading.length) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    fading.forEach(item => viewer._drawMesh(item.mesh, item.opacity, visibleOpacity));
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  if (viewer.drawCut) gl.uniform4f(viewer.loc.cut, 0, 0, 0, 0);
}

// draw decorations after the surface that supports them
function drawToppings(viewer, surfaces, visibleOpacity, mvp, force) {
  const gl = viewer.gl;
  gl.uniform1f(viewer.loc.bump, 0);
  try {
    const alphaFor = tier => visibleOpacity.get(surfaces[(tier || surfaces.length) - 1]) || 0;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const mesh of viewer.details.meshes) {
      const alpha = alphaFor(mesh.anchorTier);
      gl.depthMask(alpha >= .9999);
      if (alpha > 0)
        viewer._drawMesh(mesh, alpha, visibleOpacity);
    }
    viewer._drawAssetInstances(viewer._renderInstances(), alphaFor);
    gl.depthMask(false);
    viewer.details.drawText(mvp, alphaFor);
  } catch (error) {
    if (force)
      throw error;
    viewer._status('The customized preview could not draw. Please reload the page.', 'error');
    return false;
  } finally {
    if (viewer.details.program && (viewer.details.text || viewer.details.labels.length)) {
      if (viewer.textAttributes?.program !== viewer.details.program)
        viewer.textAttributes = {
          program: viewer.details.program,
          locations: ['aPos', 'aUV'].map(name => gl.getAttribLocation(viewer.details.program, name))
        };
      for (const location of viewer.textAttributes.locations)
        if (location >= 0) gl.disableVertexAttribArray?.(location);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  return true;
}

// leave the graphics settings ready for the next frame
function finishFrame(viewer, matrices, visibleOpacity) {
  const gl = viewer.gl;
  if (!viewer.loadingStructure && !viewer.contextLost && !gl.isContextLost?.()) {
    const issue = viewer._incomplete();
    if (issue) viewer._status(issue, issue.startsWith('Loading') ? 'pending' : 'partial');
    else viewer._status('3D preview ready.', 'ready');
  }
  viewer.frameMatrices = matrices;
  viewer.frameProjection = viewer._projectionContext(matrices, visibleOpacity);
  try {
    viewer.onFrame();
  } finally {
    viewer.frameMatrices = null;
    viewer.frameProjection = null;
  }
  if (viewer.transition || viewer.sizeTransition || viewer.sceneMove || viewer.layerFade || viewer.animating?.moving)
    viewer.requestDraw();
}

function draw(viewer, now, force = false) {
  if (viewer.disposed || viewer.contextLost || (!force && (!viewer.pageVisible || !viewer.sceneVisible)))
    return;
  const aspect = viewer._resize();
  if (aspect === null) {
    if (force)
      throw Error('The 3D preview has no drawable area.');
    return;
  }
  const modelToDraw = viewer.models.get(viewer.modelKey());
  const top = modelToDraw?.meshes[viewer.selection.tiers];
  const surfaces = top ? modelToDraw.meshes.slice(1, viewer.selection.tiers + 1) : [];
  if (viewer.details && top) {
    try {
      if (viewer.cameraBounds)
        viewer._updateCameraDetails();
      else
        viewer._prepareDetails(top, surfaces);
    } catch (error) {
      if (force)
        throw error;
      viewer._status('The customized preview could not draw. Please reload the page.', 'error');
      return;
    }
  }
  viewer.animating = force ? null : viewer.motion;
  viewer.animating?.frame(now);
  viewer.drawTime = now;
  if (!force) viewer._moveScene(now);
  viewer.drawCut = !viewer.gallery && !force && viewer.cut > .0001;
  const visible = viewer._weightsAt(now);
  const matrices = viewer.getMatrices(aspect, now);
  const visibleOpacity = new Map(visible.map(item => [item.mesh, item.opacity]));
  setMaterials(viewer, surfaces);
  drawBase(viewer, modelToDraw, matrices, visible, visibleOpacity);
  if (viewer.details && top && !viewer.drawCut &&
    !drawToppings(viewer, surfaces, visibleOpacity, matrices.mvp, force)) return;
  finishFrame(viewer, matrices, visibleOpacity);
}

export { drawMesh, drawAssetInstances, draw };
