import { MathUtils, Vector3, type MeshStandardMaterial } from "three";
import { dipTip } from "@/three/brass";
import { createHeroView, type Intro, type IntroKit, type IntroSet } from "@/three/hero-view";
import { LINE } from "@/three/flight-path";
import { ramp } from "@/three/motion";
import { createAssembly } from "./assembly";
import { loadFrames, PHOTO, SNAP_FRAMES, type Frames } from "./frames";
import { createRedDot } from "./red-dot";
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

/** The full stop of JAYESH.PJ, counted from the J. */
const FULL_STOP = 6;
/** In millimetres from the muzzle: where the dot lands in the open chamber, and the edge of the slide that pushes it in. */
const CHAMBER = { x: 128, y: 8.4 };
const BREECH = 109;
const DOT = 9.6;

/** I turn to my name and snap my fingers. Once I am gone the name builds the pistol, and its full stop is the bullet. */
function createSnapIntro({ hero, photo, scene, paper, cast, figure, gun, laser, flyer, body }: IntroKit, frames: Frames, phoneFrames: boolean): Intro {
  const person = createSnapFigure(frames, paper.material);
  const ripple = createRipple();
  const assembly = gun && createAssembly(gun, phoneFrames);
  const dot = createRedDot(laser.red);
  if (gun) dipTip(body.geometry, (body.material as MeshStandardMaterial).color);
  scene.add(person.mesh, dot.mesh, ...(assembly ? [assembly.group] : []));

  let set: IntroSet;
  let camera: ReturnType<typeof createSnapCamera>;
  /** The photo on the page: left, top and page units per photo pixel. */
  let rest = { x: 0, y: 0, size: 1 };
  /** The same once he has turned. */
  let turned = rest;
  /** When the ripple reaches each letter, and how far it goes. */
  let hits: number[] = [];
  let range = 1;
  /** False only when the frames have failed: then the approved opening plays. */
  let active = true;
  const from = new Vector3();
  const target = new Vector3();

  /** Where the muzzle is while the pistol is built, where it fires, and where it is now. */
  const muzzle = { build: new Vector3(), fire: new Vector3(), now: new Vector3() };
  let mm = 1;
  const way = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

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
      mm = set.calibre / 8.9;
      muzzle.fire.set(set.path.muzzle, set.path.y(LINE.y), LINE.z * unit);
      camera = createSnapCamera({
        phone, width, height, distance, border, words, mm, muzzle: muzzle.fire, approved: set.path.camera(SNAP.dot[1]),
        person: { left: turned.x + REACH.left * size, top: turned.y - REACH.top * size },
      });

      muzzle.build.copy(camera.spot);
      // The stamp hangs in front of the letters, so the pieces stay behind it as well.
      const { stamp } = set;
      const covered = { ...words, right: Math.max(words.right, stamp.x + stamp.width / 2) };
      assembly?.place(letters, muzzle.build, mm, -set.depth, covered, 78 * unit);
      dot.mesh.material = set.dotInk.material;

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
      // Where nothing of an opening can be seen, the change is no jump.
      if (t < CHOOSE || t >= SNAP.handoff[1]) active = !frames.failed;
      const name = active ? "snap" : "current";
      if (hero.dataset.intro !== name) hero.dataset.intro = name;
    },
    solid: (t) => (active ? ramp(t, ...SNAP.solid) : null),
    camera: (t, approved) => (active ? camera.pose(t, approved) : approved),
    door: (t) => (active ? ramp(t, ...SNAP.door) : null),
    // From 0.3 on the approved version holds still by itself.
    calm: (t) => (active && t < 0.3 ? 1 - ramp(t, ...SNAP.calm) : 1),
    update({ t, line, face }) {
      const here = active && t >= SNAP.start && t < SNAP.gone;
      person.mesh.visible = here;
      person.shadow = here ? ramp(t, SNAP.start, 0.1) * (1 - ramp(t, 0.192, 0.218)) : 0;
      if (assembly) assembly.group.visible = false;
      dot.mesh.visible = false;
      // On a phone the pieces come down across the lines below the headline, so those step aside.
      const aside = active && set.phone && gun ? ramp(t, 0.2, 0.224) * (1 - ramp(t, 0.319, 0.33)) : 0;
      set.texts.forEach(({ material }, i) => (material.opacity = i ? 1 - aside : 1));
      if (!active) return;
      // The full stop has gone to be the bullet, and does not come back.
      const [leaves, lands] = gun ? SNAP.dot : SNAP.dotAlone;
      const stop = set.letters[FULL_STOP];
      if (t >= leaves) stop.mesh.visible = false;
      if (t >= SNAP.handoff[1]) return;

      // --- The photo on the page, until the frames take over: by then it is as flat as they are.
      figure.stand = 0;
      figure.blur = 0;
      figure.relief = set.photoHeight * 0.2 * (1 - ramp(t, 0.015, 0.045));
      figure.mesh.visible = t < SNAP.start;
      cast.material.opacity = 0.2 * (1 - ramp(t, SNAP.start, 0.1));
      cast.visible = t < 0.1;
      if (here) {
        // On a slow connection the photo of the page stands in until the first frame is here.
        const loaded = person.show(phoneFrames ? Math.max(1, Math.floor(frameAt(t) / 2)) : frameAt(t));
        person.mesh.visible = loaded;
        if (!loaded) {
          person.shadow = 0;
          figure.mesh.visible = true;
        }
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
      const { unit } = set;
      const { now } = muzzle;
      now.lerpVectors(muzzle.build, muzzle.fire, ramp(t, ...SNAP.load));
      const built = t >= SNAP.build[1];
      const closed = ramp(t, ...SNAP.close);
      if (gun && assembly) {
        assembly.group.visible = !here && !built;
        if (assembly.group.visible) assembly.update(t, now, mm);
        gun.group.visible = !here && built;
        gun.group.position.copy(now);
        gun.pistol.recoil = 1 - closed;
        from.copy(gun.laserFrom).multiplyScalar(gun.group.scale.x).add(now);
      } else {
        flyer.visible = false;
        from.copy(now);
      }

      // --- The dot: out of the name in one curve, down into the chamber, and in with the slide.
      if (t >= leaves && (!gun || closed < 1)) {
        const p = MathUtils.clamp((t - leaves) / (lands - leaves), 0, 1);
        const e = p * p * (2.2 - 1.2 * p);
        const size = gun ? DOT * mm : 1.24 * set.calibre;
        const [a, b, c, d] = way;
        a.set(stop.x, stop.y, -set.depth / 2);
        if (gun) d.set(now.x + CHAMBER.x * mm, now.y + CHAMBER.y * mm, now.z);
        else d.copy(now);
        b.set(a.x + (d.x - a.x) * 0.1, a.y + 0.72 * set.letters[0].height, 130 * unit);
        c.set(d.x, d.y + (gun ? 105 * mm : 150 * unit), d.z + (gun ? 30 * mm : 90 * unit));
        const u = 1 - e;
        dot.mesh.position.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * e).addScaledVector(c, 3 * u * e * e).addScaledVector(d, e * e * e);
        const small = ramp(p, 0.05, 0.75);
        dot.mesh.scale.set(MathUtils.lerp(stop.width, size, small), MathUtils.lerp(stop.height, size, small), MathUtils.lerp(set.depth, size, small));
        dot.round = ramp(p, 0.05, 0.6);
        if (gun) {
          // The breech of the closing slide takes it along into the barrel.
          const push = Math.min(CHAMBER.x, BREECH + gun.pistol.travel * (1 - closed) - DOT / 2);
          if (p === 1) dot.mesh.position.x = now.x + push * mm;
          dot.mesh.visible = closed < 0.98;
        } else {
          // It arrives as the plain red that flies on from here.
          set.dotInk.solid = 1 - ramp(p, 0.5, 1);
          dot.mesh.visible = true;
        }
      }

      const reach = MathUtils.clamp((t - SNAP.laser[0]) / (SNAP.laser[1] - SNAP.laser[0]), 0, 1);
      target.set(face, line.y - 10 * unit, line.z + 17 * unit);
      laser.update(from, target, here ? 0 : reach, unit);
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
      assembly?.dispose();
      dot.dispose();
      delete hero.dataset.intro;
    },
  };
}

/** The opening for HERO_INTRO = "snap". Everything it needs lives in this folder. */
export const createSnapView: typeof createHeroView = async (hero, canvas, renderer, story, mode) => {
  // Asked for at once, next to everything else the scene needs, so they are here before the first scroll.
  const phoneFrames = window.innerWidth < 900;
  const frames = loadFrames(SNAP_FRAMES, phoneFrames);
  try {
    return await createHeroView(hero, canvas, renderer, story, mode, (kit) => createSnapIntro(kit, frames, phoneFrames));
  } catch (error) {
    frames.dispose();
    throw error;
  }
};
