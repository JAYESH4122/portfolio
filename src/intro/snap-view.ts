import { MathUtils, Vector3 } from "three";
import { createHeroView, type Intro, type IntroKit, type IntroSet } from "@/three/hero-view";
import { ramp } from "@/three/motion";
import { loadFrames, PHOTO, SNAP_FRAMES } from "./frames";
import { createRipple } from "./ripple";
import { createSnapCamera } from "./snap-camera";
import { createSnapFigure } from "./snap-figure";
import { CHOOSE, frameAt, SNAP } from "./snap-timing";

/** Below this line of the photos there is only filler. It stays under the black border. */
const JACKET_ENDS = 925;
/** How far his hand reaches to the left in any frame, and the top of his cap. */
const REACH = { left: -132, top: -38 };
/** He comes a little closer while he turns. Then he stands further right, so the raised arm has room. */
const CLOSER = 1.05;
const ASIDE = { desktop: 130, phone: 105 };

/** I turn to my name and snap my fingers; the camera leaves me and joins the approved path. */
function createSnapIntro({ hero, photo, scene, paper, cast, figure, gun, laser, flyer }: IntroKit): Intro {
  const phoneFrames = window.innerWidth < 900;
  const frames = loadFrames(SNAP_FRAMES, phoneFrames);
  const person = createSnapFigure(frames, paper.material);
  const ripple = createRipple();
  scene.add(person.mesh);

  let set: IntroSet;
  let camera: ReturnType<typeof createSnapCamera>;
  /** The photo on the page: left, top and page units per photo pixel. */
  let rest = { x: 0, y: 0, size: 1 };
  /** The same once he has turned. */
  let turned = rest;
  /** When the ripple reaches each letter, and how far it goes. */
  let hits: number[] = [];
  let range = 1;
  let active = false;
  const from = new Vector3();
  const target = new Vector3();

  /** Muzzle x while the pistol (clean mode: the dot) comes in by itself. */
  const arrive = (t: number) => {
    const enter = ramp(t, ...SNAP.enter);
    return { enter, x: set.path.muzzle + (1 - enter) * 460 * set.unit };
  };

  return {
    place(next) {
      set = next;
      const { phone, unit, distance, width, height, box, border, letters } = set;
      const snap = (value: number) => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;
      const rect = photo.getBoundingClientRect();
      const [left, top] = [snap(rect.left), snap(rect.top)];
      rest = { x: left - box.left - width / 2, y: height / 2 - (top - box.top), size: (snap(rect.bottom) - top) / PHOTO.height };
      const size = rest.size * CLOSER;
      turned = {
        size,
        x: rest.x + (phone ? ASIDE.phone : ASIDE.desktop) * rest.size,
        // The end of the jacket meets the line where the photo met the border.
        y: rest.y - PHOTO.height * rest.size + JACKET_ENDS * size,
      };
      const words = {
        left: Math.min(...letters.map((l) => l.x - l.width / 2)),
        right: Math.max(...letters.map((l) => l.x + l.width / 2)),
        top: Math.max(...letters.map((l) => l.y + l.height / 2)),
        bottom: Math.min(...letters.map((l) => l.y - l.height / 2)),
      };
      camera = createSnapCamera({
        phone, width, height, distance, border, words,
        person: { left: turned.x + REACH.left * size, top: turned.y - REACH.top * size },
      });

      const [fx, fy] = SNAP_FRAMES.hands[0];
      from.set(turned.x + fx * size, turned.y - fy * size, 0);
      target.set((words.left + words.right) / 2, (words.top + words.bottom) / 2, 0);
      ripple.place(from, target, 26 * unit);
      const reach = letters.map((letter) => Math.hypot(letter.x - from.x, letter.y - from.y));
      range = Math.max(...reach) + 60 * unit;
      const [start, end] = SNAP.ripple;
      // On a phone the hand is below the headline; the letters still answer from right to left.
      hits = letters.map((letter, i) => {
        const share = phone ? 0.25 + (0.7 * (words.right - letter.x)) / (words.right - words.left) : reach[i] / range;
        return start + (end - start) * share;
      });
    },
    choose(t) {
      if (t < CHOOSE) active = frames.ready;
      const name = active ? "snap" : "current";
      if (hero.dataset.intro !== name) hero.dataset.intro = name;
    },
    solid: (t) => (active ? ramp(t, ...SNAP.solid) : null),
    camera: (t, approved) => (active ? camera(t, approved) : approved),
    // From 0.3 on the approved version holds still by itself.
    calm: (t) => (active && t < 0.3 ? 1 - ramp(t, ...SNAP.calm) : 1),
    update({ t, line, face }) {
      const here = active && t >= SNAP.start && t < SNAP.gone;
      person.mesh.visible = here;
      person.shadow = here ? ramp(t, SNAP.start, 0.1) * (1 - ramp(t, 0.192, 0.218)) : 0;
      if (!active || t >= SNAP.handoff[1]) return;

      // --- The photo on the page, until the frames take over: by then it is as flat as they are.
      figure.stand = 0;
      figure.blur = 0;
      figure.relief = set.photoHeight * 0.2 * (1 - ramp(t, 0.015, 0.045));
      figure.mesh.visible = t < SNAP.start;
      cast.material.opacity = 0.2 * (1 - ramp(t, SNAP.start, 0.1));
      cast.visible = t < 0.1;
      if (here) {
        person.show(phoneFrames ? Math.max(1, Math.floor(frameAt(t) / 2)) : frameAt(t));
        const go = ramp(t, SNAP.start, 0.09);
        const mix = (key: "x" | "y" | "size") => MathUtils.lerp(rest[key], turned[key], go);
        person.place(mix("x"), mix("y"), mix("size"), 115 * set.unit);
      }

      // --- Every letter trembles once as the ripple goes by, and so does the stamp.
      const tremble = (hit: number) => {
        const s = (t - hit) / 0.03;
        return s > 0 ? Math.sin(s * 15) * Math.exp(-s * 3.6) * (1 - ramp(s, 0.8, 1.2)) : 0;
      };
      set.letters.forEach(({ mesh }, i) => {
        const shake = tremble(hits[i]);
        mesh.rotation.x += shake * 0.05;
        mesh.rotation.y += shake * 0.075;
        mesh.position.z += shake * 5 * set.unit;
      });
      set.stamp.group.rotation.z += tremble(SNAP.ripple[0] + 0.004) * 0.05;

      // --- The pistol: never while he is there.
      const { enter, x } = arrive(t);
      const shown = !here && enter > 0;
      if (gun) {
        gun.group.visible = shown;
        gun.group.position.x = x;
        from.copy(gun.laserFrom).multiplyScalar(gun.group.scale.x).add(gun.group.position);
      } else {
        flyer.visible = shown;
        flyer.position.x = x;
        from.copy(flyer.position);
      }
      const { unit } = set;
      const reach = MathUtils.clamp((t - SNAP.laser[0]) / (SNAP.laser[1] - SNAP.laser[0]), 0, 1);
      target.set(face, line.y - 10 * unit, line.z + 17 * unit);
      laser.update(from, target, shown ? reach : 0, unit);
    },
    after(renderer, view, t) {
      if (!active) return;
      const s = (t - SNAP.ripple[0]) / (SNAP.ripple[1] - SNAP.ripple[0]);
      // It becomes visible just outside the hand and fades at the first letter.
      if (s > 0 && s < 1) ripple.draw(renderer, view, range * s, ramp(s, 0.02, 0.1) * (1 - ramp(s, 0.72, 1)));
    },
    dispose() {
      frames.dispose();
      person.dispose();
      ripple.dispose();
      delete hero.dataset.intro;
    },
  };
}

/** The opening for HERO_INTRO = "snap". Everything it needs lives in this folder. */
export const createSnapView: typeof createHeroView = (hero, canvas, renderer, story, mode) =>
  createHeroView(hero, canvas, renderer, story, mode, createSnapIntro);
