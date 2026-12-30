import {
  DirectionalLight, Group, MathUtils, Mesh, PlaneGeometry, Scene, ShadowMaterial, SphereGeometry, Vector3, type MeshBasicMaterial, type MeshStandardMaterial, type WebGLRenderer,
} from "three";
import type { StoryMode } from "@/config/site";
import { moveAnchors } from "@/story/anchors";
import { TIME, type createHeroStory } from "@/story/hero-story";
import { entranceDone } from "@/story/loader";
import { contentScroll, createPagePath, flightScroll, type PagePath } from "@/story/page-path";
import { createSmoke } from "@/three/air";
import { createBullet, dipTip, loadBrass } from "@/three/brass";
import { createGun, createLaser } from "@/three/gun";
import { createHeadline } from "@/three/headline";
import { createInk } from "@/three/ink";
import { createLetter, measureLetters, type Letter } from "@/three/letters";
import { createLogos } from "@/three/logos";
import { curve, ramp, type V3 } from "@/three/motion";
import { createPageFlight } from "@/three/page-flight";
import { paintText } from "@/three/paint";
import type { View } from "@/three/stage";
import { createKeyLight, createStudio, KEY } from "@/three/studio";
import { WindowCamera } from "@/three/window-camera";
import { createAssembly } from "./assembly";
import { createBreak, LOOSE } from "./break";
import { createCamera } from "./camera";
import { createField } from "./field";
import { loadFrames, PHOTO } from "./frames";
import { createPerson, PERSON } from "./person";
import { createPierce } from "./pierce";
import { createRedDot } from "./red-dot";
import { createRipple } from "./ripple";
import { createPose } from "./timing";

const { clamp, damp, lerp } = MathUtils;
/** Letter size, in CSS pixels, that the letters' depth was set for. */
const DESIGN_SIZE = 173.9;
/** Counted from the first J. */
const FULL_STOP = 6;
const RED = "#c4221e";
/** How dark shadows are. globals.css has the same number for the still hero. */
const SHADE = 0.17;
/** Where the photos end: this line stays under the edge of the hero. */
const JACKET_ENDS = 925;
/** How far his hand reaches to the left in any photo, and the top of his cap. */
const REACH = { left: -132, top: -38 };
/** On wide screens he comes a little closer while he turns. On phones he stays exactly where he is. */
const CLOSER = 1.05;
/** On a phone he also steps down while the camera leaves him, in screens. */
const SINK = 0.3;
/**
 * Moments that together show every part once. They are drawn out of sight while the page is at
 * rest, so no part costs a long frame when it first appears.
 */
const PREPARE = [0.3, 0.45, 0.72, 0.95, 1.18, 1.34, TIME.shot, TIME.shot + 0.05, 1.75, TIME.pin - 0.04, 2.15, 2.45, 2.8];
/** In millimetres from the muzzle: where the dot lands in the open chamber, and the edge of the slide that pushes it in. */
const CHAMBER = { x: 128, y: 8.4 };
const BREECH = 109;
const DOT = 9.6;

/**
 * One continuous shot. At story time 0 the canvas shows exactly what the HTML
 * shows; from there everything is worked out from the scroll position.
 */
export async function createHeroView(
  hero: HTMLElement,
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  story: ReturnType<typeof createHeroStory>,
  mode: StoryMode,
  /** Told how much of the building is done, 0 to 1. */
  report: (share: number) => void = () => {},
): Promise<View> {
  const { state } = story;
  const find = <T extends HTMLElement>(selector: string, root: ParentNode = hero) => root.querySelector<T>(selector)!;
  const title = find("h1");
  const photo = find<HTMLImageElement>(".portrait img");
  const about = find("#about-title", document);
  const { set: photos, ...frames } = loadFrames(window.innerWidth < 900 ? "phone" : "desktop");
  const pose = createPose(photos);
  // Asked for at once, next to everything else the scene needs, so they are here before the first scroll.
  const paper = new Mesh(new PlaneGeometry(9000, 9000), new ShadowMaterial({ color: "#111111", depthWrite: false }));
  const [brass, person] = await Promise.all([
    loadBrass(),
    createPerson(photo, { set: photos, ...frames }, paper.material),
    document.fonts.ready,
    // Nothing is measured while the entrance is still playing. Behind the loading line it has not begun.
    entranceDone(hero),
  ]);
  /** Between the big pieces of work the browser gets to draw, so nothing on the page stands still for long. */
  const next = (share: number) => {
    report(share);
    return new Promise((resolve) => setTimeout(resolve));
  };
  await next(0.35);
  const warm = createStudio(renderer);
  await next(0.45);
  const neutral = createStudio(renderer, true);
  await next(0.55);

  const scene = new Scene();
  scene.environment = warm;
  const camera = new WindowCamera();
  const pageCamera = new WindowCamera();

  // Things that stay the same at every size.
  const key = createKeyLight(1400, 900);
  key.shadow.radius = 10;
  key.shadow.blurSamples = 12;
  const fill = new DirectionalLight("#ffffff", 1.5);
  fill.position.set(1, 0.15, 0.55);
  paper.receiveShadow = true;
  paper.renderOrder = -4;
  const field = createField(RED);
  const laser = createLaser();
  const gun = mode === "shot" ? createGun(brass, neutral) : null;
  const assembly = gun && createAssembly(gun, window.innerWidth < 900);
  const dot = createRedDot(laser.red);
  const ripple = createRipple();
  const flyer = new Group();
  const body = gun ? createBullet(brass) : new Mesh(new SphereGeometry(0.62, 48, 32), laser.red);
  if (gun) {
    body.geometry.translate(0, -1.55, 0);
    body.castShadow = body.receiveShadow = true;
    dipTip(body.geometry, (body.material as MeshStandardMaterial).color);
  }
  const trail = createSmoke(1);
  trail.mesh.scale.set(9, 2.6, 1);
  trail.mesh.position.x = -1.45;
  flyer.add(body, ...(gun ? [trail.mesh] : []));
  flyer.traverse((part) => part.layers.enable(LOOSE));
  [key, fill].forEach((light) => light.layers.enable(LOOSE));
  scene.add(key, key.target, fill, paper, field.mesh, person.mesh, laser.group, flyer, dot.mesh);
  if (gun && assembly) scene.add(gun.group, assembly.group);
  const flightScene = createPageFlight(body as Mesh<never, MeshBasicMaterial>, !!gun, warm);
  const logos = createLogos(neutral, brass.casing.roughnessMap!);
  await logos.build(document.querySelectorAll<SVGElement>(".skill-logo"));

  /** Everything that is measured from the page, rebuilt when its size changes. */
  const build = () => {
    const phone = window.innerWidth < 900;
    const { width, height } = canvas.getBoundingClientRect();
    const box = hero.getBoundingClientRect();
    const page = (left: number, top: number): [number, number] => [left - box.left - width / 2, height / 2 - (top - box.top)];
    const distance = (1500 * height) / (phone ? 788 : 820);
    camera.setSize(width, height, distance);
    pageCamera.setSize(width, height, distance);

    // --- The name.
    const fontSize = parseFloat(getComputedStyle(title).fontSize);
    const unit = fontSize / DESIGN_SIZE;
    const depth = 62.6 * unit;
    const ink = createInk(neutral, brass.casing.roughnessMap!, fontSize);
    const dotInk = ink.clone(0.9, 0.6, "#b2241f", RED);
    const letters: Letter[] = measureLetters(title).map((item) => {
      const letter = createLetter(item, fontSize, depth, (item.char === "." ? dotInk : ink).material);
      const [x, y] = page(letter.x, letter.y);
      return { ...letter, x, y };
    });
    const black = letters.filter((_, i) => i !== FULL_STOP);
    const words = {
      left: Math.min(...black.map((l) => l.x - l.width / 2)),
      right: Math.max(...black.map((l) => l.x + l.width / 2)),
      top: Math.max(...black.map((l) => l.y + l.height / 2)),
      bottom: Math.min(...black.map((l) => l.y - l.height / 2)),
    };
    const tall = words.top - words.bottom;
    const role = paintText(renderer, find(".role"), page);

    // --- Him. Browsers snap images to whole device pixels, so do the same to stay aligned.
    const snap = (value: number) => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;
    const rect = photo.getBoundingClientRect();
    const [x, y] = page(snap(rect.left), snap(rect.top));
    const rest = { x, y, size: (snap(rect.bottom) - snap(rect.top)) / PHOTO.height };
    const wall = 0.11 * PHOTO.height * rest.size;
    const size = rest.size * CLOSER;
    // Far enough to the right that the raised hand stays clear of the name.
    const clear = words.right + 0.03 * width;
    const turned = phone ? rest : {
      size,
      x: Math.max(rest.x - 0.02 * PHOTO.width * size, clear - REACH.left * size),
      y: height / 2 - box.height + JACKET_ENDS * size,
    };

    // --- The red field and the full stop it becomes.
    const area = find(".hero-field").getBoundingClientRect();
    const [left, top] = page(area.left, area.top);
    const stop = letters[FULL_STOP];
    const over = 0.12 * width;
    field.place(
      // Past the edges of the screen, so none of them shows when the camera moves.
      { left: phone ? left - over : left, top: phone ? top : top + over, right: left + area.width + over, bottom: top - area.height - over },
      { left: stop.x - stop.width / 2, right: stop.x + stop.width / 2, top: stop.y + stop.height / 2, bottom: stop.y - stop.height / 2 },
      wall + 0.5, distance, phone,
    );

    // --- The bullet's line: high in the letters, where it comes out between their strokes.
    const mm = (tall / 205) * (phone ? 1.24 : 1.12);
    const calibre = 8.9 * mm;
    const line = { y: words.bottom + 0.7 * tall, z: 0.22 * calibre };
    const first = letters[0];
    const hit = first.x + first.width / 2;
    const fire = words.right + tall * (phone ? 0.24 : 0.34);
    const flight = curve([
      [TIME.shot, fire - 2 * mm], [TIME.shot + 0.05, lerp(fire, words.right, 0.7)], [TIME.hit, hit], [TIME.pin, hit - 0.8 * tall], [TIME.pin + 0.2, hit - 1.5 * tall],
    ]);
    const bullet = (t: number) => flight(t)[0];
    const path = createCamera({
      phone, width, height, hero: box.height, distance, words, mm, line, bullet,
      person: { left: turned.x + REACH.left * turned.size, top: turned.y - REACH.top * turned.size - (phone ? SINK * box.height : 0) },
    });
    const pieceInk = ink.clone(0.75, 0.95);
    pieceInk.solid = 1;
    const pierce = createPierce(letters.filter((_, i) => i > 0 && i !== FULL_STOP), line.y, line.z, calibre, pieceInk.material);
    const broken = createBreak(first, depth, pieceInk.material, line.y, phone ? 34 : 46);
    const group = new Group().add(...letters.map(({ mesh }) => mesh), role, pierce.group, broken.group);
    scene.add(group);

    const muzzle = {
      build: new Vector3(path.spot.x, path.spot.y, line.z),
      fire: new Vector3(path.fire.x, path.fire.y, line.z),
    };
    assembly?.place(letters, muzzle.build, mm, -depth, words);
    dot.mesh.material = dotInk.material;
    paper.position.z = -wall;
    gun?.group.scale.setScalar(mm);
    flyer.scale.setScalar(calibre);

    // --- What casts shadows before the hit: the name, and the pistol in both its places. The map is just fine enough for that.
    const [low, far] = [Math.min(path.spot.y, path.fire.y) - 130 * mm, path.fire.x + 190 * mm];
    const reach = { x: (words.left + far) / 2, y: (words.top + low) / 2, spread: Math.max(far - words.left, words.top - low) * 0.56 };
    const map = reach.spread > 420 ? 1024 : 512;
    if (key.shadow.mapSize.x !== map) {
      key.shadow.mapSize.setScalar(map);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }

    // --- The ripple: from his fingers over the name. The letters answer from right to left.
    const fingers = new Vector3(turned.x + photos.fingers.x * turned.size, turned.y - photos.fingers.y * turned.size, 0);
    const middle = new Vector3((words.left + words.right) / 2, (words.top + words.bottom) / 2, 0);
    ripple.place(fingers, middle, 0.16 * tall);
    const range = Math.max(...letters.map((l) => Math.hypot(l.x - fingers.x, l.y - fingers.y))) + 0.4 * tall;
    const [begin, end] = TIME.ripple;
    const answers = letters.map((l) => {
      const share = phone ? 0.3 + (0.6 * (words.right - l.x)) / (words.right - words.left) : Math.hypot(l.x - fingers.x, l.y - fingers.y) / range;
      return begin + (end - begin) * share;
    });

    // --- Where it all ends: the headline of About.
    const headline = createHeadline(about, ink, neutral, distance);
    const lines = [...about.children];
    const range2 = document.createRange();
    const edge = Math.max(...lines.map((element) => { range2.selectNodeContents(element); return range2.getBoundingClientRect().right; }));
    const last = about.lastElementChild!.getBoundingClientRect();
    return {
      phone, width, height, box, distance, unit, depth, tall, ink, dotInk, letters, role, rest, turned, wall, mm, line, calibre, bullet, path, pierce, broken, muzzle, range, answers, headline, reach,
      stop, heroHeight: box.height,
      /** Where the bullet passes the finished headline, in document pixels. */
      beside: [phone ? width - 26 : Math.min(edge + 0.03 * width, width - 40), (about.getBoundingClientRect().top + last.bottom) / 2 + contentScroll()] as [number, number],
      bulletLength: phone ? 44 : 64,
      dispose() {
        scene.remove(group);
        letters.forEach(({ mesh }) => mesh.geometry.dispose());
        role.geometry.dispose();
        role.material.map?.dispose();
        role.material.dispose();
        pierce.dispose();
        broken.dispose();
        headline.dispose();
        [ink, dotInk, pieceInk].forEach(({ material }) => material.dispose());
        ink.disposeMap();
      },
    };
  };
  await next(0.65);
  // The entrance has begun by now if loading took too long.
  await entranceDone(hero);
  let set = build();
  await next(0.75);
  await renderer.compileAsync(scene, camera);
  await next(0.85);
  await renderer.compileAsync(set.headline.scene, pageCamera);
  await next(0.95);
  await renderer.compileAsync(logos.scene, pageCamera);

  // --- The rest of the page: measured again whenever it changes its height.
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
    logos.place([]);
    if (!state.playing) return;
    page = createPagePath(set.beside, story.scrollOf(TIME.page + 0.04), set.bulletLength * (gun ? 1 : 0.4));
    logos.place(page.shots);
    if (page.anchors.work > 0) restoreAnchors = moveAnchors(hold, page.anchors);
    if (arrived) story.refresh();
    // A link from another page has jumped before the markers were in place.
    // (The projects do that by themselves, see RipStage.tsx.)
    else if (window.location.hash && !window.location.hash.startsWith("#work")) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    arrived = true;
  };

  // The cursor carries the light: at rest, his shadow answers it. Nothing else moves.
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  /** What the shadows were last drawn for. They are drawn again only when something that casts one has moved. */
  let cast = "";
  let seen = "";
  let clock = 0;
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
  const muzzle = new Vector3();
  const way = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

  const aimLight = (at: Vector3, spread: number) => {
    key.target.position.copy(at);
    key.position.copy(KEY).multiplyScalar(set.distance).add(at);
    const lens = key.shadow.camera;
    lens.left = lens.bottom = -spread;
    lens.right = lens.top = spread;
    lens.near = set.distance * 0.3;
    lens.far = set.distance * 2;
    lens.updateProjectionMatrix();
  };

  /** The dot: out of the name in one curve, down into the chamber, and in with the slide. */
  const moveDot = (t: number, closed: number) => {
    const { stop, mm, tall, depth, calibre, dotInk } = set;
    const [leaves, lands] = gun ? TIME.dot : TIME.dotAlone;
    dot.mesh.visible = t >= leaves && (gun ? closed < 0.98 : t < TIME.shot);
    if (!dot.mesh.visible) return;
    const p = clamp((t - leaves) / (lands - leaves), 0, 1);
    const e = p * p * (2.2 - 1.2 * p);
    const small = gun ? DOT * mm : 1.24 * calibre;
    const [a, b, c, d] = way;
    a.set(stop.x, stop.y, -depth / 2);
    if (gun) d.set(muzzle.x + CHAMBER.x * mm, muzzle.y + CHAMBER.y * mm, muzzle.z);
    else d.copy(muzzle);
    b.set(a.x + (d.x - a.x) * 0.12, a.y + 0.75 * tall, 0.6 * tall);
    c.set(d.x, d.y + (gun ? 100 * mm : 0.4 * tall), d.z + 24 * mm);
    const u = 1 - e;
    dot.mesh.position.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * e).addScaledVector(c, 3 * u * e * e).addScaledVector(d, e * e * e);
    const shrink = ramp(p, 0.05, 0.75);
    dot.mesh.scale.set(lerp(stop.width, small, shrink), lerp(stop.height, small, shrink), lerp(depth, small, shrink));
    dot.round = ramp(p, 0.05, 0.6);
    if (gun && p === 1) {
      // The breech of the closing slide takes it along into the barrel.
      dot.mesh.position.x = muzzle.x + Math.min(CHAMBER.x, BREECH + gun.pistol.travel * (1 - closed) - DOT / 2) * mm;
    }
    // Without a pistol it arrives as the plain red that flies on from here.
    if (!gun) dotInk.solid = 1 - ramp(p, 0.5, 1);
  };

  let prepared = 0;
  let calm = 0;
  let restful = false;
  const rehearse = () => {
    state.now = state.wave = PREPARE[prepared++];
    view.render(renderer, 0, 0);
    state.now = state.wave = 0;
    before = 0;
    since = sinceHit = 100;
  };
  /** One part per call, on every second frame, once nothing has happened for a moment. */
  const prepare = (now: number) => {
    if (prepared >= PREPARE.length || now < calm) return false;
    calm = now + 1;
    if (!(restful = !restful)) return false;
    rehearse();
    return true;
  };

  const view: View = {
    element: canvas,
    resize({ width, height }) {
      const next = `${width}x${height}x${hero.offsetHeight}`;
      if (next === size) return;
      if (size) {
        set.dispose();
        set = build();
        story.refresh();
        stale = true;
      }
      size = next;
      cast = seen = "";
    },
    render(_renderer, time, delta) {
      const { now: t, wave } = state;
      if (stale) measurePage();
      // The canvas stays put when the hero is let go, so its picture is lifted along with it.
      const top = canvas.getBoundingClientRect().top;
      const lift = Math.max(0, top - hero.getBoundingClientRect().top);
      const onPage = (left: number, y: number): [number, number] => [left - set.box.left - set.width / 2, set.height / 2 - (y - top)];

      // --- The page after the hero: dividers, lists, cards and the full stop follow the bullet.
      const along = page ? page.distance(state.scroll) : 0;
      page?.update(along, state.scroll);
      const drawFlight = () => {
        if (!page) return;
        if (t < TIME.page) return void logos.update(onPage);
        const moved = contentScroll();
        const flown = flightScroll();
        renderer.setScissor(0, 0, set.width, set.height);
        renderer.shadowMap.autoUpdate = true;
        if (logos.update((x, y) => onPage(x, y - moved))) {
          renderer.clearDepth();
          renderer.render(logos.scene, pageCamera);
        }
        flightScene.update(page, along, set.bulletLength, (x, y) => onPage(x, y - flown), set.distance);
        renderer.clearDepth();
        renderer.render(flightScene.scene, pageCamera);
      };
      last = moment();
      if (t >= TIME.end && lift >= set.heroHeight) {
        set.headline.show();
        drawFlight();
        return;
      }
      const { letters, line, mm, tall, calibre, broken, pierce, headline, width, height, distance, rest, turned, bullet } = set;

      // One flash per pass, forwards only, and never when a link jumps straight past it.
      const passed = (cue: number) => before < cue && t >= cue && t - before < 0.25;
      since = passed(TIME.shot) ? 0 : since + delta;
      sinceHit = passed(TIME.hit) ? 0 : sinceHit + delta;
      before = t;

      // Until the first scroll the name is the real text; the letters then start as its exact copy.
      const act = t > 0.004 ? "3d" : "page";
      if (hero.dataset.act !== act) hero.dataset.act = act;

      // --- Camera: only the path, the recoil and the hit.
      const kick = gun ? gun.update(t, since, time) : 0;
      const jolt = Math.exp(-sinceHit * 8) * Math.sin(sinceHit * 18);
      const view = set.path.pose(t);
      camera.look(kick * 14, jolt * 7 - kick * 8, view.slice(0, 3) as V3, view.slice(3, 6) as V3, view[6] + jolt * 0.005, lift);

      // --- Him, in front of the field. His shadow falls away from the cursor.
      const here = t < TIME.gone;
      person.mesh.visible = here;
      if (here) {
        const calm = 1 - ramp(t, TIME.turn[0], TIME.turn[1]);
        const light = { x: eased.x * 0.42 * calm, y: eased.y * 0.3 * calm };
        person.show(pose.photo(t), renderer);
        const go = ramp(t, TIME.turn[0], 0.15);
        const mix = (key: "x" | "y" | "size") => lerp(rest[key], turned[key], go);
        person.place(mix("x"), mix("y") - (set.phone ? SINK * set.heroHeight * ramp(t, TIME.leave[0], TIME.leave[1]) : 0), mix("size"), set.wall, light);
      }
      person.shadow = here ? SHADE * (1 - ramp(t, TIME.leave[1] - 0.09, TIME.leave[1])) : 0;

      // --- The red field: from behind him into the name. From there on it is the full stop.
      const drawn = clamp((t - TIME.field[0]) / (TIME.field[1] - TIME.field[0]), 0, 1);
      field.update(drawn, camera.position);
      // From 0.87 on it has left the wall, and the wall gets its shadow back.
      person.clean(field.mesh, drawn < 0.87 ? ramp(drawn, 0.05, 0.45) : 0);
      field.mesh.visible = drawn < 1;

      // --- Letters: thickness, one tremble as the ripple goes by, and another as the bullet goes through.
      const solid = ramp(t, ...TIME.solid);
      const settled = ramp(t, TIME.field[1], TIME.field[1] + 0.12);
      set.ink.solid = solid;
      // The full stop stays flat until the field has landed on it, so nothing jumps.
      set.dotInk.solid = settled;
      paper.material.opacity = SHADE * solid;
      const flight = bullet(t);
      const flying = t > TIME.shot;
      letters.forEach((letter, i) => {
        const s = (wave - set.answers[i]) / 0.12;
        const answer = s > 0 && s < 1.2 ? Math.sin(s * 15) * Math.exp(-s * 3.6) * (1 - ramp(s, 0.8, 1.2)) : 0;
        const near = flying && t < TIME.pin ? Math.exp(-(((flight - letter.x) / (0.3 * tall)) ** 2)) * Math.sin(t * 210 + i) : 0;
        letter.mesh.position.set(letter.x, letter.y, answer * 0.02 * tall);
        letter.mesh.rotation.set(answer * 0.05 + near * 0.008, answer * 0.075 + near * 0.014, near * 0.006);
        letter.mesh.scale.z = Math.max(i === FULL_STOP ? settled : solid, 0.0001);
        letter.mesh.visible = act === "3d";
      });
      const [leaves] = gun ? TIME.dot : TIME.dotAlone;
      if (t >= leaves) letters[FULL_STOP].mesh.visible = false;
      set.role.material.opacity = 1 - ramp(wave, TIME.field[0] - 0.02, TIME.field[0] + 0.08);
      set.role.visible = act === "3d" && set.role.material.opacity > 0;

      // --- The pistol: never while he is there.
      muzzle.lerpVectors(set.muzzle.build, set.muzzle.fire, ramp(t, ...TIME.load));
      const built = t >= TIME.build[1];
      const closed = ramp(t, ...TIME.close);
      if (gun && assembly) {
        assembly.group.visible = !here && t > TIME.build[0] && !built;
        if (assembly.group.visible) assembly.update(t, muzzle, mm);
        // By the time it is hidden, the camera has left it behind.
        gun.group.visible = !here && built && t < TIME.shot + 0.3;
        gun.group.position.copy(muzzle);
        if (t < TIME.shot) gun.pistol.recoil = 1 - closed;
        from.copy(gun.laserFrom).multiplyScalar(mm).add(muzzle);
      } else from.copy(muzzle);
      moveDot(t, closed);

      // --- The laser rests on the last letter. In the hold everything stops; only the laser is never quite still.
      const mark = letters[letters.length - 1];
      target.set(mark.x + mark.width / 2 + 0.5, line.y - 4 * mm + (Math.sin(time * 1.7) * 1.4 + Math.sin(time * 4.1) * 0.5) * mm, line.z + Math.sin(time * 1.13) * 0.8 * mm);
      const beam = clamp((t - TIME.laser[0]) / (TIME.laser[1] - TIME.laser[0]), 0, 1);
      laser.update(from, target, t < TIME.shot ? beam : 0, mm / 1.29);

      // --- The bullet: through the name, then down with the pieces.
      const tip = flight - 1.55 * calibre;
      pierce.update(tip, flying);
      flyer.visible = (gun ? flying : t >= TIME.shot) && t < TIME.page;
      point.set(flight, line.y, line.z);
      const drop = ramp(t, TIME.pin - 0.04, TIME.page - 0.06);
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
      flyer.rotation.set(0, 0, Math.PI + (Math.PI / 2) * ramp(t, TIME.pin - 0.04, TIME.pin + 0.36));
      if (gun) body.rotation.set(0, flight / (2.2 * calibre) + t * 7, -Math.PI / 2, "ZYX");
      trail.uniforms.opacity.value = 0.9 * ramp(t, TIME.shot + 0.08, TIME.shot + 0.2);
      trail.uniforms.time.value = time * 0.6 + t * 5;

      // --- The first J breaks; its pieces become the headline of About.
      broken.update(t, (i) => headline.progress(i, t));
      if (broken.group.visible) letters[0].mesh.visible = false;

      // --- Shadows. The light stands still over everything that casts one; only the falling pieces take it along.
      const falling = t > TIME.pin;
      const { reach: near } = set;
      if (falling) {
        const focus = camera.position.distanceTo(target.set(view[3], view[4], view[5]));
        aimLight(target, Math.max(0.6 * tall, focus * 0.72 * Math.max(1, width / height / 1.75)));
      } else aimLight(target.set(near.x, near.y, 0), near.spread);
      const moving = (t > TIME.build[0] && t < TIME.close[1] + 0.01) || t > TIME.shot;
      const casting = `${set.width} ${solid.toFixed(3)} ${settled.toFixed(3)} ${moving ? t.toFixed(4) : t > TIME.shot} ${kick.toFixed(3)}`;
      const redraw = casting !== cast && t > 0.004;
      if (redraw) cast = casting;

      // --- First the hero, down to its lower edge ...
      const edge = Math.max(0, Math.round(set.heroHeight - lift));
      renderer.setViewport(0, 0, width, height);
      renderer.shadowMap.autoUpdate = redraw;
      if (edge > 0) {
        renderer.setScissor(0, height - edge, width, edge);
        renderer.render(scene, camera);
        const s = (wave - TIME.ripple[0]) / (TIME.ripple[1] - TIME.ripple[0]);
        // The ripple becomes visible just outside the hand and fades at the first letter.
        if (s > 0 && s < 1) ripple.draw(renderer, camera, set.range * s, ramp(s, 0.02, 0.1) * (1 - ramp(s, 0.72, 1)));
        // He comes last, so the ripple never runs over his face or hand.
        if (here) {
          renderer.shadowMap.autoUpdate = false;
          camera.layers.set(PERSON);
          renderer.render(scene, camera);
          camera.layers.set(0);
        }
      }
      // ... then what falls past it ...
      const past = Math.min(height - edge, height * ramp(t, TIME.pin - 0.08, TIME.pin + 0.2));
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
    /** Behind the loading line: the same, but as fast as it goes. */
    warm() {
      for (let i = 0; i < 4 && frames.upload(renderer); i++);
      if (prepared < PREPARE.length) rehearse();
      else if (stale) view.render(renderer, 0, 0);
      return Math.min(stale ? 0.99 : 1, (0.7 * prepared) / PREPARE.length + 0.3 * frames.ready());
    },
    /** Called before every frame. Moves the clocks on, and says whether the picture would be the same as the last one. */
    still() {
      const now = performance.now();
      const seconds = Math.min(0.1, (now - clock) / 1000);
      clock = now;
      story.step(now);
      const t = state.now;
      const firing = logos.step(seconds);
      if (t >= TIME.end) return !stale && !firing && moment() === last;
      // The photos wait on the graphics card before they are needed.
      const uploaded = t < TIME.gone && frames.upload(renderer);
      if (t > 0 || uploaded || !calm) calm = now + 500;
      // The real picture is drawn over it right away.
      else if (!stale && prepare(now)) return false;
      const snapping = pose.step(t, seconds);
      state.snapped = pose.open;
      if (t < TIME.turn[1]) {
        eased.x = damp(eased.x, pointer.x, 2.6, seconds);
        eased.y = damp(eased.y, pointer.y, 2.6, seconds);
      }
      // Only the laser, the shot and the hit go on by themselves.
      const alive = snapping || (t > TIME.laser[0] && t < TIME.shot + 0.3) || since < 1.6 || sinceHit < 1;
      // While he raises his hand, a new photo is the only change there is.
      const quiet = t > TIME.solid[1] && t < TIME.field[0] - 0.02;
      const place = quiet ? set.path.pose(t).map((value) => value.toFixed(2)) : `${t} ${window.scrollY}`;
      const next = `${place} ${state.wave} ${pose.photo(t)} ${uploaded && pose.photo(t) > 0} ${eased.x.toFixed(3)} ${eased.y.toFixed(3)} ${size}`;
      const same = !stale && !alive && !firing && next === seen;
      seen = next;
      return same;
    },
    dispose() {
      observer.disconnect();
      page?.clear();
      restoreAnchors();
      flightScene.dispose();
      logos.dispose();
      delete hero.dataset.act;
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      set.dispose();
      [frames, person, field, assembly, dot, ripple, gun, laser].forEach((item) => item?.dispose());
      [body.geometry, trail.mesh.geometry, trail.mesh.material, paper.geometry, paper.material].forEach((item) => item.dispose());
      [brass.bullet, brass.casing, brass.coin, warm, neutral, key].forEach((item) => item.dispose());
    },
  };
  return view;
}
