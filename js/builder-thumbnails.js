/* One temporary WebGL context makes matching thumbnails from the live meshes.
   No design state or customer camera is changed. SVG art remains the fallback. */
(async function () {
  'use strict';
  if (!window.CakeRenderer || !window.CakeDetails || !window.BuilderCatalog) return;
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:-1000px;top:0;width:160px;height:160px;pointer-events:none';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:160px;height:160px';
  host.append(canvas); document.body.append(host);
  let viewer, piece;
  try {
    viewer = new window.CakeRenderer(canvas, { inputElement: host, observeVisibility: false,
      shape: 'round', tiers: 1, weight: '1kg', color: '#F6E1DC', frostings: window.BuilderCatalog.appearances });
    await viewer.ready;
    for (const appearance of window.BuilderCatalog.appearances) {
      await viewer.update({ shape:'round', tiers:1, weight:'1kg', color:'#F6E1DC', frosting:appearance.id,
        heightProfile:'standard', tierColors:[], decorations:[], message:'' });
      viewer.fitView({ settle:false });
      const source = viewer.snapshot(160);
      const image = document.querySelector(`#cake-finish-choices button:nth-child(${window.BuilderCatalog.appearances.indexOf(appearance)+1}) img`);
      if (image) image.src = source;
    }
    const gl = viewer.gl;
    piece = new window.CakeDetails(gl);
    const kinds = ['candle','star','heart','strawberry','sprinkles','macaron','birthday'];
    const sx=Math.sin(.75), cx=Math.cos(.75), sy=Math.sin(-.3), cy=Math.cos(-.3);
    const r=[cy,sy*sx,sy*cx, 0,cx,-sx, -sy,cy*sx,cy*cx];
    for (const kind of kinds) {
      piece.clear(); piece.addPiece(kind,0,0,0);
      const points=[];
      for (const mesh of piece.meshes) for (const x of mesh.bounds[0]) for(const y of mesh.bounds[1]) for(const z of mesh.bounds[2])
        points.push([r[0]*x+r[1]*y+r[2]*z,r[3]*x+r[4]*y+r[5]*z,r[6]*x+r[7]*y+r[8]*z]);
      const low=[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))), high=[0,1,2].map(i=>Math.max(...points.map(p=>p[i])));
      const center=low.map((v,i)=>(v+high[i])/2), scale=1.5/Math.max(high[0]-low[0],high[1]-low[1],.01);
      const m=[r[0]*scale,r[3]*scale,-r[6]*scale,0,r[1]*scale,r[4]*scale,-r[7]*scale,0,
        r[2]*scale,r[5]*scale,-r[8]*scale,0,-center[0]*scale,-center[1]*scale,center[2]*scale,1];
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(1,.973,.941,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.useProgram(viewer.program);
      gl.uniformMatrix4fv(viewer.loc.mvp,false,new Float32Array(m));
      gl.uniformMatrix3fv(viewer.loc.rotation,false,new Float32Array([r[0],r[3],r[6],r[1],r[4],r[7],r[2],r[5],r[8]]));
      piece.meshes.forEach(mesh=>viewer._drawMesh(mesh,1,new Map()));
      const source=canvas.toDataURL('image/png');
      document.querySelectorAll('#cake-decoration-palette .cake-builder__decoration-choice').forEach(button=>{
        const name=button.querySelector('strong')?.textContent;
        const types={'Candle':'candle','Star topper':'star','Heart topper':'heart',
          'Strawberry':'strawberry','Sprinkles':'sprinkles','Macaron':'macaron','Happy Birthday topper':'birthday'};
        if(types[name]===kind) button.querySelector('img').src=source;
      });
    }
  } catch (_) {
    // Static schematic art remains available when graphics cannot be allocated.
  } finally {
    piece?.dispose(); viewer?.dispose(); host.remove();
  }
})();
