/* Native WebGL attachments in the original cake coordinates.
 * Related primitives are combined by owner/color, so a flower uses a few draws.
 * DOM handles are selection aids; the real meshes use the scene's depth buffer. */
(function(global) {
  'use strict';
  class CakeDetails {
    constructor(gl) {
      this.gl = gl;
      this.key = '';
      this.decorationKey = '';
      this.meshes = [];
      this.labels = [];
      this.text = null;
      this.decorationCount = 0;
      this.batch = null;
    }
    deleteLabel(label) {
      if (!label)
        return;
      this.gl.deleteTexture(label.texture);
      this.gl.deleteBuffer(label.mesh.buffer);
      this.gl.deleteBuffer(label.mesh.index);
    }
    clear() {
      for (const mesh of this.meshes) {
        this.gl.deleteBuffer(mesh.buffer);
        this.gl.deleteBuffer(mesh.index);
      }
      for (const label of this.labels)
        this.deleteLabel(label);
      this.deleteLabel(this.text);
      this.meshes = [];
      this.labels = [];
      this.text = null;
    }
    mesh(positions, normals, indices, color) {
      if (this.batch) {
        const key = color.join(',');
        const group = this.batch.get(key) || { positions: [], normals: [], indices: [], color };
        const offset = group.positions.length / 3;
        group.positions.push(...positions);
        group.normals.push(...normals);
        group.indices.push(...indices.map(index => index + offset));
        this.batch.set(key, group);
        return null;
      }
      const gl = this.gl, data = new Float32Array(positions.length * 2);
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      for (let vertex = 0; vertex < positions.length / 3; vertex++) {
        for (let axis = 0; axis < 3; axis++) {
          const value = positions[vertex * 3 + axis];
          data[vertex * 6 + axis] = value;
          data[vertex * 6 + axis + 3] = normals[vertex * 3 + axis];
          low[axis] = Math.min(low[axis], value);
          high[axis] = Math.max(high[axis], value);
        }
      }
      const mesh = {
        buffer: gl.createBuffer(), index: gl.createBuffer(), count: indices.length,
        color, bounds: low.map((value, axis) => [value, high[axis]]),
        material: 'detail', bottom: 0, top: 0, halfSize: [0, 0], square: false, contactCaster: null
      };
      if (!mesh.buffer || !mesh.index) {
        gl.deleteBuffer(mesh.buffer);
        gl.deleteBuffer(mesh.index);
        throw Error('Not enough graphics memory for decorations.');
      }
      this.meshes.push(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      return mesh;
    }
    ellipsoid(x, y, z, rx, ry, rz, color, angle = 0) {
      const positions = [], normals = [], indices = [], rows = 8, columns = 16;
      const cosine = Math.cos(angle), sine = Math.sin(angle);
      for (let row = 0; row <= rows; row++)
        for (let column = 0; column <= columns; column++) {
          const latitude = row / rows * Math.PI, longitude = column / columns * 2 * Math.PI;
          const vx = Math.sin(latitude) * Math.cos(longitude), vy = Math.cos(latitude);
          const vz = Math.sin(latitude) * Math.sin(longitude);
          positions.push(x + cosine * rx * vx - sine * rz * vz, y + ry * vy, z + sine * rx * vx + cosine * rz * vz);
          const nx = vx / rx, ny = vy / ry, nz = vz / rz, length = Math.hypot(nx, ny, nz);
          normals.push((cosine * nx - sine * nz) / length, ny / length, (sine * nx + cosine * nz) / length);
          if (row < rows && column < columns) {
            const index = row * (columns + 1) + column;
            indices.push(index, index + 1, index + columns + 1, index + 1, index + columns + 2, index + columns + 1);
          }
        }
      this.mesh(positions, normals, indices, color);
    }
    box(x, y, z, width, height, depth, color) {
      const positions = [], normals = [], indices = [];
      const faces = [
        [[1, 0, 0], [1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]],
        [[-1, 0, 0], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]],
        [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
        [[0, -1, 0], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
        [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
        [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]
      ];
      for (const [normal, ...points] of faces) {
        const start = positions.length / 3;
        for (const point of points) {
          positions.push(x + point[0] * width / 2, y + point[1] * height / 2, z + point[2] * depth / 2);
          normals.push(...normal);
        }
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
      this.mesh(positions, normals, indices, color);
    }
    // A star/heart is a thin solid shape, not an image floating above the cake.
    extrude(points, x, y, z, depth, color) {
      const positions = [], normals = [], indices = [];
      const area = points.reduce((sum, point, i) => {
        const next = points[(i + 1) % points.length];
        return sum + point[0] * next[1] - next[0] * point[1];
      }, 0);
      if (area < 0)
        points = [...points].reverse();
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        let start = positions.length / 3;
        positions.push(x, y, z + depth / 2, x + a[0], y + a[1], z + depth / 2, x + b[0], y + b[1], z + depth / 2);
        normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1);
        indices.push(start, start + 1, start + 2);
        start = positions.length / 3;
        positions.push(x, y, z - depth / 2, x + b[0], y + b[1], z - depth / 2, x + a[0], y + a[1], z - depth / 2);
        normals.push(0, 0, -1, 0, 0, -1, 0, 0, -1);
        indices.push(start, start + 1, start + 2);
        const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
        start = positions.length / 3;
        positions.push(x + a[0], y + a[1], z - depth / 2, x + b[0], y + b[1], z - depth / 2, x + b[0], y + b[1], z + depth / 2, x + a[0], y + a[1], z + depth / 2);
        for (let j = 0; j < 4; j++)
          normals.push(dy / length, -dx / length, 0);
        indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
      }
      this.mesh(positions, normals, indices, color);
    }
    flower(x, y, z) {
      const leaf = [.40, .53, .36];
      this.ellipsoid(x - .12, y + .025, z + .04, .14, .018, .045, leaf, -.3);
      this.ellipsoid(x + .10, y + .025, z + .06, .13, .018, .043, leaf, .7);
      for (let ring = 0; ring < 2; ring++) {
        const count = ring ? 6 : 8, radius = ring ? .045 : .105;
        for (let i = 0; i < count; i++) {
          const angle = i / count * Math.PI * 2 + ring * .4;
          this.ellipsoid(x + Math.cos(angle) * radius, y + .04 + ring * .035, z + Math.sin(angle) * radius, ring ? .07 : .105, .025, ring ? .042 : .06, ring ? [.96, .79, .75] : [.94, .73, .69], angle);
        }
      }
      this.ellipsoid(x, y + .095, z, .035, .025, .035, [.86, .65, .32]);
    }
    lathe(x,y,z,profile,color) {
      const positions=[],normals=[],indices=[],columns=24;
      for(let row=0;row<profile.length;row++) {
        const [height,radius]=profile[row];
        const before=profile[Math.max(0,row-1)],after=profile[Math.min(profile.length-1,row+1)];
        const slope=(after[1]-before[1])/Math.max(.0001,after[0]-before[0]);
        for(let col=0;col<=columns;col++) {
          const a=col/columns*Math.PI*2,nx=Math.cos(a),nz=Math.sin(a),length=Math.hypot(1,slope);
          positions.push(x+radius*nx,y+height,z+radius*nz);normals.push(nx/length,-slope/length,nz/length);
          if(row<profile.length-1 && col<columns){const i=row*(columns+1)+col;indices.push(i,i+columns+1,i+1,i+1,i+columns+1,i+columns+2);}
        }
      }
      this.mesh(positions,normals,indices,color);
    }
    addPiece(kind, x, y, z) {
      const cream = [1, .973, .94], gold = [.79, .62, .27];
      if (kind === 'flower')
        this.flower(x, y, z);
      else if (kind === 'pearl')
        this.ellipsoid(x, y + .045, z, .045, .045, .045, cream);
      else if (kind === 'candle') {
        this.lathe(x,y,z,[[0,0],[0,.027],[.18,.027],[.18,0]],[.98,.86,.77]);
        this.box(x,y+.188,z,.006,.02,.006,[.24,.18,.14]);
        this.ellipsoid(x, y + .205, z, .019, .03, .019, [1, .64, .2]);
      }
      else if (kind === 'star' || kind === 'heart') {
        this.box(x, y + .09, z, .015, .18, .015, gold);
        const points = [];
        const count = kind === 'star' ? 10 : 40;
        for (let i = 0; i < count; i++) {
          const angle = Math.PI / 2 + i / count * Math.PI * 2;
          if (kind === 'star') {
            const radius = i % 2 ? .065 : .14;
            points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
          }
          else {
            const t = i / count * Math.PI * 2;
            points.push([Math.pow(Math.sin(t), 3) * .14,
            (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 * .14]);
          }
        }
        this.extrude(points, x, y + .25, z, .025, kind === 'star' ? gold : [.84, .43, .46]);
      }
      else if (kind === 'strawberry') {
        this.lathe(x,y,z,[[0,0],[.02,.024],[.06,.052],[.10,.064],[.13,.05],[.143,0]],[.72,.18,.18]);
        for(let row=0;row<3;row++)for(let i=0;i<5;i++){
          const angle=i/5*Math.PI*2+row*.5,radius=[.031,.054,.061][row];
          this.ellipsoid(x+Math.cos(angle)*radius,y+.03+row*.033,z+Math.sin(angle)*radius,.003,.005,.003,[.93,.79,.49]);
        }
        for (let i = 0; i < 5; i++) {
          const angle = i / 5 * Math.PI * 2;
          this.ellipsoid(x + Math.cos(angle) * .035, y + .143, z + Math.sin(angle) * .035, .045, .008, .018, [.35, .5, .27], angle);
        }
      }
      else if (kind === 'macaron') {
        this.ellipsoid(x, y + .034, z, .09, .034, .09, [.83, .65, .71]);
        this.ellipsoid(x, y + .06, z, .085, .014, .085, cream);
        this.ellipsoid(x, y + .087, z, .09, .034, .09, [.89, .72, .77]);
      }
      else if (kind === 'sprinkles') {
        const colors = [[.9, .55, .5], [.91, .78, .48], [.48, .66, .6], [.69, .58, .76]];
        for (let i = 0; i < 12; i++) {
          const angle = i * 2.39996, radius = .035 + Math.sqrt(i / 12) * .12;
          this.box(x + Math.cos(angle) * radius, y + .012, z + Math.sin(angle) * radius, i % 2 ? .012 : .035, .014, i % 2 ? .035 : .012, colors[i % colors.length]);
        }
      }
      else if (kind === 'birthday') {
        this.box(x - .10, y + .075, z, .012, .15, .012, gold);
        this.box(x + .10, y + .075, z, .012, .15, .012, gold);
        this.box(x, y + .21, z, .44, .15, .025, cream);
      }
    }
    update(state, top, options, surfaces = [top]) {
      const shape = surfaces.map(surface => [surface.top, ...surface.halfSize]);
      const decorationKey = JSON.stringify([state.decorations, shape, options]);
      const key = JSON.stringify([decorationKey, state.message, state.messageStyle, state.messageLettering, state.messageColor, state.surfaceColor]);
      if (key === this.key)
        return;
      const sameDecorations = decorationKey === this.decorationKey;
      const keep = sameDecorations ? this.meshes.splice(0, this.decorationCount) : [];
      const keepLabels = sameDecorations ? this.labels.splice(0) : [];
      this.clear();
      this.meshes = keep;
      this.labels = keepLabels;
      this.key = key;
      this.decorationKey = decorationKey;
      for (const piece of sameDecorations ? [] : state.decorations || []) {
        const option = options.find(item => item.type === piece.type);
        if (!option)
          continue;
        const tier = Math.min(surfaces.length, Math.max(1, piece.tier || surfaces.length));
        const surface = surfaces[tier - 1] || top;
        const x = (piece.x / 50 - 1) * surface.halfSize[0], z = (piece.y / 50 - 1) * surface.halfSize[1], y = surface.top + .008;
        this.batch = new Map();
        this.addPiece(option.kind, x, y, z);
        const groups = [...this.batch.values()];
        this.batch = null;
        for (const group of groups) {
          const mesh = this.mesh(group.positions, group.normals, group.indices, group.color);
          mesh.owner = piece.id;
          mesh.anchorTier = tier;
        }
        if (option.kind === 'birthday') {
          const label = this.makeLabel('Happy Birthday', [x - .22, y + .135, z + .014, x + .22, y + .135, z + .014,
          x + .22, y + .285, z + .014, x - .22, y + .285, z + .014], [0, 0, 1]);
          if (label) {
            label.tier = tier;
            label.mesh.owner = piece.id;
            this.labels.push(label);
          }
        }
      }
      this.decorationCount = this.meshes.length;
      if (state.message)
        this.makeMessage(state, top);
    }
    makeLabel(message, points, normal, appearance = {}) {
      const gl = this.gl, canvas = document.createElement('canvas');
      canvas.width = 768;
      canvas.height = 240;
      const context = canvas.getContext('2d');
      if (!context)
        return null;
      const transparent=appearance.transparent===true;
      if(!transparent){context.fillStyle='#FFF8F0';context.fillRect(0,0,768,240);}
      else context.clearRect(0,0,768,240);
      context.fillStyle=appearance.color || '#3B2418';
      context.textAlign='center';context.textBaseline='middle';
      const token=appearance.lettering==='simple'?'--font-body':'--font-heading';
      const family=global.getComputedStyle?.(document.documentElement)?.getPropertyValue(token).trim() || (token==='--font-body'?'Arial':'Georgia');
      let size=78;context.font=`600 ${size}px ${family}`;
      let lines=[message];
      if(transparent && context.measureText(message).width>710) {
        const middle=Math.ceil(message.length/2);
        const space=message.lastIndexOf(' ',middle);
        const split=space>message.length/4?space:middle;
        lines=[message.slice(0,split).trim(),message.slice(split).trim()];
      }
      while(lines.some(line=>context.measureText(line).width>710) && size>24){size--;context.font=`600 ${size}px ${family}`;}
      if(transparent){context.shadowColor='rgba(59,36,24,.28)';context.shadowBlur=2;context.shadowOffsetY=2;}
      lines.forEach((line,index)=>context.fillText(line,384,lines.length===1?120:75+index*90,710));
      const mesh = this.mesh(points, [...normal, ...normal, ...normal, ...normal], [0, 1, 2, 0, 2, 3], [1, .973, .94]);
      this.meshes.pop();
      const texture = gl.createTexture();
      if (!texture) {
        gl.deleteBuffer(mesh.buffer);
        gl.deleteBuffer(mesh.index);
        throw Error('Message texture could not be allocated.');
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      return { mesh, texture };
    }
    messageInk(state, upright) {
      const hex=normal=>/^#[0-9a-f]{6}$/i.test(normal || '')?normal:'#F6E1DC';
      const luminance=value=>{
        const channels=[1,3,5].map(i=>parseInt(hex(value).slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
        return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
      };
      const background=luminance(upright?'#FFF8F0':state.surfaceColor);
      const dark='#3B2418',light='#FFF8F0';
      const ratio=value=>{const foreground=luminance(value);return (Math.max(background,foreground)+.05)/(Math.min(background,foreground)+.05);};
      const requested=state.messageColor==='ivory'?light:state.messageColor==='chocolate'?dark:null;
      return requested && ratio(requested)>=4.5?requested:ratio(dark)>=ratio(light)?dark:light;
    }
    makeMessage(state, top) {
      const y=top.top,upright=state.messageStyle==='topper';
      const transparent=state.messageStyle==='piped'||upright;
      // Fit the lettering to the real top tier, including the small fifth tier.
      const width=Math.min(1.04,Math.min(...top.halfSize)*1.5);
      const half=width/2,height=width*(upright?.25:.32);
      if(upright){
        const support=width*.055;
        this.box(-width*.30,y+support/2,0,.012,support,.012,[.70,.53,.32]);
        this.box(width*.30,y+support/2,0,.012,support,.012,[.70,.53,.32]);
        this.box(0,y+support,0,width,.012,.014,[.70,.53,.32]);
      }
      const bottom=y+width*.055;
      const points=upright
        ? [-half,bottom,.008,half,bottom,.008,half,bottom+height,.008,-half,bottom+height,.008]
        : [-half,y+.008,height/2,half,y+.008,height/2,half,y+.008,-height/2,-half,y+.008,-height/2];
      this.text=this.makeLabel(state.message,points,upright?[0,0,1]:[0,1,0],{
        transparent,lettering:state.messageLettering,color:this.messageInk(state,upright)
      });
    }
    prepareTextProgram() {
      if (this.program)
        return;
      const gl = this.gl, shaders = [], program = gl.createProgram();
      try {
        const sources = [
          [gl.VERTEX_SHADER, 'attribute vec3 aPos; attribute vec2 aUV; uniform mat4 uMVP; varying vec2 uv; void main(){uv=aUV;gl_Position=uMVP*vec4(aPos,1.0);}'],
          [gl.FRAGMENT_SHADER, 'precision mediump float; uniform sampler2D uText; uniform float uOpacity; varying vec2 uv; void main(){vec4 c=texture2D(uText,uv);if(c.a<0.03)discard;gl_FragColor=vec4(c.rgb*c.a*uOpacity,c.a*uOpacity);}']
        ];
        for (const [type, source] of sources) {
          const shader = gl.createShader(type);
          shaders.push(shader);
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            throw Error('Message shader could not compile.');
          gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
          throw Error('Message shader could not link.');
        this.program = program;
        this.uv = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uv);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
      }
      catch (error) {
        gl.deleteProgram(program);
        throw error;
      }
      finally {
        shaders.forEach(shader => gl.deleteShader(shader));
      }
    }
    drawText(mvp, opacity) {
      const labels = [...this.labels, ...(this.text ? [this.text] : [])];
      if (!labels.length)
        return;
      this.prepareTextProgram();
      const gl = this.gl, program = this.program;
      gl.useProgram(program);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uMVP'), false, mvp);
      for (const label of labels) {
        const alpha = typeof opacity === 'function' ? opacity(label.tier) : opacity;
        if (alpha <= 0)
          continue;
        gl.depthMask(alpha >= .9999);
        gl.uniform1f(gl.getUniformLocation(program, 'uOpacity'), alpha);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, label.texture);
        gl.uniform1i(gl.getUniformLocation(program, 'uText'), 0);
        const position = gl.getAttribLocation(program, 'aPos'), uv = gl.getAttribLocation(program, 'aUV');
        gl.bindBuffer(gl.ARRAY_BUFFER, label.mesh.buffer);
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uv);
        gl.enableVertexAttribArray(uv);
        gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 8, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, label.mesh.index);
        gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
      }
    }
    dispose() {
      this.clear();
      if (this.program)
        this.gl.deleteProgram(this.program);
      if (this.uv)
        this.gl.deleteBuffer(this.uv);
    }
  }
  global.CakeDetails = CakeDetails;
})(window);
