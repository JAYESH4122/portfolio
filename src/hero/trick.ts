import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { TIME } from "@/story/hero-story";
import { TALL, type Cards, type Deck, type Look } from "@/three/cards";
import type { DealtLetter } from "@/three/headline";
import { ramp, random } from "@/three/motion";
import type { Block } from "./camera";
import type { Rect } from "./field";

const { lerp, clamp } = MathUtils;
const TURN = Math.PI * 2;
/** Corners of a card, in card widths. */
const ROUND = 0.065;

export type Pose = { place: Vector3; turn: Quaternion; w: number; h: number };
const newPose = (): Pose => ({ place: new Vector3(), turn: new Quaternion(), w: 1, h: 1 });

export type Stage = {
  phone: boolean;
  /** The red wall behind him, on the page, and how far behind the page it is seen. */
  field: Rect; behind: number; distance: number;
  fingers: { x: number; y: number };
  words: Block; depth: number;
  /** Lower edge of the hero, and the visible width. */
  ground: number; width: number;
};

/** Where the fan and the Jack are, worked out from the size of the name. The camera needs it, too. */
export function layout({ phone, words, ground, width }: Pick<Stage, "phone" | "words" | "ground" | "width">) {
  const tall = words.top - words.bottom;
  const centre = (words.left + words.right) / 2;
  const level = (words.top + words.bottom) / 2;
  const open = phone ? 0.62 : 0.86;
  const reach = phone ? 2.3 : 1.95;
  const card = phone ? width / (2 * Math.sin(open) * reach + 0.95) : 1.02 * tall;
  const top = words.bottom - (phone ? 0.42 : 0.2) * tall;
  const jack = phone ? Math.min(0.76 * (words.bottom - ground), 1.04 * width) : 1.8 * tall;
  return {
    tall, centre, level,
    fan: { open, reach: reach * card, card, x: centre, y: top - card / 2 - reach * card },
    jack: phone
      ? { x: centre, y: (words.bottom + ground) / 2 + 0.01 * jack, h: jack, w: jack / TALL }
      : { x: words.right + 0.3 * tall + jack / TALL / 2, y: level - 0.04 * tall, h: jack, w: jack / TALL },
  };
}

/**
 * The trick. He snaps, and the red wall behind him turns out to be a deck of cards: it comes
 * off the wall from his fingers outwards, whirls round the name and opens as a fan. One card
 * rises out of it: the Jack, which is me. Then the deck is thrown into the air, and its cards
 * are dealt as the headline of About. Every pose is worked out from the story time alone.
 */
export function createTrick(deck: Deck, cards: Cards, jack: Cards, stage: Stage, dealt: DealtLetter[]) {
  const { phone, field, behind, distance, fingers, words, depth } = stage;
  const spots = layout(stage);
  const { tall, centre, level, fan } = spots;
  const count = deck.skills + 2;
  /** The Jack's place in the deck: the middle. */
  const middle = count >> 1;
  const rand = random(52);

  // --- The wall, cut into cards.
  const [wide, high] = [field.right - field.left, field.top - field.bottom];
  const shape = Array.from({ length: count }, (_, i) => i + 1)
    .filter((cols) => count % cols === 0)
    .map((cols) => ({ cols, rows: count / cols, error: Math.abs(Math.log(high / (count / cols) / (wide / cols) / TALL)) }))
    .sort((a, b) => a.error - b.error)[0];
  const [tileW, tileH] = [wide / shape.cols, high / shape.rows];
  // Further away it has to be a little larger to look the same.
  const k = 1 + behind / distance;
  const far = Math.max(...[field.left, field.right].flatMap((x) => [field.top, field.bottom].map((y) => Math.hypot(x - fingers.x, y - fingers.y))));

  const all = Array.from({ length: count }, (_, i) => {
    const x = field.left + ((i % shape.cols) + 0.5) * tileW;
    const y = field.top - (Math.floor(i / shape.cols) + 0.5) * tileH;
    const away = Math.hypot(x - fingers.x, y - fingers.y) / far;
    return { x, y, away, a: rand(), b: rand(), c: rand(), d: rand(), order: 0, letter: -1 };
  });
  // The first to come off the wall leads the whirl. The Jack hides in the middle.
  [...all].sort((p, q) => p.away - q.away).forEach((card, order) => (card.order = order));
  const skills = all.filter(({ order }) => order !== middle).sort((p, q) => p.order - q.order);
  const step = (skills.length - 1) / Math.max(1, dealt.length - 1);
  const giver = new Map<number, number>();
  dealt.forEach((_, i) => giver.set(Math.min(skills.length - 1, Math.floor(i * step)), i));
  skills.forEach((card, i) => (card.letter = giver.get(i) ?? -1));

  const size = 0.62 * tall;
  const whirl = { x: (words.right - words.left) / 2 + (phone ? 0.02 : 0.24) * tall, z: Math.min(1.5 * tall, 0.42 * (words.right - words.left)) };
  const [p1, p2, p3, out] = [newPose(), newPose(), newPose(), newPose()];
  const [euler, spin, axis] = [new Euler(), new Quaternion(), new Vector3()];
  const matrix = new Matrix4();
  const scale = new Vector3();
  const bridge = { place: new Vector3(), turn: new Quaternion(), scale: new Vector3() };

  const onWall = ({ x, y }: (typeof all)[number], to: Pose) => {
    to.place.set(x * k, y * k, -behind);
    to.turn.setFromEuler(euler.set(0, Math.PI, 0));
    [to.w, to.h] = [tileW * k, tileH * k];
  };
  /** Two turns of a loose ribbon round the name, faces outwards. */
  const inWhirl = ({ order, a, b }: (typeof all)[number], t: number, time: number, to: Pose) => {
    const share = order / (count - 1);
    const angle = -share * TURN * 2 + (t - 0.62) * 9 + time * 0.22 + 0.4;
    const wave = Math.sin(angle * 1.5 + share * 5) * 0.09;
    to.place.set(
      centre + Math.sin(angle) * whirl.x * (1 + 0.1 * (a - 0.5)),
      level + ((0.5 - share) * (phone ? 2.7 : 1.9) + wave + 0.12 * (b - 0.5)) * tall,
      -depth / 2 + Math.cos(angle) * whirl.z,
    );
    to.turn.setFromEuler(euler.set(0.16 * Math.sin(angle * 2 + a * 6), angle, -0.2 + 0.24 * (b - 0.5), "YXZ"));
    [to.w, to.h] = [size / TALL, size];
  };
  const inFan = ({ order }: (typeof all)[number], to: Pose) => {
    const share = order / (count - 1);
    const angle = lerp(fan.open, -fan.open, share);
    to.place.set(fan.x - Math.sin(angle) * fan.reach, fan.y + Math.cos(angle) * fan.reach, 0.3 * tall + order * 0.012 * tall);
    to.turn.setFromEuler(euler.set(0, 0.09, angle));
    [to.w, to.h] = [fan.card / TALL, fan.card];
  };
  const blend = (a: Pose, b: Pose, e: number, to: Pose) => {
    to.place.lerpVectors(a.place, b.place, e);
    to.turn.slerpQuaternions(a.turn, b.turn, e);
    [to.w, to.h] = [lerp(a.w, b.w, e), lerp(a.h, b.h, e)];
  };
  const smooth = (p: number) => p * p * p * (p * (6 * p - 15) + 10);

  /** Wall, whirl and fan. Returns how far it has come off the wall. */
  const common = (card: (typeof all)[number], t: number, time: number, to: Pose) => {
    const { away, a, b, order } = card;
    const [from, until] = TIME.field;
    const start = from + away * (until - from - 0.14);
    const p = clamp((t - start) / 0.2, 0, 1);
    const go = smooth(p);
    onWall(card, p1);
    inWhirl(card, t, time, p2);
    blend(p1, p2, go, to);
    // Out from behind him first, and only then towards the visitor, so no card crosses his face.
    to.place.z = lerp(p1.place.z, p2.place.z, go ** 3);
    const lift = Math.sin(Math.PI * p ** 2.4);
    to.place.z += lift * (0.75 + 0.8 * a) * tall;
    to.place.y += lift * (0.25 + 0.6 * b) * tall;
    if (p > 0 && p < 1) to.turn.multiply(spin.setFromAxisAngle(axis.set(0.35 * (a - 0.5), 1, 0.4 * (b - 0.5)).normalize(), go * TURN));

    const [open, shut] = TIME.fan;
    const f = smooth(clamp((t - open - (order / count) * (shut - open) * 0.45) / ((shut - open) * 0.55), 0, 1));
    if (f > 0) {
      inFan(card, p3);
      blend(to, p3, f, to);
      to.place.z += Math.sin(Math.PI * f) * 0.5 * tall;
    }
    return { off: go, fanned: f };
  };

  return {
    spots,
    /**
     * `toPage` = from the hero's space into the page's, once the cards belong there. `find` = where a
     * place on the page is now. `tell` gets the pose of the card a letter of the headline lies on.
     */
    update(t: number, time: number, toPage: Matrix4 | null, find: (x: number, y: number) => [number, number], tell: (letter: number, pose: Pose, shown: boolean) => void) {
      const active = t >= TIME.field[0] && t < TIME.page;
      cards.mesh.visible = active;
      if (!active) {
        dealt.forEach((_, i) => tell(i, out, false));
        return;
      }
      if (toPage) toPage.decompose(bridge.place, bridge.turn, bridge.scale);
      skills.forEach((card, i) => {
        const { a, b, c, d, letter } = card;
        const { off, fanned } = common(card, t, time, out);
        const look: Look = {
          front: i % (deck.skills + 1), back: deck.back, pattern: ramp(off, 0.02, 0.3), lit: 0.62 * ramp(off, 0, 0.15),
          bend: 0.09 * Math.sin(Math.PI * off) + (off === 1 ? 0.045 * (1 - fanned) * Math.sin(time * 1.3 + a * 9 + t * 14) : 0), round: ROUND * ramp(off, 0, 0.08),
        };

        // --- Thrown into the air: out of the fan, then down slowly, turning as cards do.
        const u = Math.max(0, t - TIME.blow - 0.035 * d);
        if (u > 0) {
          const s = 1 - Math.exp(-u * 6);
          const angle = lerp(fan.open, -fan.open, card.order / (count - 1)) + (a - 0.5) * 0.7;
          const sway = Math.sin(u * 13 + b * TURN);
          out.place.x += (-Math.sin(angle) * (0.6 + 2 * a) * s + sway * 0.3 * u) * tall;
          out.place.y += (Math.cos(angle) * (0.8 + 2.1 * b) * s - (letter < 0 ? 9 : 2.6) * u * u) * tall;
          out.place.z += (0.1 + 1.2 * c * c) * s * tall;
          out.turn.multiply(spin.setFromAxisAngle(axis.set(b - 0.2, 1, 0.5 * (c - 0.5)).normalize(), (a < 0.5 ? -1 : 1) * ((1.2 + 5.5 * c) * s + (3 + 7 * d) * u)));
          look.bend = 0.11 * sway * s;
        }

        let hidden = false;
        if (toPage) {
          out.place.applyMatrix4(toPage);
          out.turn.premultiply(bridge.turn);
          out.w *= bridge.scale.x;
          out.h *= bridge.scale.x;
          if (letter >= 0) {
            // --- Dealt: over to its place, there onto its face, and now there is a letter on it.
            const goal = dealt[letter];
            const p = clamp((t - goal.start) / goal.takes, 0, 1);
            const e = smooth(clamp(p / 0.82, 0, 1));
            const [gx, gy] = find(goal.x, goal.y);
            const over = ramp(p, 0.42, 0.84);
            p3.place.set(gx, gy, 0.6);
            p3.turn.setFromEuler(euler.set(-0.5 * Math.sin(Math.PI * over), Math.PI * (1 - over), 0));
            [p3.w, p3.h] = [goal.w, goal.h];
            const turned = ramp(p, 0, 0.4);
            out.place.lerp(p3.place, e);
            out.place.z += Math.sin(Math.PI * e) * 0.35 * tall;
            out.turn.slerp(p3.turn, turned);
            [out.w, out.h] = [lerp(out.w, goal.w, ramp(p, 0.1, 0.8)), lerp(out.h, goal.h, ramp(p, 0.1, 0.8))];
            if (p > 0.5) look.front = deck.blank;
            look.bend *= 1 - turned;
            look.lit *= 1 - ramp(p, 0.72, 0.95);
            look.pattern = 1 + ramp(p, 0.8, 1);
            hidden = p >= 1;
            tell(letter, out, p > 0.5);
          }
        } else if (letter >= 0) tell(letter, out, false);
        cards.set(i, matrix.compose(out.place, out.turn, scale.set(out.w, out.h, out.w).multiplyScalar(hidden ? 0 : 1)), look);
      });
      cards.done();
    },
    /** The Jack until he leaves the hero. Afterwards `after` moves him on, from where `toPage` has put him. */
    jack(t: number, time: number, toPage: Matrix4 | null, after: (pose: Pose, look: Look) => void) {
      jack.mesh.visible = t >= TIME.field[0] && t < TIME.page;
      if (!jack.mesh.visible) return;
      const card = all.find(({ order }) => order === middle)!;
      const { off } = common(card, t, time, out);
      const [from, until] = TIME.fan;
      // In the fan he is the only one lying face down.
      out.turn.multiply(spin.setFromAxisAngle(axis.set(0, 1, 0), Math.PI * ramp(t, from, until - 0.03)));
      const look: Look = { front: 0, back: 1, pattern: ramp(off, 0.02, 0.3), lit: 0.62 * ramp(off, 0, 0.15), bend: 0.09 * Math.sin(Math.PI * off), round: ROUND * ramp(off, 0, 0.08) };
      const [up, there] = TIME.pick;
      const p = clamp((t - up) / (there - up), 0, 1);
      if (p > 0) {
        const { jack: spot } = spots;
        const rise = ramp(p, 0, 0.34);
        const over = ramp(p, 0.2, 0.82);
        // Straight up out of the fan first, then over to its place.
        out.place.y += rise * 0.62 * fan.card;
        p3.place.set(spot.x, spot.y, (phone ? 1.05 : 0.62) * tall);
        out.place.lerp(p3.place, over);
        out.place.z += Math.sin(Math.PI * over) * 0.5 * tall;
        const shown = ramp(t, ...TIME.reveal);
        const idle = shown * (1 - ramp(t, TIME.blow, TIME.over));
        p3.turn.setFromEuler(euler.set(0.03 * Math.sin(time * 0.9) * idle, Math.PI * (1 - 3 * shown) + 0.1 * Math.sin(time * 0.7) * idle + 0.12 * shown, -0.05 * shown));
        out.turn.slerp(p3.turn, over);
        [out.w, out.h] = [lerp(out.w, spot.w, over), lerp(out.h, spot.h, over)];
        look.bend = 0.07 * Math.sin(Math.PI * shown);
        look.lit = lerp(look.lit, 0.45, shown);
      }
      if (toPage) {
        toPage.decompose(bridge.place, bridge.turn, bridge.scale);
        out.place.applyMatrix4(toPage);
        out.turn.premultiply(bridge.turn);
        out.w *= bridge.scale.x;
        out.h *= bridge.scale.x;
      }
      after(out, look);
      jack.set(0, matrix.compose(out.place, out.turn, scale.set(out.w, out.h, out.w)), look);
      jack.done();
    },
    /** How far the wall steps back, so the whirl fits between it and the name. */
    room: whirl.z + depth / 2 + 0.35 * size,
  };
}

export type Trick = ReturnType<typeof createTrick>;
