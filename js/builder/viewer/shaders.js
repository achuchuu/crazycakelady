const vertex = `attribute vec3 aPos; attribute vec3 aNorm; attribute vec2 aPigment;
  attribute vec2 aAssetUv; attribute vec4 aAssetTangent;
  uniform mat4 uMVP; uniform mat3 uRotation;
  uniform vec3 uLift;
  uniform mediump vec2 uPop;
  uniform mediump vec4 uCut;
  uniform mediump vec3 uSurface;
  uniform mediump float uAsset; uniform mat4 uAssetTransform;
  varying mediump vec2 vPigment;
  varying mediump vec2 vAssetUv; varying mediump vec4 vAssetTangent;
  varying vec3 vNorm; varying vec3 vLocalNorm; varying vec3 vPosition;
  void main(){
    vec4 position = vec4(aPos, 1.0);
    vec3 normal = aNorm;
    if (uCut.z > 1.5) {
      float r = mix(uCut.x, uCut.y, aPos.x);
      float y = mix(uSurface.x, uSurface.y, aPos.y);
      position.xyz = aPos.z < .5 ? vec3(-uCut.x, y, r) : vec3(-r, y, uCut.x);
      normal = aPos.z < .5 ? vec3(-1.,0.,0.) : vec3(0.,0.,1.);
    }
    if (uAsset > 0.5) {
      position.xyz *= 1. + uPop.x;
      position = uAssetTransform * position;
      normal = normalize(mat3(uAssetTransform) * normal);
    }
    vNorm = normalize(uRotation * normal);
    vAssetUv = aAssetUv;
    vAssetTangent = vec4(uRotation * mat3(uAssetTransform) * aAssetTangent.xyz, aAssetTangent.w);
    vLocalNorm = normal; vPosition = position.xyz; vPigment = aPigment;
    position.xyz *= uLift.xyx;
    position.y += uLift.z;
    gl_Position = uMVP * position;
  }`;
const fragment = `precision mediump float;
  uniform vec3 uColor; uniform float uOpacity;
  uniform vec3 uFinish; // grain, horizontal ridges, sheen multiplier
  uniform float uPattern;
  uniform float uStrength;
  uniform mediump vec2 uPop;
  uniform vec4 uCut; // plane offset, reach, mode, half size
  uniform vec3 uSponge, uFilling, uGanache;
  uniform sampler2D uCrumb;
  uniform float uCm;
  uniform sampler2D uIcing;
  uniform float uBump;
  uniform vec3 uSurface; // bottom Y, top Y, board material flag
  uniform vec3 uContact; // upper tier bottom cap half-widths X/Z, visible opacity
  uniform float uContactCorner;
  uniform float uSquare;
  uniform mediump float uAsset; uniform vec3 uIvory;
  uniform vec4 uMaterial; // roughness, metallic, material mode, replace color factor
  uniform sampler2D uAssetBase; uniform sampler2D uAssetNormal; uniform sampler2D uAssetOrm;
  varying mediump vec2 vPigment;
  varying mediump vec2 vAssetUv; varying mediump vec4 vAssetTangent;
  varying vec3 vNorm; varying vec3 vLocalNorm; varying vec3 vPosition;
  vec3 toLinear(vec3 color) {
    return mix(color / 12.92, pow((color + 0.055) / 1.055, vec3(2.4)),
      step(vec3(0.04045), color));
  }
  vec3 toDisplay(vec3 color) {
    color = max(color, vec3(0.0));
    return mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055,
      step(vec3(0.0031308), color));
  }
  float contactShading() {
    vec2 halfSize = max(uContact.xy, vec2(0.01));
    float distanceToTier;
    if (uSquare > 0.5) {
      vec2 corner = abs(vPosition.xz) - halfSize + vec2(uContactCorner);
      distanceToTier = length(max(corner, 0.0))
        + min(max(corner.x, corner.y), 0.0) - uContactCorner;
    } else {
      distanceToTier = (length(vPosition.xz / halfSize) - 1.0)
        * min(halfSize.x, halfSize.y);
    }
    float nearTier = 1.0 - smoothstep(-0.01, 0.10, distanceToTier);
    float upward = smoothstep(0.45, 0.95, normalize(vLocalNorm).y);
    float nearTop = 1.0 - smoothstep(0.025, 0.08, abs(vPosition.y - uSurface.y));
    return nearTier * upward * nearTop * uContact.z;
  }
  void main(){
    if (uCut.z > 1.5) {
      float height = uSurface.y - uSurface.x;
      float h = (vPosition.y - uSurface.x) / height;
      float radius = uSquare > .5 ? max(abs(vPosition.x),abs(vPosition.z)) : length(vPosition.xz);
      float y = vPosition.y - uSurface.x;
      float rim = min(uCut.w - radius, min(y, height - y)) / uCm;
      if (rim < -.01) discard;
      // Match at the join, but sample different crumbs on either face.
      vec2 cm = vec2(vPosition.z + vPosition.x, y) / uCm;
      float wave = .10 * sin(cm.x * 1.2) + .05 * sin(cm.x * 2.3);
      float band = min(abs(cm.y - .34 * height / uCm - wave),
                       abs(cm.y - .66 * height / uCm + wave));
      float crumb = texture2D(uCrumb, cm / 18.).r * 2. - 1.;
      vec3 layer = mix(uFilling, uSponge * (1. + .06 * crumb), smoothstep(.44,.56,band));
      layer = mix(uGanache, layer, smoothstep(.43,.51,rim));
      layer = mix(uColor, layer, smoothstep(.19,.27,rim));
      // Matte cut surfaces use diffuse shading only, with no icing gloss.
      float shade = .84 + .12*step(.5,vLocalNorm.z) + .04*h;
      shade *= .86 + .14*smoothstep(0.,.25,radius);
      gl_FragColor = vec4(layer*shade*uOpacity,uOpacity);
      return;
    }
    if (uCut.z > .5 && vPosition.x < -uCut.x && vPosition.z > uCut.x) discard;
    vec3 n = normalize(vNorm);
    if (uBump > 0.0 && abs(vLocalNorm.y) < .95) {
      // Mipmapped, mirrored swatch height gradients follow the tier wall.
      vec2 uv = vec2(vPosition.x + vPosition.z, vPosition.y) * vec2(.78,1.36);
      vec2 slope = texture2D(uIcing,uv).rg - .5;
      n = normalize(n + vec3(slope*.45*uStrength,0.)*(1.-abs(vLocalNorm.y)));
    }
    if(uAsset > 0.5 && !gl_FrontFacing) n = -n;
    float roughness = uMaterial.x;
    float metallic = uMaterial.y;
    float occlusion = 1.0;
    if (uAsset > 0.5 && uMaterial.z > 1.5) {
      vec3 tangent = normalize(vAssetTangent.xyz - n * dot(n, vAssetTangent.xyz));
      vec3 bitangent = cross(n, tangent) * vAssetTangent.w;
      vec3 mapped = texture2D(uAssetNormal, vAssetUv).rgb * 2.0 - 1.0;
      n = normalize(mat3(tangent, bitangent, n) * vec3(mapped.xy * 0.85, mapped.z));
      vec3 orm = texture2D(uAssetOrm, vAssetUv).rgb;
      occlusion = orm.r;
      roughness = orm.g;
      metallic *= orm.b;
    }
    // Broad studio key and a weaker rear fill. Light and material factors
    // stay linear until display conversion. Keep headroom on pale caps.
    vec3 key = normalize(vec3(-0.64,0.86,0.58));
    vec3 fill = normalize(vec3(0.86,0.38,-0.48));
    float diffuse = max(0.0, (dot(n,key)+0.14)/1.14);
    vec3 ambient = mix(vec3(.315,.302,.294),vec3(.61,.60,.59),n.y*.5+.5);
    vec3 light = ambient + vec3(.445,.438,.43)*diffuse
      + vec3(.105,.105,.11)*max(dot(n,fill),0.0);
    float contact = uContact.z > 0.0 ? contactShading() * mix(.20,.29,uSurface.z) : 0.0;
    float surface = (1.0-uSurface.z) * (1.0-abs(normalize(vLocalNorm).y));
    float foot = max(0.0,vPosition.y-uSurface.x);
    float crease = surface * (.095*(1.0-smoothstep(0.0,.065,foot))
      + .07*(1.0-smoothstep(.0,.34,foot)));
    float facing = max(dot(n,normalize(key+vec3(0.0,0.0,1.0))),0.0);
    float sheen = mix(uFinish.z,1.0,uSurface.z) * pow(facing,mix(14.0,32.0,uSurface.z))
      * mix(.021,.032,uSurface.z);
    vec3 pigment = uAsset > .5 ? mix(uIvory,uColor,vPigment.y)*vPigment.x : toLinear(uColor);
    // Object-space detail follows the cake. Vary the reflected light
    // without changing geometry, UVs or the artist's color factors.
    if (uPattern > .5) {
      vec3 plain = light;
      vec3 p = vPosition;
      float bend = sin(4.1*p.z+2.3*p.y) + .52*sin(5.4*p.x-3.2*p.y);
      if (uPattern < 1.5) {
        float flow = 25.0*p.x+17.0*p.z+2.4*bend+.5*sin(8.0*p.y+3.0*p.x);
        float furrow = sin(flow)+.42*sin(2.1*flow+5.0*p.z)+.22*sin(4.4*flow);
        float bark = .055*furrow-.22*(1.0-smoothstep(.0,.55,abs(furrow+.65)));
        light *= 1.0 + mix(.12,1.0,surface)*bark;
      } else if (uPattern < 2.5) {
        float wash = smoothstep(-1.0,1.0,sin(3.2*p.x+4.0*p.y+bend)+.4*sin(7.3*p.z+2.3*bend));
        pigment = mix(pigment,vec3(1.0),.23*wash*uStrength);
        light *= .855+.145*wash;
      } else {
        float flow = p.x*6.5+p.y*3.6+bend*1.55+.19*sin(14.0*p.z+6.0*p.y);
        float vein = abs(sin(flow));
        light *= .96+.04*sin(flow)-.18*(1.0-smoothstep(.015,.16,vein))
          -.07*(1.0-smoothstep(.0,.37,vein));
      }
      light = mix(plain,light,uStrength);
    }
    if (uFinish.x > 0.0) {
      vec3 p = vPosition*38.0;
      float grain = sin(p.x+sin(p.z))*sin(p.y+sin(p.x+p.z))+.45*sin(2.7*p.y+p.z);
      light *= 1.0+uFinish.x*grain*(.35+.65*surface);
    }
    if (uFinish.y > .0 && uPattern < .5) {
      float band = vPosition.y*110.0;
      light *= 1.0+uFinish.y*surface*(sin(band)-.33*cos(2.0*band));
    }
    if (uAsset > 0.5 && uMaterial.z > 1.5)
      pigment = mix(pigment, vec3(1.0), uMaterial.w) * toLinear(texture2D(uAssetBase, vAssetUv).rgb);
    vec3 highlight = vec3(1.0,0.97,0.94) * sheen;
    if (uAsset > 0.5 && uMaterial.z > 0.5) {
      float gloss = 1.0 - roughness;
      float reflected = pow(facing, mix(8.0, 80.0, gloss));
      float edge = 1.0-max(n.z,0.0);
      highlight = reflected * mix(vec3(.075), pigment*.55, metallic) * gloss
        + pigment * metallic * (.07+.29*edge*edge);
      light *= mix(0.55, 1.0, occlusion);
    }
    vec3 rgb = toDisplay((pigment*light + highlight) * (1.0-contact-crease));
    if (uAsset > .5) rgb = mix(rgb,vec3(1.,.93,.7),uPop.y);
    gl_FragColor = vec4(rgb * uOpacity, uOpacity);
  }`;
function compileShader(gl, type, source) {
  const sh = gl.createShader(type);
  if (!sh)
    throw Error('The browser could not prepare the 3D preview.');
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const msg = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw Error(msg);
  }
  return sh;
}
function createProgram(gl) {
  const prog = gl.createProgram();
  if (!prog)
    throw Error('The browser could not prepare the 3D preview.');
  let vs = null, fs = null;
  try {
    vs = compileShader(gl, gl.VERTEX_SHADER, vertex);
    fs = compileShader(gl, gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(prog));
    return prog;
  }
  catch (error) {
    gl.deleteProgram(prog);
    throw error;
  }
  finally {
    if (vs)
      gl.deleteShader(vs);
    if (fs)
      gl.deleteShader(fs);
  }
}

export { createProgram };
