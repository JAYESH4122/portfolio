import { Euler, MathUtils, PointLight, Quaternion, Vector3, type Texture } from "three";
import { TIME } from "@/story/hero-story";
import { createFlame, createGlow, createSparks, type Spark } from "@/three/fire";
import { CASE, createLighter, WICK } from "@/three/lighter";
import { curve, ramp, random } from "@/three/motion";
import type { Rect } from "./field";

const { lerp } = MathUtils;
/** How high the flame burns, in units of the lighter. */
const FLAME = 74;
const TURN = Math.PI * 2;

export type Stage = {
  phone: boolean;
  /** Where his fingers snap. */
  fingers: Vector3;
  words: Rect;
  /** The red full stop: the first thing that catches fire. */
  dot: { x: number; bottom: number };
  /** How deep the letters are, how far the wall is behind them, and the hero's height and middle. */
  depth: number;
  wall: number;
  hero: number;
  middle: number;
};

/** Where the lighter stops on its way: over his hand, under the full stop, and alone in the hero. */
export function layout({ phone, fingers, words, dot, depth, hero, middle }: Stage) {
  const tall = words.top - words.bottom;
  // On a phone it has to fit between the name and his hand, with its flame.
  const small = phone ? Math.min(hero * 0.00104, Math.max(hero * 0.0006, (words.bottom - fingers.y - 0.05 * hero) / 195)) : hero * 0.00142;
  const hand = { x: fingers.x + (phone ? 12 : -20) * small, y: fingers.y + 0.05 * hero + (CASE.height / 2) * small, z: 0, size: small };
  const near = tall * 0.0058;
  const under = { x: dot.x - WICK.x * near, y: dot.bottom - (WICK.y + 52) * near, z: -depth * 0.4, size: near };
  const alone = { x: 0, y: middle + 0.045 * hero, z: 8, size: (hero * (phone ? 0.34 : 0.43)) / CASE.height };
  return { tall, hand, under, alone };
}

/**
 * The lighter, from the moment it comes down over his hand to the moment it stands shut where my
 * name was. Its flame starts with the snap, so it follows the clock of the ripple.
 */
export function createLighterAct(environment: Texture, wear: Texture, engraving: Texture) {
  const lighter = createLighter(environment, wear, engraving);
  const flame = createFlame();
  const halo = createGlow();
  const lamp = new PointLight("#ff8a4a", 0, 0, 1);
  const strike = createSparks(26);
  const turn = new Quaternion();
  const euler = new Euler();
  const wick = new Vector3();
  let pose: ReturnType<typeof curve>;
  let wall = 0;
  let hero = 0;

  return {
    objects: [lighter.group, flame.mesh, halo.mesh, lamp, strike.mesh],
    place(stage: Stage) {
      const { hand, under, alone, tall } = layout(stage);
      ({ wall, hero } = stage);
      const { enter, carry, rest, burn, shut } = TIME;
      const at = ({ x, y, z, size }: typeof hand, dx = 0, dy = 0) => [x + dx, y + dy, z, size];
      // Place, size, then how it is turned: over sideways, round itself, and to the side.
      pose = curve([
        [enter[0], ...at(hand, 0.05 * hero, 0.75 * hero), 0.5, -TURN * 1.35, 0.7],
        [enter[1], ...at(hand), 0.03, -0.34, 0.03],
        [TIME.snap, ...at(hand), 0.03, -0.3, 0.02],
        [carry[0], ...at(hand), 0.04, -0.2, 0.02],
        [lerp(carry[0], carry[1], 0.45), lerp(hand.x, under.x, 0.76), lerp(hand.y, under.y, 0.84), 0.6 * tall, lerp(hand.size, under.size, 0.1), 0.1, TURN * 0.45, -0.1],
        [carry[1], ...at(under, 0.06 * tall, -0.12 * tall), 0.05, TURN - 0.42, -0.04],
        [TIME.touch, ...at(under), 0.03, TURN - 0.34, 0.05],
        [burn[0] + 0.06, ...at(under), 0.03, TURN - 0.3, 0.05],
        [shut[0], ...at(under, 0, -0.16 * tall), 0.05, TURN - 0.05, 0],
        [rest[0], ...at(under, 0, -0.1 * tall), 0.05, TURN, 0],
        [rest[1], ...at(alone), 0.02, TURN * 2 - 0.3, 0],
      ]);
      const rand = random(77);
      strike.set(Array.from({ length: 26 }, (): Spark => {
        const angle = Math.PI * (0.12 + 0.95 * rand());
        const far = (45 + 95 * rand()) * hand.size;
        return {
          x: hand.x + 16 * hand.size, y: hand.y + 58 * hand.size, z: 12 * hand.size, start: TIME.snap + 0.004 + rand() * 0.012, life: 0.035 + 0.05 * rand(),
          vx: Math.cos(angle) * far, vy: Math.sin(angle) * far, vz: rand() * far * 0.7, fall: 60 * hand.size * rand(), size: (2 + 3 * rand()) * hand.size, swirl: rand() * 6,
        };
      }));
    },
    /** `t` = the story, `wave` = the snap's own clock, `time` = seconds, for whatever never stands still. */
    update(t: number, wave: number, time: number) {
      const { group } = lighter;
      group.visible = t > TIME.enter[0];
      strike.update(Math.min(wave, 0.6));
      if (!group.visible) {
        flame.update(0, 0, 0);
        halo.strength = lamp.intensity = 0;
        return;
      }
      const [x, y, z, size, rx, ry, rz] = pose(t);
      // Only while it floats over his hand does it breathe; under the name it has to be still.
      const calm = ramp(t, TIME.enter[1] - 0.06, TIME.enter[1]) * (1 - ramp(t, TIME.carry[1] - 0.1, TIME.carry[1]));
      const bob = Math.sin(time * 1.7) * 2.4 * size * calm;
      group.position.set(x, y + bob, z);
      group.scale.setScalar(size);
      group.quaternion.copy(turn.setFromEuler(euler.set(rx + Math.sin(time * 1.1) * 0.02 * calm, ry + Math.sin(time * 0.8) * 0.05 * calm, rz)));

      // The lid flips open just before the snap, swings a little past its stop, and shuts when the name burns.
      const flip = MathUtils.clamp((t - TIME.open[0]) / (TIME.open[1] - TIME.open[0]), 0, 1);
      const swing = flip < 1 ? 1 - (1 - flip) ** 2 * Math.cos(flip * 7) : 1;
      const close = ramp(t, ...TIME.shut) ** 1.6;
      const lit = ramp(wave, TIME.snap + 0.006, TIME.snap + 0.05) * (1 - ramp(close, 0.25, 0.6));
      lighter.pose((flip > 0 ? swing : 0) * (1 - close), ramp(wave, TIME.snap - 0.006, TIME.snap + 0.016), lit * (0.86 + 0.14 * Math.sin(time * 11) * Math.sin(time * 7.3)));

      // The flame stands upright on the wick and trails behind when the lighter moves.
      group.updateMatrixWorld();
      wick.copy(WICK).applyMatrix4(group.matrixWorld);
      const speed = (pose(t + 0.004)[0] - pose(t - 0.004)[0]) / (0.008 * hero);
      flame.mesh.position.copy(wick);
      flame.mesh.scale.setScalar(FLAME * size);
      // It flares up as it catches.
      const flare = 1 + 0.35 * ramp(wave, TIME.snap + 0.02, TIME.snap + 0.05) * (1 - ramp(wave, TIME.snap + 0.05, TIME.snap + 0.11));
      flame.update(time, lit * Math.min(1, 0.78 * flare), MathUtils.clamp(-speed * 0.35, -0.9, 0.9));

      const flicker = 0.92 + 0.08 * Math.sin(time * 13) * Math.sin(time * 5.1);
      halo.mesh.position.set(wick.x, wick.y + 30 * size, -wall + 1);
      halo.mesh.scale.setScalar(430 * size * flicker);
      halo.strength = 0.42 * lit * flicker;
      lamp.position.set(wick.x, wick.y + 34 * size, wick.z + 46 * size);
      lamp.intensity = lit * flicker * 170 * size;
    },
    lamp,
    dispose() {
      [lighter, flame, halo, strike, lamp].forEach((item) => item.dispose());
    },
  };
}
