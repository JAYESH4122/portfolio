import { MathUtils } from "three";
import { curve } from "@/three/motion";
import { TIME } from "@/story/hero-story";

const { lerp } = MathUtils;

export type Block = { left: number; right: number; top: number; bottom: number };
type Layout = {
  phone: boolean; width: number; height: number;
  /** Visible height of the hero; the canvas can be a little taller on phones. */
  hero: number;
  /** Of the resting camera. */
  distance: number;
  /** The name on the page. */
  words: Block;
  /** How far his hand or body reaches to the left, and the top of his head. */
  person: { left: number; top: number };
  /** The key while it is built and when it is pressed: its centre, and its size. */
  spot: { x: number; y: number };
  key: { x: number; y: number; width: number; height: number };
  /** Where the cursor is at a moment. */
  cursor: (t: number) => number;
};

/** From the page to him and his name, to the key, and along with the cursor. */
export function createCamera({ phone, width, height, hero, distance, words, person, spot, key, cursor }: Layout) {
  const middle = height / 2 - hero / 2;
  /** Looks at a point; `share` = how much of the resting picture is seen, `side` and `up` = how far to stand off, in screens. */
  const view = (x: number, y: number, share: number, side = 0, up = 0, roll = 0, z = 0) => [
    x + side * width * share, y + up * hero * share, z + distance * share, x, y, z, roll,
  ];
  const rest = [0, 0, distance, 0, 0, 0, 0];
  const wide = words.right - words.left;
  const tall = words.top - words.bottom;
  const centre = (words.left + words.right) / 2;

  const level = (words.top + words.bottom) / 2;
  const both = phone ? view(0, 0, 1, 0.09, 0.03) : view(0, 0, 1, 0.07, 0.02);
  let alone: number[];
  let room: number[];
  let load: number[];
  let aim: number[];
  if (phone) {
    // He stands below the name, so the camera moves up and closer until he has dropped out of the picture.
    const share = 0.94;
    const top = Math.max(words.top + 0.1 * hero - (hero / 2) * share, person.top + (hero / 2) * share + 0.02 * hero);
    alone = view(centre + 0.02 * width, top, share, 0.06, 0.02);
    // The key is built where he stood. Seen from the left, its layers fan out to the right.
    const foot = spot.y - key.height * 1.02;
    room = view(centre + 0.05 * width, (words.top + foot) / 2, Math.max(1.02, (words.top - foot) / (0.86 * hero)), -0.8, 0.22);
    load = view(lerp(spot.x, key.x, 0.75), lerp(spot.y, key.y, 0.75), Math.max(0.86, (2.1 * tall) / width), -0.42, 0.08);
    aim = view(words.right + 0.02 * width, level, Math.max(0.98, (2.4 * tall) / width), 0.3, 0.05);
  } else {
    // He stands to the right of it, so the camera moves left until he is out.
    const share = Math.max((wide * 1.22) / width, tall / (hero * 0.5));
    alone = view(Math.min(centre, person.left - 0.03 * width - (width / 2) * share), (words.top + words.bottom) / 2, share, 0.06, 0.02);
    // Seen from the left, the layers of the open key fan out to the right.
    const right = key.x + key.width * 1.25;
    const all = Math.max((right - words.left) / (width * 0.86), tall / (hero * 0.56));
    room = view((words.left + right) / 2, level, all, -0.4, 0.06);
    load = view(key.x - 0.1 * tall, level, Math.max((3.1 * tall) / width, (1.9 * tall) / hero), -0.44, 0.1);
    aim = view(key.x - 0.62 * tall, level, Math.max((3.3 * tall) / width, (1.75 * tall) / hero), 0.24, 0.07);
  }
  /** Beside the cursor, a little to its right, so the pixels it leaves fly past the camera. */
  const follow = (t: number, side: number, ahead: number) =>
    view(cursor(t) - ahead * width * close, level, close, side, 0.05, phone ? -0.05 : 0);
  const close = phone ? Math.max(0.8, (1.5 * tall) / hero) : Math.max((1.62 * tall) / hero, (2.4 * tall) / width);
  const { snap, leave, load: loading, aim: aiming, enter, hit, pin } = TIME;
  const path = curve([
    [0, ...rest],
    [TIME.turn[0], ...rest],
    [TIME.solid[1], ...both],
    [Math.max(snap, leave[0]), ...both],
    [leave[1], ...alone],
    [TIME.room[0], ...alone],
    [TIME.room[1], ...room],
    [loading[0], ...room],
    [loading[1], ...load],
    [aiming[0], ...load],
    [aiming[1], ...aim],
    [enter, ...aim],
    [enter + 0.13, ...follow(enter + 0.13, 0.3, -0.08)],
    [(enter + hit) / 2 + 0.03, ...follow((enter + hit) / 2 + 0.03, 0.32, -0.08)],
    [hit - 0.04, ...follow(hit - 0.04, 0.26, -0.16)],
    [pin + 0.1, ...view(centre * 0.6, lerp(level, middle, 0.5), 0.9, 0.08, 0.02)],
    [pin + 0.45, ...view(0, middle, 1)],
  ]);
  return { pose: path };
}
