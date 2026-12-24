import { MathUtils, Vector3 } from "three";
import { createHeroView, type Intro, type IntroKit, type IntroSet } from "@/three/hero-view";
import { ramp } from "@/three/motion";
import { loadFrames, PHOTO, PX_PER_MM, TURN_FRAMES } from "./frames";
import { BEAT, CHOOSE } from "./timing";
import { createTurnCamera } from "./turn-camera";
import { createTurnFigure } from "./turn-figure";

const { lerp } = MathUtils;
/** From the palm to the muzzle, in millimetres, with the barrel level and pointing left. */
const MUZZLE = { x: -150, y: 77 };
/** A point in the middle of the chest, in photo pixels: the figure is led by it on its way. */
const CHEST = [340, 480] as const;
/** The T of PORTFOLIO: the first letter that is still in the frame when the laser comes on. */
const SWEEP_FROM = 12;
const LAST_O = 17;

/** I turn, aim and fire: replaces the approved opening until the camera has joined the bullet. */
function createTurnIntro({ hero, photo, scene, paper, cast, figure, gun, laser, flyer, mode }: IntroKit): Intro {
  const frames = loadFrames(TURN_FRAMES[mode], window.innerWidth < 900);
  const turn = createTurnFigure(frames);
  turn.group.visible = false;
  scene.add(turn.group);
  // The wall only catches shadows. Without this it would cut into a figure that stands close to it.
  paper.material.depthWrite = false;

  let set: IntroSet;
  let camera: ReturnType<typeof createTurnCamera>;
  /** The photo on the page: left, top and world units per photo pixel. */
  let rest = { x: 0, y: 0, size: 1 };
  let active = false;
  const side = new Vector3();
  const pin = new Vector3();
  const hold = new Vector3();
  const muzzle = new Vector3();
  const from = new Vector3();
  const target = new Vector3();
  const way = new Vector3();

  return {
    place(next) {
      set = next;
      const { phone, unit, distance, width, height, box, path } = set;
      camera = createTurnCamera({ phone, unit, distance, aspect: width / height, x: path.x, y: path.y });
      const snap = (value: number) => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;
      const rect = photo.getBoundingClientRect();
      const [left, top] = [snap(rect.left), snap(rect.top)];
      rest = { x: left - box.left - width / 2, y: height / 2 - (top - box.top), size: (snap(rect.bottom) - top) / PHOTO.height };
    },
    choose(t) {
      if (t < CHOOSE) active = frames.ready;
      if ((hero.dataset.intro === "turn") !== active) hero.dataset.intro = active ? "turn" : "current";
    },
    solid: (t) => (active ? ramp(t, ...BEAT.solid) : null),
    camera: (t, approved) => (active ? camera(t, approved) : approved),
    update({ t, time, kick, view, line, face }) {
      const playing = active && t >= BEAT.start && t < BEAT.handoff[1];
      turn.group.visible = playing;
      // Whatever a jump has left behind: the approved size and direction.
      gun?.group.rotation.set(0, 0, 0);
      gun?.group.scale.setScalar(set.calibre / 8.9);
      flyer.scale.setScalar(set.calibre);
      if (!active || t >= BEAT.handoff[1]) return;
      // --- Standby: the photo, as it is.
      figure.stand = 0;
      figure.blur = 0;
      figure.mesh.visible = t < BEAT.start + 0.008;
      cast.material.opacity = 0.2 * (1 - ramp(t, 0.06, 0.13));
      cast.visible = t < 0.13;
      laser.group.visible = false;
      if (gun) gun.group.visible = false;
      else if (t < 0.366) flyer.visible = false;
      if (!playing) return;

      // --- The figure: from its place on the page to its place behind the pistol.
      const { path, unit, calibre, letters } = set;
      const at = MathUtils.clamp((t - BEAT.frames[0]) / (BEAT.frames[1] - BEAT.frames[0]), 0, 1) * frames.last;
      const hand = turn.show(at);
      turn.opacity = ramp(t, BEAT.start, BEAT.start + 0.008);
      side.setFromMatrixColumn(view.matrixWorld, 0).setY(0).normalize();
      const mm = calibre / 8.9;
      const full = mm / PX_PER_MM;
      const end = frames.hand(frames.last, frames.last, 0);
      hold.set(path.muzzle - (gun ? MUZZLE.x * mm : 0), line.y - (gun ? MUZZLE.y * mm : 0), line.z);
      const go = ramp(t, ...BEAT.approach);
      const size = rest.size * (full / rest.size) ** go;
      // Both ends are places for the chest; at the end this is exactly "hand on the grip".
      pin.copy(hold).addScaledVector(side, (CHEST[0] - end[0]) * full);
      pin.y -= (CHEST[1] - end[1]) * full;
      from.set(rest.x + CHEST[0] * rest.size, rest.y - CHEST[1] * rest.size, 0);
      pin.lerpVectors(from, pin, go);
      if (gun) pin.x += kick * 7 * mm;
      // Depth follows the hand, which is what touches the pistol.
      const grip = from.copy(pin).addScaledVector(side, (hand[0] - CHEST[0]) * size);
      grip.y -= (hand[1] - CHEST[1]) * size;
      turn.place(grip, hand, side, size, 70 * unit);

      // --- The pistol lies in the hand, at every size. Clean mode: the red dot sits on the fingertip.
      const scale = size * PX_PER_MM;
      const angle = -hand[2] * MathUtils.DEG2RAD;
      const reach = MathUtils.clamp((t - BEAT.laser[0]) / (BEAT.laser[1] - BEAT.laser[0]), 0, 1);
      // --- The dot: over the letters, then onto the last O, exactly where the approved laser rests.
      const sweep = ramp(t, ...BEAT.sweep);
      const [p, o] = [letters[SWEEP_FROM], letters[LAST_O]];
      const land = ramp(t, 0.25, 0.268);
      target.set(
        lerp(lerp(p.x, o.x, sweep), face, land),
        lerp(o.y + Math.sin(sweep * Math.PI * 3) * o.height * 0.22 * (1 - sweep), line.y - 10 * unit, land),
        lerp(3 * unit, line.z + 17 * unit, land),
      );
      target.y += (Math.sin(time * 1.7) * 2.2 + Math.sin(time * 4.1) * 0.7) * unit * land;
      target.z += Math.sin(time * 1.13) * 1.2 * unit * land;
      if (gun) {
        const settled = t >= BEAT.frames[1];
        const lay = () => muzzle.set(MUZZLE.x, MUZZLE.y, 0).multiplyScalar(scale).applyEuler(gun.group.rotation).add(grip);
        gun.group.scale.setScalar(scale);
        gun.group.rotation.set(0, 0, angle);
        lay();
        // While the dot travels the barrel follows it.
        const follow = ramp(t, BEAT.laser[0], 0.226) * (1 - ramp(t, 0.255, BEAT.frames[1]));
        if (follow > 0) {
          way.subVectors(target, muzzle).normalize();
          gun.group.rotation.set(0, Math.asin(way.z) * follow, lerp(angle, Math.atan2(-way.y, -way.x), follow), "YZX");
          lay();
        }
        if (settled) muzzle.set(path.muzzle, line.y, line.z);
        gun.group.position.copy(muzzle);
        gun.group.visible = t >= BEAT.draw;
        gun.group.updateMatrixWorld();
        from.copy(gun.laserFrom).applyMatrix4(gun.group.matrixWorld);
      } else {
        from.copy(grip);
        const grow = ramp(t, 0.19, 0.225);
        if (t < 0.366) {
          flyer.visible = grow > 0;
          flyer.position.copy(grip);
          flyer.scale.setScalar(Math.max(0.001, calibre * grow * (scale / mm)));
        }
      }
      laser.update(from, target, t < 0.366 ? reach : 0, unit);
    },
    dispose() {
      frames.dispose();
      turn.dispose();
      delete hero.dataset.intro;
    },
  };
}

/** The opening for HERO_INTRO = "turn". Everything it needs lives in this folder. */
export const createTurnView: typeof createHeroView = (hero, canvas, renderer, story, mode) =>
  createHeroView(hero, canvas, renderer, story, mode, createTurnIntro);
