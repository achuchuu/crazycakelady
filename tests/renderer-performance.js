/* Development-only browser profiler. Not loaded by the production Builder. */
(async function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const counts = [1, 10, 20, 50, 100, 200];
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const summary = values => {
    const sorted = values.slice().sort((a, b) => a - b);
    return { median: sorted[Math.floor(sorted.length / 2)], p95: sorted[Math.ceil(sorted.length * .95) - 1], samples: values };
  };
  let report = null;
  const source = new URL(new URLSearchParams(location.search).get('renderer') || 'js/cake-renderer.js', document.baseURI);
  if (source.origin !== location.origin || !source.pathname.endsWith('.js')) {
    $('status').textContent = 'Renderer must be a same-origin .js file.';
    return;
  }
  try {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = source.href; script.onload = resolve; script.onerror = () => reject(Error('Renderer script did not load.'));
      document.head.append(script);
    });
  } catch (error) { $('status').textContent = error.message; return; }

  function instrument(gl) {
    const calls = {}, live = { Buffer: new Set(), Texture: new Set(), Program: new Set(), Shader: new Set() }, originals = new Map();
    const wrap = (name, fn) => { const original = gl[name].bind(gl); originals.set(name, gl[name]); gl[name] = (...args) => { calls[name] = (calls[name] || 0) + 1; return fn(original, args); }; };
    for (const kind of Object.keys(live)) {
      wrap('create' + kind, (fn, args) => { const object = fn(...args); if (object) live[kind].add(object); return object; });
      wrap('delete' + kind, (fn, args) => { live[kind].delete(args[0]); return fn(...args); });
    }
    for (const name of ['drawElements', 'bindBuffer', 'bufferData', 'bindTexture', 'texImage2D', 'useProgram',
      'uniform1f', 'uniform1i', 'uniform3fv', 'uniform4f', 'uniformMatrix4fv', 'uniformMatrix3fv', 'vertexAttribPointer'])
      wrap(name, (fn, args) => fn(...args));
    return { calls, live, reset() { for (const key of Object.keys(calls)) delete calls[key]; },
      sizes() { return Object.fromEntries(Object.entries(live).map(([key, value]) => [key, value.size])); },
      invalidate() { for (const set of Object.values(live)) set.clear(); },
      restore() { for (const [name, fn] of originals) gl[name] = fn; }
    };
  }
  function pieces(count, kind) {
    const stack = CakeGeometry.getStack('round');
    const ids = kind === 'mixed' ? ['rose', 'strawberry', 'tulip', 'fig', 'cherry', 'daisy', 'blueberry', 'star'] : ['rose'];
    return Array.from({ length: count }, (_, i) => {
      const definition = DecorationCatalog.get(ids[i % ids.length]) || DecorationCatalog.entries[0];
      return CakeDecorationAssets.normalize({ id: 'w4-' + i, x: 10 + (i % 10) * 8,
        y: 10 + (Math.floor(i / 10) % 10) * 8, rotation: (i * 37) % 360, surface: 'top' }, definition, 1, stack[1], null);
    });
  }
  function eventOnce(target, name, timeout = 15000) {
    return new Promise((resolve, reject) => {
      const done = event => { clearTimeout(timer); target.removeEventListener(name, done); resolve(event); };
      const timer = setTimeout(() => { target.removeEventListener(name, done); reject(Error('Timed out waiting for ' + name)); }, timeout);
      target.addEventListener(name, done);
    });
  }
  $('run').addEventListener('click', async () => {
    $('run').disabled = true; $('download').disabled = true; $('results').textContent = '';
    const canvas = $('canvas');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true });
    if (!gl) { $('status').textContent = 'WebGL unavailable. No measurements made.'; $('run').disabled = false; return; }
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const tracker = instrument(gl);
    let viewer, active = [], pending = null, drawStart = 0, loadStart = 0;
    const errors = [], recoveryNotices = [];
    let simulatingLoss = false;
    const lost = () => tracker.invalidate(); canvas.addEventListener('webglcontextlost', lost);
    report = {
      measurement: 'Browser CPU submission and request-to-submission delay; NOT GPU time or displayed FPS',
      source: source.href, capturedAt: new Date().toISOString(),
      environment: { userAgent: navigator.userAgent, platform: navigator.platform, devicePixelRatio,
        viewport: [innerWidth, innerHeight], cssCanvas: [canvas.clientWidth, canvas.clientHeight],
        renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unavailable',
        vendor: debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : 'unavailable',
        webglVersion: gl.getParameter(gl.VERSION), maxVertexAttributes: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
        instancingAvailable: Boolean(gl.getExtension('ANGLE_instanced_arrays')), gpuTimerMeasured: false,
        contextAttributes: gl.getContextAttributes() },
      procedure: { warmupFrames: 6, sampledFrames: 24, yawStep: .02, counts,
        cachePolicy: 'One renderer. First-use loads followed by warm frames; reload page for a fresh CPU cache.',
        syntheticPlacement: 'Grid with intentional overlaps at high counts; NOT a placement-validity test.' },
      scenes: [], checks: [], errors, recoveryNotices
    };
    const check = (name, pass, details = null) => report.checks.push({name, status: pass ? 'PASS' : 'FAIL', details});
    const measuredFrame = () => new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending = null; reject(Error('Frame submission timed out')); }, 15000);
      pending = { requestedAt: performance.now(), resolve: value => { clearTimeout(timer); resolve(value); } };
      viewer.rotateYaw(.02);
    });
    try {
      viewer = new CakeRenderer(canvas, { autoFitStructure: true, observeVisibility: false,
        onStatus: (message, failed) => {
          if (!failed) return;
          if (simulatingLoss && message === '3D preview interrupted. Waiting for graphics to recover.')
            recoveryNotices.push(message);
          else errors.push(message);
        } });
      const draw = viewer._draw.bind(viewer);
      viewer._draw = (...args) => { drawStart = performance.now(); return draw(...args); };
      viewer.onFrame = () => {
        const markerStart = performance.now();
        for (const piece of active) viewer.projectDecoration(piece);
        const end = performance.now();
        if (pending) {
          const current = pending; pending = null;
          current.resolve({ cpuSubmissionMs: end - drawStart, markerMs: end - markerStart,
            requestToSubmissionMs: end - current.requestedAt, rafIntervalTimestamp: end });
        }
      };
      await viewer.ready;
      let state;
      for (const kind of ['repeated', 'mixed']) for (const count of counts) {
        $('status').textContent = 'Measuring ' + kind + ' / ' + count + ' decorations';
        active = pieces(count, kind);
        state = { shape: 'round', tiers: 1, weight: '1kg', color: '#F6E1DC', decorations: active, message: '' };
        const resourceStart = performance.getEntriesByType('resource').length;
        loadStart = performance.now();
        await viewer.update(state); await viewer.waitForDecorationAssets(active);
        await measuredFrame(); const preparationMs = performance.now() - loadStart;
        for (let i = 0; i < 6; i++) await measuredFrame();
        const instances = viewer.details.instances, samples = [];
        tracker.reset();
        for (let i = 0; i < 24; i++) samples.push(await measuredFrame());
        const intervals = samples.slice(1).map((item, i) => item.rafIntervalTimestamp - samples[i].rafIntervalTimestamp);
        report.scenes.push({ kind, count, preparationMs,
          firstUseRequests: performance.getEntriesByType('resource').slice(resourceStart).map(entry => ({
            name: entry.name, durationMs: entry.duration, transferSize: entry.transferSize, decodedBodySize: entry.decodedBodySize })),
          drawingBuffer: [canvas.width, canvas.height],
          cpuSubmissionMs: summary(samples.map(item => item.cpuSubmissionMs)),
          markerMs: summary(samples.map(item => item.markerMs)),
          requestToSubmissionMs: summary(samples.map(item => item.requestToSubmissionMs)),
          callbackIntervalMs: summary(intervals),
          callsPerFrame: Object.fromEntries(Object.entries(tracker.calls).map(([key, value]) => [key, value / 24])),
          liveHandles: tracker.sizes(), uniqueMeshBuffers: new Set(instances.map(item => item.mesh)).size,
          sharedInstancesUnchanged: instances === viewer.details.instances, glError: gl.getError(),
          heapSample: performance.memory ? {usedJSHeapSize: performance.memory.usedJSHeapSize,
            note: 'Optional browser heap estimate, not GPU memory or a leak proof'} : null });
        check(kind + '/' + count + ' all instances ready', instances.length === count && instances.every(item => item.mesh));
        check(kind + '/' + count + ' no WebGL error', report.scenes.at(-1).glError === gl.NO_ERROR);
      }
      const beforeIdle = tracker.calls.drawElements || 0;
      await delay(250); check('on-demand idle draw count stays unchanged', beforeIdle === (tracker.calls.drawElements || 0));
      const beforeMemory = tracker.sizes();
      for (let i = 0; i < 4; i++) {
        active = []; await viewer.update({...state, decorations: []}); await measuredFrame();
        active = state.decorations; await viewer.update(state); await measuredFrame();
      }
      check('remove/re-add reuses buffer and texture handles', JSON.stringify(beforeMemory) === JSON.stringify(tracker.sizes()), {before:beforeMemory, after:tracker.sizes()});
      await viewer.update({...state, message:'Workspace 4', messageStyle:'topper'});
      await measuredFrame(); await measuredFrame();
      check('text-to-cake attribute boundary has no WebGL error', gl.getError() === gl.NO_ERROR);
      await viewer.update(state); await measuredFrame();
      const recover = gl.getExtension('WEBGL_lose_context');
      if (recover) {
        for (let cycle = 0; cycle < 2; cycle++) {
          simulatingLoss = true;
          const loss = eventOnce(canvas,'webglcontextlost'); recover.loseContext(); await loss;
          simulatingLoss = false;
          await delay(100);
          const restored = eventOnce(canvas,'webglcontextrestored'); recover.restoreContext(); await restored;
          await viewer._load(viewer.modelKey()); await viewer.waitForDecorationAssets(active); await measuredFrame();
          check('context recovery ' + (cycle+1), !viewer.contextLost && viewer.details.instances.every(item => item.mesh) && gl.getError() === gl.NO_ERROR,
            {liveHandles:tracker.sizes()});
        }
      } else report.checks.push({name:'context recovery',status:'NOT RUN',details:'WEBGL_lose_context unavailable'});
      canvas.style.width='375px';canvas.style.height='600px';await frame();await measuredFrame();
      check('DPR cap preserves aspect within rounding error', canvas.width <= 1600 && canvas.height <= 1600
        && Math.abs(canvas.width/canvas.height - 375/600) < .005, {drawingBuffer:[canvas.width,canvas.height],dpr:devicePixelRatio});
      canvas.style.width='640px';canvas.style.height='480px';await frame();await measuredFrame();
      if (viewer.previewDecoration) {
        const committed = JSON.stringify(viewer.detailState), buffers = tracker.sizes().Buffer;
        const accepted = viewer.previewDecoration('w4-0',{x:55,y:45});await measuredFrame();
        check('preview is render-only and reuses buffers', accepted && JSON.stringify(viewer.detailState)===committed && tracker.sizes().Buffer===buffers);
        viewer.clearDecorationPreview();await measuredFrame();
      } else report.checks.push({name:'preview integration',status:'NOT RUN',details:'Baseline has no preview interface'});
      viewer.dispose();
      check('renderer deletes all owned GL handles', Object.values(tracker.sizes()).every(value => value===0),tracker.sizes());
      $('status').textContent = report.checks.some(item=>item.status==='FAIL') || errors.length ? 'Completed with failures. Inspect results.' : 'Procedure completed. Target-device review is still required.';
    } catch (error) {
      errors.push(error.stack || error.message); $('status').textContent = 'Stopped: ' + error.message;
    } finally {
      viewer?.dispose(); canvas.removeEventListener('webglcontextlost',lost);tracker.restore();
      $('results').textContent = JSON.stringify(report,null,2);
      $('run').disabled=false;$('download').disabled=false;
    }
  });
  $('download').addEventListener('click', () => {
    if (!report) return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='ccl-renderer-profile.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
})();
