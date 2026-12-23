/* eslint-disable */
/* DEVELOPER: liquid. A darkroom tray seen from above; the site is a print that develops in it. */
import { THREE, ME, WORK, clamp, lerp, smooth, rng, fonts, paint, wrap, fit, personTex, lamp, NOISE } from './lib/util.js';
const time = { value: 0 }, rock = { value: 0 };
const WATER = NOISE + `
float hgt(vec2 p,float t){p+=vec2(uRock*3.,0.);float s=0.;
 s+=sin(dot(p,vec2(.09,.05))+t*.9)*1.1;s+=sin(dot(p,vec2(-.06,.13))-t*.7+1.3)*.8;s+=sin(dot(p,vec2(.17,-.11))+t*1.2+2.)*.4;
 s+=1.5*(vn(p*.16+vec2(t*.16,-t*.1))-.5);s+=.45*(vn(p*.42-vec2(t*.2,t*.13))-.5);return s*(1.+abs(uRock)*2.5);}
`;
export async function create() {
  await fonts(); const person = (await personTex()).image;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 10, 800); scene.background = new THREE.Color('#101012');
  /* the safelight: the only lamp in the room */
  const safe = lamp('#ffffff', 2.9, [-50, 62, 78], [0, 0, 0], 84, { radius: 6, normalBias: .1 }); scene.add(safe, safe.target, new THREE.AmbientLight('#ffffff', .5));

  function printMat(tex, seed) {
    const u = { uDev: { value: 1 }, uSub: { value: 1 }, uT: time, uRock: rock, uSeed: { value: seed }, uDir: { value: 0 } };
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .42, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'varying vec3 vQ;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvQ=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'varying vec3 vQ;uniform float uDev,uSub,uT,uRock,uSeed,uDir;\n' + WATER + s.fragmentShader.replace('#include <map_fragment>', `
        vec3 im=texture2D(map,vMapUv).rgb;
        float n=fbm(vMapUv*vec2(3.2,2.4)+uSeed)+uDir*(vMapUv.x-.5);
        float k=smoothstep(0.,1.,clamp(uDev*2.1-n*1.1,0.,1.));       /* developer reaches the paper unevenly */
        im=pow(max(im,vec3(.012)),vec3(mix(.0,1.,k)));
        if(!gl_FrontFacing)im=vec3(.8);
        float wet=smoothstep(5.,1.,vQ.z),c=1.-abs(sin(hgt(vQ.xy*1.15,uT*1.1)*2.6));   /* light bent by the liquid */
        im*=1.+wet*(.30*pow(c,7.)-.05);
        diffuseColor.rgb=im*mix(.03,1.,uSub);`);
    };
    return { m, u };
  }
  function sheet(w, h, tex, seed, sx = 1, sy = 1) {
    const g = new THREE.PlaneGeometry(w, h, sx, sy), { m, u } = printMat(tex, seed), o = new THREE.Mesh(g, m); m.shadowSide = THREE.DoubleSide; o.castShadow = o.receiveShadow = true; o.userData = { u, flat: g.attributes.position.array.slice() }; return o;
  }
  /* Hero print: the type is printed in negative wherever it crosses the jacket. */
  const grain = (g, W, H) => { const r = rng(3); g.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 26000; i++) g.fillRect(r() * W, r() * H, 1.5, 1.5); };
  function heroPrint(phone) {
    const W = phone ? 1180 : 2200, H = phone ? 2140 : 1364, m = phone ? 44 : 50;
    return paint(W, H, g => {
      g.fillStyle = '#f3f3f1'; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(m, m, W - 2 * m, H - 2 * m); g.clip();
      const bg = g.createRadialGradient(W * .34, H * .3, 0, W * .34, H * .3, Math.max(W, H) * .8); bg.addColorStop(0, '#4c4c50'); bg.addColorStop(1, '#0d0d0f'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const h = phone ? 1500 : 1180, w = h * 952 / 1259, x = phone ? W * .56 - w / 2 : W * .678 - w / 2, y = H - h - m + 6; g.fillStyle = '#f3f3f1';
      if (phone) { const s = fit(g, 'JAYESH', '$px Anton', W - 2 * m - 90); g.font = `${s}px Anton`; const cap = s * .86; g.fillText('JAYESH', m + 45, m + 50 + cap); g.fillText('PJ', m + 45, m + 50 + cap * 2.12); }
      else { const s = 830; g.font = `${s}px Anton`; const k = (W * .56 - m - 55) / g.measureText('JAYESH').width; g.save(); g.translate(m + 55, m + 90 + s * .86); g.scale(k, 1); g.fillText('JAYESH', 0, 0); g.restore(); const pw = g.measureText('PJ').width * k; g.save(); g.translate(W - m - 50 - pw, m + 90 + s * .86); g.scale(k, 1); g.fillText('PJ', 0, 0); g.restore(); }
      g.filter = 'blur(38px) brightness(0)'; g.globalAlpha = .6; g.drawImage(person, x + 34, y + 26, w, h); g.globalAlpha = 1; g.filter = 'none'; g.drawImage(person, x, y, w, h);
      if (phone) { const f = g.createLinearGradient(0, H * .72, 0, H); f.addColorStop(0, 'rgba(10,10,12,0)'); f.addColorStop(1, 'rgba(10,10,12,.92)'); g.fillStyle = f; g.fillRect(0, H * .6, W, H * .4); }
      g.fillStyle = '#f3f3f1'; g.fontStretch = 'normal'; g.font = `700 ${phone ? 104 : 92}px Archivo`; g.fillText(ME.role, m + (phone ? 45 : 58), H - m - (phone ? 70 : 150));
      g.restore(); grain(g, W, H);
    });
  }
  const pics = [
    (g, W, H) => { const r = rng(11); for (let i = 0; i < 15; i++) { g.save(); g.translate(W * (.12 + .19 * (i % 5)) + r() * 40 - 20, H * (.2 + .3 * Math.floor(i / 5)) + r() * 50 - 25); g.rotate((r() - .5) * 1.3); const a = i === 7; g.globalAlpha = a ? 1 : .42 + r() * .3; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-54, -58); g.lineTo(-24, -98); g.lineTo(24, -98); g.lineTo(54, -58); g.lineTo(54, 92); g.lineTo(-54, 92); g.closePath(); g.moveTo(11, -70); g.arc(0, -70, 11, 0, 7, true); g.fill('evenodd'); g.lineWidth = 4; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(0, -72); g.bezierCurveTo(30, -150, -50, -160, 14, -205); g.stroke(); g.globalAlpha = .55; g.fillStyle = '#000'; for (let b = 0; b < 13; b++) g.fillRect(-38 + b * 6, 34, 1.5 + r() * 3.5, 38); g.restore(); } },
    (g, W, H) => { const r = rng(5); g.translate(W / 2, H / 2); g.fillStyle = '#fff'; for (let i = 0; i < 144; i++) { const a = i / 144 * Math.PI * 2, d = Math.abs(((i - 26 + 72) % 144) - 72), l = 34 + 58 * r() * (.6 + .4 * Math.sin(a * 3)) + 190 * Math.exp(-d * d / 9); g.save(); g.rotate(a); g.globalAlpha = .6 + .4 * r(); g.fillRect(-3.6, -178 - l, 7.2, l); g.restore(); } g.globalAlpha = .9; g.beginPath(); g.arc(0, 0, 162, 0, 7); g.arc(0, 0, 155, 0, 7, true); g.fill(); g.rotate(26 / 144 * Math.PI * 2); g.fillRect(-3, -150, 6, 150); g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); },
    (g, W, H) => { g.fontStretch = 'expanded'; g.font = '900 520px Archivo'; g.fillStyle = '#fff'; g.globalCompositeOperation = 'lighten'; for (let i = 0; i < 7; i++) { g.globalAlpha = .1 + .9 * Math.pow(i / 6, 2.2); g.fillText('P', W * .06 + i * 62, H * .78 - (6 - i) * 13); } }];
  const workTex = WORK.map((w, i) => paint(1000, 1560, (g, W, H) => {
    g.fillStyle = '#f7f7f5'; g.fillRect(0, 0, W, H); const m = 58, ih = 920; g.fillStyle = '#080808'; g.fillRect(m, m, W - 2 * m, ih);
    g.save(); g.beginPath(); g.rect(m, m, W - 2 * m, ih); g.clip(); g.translate(m, m); pics[i](g, W - 2 * m, ih); g.restore();
    g.fillStyle = '#0c0c0c'; g.fontStretch = 'normal'; g.font = '800 88px Archivo'; g.fillText(w.t, m, 1104, W - 2 * m); g.font = '600 48px Archivo'; g.fillText(w.r, m, 1176); g.font = '500 48px Archivo'; wrap(g, w.d, m, 1272, W - 2 * m, 60); g.font = '600 38px Archivo'; g.fillStyle = '#555'; g.fillText(w.s.join('   '), m, 1492); grain(g, W, H);
  }));

  /* The tray */
  const enamel = new THREE.MeshStandardMaterial({ color: '#3c3c40', roughness: .3, metalness: .1 }), floor = new THREE.MeshStandardMaterial({ color: '#2a2a2d', roughness: .6 });
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: '#26262a', roughness: .85 })); bench.position.z = -9; bench.receiveShadow = true; scene.add(bench);
  const rr = (P, w, h, r) => { P.moveTo(-w + r, -h); P.lineTo(w - r, -h); P.quadraticCurveTo(w, -h, w, -h + r); P.lineTo(w, h - r); P.quadraticCurveTo(w, h, w - r, h); P.lineTo(-w + r, h); P.quadraticCurveTo(-w, h, -w, h - r); P.lineTo(-w, -h + r); P.quadraticCurveTo(-w, -h, -w + r, -h); return P; };
  const trays = [[51, 33], [27, 50]].map(([w, h]) => { const g = new THREE.Group(), s = rr(new THREE.Shape(), w + 2.6, h + 2.6, 7); s.holes.push(rr(new THREE.Path(), w, h, 5));
    const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 10, bevelSize: 1.1, bevelThickness: 1.2, bevelSegments: 5, curveSegments: 14 }), enamel); rim.position.z = -6; rim.castShadow = rim.receiveShadow = true;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 + 2, h * 2 + 2), floor); b.position.z = -4; b.receiveShadow = true; g.add(rim, b); scene.add(g); return g; });

  const liquid = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uT: time, uRock: rock, uCalm: { value: new THREE.Vector3() } }, vertexShader: 'varying vec3 vQ;void main(){vec4 w=modelMatrix*vec4(position,1.);vQ=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying vec3 vQ;uniform float uT,uRock;uniform vec3 uCalm;' + '\n' + WATER + `void main(){vec2 p=vQ.xy;float e=.25,h=hgt(p,uT);
      vec3 n=normalize(vec3(h-hgt(p+vec2(e,0.),uT),h-hgt(p+vec2(0.,e),uT),e*4.2));
      vec3 v=normalize(cameraPosition-vQ),r=reflect(-v,n);
      /* reflection of one long safelight hanging over the tray */
      vec3 L=vQ+r*(110./max(r.z,.05));vec2 q=(L.xy-vec2(-52.,66.))*mat2(.86,.5,-.5,.86);
      float lampy=smoothstep(5.,2.,abs(q.y))*smoothstep(40.,34.,abs(q.x));
      float room=.05*smoothstep(-40.,120.,L.y);
      float calm=1.-.92*smoothstep(uCalm.z*1.15,uCalm.z*.6,distance(p,uCalm.xy));
      float f=.05+.95*pow(1.-max(dot(n,v),0.),4.);
      vec3 c=vec3(1.)*(lampy*.55*calm+room*f*3.);
      gl_FragColor=vec4(c,clamp(.10+lampy*calm*.35,0.,1.));
      #include <colorspace_fragment>
    }` })); liquid.position.z = 1.2; liquid.renderOrder = 8; scene.add(liquid);

  /* Print tongs */
  const steel = new THREE.MeshStandardMaterial({ color: '#d2d2d4', roughness: .28, metalness: .55 }), rubber = new THREE.MeshStandardMaterial({ color: '#222225', roughness: .8 });
  const tongs = new THREE.Group(); for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[0, 0, s * .35], [9, s * .9, s * 1], [24, s * 1.7, s * 1.7], [40, s * .9, s * .9], [46, 0, 0]].map(v => new THREE.Vector3(...v)));
    const a = new THREE.Mesh(new THREE.TubeGeometry(c, 40, .62, 10), steel); a.scale.z = 1; a.castShadow = true; const tip = new THREE.Mesh(new THREE.CapsuleGeometry(1, 5, 6, 12), rubber); tip.rotation.z = Math.PI / 2; tip.position.set(1.5, 0, s * .6); tip.castShadow = true; tongs.add(a, tip); }
  scene.add(tongs);

  const heroes = [sheet(91, 91 * 1364 / 2200, heroPrint(false), 1, 130, 60), sheet(49, 49 * 2140 / 1180, heroPrint(true), 1, 40, 130)]; heroes.forEach(h => scene.add(h));
  const works = workTex.map((t, i) => { const s = sheet(29.5, 46, t, 4 + i * 3); s.userData.u.uDir.value = -.5; scene.add(s); return s; });

  function curl(m, c, dx, dy, R) {
    const p = m.geometry.attributes.position, f = m.userData.flat; let tip = null;
    for (let i = 0; i < p.count; i++) {
      let x = f[i * 3], y = f[i * 3 + 1], z = .12 * Math.sin(x * .16 + time.value * .8) + .1 * Math.sin(y * .2 + time.value * .6), s = x * dx + y * dy - c;
      if (s > 0) { const a = s / R; let ns, nz; if (a < Math.PI * .92) { ns = R * Math.sin(a); nz = R * (1 - Math.cos(a)); } else { const o = a - Math.PI * .92; ns = R * Math.sin(Math.PI * .92) - o * R * .97; nz = R * (1 - Math.cos(Math.PI * .92)) + o * R * .25; } x += (ns - s) * dx; y += (ns - s) * dy; z += nz; }
      p.setXYZ(i, x, y, z);
    }
    p.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  return { scene, camera, tone: THREE.LinearToneMapping, exposure: 1.06, vig: [.45, .35, 1.0, .6], frame({ p, t, aspect, ptr }) {
    const phone = aspect < 1, k = +phone, h = heroes[k]; time.value = t; rock.value = Math.sin(p * Math.PI) * .5 + (ptr.x || 0) * .5;
    trays.forEach((g, i) => { g.visible = i === k; g.rotation.y = 0; }); heroes.forEach((o, i) => o.visible = i === k && p < .99);
    const [tw, th] = phone ? [54, 100] : [102, 66]; liquid.scale.set(tw, th, 1);
    const a = smooth(0, .5, p), b = smooth(.5, 1, p), [dx, dy] = phone ? [.42, -.907] : [.93, -.367];
    const half = phone ? 49 : 50, c = lerp(half + 3, phone ? 3 : -2, a); curl(h, c, dx, dy, phone ? 6 : 6.5);
    h.rotation.z = phone ? -.025 : -.045; h.position.set(phone ? -b * 20 : -b * 125 - a * 3, phone ? b * 130 + a * 2 : b * 12, 0); h.userData.u.uDev.value = ptr.intro ?? 1;
    /* keep the lamp's reflection off his face */
    liquid.material.uniforms.uCalm.value.set(h.position.x + (phone ? 0 : -8), h.position.y + (phone ? 4 : 12), (phone ? 30 : 34) * (1 - b));
    works.forEach((w, i) => { if (phone) w.position.set([0, 1, -1][i] * .8, 23 - i * 48.5 + clamp(-(ptr.y || 0), 0, 1) * 50, -1.5 - i * .2); else w.position.set((i - 1) * 32.6, [.6, -1, .8][i], -1.5 - i * .15); w.scale.setScalar(phone ? 1 : 1.04); w.rotation.z = [.022, -.03, .016][i] + .004 * Math.sin(t * .6 + i);
      w.visible = p > .02; w.userData.u.uSub.value = smooth(.02, .3, p); w.userData.u.uDev.value = lerp(.0, 1.05, smooth(.2 + (2 - i) * .05, .95, p)); });
    /* tongs grip the print's leading corner, then leave with it */
    const cx = phone ? 23.5 : 44.5, cy = phone ? -43 : -27, s = Math.max(0, cx * dx + cy * dy - c), R = phone ? 6 : 6.5, A = Math.min(s / R, Math.PI * .92), o = Math.max(0, s / R - A), ns = R * Math.sin(A) - o * R * .97 - s, nz = R * (1 - Math.cos(A)) + o * R * .25;
    tongs.position.set(h.position.x + cx + ns * dx, h.position.y + cy + ns * dy + (phone ? 0 : 0), nz + 1.6); tongs.rotation.set(0, -.12, phone ? lerp(-.95, .5, a) : lerp(-.62, .45, a)); tongs.visible = p < .97; tongs.scale.setScalar(phone ? .8 : 1);
    const vis = Math.max(phone ? 105 : 67, (phone ? 52 : 100) / aspect), D = vis / 2 / Math.tan(12 * Math.PI / 180), tilt = phone ? .1 : .16;
    camera.aspect = aspect; camera.position.set((ptr.x || 0) * 5, -Math.sin(tilt) * D + (ptr.y || 0) * 4, Math.cos(tilt) * D); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  } };
}
