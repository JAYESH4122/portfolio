import { curve } from "@/three/motion";
import { TIME } from "@/story/hero-story";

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
  /** Page units per millimetre of the pistol. */
  mm: number;
  /** Height of the bullet's line, and its depth. */
  line: { y: number; z: number };
  /** Bullet x at a moment. */
  bullet: (t: number) => number;
};

/** The pistol in millimetres, seen from its muzzle. */
const PISTOL = { long: 188, low: 125, high: 21 };

/** From the page to him and his name, to the pistol, and along with the bullet. */
export function createCamera({ phone, width, height, hero, distance, words, person, mm, line, bullet }: Layout) {
  const middle = height / 2 - hero / 2;
  /** Looks at a point; `share` = how much of the resting picture is seen, `side` and `up` = how far to stand off, in screens. */
  const view = (x: number, y: number, share: number, side = 0, up = 0, roll = 0, z = 0) => [
    x + side * width * share, y + up * hero * share, z + distance * share, x, y, z, roll,
  ];
  const rest = [0, 0, distance, 0, 0, 0, 0];
  const wide = words.right - words.left;
  const tall = words.top - words.bottom;
  const centre = (words.left + words.right) / 2;

  /** Where the muzzle is when it fires: right of the name, on the bullet's line. */
  const fire = words.right + tall * (phone ? 0.24 : 0.34);
  const spot = { x: fire, y: line.y };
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
    // The pistol is built where he stood.
    const low = -height / 2 + (height - hero);
    spot.x = centre - (PISTOL.long / 2) * mm;
    spot.y = words.bottom + (low - words.bottom) * 0.42 + ((PISTOL.low - PISTOL.high) / 2) * mm;
    const y = (words.top + 0.05 * hero + spot.y - PISTOL.low * mm - 0.05 * hero) / 2;
    room = view(centre, y, 0.98, 0.05, 0.02);
    load = view(fire + 78 * mm, line.y - 40 * mm, 0.8, 0.05, 0.02, -0.06);
    // All of the pistol, and the letter it points at.
    const span = (0.42 * tall + PISTOL.long * mm + fire - words.right) / (0.9 * width);
    aim = view(fire + (PISTOL.long * mm - 0.42 * tall - (fire - words.right)) / 2, line.y - 34 * mm, span, 0.1, 0.02, -0.1);
  } else {
    // He stands to the right of it, so the camera moves left until he is out.
    const share = Math.max((wide * 1.22) / width, tall / (hero * 0.5));
    alone = view(Math.min(centre, person.left - 0.03 * width - (width / 2) * share), (words.top + words.bottom) / 2, share, 0.06, 0.02);
    const right = fire + PISTOL.long * mm;
    const all = Math.max((right - words.left) / (width * 0.83), (words.top - line.y + PISTOL.low * mm) / (hero * 0.62));
    const y = (words.top + line.y - PISTOL.low * mm) / 2;
    room = view((words.left + right) / 2, y, all, 0.05, 0.03);
    load = view(fire + 82 * mm, line.y - 30 * mm, all * 0.62, 0.05, 0.05);
    aim = view(fire - 22 * mm, line.y - 26 * mm, all * 0.66, 0.13, 0.04);
  }
  /** Beside the bullet, a little ahead of it and to its right, so the holes it leaves can be seen. */
  const follow = (t: number, share: number, side: number, ahead: number) =>
    view(bullet(t) - ahead * width * share, line.y - 0.05 * tall, share, side, 0.05, phone ? -0.16 : 0, line.z);
  const close = phone ? 0.5 : 0.3;
  const j = words.left + tall * 0.2;
  const { snap, leave, load: loading, aim: aiming, shot, hit, pin, land } = TIME;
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
    [shot, ...aim],
    [shot + 0.12, ...follow(shot + 0.12, close * 1.12, 0.3, 0.06)],
    [(shot + hit) / 2 + 0.03, ...follow((shot + hit) / 2 + 0.03, close, 0.3, 0.08)],
    [hit - 0.06, ...follow(hit - 0.06, close, 0.26, 0.1)],
    [hit + 0.06, ...view(j, line.y - tall * 0.1, close * 1.35, 0.16, 0.04, phone ? -0.1 : 0)],
    [pin + 0.1, ...view(j + (phone ? 0.12 : 0.1) * width, (words.top + words.bottom) / 2 - tall * 0.2, phone ? 0.84 : 0.62, 0.08, 0.02)],
    [land[1], ...view(0, middle, 1, 0.02, 0)],
    [TIME.end, ...view(0, middle, 1)],
  ]);
  return { pose: path, spot, fire: { x: fire, y: line.y } };
}
