// Reader for the supplied static web exports only. They use untransformed nodes,
// packed accessors, indexed triangles and a single embedded buffer.
(function (global) {
  'use strict';
  const types = {5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
  const widths = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  function parse(buffer) {
    const view = new DataView(buffer);
    const word = i=>view.getUint32(i,true);
    const start = 20+word(12);
    if (word(0)!==0x46546c67 || word(4)!==2 || word(8)!==buffer.byteLength ||
        word(16)!==0x4e4f534a || word(start+4)!==0x004e4942 || start+8+word(start)!==buffer.byteLength)
      throw Error('Invalid web model');
    const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,word(12))));
    function values(index) {
      const a = doc.accessors[index], v = doc.bufferViews[a.bufferView], Type = types[a.componentType];
      const count = a.count*widths[a.type];
      if (!Type || !count || v.buffer || v.byteStride || a.sparse ||
          (a.byteOffset||0)+count*Type.BYTES_PER_ELEMENT>v.byteLength) throw Error('Unsupported accessor');
      return new Type(buffer,start+8+(v.byteOffset||0)+(a.byteOffset||0),count);
    }
    const parts = [];
    for (const node of doc.nodes) {
      if (node.matrix || node.translation || node.rotation || node.scale) throw Error('Expected baked geometry');
      if (node.mesh == null) continue;
      for (const p of doc.meshes[node.mesh].primitives) {
        const a = p.attributes, material = doc.materials[p.material];
        const positions = values(a.POSITION), normals = values(a.NORMAL), colors = values(a.COLOR_0);
        const indices = values(p.indices);
        if ((p.mode ?? 4)!==4 || !indices.length || indices.length%3 || normals.length!==positions.length ||
            colors.length!==positions.length/3*4 || indices.some(i=>i>=positions.length/3)) throw Error('Invalid web mesh');
        parts.push({node:node.name, material:material.name, positions, normals, colors, indices,
          ...material.pbrMetallicRoughness});
      }
    }
    if (!parts.length) throw Error('Missing web mesh');
    return parts;
  }
  global.StudioGLB = Object.freeze({parse});
})(window);
