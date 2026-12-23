/* eslint-disable */
import * as THREE from './three.module.min.js';
export { THREE };

/* Facts, all read from the existing site. */
export const ME = { name: 'Jayesh PJ', role: 'Full-stack developer' };
export const WORK = [
  { t: 'Nexus Commerce', r: 'Lead Frontend Architect', d: 'Headless commerce with real-time inventory across 12k+ SKUs.', s: ['Next.js', 'TypeScript', 'Stripe', 'Prisma'] },
  { t: 'Sentinel Dashboard', r: 'Full Stack Engineer', d: 'Real-time observability for 2M+ events a day.', s: ['React', 'Node.js', 'PostgreSQL', 'D3.js'] },
  { t: 'Phantom Studio', r: 'Creative Technologist', d: 'AI content generation that stays on brand.', s: ['Python', 'OpenAI', 'Next.js', 'MongoDB'] },
];

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (s = 1) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

export const base = new URL('..', import.meta.url).href;
const loader = new THREE.TextureLoader();
let person;
export const personTex = () => person ??= loader.loadAsync(base + 'assets/person.webp').then(t => {
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
});

const FACES = { Archivo: '100 900', BarlowCondensed: '600', Anton: '400' };
let faces;
export const fonts = () => faces ??= Promise.all(Object.entries(FACES).map(async ([n, w]) => {
  const f = new FontFace(n, `url(${base}assets/fonts/${n}.woff2)`, n === 'Archivo' ? { weight: w, stretch: '62% 125%' } : { weight: w });
  document.fonts.add(await f.load());
}));

/** Draw on a 2D canvas, get a texture. */
export function paint(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function wrap(g, text, x, y, max, lh) {
  let line = '';
  for (const w of text.split(' ')) {
    if (line && g.measureText(line + ' ' + w).width > max) { g.fillText(line, x, y); y += lh; line = w; }
    else line = line ? line + ' ' + w : w;
  }
  g.fillText(line, x, y); return y + lh;
}
/** Largest font size at which text fits a width. */
export function fit(g, text, font, max) { g.font = font.replace('$', 100); return 100 * max / g.measureText(text).width; }

/** The photo as a standing figure. Pixels are never warped or redrawn: only a
 *  single even colour grade is applied, the way coloured light would do it. */
export async function figure({ height, lo, hi, gamma = 1, foot = null }) {
  const map = await personTex();
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.03, toneMapped: false });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uLo: { value: new THREE.Color(lo) }, uHi: { value: new THREE.Color(hi) }, uFoot: { value: new THREE.Color(foot ?? lo) } });
    s.fragmentShader = 'uniform vec3 uLo,uHi,uFoot;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float L=pow(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)),${gamma.toFixed(2)});
      diffuseColor.rgb=mix(uLo,uHi,L);
      diffuseColor.rgb=mix(diffuseColor.rgb,uFoot,${foot ? '.85*smoothstep(.42,.0,vMapUv.y)' : '0.'});`);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(height * 952 / 1259, height).translate(0, height / 2, 0), m);
  mesh.castShadow = true; mesh.renderOrder = 5;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5, side: THREE.DoubleSide });
  return mesh;
}

/** Extruded lettering from baked outlines. Origin is the left end of the baseline. */
let glyphs;
export async function letters(text, size, depth, bevel, mats, track = 0, font = 'anton') {
  glyphs ??= fetch(base + 'assets/glyphs.json').then(r => r.json());
  const set = (await glyphs)[font], grp = new THREE.Group(); let x = 0;
  for (const ch of text) {
    const g = set[ch], p = new THREE.ShapePath();
    for (const [o, ...a] of g.c) { const v = a.map(n => n * size);
      if (o === 'M') p.moveTo(...v); else if (o === 'L') p.lineTo(...v); else if (o === 'Q') p.quadraticCurveTo(...v); else p.bezierCurveTo(...v); }
    if (g.c.length) {
      const geo = new THREE.ExtrudeGeometry(p.toShapes(), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 });
      const m = new THREE.Mesh(geo, mats); m.position.x = x; m.castShadow = m.receiveShadow = true; grp.add(m);
    }
    x += g.w * size + track;
  }
  grp.userData.width = x - track; return grp;
}

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
/** Give a standard material a world-space surface: `body` may edit diffuseColor and roughness-ish values. */
export function surface(mat, body, uniforms = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'varying vec3 vW;varying vec3 vNW;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 w=vec4(transformed,1.);vec3 n=objectNormal;
      #ifdef USE_INSTANCING
        w=instanceMatrix*w;n=mat3(instanceMatrix)*n;
      #endif
      vW=(modelMatrix*w).xyz;vNW=normalize(mat3(modelMatrix)*n);}`);
    s.fragmentShader = 'varying vec3 vW;varying vec3 vNW;\n' + Object.keys(uniforms).map(k => `uniform ${uniforms[k].value?.isTexture ? 'sampler2D' : uniforms[k].value?.isColor ? 'vec3' : 'float'} ${k};`).join('') + NOISE + '\n' +
      s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + body);
  };
  mat.customProgramCacheKey = () => body;
  return mat;
}

/** One sun or lamp with a soft shadow. */
export function lamp(color, power, pos, target, half, { res = 2048, near = 1, far = 400, radius = 3, bias = -.0006, normalBias = .05 } = {}) {
  const l = new THREE.DirectionalLight(color, power); l.position.set(...pos); l.target.position.set(...target);
  l.castShadow = true; l.shadow.mapSize.set(res, res); l.shadow.radius = radius; l.shadow.bias = bias; l.shadow.normalBias = normalBias;
  Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near, far }); l.shadow.camera.updateProjectionMatrix();
  return l;
}
