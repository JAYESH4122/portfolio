import {
  CanvasTexture, CylinderGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping,
  Object3D, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShadowMaterial, SphereGeometry, SRGBColorSpace, TextureLoader,
  Vector3, VSMShadowMap, WebGLRenderer,
} from "three";
import { createSmoke } from "./air";
import { createBullet, createCasing, createCoin, loadBrass } from "./brass";
import { createFigure } from "./figure";
import { createLetter, measureLetters, shatter } from "./letters";
import { createPistol } from "./pistol";
import { createKeyLight, createStudio, KEY } from "./studio";

const DISTANCE = 1500;
type V3 = [number, number, number];
type Pose = { p?: V3; r?: V3; s?: number; hide?: boolean };
/** Everything a storyboard frame can say. Positions are page pixels from the hero's centre, y up. */
export type Frame = {
  html?: boolean;
  eye?: V3; look?: V3; roll?: number;
  figure?: { z: number; blur: number } | null;
  texts?: boolean;
  letters?: Record<number, Pose>;
  stamp?: Pose;
  pistol?: Pose & { recoil?: number };
  laser?: { to: V3 };
  bullet?: Pose & { spin?: number; smoke?: number };
  casing?: Pose;
  flash?: { p: V3; s: number };
  coins?: Pose[];
  crack?: { t: number; hit: [number, number]; dir: V3; gravity?: number };
  shadow?: { at: V3; spread: number };
  about?: { lift: number; land: number; zoom?: number };
};

export async function createStoryboard(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;
  renderer.setPixelRatio(devicePixelRatio);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  renderer.setSize(width, height, false);
  const origin = canvas.getBoundingClientRect();
  const page = (x: number, y: number): [number, number] => [x - origin.left - width / 2, origin.top + height / 2 - y];

  const scene = new Scene();
  const brass = await loadBrass();
  const warm = createStudio(renderer);
  const neutral = createStudio(renderer, true);
  scene.environment = warm;
  const camera = new PerspectiveCamera((2 * Math.atan(height / 2 / DISTANCE) * 180) / Math.PI, width / height, 4, 9000);
  const light = createKeyLight(1400, 900);
  light.shadow.mapSize.set(4096, 4096);
  light.shadow.radius = 10;
  scene.add(light, light.target);

  // --- Letters
  const heading = document.querySelector<HTMLElement>("#hero-title")!;
  const fontSize = parseFloat(getComputedStyle(heading).fontSize);
  const depth = fontSize * 0.36;
  const wall = depth + fontSize * 0.3;
  const wearMap = brass.casing.roughnessMap!.clone();
  wearMap.repeat.setScalar(1 / (fontSize * 1.6));
  const ink = new MeshStandardMaterial({ color: "#131313", roughness: 0.52, metalness: 0, envMap: neutral, envMapIntensity: 1.5, roughnessMap: wearMap });
  // Soft fill from the front right, so sides in shade still read as solid.
  const fill = new DirectionalLight("#ffffff", 1.5);
  fill.position.set(1, 0.15, 0.55);
  scene.add(fill, fill.target);
  const letters = measureLetters(heading).map((box) => {
    const letter = createLetter(box, fontSize, depth, ink);
    const [x, y] = page(letter.x, letter.y);
    scene.add(letter.mesh);
    return { ...letter, home: new Vector3(x, y, 0) };
  });

  const paper = new Mesh(new PlaneGeometry(9000, 9000), new ShadowMaterial({ color: "#111111", opacity: 0.17 }));
  paper.position.z = -wall;
  paper.receiveShadow = true;
  scene.add(paper);

  // --- Flat hero parts: painted once from what the browser shows.
  const plate = (element: HTMLElement, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, grow = 0) => {
    const box = element.getBoundingClientRect();
    const [w, h] = [element.offsetWidth + grow * 2, element.offsetHeight + grow * 2];
    const c = document.createElement("canvas");
    const scale = 6;
    [c.width, c.height] = [w * scale, h * scale];
    const ctx = c.getContext("2d")!;
    ctx.scale(scale, scale);
    ctx.translate(grow, grow);
    draw(ctx, w - grow * 2, h - grow * 2);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 16;
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true, toneMapped: false, side: 2 }));
    mesh.position.set(...page(box.left + box.width / 2, box.top + box.height / 2), 0);
    scene.add(mesh);
    return mesh;
  };
  const write = (ctx: CanvasRenderingContext2D, element: Element, x: number, y: number, align: CanvasTextAlign = "left") => {
    const style = getComputedStyle(element);
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.letterSpacing = style.letterSpacing;
    ctx.fillStyle = style.color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(element.textContent!.trim().toUpperCase(), x, y);
  };
  const tagline = document.querySelector<HTMLElement>(".tagline")!;
  const role = document.querySelector<HTMLElement>(".role")!;
  const texts = [
    plate(tagline, (c, _w, h) => write(c, tagline, 0, h / 2)),
    plate(role, (c, _w, h) => write(c, role, 0, h / 2)),
  ];
  const stampElement = document.querySelector<HTMLElement>(".hero-stamp")!;
  const wear = await new TextureLoader().loadAsync("/images/stamp-wear.png");
  const em = parseFloat(getComputedStyle(stampElement).fontSize);
  const stamp = plate(stampElement, (c, w, h) => {
    c.fillStyle = "#c4221e";
    c.beginPath();
    c.roundRect(0, 0, w, h, em * 0.28);
    c.fill();
    c.globalCompositeOperation = "destination-in";
    c.drawImage(wear.image as HTMLImageElement, 0, 0, w, h);
    c.globalCompositeOperation = "source-over";
    c.strokeStyle = "rgb(236 231 221 / 0.75)";
    c.strokeRect(em * 0.22, em * 0.22, w - em * 0.44, h - em * 0.44);
    for (const line of stampElement.querySelectorAll<HTMLElement>(".stamp-title > span")) write(c, line, w / 2, line.offsetTop + line.offsetHeight / 2, "center");
    const note = stampElement.querySelector<HTMLElement>(".stamp-note")!;
    write(c, note, w / 2, note.offsetTop + note.offsetHeight / 2 + em * 0.2, "center");
  });
  (stamp.material as MeshBasicMaterial).alphaTest = 0.5;
  stamp.castShadow = true;
  const stampHome = stamp.position.clone().setZ(3);

  // --- The photo, one layer. `z` is how far in front of the letters it stands.
  const image = document.querySelector<HTMLImageElement>(".portrait img")!;
  const figure = await createFigure(image, DISTANCE);
  figure.place(new DOMRect(origin.left, origin.top, width, height));
  figure.mesh.renderOrder = 20;
  scene.add(figure.mesh);
  const shadowElement = document.querySelector<HTMLElement>(".portrait-shadow")!;
  const shadowBox = shadowElement.getBoundingClientRect();
  const castMap = await new TextureLoader().loadAsync("/images/portrait-shadow.png");
  const cast = new Mesh(new PlaneGeometry(shadowBox.width * 1.4, shadowBox.height * 1.396), new MeshBasicMaterial({ map: castMap, transparent: true, opacity: 0.2, toneMapped: false, depthWrite: false }));
  const [sx, sy] = page(shadowBox.left + shadowBox.width * (0.55 - 0.1 * 1.4), shadowBox.top + shadowBox.height * 0.53);
  cast.position.set(sx, sy, -wall * 0.98);
  cast.scale.setScalar((DISTANCE + wall) / DISTANCE);
  scene.add(cast);

  // --- What moves
  const calibre = fontSize * 0.066;
  const mm = calibre / 8.9;
  const gun = createPistol(brass, neutral);
  gun.group.scale.set(-mm, mm, mm); // mirrored: it points left
  const pistol = new Group().add(gun.group);
  const bullet = new Group();
  const body = createBullet(brass);
  body.geometry.translate(0, -1.55, 0);
  body.scale.setScalar(calibre);
  body.castShadow = body.receiveShadow = true;
  const trail = createSmoke(1);
  trail.mesh.scale.set(calibre * 9, calibre * 2.6, 1);
  trail.mesh.position.x = -calibre * 1.45;
  bullet.add(body, trail.mesh);
  const casing = createCasing(brass);
  casing.geometry.translate(0, -1.125, 0);
  casing.scale.setScalar(calibre);
  casing.castShadow = true;
  const red = new MeshBasicMaterial({ color: "#c4221e", toneMapped: false });
  const laser = new Mesh(new CylinderGeometry(0.42, 0.42, 1, 8).translate(0, 0.5, 0), red);
  const dot = new Mesh(new SphereGeometry(calibre * 0.26, 24, 16), red);
  const flashMap = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "rgba(255,250,235,1)");
    r.addColorStop(0.18, "rgba(255,236,196,.9)");
    r.addColorStop(0.45, "rgba(250,196,120,.28)");
    r.addColorStop(1, "rgba(240,170,90,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new CanvasTexture(c);
  })();
  const flash = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: flashMap, transparent: true, depthWrite: false, toneMapped: false }));
  const glow = new PointLight("#ffd9a0", 0, 0, 1);
  const coinModel = createCoin(brass, 0.6);
  const coins = Array.from({ length: 9 }, () => {
    const coin = new Mesh(coinModel.geometry, coinModel.material);
    coin.castShadow = true;
    scene.add(coin);
    return coin;
  });
  scene.add(pistol, bullet, casing, laser, dot, flash, glow);
  const debris = new Group();
  scene.add(debris);

  // --- Second pass in plain page space: what crosses the border and lands as the About headline.
  const front = new Scene();
  front.environment = neutral;
  const rest = camera.clone();
  rest.position.set(0, 0, DISTANCE);
  const frontLight = createKeyLight(1400, 900);
  const frontPaper = paper.clone();
  frontPaper.position.z = -3;
  frontPaper.material = new ShadowMaterial({ color: "#111111", opacity: 0.2 });
  front.add(frontLight, frontPaper);
  const landing = new Group();
  front.add(landing);

  const setPose = (object: Object3D, pose: Pose | undefined | null, base = 1) => {
    object.visible = !!pose && !pose.hide;
    if (!pose) return;
    if (pose.p) object.position.set(...pose.p);
    object.rotation.set(...(pose.r ?? [0, 0, 0]));
    object.scale.setScalar((pose.s ?? 1) * base);
  };
  const rand = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  return {
    info: () => ({
      width, height, depth, wall, calibre, mm,
      letters: letters.map((l, i) => [i, l.home.x, l.home.y, l.width, l.height].map((v) => Math.round(v * 10) / 10)),
      stamp: stampHome.toArray(), figure: page(image.getBoundingClientRect().left, image.getBoundingClientRect().top),
      border: page(0, document.querySelector(".hero-border")!.getBoundingClientRect().top)[1],
    }),
    set(frame: Frame) {
      const hero = document.querySelector<HTMLElement>(".hero")!;
      hero.querySelectorAll<HTMLElement>(".hero-copy, .portrait").forEach((e) => (e.style.visibility = frame.html ? "" : "hidden"));
      const heading2 = document.querySelector<HTMLElement>("#about-title")!;
      const lift = frame.about?.lift ?? 0;
      window.scrollTo({ top: lift, behavior: "instant" });
      heading2.style.color = frame.about ? "transparent" : "";
      canvas.style.zIndex = frame.about ? "4" : "1";
      canvas.style.visibility = frame.html ? "hidden" : "";
      if (frame.html) return;

      camera.position.set(...(frame.eye ?? [0, 0, DISTANCE]));
      camera.up.set(Math.sin(frame.roll ?? 0), Math.cos(frame.roll ?? 0), 0);
      camera.lookAt(...(frame.look ?? [0, 0, 0]));
      const s = frame.shadow ?? { at: [0, 0, 0] as V3, spread: 900 };
      light.target.position.set(...s.at);
      light.position.copy(KEY).multiplyScalar(1400).add(light.target.position);
      Object.assign(light.shadow.camera, { left: -s.spread, right: s.spread, top: s.spread, bottom: -s.spread });
      light.shadow.camera.updateProjectionMatrix();

      letters.forEach((letter, i) => {
        const pose = frame.letters?.[i];
        const p = pose?.p ?? [0, 0, 0];
        setPose(letter.mesh, { ...pose, p: [letter.home.x + p[0], letter.home.y + p[1], p[2]] });
      });
      texts.forEach((text) => (text.visible = frame.texts !== false));
      const sp = frame.stamp?.p ?? [0, 0, 0];
      setPose(stamp, { ...frame.stamp, p: [stampHome.x + sp[0], stampHome.y + sp[1], stampHome.z + sp[2]] });
      stamp.rotateZ((7 * Math.PI) / 180);

      figure.mesh.visible = cast.visible = !!frame.figure;
      figure.stand = frame.figure?.z ?? 0;
      figure.blur = frame.figure?.blur ?? 0;

      setPose(pistol, frame.pistol);
      gun.recoil = frame.pistol?.recoil ?? 0;
      laser.visible = dot.visible = !!frame.laser && !!frame.pistol;
      if (frame.laser && frame.pistol) {
        pistol.updateMatrixWorld();
        const from = pistol.localToWorld(new Vector3(-gun.laserOrigin[0] * mm, gun.laserOrigin[1] * mm, 0));
        const to = new Vector3(...frame.laser.to);
        laser.position.copy(from);
        laser.scale.set(1, from.distanceTo(to), 1);
        laser.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
        dot.position.copy(to);
      }
      setPose(bullet, frame.bullet);
      body.rotation.set(0, frame.bullet?.spin ?? 0, -Math.PI / 2, "ZYX");
      trail.uniforms.opacity.value = frame.bullet?.smoke ?? 0.9;
      trail.uniforms.time.value = 3.7;
      setPose(casing, frame.casing, calibre);
      flash.visible = !!frame.flash;
      glow.intensity = 0;
      if (frame.flash) {
        flash.position.set(...frame.flash.p);
        flash.scale.setScalar(frame.flash.s);
        flash.quaternion.copy(camera.quaternion);
        glow.position.set(...frame.flash.p).z += 12;
        glow.intensity = 260;
      }
      coins.forEach((coin, i) => setPose(coin, frame.coins?.[i], calibre));

      debris.clear();
      if (frame.crack) {
        const { t, hit, dir, gravity = 1 } = frame.crack;
        const P = letters[9];
        P.mesh.visible = false;
        const next = rand(31);
        for (const piece of shatter(P, depth, hit, 46)) {
          const mesh = new Mesh(piece.geometry, ink);
          mesh.castShadow = mesh.receiveShadow = true;
          const far = Math.hypot(piece.x - hit[0], piece.y - hit[1]) / P.height;
          const power = Math.exp(-far * 3.2);
          const q = Math.max(0, t - far * 0.55);
          const [a, b, c] = [next(), next(), next()];
          mesh.position.set(
            P.home.x + piece.x + q * P.height * (dir[0] * power * (0.5 + a) + (piece.x / P.width) * 0.18),
            P.home.y + piece.y + q * P.height * (dir[1] * power + ((piece.y - hit[1]) / P.height) * power * 1.1 + (b - 0.5) * 0.12) - gravity * q * q * P.height * 0.9,
            -depth / 2 + q * P.height * (dir[2] * power * (0.4 + c) + 0.05 * (a - 0.3)),
          );
          mesh.rotation.set((a - 0.5) * 7 * q, (b - 0.5) * 7 * q, (c - 0.5) * 6 * q);
          debris.add(mesh);
        }
      }
      renderer.autoClear = true;
      renderer.setScissorTest(false);
      renderer.clear();
      if (lift) {
        // The hero ends at its black border; only the pieces cross it.
        const edge = document.querySelector(".hero-border")!.getBoundingClientRect().top - origin.top;
        renderer.setScissor(0, height - edge, width, edge);
        renderer.setScissorTest(true);
      }
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.setScissorTest(false);

      if (frame.about) {
        landing.clear();
        const size = parseFloat(getComputedStyle(heading2).fontSize);
        const next = rand(913);
        const boxes = measureLetters(heading2);
        boxes.forEach((box, i) => {
          const letter = createLetter(box, size, size * (0.03 + 0.12 * Math.min(1, frame.about!.land < i / boxes.length + 0.2 ? 1 : 0)), ink);
          const [x, y] = page(letter.x, letter.y);
          const wait = i / boxes.length;
          const q = Math.min(1, Math.max(0, 1 - (frame.about!.land * 1.45 - wait) / 0.45));
          const [a, b, c] = [next(), next(), next()];
          letter.mesh.position.set(x + q * (a - 0.35) * width * 0.16, y + q ** 1.3 * height * (0.22 + 0.5 * b), q * (30 + 90 * c));
          letter.mesh.rotation.set((a - 0.5) * 5 * q, (b - 0.5) * 5 * q, (c - 0.5) * 5 * q);
          landing.add(letter.mesh);
        });
        // Pieces of the broken letter on their way down, around the border.
        const zoom = frame.about.zoom ?? 1.8;
        const start = new Vector3(letters[9].home.x, letters[9].home.y, 0).project(camera);
        shatter(letters[9], depth, frame.crack?.hit ?? [0, 0], 46).forEach((piece, i) => {
          if (i % 2) return;
          const mesh = new Mesh(piece.geometry, ink);
          const [a, b, c] = [next(), next(), next()];
          const drop = 0.1 + 0.62 * b;
          mesh.position.set((start.x * width) / 2 + (piece.x * zoom) + (a - 0.3) * width * 0.2 * (0.4 + drop), origin.top + height / 2 - document.querySelector(".hero-border")!.getBoundingClientRect().top + (0.42 - drop) * height * 0.62, 20 + 80 * c);
          mesh.rotation.set(a * 6, b * 6, c * 6);
          mesh.scale.setScalar(zoom * 0.62);
          mesh.castShadow = mesh.receiveShadow = true;
          landing.add(mesh);
        });
        renderer.clearDepth();
        renderer.render(front, rest);
      }
    },
    dispose: () => renderer.dispose(),
  };
}
