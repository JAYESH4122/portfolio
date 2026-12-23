import { BufferAttribute, BufferGeometry, ShaderMaterial, type IUniform } from "three";

/**
 * A pencil with the tip at the origin and the body running back along -x.
 * Unit: half the distance between two flat sides.
 *
 * It is a real sharpened hexagon: a cone cut into a six-sided prism. The
 * scalloped paint edge is simply where the two shapes meet.
 */
export const PENCIL_LENGTH = 27; // in units of its own radius
const CONE = 5.4;
const ROUND = 0.2;
const TIP = 0.055;

/** Distance from the axis to the rounded hexagon at angle a. */
function hexRadius(a: number) {
  const sector = Math.PI / 3;
  const f = Math.abs(((((a % sector) + sector) % sector) + sector / 2) % sector - sector / 2);
  const flat = 1 - ROUND;
  const half = flat * Math.tan(Math.PI / 6);
  if (Math.tan(f) <= half) return 1 / Math.cos(f);
  const b = flat * Math.cos(f) + half * Math.sin(f);
  return b + Math.sqrt(Math.max(0, b * b - (flat * flat + half * half - ROUND * ROUND)));
}

/** The sharpened cone, with a slightly worn point. */
function coneRadius(x: number) {
  const line = x / CONE;
  return x < TIP * 1.6 ? Math.sqrt(Math.max(0, x * (TIP * 1.35 - x * 0.35))) * 0.62 : Math.max(line, TIP * 0.62);
}

export function createPencilGeometry(): BufferGeometry {
  const around = 144;
  const xs = [0, 0.008, 0.025, 0.05, 0.09, 0.2, 0.5, 1, 1.6, 2.5, 3.5, 4.5];
  for (let i = 0; i <= 44; i++) xs.push(5 + (i / 44) * 1.4);
  xs.push(8, 10, 12, 16, 20, PENCIL_LENGTH - 0.12, PENCIL_LENGTH - 0.04, PENCIL_LENGTH, PENCIL_LENGTH);

  const position: number[] = [];
  const index: number[] = [];
  xs.forEach((x, i) => {
    const inset = i === xs.length - 1 ? 0 : x === PENCIL_LENGTH ? 0.9 : x > PENCIL_LENGTH - 0.05 ? 0.96 : 1;
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      const r = Math.min(hexRadius(a), coneRadius(x)) * inset;
      position.push(-x, Math.cos(a) * r, Math.sin(a) * r);
    }
  });
  const row = around + 1;
  for (let i = 0; i < xs.length - 1; i++) {
    for (let k = 0; k < around; k++) {
      const a = i * row + k;
      index.push(a, a + 1, a + row, a + row, a + 1, a + row + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  return geometry;
}

const vertexShader = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying mat3 vRotate;
  void main() {
    vLocal = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vRotate = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying mat3 vRotate;
  uniform float uPencilLight;
  uniform float uFlash;

  const float CONE = ${CONE.toFixed(3)};
  const float ROUND = ${ROUND.toFixed(3)};
  const float SECTOR = 1.0471975512;

  float hash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }

  // Radius and normal of the rounded hexagon at this point's angle.
  float hexagon(vec2 p, out vec2 n) {
    float a = atan(p.y, p.x);
    float k = floor(a / SECTOR + 0.5) * SECTOR;
    vec2 u = vec2(cos(k), sin(k)), v = vec2(-u.y, u.x);
    float f = a - k;
    float flatR = 1.0 - ROUND, halfSide = flatR * tan(SECTOR * 0.5);
    if (tan(abs(f)) <= halfSide) { n = u; return 1.0 / cos(f); }
    float b = flatR * cos(f) + halfSide * sin(abs(f));
    float r = b + sqrt(max(0.0, b * b - (flatR * flatR + halfSide * halfSide - ROUND * ROUND)));
    vec2 q = vec2(r * cos(f) - flatR, (r * sin(abs(f)) - halfSide) * sign(f)) / ROUND;
    n = normalize(u * q.x + v * q.y);
    return r;
  }

  // The studio: a long softbox overhead, a thin strip behind, a low kicker.
  float spread = 0.0; // how far the normal turns within this pixel
  float studio(vec3 r, float rough) {
    float up = atan(r.y, r.z);
    // Small on screen, the bevels are thinner than a pixel: widen the highlight
    // and lower it to match, or it breaks up into dots.
    float sharp = mix(0.17, 0.55, rough);
    float w = sharp + spread;
    float top = exp(-pow((up - 1.05) / w, 2.0));
    float strip = exp(-pow((up - 2.35) / (w * 0.55), 2.0)) * 0.7;
    float kick = exp(-pow((up + 1.55) / (w * 0.9), 2.0)) * 0.34;
    // The softbox has ends, so the highlight falls off along the body.
    float ends = 0.60 + 0.40 * smoothstep(-0.95, -0.1, r.x) * (1.0 - 0.55 * smoothstep(0.25, 0.95, r.x));
    return (top + strip + kick) * ends * sharp / w;
  }

  void main() {
    float x = -vLocal.x;
    vec2 p = vLocal.yz;
    vec2 hexN;
    float hexR = hexagon(p, hexN);
    float angle = atan(p.y, p.x);

    // Paint edge: where the cone leaves the hexagon, with a cutter's small tremor.
    float tremor = (noise(vec3(cos(angle) * 5.0, sin(angle) * 5.0, 3.0)) - 0.5) * 0.030
                 + (noise(vec3(cos(angle) * 21.0, sin(angle) * 21.0, 9.0)) - 0.5) * 0.010;
    float edge = x / CONE - hexR + tremor;          // > 0 painted
    float aa = max(fwidth(x / CONE), 0.0004);
    float painted = smoothstep(-aa, aa, edge);

    vec2 radial = normalize(p + 1e-5);
    vec3 coneN = normalize(vec3(1.0 / CONE, radial));
    vec3 bodyN = vec3(0.0, hexN);
    // The coat of paint has a thickness: it rolls over at the edge.
    float lip = painted * (1.0 - smoothstep(0.0, 0.016, edge));
    bodyN = normalize(bodyN + vec3(1.1 * lip, 0.0, 0.0));
    float endCap = step(${(PENCIL_LENGTH - 0.02).toFixed(2)}, x);
    bodyN = mix(bodyN, vec3(-1.0, 0.0, 0.0), endCap);

    vec3 view = normalize(cameraPosition - vWorld);

    // ── Wood ────────────────────────────────────────────────────────────────
    vec3 q = vec3(x * 0.55, p * 1.0);
    float bands = noise(vec3(q.x * 0.6, q.y * 5.0 + 2.0, q.z * 2.0));
    float fibre = noise(vec3(x * 1.6, p * 34.0));
    float fine = noise(vec3(x * 5.0, p * 95.0));
    float pores = smoothstep(0.74, 0.90, noise(vec3(x * 2.6, p * 52.0 + 11.0)));
    float cutter = sin(x * 46.0 + noise(vec3(x * 3.0, p * 3.0)) * 5.0);
    float detail = 1.0 - smoothstep(0.006, 0.03, fwidth(x));
    vec3 wood = mix(vec3(0.60, 0.50, 0.395), vec3(0.80, 0.715, 0.60), bands * 0.55 + fibre * 0.45);
    wood *= 1.0 + (fine - 0.5) * 0.20 * detail;
    wood *= 1.0 - pores * 0.30 * detail;
    wood *= 1.0 + cutter * 0.012 * detail;
    vec3 woodN = normalize(coneN + vec3(0.0, (fibre - 0.5) * 0.16, (fine - 0.5) * 0.16) * detail);

    // ── Graphite ────────────────────────────────────────────────────────────
    float coreEdge = x / CONE - 0.315 + (noise(vec3(radial * 6.0, 1.0)) - 0.5) * 0.028;
    float core = 1.0 - smoothstep(-aa, aa * 2.0, coreEdge);
    float turned = noise(vec3(x * 60.0, radial * 1.5));
    vec3 graphiteN = normalize(coneN + vec3((turned - 0.5) * 0.18 * detail, 0.0, 0.0));

    vec3 n = normalize(vRotate * mix(mix(woodN, graphiteN, core), bodyN, painted));
    spread = min(1.6, 1.5 * length(fwidth(n))) * painted;
    vec3 r = reflect(-view, n);
    float fresnel = pow(1.0 - max(dot(n, view), 0.0), 5.0);

    vec3 key = normalize(vec3(-0.35, 0.80, 0.55));
    float diffuse = max(0.0, dot(n, key) * 0.72 + 0.28);
    float under = 0.10 * max(0.0, -n.y);

    vec3 woodLit = wood * (0.13 + 0.98 * diffuse + under) + studio(r, 1.0) * 0.035;
    // Dust of graphite rubbed into the wood, and shade under the lip of paint.
    woodLit *= 1.0 - 0.45 * exp(-max(coreEdge, 0.0) * 34.0);
    woodLit *= 1.0 - 0.50 * exp(min(edge, 0.0) * 42.0) * (1.0 - painted);

    float sheen = studio(r, 0.75);
    vec3 graphiteLit = vec3(0.050, 0.052, 0.056) + vec3(0.115) * diffuse + vec3(0.46, 0.47, 0.49) * sheen * (0.75 + 0.5 * (turned - 0.5));

    // ── Lacquer, with one red band ──────────────────────────────────────────
    float bw = max(fwidth(x), 0.002);
    float band = smoothstep(8.4 - bw, 8.4 + bw, x) * (1.0 - smoothstep(9.15 - bw, 9.15 + bw, x));
    vec3 paint = mix(vec3(0.017, 0.017, 0.019), vec3(0.70, 0.045, 0.055), band);
    float gloss = studio(r, 0.0);
    float haze = studio(r, 0.9);
    vec3 paintLit = paint * (0.22 + 1.0 * diffuse)
      + vec3(gloss) * (0.30 + 0.70 * fresnel) * mix(1.0, 0.62, band)
      + vec3(haze) * mix(0.115, 0.050, band)
      + fresnel * 0.08 + 0.022 * (0.5 + 0.5 * n.y);
    paintLit += lip * 0.10 * diffuse;

    vec3 color = mix(mix(woodLit, graphiteLit, core), paintLit, painted);
    color *= uPencilLight * (1.0 + 0.5 * uFlash);
    color = max(color, vec3(0.0392 * (1.0 - uPencilLight))); // unlit, it sinks into the page
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createPencilMaterial(shared: Record<string, IUniform>) {
  return new ShaderMaterial({ vertexShader, fragmentShader, uniforms: shared });
}
