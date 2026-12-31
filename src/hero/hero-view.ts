import {
  AlwaysStencilFunc, CircleGeometry, DirectionalLight, EqualStencilFunc, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, ReplaceStencilOp, Shape, SRGBColorSpace, TextureLoader, Scene, Euler, ShadowMaterial, Vector3, type Material, type WebGLRenderer,
} from "three";
import { moveAnchors } from "@/story/anchors";
import { TIME, type createHeroStory } from "@/story/hero-story";
import { contentScroll, createPagePath, flightScroll, type PagePath } from "@/story/page-path";
import { loadBrass } from "@/three/brass";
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
const PREPARE = [0.3, 0.45, 0.6, 0.8, 0.98, TIME.go, TIME.go + 0.05, 1.35, TIME.pin - 0.04, 1.75, 2.05, 2.4];
/** How long a letter takes to become solid once the ripple has reached it. */
const POP = 0.06;
/** The card the full stop goes on as: width, height and thickness, in units of the flyer. */
const CARD = { wide: 1.42, tall: 2.4, thick: 0.022 };
/**
 * Thrown like a playing card: it lies almost flat, its long side along the way, and spins about
 * its own middle. `tilt` = how far its face leans towards the camera, so the picture can be seen.
 */
const THROWN = { tilt: 0.55, spin: 1.5 };
/** On the page it stands on one long edge and scores the paper. page-flight.ts has the same angle. */
const SCORING = new Quaternion().setFromEuler(new Euler(0, 0, -Math.PI / 2)).multiply(new Quaternion().setFromEuler(new Euler(1, 0, -Math.PI / 2)));

/** A card with round corners, lying in the page and centred. */
function cardGeometry() {
  const [w, h, r] = [CARD.wide / 2, CARD.tall / 2, 0.035];
  const shape = new Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h).absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w, h - r).absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w + r, h).absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -h + r).absarc(-w + r, -h + r, r, Math.PI, 1.5 * Math.PI, false);
  const geometry = new ExtrudeGeometry(shape, { depth: CARD.thick, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -CARD.thick / 2);
  // The picture covers each face once, from edge to edge.
  const [position, uv] = [geometry.getAttribute("position"), geometry.getAttribute("uv")];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / CARD.wide + 0.5, position.getY(i) / CARD.tall + 0.5);
  return geometry;
}

/**
 * One continuous take. The page opens as a plain website, and until he snaps the
 * canvas adds nothing to it but him, turning in his photo. The snap opens a round
 * hole in that page, from his fingers outwards: behind it is the stage, with the
 * name in solid letters. From there the full stop leads on. Everything is worked out from the scroll position.
 */
export async function createHeroView(
  hero: HTMLElement,
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  story: ReturnType<typeof createHeroStory>,
): Promise<View> {
  const { state } = story;
  const find = <T extends HTMLElement>(selector: string, root: ParentNode = hero) => root.querySelector<T>(selector)!;
  const title = find(".title");
  const stage = find(".portrait-stage");
  const photo = find<HTMLImageElement>(".portrait img");
  const about = find("#about-title", document);
  const { set: photos, ...frames } = loadFrames(window.innerWidth < 900 ? "phone" : "desktop");
  const pose = createPose(photos);
  // Asked for at once, next to everything else the scene needs, so they are here before the first scroll.
  const paper = new Mesh(new PlaneGeometry(9000, 9000), new ShadowMaterial({ color: "#111111", depthWrite: false }));
  const [brass, art, person] = await Promise.all([
    loadBrass(),
    new TextureLoader().loadAsync("/images/card-back.webp"),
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
  const key = createKeyLight(1400, 900);
  key.shadow.radius = 10;
  key.shadow.blurSamples = 12;
  const fill = new DirectionalLight("#ffffff", 1.5);
  fill.position.set(1, 0.15, 0.55);
  paper.receiveShadow = true;
  paper.renderOrder = -4;
  const field = createField(RED);
  art.colorSpace = SRGBColorSpace;
  art.anisotropy = renderer.capabilities.getMaxAnisotropy();
  // Dark red with gold drawn on it, on both faces, and a plain edge.
  const cardFace = new MeshStandardMaterial({ map: art, roughness: 0.5, metalness: 0, envMap: neutral, envMapIntensity: 0.7 });
  const cardEdge = new MeshStandardMaterial({ color: "#4a0f10", roughness: 0.6, metalness: 0, envMap: neutral, envMapIntensity: 0.7 });
  const dot = createRedDot(cardEdge);
  const ripple = createRipple();
  // The stage is only drawn where this circle has been: it writes the mark the stage's materials ask for.
  const hole = new Mesh(
    new CircleGeometry(1, 128),
    new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilFunc: AlwaysStencilFunc, stencilRef: 1, stencilZPass: ReplaceStencilOp }),
  );
  hole.renderOrder = -100;
  hole.frustumCulled = false;
  const behindHole = (material: Material, on: boolean) => {
    material.stencilWrite = on;
    material.stencilFunc = on ? EqualStencilFunc : AlwaysStencilFunc;
    material.stencilRef = 1;
  };
  // The full stop as a card, once it is on its way.
  const flyer = new Group();
  const body = new Mesh(cardGeometry(), [cardFace, cardEdge]);
  body.castShadow = true;
  flyer.add(body);
  flyer.traverse((part) => part.layers.enable(LOOSE));
  [key, fill].forEach((light) => light.layers.enable(LOOSE));
  scene.add(key, key.target, fill, paper, field.mesh, person.mesh, flyer, dot.mesh, hole);
  const flightScene = createPageFlight(body, CARD.tall, warm);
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
    // Where he stands once the plain page is gone.
    const place = stage.getBoundingClientRect();
    const [sx, sy] = page(snap(place.left), snap(place.top));
    const staged = { x: sx, y: sy, size: (snap(place.bottom) - snap(place.top)) / PHOTO.height };
    const wall = 0.11 * PHOTO.height * staged.size;
    const size = staged.size * CLOSER;
    // Far enough to the right that the raised hand stays clear of the name.
    const clear = words.right + 0.03 * width;
    const turned = phone ? staged : {
      size,
      x: Math.max(staged.x - 0.02 * PHOTO.width * size, clear - REACH.left * size),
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

    // --- The card's line: along the name, high in the letters, half sunk into their front.
    const mm = (tall / 205) * (phone ? 1.24 : 1.12);
    const calibre = 25 * mm;
    const line = { y: words.bottom + 0.7 * tall, z: 0 };
    const first = letters[0];
    const hit = first.x + first.width / 2;
    const fire = words.right + tall * (phone ? 0.24 : 0.34);
    const flight = curve([
      [TIME.go, fire], [TIME.go + 0.05, lerp(fire, words.right, 0.7)], [TIME.hit, hit], [TIME.pin, hit - 0.8 * tall], [TIME.pin + 0.2, hit - 1.5 * tall],
    ]);
    const bullet = (t: number) => flight(t)[0];
    const path = createCamera({
      phone, width, height, hero: box.height, distance, words, mm, line, bullet,
      person: { left: turned.x + REACH.left * turned.size, top: turned.y - REACH.top * turned.size - (phone ? SINK * box.height : 0) },
    });
    const pieceInk = ink.clone(0.75, 0.95);
    pieceInk.solid = 1;
    const pierce = createPierce(letters.filter((_, i) => i > 0 && i !== FULL_STOP), line.y, line.z, CARD.tall * calibre, pieceInk.material);
    const broken = createBreak(first, depth, pieceInk.material, line.y, phone ? 34 : 46);
    const group = new Group().add(...letters.map(({ mesh }) => mesh), role, pierce.group, broken.group);
    scene.add(group);

    /** Where the card waits before it sets off. */
    const start = new Vector3(path.start.x, path.start.y, line.z);
    dot.mesh.material = dotInk.material;
    paper.position.z = -wall;
    flyer.scale.setScalar(calibre);

    // --- What casts shadows before the hit: the name and the waiting card. The map is just fine enough for that.
    const [low, far] = [words.bottom - 0.1 * tall, path.start.x + 3 * calibre];
    const reach = { x: (words.left + far) / 2, y: (words.top + low) / 2, spread: Math.max(far - words.left, words.top - low) * 0.56 };
    const map = reach.spread > 420 ? 1024 : 512;
    if (key.shadow.mapSize.x !== map) {
      key.shadow.mapSize.setScalar(map);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }

    // --- The ripple: from his fingers, where they are in the photo of the plain page, over everything.
    const fingers = new Vector3(rest.x + photos.fingers.x * rest.size, rest.y - photos.fingers.y * rest.size, 0);
    const middle = new Vector3((words.left + words.right) / 2, (words.top + words.bottom) / 2, 0);
    ripple.place(fingers, middle, 0.16 * tall);
    const range = Math.max(
      ...letters.map((l) => Math.hypot(l.x - fingers.x, l.y - fingers.y) + 0.4 * tall),
      // The corners of the window too, with room for the camera's step aside.
      ...[-1, 1].flatMap((h) => [-1, 1].map((v) => 1.12 * Math.hypot((h * width) / 2 - fingers.x, (v * height) / 2 - fingers.y))),
    );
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
      phone, width, height, box, distance, unit, depth, tall, ink, dotInk, pieceInk, fingers, letters, role, rest, turned, wall, mm, line, calibre, bullet, path, pierce, broken, start, range, answers, headline, reach,
      stop, heroHeight: box.height,
      /** Where the card passes the finished headline, in document pixels. */
      beside: [phone ? width - 26 : Math.min(edge + 0.03 * width, width - 40), (about.getBoundingClientRect().top + last.bottom) / 2 + contentScroll()] as [number, number],
      bulletLength: phone ? 62 : 90,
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
    page = createPagePath(set.beside, story.scrollOf(TIME.page + 0.04), set.bulletLength * 0.4);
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
  let sinceHit = 100;
  let size = "";
  let last = "";
  /** Everything a frame of the page part depends on. */
  const moment = () => `${window.scrollY} ${state.scroll.toFixed(2)} ${state.now}`;
  const point = new Vector3();
  const target = new Vector3();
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

  /**
   * The full stop: out of the name in one curve, flattening into a card. It turns over once on the
   * way; the first time it is seen edge on, the red block has become the card with its picture.
   */
  const moveDot = (t: number) => {
    const { stop, mm, tall, depth, calibre, dotInk, start } = set;
    const [leaves, lands] = TIME.dot;
    dot.mesh.visible = false;
    if (t < leaves || t >= TIME.go) return;
    const p = clamp((t - leaves) / (lands - leaves), 0, 1);
    const e = p * p * (2.2 - 1.2 * p);
    const [a, b, c, d] = way;
    a.set(stop.x, stop.y, -depth / 2);
    d.copy(start);
    b.set(a.x + (d.x - a.x) * 0.12, a.y + 0.75 * tall, 0.6 * tall);
    c.set(d.x, d.y + 0.4 * tall, d.z + 24 * mm);
    const u = 1 - e;
    dot.mesh.position.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * e).addScaledVector(c, 3 * u * e * e).addScaledVector(d, e * e * e);
    const shrink = ramp(p, 0.03, 0.4);
    const turn = 2 * Math.PI * ramp(p, 0.22, 0.8);
    const card = turn >= Math.PI / 2;
    dot.mesh.visible = !card;
    flyer.visible = card;
    flyer.position.copy(dot.mesh.position);
    // It ends the turn lying the way it will be thrown.
    const lie = ramp(p, 0.55, 1);
    flyer.rotation.set(-(Math.PI / 2 - THROWN.tilt) * lie, turn, (Math.PI / 2) * lie);
    dot.mesh.scale.set(lerp(stop.width, CARD.wide * calibre, shrink), lerp(stop.height, CARD.tall * calibre, shrink), lerp(depth, CARD.thick * calibre, shrink));
    dot.mesh.rotation.copy(flyer.rotation);
    // It arrives as the plain red that goes on from here.
    dotInk.solid = 1;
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
    sinceHit = 100;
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

      // --- The page after the hero: dividers, lists, cards and the full stop follow the card.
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
      const { letters, line, tall, calibre, pierce, broken, headline, width, height, distance, rest, turned, bullet } = set;

      // One jolt per pass, forwards only, and never when a link jumps straight past it.
      sinceHit = before < TIME.hit && t >= TIME.hit && t - before < 0.25 ? 0 : sinceHit + delta;
      before = t;

      // Until the first scroll the name is the real text; the letters then start as its exact, flat copy.
      const act = t > 0.004 ? "3d" : "page";
      if (hero.dataset.act !== act) hero.dataset.act = act;

      // --- Camera: only the path and the hit.
      const jolt = Math.exp(-sinceHit * 8) * Math.sin(sinceHit * 18);
      const view = set.path.pose(t);
      camera.look(0, jolt * 7, view.slice(0, 3) as V3, view.slice(3, 6) as V3, view[6] + jolt * 0.005, lift);

      // --- Him, in front of the field. His shadow falls away from the cursor.
      const here = t < TIME.gone;
      person.mesh.visible = here;
      if (here) {
        const calm = 1 - ramp(t, TIME.turn[0], TIME.turn[1]);
        const light = { x: eased.x * 0.42 * calm, y: eased.y * 0.3 * calm };
        person.show(pose.photo(t), renderer);
        // In his photo until the snap. Then he steps out of it, onto the stage.
        const go = ramp(wave, TIME.snap + 0.005, TIME.snap + 0.13);
        const mix = (key: "x" | "y" | "size") => lerp(rest[key], turned[key], go);
        person.place(mix("x"), mix("y") - (set.phone ? SINK * set.heroHeight * ramp(t, TIME.leave[0], TIME.leave[1]) : 0), mix("size"), set.wall, light);
      }
      // In the plain photo he has no shadow. It falls as he steps out.
      person.shadow = here ? SHADE * ramp(wave, TIME.snap, TIME.snap + 0.1) * (1 - ramp(t, TIME.leave[1] - 0.09, TIME.leave[1])) : 0;

      // --- The hole in the plain page: as far as the ripple has come. Before the snap none of the stage is drawn.
      const [begin, end] = TIME.ripple;
      const opened = clamp((wave - begin) / (end - begin), 0, 1);
      const world = opened <= 0 ? "plain" : opened < 1 ? "turning" : "3d";
      const radius = set.range * opened;
      hole.visible = world === "turning";
      hole.position.copy(set.fingers);
      hole.scale.setScalar(Math.max(radius, 0.001));
      for (const material of [set.ink.material, set.dotInk.material, set.pieceInk.material, set.role.material, field.mesh.material]) behindHole(material, world !== "3d");
      person.reveal(set.fingers.x, set.fingers.y, world === "3d" ? 1e9 : radius);
      if (world === "turning") {
        // The same circle for the HTML of the plain page.
        point.copy(set.fingers).project(camera);
        const [cx, cy] = [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height + lift];
        point.copy(set.fingers).setX(set.fingers.x - radius).project(camera);
        hero.style.setProperty("--hole-x", `${cx.toFixed(1)}px`);
        hero.style.setProperty("--hole-y", `${cy.toFixed(1)}px`);
        hero.style.setProperty("--hole", `${Math.max(0, cx - ((point.x + 1) / 2) * width).toFixed(1)}px`);
      }
      if (hero.dataset.world !== world) hero.dataset.world = world;

      // --- The red field: from behind him into the name. From there on it is the full stop.
      const drawn = clamp((t - TIME.field[0]) / (TIME.field[1] - TIME.field[0]), 0, 1);
      field.update(drawn, camera.position);
      // From 0.87 on it has left the wall, and the wall gets its shadow back.
      person.clean(field.mesh, drawn < 0.87 ? ramp(drawn, 0.05, 0.45) : 0);
      field.mesh.visible = drawn < 1;

      // --- Letters: flat ink until the ripple of the snap reaches them. Each one then springs out to its
      // full thickness, and later gives way like a key as the card rolls over it.
      const solid = ramp(wave, TIME.solid[0], TIME.solid[0] + POP);
      const settled = ramp(t, TIME.field[1], TIME.field[1] + 0.12);
      set.ink.solid = solid;
      // The full stop stays flat until the field has landed on it, so nothing jumps.
      set.dotInk.solid = settled;
      paper.material.opacity = SHADE * ramp(wave, ...TIME.solid);
      const flight = bullet(t);
      const rolling = t > TIME.go && t < TIME.pin;
      letters.forEach((letter, i) => {
        const s = (wave - set.answers[i]) / 0.12;
        const answer = s > 0 && s < 1.2 ? Math.sin(s * 15) * Math.exp(-s * 3.6) * (1 - ramp(s, 0.8, 1.2)) : 0;
        // Out past its thickness and back: the moment the page stops being flat.
        const q = clamp((wave - set.answers[i]) / POP, 0, 1) - 1;
        const thick = 1 + 2.70158 * q * q * q + 1.70158 * q * q;
        // A shiver as the card goes through.
        const near = rolling ? Math.exp(-(((flight - letter.x) / (0.3 * tall)) ** 2)) * Math.sin(t * 210 + i) : 0;
        letter.mesh.position.set(letter.x, letter.y, answer * 0.03 * tall);
        letter.mesh.rotation.set(answer * 0.05 + near * 0.008, answer * 0.075 + near * 0.014, near * 0.006);
        letter.mesh.scale.z = Math.max(i === FULL_STOP ? settled : thick, 0.0001);
        letter.mesh.visible = act === "3d";
      });
      if (t >= TIME.dot[0]) letters[FULL_STOP].mesh.visible = false;
      set.role.material.opacity = 1 - ramp(wave, TIME.field[0] - 0.02, TIME.field[0] + 0.08);
      set.role.visible = act === "3d" && set.role.material.opacity > 0;

      // --- The full stop: out of the name, then through it as a thrown card, and down with the pieces.
      pierce.update(flight - (CARD.tall / 2) * calibre, t > TIME.go);
      moveDot(t);
      if (t < TIME.dot[0] || t >= TIME.page) flyer.visible = false;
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
      if (t >= TIME.go) {
        flyer.visible = t < TIME.page;
        flyer.position.copy(point);
        flyer.rotation.set(-(Math.PI / 2 - THROWN.tilt), 0, Math.PI / 2 + (set.start.x - flight) / (THROWN.spin * calibre));
        // Out of the name it rights itself onto its edge, as it goes on down the page.
        flyer.quaternion.slerp(SCORING, drop);
      }
      // (It tumbles along the name, and lies flat in the page by the time it goes on down.)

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
      const moving = (t > TIME.dot[0] && t < TIME.dot[1] + 0.01) || t > TIME.go;
      const casting = `${set.width} ${clamp(wave, TIME.solid[0], TIME.solid[1] + POP).toFixed(4)} ${settled.toFixed(3)} ${moving ? t.toFixed(4) : t > TIME.go}`;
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
      // Only the snap and the hit go on by themselves.
      const alive = snapping || sinceHit < 1;
      // While he raises his hand, a new photo is the only change there is.
      const quiet = t > TIME.turn[1] && t < TIME.snap - 0.01;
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
      delete hero.dataset.world;
      ["--hole-x", "--hole-y", "--hole"].forEach((name) => hero.style.removeProperty(name));
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      set.dispose();
      [frames, person, field, dot, ripple].forEach((item) => item.dispose());
      [body.geometry, art, cardFace, cardEdge, hole.geometry, hole.material, paper.geometry, paper.material].forEach((item) => item.dispose());
      [brass.bullet, brass.casing, brass.coin, warm, neutral, key].forEach((item) => item.dispose());
    },
  };
  return view;
}
