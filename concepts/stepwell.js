/* eslint-disable */
/* STEPWELL: stone. You climb down through his stack, tier by tier, to the water. */
import { THREE, ME, WORK, clamp, lerp, smooth, rng, fonts, paint, wrap, figure, letters, surface, lamp } from './lib/util.js';
import { Reflector } from './lib/Reflector.js';
const H = 9, D = 4.2, UP = 5, DOWN = 15, STEP = 1.5, N = 6, U = 21;   /* tier height and depth, tiers above/below zero, steps per flight, flight width */
const front = i => -i * D;                                             /* tier i: floor at y = i*H, wall face at z = front(i) */

export async function create() {
  await fonts();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, 20, 900); scene.background = new THREE.Color('#0c0c0e'); scene.fog = new THREE.Fog('#0c0c0e', 170, 420);
  const stoneBody = 'vec2 q=abs(vNW.y)>.5?vW.xz:(abs(vNW.x)>.5?vW.zy:vW.xy);float f=fbm(q*.55),g=fbm(q*4.);vec2 b=vec2(q.x/5.25+.5*step(1.,mod(q.y/1.5,2.)),q.y/1.5);vec2 e=abs(fract(b)-.5);float j=smoothstep(.488,.5,e.x)*.5+smoothstep(.465,.5,e.y)*.5;diffuseColor.rgb*=vNW.y>.5?1.55:1.;diffuseColor.rgb*=(.62+.55*f)*(.82+.36*g)*(1.-.35*j)*(.9+.2*h21(floor(b)));';
  const stone = surface(new THREE.MeshStandardMaterial({ color: '#6f6f73', roughness: .95 }), stoneBody);
  const pale = surface(new THREE.MeshStandardMaterial({ color: '#f4f3f0', roughness: .85 }), 'float f=fbm(vW.xy*.8+vW.z),g=fbm(vW.xy*5.);diffuseColor.rgb*=(.84+.2*f)*(.9+.18*g);');
  scene.add(new THREE.HemisphereLight('#ffffff', '#3a3a40', .45));
  const sun = lamp('#ffffff', 4.1, [-70, 92, 120], [0, 0, 0], 110, { res: 4096, radius: 4, far: 420, normalBias: .12 }); scene.add(sun, sun.target);

  /* Tiers of mirrored flights, as in a Rajasthani stepwell: 1 instanced box */
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), M = new THREE.Matrix4(), list = [], add = (x, y, z, w, h, d) => list.push([x, y, z, w, h, d]);
  for (let i = -DOWN; i <= UP; i++) {
    add(0, i * H - 1, front(i) - 24, 340, H + 1, 48);                                            /* the wall */
    for (let u = -7; u <= 7; u++) { const x = u * U + (i & 1 ? U / 2 : 0); for (let s = 0; s < N; s++) for (const k of [-1, 1]) add(x + k * (s + .5) * U / 2 / N * .92, i * H, front(i) + 1.4, U / 2 / N * .92, (N - s) * STEP, 2.8); }
  }
  const steps = new THREE.InstancedMesh(box, stone, list.length); list.forEach(([x, y, z, w, h, d], i) => steps.setMatrixAt(i, M.makeScale(w, h, d).setPosition(x, y, z))); steps.castShadow = steps.receiveShadow = true; steps.frustumCulled = false; scene.add(steps);
  const slab = (x, y, z, w, h, d, m = stone) => { const o = new THREE.Mesh(box, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
  const ink = (w, h, draw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: paint(w > 50 ? 1700 : 1400, (w > 50 ? 1700 : 1400) * h / w | 0, draw), transparent: true, roughness: .9, color: '#fff' })); m.receiveShadow = true; m.renderOrder = 2; return m; };

  /* Hero: the name stands on a ledge of the well, he stands at the parapet */
  async function hero(phone) {
    const g = new THREE.Group(), [A, B] = ME.name.toUpperCase().split(' '), W = phone ? 37 : 84, z = 6;
    const row = async (text, w, y, size) => { const probe = await letters(text, 1, .1, 0, pale), s = size ?? w / probe.userData.width, l = await letters(text, s, 3.4, .16, pale); l.position.set(-(l.userData.width) / 2, y, z - 1.7); g.add(l); return { l, cap: s * .865, s }; };
    if (phone) { const r = await row(B, 0, 0, 1); g.remove(r.l); const a = await row(A, W, 24.5), b = await row(B, 0, 24.5 - a.cap - 2.6, a.s); b.l.position.x = -W / 2; g.add(slab(0, 22.9, z, 200, 1.6, 7), slab(0, 24.5 - a.cap - 4.2, z, 200, 1.6, 7)); const yb = 24.5 - a.cap - 2.6; for (const [w, q] of [['Full-stack', 5.6], ['developer', 0]]) { const r2 = await letters(w, 4.5, 1, .06, pale); r2.position.set(-W / 2 + 15.6, yb + q, z + 1.4); g.add(r2); } g.add(slab(8, yb + 4.75, z + .8, 23, .75, 3)); }
    else { const r = await row(ME.name.toUpperCase(), W, 7.8); g.add(slab(0, 6.2, z, 240, 1.6, 7)); const [f, d] = ME.role.split(' '); for (const [t, s] of [[f, -1], [d, 1]]) { const l = await letters(t, 5.2, 1.3, .08, pale); l.position.set(s < 0 ? -W / 2 : W / 2 - l.userData.width, -8.2, 12.5); g.add(l); } g.add(slab(0, -9.6, 12.5, 240, 1.4, 5)); }
    const fig = await figure({ height: phone ? 44 : 36, lo: '#060607', hi: '#f7f6f4', gamma: .95 }); fig.position.set(phone ? 3 : 0, phone ? -45 : -31, 34); g.add(fig);
    const par = slab(0, phone ? -47 : -33, 38, 240, phone ? 9 : 6, 5); g.add(par); scene.add(g); return { g, fig, par };
  }
  const heroes = [await hero(false), await hero(true)];

  /* Work: each project is written on its own tier, lower and lower */
  const Y0 = -70;
  async function work(phone) {
    const g = new THREE.Group(), wide = async t => (await letters(t, 1, .1, 0, pale)).userData.width, z = front(Y0 / H - 2.6) + 12;
    for (let i = 0; i < 3; i++) {
      const w = WORK[i], y = Y0 + (phone ? 22.5 - i * 20.5 : 11 - i * 16.6), t = (phone ? w.t.split(' ')[0] : w.t).toUpperCase(), s = phone ? Math.min(11, 36 / await wide(t)) : 10.2;
      const l = await letters(t, s, 2.6, .12, pale), x = phone ? -18.3 : -41; l.position.set(x, y, z - 1.4); const lip = phone ? 9 : 5.6; g.add(l, slab(0, y - lip, z - 4, 240, lip, 11));
      const p = phone ? ink(36.6, 7.6, (c, W, H) => { c.fillStyle = '#fff'; c.font = '700 70px Archivo'; c.fillText(`${w.t.split(' ')[1]}, ${w.r}`, 0, 78, W); c.font = '500 66px Archivo'; wrap(c, w.d, 0, 166, W, 78); })
        : ink(82, 4, (c, W, H) => { c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = '700 29px Archivo'; c.fillText(w.r, 0, H / 2); const a = c.measureText('Lead Frontend Architect').width + 46; c.font = '500 29px Archivo'; c.fillText(w.d, a, H / 2); });
      p.position.set(phone ? 0 : 0, y - lip / 2 - (phone ? .3 : .1), z + 1.56); g.add(p);
    }
    scene.add(g); return g;
  }
  const works = [await work(false), await work(true)];

  const time = { value: 0 }, WY = Y0 - 29;
  const water = new Reflector(new THREE.PlaneGeometry(400, 200), { textureWidth: 1024, textureHeight: 1024, clipBias: .003, shader: { name: 'Water', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uT: time },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vU;varying vec3 vP;void main(){vU=textureMatrix*vec4(position,1.);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D tDiffuse;uniform float uT;varying vec4 vU;varying vec3 vP;void main(){vec2 w=vec2(sin(vP.z*1.3+vP.x*.12+uT*1.1)+.6*sin(vP.z*2.9-vP.x*.3-uT*1.7),0.);vec4 u=vU;u.xy+=w*.0035*u.w;vec3 c=texture2DProj(tDiffuse,u).rgb;gl_FragColor=vec4(c*.55+.012,1.);\n#include <colorspace_fragment>\n}' } });
  water.rotation.x = -Math.PI / 2; water.position.set(0, WY, 100); scene.add(water);

  return { scene, camera, tone: THREE.LinearToneMapping, exposure: 1.1, vig: [.45, .28, .95, .82], frame({ p, t, aspect, ptr }) {
    const phone = aspect < 1, k = +phone; time.value = t; heroes.forEach((h, i) => h.g.visible = i === k); works.forEach((g, i) => g.visible = i === k);
    const e = smooth(0, 1, p), lift = (phone ? 95 : 62) * e,  y = lerp(0, Y0 - (phone ? 4 : 5.5), e), vis = Math.max(phone ? 74 : 56, (phone ? 40 : 90) / aspect), dist = vis / 2 / Math.tan(11 * Math.PI / 180);
    const z = front(y / H) + lerp(6, 13, e); water.visible = y < -40; water.position.z = z + 60;
    /* the sun turns as you go down, so every flight redraws its shadow */
    const a = lerp(-.85, -.45, e) - ptr.x * .25; sun.position.set(Math.sin(a) * 120, y + lerp(92, 80, e), z + Math.cos(a) * 120); sun.target.position.set(0, y - 6, z - 6);
    heroes[k].fig.position.y = (phone ? -45 : -31) + lift; heroes[k].par.position.y = (phone ? -47 : -33) + lift; camera.aspect = aspect; camera.position.set(ptr.x * 7, y + dist * lerp(.17, .24, e) + ptr.y * 4, z + dist); camera.lookAt(ptr.x * 1.5, y, z); camera.updateProjectionMatrix();
  } };
}
