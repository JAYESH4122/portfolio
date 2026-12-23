/**
 * All colours are written display-referred (no tone mapping, no colour-space
 * conversion), so the photo reaches the screen exactly as it was supplied.
 */

/** The set's light: an overall level, and a pool that follows the pencil. */
export const lighting = /* glsl */ `
  const float FLOOR = 0.0392;   // the page background: darkness meets it exactly
  uniform float uAmbient;
  uniform float uPool;
  uniform vec3 uPoolAt;
  uniform float uPoolSize;
  uniform float uFlash;
  float lightAt(vec3 p) {
    vec2 d = (p.xy - uPoolAt.xy) / uPoolSize;
    return (uAmbient + uPool * exp(-dot(d, d))) * (1.0 + 0.55 * uFlash) + 0.10 * uFlash;
  }
`;

/**
 * When each point of the photo lets go, on the dust's own 0..1 clock. 2.0 means
 * never. Only the jacket on the right can: nothing above the collar, so the
 * face, neck and hat always stay whole. Input is in photo pixels, y down.
 */
export const releaseField = /* glsl */ `
  float hash11(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
  float releaseAt(vec2 px) {
    float row = floor(px.y / 5.0);
    float jag = hash11(row);
    float coarse = hash11(floor(px.y / 23.0) + 50.0);
    float edge = mix(700.0, 575.0, smoothstep(470.0, 720.0, px.y)) + jag * 95.0 + coarse * 70.0;
    if (px.y < 435.0 || px.x < edge) return 2.0;
    float across = (px.x - 575.0) / 340.0;
    float away = abs(px.y - 655.0) / 600.0;
    return clamp(0.10 + 0.24 * across + 0.20 * away + 0.10 * hash11(row + 200.0), 0.0, 0.8);
  }
`;

/** A jagged opening, the same shape wherever it is needed. */
export const brokenEdge = /* glsl */ `
  float brokenEdge(float a) {
    // Straight breaks between uneven corners, the way plaster snaps.
    const float STEP = 6.2831853 / 13.0;
    float i = floor(a / STEP), f = fract(a / STEP);
    float r0 = 0.84 + 0.26 * fract(sin(mod(i, 13.0) * 78.233 + 4.0) * 43758.5453);
    float r1 = 0.84 + 0.26 * fract(sin(mod(i + 1.0, 13.0) * 78.233 + 4.0) * 43758.5453);
    return r0 * r1 * sin(STEP) / (r0 * sin(f * STEP) + r1 * sin((1.0 - f) * STEP));
  }
`;

/** Direction light travels, as xy drift per unit of depth away from the viewer. */
const common = /* glsl */ `
  const vec2 LIGHT_DRIFT = vec2(0.50, -0.52);

  uniform sampler2D uPersonMask;
  uniform vec4 uPersonRect;   // centre xy, size xy
  uniform float uPersonZ;
  uniform vec2 uFrameCenter;
  uniform vec2 uFrameSize;

  ${lighting}
  ${brokenEdge}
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
  uniform vec4 uHole;       // centre, radius
  uniform float uBroken;    // 1 on the letter that gets hit
  ${common}
  void main() {
    vec2 h = vWorld.xy - uHole.xy;
    if (uBroken > 0.5 && uHole.w > 0.0 && length(h) < uHole.w * brokenEdge(atan(h.y, h.x))) discard;
    vec3 n = normalize(vNormal2);
    vec2 f = (vWorld.xy - uFrameCenter) / uFrameSize; // -0.5..0.5

    float facing = smoothstep(0.35, 0.95, n.z);
    // Light falls off away from the upper left.
    float pool = 1.0 - 0.08 * smoothstep(0.1, 1.1, length((f - vec2(-0.36, 0.28)) * vec2(1.0, 0.9)));

    // Faint horizontal brushing on the faces.
    // Each stroke starts and ends at its own place, so no seams line up.
    float row = floor(vWorld.y * 70.0);
    float along = vWorld.x * 0.8 + hash(vec2(row, 7.0)) * 9.0;
    float cell = floor(along);
    float brush = mix(hash(vec2(row, cell)), hash(vec2(row, cell + 1.0)), smoothstep(0.0, 1.0, along - cell)) - 0.5;
    float fw = fwidth(vWorld.y * 70.0);
    float front = (0.885 - 0.045 * smoothstep(0.2, -0.3, f.y)) * pool + brush * 0.022 * (1.0 - smoothstep(0.4, 1.0, fw));

    // Sides: lit from the upper left, sinking into shade towards the wall.
    float back = clamp(-vWorld.z / uDepth, 0.0, 1.0);
    float side = 0.69 + 0.10 * dot(n.xy, vec2(-0.75, 0.55));
    side *= mix(1.0, 0.76, smoothstep(0.0, 1.0, back)) * pool;

    float v = mix(side, front, facing);
    // The bevel catches the key light along its top and left edges.
    float bevel = smoothstep(0.30, 0.55, n.z) * (1.0 - smoothstep(0.90, 0.985, n.z));
    v += bevel * (0.10 + 0.16 * dot(n.xy, vec2(-0.55, 0.83)));
    v *= 1.0 - 0.42 * personShadow(vWorld);
    v *= lightAt(vWorld);
    gl_FragColor = vec4(vec3(max(v, FLOOR)) + dither(), 1.0);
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
  uniform vec4 uHole;
  ${common}
  void main() {
    // The pencil went through here too. Beyond is the dark.
    float gap = uHole.w > 0.0 ? length(vWorld.xy - uHole.xy) / (uHole.w * 2.4) : 9.0;
    if (gap < 0.8) discard;
    vec2 f = (vWorld.xy - uFrameCenter) / uFrameSize;
    float glow = exp(-3.4 * dot((f - vec2(-0.12, 0.16)) * vec2(1.0, 1.05), (f - vec2(-0.12, 0.16)) * vec2(1.0, 1.05)));
    float v = mix(0.095, 0.240, glow);
    // Light grazing the wall by the first letter.
    vec2 g = vWorld.xy - uGraze;
    v += 0.065 * exp(-0.9 * dot(g, g));

    float s = texture2D(uShadow, (vWorld.xy - uShadowRect.xy) / uShadowRect.zw + 0.5).r;
    v *= 1.0 - 0.42 * s;
    v *= 1.0 - 0.28 * personShadow(vWorld);
    v *= lightAt(vWorld) * smoothstep(0.8, 1.6, gap);
    gl_FragColor = vec4(max(v * vec3(0.985, 0.985, 1.02), FLOOR) + dither(), 1.0);
  }
`;

export const personVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** The photo, as supplied. The texture is premultiplied, so edges stay clean. */
export const personFragment = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  uniform sampler2D uPhoto;
  uniform float uDust;
  ${lighting}
  ${releaseField}
  void main() {
    vec4 photo = texture2D(uPhoto, vUv);
    if (uDust > 0.0) {
      vec2 px = vec2(vUv.x * 952.0, (1.0 - vUv.y) * 1259.0);
      photo *= 1.0 - smoothstep(0.0, 0.02, uDust - releaseAt(px));
    }
    // Grade the clothes down to the reference's deep blacks. Fades out below the
    // collar, so the face and neck are never touched.
    float clothes = 1.0 - smoothstep(0.52, 0.66, vUv.y);
    float a = max(photo.a, 0.001);
    vec3 c = photo.rgb / a;
    c = mix(c, c * smoothstep(-0.10, 0.62, c), clothes);
    gl_FragColor = vec4(c * min(lightAt(vWorld), 1.12) * photo.a, photo.a);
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

/** Thickness of the broken letter, seen inside the opening. */
export const boreVertex = /* glsl */ `
  uniform vec4 uHole;
  uniform float uDepth;
  varying vec3 vWorld;
  varying float vAngle;
  ${brokenEdge}
  void main() {
    // Unit open cylinder along y, laid down along z.
    float a = atan(position.z, position.x);
    vAngle = a;
    float r = uHole.w * brokenEdge(a);
    vWorld = vec3(uHole.xy + vec2(cos(a), sin(a)) * r, mix(-uDepth, -0.004, position.y + 0.5));
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;
export const boreFragment = /* glsl */ `
  uniform float uDepth;
  varying vec3 vWorld;
  varying float vAngle;
  ${lighting}
  void main() {
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    float v = 0.50 + 0.16 * dot(n.xy, vec2(-0.6, 0.8));
    v += 0.16 * smoothstep(-0.05, 0.0, vWorld.z);
    v *= mix(1.0, 0.25, smoothstep(0.0, 1.0, -vWorld.z / uDepth));
    gl_FragColor = vec4(vec3(max(v * lightAt(vWorld), FLOOR)), 1.0);
  }
`;

export const shardVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
export const shardFragment = /* glsl */ `
  varying vec3 vWorld;
  ${lighting}
  void main() {
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    float v = 0.42 + 0.46 * max(0.0, dot(n, normalize(vec3(-0.45, 0.55, 0.75))));
    gl_FragColor = vec4(vec3(max(v * lightAt(vWorld), FLOOR)), 1.0);
  }
`;

/** The red line. Constant width on screen, square mitred corners. */
export const lineVertex = /* glsl */ `
  attribute vec3 along;
  attribute vec3 info;      // side, mitre, arc length
  uniform float uPixel;
  uniform float uLineWidth; // device pixels
  varying float vS;
  void main() {
    vS = info.z;
    vec3 toEye = cameraPosition - position;
    float depth = max(0.05, dot(toEye, vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])));
    vec3 side = cross(along, toEye);
    side /= max(length(side), 1e-4);
    vec3 p = position + side * info.x * info.y * 0.5 * uLineWidth * uPixel * depth;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
export const lineFragment = /* glsl */ `
  varying float vS;
  uniform vec2 uLineRange;
  void main() {
    if (vS < uLineRange.x || vS > uLineRange.y) discard;
    gl_FragColor = vec4(0.835, 0.095, 0.105, 1.0);
  }
`;

/**
 * Air behind the tip, seen the way a shockwave photograph shows it: it only
 * bends what is behind it. Never reaches above the chin.
 */
export const airFragment = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uFrame;
  uniform vec2 uTip;        // screen uv
  uniform vec2 uTail;
  uniform float uAspect;
  uniform float uRipple;
  uniform float uChin;      // screen uv, y
  uniform float uBody;      // pencil's half thickness, in screen heights
  uniform float uTime;
  void main() {
    vec2 stretch = vec2(uAspect, 1.0);
    vec2 axis = normalize((uTip - uTail) * stretch);
    vec2 q = (vUv - uTip) * stretch;
    float behind = -dot(q, axis);
    vec2 across = vec2(-axis.y, axis.x);
    float v = dot(q, across);
    float cone = abs(v) - behind * 0.46;
    float wave = 0.0;
    if (behind > -0.03) {
      wave = sin(cone * 118.0 - uTime * 1.1) * exp(-cone * cone * 190.0)
           + 0.45 * sin((abs(v) - behind * 0.16) * 150.0 - uTime * 0.8) * exp(-pow(abs(v) - behind * 0.16, 2.0) * 520.0);
      wave *= smoothstep(-0.02, 0.04, behind) * exp(-behind * 3.0);
      wave *= smoothstep(uBody * 1.1, uBody * 2.6, abs(v));
      wave *= 1.0 - smoothstep(uChin - 0.10, uChin - 0.02, vUv.y);
      wave *= uRipple;
    }
    vec2 bend = across * sign(v) * wave * 0.0080 / stretch;
    vec3 c = texture2D(uFrame, vUv + bend).rgb;
    c *= 1.0 + wave * 0.24;
    c += max(wave, 0.0) * 0.016;
    gl_FragColor = vec4(c, 1.0);
  }
`;
