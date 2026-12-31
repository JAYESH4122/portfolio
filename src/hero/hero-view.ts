import {
  DirectionalLight, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, ShadowMaterial, Vector3, type WebGLRenderer,
} from "three";
import { moveAnchors } from "@/story/anchors";
import { TIME, type createHeroStory } from "@/story/hero-story";
import { contentScroll, createPagePath, flightScroll, type PagePath } from "@/story/page-path";
import { createBlaze, createBurn, createEmber, createGlow, createSparks, createWall, scorch, type Spark } from "@/three/fire";
import { createHeadline } from "@/three/headline";
import { createBurntShadow, createInk } from "@/three/ink";
import { createLetter, measureLetters, type Letter } from "@/three/letters";
import { loadCase } from "@/three/lighter";
import { createLogos } from "@/three/logos";
import { ramp, random, type V3 } from "@/three/motion";
import { createPageFlight } from "@/three/page-flight";
import { paintText } from "@/three/paint";
import type { View } from "@/three/stage";
import { createKeyLight, createStudio, KEY } from "@/three/studio";
import { loadWear } from "@/three/wear";
import { WindowCamera } from "@/three/window-camera";
import { createCamera } from "./camera";
import { createEmbers } from "./embers";
import { loadFrames, PHOTO } from "./frames";
import { createLighterAct, layout, type Stage } from "./lighter-act";
import { createPerson, PERSON } from "./person";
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
const PREPARE = [0.3, 0.41, 0.5, 0.62, 0.8, 1, 1.2, 1.4, 1.7, TIME.over + 0.02, 2.2, 2.4, 2.65, 2.8];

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
  const [wear, engraving, person] = await Promise.all([
    loadWear(),
    loadCase(),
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
  const field = createWall(RED);
  const ripple = createRipple();
  const act = createLighterAct(neutral, wear, engraving);
  // The fire in the name: what it eats, its flames, its light on the wall, and what flies up.
  const burn = createBurn();
  const burntShadow = createBurntShadow(burn);
  const blaze = createBlaze(burn);
  const heat = createGlow();
  const sparks = createSparks(120);
  const ember = createEmber(RED);
  ember.group.visible = false;
  scene.add(sun, sun.target, fill, paper, field.mesh, person.mesh, blaze.mesh, heat.mesh, sparks.mesh, ember.group, ...act.objects);
  const flightScene = createPageFlight(RED);
  const logos = createLogos(neutral, wear);
  await logos.build(document.querySelectorAll<SVGElement>(".skill-logo"));

  // Flakes of ash take their colour from how hot they are, not from the light.
  const emberPaint = new MeshBasicMaterial({ toneMapped: false });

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
    const ink = createInk(neutral, wear, fontSize, burn);
    const dotInk = ink.clone(0.9, 0.6, "#b2241f", RED);
    const letters: Letter[] = measureLetters(title).map((item) => {
      const letter = createLetter(item, fontSize, depth, (item.char === "." ? dotInk : ink).material);
      const [x, y] = page(letter.x, letter.y);
      if (item.char !== ".") letter.mesh.customDepthMaterial = burntShadow;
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

    // --- The red wall. Past the edges of the screen, so none of them shows when the camera moves.
    const area = find(".hero-field").getBoundingClientRect();
    const [left, top] = page(area.left, area.top);
    const over = 0.12 * width;
    const red = { left: phone ? left - over : left, top: phone ? top : top + over, right: left + area.width + over, bottom: top - area.height - over };
    field.place(red, wall + 0.5, distance, 0.16 * box.height);

    // --- The lighter. The camera follows it.
    const fingers = new Vector3(turned.x + photos.fingers.x * turned.size, turned.y - photos.fingers.y * turned.size, 0);
    const dot = letters[FULL_STOP];
    const stage: Stage = { phone, fingers, words, dot: { x: dot.x, bottom: dot.y - dot.height / 2 }, depth, wall, hero: box.height, middle: height / 2 - box.height / 2 };
    const spots = layout(stage);
    act.place(stage);

    // --- The wall burns from behind the flame outwards.
    const k = 1 + (wall + 0.5) / distance;
    const lit = { x: (spots.hand.x + 40 * spots.hand.size) * k, y: (spots.hand.y + 90 * spots.hand.size) * k };
    const wide = 0.15 * box.height;
    field.burn.from.value.set(lit.x, lit.y);
    field.burn.size.value = wide;
    const corners = [red.left, red.right].flatMap((cx) => [red.top, red.bottom].map((cy) => scorch(cx * k, cy * k, lit, wide)));
    const wallFire = [-0.9 * wide, Math.max(...corners) + 0.6 * wide + 0.3 * box.height];
    const path = createCamera({
      phone, width, height, hero: box.height, distance, words, spots,
      person: { left: turned.x + REACH.left * turned.size, top: turned.y - REACH.top * turned.size - (phone ? SINK * box.height : 0) },
    });
    const group = new Group().add(...letters.map(({ mesh }) => mesh), role);
    scene.add(group);

    paper.position.z = -wall;

    // --- What casts shadows: the name, the lighter and the embers. The map is just fine enough for that.
    const { hand, alone } = spots;
    const [near, far] = [words.left - 0.8 * tall, Math.max(hand.x + 110 * hand.size, words.right + 0.8 * tall)];
    const [high, low] = [Math.max(words.top + 0.6 * tall, hand.y + 100 * hand.size), Math.min(spots.under.y - 90 * spots.under.size, alone.y - 90 * alone.size)];
    const reach = { x: (near + far) / 2, y: (high + low) / 2, spread: Math.max(far - near, high - low) * 0.56 };
    const map = reach.spread > 420 ? 1024 : 512;
    if (sun.shadow.mapSize.x !== map) {
      sun.shadow.mapSize.setScalar(map);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }

    // --- The ripple: from his fingers over the name. The letters answer from right to left.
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

    // --- The fire in the name starts under the full stop.
    const from = { x: dot.x, y: dot.y - dot.height * 0.3 };
    const ragged = 0.42 * tall;
    burn.from.value.set(from.x, from.y);
    burn.size.value = ragged;
    const embers = createEmbers(black, depth, tall, tall / (phone ? 11 : 13), emberPaint, from, ragged, headline.goals);
    scene.add(embers.mesh);
    blaze.place(words, 6);
    const rand = random(31);
    sparks.set(Array.from({ length: 120 }, (_, i): Spark => {
      const angle = Math.PI * (0.25 + 0.5 * rand());
      const fly = { vz: rand() * 0.6 * tall, fall: 0, swirl: rand() * 9, rate: 0.5 + 0.7 * rand() };
      // A third of them come off the wall, the others off the name.
      if (i % 3 === 0) {
        const [sx, sy] = [lerp(red.left + over, Math.min(red.right, width / 2), rand()), lerp(red.bottom + over, red.top, rand() * 0.8)];
        const share = (scorch(sx * k, sy * k, lit, wide) - wallFire[0]) / (wallFire[1] - wallFire[0]);
        const far = (0.12 + 0.3 * rand()) * box.height;
        return { ...fly, x: sx, y: sy, z: -wall * 0.8, vz: 0, start: lerp(TIME.field[0], TIME.field[1], share ** (1 / 1.3)), life: 0.11, vx: Math.cos(angle) * far, vy: Math.sin(angle) * far, size: (0.003 + 0.005 * rand()) * box.height };
      }
      const cell = embers.cells[Math.floor(rand() * embers.cells.length)];
      const far = (0.5 + 1.1 * rand()) * tall;
      return { ...fly, x: cell.x, y: cell.y, z: 4, start: cell.start, life: 0.2, vx: Math.cos(angle) * far, vy: Math.sin(angle) * far, size: (0.012 + 0.024 * rand()) * tall };
    }));
    return {
      phone, width, height, box, distance, tall, ink, dotInk, letters, role, rest, turned, wall, path, range, answers, headline, reach, dot, depth, wallFire, embers, words, heroHeight: box.height,
      /** How large the ember is on its way down the page. */
      size: phone ? 15 : clamp(width * 0.0165, 18, 28),
      dispose() {
        scene.remove(group);
        embers.mesh.removeFromParent();
        embers.dispose();
        letters.forEach(({ mesh }) => mesh.geometry.dispose());
        role.geometry.dispose();
        role.material.map?.dispose();
        role.material.dispose();
        headline.dispose();
        [ink, dotInk].forEach(({ material }) => material.dispose());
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
    page = createPagePath([set.headline.seat.x, set.headline.seat.y], story.scrollOf(TIME.page + 0.02), set.size);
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

  let size = "";
  let last = "";
  /** Everything a frame of the page part depends on. */
  const moment = () => `${window.scrollY} ${state.scroll.toFixed(2)} ${state.now}`;
  const target = new Vector3();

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

  /**
   * From the hero's space into the page's, so that everything looks exactly the same through the
   * resting camera. From TIME.over on the embers live there.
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

      // --- The page after the hero: dividers, lists, cards and the full stop follow the ember.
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
        flightScene.update(page, along, set.headline.seat, set.size, (x, y) => onPage(x, y - flown), set.distance, time, delta);
        renderer.clearDepth();
        renderer.render(flightScene.scene, pageCamera);
      };
      last = moment();
      if (t >= TIME.end && lift >= set.heroHeight) {
        set.headline.show();
        drawFlight();
        return;
      }
      const { letters, tall, headline, embers, dot, depth, width, height, rest, turned } = set;

      // Until the first scroll the name is the real text; the letters then start as its exact copy.
      const drawn = t > 0.004 ? "3d" : "page";
      if (hero.dataset.act !== drawn) hero.dataset.act = drawn;

      const view = set.path.pose(t);
      camera.look(0, 0, view.slice(0, 3) as V3, view.slice(3, 6) as V3, view[6], lift);

      const { wall } = set;

      // --- Him, in front of the wall. His shadow falls away from the cursor.
      const here = t < TIME.gone;
      person.mesh.visible = here;
      if (here) {
        const calm = 1 - ramp(t, TIME.turn[0], TIME.turn[1]);
        const light = { x: eased.x * 0.42 * calm, y: eased.y * 0.3 * calm };
        person.show(pose.photo(t), renderer);
        const go = ramp(t, TIME.turn[0], 0.15);
        const mix = (key: "x" | "y" | "size") => lerp(rest[key], turned[key], go);
        person.place(mix("x"), mix("y") - (set.phone ? SINK * set.heroHeight * ramp(t, TIME.leave[0], TIME.leave[1]) : 0), mix("size"), wall, light);
      }
      person.shadow = here ? SHADE * (1 - ramp(t, TIME.leave[1] - 0.09, TIME.leave[1])) : 0;

      // --- The wall burns.
      const [catches, gone] = TIME.field;
      field.mesh.visible = t < gone;
      field.time = time;
      field.burn.front.value = t < catches ? -1e5 : lerp(set.wallFire[0], set.wallFire[1], ((t - catches) / (gone - catches)) ** 1.3);

      // --- Letters: thickness, and one tremble as the ripple goes by.
      const solid = ramp(t, ...TIME.solid);
      set.ink.solid = set.dotInk.solid = solid;
      paper.material.opacity = SHADE * solid;
      letters.forEach((letter, i) => {
        const s = (wave - set.answers[i]) / 0.12;
        const answer = s > 0 && s < 1.2 ? Math.sin(s * 15) * Math.exp(-s * 3.6) * (1 - ramp(s, 0.8, 1.2)) : 0;
        letter.mesh.position.set(letter.x, letter.y, answer * 0.02 * tall);
        letter.mesh.rotation.set(answer * 0.05, answer * 0.075, 0);
        letter.mesh.scale.z = Math.max(solid, 0.0001);
        letter.mesh.visible = drawn === "3d" && (i === FULL_STOP ? t < TIME.touch : t < TIME.burn[1] + 0.01);
      });
      set.role.material.opacity = 1 - ramp(wave, TIME.field[0] - 0.02, TIME.field[0] + 0.08);
      set.role.visible = drawn === "3d" && set.role.material.opacity > 0;

      // --- The fire in the name.
      act.update(t, wave, time);
      const [lights, out] = TIME.burn;
      const burning = ramp(t, lights - 0.02, lights + 0.1) * (1 - ramp(t, out, out + 0.09));
      burn.front.value = embers.front(t);
      blaze.update(time, burning);
      heat.strength = 0.4 * burning * (0.92 + 0.08 * Math.sin(time * 9));
      heat.mesh.position.set((set.words.left + set.words.right) / 2, set.words.top, -wall + 1.2);
      heat.mesh.scale.set((set.words.right - set.words.left) * lerp(0.8, 1.7, ramp(t, lights, out)), 3.4 * tall, 1);
      if (burning > 0) {
        act.lamp.intensity = Math.max(act.lamp.intensity, burning * 2.2 * tall);
        act.lamp.position.lerp(target.set(dot.x, set.words.top, 0.8 * tall), burning * 0.7);
      }
      sparks.update(t, time);

      // --- The embers. In the end they belong to the page, and become the letters of the headline.
      const paged = t >= TIME.over;
      const parent = paged ? headline.scene : scene;
      if (embers.mesh.parent !== parent) parent.add(embers.mesh);
      if (ember.group.parent !== parent) parent.add(ember.group);
      if (paged) bridge(camera.position.distanceTo(target.set(view[3], view[4], view[5])), lift);
      const onHeadline = (x: number, y: number) => onPage(x, y - contentScroll());
      embers.update(t, time, paged ? toPage : null, onHeadline, headline.thick);
      headline.update(t, (x, y) => onPage(x, y), paged ? target.set(view[3], view[4], -wall).applyMatrix4(toPage).z : 0);

      // --- The full stop. It catches fire first, does not burn up, and ends the headline.
      ember.group.visible = t >= TIME.touch && t < TIME.page;
      if (ember.group.visible) {
        const rise = ramp(t, out - 0.08, TIME.over + 0.05);
        const at = ember.group.position.set(dot.x + 0.2 * tall * Math.sin(rise * 3), dot.y + 0.95 * tall * rise, -depth / 2 + 0.9 * tall * rise);
        ember.group.scale.setScalar(1);
        const { seat } = headline;
        const go = paged ? ramp(t, TIME.over, TIME.land[1] - 0.03) : 0;
        if (paged) {
          at.applyMatrix4(toPage);
          const [x, y] = onHeadline(seat.x, seat.y);
          at.lerp(target.set(x, y, 3), go);
          at.x -= Math.sin(Math.PI * go) * 0.25 * tall;
          at.z += Math.sin(Math.PI * go) * 0.5 * tall;
        }
        const hot = ramp(t, TIME.touch, TIME.burn[0] + 0.02);
        ember.pose(lerp(dot.width, seat.w, go), lerp(dot.height, seat.h, go), lerp(depth, seat.w * 0.6, go), hot * lerp(1, 0.75, go), hot * (1 - ramp(go, 0.8, 1)), 0.25 * Math.sin(Math.PI * go), time);
      }

      // --- Shadows. The light stands still over everything that casts one.
      aimLight(target.set(set.reach.x, set.reach.y, 0), set.reach.spread);
      const moving = t > TIME.enter[0] && t < TIME.over + 0.02;
      const casting = `${set.width} ${solid.toFixed(3)} ${moving ? `${t.toFixed(4)} ${time}` : t > 1}`;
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
      // ... and then, on the page itself, the embers and the headline they become.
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
      if (t >= TIME.end) return !stale && !firing && !flightScene.burning && moment() === last;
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
      // The lighter floats and the fire flickers, except in the page.
      const alive = snapping || (t > TIME.enter[0] && t < TIME.page) || flightScene.burning;
      const place = `${t} ${window.scrollY}`;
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
      [frames, person, field, act, burntShadow, blaze, heat, sparks, ember, emberPaint, engraving, ripple].forEach((item) => item.dispose());
      [paper.geometry, paper.material, wear, warm, neutral, sun].forEach((item) => item.dispose());
    },
  };
  return view;
}
