import { BuilderCatalog } from '../logic/catalog.js';
import { normalizeColor, selection, normalizeWeight, WEIGHT_SCALES, motionDisabled, TRANSITION_MS } from './scene.js';
import { GalleryCakes } from '../logic/gallery.js';
import { clamp, smoother } from './math.js';

function update(viewer, state) {
    const changedBase = viewer.gallery?.id !== state.inspiredBy?.id;
    if (changedBase) {
      viewer._releaseGallery();
      viewer.current = [];
      viewer.transition = null;
      viewer._invalidateScene();
    }
    viewer.gallery = state.inspiredBy;
    if (changedBase) {
      viewer.sceneMove = null;
      const { yaw, pitch, cut } = viewer._stepView();
      Object.assign(viewer.view, { yaw, pitch, zoom: 1 });
      viewer.cut = cut;
    }
    if (viewer.gallery && !changedBase) {
      viewer.models.get(viewer.modelKey())?.colors(viewer.gallery.partColors);
      viewer.requestDraw();
    }
    viewer.motion?.change(state);
    viewer._updateLayers(state);
    viewer.icingId = state.frosting;
    viewer._prepareIcing(viewer.icingId);
    // A committed snapshot supersedes any temporary render-only preview.
    viewer.clearDecorationPreview();
    viewer.setWeight(state.weight);
    viewer.setColor(state.color);
    const tierColors = Array.from({ length: BuilderCatalog?.maxTiers || 3 }, (_, i) => normalizeColor(state.tierColors?.[i]));
    const frosting = viewer.frostings.find(item => item.id === state.frosting);
    const finish = frosting ? [frosting.grain, frosting.ridges, frosting.sheen] : [0, 0, 1];
    const body = viewer.gallery && GalleryCakes.get(viewer.gallery.id).tiers.at(-1);
    const surfaceColor = body ? viewer.gallery.partColors[body.partId] || body.defaultColor
      : tierColors[Math.max(0,Number(state.tiers)-1)] || normalizeColor(state.color) || viewer.color;
    const details = { decorations: state.decorations || [], message: state.message || '', messageStyle: state.messageStyle || 'plaque', ...(state.message ? {messageLettering:state.messageLettering,messageColor:state.messageColor,surfaceColor} : {}) };
    const pattern = frosting?.pattern || 0;
    if (JSON.stringify([tierColors, finish, details, pattern]) !== JSON.stringify([viewer.tierColors, viewer.finish, viewer.detailState, viewer.pattern])) {
      viewer.tierColors = tierColors;
      viewer.finish = finish;
      viewer.pattern = pattern;
      viewer.detailState = JSON.parse(JSON.stringify(details));
      if (!viewer.contextLost && !viewer.loadingStructure && viewer.statusPhase === 'ready')
        viewer._status('Updating 3D cake…', 'pending');
      viewer.requestDraw();
    }
    const next = selection(state.shape, state.tiers);
    const profile = state.heightProfile === 'tall' && next.tiers === 1 ? 'tall' : 'standard';
    if (changedBase || next.shape !== viewer.selection.shape || next.tiers !== viewer.selection.tiers || profile !== viewer.profile) {
      viewer.ready = viewer.select(next.shape, next.tiers, profile);
      return viewer.ready;
    }
    return viewer.loadingStructure ? viewer.ready : Promise.resolve(viewer.getSelection());
  }

function colorChannels(viewer, hex) {
    return [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255);
  }

function setColor(viewer, value) {
    const next = normalizeColor(value);
    if (!next || next === viewer.color)
      return viewer.color;
    viewer.color = next;
    viewer.cakeColor = viewer._colorChannels(next);
    viewer.requestDraw();
    return viewer.color;
  }

function setWeight(viewer, weight, { immediate = false } = {}) {
    const next = normalizeWeight(weight);
    if (next === viewer.weight && (!immediate || !viewer.sizeTransition))
      return viewer.weight;
    const now = performance.now(), from = viewer._sizeAt(now), to = WEIGHT_SCALES[next];
    viewer.weight = next;
    if (immediate || motionDisabled()
      || Math.abs(from - to) < 1e-8) {
      viewer.sizeScale = to;
      viewer.sizeTransition = null;
    }
    else {
      viewer.sizeTransition = { from, to, started: now, duration: TRANSITION_MS };
    }
    if (viewer.cameraBounds) viewer._refreshFitBaseline();
    viewer._reanchor();
    viewer.requestDraw();
    return viewer.weight;
  }

function sizeAt(viewer, now = performance.now()) {
    if (!viewer.sizeTransition)
      return viewer.sizeScale;
    const tr = viewer.sizeTransition, progress = clamp((now - tr.started) / tr.duration, 0, 1);
    viewer.sizeScale = tr.from + (tr.to - tr.from) * smoother(progress);
    if (progress === 1)
      viewer.sizeTransition = null;
    return viewer.sizeScale;
  }

export { update, colorChannels, setColor, setWeight, sizeAt };
