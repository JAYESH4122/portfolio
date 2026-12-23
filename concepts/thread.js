/* eslint-disable */
/* LOOSE THREAD: wool. The page is knitted; pull the thread and it unravels into the next one. */
import { THREE, ME, WORK, clamp, lerp, smooth, rng, fonts, paint, wrap, fit, figure, surface, lamp } from './lib/util.js';
const CH = .74, COAL = '#3b3b3f', BONE = '#f4f3f0', CHALK = '#ffffff', INK = '#17171a', ASH = '#8b8b90';

/* One knit stitch: two plump legs meeting in a V. */
function stitchGeo() {
  const P = [], N = [], U = [], I = [], S = 6, R = 4;
  for (const side of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[.05, -.62, -.16], [.17, -.3, .1], [.3, .1, .16], [.44, .5, -.1]].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)));
    const o = P.length / 3;
    for (let i = 0; i <= S; i++) {
      const u = i / S, p = c.getPoint(u), t = c.getTangent(u), b = new THREE.Vector3(0, 0, 1).cross(t).normalize(), n = t.clone().cross(b).normalize(), r = .27 * Math.pow(Math.sin(Math.PI * (.12 + .76 * u)), .55);
      for (let j = 0; j <= R; j++) {
        const a = -.35 + j / R * (Math.PI + .7), v = b.clone().multiplyScalar(Math.cos(a)).addScaledVector(n, Math.sin(a));
        P.push(p.x + v.x * r, p.y + v.y * r, p.z + v.z * r); N.push(v.x, v.y, v.z); U.push(u * side, j / R);
        if (i < S && j < R) { const q = o + i * (R + 1) + j; I.push(q, q + 1, q + R + 1, q + 1, q + R + 2, q + R + 1); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
const WAVE = 'float wv(vec2 p){return .9*sin(p.x*.085+p.y*.05)+.7*sin(p.x*.041-p.y*.09+1.7);}';
const wave = (x, y) => .9 * Math.sin(x * .085 + y * .05) + .7 * Math.sin(x * .041 - y * .09 + 1.7);

function wool(uni) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.FrontSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = 'attribute vec2 aCR;varying vec2 vY;varying float vZ;uniform float uF,uN,uT;\n' + WAVE + '\n' + s.vertexShader
      .replace('#include <begin_vertex>', `vec3 transformed=position;vY=uv;vZ=position.z;
        float d=aCR.y-uF,fr=floor(uF),cc=mod(aCR.y,2.)<.5?aCR.x:uN-1.-aCR.x;
        float loose=exp(-max(d,0.)*.55)*step(.001,uF);
        transformed.y+=loose*.5*sin(aCR.x*1.7+uT*2.);transformed.x*=1.+loose*.22;transformed.z+=loose*.5;
        if(uF>0.&&(aCR.y<fr||(aCR.y==fr&&cc<fract(uF)*uN)))transformed=vec3(0.);`);
    s.fragmentShader = 'varying vec2 vY;varying float vZ;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float tw=sin((abs(vY.x)*9.+vY.y*4.2)*3.14159);
      diffuseColor.rgb*=(.86+.17*tw)*mix(.3,1.08,smoothstep(-.32,.3,vZ));`)
      .replace('#include <opaque_fragment>', `float fz=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);outgoingLight+=diffuseColor.rgb*fz*.22;
      #include <opaque_fragment>`);
  };
  return m;
}
/* Text or drawing sampled onto the stitch grid, so a stitch is a pixel. */
function mask(cols, rows, draw) {
  const k = 4, c = document.createElement('canvas'); c.width = cols * k; c.height = rows * k;
  const g = c.getContext('2d', { willReadFrequently: true }); g.scale(k, k / CH); g.fillStyle = '#fff'; draw(g);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  return (x, y) => { let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += d[((y * k + j) * c.width + x * k + i) * 4 + 3]; return s / (k * k * 255) > .5; };
}
function knit(geo, cols, rows, color, place, uni) {
  const g = geo.clone(), m = new THREE.InstancedMesh(g, wool(uni), cols * rows), cr = new Float32Array(cols * rows * 2), M = new THREE.Matrix4(), C = new THREE.Color(), r = rng(7);
  let i = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
    place(M, x, y); m.setMatrixAt(i, M); m.setColorAt(i, C.set(color(x, y)).multiplyScalar(.93 + .12 * r())); cr[i * 2] = x; cr[i * 2 + 1] = y;
  }
  g.setAttribute('aCR', new THREE.InstancedBufferAttribute(cr, 2)); m.receiveShadow = true; m.frustumCulled = false; return m;
}
/* Woven label, sewn on. */
function label(w, h, draw) {
  const K = 1024, g = new THREE.Group();
  const tex = paint(K, K * h / w | 0, (c, W, H) => {
    c.fillStyle = BONE; c.fillRect(0, 0, W, H); draw(c, W, H);
    c.globalAlpha = .035; c.fillStyle = '#222'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.6); for (let x = 0; x < W; x += 5) c.fillRect(x, 0, 1.2, H); c.globalAlpha = 1;
  });
  const geo = new THREE.PlaneGeometry(w, h, 24, 4), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, .18 * Math.sin(p.getX(i) * .5) * Math.cos(p.getY(i) * .4));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .7 })); m.castShadow = m.receiveShadow = true; g.add(m);
  const st = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.09, .5, 2, 6), new THREE.MeshStandardMaterial({ color: CHALK, roughness: .9 }), 12), M = new THREE.Matrix4(); let k = 0;
  for (const sx of [-1, 1]) for (let j = 0; j < 6; j++) st.setMatrixAt(k++, M.makeRotationZ(Math.PI / 2).setPosition(sx * (w / 2 - .25), (j - 2.5) * h / 7, .2));
  g.add(st); return g;
}
const BAG = ['..####..', '.#....#.', '########', '########', '########', '########', '########'], PEE = ['#########..', '##########.', '###########', '###....####', '###.....###', '###.....###', '###....####', '###########', '##########.', '#########..', '###........', '###........', '###........', '###........', '###........', '###........'];
/* On phones the name is drawn stitch by stitch: 5 wide, 15 tall. */
const TALL = { J: [['...##', 9], ['##.##', 3], ['#####', 2], ['.###.', 1]], A: [['.###.', 1], ['#####', 2], ['##.##', 4], ['#####', 3], ['##.##', 5]], Y: [['##.##', 6], ['#####', 2], ['.###.', 1], ['..#..', 0], ['.###.', 6]], E: [['#####', 3], ['##...', 3], ['####.', 3], ['##...', 3], ['#####', 3]],
  S: [['.####', 1], ['#####', 2], ['##...', 3], ['#####', 3], ['...##', 3], ['#####', 2], ['####.', 1]], H: [['##.##', 6], ['#####', 3], ['##.##', 6]], P: [['####.', 1], ['#####', 2], ['##.##', 4], ['#####', 2], ['####.', 1], ['##...', 5]] };
const tallMask = (words, left, top, lead) => { const on = new Set(); words.forEach((w, k) => [...w].forEach((ch, i) => { let y = top + k * lead; for (const [r, n] of TALL[ch]) for (let q = 0; q < n; q++, y++) [...r].forEach((c, x) => c === '#' && on.add((left + i * 7 + x) + ',' + y)); })); return (x, y) => on.has(x + ',' + y); };
const motif = (rows, x, y) => rows[y]?.[x] === '#';

export async function create() {
  await fonts();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 10, 600), geo = stitchGeo();
  scene.background = new THREE.Color('#3a3a3e');
  scene.add(new THREE.HemisphereLight('#ffffff', '#77777d', .8));
  const sun = lamp('#ffffff', 4.2, [-62, 74, 66], [0, 0, 0], 74, { radius: 5, normalBias: .25, bias: -.001 }); scene.add(sun, sun.target);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(300, 260), surface(new THREE.MeshStandardMaterial({ color: '#626266', roughness: 1 }),
    'float f=fbm(vW.xy*vec2(1.1,1.4)+fbm(vW.xy*.6)*3.);float q=fbm(vW.xy*9.);diffuseColor.rgb*=.84+.2*f+.12*q;')); wall.position.z = -7; wall.receiveShadow = true; scene.add(wall);

  const time = { value: 0 };
  async function hero(phone) {
    const L = phone ? { H: 100, cols: 56, rows: 136, top: 45, px: 0, py: -52, ph: 60 } : { H: 64, cols: 124, rows: 92, top: 27.5, px: 25, py: -35, ph: 60 };
    const g = new THREE.Group(), uni = { uF: { value: 0 }, uN: { value: L.cols }, uT: time }, still = { uF: { value: 0 }, uN: { value: 1 }, uT: time };
    const x0 = -L.cols / 2 + .5, y0 = L.top, [A, B] = ME.name.split(' ');
    const M = phone ? tallMask([A.toUpperCase(), B], 8, 7, 19) : mask(L.cols, L.rows, c => {
      const left = phone ? 9 : 17, w = phone ? 38 : 51, f = `900 ${phone ? 80 : 74}`, F = z => { c.font = `900 ${z}px Archivo`; c.fontStretch = phone ? 'extra-condensed' : 'extra-condensed'; c.letterSpacing = z * .035 + 'px'; }; F(100); F(100 * w / c.measureText(A.toUpperCase()).width); c.textBaseline = 'alphabetic';
      const cap = c.measureText('J').actualBoundingBoxAscent, y1 = (phone ? 6 : 7) + cap; c.fillText(A.toUpperCase(), left, y1); c.fillText(B, left, y1 + cap * 1.13);
      L.cap = cap; L.left = left + x0 - .5; L.y2 = y0 - (y1 + cap * 1.13); L.pjw = c.measureText(B).width;
    });
    if (phone) { L.cap = 15 * CH; L.left = 8 + x0 - .5; L.y2 = y0 - (7 + 19 + 14.5) * CH; }
    const panel = knit(geo, L.cols, L.rows, (x, y) => y < 3 ? CHALK : M(x, y) ? BONE : COAL, (m, x, y) => { const X = x0 + x, Y = y0 - y * CH; m.makeTranslation(X, Y, wave(X, Y)); }, uni);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(L.cols, 1).translate(0, -.5, 0), new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 1, side: 2 })); back.position.set(0, y0, -2.2); back.castShadow = true;
    g.add(panel, back);
    /* The pocket he stands in, with a ribbed cuff like his beanie's. */
    const low = new THREE.Group(), fig = await figure({ height: L.ph, lo: '#050506', hi: '#fbfaf8', gamma: .92 }); fig.position.set(L.px, L.py, 6.5);
    const pc = phone ? 48 : 48, pr = 34, top = L.py + (phone ? 21 : 19.5), cuff = 11;
    const pz = u => 12.5 * (1 - Math.pow(Math.abs(u), 7)) + .6;
    const pocket = knit(geo, pc, pr, (x, y) => y === 3 || y === 4 ? CHALK : y < cuff ? '#4c4c51' : COAL, (m, x, y) => {
      const X = x - pc / 2 + .5, rib = y < cuff ? (x % 4 < 2 ? 1.15 : -.55) : 0; m.makeScale(1, 1.02, 1).setPosition(L.px + X, top - y * CH, pz(X / pc * 2) + rib + (y < cuff ? .9 : 0));
    }, still); pocket.castShadow = true;
    const lining = new THREE.Mesh(new THREE.PlaneGeometry(pc - 1, pr * CH, 40, 1), new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 1, side: 2 })), lp = lining.geometry.attributes.position;
    for (let i = 0; i < lp.count; i++) lp.setZ(i, pz(lp.getX(i) / pc * 2) - .9); lining.geometry.computeVertexNormals(); lining.position.set(L.px, top - pr * CH / 2, 0); lining.castShadow = true;
    low.add(fig, pocket, lining); g.add(low);
    /* Role on a woven label. */
    const lw = phone ? 19 : 32, lh = phone ? 8.6 : 7.4;
    const lab = label(lw, lh, (c, W, H) => { c.fillStyle = INK; c.textAlign = 'center';
      if (phone) { const s = fit(c, 'Full-stack', '$px BarlowCondensed', W * .74); c.font = `${s}px BarlowCondensed`; c.fillText('Full-stack', W / 2, H * .45); c.fillText('developer', W / 2, H * .84); }
      else { c.font = `${fit(c, ME.role, '$px BarlowCondensed', W * .86)}px BarlowCondensed`; c.textBaseline = 'middle'; c.fillText(ME.role, W / 2, H * .53); } });
    if (phone) lab.position.set(L.left + 40 - lw / 2, L.y2 + L.cap / 2, 2.4); else lab.position.set(L.left + lw / 2, L.y2 - 7, 2.4);
    lab.rotation.z = -.012; g.add(lab); scene.add(g);
    return { L, g, uni, panel, back, low, lab, fig };
  }
  const heroes = [await hero(false), await hero(true)];

  /* Work: three knitted swatches on the pulled thread. */
  const work = new THREE.Group(), SW = 30, SR = 58; scene.add(work);
  const pat = [
    (x, y) => { const cx = x % 10 - 1, cy = (y - 4) % 10, n = Math.floor((y - 4) / 10) * 3 + Math.floor(x / 10); return y > 3 && cy >= 0 && motif(BAG, cx, cy) ? (n === 4 ? BONE : '#7d7d82') : COAL; },
    (x, y) => { const h = 6 + 5 * Math.sin(x * .55) + 4 * Math.sin(x * .23 + 1) + (x === 19 || x === 20 ? 14 : x === 18 || x === 21 ? 8 : 0), base = 32; return y < 3 ? COAL : y < base && y > base - h ? (x >= 18 && x <= 21 ? BONE : '#77777c') : y >= base && y < base + 2 ? BONE : COAL; },
    (x, y) => { for (let i = 0; i < 4; i++) if (motif(PEE, x - 15 + i * 4, y - 14 + i * 3)) return [COAL, '#77777c', '#a5a5a8', '#c4c4c4'][i]; return y < 3 ? COAL : '#e2e1de'; }];
  const swatches = WORK.map((w, i) => {
    const g = new THREE.Group(), s = knit(geo, SW, SR, (x, y) => pat[i](x, y), (m, x, y) => { const X = x - SW / 2 + .5, Y = -y * CH; m.makeTranslation(X, Y, .5 * wave(X * 2 + i * 30, Y * 1.5)); }, { uF: { value: 0 }, uN: { value: 1 }, uT: time });
    const b = new THREE.Mesh(new THREE.PlaneGeometry(SW - .4, SR * CH), new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 1, side: 2 })); b.position.set(0, -SR * CH / 2 + .3, -1.4); b.castShadow = true; g.add(s, b);
    const l = label(25, 14.6, (c, W, H) => { c.fillStyle = INK; c.font = `${Math.min(fit(c, w.t, '$px BarlowCondensed', W * .86), 150)}px BarlowCondensed`; c.fillText(w.t, W * .07, H * .27);
      c.font = '64px BarlowCondensed'; c.fillStyle = '#5b5b61'; c.fillText(w.r, W * .07, H * .42); c.fillStyle = INK; const y = wrap(c, w.d, W * .07, H * .58, W * .86, 66); c.globalAlpha = .75; c.font = '50px BarlowCondensed'; c.fillText(w.s.join('  '), W * .07, H * .92); });
    l.position.set(0, -SR * CH + 9.6, 2.1); l.rotation.z = [.015, -.02, .01][i]; g.add(l);
    g.position.set((i - 1) * 35, 23, -3.4); work.add(g); return g;
  });
  const orange = new THREE.MeshStandardMaterial({ color: CHALK, roughness: 1 });
  surface(orange, 'diffuseColor.rgb*=.86+.16*sin((vW.x+vW.y*1.6)*5.);');
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 29 }, (_, i) => { const x = -70 + i * 5, u = ((x + 17.5 + 350) % 35) / 35; return new THREE.Vector3(x, 24.2 - .9 * Math.sin(Math.PI * u) + .02 * x, -2.6); })), 260, .34, 7), orange); line.castShadow = true; work.add(line);
  swatches.forEach(g => { for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.95, .3, 7, 18), orange); t.position.set(s * 12.5, .6, .8); t.rotation.y = 1.1; t.castShadow = true; g.add(t); } });

  const yarn = new THREE.Mesh(new THREE.BufferGeometry(), orange); yarn.castShadow = true; yarn.frustumCulled = false; scene.add(yarn);
  function strand(pts, amp, t) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .5), n = 260, q = [];
    for (let i = 0; i <= n; i++) { const u = i / n, p = c.getPoint(u), k = amp * Math.min(1, u * 8) * (1 - .3 * u), T = c.getTangent(u); p.x += -T.y * k * Math.sin(i * 1.25); p.y += T.x * k * Math.sin(i * 1.25); p.z += k * .6 * Math.cos(i * 1.25); q.push(p); }
    yarn.geometry.dispose(); yarn.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 620, .36, 6);
  }

  return { scene, camera, tone: THREE.LinearToneMapping, exposure: .92, vig: [.42, .3, .95, .72], frame({ p, t, aspect, ptr }) {
    const phone = aspect < 1, H = heroes[+phone], { L } = H; time.value = t;
    heroes.forEach((h, i) => h.g.visible = i === +phone && p < .985);
    const vis = Math.max(L.H, (phone ? 44 : 100) / aspect), z = vis / 2 / Math.tan(13 * Math.PI / 180);
    const e = smooth(0, 1, p), f = p < .015 ? 0 : lerp(0, L.rows + 1, clamp((p - .015) / .93)); H.uni.uF.value = f;
    const gone = Math.max(0, f - 1) * CH; H.back.position.y = L.top - gone; H.back.scale.y = Math.max(.01, L.rows * CH - gone);
    H.fig.position.y = L.py - 62 * smooth(.08, .46, p); H.fig.visible = p < .47; H.low.position.y = -smooth(.55, .92, p) * L.H * .8;
    const lr = (L.top - H.lab.position.y) / CH; H.lab.position.z = 2.4 + 3 * smooth(lr - 9, lr, f); H.lab.userData.y ??= H.lab.position.y; H.lab.position.y = H.lab.userData.y - 70 * Math.pow(smooth(lr - 12, lr + 12, f), 1.5); H.lab.rotation.z = -.012 - .7 * smooth(lr - 14, lr + 8, f);
    /* the live end of the yarn */
    const r = Math.floor(f), u = f - r, X = r % 2 ? L.cols / 2 - u * L.cols : -L.cols / 2 + u * L.cols, Y = L.top - r * CH, sway = Math.sin(t * 1.3) * .8 + ptr.x * 2;
    yarn.visible = p < .97; 
    if (yarn.visible) {
      if (f === 0 && phone) { const a = 20.5; strand([[a, L.top + .3, 1], [a + .6, L.top + 1.4, 3], [a + .4 + sway * .2, L.top - 14, 4], [a - 1 + sway * .5, L.top - 34, 4.5], [a - 2.4 + sway, L.top - 40, 5], [a - 4 + sway, L.top - 36, 5.4], [a - 1.6 + sway, L.top - 33, 5.8]], .2, t); }
      else if (f === 0) { const a = phone ? -20.6 : -47.6; strand([[a, L.top + .3, 1], [a - 1.5, L.top + 1.2, 3], [a - 2 + sway * .3, L.top - 6, 4], [a + .8 + sway * .6, L.top - 16, 4.5], [a - 1 + sway, L.top - 27, 4.8], [a + 1.6 + sway, L.top - 34, 5], [a + 3.2 + sway, L.top - 31, 5.4], [a + 1 + sway, L.top - 29, 6]], .16, t); }
      else { const W = vis * aspect / 2, B = -vis / 2, k = phone ? .55 : 1; if (phone) strand([[X, Y, 1.6], [lerp(X, -8, .5), Y + 2, 2], [-W * .72, Y - 10 + sway, 2.6], [-W * .8, Y - 26, 6], [-W * .45, B + 26, 13], [W * .5, B + 17, 14], [W * .3, B + 7, 14], [-W * .6, B + 9, 14], [-W * .9, B - 8, 14]], .4, t); else strand([[X, Y, wave(X, Y) + .4], [lerp(X, -W * .4, .3), Y + 5 * k, 5], [lerp(X, -W * .1, .7), Y - 8 * k + sway, 9], [-W * .12, lerp(Y, B, .6), 11], [-W * .34, B + 9 * k, 12], [-W * .1, B + 4 * k, 12], [W * .06, B - 10, 12]], .42, t); }
    }
    work.visible = p > .01; work.position.y = lerp(-3, 0, e);
    swatches.forEach((g, i) => g.position.set(phone ? 0 : (i - 1) * 35, phone ? 39 - i * 47.5 : 23, -3.4)); line.position.set(phone ? 17.5 : 0, phone ? 16 : 0, 0);
    work.position.y += phone ? clamp(-ptr.y, 0, 1) * 48 : 0;
    swatches.forEach((g, i) => { g.rotation.z = .02 * Math.sin(t * .9 + i) * (1 + 3 * (1 - e)); g.rotation.y = .03 * Math.sin(t * .7 + i * 2); });
    sun.target.position.y = sun.position.y - 74;
    camera.aspect = aspect; camera.position.set(ptr.x * 3, ptr.y * 2, z); camera.lookAt(ptr.x * .6, 0, 0); camera.updateProjectionMatrix();
  } };
}
