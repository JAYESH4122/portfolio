import {
  DirectionalLight, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, ShadowMaterial, SphereGeometry, Texture,
  TextureLoader, Vector3, type WebGLRenderer,
} from "three";
import type { StoryMode } from "@/config/site";
import { TIME, type createHeroStory } from "@/story/hero-story";
import { EXTRA } from "@/story/pace";
import { moveAnchors } from "@/story/anchors";
import { contentScroll, createPagePath, type PagePath } from "@/story/page-path";
import { createSmoke } from "./air";
import { createBreak, LOOSE } from "./break";
import { createBullet, createCoin, loadBrass } from "./brass";
import { createFigure } from "./figure";
import { createFlightPath, LINE } from "./flight-path";
import { createGun, createLaser } from "./gun";
import { createHeadline } from "./headline";
import { createInk } from "./ink";
import { createLetter, measureLetters, type Letter } from "./letters";
import { ramp, settle, type V3 } from "./motion";
import { createPageFlight } from "./page-flight";
import { paintStamp, paintText } from "./paint";
import type { View } from "./stage";
import { createKeyLight, createStudio, KEY } from "./studio";
import { WindowCamera } from "./window-camera";

const { damp, lerp } = MathUtils;
/** Letter size, in CSS pixels, that the path units were set for. */
const DESIGN_SIZE = 173.9;
/** The three O's of PORTFOLIO, counted from the J of JAYESH, and when each opens. */
const FIRST_P = 9;
const LAST_O = 17;
const RINGS: { letter: number; open: readonly [number, number] }[] = [
  { letter: LAST_O, open: [0.24, 0.284] },
  { letter: 14, open: [0.425, 0.49] },
  { letter: 10, open: [0.545, 0.62] },
];
const CLOSE = [0.8, 0.9] as const;
const RED = "#c4221e";

/** What another opening may move. It is asked before the shot; after its hand-off nothing of it is left. */
export type IntroKit = {
  hero: HTMLElement;
  photo: HTMLImageElement;
  scene: Scene;
  paper: Mesh<PlaneGeometry, ShadowMaterial>;
  cast: Mesh<PlaneGeometry, MeshBasicMaterial>;
  figure: Awaited<ReturnType<typeof createFigure>>;
  gun: ReturnType<typeof createGun> | null;
  laser: ReturnType<typeof createLaser>;
  flyer: Group;
  /** The bullet; in clean mode the red dot. */
  body: Mesh;
  mode: StoryMode;
};
export type IntroSet = {
  phone: boolean; width: number; height: number; box: DOMRect; distance: number; unit: number; depth: number; calibre: number;
  letters: Letter[]; dotInk: ReturnType<typeof createInk>; texts: Mesh<PlaneGeometry, MeshBasicMaterial>[]; stamp: ReturnType<typeof paintStamp>; path: ReturnType<typeof createFlightPath>;
  /** Height of the photo and of the black border, in page pixels. */
  photoHeight: number; border: number;
};
export type Intro = {
  /** After everything has been measured. */
  place(set: IntroSet): void;
  choose(t: number): void;
  solid(t: number): number | null;
  camera(t: number, approved: number[]): number[];
  /** How far the last O has turned, 0 to 1. */
  door?(t: number): number | null;
  /** How much of the breathing and of the pointer's pull is left, 0 to 1. */
  calm?(t: number): number;
  update(now: { t: number; time: number; kick: number; view: WindowCamera; line: { y: number; z: number }; face: number }): void;
  /** Drawn on top of the finished hero picture. */
  after?(renderer: WebGLRenderer, view: WindowCamera, t: number): void;
  dispose(): void;
};

const image = (url: string) => new TextureLoader().loadAsync(url);

/**
 * One continuous shot through the headline. At story time 0 the page looks
 * exactly like the HTML; from there only the camera, the letters and the bullet move.
 */
export async function createHeroView(
  hero: HTMLElement,
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  story: ReturnType<typeof createHeroStory>,
  mode: StoryMode,
  createIntro?: (kit: IntroKit) => Intro,
): Promise<View> {
  const { state } = story;
  const find = <T extends HTMLElement>(selector: string, root: ParentNode = hero) => root.querySelector<T>(selector)!;
  const title = find("h1");
  const photo = find<HTMLImageElement>(".portrait img");
  const about = find("#about-title", document);
  const [brass, wear, shadowMap, figure] = await Promise.all([
    loadBrass(),
    image("/images/stamp-wear.png"),
    image("/images/portrait-shadow.png"),
    createFigure(photo, 1500),
    document.fonts.ready,
  ]);
  const warm = createStudio(renderer);
  const neutral = createStudio(renderer, true);

  const scene = new Scene();
  scene.environment = warm;
  const camera = new WindowCamera();
  const pageCamera = new WindowCamera();

  // Things that stay the same at every size.
  const key = createKeyLight(1400, 900);
  key.shadow.radius = 10;
  const fill = new DirectionalLight("#ffffff", 1.5);
  fill.position.set(1, 0.15, 0.55);
  const paper = new Mesh(new PlaneGeometry(9000, 9000), new ShadowMaterial({ color: "#111111" }));
  paper.receiveShadow = true;
  paper.renderOrder = -4;
  const cast = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, toneMapped: false }));
  cast.renderOrder = -3;
  figure.mesh.renderOrder = 20;
  const laser = createLaser();
  const gun = mode === "shot" ? createGun(brass, neutral) : null;
  const flyer = new Group();
  const body = gun ? createBullet(brass) : new Mesh(new SphereGeometry(0.62, 48, 32), laser.red);
  if (gun) {
    body.geometry.translate(0, -1.55, 0);
    body.castShadow = body.receiveShadow = true;
  }
  const trail = createSmoke(1);
  trail.mesh.scale.set(9, 2.6, 1);
  trail.mesh.position.x = -1.45;
  flyer.add(body, ...(gun ? [trail.mesh] : []));
  flyer.traverse((part) => part.layers.enable(LOOSE));
  [key, fill].forEach((light) => light.layers.enable(LOOSE));
  scene.add(key, key.target, fill, paper, cast, figure.mesh, laser.group, flyer);
  if (gun) scene.add(gun.group);
  const coin = createCoin(brass, 0.6);
  const flightScene = createPageFlight(body as Mesh<never, MeshBasicMaterial>, !!gun, warm);

  /** Everything that is measured from the page, rebuilt when its size changes. */
  const build = () => {
    const phone = window.innerWidth < 900;
    const { width, height } = canvas.getBoundingClientRect();
    const box = hero.getBoundingClientRect();
    const page = (left: number, top: number): [number, number] => [left - box.left - width / 2, height / 2 - (top - box.top)];
    const distance = (1500 * height) / (phone ? 788 : 820);
    camera.setSize(width, height, distance);
    pageCamera.setSize(width, height, distance);

    const fontSize = parseFloat(getComputedStyle(title).fontSize);
    const unit = fontSize / DESIGN_SIZE;
    const depth = 62.6 * unit;
    const wall = 115 * unit;
    const ink = createInk(neutral, brass.casing.roughnessMap!, fontSize);
    // The full stop in the name is the only red letter.
    const dotInk = ink.clone(0.9, 0.6, "#b2241f", RED);
    const letters: Letter[] = measureLetters(title).map((item) => {
      const letter = createLetter(item, fontSize, depth, (item.char === "." ? dotInk : ink).material);
      const [x, y] = page(letter.x, letter.y);
      return { ...letter, x, y };
    });
    const texts = [".label", ".tagline", ".role"].map((selector) => paintText(renderer, find(selector), page));
    const stamp = paintStamp(renderer, find(".hero-stamp"), wear.image as HTMLImageElement, page);
    // Flat pieces catch the lamp like mirrors, so they are rougher than the letters.
    const pieceInk = ink.clone(0.75, 0.95);
    pieceInk.solid = 1;
    const broken = createBreak(letters[FIRST_P], depth, pieceInk.material, coin, unit, phone ? 44 : 60);
    const group = new Group().add(...letters.map(({ mesh }) => mesh), ...texts, stamp.group, broken.group);
    scene.add(group);

    paper.position.z = -wall;
    figure.distance = distance;
    const photoHeight = figure.place(new DOMRect(box.left, box.top, width, height));
    const shade = find(".portrait-shadow").getBoundingClientRect();
    // The same box as .portrait-shadow::before in globals.css.
    const [sx, sy] = page(shade.left + shade.width * (0.55 - 0.14), shade.top + shade.height * 0.53);
    const further = (distance + wall) / distance;
    cast.scale.set(shade.width * 1.4 * further, shade.height * 1.396 * further, 1);
    cast.position.set(sx * further, sy * further, -wall + 1);

    const anchor = letters[LAST_O];
    const path = createFlightPath({ phone, anchor: [anchor.x, anchor.y], unit, distance, aspect: width / height });
    const calibre = 11.48 * unit;
    gun?.group.scale.setScalar(calibre / 8.9);
    body.scale.setScalar(1);
    flyer.scale.setScalar(calibre);
    key.shadow.mapSize.setScalar(phone ? 1536 : 2048);

    const headline = createHeadline(about, ink, neutral, distance);
    const last = about.lastElementChild!.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(about.children[0]);
    const right = range.getBoundingClientRect().right;
    return {
      phone, width, height, box, distance, unit, depth, ink, dotInk, letters, texts, stamp, broken, path, calibre, headline, photoHeight,
      heroHeight: box.height,
      border: find(".hero-border").offsetHeight,
      /** Where the bullet passes the finished headline, in document pixels. */
      beside: [phone ? width - 26 : right + 46 * unit, (about.getBoundingClientRect().top + last.bottom) / 2 + contentScroll()] as [number, number],
      bulletLength: phone ? 44 : 64,
      dispose() {
        scene.remove(group);
        letters.forEach(({ mesh }) => mesh.geometry.dispose());
        const flat = [...texts, ...(stamp.group.children as Mesh<PlaneGeometry, MeshBasicMaterial>[])];
        flat.forEach(({ geometry, material }) => {
          geometry.dispose();
          material.map?.dispose();
          material.dispose();
        });
        broken.dispose();
        headline.dispose();
        ink.material.dispose();
        dotInk.material.dispose();
        pieceInk.material.dispose();
        ink.disposeMap();
      },
    };
  };
  let set = build();
  const intro = createIntro?.({ hero, photo, scene, paper, cast, figure, gun, laser, flyer, body, mode });
  intro?.place(set);
  await renderer.compileAsync(scene, camera);
  await renderer.compileAsync(set.headline.scene, pageCamera);

  // --- The rest of the page: measured again whenever it changes its height.
  const track = hero.parentElement!;
  const main = hero.closest("main")!;
  const hold = find(".hold", main);
  let page: PagePath | null = null;
  let restoreAnchors = () => {};
  let stale = true;
  let arrived = false;
  const observer = new ResizeObserver(() => (stale = true));
  observer.observe(main);
  const measurePage = () => {
    stale = false;
    page?.clear();
    restoreAnchors();
    restoreAnchors = () => {};
    page = null;
    if (!state.playing) return;
    const pin = parseFloat(getComputedStyle(track).getPropertyValue("--pin"));
    page = createPagePath(set.beside, (track.offsetHeight - hero.offsetHeight) / pin, set.bulletLength * (gun ? 1 : 0.4), EXTRA);
    if (page.anchors.about > 0) restoreAnchors = moveAnchors(hold, page.anchors);
    if (arrived) story.refresh();
    // A link from another page has jumped before the markers were in place.
    else if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    arrived = true;
  };

  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = 1 - (event.clientY / window.innerHeight) * 2;
  };
  const leave = () => {
    pointer.x = pointer.y = 0;
  };
  window.addEventListener("pointermove", move, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);

  let before = 0;
  let since = 100;
  let sinceHit = 100;
  let size = "";
  let last = "";
  /** Everything a frame of the page part depends on. */
  const moment = () => `${window.scrollY} ${state.scroll.toFixed(2)} ${state.now}`;
  const point = new Vector3();
  const from = new Vector3();
  const target = new Vector3();

  return {
    element: canvas,
    resize({ width, height }) {
      const next = `${width}x${height}x${hero.offsetHeight}`;
      if (next === size) return;
      if (size) {
        set.dispose();
        set = build();
        intro?.place(set);
        stale = true;
      }
      size = next;
    },
    render(_renderer, time, delta) {
      const t = state.now;
      if (stale) measurePage();
      // The canvas stays put when the hero is let go, so its picture is lifted along with it.
      const top = canvas.getBoundingClientRect().top;
      const lift = Math.max(0, top - hero.getBoundingClientRect().top);
      const onPage = (left: number, y: number): [number, number] => [left - set.box.left - set.width / 2, set.height / 2 - (y - top)];

      // --- The page after the hero: dividers, lists, cards and the full stop follow the bullet.
      const along = page ? page.distance(state.scroll) : 0;
      page?.update(along);
      const drawFlight = () => {
        if (!page || t < TIME.page) return;
        const moved = contentScroll();
        flightScene.update(page, along, set.bulletLength, (x, y) => onPage(x, y - moved), set.distance);
        renderer.setScissor(0, 0, set.width, set.height);
        renderer.clearDepth();
        renderer.shadowMap.autoUpdate = true;
        renderer.render(flightScene.scene, pageCamera);
      };
      last = moment();
      if (t >= TIME.end && lift >= set.heroHeight) {
        set.headline.show();
        drawFlight();
        return;
      }
      const { path, unit, depth, letters, stamp, broken, headline, calibre, width, height, distance } = set;
      const wy = path.y;
      const line = { y: wy(LINE.y), z: LINE.z * unit };

      // One flash per pass, forwards only, and never when a link jumps straight past it.
      const passed = (cue: number) => before < cue && t >= cue && t - before < 0.06;
      since = passed(TIME.shot) ? 0 : since + delta;
      sinceHit = passed(TIME.hit) ? 0 : sinceHit + delta;
      before = t;

      // Until the first scroll the headline is the real text; the letters then start as its exact copy.
      const act = t > 0.004 ? "3d" : "page";
      if (hero.dataset.act !== act) hero.dataset.act = act;
      intro?.choose(t);
      const solid = intro?.solid(t) ?? ramp(t, ...TIME.solid);

      // --- Camera: the path, plus slow breathing and the pointer.
      eased.x = damp(eased.x, pointer.x, 2.6, delta);
      eased.y = damp(eased.y, pointer.y, 2.6, delta);
      const hold = ramp(t, 0.27, 0.3) * (1 - ramp(t, 0.4, 0.46));
      const life = lerp(1, 0.4, ramp(t, 0.04, 0.2)) * (1 - hold) * (intro?.calm?.(t) ?? 1);
      const wake = Math.min(time / 3, 1) * life;
      const breath = Math.sin(time * 0.8) * wake;
      const sway = Math.sin(time * 0.37) * wake;
      const kick = gun ? gun.update(t, since, time) : 0;
      const jolt = Math.exp(-sinceHit * 8) * Math.sin(sinceHit * 18);
      const pose = intro ? intro.camera(t, path.camera(t)) : path.camera(t);
      camera.look(
        eased.x * 90 * life + sway * 26 + kick * 20,
        eased.y * 42 * life + breath * 16 - kick * 12 + jolt * 8,
        pose.slice(0, 3) as V3,
        pose.slice(3, 6) as V3,
        pose[6] + jolt * 0.006,
        lift,
      );

      // --- The photo walks out of the frame before the pistol comes in.
      figure.mesh.visible = t < TIME.photoGone;
      figure.stand = path.stand(t);
      figure.relief = set.photoHeight * 0.2 * (1 + breath * 0.08);
      figure.blur = 0.009 * ramp(t, 0.09, 0.21);
      cast.material.opacity = 0.2 * (1 - ramp(t, 0.1, 0.19));
      cast.visible = t < 0.19;

      // --- Letters: thickness, the three doors, and a tremble as the bullet goes by.
      set.ink.solid = set.dotInk.solid = solid;
      paper.material.opacity = 0.17 * solid;
      const flight = path.bullet(t);
      letters.forEach((letter, i) => {
        const near = i >= FIRST_P && t > TIME.shot ? Math.exp(-(((flight - letter.x) / (62 * unit)) ** 2)) : 0;
        const shake = near * Math.sin(t * 900 + i) * 0.011 * (1 - ramp(t, 0.72, 0.78));
        const ring = RINGS.find((item) => item.letter === i);
        const own = i === LAST_O ? intro?.door?.(t) : null;
        const open = ring ? (own ?? ramp(t, ...ring.open)) * (1 - ramp(t, ...CLOSE)) : 0;
        letter.mesh.position.set(letter.x + (depth / 2) * open, letter.y, line.z * open + near * 1.5 * unit);
        letter.mesh.rotation.set(shake, (Math.PI / 2) * open + shake * 1.6, shake * 0.7);
        letter.mesh.scale.z = Math.max(solid, 0.0001);
      });

      // --- The stamp is clipped by the bullet and turns round once.
      const turn = settle(t, 0.381, 0.47);
      stamp.group.position.set(stamp.x + 5 * unit * Math.sin(Math.PI * turn), stamp.y + 9 * unit * Math.sin(Math.PI * turn), 0.5 + solid * 3 * unit + stamp.width * 0.16 * Math.sin(Math.PI * turn));
      stamp.group.rotation.set(0, -Math.PI * 2 * turn, (7 * Math.PI) / 180);

      // --- Pistol and laser.
      const enter = ramp(t, ...TIME.enter);
      const muzzle = path.muzzle + (1 - enter) * 460 * unit;
      const face = letters[LAST_O].mesh.position.x + 0.5 * unit;
      target.set(face, line.y - 10 * unit, line.z + 17 * unit);
      const reach = Math.min(1, Math.max(0, (t - TIME.laser[0]) / (TIME.laser[1] - TIME.laser[0])));
      // In the hold everything stops; only the laser is never quite still.
      target.y += (Math.sin(time * 1.7) * 2.2 + Math.sin(time * 4.1) * 0.7) * unit;
      target.z += Math.sin(time * 1.13) * 1.2 * unit;
      if (gun) {
        gun.group.visible = enter > 0 && t < 0.6;
        gun.group.position.set(muzzle, line.y, line.z);
        from.copy(gun.laserFrom).multiplyScalar(gun.group.scale.x).add(gun.group.position);
      } else from.set(muzzle, line.y, line.z);
      laser.update(from, target, t < TIME.shot ? reach : 0, unit);

      // --- Bullet: straight through the rings, then down with the pieces.
      flyer.visible = (gun ? t > TIME.shot : enter > 0) && t < TIME.page;
      point.set(gun || t > TIME.shot ? flight : muzzle, line.y, line.z);
      const drop = ramp(t, 0.765, 0.9);
      if (drop > 0) {
        // A place on screen, turned into a point in front of the moving camera.
        const [bx, by] = onPage(set.beside[0], set.beside[1] - window.scrollY);
        const far = (distance * calibre * 3.1) / set.bulletLength;
        target.set(bx / (width / 2), by / (height / 2), 0.5).unproject(camera).sub(camera.position).normalize();
        const straight = point.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(target);
        target.multiplyScalar(far / straight).add(camera.position);
        point.set(flight, line.y, line.z).lerp(target, drop);
      }
      flyer.position.copy(point);
      flyer.rotation.set(0, 0, Math.PI + (Math.PI / 2) * ramp(t, 0.765, 0.865));
      if (gun) body.rotation.set(0, flight / (24 * unit) + t * 30, -Math.PI / 2, "ZYX");
      trail.uniforms.opacity.value = 0.9 * ramp(t, 0.4, 0.45);
      trail.uniforms.time.value = time * 0.6 + t * 20;

      // --- The first P breaks; its pieces become the About headline.
      broken.update(t, (i) => headline.progress(i, t));
      if (broken.group.visible) letters[FIRST_P].mesh.visible = false;
      set.texts.forEach((text) => (text.visible = act === "3d"));
      letters.forEach((letter, i) => (letter.mesh.visible = act === "3d" && (i !== FIRST_P || !broken.group.visible)));
      stamp.group.visible = act === "3d";

      intro?.update({ t, time, kick, view: camera, line, face });

      // --- Shadows are drawn where the camera looks, as sharp as its distance allows.
      const focus = camera.position.distanceTo(target.set(pose[3], pose[4], pose[5]));
      const spread = Math.max(150 * unit, focus * 0.72 * Math.max(1, width / height / 1.75));
      key.target.position.copy(target);
      key.position.copy(KEY).multiplyScalar(distance).add(target);
      const lens = key.shadow.camera;
      lens.left = lens.bottom = -spread;
      lens.right = lens.top = spread;
      lens.near = distance * 0.3;
      lens.far = distance * 2;
      lens.updateProjectionMatrix();

      // --- First the hero, which ends at its black border ...
      const edge = Math.max(0, Math.round(set.heroHeight - set.border - lift));
      renderer.setViewport(0, 0, width, height);
      renderer.shadowMap.autoUpdate = t > 0.004;
      if (edge > 0) {
        renderer.setScissor(0, height - edge, width, edge);
        renderer.render(scene, camera);
        intro?.after?.(renderer, camera, t);
      }
      // ... then what falls past it ...
      const past = Math.min(height - edge, height * ramp(t, 0.735, 0.84));
      if (past >= 1) {
        renderer.setScissor(0, height - edge - past, width, past);
        renderer.shadowMap.autoUpdate = false;
        camera.layers.set(LOOSE);
        renderer.render(scene, camera);
        camera.layers.set(0);
      }
      // ... and then the headline it turns into.
      headline.update(t, onPage, (i) => {
        broken.where(i, point).project(camera);
        return [(point.x * width) / 2, (point.y * height) / 2];
      });
      if (headline.active(t)) {
        renderer.shadowMap.autoUpdate = true;
        renderer.setScissor(0, 0, width, height);
        renderer.clearDepth();
        renderer.render(headline.scene, pageCamera);
      }
      drawFlight();
    },
    still: () => !stale && state.now >= TIME.end && moment() === last,
    dispose() {
      observer.disconnect();
      page?.clear();
      restoreAnchors();
      flightScene.dispose();
      delete hero.dataset.act;
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      set.dispose();
      intro?.dispose();
      figure.dispose();
      gun?.dispose();
      laser.dispose();
      [body.geometry, coin.geometry, trail.mesh.geometry, trail.mesh.material, paper.geometry, paper.material, cast.geometry, cast.material].forEach((item) => item.dispose());
      [brass.bullet, brass.casing, brass.coin, warm, neutral, shadowMap, wear as Texture, key].forEach((item) => item.dispose());
    },
  };
}
