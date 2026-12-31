import {
  DirectionalLight, Euler, Group, MathUtils, Matrix4, Mesh, PlaneGeometry, Quaternion, Scene, ShadowMaterial, Vector3, type WebGLRenderer,
} from "three";
import { moveAnchors } from "@/story/anchors";
import { TIME, type createHeroStory } from "@/story/hero-story";
import { contentScroll, createPagePath, flightScroll, type PagePath } from "@/story/page-path";
import { createCards, paintDeck, paintJack } from "@/three/cards";
import { createHeadline } from "@/three/headline";
import { createInk } from "@/three/ink";
import { createLetter, measureLetters, type Letter } from "@/three/letters";
import { createLogos } from "@/three/logos";
import { ramp, type V3 } from "@/three/motion";
import { createPageFlight } from "@/three/page-flight";
import { paintText } from "@/three/paint";
import type { View } from "@/three/stage";
import { createKeyLight, createStudio, KEY } from "@/three/studio";
import { loadWear } from "@/three/wear";
import { WindowCamera } from "@/three/window-camera";
import { createCamera } from "./camera";
import { createField } from "./field";
import { loadFrames, PHOTO } from "./frames";
import { createPerson, PERSON } from "./person";
import { createRipple } from "./ripple";
import { createPose } from "./timing";
import { createTrick, layout, type Stage } from "./trick";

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
const PREPARE = [0.3, 0.45, 0.6, 0.8, 1.1, 1.35, 1.6, TIME.blow + 0.08, TIME.over + 0.02, 2.2, 2.4, 2.65, 2.8];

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
  const ripple = createRipple();
  // One card for every skill, and me as the Jack.
  const { fontFamily } = getComputedStyle(title);
  const deck = await paintDeck(renderer, [...document.querySelectorAll(".skills")], fontFamily);
  const court = paintJack(renderer, photo, fontFamily);
  const cards = createCards(deck.sheet, deck.skills + 1, neutral);
  const jack = createCards(court, 1, neutral);
  // Behind the shadows on the wall, like the wall they were.
  cards.mesh.renderOrder = jack.mesh.renderOrder = -5;
  scene.add(sun, sun.target, fill, paper, field.mesh, person.mesh, cards.mesh, jack.mesh);
  const flightScene = createPageFlight(neutral, court);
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

    // --- The red wall. Past the edges of the screen, so none of them shows when the camera moves.
    const area = find(".hero-field").getBoundingClientRect();
    const [left, top] = page(area.left, area.top);
    const over = 0.12 * width;
    const red = { left: phone ? left - over : left, top: phone ? top : top + over, right: left + area.width + over, bottom: top - area.height - over };
    field.place(red, wall + 0.5, distance);

    // --- The trick. The camera shows it.
    const fingers = new Vector3(turned.x + photos.fingers.x * turned.size, turned.y - photos.fingers.y * turned.size, 0);
    const stage: Stage = { phone, field: red, behind: wall + 0.5, distance, fingers, words, depth, ground: height / 2 - box.height, width };
    const spots = layout(stage);
    const path = createCamera({
      phone, width, height, hero: box.height, distance, words, spots,
      person: { left: turned.x + REACH.left * turned.size, top: turned.y - REACH.top * turned.size - (phone ? SINK * box.height : 0) },
    });
    const group = new Group().add(...letters.map(({ mesh }) => mesh), role);
    scene.add(group);

    paper.position.z = -wall;

    // --- What casts shadows: the name and the cards. The map is just fine enough for that.
    const { fan } = spots;
    const [low, far] = [fan.y + Math.cos(fan.open) * fan.reach - fan.card, Math.max(spots.jack.x + spots.jack.w * 0.6, words.right + 0.8 * tall)];
    const near = words.left - 0.8 * tall;
    const reach = { x: (near + far) / 2, y: (words.top + 0.6 * tall + low) / 2, spread: Math.max(far - near, words.top + 0.6 * tall - low) * 0.56 };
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
    const headline = createHeadline(about, ink, neutral, distance, width - 6);
    const trick = createTrick(deck, cards, jack, stage, headline.dealt);
    return {
      phone, width, height, box, distance, tall, ink, dotInk, letters, role, rest, turned, wall, path, range, answers, headline, trick, reach, heroHeight: box.height,
      /** How wide the Jack is on its way down the page. */
      size: phone ? 30 : clamp(width * 0.032, 34, 54),
      dispose() {
        scene.remove(group);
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
  const turn = new Quaternion();
  const upright = new Quaternion();
  const euler = new Euler();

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
   * resting camera. From TIME.over on the cards live there.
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
    render(_renderer, time) {
      const { now: t, wave } = state;
      if (stale) measurePage();
      // The canvas stays put when the hero is let go, so its picture is lifted along with it.
      const top = canvas.getBoundingClientRect().top;
      const lift = Math.max(0, top - hero.getBoundingClientRect().top);
      const onPage = (left: number, y: number): [number, number] => [left - set.box.left - set.width / 2, set.height / 2 - (y - top)];

      // --- The page after the hero: dividers, lists, cards and the full stop follow the Jack.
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
        flightScene.update(page, along, set.headline.seat, set.size, (x, y) => onPage(x, y - flown), set.distance);
        renderer.clearDepth();
        renderer.render(flightScene.scene, pageCamera);
      };
      last = moment();
      if (t >= TIME.end && lift >= set.heroHeight) {
        set.headline.show();
        drawFlight();
        return;
      }
      const { letters, tall, headline, trick, width, height, rest, turned } = set;

      // Until the first scroll the name is the real text; the letters then start as its exact copy.
      const act = t > 0.004 ? "3d" : "page";
      if (hero.dataset.act !== act) hero.dataset.act = act;

      const view = set.path.pose(t);
      camera.look(0, 0, view.slice(0, 3) as V3, view.slice(3, 6) as V3, view[6], lift);

      // --- The wall steps back once the last cards have left it, so they can fly behind the name, and comes back after them.
      const wall = lerp(set.wall, Math.max(set.wall, trick.room), ramp(t, 0.6, 0.78) * (1 - ramp(t, TIME.blow + 0.04, TIME.pin)));
      paper.position.z = -wall;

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

      field.mesh.visible = t < TIME.field[0];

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
        letter.mesh.visible = act === "3d";
      });
      set.role.material.opacity = 1 - ramp(wave, TIME.field[0] - 0.02, TIME.field[0] + 0.08);
      set.role.visible = act === "3d" && set.role.material.opacity > 0;

      // --- The cards. In the end they belong to the page: each becomes a letter of the headline, and the Jack sits down behind it.
      const paged = t >= TIME.over;
      const parent = paged ? headline.scene : scene;
      if (cards.mesh.parent !== parent) parent.add(cards.mesh, jack.mesh);
      if (paged) bridge(camera.position.distanceTo(target.set(view[3], view[4], view[5])), lift);
      const onHeadline = (x: number, y: number) => onPage(x, y - contentScroll());
      headline.update(t, paged ? target.set(view[3], view[4], -wall).applyMatrix4(toPage).z : 0);
      trick.update(t, time, paged ? toPage : null, onHeadline, headline.print);
      trick.jack(t, time, paged ? toPage : null, (pose, look) => {
        if (!paged) return;
        const { seat } = headline;
        const go = ramp(t, TIME.over, TIME.land[1] - 0.03);
        const [x, y] = onHeadline(seat.x, seat.y);
        pose.place.lerp(target.set(x, y, 3), go);
        pose.place.z += Math.sin(Math.PI * go) * 1.1 * tall;
        pose.turn.slerp(upright, go).multiply(turn.setFromEuler(euler.set(0, 0, -Math.PI * 2 * go)));
        [pose.w, pose.h] = [lerp(pose.w, seat.w, go), lerp(pose.h, seat.h, go)];
        look.lit = 0.45;
      });

      // --- Shadows. The light stands still over everything that casts one.
      aimLight(target.set(set.reach.x, set.reach.y, 0), set.reach.spread);
      const moving = t > TIME.field[0] && t < TIME.over + 0.02;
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
      // ... and then, on the page itself, the cards and the headline they are dealt as.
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
      // The cards never quite stand still, except in the page.
      const alive = snapping || (t > TIME.field[0] && t < TIME.over);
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
      [frames, person, field, cards, jack, deck.sheet.map, court.map, ripple].forEach((item) => item.dispose());
      [paper.geometry, paper.material, wear, warm, neutral, sun].forEach((item) => item.dispose());
    },
  };
  return view;
}
