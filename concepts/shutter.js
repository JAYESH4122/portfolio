/* eslint-disable */
/* SHUTTER: steel. Behind every shutter is another layer of the stack. */
import { THREE, ME, WORK, clamp, lerp, smooth, rng, fonts, paint, wrap, fit, figure, surface, lamp } from './lib/util.js';
const W = 96, H = 58, GAP = 22, P = 2.35;    /* shutter size, distance between layers, slat pitch */

export async function create() {
  await fonts();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 2, 500); scene.background = new THREE.Color('#0b0b0d');
  scene.add(new THREE.HemisphereLight('#ffffff', '#2c2c30', .42));
  const street = lamp('#ffffff', 3.4, [-70, 78, 92], [0, 24, 0], 92, { res: 4096, radius: 3, far: 330, normalBias: .1 }); scene.add(street, street.target);

  /* Paint: brushed on, worn off along the ridges */
  const worn = (g, w, h, seed) => { const r = rng(seed); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5200; i++) { g.globalAlpha = .15 + r() * .6; g.fillRect(r() * w, r() * h, 1 + r() * r() * 34, .8 + r() * 1.8); } for (let y = 0; y < h; y += h / (H / P)) { g.globalAlpha = .16; g.fillRect(0, y, w, 3); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  const K = 2400, KH = K * H / W | 0, art = draw => paint(K, KH, (g, w, h) => { g.fillStyle = '#fff'; draw(g, w, h); worn(g, w, h, 9); });
  const tall = (g, text, x, y, w, h) => { g.save(); g.font = '1000px Anton'; const m = g.measureText(text), a = m.actualBoundingBoxAscent; g.translate(x, y); g.scale(w / m.width, h / a); g.fillText(text, 0, 0); g.restore(); };
  /* phone art sits in a narrow band in the middle, because that is all a phone sees */
  const px = K * .5 - 345, pw = 690;
  const heroArt = [art((g, w, h) => { tall(g, ME.name.toUpperCase(), w * .385, h * .775, w * .568, h * .47); g.font = `700 ${fit(g, ME.role, '700 $px Archivo', w * .43)}px Archivo`; g.fillText(ME.role, w * .385, h * .235); }),
    art((g, w, h) => { tall(g, 'JAYESH', px, 395, pw, 325); tall(g, 'PJ', px, 760, pw * .36, 325); g.font = '700 74px Archivo'; g.fillText('Full-stack', px + pw * .44, 492); g.fillText('developer', px + pw * .44, 576); })];
  const workArt = WORK.map(w => { const [a, b] = w.t.toUpperCase().split(' '); return [art((g, W, H) => { tall(g, a, 110, 770, W * .60, 440); tall(g, b, 110, 1240, W * .60, 420); const x = W * .672; g.font = '700 62px Archivo'; g.fillText(w.r, x, 420); g.font = '500 60px Archivo'; wrap(g, w.d, x, 520, W * .29, 78); g.font = '500 56px Archivo'; w.s.forEach((s, i) => g.fillText(s, x, 1236 - (3 - i) * 76)); }),
    art((g, W, H) => { tall(g, a, px, 620, pw, 290); tall(g, b, px, 900, pw, 240); g.font = '700 48px Archivo'; g.fillText(w.r, px, 984); g.font = '500 46px Archivo'; wrap(g, w.d, px, 1056, pw, 58); g.font = '500 38px Archivo'; g.fillText(w.s.join('   '), px, 1232, pw); })]; });

  /* Curved, interlocking slats */
  const slats = (() => { const n = Math.round(H / P), per = 9, pos = [], uv = [], idx = [], X = 2; let row = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j <= per; j++, row++) { const f = j / per, y = (i + f) * P, z = .36 * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.12)), .8); for (let x = 0; x < X; x++) { pos.push((x / (X - 1) - .5) * W, y, z); uv.push(x / (X - 1), y / (n * P)); } if (j < per || i < n - 1) { const o = row * X; idx.push(o, o + 1, o + X, o + 1, o + X + 1, o + X); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
  const steelBody = 'float s=fbm(vec2(vW.x*.12,vW.y*.12)+vW.z),st=fbm(vec2(vW.x*.9,vW.y*.05)),gr=fbm(vW.xy*3.);diffuseColor.rgb*=(.7+.5*s)*(.86+.24*st)*(.92+.14*gr);';
  const frameMat = surface(new THREE.MeshStandardMaterial({ color: '#4a4a4e', roughness: .55, metalness: .25 }), steelBody);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), surface(new THREE.MeshStandardMaterial({ color: '#58585c', roughness: .8 }), 'float f=fbm(vW.xz*.18),g=fbm(vW.xz*2.6);diffuseColor.rgb*=(.6+.6*f)*(.8+.4*g);')); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const layers = [heroArt, ...workArt].map((tex, i) => {
    const g = new THREE.Group(), z = -i * GAP, u = { uArt: { value: tex[0] } }, m = new THREE.MeshStandardMaterial({ color: ['#3a3a3e', '#47474b', '#34343a', '#505054'][i], roughness: .46, metalness: .3, side: THREE.DoubleSide, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, -1, 0), H + 1)], clipShadows: true });
    surface(m, steelBody + 'vec4 pt=texture2D(uArt,vMapU);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.93,.92)*(.9+.14*gr),pt.a*(gl_FrontFacing?1.:0.));', u);
    const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = 'varying vec2 vMapU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMapU=uv;'); s.fragmentShader = 'varying vec2 vMapU;\n' + s.fragmentShader; };
    const door = new THREE.Mesh(slats, m); door.castShadow = door.receiveShadow = true; g.add(door);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(W, 2.2, 1.6), frameMat); bar.position.set(0, -.6, .3); bar.castShadow = true; door.add(bar);
    for (const x of [-26, 26]) { const h = new THREE.Mesh(new THREE.TorusGeometry(1.5, .32, 8, 20, Math.PI), frameMat); h.position.set(x, 1.1, 1.2); h.castShadow = true; door.add(h); }
    const part = (x, y, z, w, h, d) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); };
    part(-W / 2 - 4, H / 2, .5, 8, H + 20, 5); part(W / 2 + 4, H / 2, .5, 8, H + 20, 5); part(0, H + 7, .5, W + 16, 14, 6);
    if (!i) { part(-W / 2 - 58, H / 2 + 8, -1, 100, H + 40, 4); part(W / 2 + 58, H / 2 + 8, -1, 100, H + 40, 4); part(0, H + 40, -1, 300, 54, 4); }
    g.position.z = z; scene.add(g); return { g, door, u, tex };
  });
  const fig = await figure({ height: 46, lo: '#060607', hi: '#f8f7f5', gamma: .95 }); scene.add(fig);

  return { scene, camera, tone: THREE.LinearToneMapping, exposure: 1.05, vig: [.42, .3, .98, .75], frame({ p, t, aspect, ptr }) {
    const phone = aspect < 1, k = +phone; layers.forEach(l => l.u.uArt.value = l.tex[k]);
    const up = p < .02 ? 0 : 1 - Math.pow(1 - clamp((p - .02) / .82), 1.7), e = smooth(.1, 1, p);
    layers[0].door.position.y = up * (H + 3); layers[1].door.position.y = lerp(0, 10.5, smooth(.72, 1, p)); layers[2].door.position.y = 0; layers[3].door.position.y = 0;
    layers[0].door.position.x = Math.sin(t * 38) * .05 * Math.sin(Math.PI * clamp(p * 1.1));
    /* one move: forward, through the opening */
    let c, l, f;
    if (phone) { const D = 15.6 / aspect / Math.tan(17 * Math.PI / 180); f = 34; c = [ptr.x * 4, lerp(31, 29, e), lerp(D, D - GAP, e)]; l = [ptr.x, lerp(31, 29, e), lerp(0, -GAP, e)]; fig.position.set(2.6, -4.5, 12); fig.scale.setScalar(.76); }
    else { const s = Math.max(1, 1.55 / aspect); f = 32 * s; c = [lerp(-31, -3, e) + ptr.x * 5, lerp(33, 29, e) + ptr.y * 3, lerp(84, 80, e)]; l = [lerp(-1, 0, e), lerp(34, 29.5, e), lerp(0, -GAP, e)]; fig.position.set(-30, 6, 25); fig.scale.setScalar(.92); }
    fig.position.x += (phone ? -46 : -46) * smooth(.1, .5, p); fig.visible = p < .5;                /* he steps aside */
    fig.rotation.y = Math.atan2(c[0] - fig.position.x, c[2] - fig.position.z) * .8;
    street.position.set(lerp(-62, -26, e) + ptr.x * 14, lerp(88, 43, e), 96); street.target.position.set(0, 24, lerp(0, -GAP, e));
    camera.fov = f; camera.aspect = aspect; camera.position.set(...c); camera.lookAt(...l); camera.updateProjectionMatrix();
  } };
}
