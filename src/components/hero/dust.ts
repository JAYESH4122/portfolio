import { CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type IUniform } from "three";
import { PHOTO } from "./layout";
import { lighting, releaseField } from "./shaders";

/** Deterministic, so the dust is the same on every visit. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Particles that each start on a real pixel of the portrait. */
export function createDust(image: TexImageSource & { width: number; height: number }, count: number, shared: Record<string, IUniform>) {
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO.width;
  canvas.height = PHOTO.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("2D canvas unavailable");
  context.drawImage(image as CanvasImageSource, 0, 0);
  const pixels = context.getImageData(0, 0, PHOTO.width, PHOTO.height).data;

  const origin = new Float32Array(count * 3); // photo x, photo y, brightness
  const seed = new Float32Array(count * 4);
  const next = random(7);
  for (let i = 0; i < count; ) {
    const x = 540 + next() * 372;
    const y = 425 + next() * (PHOTO.height - 430);
    const o = (Math.floor(y) * PHOTO.width + Math.floor(x)) * 4;
    if (pixels[o + 3] < 200) continue;
    origin.set([x, y, pixels[o] / 255], i * 3);
    seed.set([next(), next(), next(), next()], i * 4);
    i++;
  }
  canvas.width = canvas.height = 0;

  const quad = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setAttribute("origin", new InstancedBufferAttribute(origin, 3));
  geometry.setAttribute("seed", new InstancedBufferAttribute(seed, 4));
  geometry.instanceCount = count;

  const material = new ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec3 origin;
      attribute vec4 seed;
      uniform vec4 uPhotoRect;   // centre xy, size xy
      uniform float uPersonZ;
      uniform float uDust;
      uniform float uDustAlpha;
      uniform float uPathY;
      uniform float uScale;
      uniform float uTime;
      uniform float uPixel;      // world units per device pixel, at distance 1
      varying vec4 vColor;
      varying vec2 vQuad;
      varying float vRound;
      ${lighting}
      ${releaseField}
      void main() {
        vQuad = position.xy;
        float at = releaseAt(origin.xy);
        float age = (uDust - at) / max(1.0 - at, 0.001);
        if (at > 1.5 || age <= 0.0 || uDustAlpha <= 0.0) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        vec2 uv = vec2(origin.x / ${PHOTO.width}.0, 1.0 - origin.y / ${PHOTO.height}.0) - 0.5;
        vec2 home = uPhotoRect.xy + uv * uPhotoRect.zw;

        // Three in four are streaks that stay near; the rest are grains that go far.
        bool grain = seed.w > 0.76;
        vRound = grain ? 1.0 : 0.0;

        // Thrown outwards from the pencil's path, mostly the way it was going.
        float off = (home.y - uPathY) / uScale;
        vec2 dir = normalize(vec2(1.0, clamp(off * 0.20, -0.42, 0.42) + (seed.y - 0.5) * (grain ? 0.35 : 0.05)));

        float burst = 1.0 - pow(1.0 - min(age, 1.0), 3.2);
        float reach = grain ? 1.0 + pow(seed.x, 1.6) * 4.6 : 0.04 + pow(seed.x, 3.0) * 2.9;
        // Rows of the photo travel together, which is what makes it read as streaks.
        reach *= 0.45 + 1.1 * hash11(floor(origin.y / 5.0) + 3.0);
        vec3 pos = vec3(home + dir * reach * burst * uScale, uPersonZ + 0.02);
        pos.z += (seed.z - 0.35) * (grain ? 2.0 : 0.25) * burst * uScale;
        pos.y += (grain ? 0.10 : 0.012) * sin(uTime * 0.5 + seed.x * 40.0) * burst * uScale;
        pos.y -= (grain ? 0.35 : 0.05) * age * age * uScale;

        float speed = pow(1.0 - min(age, 1.0), 2.2);
        float len = grain ? 0.016 : (0.07 + 0.50 * seed.y * seed.y) * (0.45 + 0.55 * speed);
        float thick = grain ? 0.016 : 0.0085 + 0.006 * seed.z;
        len *= uScale; thick *= uScale;
        // Never thinner than a pixel: that is what makes dust shimmer.
        float px = uPixel * distance(cameraPosition, pos);
        thick = max(thick, px * 1.15);
        len = max(len, thick);

        vec2 across = vec2(-dir.y, dir.x);
        pos.xy += dir * position.x * len + across * position.y * thick;

        // The cloth is nearly black, so a share of it catches the light.
        float lit = step(0.52, seed.z) * (0.45 + 0.45 * seed.x);
        float v = max(origin.z * 1.15 + 0.05, lit);
        float alpha = smoothstep(0.0, 0.03, age) * (1.0 - smoothstep(0.55, 1.0, age) * (grain ? 0.85 : 0.6));
        alpha *= uDustAlpha * (grain ? 0.9 : 0.95);
        vColor = vec4(vec3(v * min(1.15, lightAt(pos) + 0.12)) * alpha, alpha);
        gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec4 vColor;
      varying vec2 vQuad;
      varying float vRound;
      void main() {
        float a = mix(1.0 - smoothstep(0.30, 0.5, abs(vQuad.x)), 1.0 - smoothstep(0.32, 0.5, length(vQuad)), vRound);
        gl_FragColor = vColor * a;
      }
    `,
  });
  quad.dispose();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}
