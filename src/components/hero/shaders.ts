/**
 * All colours are written display-referred (no tone mapping, no colour-space
 * conversion), so the photo reaches the screen exactly as it was supplied.
 */

/** Direction light travels, as xy drift per unit of depth away from the viewer. */
const common = /* glsl */ `
  const vec2 LIGHT_DRIFT = vec2(0.50, -0.52);

  uniform sampler2D uPersonMask;
  uniform vec4 uPersonRect;   // centre xy, size xy
  uniform float uPersonZ;
  uniform vec2 uFrameCenter;
  uniform vec2 uFrameSize;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  // Half a code value of noise: hides banding in the dark gradients.
  float dither() { return (hash(gl_FragCoord.xy) - 0.5) / 160.0; }

  // Follow the light back to the portrait plane and read its blurred outline.
  float personShadow(vec3 p) {
    vec2 q = p.xy - LIGHT_DRIFT * (uPersonZ - p.z);
    vec2 uv = (q - uPersonRect.xy) / uPersonRect.zw + 0.5;
    return texture2D(uPersonMask, uv).r;
  }
`;

export const letterVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal2;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormal2 = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const letterFragment = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal2;
  uniform float uDepth;
  ${common}
  void main() {
    vec3 n = normalize(vNormal2);
    vec2 f = (vWorld.xy - uFrameCenter) / uFrameSize; // -0.5..0.5

    float facing = smoothstep(0.35, 0.95, n.z);
    // Light falls off away from the upper left.
    float pool = 1.0 - 0.08 * smoothstep(0.1, 1.1, length((f - vec2(-0.36, 0.28)) * vec2(1.0, 0.9)));

    // Faint horizontal brushing on the faces.
    float brush = hash(vec2(floor(vWorld.y * 70.0), floor(vWorld.x * 0.8))) - 0.5;
    float fw = fwidth(vWorld.y * 70.0);
    float front = 0.885 * pool + brush * 0.022 * (1.0 - smoothstep(0.4, 1.0, fw));

    // Sides: lit from the upper left, sinking into shade towards the wall.
    float back = clamp(-vWorld.z / uDepth, 0.0, 1.0);
    float side = 0.68 + 0.10 * dot(n.xy, vec2(-0.62, 0.78));
    side *= mix(1.0, 0.70, smoothstep(0.0, 1.0, back)) * pool;

    float v = mix(side, front, facing);
    v *= 1.0 - 0.42 * personShadow(vWorld);
    gl_FragColor = vec4(vec3(v) * vec3(1.0, 0.998, 0.99) + dither(), 1.0);
  }
`;

export const wallVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const wallFragment = /* glsl */ `
  varying vec3 vWorld;
  uniform sampler2D uShadow;
  uniform vec4 uShadowRect;
  uniform vec2 uGraze;        // top-left corner of the first letter
  ${common}
  void main() {
    vec2 f = (vWorld.xy - uFrameCenter) / uFrameSize;
    float glow = exp(-3.4 * dot((f - vec2(-0.12, 0.16)) * vec2(1.0, 1.05), (f - vec2(-0.12, 0.16)) * vec2(1.0, 1.05)));
    float v = mix(0.075, 0.232, glow);
    // Light grazing the wall by the first letter.
    vec2 g = vWorld.xy - uGraze;
    v += 0.055 * exp(-0.8 * dot(g, g));

    float s = texture2D(uShadow, (vWorld.xy - uShadowRect.xy) / uShadowRect.zw + 0.5).r;
    v *= 1.0 - 0.46 * s;
    v *= 1.0 - 0.28 * personShadow(vWorld);
    gl_FragColor = vec4(vec3(v) * vec3(0.985, 0.985, 1.02) + dither(), 1.0);
  }
`;

export const personVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** The photo, as supplied. The texture is premultiplied, so edges stay clean. */
export const personFragment = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uPhoto;
  void main() {
    gl_FragColor = texture2D(uPhoto, vUv);
  }
`;

/** Flattens the letters along the light onto the wall. */
export const shadowVertex = /* glsl */ `
  uniform vec4 uShadowRect;
  uniform float uWallZ;
  const vec2 LIGHT_DRIFT = vec2(0.50, -0.52);
  void main() {
    vec3 w = (modelMatrix * vec4(position, 1.0)).xyz;
    vec2 q = w.xy + LIGHT_DRIFT * (w.z - uWallZ);
    gl_Position = vec4((q - uShadowRect.xy) / uShadowRect.zw * 2.0, 0.0, 1.0);
  }
`;
export const shadowFragment = /* glsl */ `void main() { gl_FragColor = vec4(1.0); }`;

export const blitVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
export const alphaFragment = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uSource;
  uniform float uMargin;
  void main() {
    // Leave empty space around the outline for the blur to fade into, except
    // below: the photo is cut at the waist, and the shadow should carry on down.
    vec2 uv = (vUv - 0.5) * uMargin + 0.5;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(uv.y, 1.0);
    gl_FragColor = vec4(inside * texture2D(uSource, vec2(uv.x, max(uv.y, 0.002))).a);
  }
`;
export const blurFragment = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uSource;
  uniform vec2 uStep;
  void main() {
    float sum = 0.0, weight = 0.0;
    for (int i = -12; i <= 12; i++) {
      float w = exp(-float(i * i) / 60.0);
      sum += w * texture2D(uSource, vUv + uStep * float(i)).r;
      weight += w;
    }
    gl_FragColor = vec4(sum / weight);
  }
`;
