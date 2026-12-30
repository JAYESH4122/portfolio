import {
  DirectionalLight, Group, MathUtils, Matrix4, Mesh, Plane, PlaneGeometry, PointLight, Quaternion, Scene, ShadowMaterial, Vector3, type WebGLRenderer,
} from "three";
import { moveAnchors } from "@/story/anchors";
import { TIME, type createHeroStory } from "@/story/hero-story";
import { contentScroll, createPagePath, flightScroll, type PagePath } from "@/story/page-path";
import { createBlock } from "@/three/cursor";
import { createEnterKey, KEY_SIZE } from "@/three/enter-key";
import { createHeadline } from "@/three/headline";
import { createInk } from "@/three/ink";
import { createLetter, measureLetters, type Letter } from "@/three/letters";
import { createLogos } from "@/three/logos";
import { curve, ramp, type V3 } from "@/three/motion";
import { createPageFlight } from "@/three/page-flight";
import { paintText } from "@/three/paint";
import type { View } from "@/three/stage";
import { createKeyLight, createStudio, KEY } from "@/three/studio";
import { loadWear } from "@/three/wear";
import { WindowCamera } from "@/three/window-camera";
import { createCamera } from "./camera";
import { createField } from "./field";
import { loadFrames, PHOTO } from "./frames";
import { createGlow, createKeyBuild } from "./key-build";
import { createPerson, PERSON } from "./person";
import { createPixels } from "./pixels";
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
const PREPARE = [0.3, 0.45, 0.72, 0.95, 1.18, 1.34, TIME.enter, TIME.enter + 0.05, 1.7, TIME.over + 0.02, 2.3, 2.6, 2.8];
/** Seconds a text cursor is on, and off again. */
const BLINK = 0.53;
/** It only starts to blink once the page has been still for a moment. */
const REST = 0.7;

/**
 * One continuous shot. At story time 0 the canvas shows exactly what the HTML
 * shows; from there everything is worked out from the scroll position.
 */
export async function createHeroView(
  hero: HTMLElement,
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  story: ReturnType<typeof createHeroStory>,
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
  const [wear, person] = await Promise.all([
    loadWear(),
    createPerson(photo, { set: photos, ...frames }, paper.material),
    document.fonts.ready,
    // Nothing is measured while the entrance is still playing. The scroll cue never stops, so it is not waited for.
    Promise.allSettled(
      hero
        .getAnimations({ subtree: true })
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished),
    ),
  ]);
  const warm = createStudio(renderer);
  const neutral = createStudio(renderer, true);

  const scene = new Scene();
  scene.environment = warm;
  const camera = new WindowCamera();
  const pageCamera = new WindowCamera();

  // Things that stay the same at every size.
  const sun = createKeyLight(1400, 900);
  sun.shadow.radius = 10;
  sun.shadow.blurSamples = 12;
  const fill = new DirectionalLight("#ffffff", 1.5);
  fill.position.set(1, 0.15, 0.55);
  paper.receiveShadow = true;
  paper.renderOrder = -4;
  const field = createField(RED);
  const key3d = createEnterKey(neutral, wear);
  const key = createKeyBuild(key3d);
  const ripple = createRipple();
  /** The full stop of the name, on its way into the key; and the same block as the cursor. */
  const dot = createBlock(paper.material);
  const cursor = createBlock(paper.material);
  const cursorGlow = createGlow();
  const cursorLamp = new PointLight("#ff3a2c", 0, 0, 1.4);
  /** Everything to the right of the cursor is no letter any more. */
  const cutter = new Plane(new Vector3(-1, 0, 0), 1e6);
  renderer.localClippingEnabled = true;
  scene.add(sun, sun.target, fill, paper, field.mesh, person.mesh, key.group, key.glow.mesh, key.lamp, dot, cursor, cursorGlow.mesh, cursorLamp);
  const flightScene = createPageFlight(warm, wear);
  const logos = createLogos(neutral, wear);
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
    const ink = createInk(neutral, wear, fontSize);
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

    ink.material.clippingPlanes = [cutter];
    ink.material.clipShadows = true;

    // --- The key: as high as the name, like one more letter behind it.
    const unit3d = tall / 100;
    const level = (words.top + words.bottom) / 2;
    const wide = (KEY_SIZE.width + 2 * KEY_SIZE.rim) * unit3d;
    const place = { x: words.right + 0.26 * tall + wide / 2, y: level };
    // On a phone it is built where he stood, below the name.
    const ground = height / 2 - box.height;
    const spot = phone ? { x: (words.left + words.right) / 2 - 0.06 * width, y: words.bottom + (ground - words.bottom) * 0.46 } : place;

    // --- The cursor: out of the key, and once over the whole name.
    const first = letters[0];
    const start = place.x - 0.1 * tall;
    const past = first.x - first.width / 2 - 0.12 * tall;
    const run = curve([[TIME.enter - 0.01, start], [TIME.enter + 0.05, words.right + 0.1 * tall], [TIME.hit, past], [TIME.pin, past - 0.1 * tall]]);
    const runner = (t: number) => run(t)[0];
    /** The moment at which it is at `x`. */
    const release = (x: number) => {
      let [low, high] = [TIME.enter as number, TIME.hit as number];
      for (let i = 0; i < 24; i++) {
        const middle = (low + high) / 2;
        if (runner(middle) > x) low = middle;
        else high = middle;
      }
      return high;
    };
    const path = createCamera({
      phone, width, height, hero: box.height, distance, words, spot, cursor: runner,
      key: { ...place, width: wide, height: tall },
      person: { left: turned.x + REACH.left * turned.size, top: turned.y - REACH.top * turned.size - (phone ? SINK * box.height : 0) },
    });
    const redInk = ink.clone(0.9, 0.6, RED, RED);
    redInk.solid = 0.35;
    const pixelInk = ink.clone(0.9, 0.7, "#ffffff");
    pixelInk.solid = 1;
    const group = new Group().add(...letters.map(({ mesh }) => mesh), role);
    scene.add(group);

    const where = {
      build: new Vector3(spot.x, spot.y, -depth + 0.3 * tall),
      press: new Vector3(place.x, place.y, -depth + 0.3 * tall),
    };
    key.place(letters, where.build, unit3d, -depth, words, phone);
    dot.material = dotInk.material;
    cursor.material = redInk.material;
    paper.position.z = -wall;

    // --- What casts shadows: the name, and the key in both its places. The map is just fine enough for that.
    const [low, far] = [Math.min(spot.y, place.y) - 0.75 * tall, place.x + 1.1 * tall];
    const reach = { x: (words.left + far) / 2, y: (words.top + low) / 2, spread: Math.max(far - words.left, words.top - low) * 0.58 };
    const map = reach.spread > 420 ? 1024 : 512;
    if (sun.shadow.mapSize.x !== map) {
      sun.shadow.mapSize.setScalar(map);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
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
    const headline = createHeadline(about, ink, neutral, distance, width - 6);
    const pixels = createPixels(letters.filter((_, i) => i !== FULL_STOP), depth, tall, tall / (phone ? 15 : 19), pixelInk.material, release, headline.goals);
    const last = headline.cursor(TIME.end);
    return {
      phone, width, height, box, distance, depth, tall, words, level, ink, dotInk, redInk, letters, role, rest, turned, wall, unit3d, runner, path, where, range, answers, headline, pixels, last, reach,
      stop, heroHeight: box.height,
      /** How wide the cursor is on its way down the page. */
      size: phone ? 10 : clamp(width * 0.0088, 10, 15),
      dispose() {
        scene.remove(group);
        letters.forEach(({ mesh }) => mesh.geometry.dispose());
        role.geometry.dispose();
        role.material.map?.dispose();
        role.material.dispose();
        pixels.mesh.removeFromParent();
        pixels.dispose();
        headline.dispose();
        [ink, dotInk, redInk, pixelInk].forEach(({ material }) => material.dispose());
        ink.disposeMap();
      },
    };
  };
  let set = build();
  await renderer.compileAsync(scene, camera);
  await renderer.compileAsync(set.headline.scene, pageCamera);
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
    page = createPagePath([set.last.x, set.last.y], story.scrollOf(TIME.page + 0.02), set.size);
    logos.place(page.entries);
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
  let size = "";
  let last = "";
  /** When the page last moved. A cursor blinks only while nobody types. */
  let moved = 0;
  let stood = NaN;
  const blink = () => {
    const now = performance.now() / 1000;
    if (state.scroll !== stood) [stood, moved] = [state.scroll, now];
    const idle = now - moved - REST;
    return idle < 0 || Math.floor(idle / BLINK) % 2 === 1;
  };
  /** Everything a frame of the page part depends on. */
  const moment = () => `${window.scrollY} ${state.scroll.toFixed(2)} ${state.now} ${blink()}`;
  const target = new Vector3();
  const spot = new Vector3();
  const upright = new Quaternion();
  const way = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

  const aimLight = (at: Vector3, spread: number) => {
    sun.target.position.copy(at);
    sun.position.copy(KEY).multiplyScalar(set.distance).add(at);
    const lens = sun.shadow.camera;
    lens.left = lens.bottom = -spread;
    lens.right = lens.top = spread;
    lens.near = set.distance * 0.3;
    lens.far = set.distance * 2;
    lens.updateProjectionMatrix();
  };

  /** The full stop: out of the name in one curve, and down between the open parts of the key. */
  const moveDot = (t: number) => {
    const { stop, unit3d, tall, depth } = set;
    const [leaves, lands] = TIME.dot;
    dot.visible = t >= leaves && t < TIME.lit[0];
    if (!dot.visible) return;
    const p = clamp((t - leaves) / (lands - leaves), 0, 1);
    const e = p * p * (2.2 - 1.2 * p);
    const shut = ramp(t, ...TIME.close);
    const [a, b, c, d] = way;
    a.set(stop.x, stop.y, -depth / 2);
    // On top of the stem, under the cap.
    d.set(spot.x + 5 * unit3d, spot.y, spot.z + lerp(124, 14, shut) * unit3d);
    b.set(a.x + (d.x - a.x) * 0.1, a.y + 0.9 * tall, 0.7 * tall);
    c.set(d.x, d.y + 1.15 * tall, d.z);
    const u = 1 - e;
    dot.position.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * e).addScaledVector(c, 3 * u * e * e).addScaledVector(d, e * e * e);
    const shrink = ramp(p, 0.05, 0.75);
    const small = 17 * unit3d;
    dot.scale.set(lerp(stop.width, small, shrink), lerp(stop.height, small, shrink), lerp(depth, small * 0.8, shrink));
    const turn = Math.PI * 2 * ramp(p, 0.05, 0.95);
    dot.rotation.set(turn * 0.5, turn * 0.5, 0);
  };

  /**
   * From the hero's space into the page's, so that everything looks exactly the same through the
   * resting camera. From TIME.over on the pixels and the cursor live there.
   */
  const toPage = new Matrix4();
  const bridge = (focus: number, lift: number) => {
    const { distance } = set;
    const k = distance / focus;
    // Lifting shifts the picture, which is a shear: the further away, the more it moves.
    const shear = new Matrix4().set(1, 0, 0, 0, 0, 1, -lift / distance, lift, 0, 0, 1, 0, 0, 0, 0, 1);
    toPage.makeTranslation(0, 0, distance).multiply(new Matrix4().makeScale(k, k, k)).multiply(camera.matrixWorldInverse).premultiply(shear);
  };

  let prepared = 0;
  let calm = 0;
  let restful = false;
  /** One part per call, on every second frame, once nothing has happened for a moment. */
  const prepare = (now: number) => {
    if (prepared >= PREPARE.length || now < calm) return false;
    calm = now + 1;
    if (!(restful = !restful)) return false;
    state.now = state.wave = PREPARE[prepared++];
    view.render(renderer, 0, 0);
    state.now = state.wave = 0;
    before = 0;
    since = 100;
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

      // --- The page after the hero: dividers, lists, cards and the full stop follow the cursor.
      const along = page ? page.distance(state.scroll) : 0;
      page?.update(along, state.scroll);
      const drawFlight = () => {
        if (!page) return;
        if (t < TIME.page) return void logos.update(onPage);
        const shift = contentScroll();
        const flown = flightScroll();
        renderer.setScissor(0, 0, set.width, set.height);
        renderer.shadowMap.autoUpdate = true;
        if (logos.update((x, y) => onPage(x, y - shift))) {
          renderer.clearDepth();
          renderer.render(logos.scene, pageCamera);
        }
        flightScene.update(page, along, set.last, set.size, (x, y) => onPage(x, y - flown), set.distance, blink());
        renderer.clearDepth();
        renderer.render(flightScene.scene, pageCamera);
      };
      last = moment();
      if (t >= TIME.end && lift >= set.heroHeight) {
        set.headline.show();
        drawFlight();
        return;
      }
      const { letters, tall, depth, headline, pixels, width, height, rest, turned, runner, unit3d, words, level } = set;

      // One flash per pass, forwards only, and never when a link jumps straight past it.
      const passed = (cue: number) => before < cue && t >= cue && t - before < 0.25;
      since = passed(TIME.enter) ? 0 : since + delta;
      before = t;

      // Until the first scroll the name is the real text; the letters then start as its exact copy.
      const act = t > 0.004 ? "3d" : "page";
      if (hero.dataset.act !== act) hero.dataset.act = act;

      // --- Camera: only the path, and a small knock when the key hits the ground.
      const kick = Math.exp(-since * 8) * Math.sin(since * 20);
      const view = set.path.pose(t);
      camera.look(kick * 5, -kick * 7, view.slice(0, 3) as V3, view.slice(3, 6) as V3, view[6], lift);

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

      // --- Letters: thickness, one tremble as the ripple goes by, and another as the key is pressed and the cursor comes.
      const solid = ramp(t, ...TIME.solid);
      const settled = ramp(t, TIME.field[1], TIME.field[1] + 0.12);
      set.ink.solid = solid;
      // The full stop stays flat until the field has landed on it, so nothing jumps.
      set.dotInk.solid = settled;
      paper.material.opacity = SHADE * solid;
      const at = runner(t);
      const running = t > TIME.enter;
      const paged = t >= TIME.over;
      cutter.constant = running ? at : 1e6;
      letters.forEach((letter, i) => {
        const s = (wave - set.answers[i]) / 0.12;
        const answer = s > 0 && s < 1.2 ? Math.sin(s * 15) * Math.exp(-s * 3.6) * (1 - ramp(s, 0.8, 1.2)) : 0;
        const near = running ? Math.exp(-(((at - letter.x) / (0.4 * tall)) ** 2)) * Math.sin(t * 190 + i) : 0;
        const knock = kick * Math.exp(-(words.right - letter.x) / (1.6 * tall));
        letter.mesh.position.set(letter.x, letter.y, answer * 0.02 * tall - knock * 0.05 * tall);
        letter.mesh.rotation.set(answer * 0.05 + near * 0.008 + knock * 0.03, answer * 0.075 + near * 0.014, near * 0.005);
        letter.mesh.scale.z = Math.max(i === FULL_STOP ? settled : solid, 0.0001);
        letter.mesh.visible = act === "3d" && t < TIME.hit;
      });
      if (t >= TIME.dot[0]) letters[FULL_STOP].mesh.visible = false;
      set.role.material.opacity = 1 - ramp(wave, TIME.field[0] - 0.02, TIME.field[0] + 0.08);
      set.role.visible = act === "3d" && set.role.material.opacity > 0;

      // --- The key: never while he is there. Ready to be pressed, its arrow blinks like a cursor.
      spot.lerpVectors(set.where.build, set.where.press, ramp(t, ...TIME.load));
      key.group.visible = !here && t > TIME.build[0];
      const beat = 0.5 + 0.5 * Math.cos((time * Math.PI) / BLINK);
      if (key.group.visible) key.update(t, spot, unit3d, set.wall, beat, kick);
      else key.glow.strength = key.lamp.intensity = 0;
      moveDot(t);

      // --- The cursor: a full stop as it leaves the key, as high as the name when it reaches it.
      const grown = ramp(t, TIME.enter, TIME.enter + 0.09);
      const block = {
        x: at, y: level, z: lerp(-depth * 0.4, -depth * 0.46, grown),
        w: lerp(0.15, 0.13, grown) * tall, h: lerp(0.17, 1.13, grown) * tall, d: lerp(0.15 * tall, depth * 1.1, grown),
      };
      const focus = camera.position.distanceTo(target.set(view[3], view[4], view[5]));
      const parent = paged ? headline.scene : scene;
      if (cursor.parent !== parent) parent.add(cursor);
      if (pixels.mesh.parent !== parent) parent.add(pixels.mesh);
      cursor.visible = running && t < TIME.page;
      cursor.rotation.set(0, 0, 0);
      cursor.position.set(block.x, block.y, block.z);
      cursor.scale.set(block.w, block.h, block.d);
      if (paged) {
        bridge(focus, lift);
        cursor.position.applyMatrix4(toPage);
        const k = set.distance / focus;
        const typed = headline.cursor(t);
        const go = ramp(t, TIME.over, TIME.land[0] + 0.16);
        const [x, y] = onPage(typed.x, typed.y - window.scrollY);
        cursor.position.lerp(target.set(x, y, headline.thick * 0.2), go);
        cursor.quaternion.setFromRotationMatrix(toPage).slerp(upright, go);
        cursor.scale.multiplyScalar(k).lerp(target.set(typed.w, typed.h, headline.thick * 1.6), go);
        if (go === 1) cursor.visible &&= blink();
      }
      pixels.update(t, paged ? toPage : null, (x, y) => onPage(x, y - window.scrollY), headline.thick);
      const burning = running && !paged ? grown * (1 - ramp(t, TIME.hit - 0.05, TIME.over)) : 0;
      cursorLamp.position.set(at + 0.1 * tall, level, 0.42 * tall);
      cursorLamp.intensity = burning * 520;
      cursorGlow.mesh.position.set(at, level, 1.5 - set.wall);
      cursorGlow.mesh.scale.set(1.1 * tall, 2.1 * tall, 1);
      cursorGlow.strength = burning * 0.26;

      // --- Shadows. The light stands still over everything that casts one.
      aimLight(target.set(set.reach.x, set.reach.y, 0), set.reach.spread);
      const moving = t > TIME.build[0] && t < TIME.over + 0.02;
      const casting = `${set.width} ${solid.toFixed(3)} ${settled.toFixed(3)} ${moving ? t.toFixed(4) : t > TIME.enter} ${kick.toFixed(3)}`;
      // --- First the hero, down to its lower edge ...
      const edge = Math.max(0, Math.round(set.heroHeight - lift));
      const redraw = casting !== cast && t > 0.004 && edge > 0;
      if (redraw) cast = casting;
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
      // ... and then, on the page itself, the pixels and the headline they are typed into.
      headline.update(t, onPage, paged ? target.set(set.path.pose(t)[3], level, -set.wall).applyMatrix4(toPage).z : 0);
      if (headline.active(t)) {
        renderer.shadowMap.autoUpdate = true;
        renderer.setScissor(0, 0, width, height);
        renderer.clearDepth();
        renderer.render(headline.scene, pageCamera);
      }
      drawFlight();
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
      // Only the waiting key, and the knock after it, go on by themselves.
      const alive = snapping || (t > TIME.lit[0] && t < TIME.enter + 0.02) || since < 1;
      // While he raises his hand, a new photo is the only change there is.
      const quiet = t > TIME.solid[1] && t < TIME.field[0] - 0.02;
      const place = quiet ? set.path.pose(t).map((value) => value.toFixed(2)) : `${t} ${window.scrollY}`;
      const next = `${place} ${state.wave} ${pose.photo(t)} ${uploaded && pose.photo(t) > 0} ${eased.x.toFixed(3)} ${eased.y.toFixed(3)} ${size} ${t > TIME.page - 0.06 && blink()}`;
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
      [frames, person, field, key, cursorGlow, ripple].forEach((item) => item.dispose());
      [dot.geometry, cursor.geometry, paper.geometry, paper.material, wear, warm, neutral, sun].forEach((item) => item.dispose());
    },
  };
  return view;
}
