import { curve } from "@/three/motion";
import { TIME } from "@/story/hero-story";
import type { layout } from "./trick";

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
  /** Where the fan and the Jack are. */
  spots: ReturnType<typeof layout>;
};

/** From the page to him and his name, round the whirl of cards, to the fan, to the Jack, and back to the page. */
export function createCamera({ phone, width, height, hero, distance, words, person, spots }: Layout) {
  const page = height / 2 - hero / 2;
  /** Looks at a point; `share` = how much of the resting picture is seen, `side` and `up` = how far to stand off, in screens. */
  const view = (x: number, y: number, share: number, side = 0, up = 0, roll = 0) => [x + side * width * share, y + up * hero * share, distance * share, x, y, 0, roll];
  /** Shows everything between these edges, with `air` around it. */
  const show = ({ left, right, top, bottom }: Block, air: number, side = 0, up = 0, roll = 0) =>
    view((left + right) / 2, (top + bottom) / 2, Math.max((right - left) / width, (top - bottom) / hero) * air, side, up, roll);
  const rest = [0, 0, distance, 0, 0, 0, 0];
  const wide = words.right - words.left;
  const { tall, centre, level, fan, jack } = spots;

  const both = phone ? view(0, 0, 1, 0.09, 0.03) : view(0, 0, 1, 0.07, 0.02);
  let alone: number[];
  if (phone) {
    // He stands below the name, so the camera moves up and closer until he has dropped out of the picture.
    const share = 0.94;
    const top = Math.max(words.top + 0.1 * hero - (hero / 2) * share, person.top + (hero / 2) * share + 0.02 * hero);
    alone = view(centre + 0.02 * width, top, share, 0.06, 0.02);
  } else {
    // He stands to the right of it, so the camera moves left until he is out.
    const share = Math.max((wide * 1.22) / width, tall / (hero * 0.5));
    alone = view(Math.min(centre, person.left - 0.03 * width - (width / 2) * share), level, share, 0.06, 0.02);
  }
  const spread = Math.sin(fan.open) * fan.reach + 0.55 * fan.card;
  const open = {
    left: Math.min(words.left, fan.x - spread), right: Math.max(words.right, fan.x + spread),
    top: words.top, bottom: fan.y + Math.cos(fan.open) * fan.reach - 0.62 * fan.card,
  };
  const beside = phone
    ? { left: words.left, right: words.right, top: words.top, bottom: jack.y - jack.h * 0.62 }
    : { left: words.left, right: jack.x + jack.w * 0.74, top: jack.y + jack.h * 0.6, bottom: jack.y - jack.h * 0.62 };
  const [beyond, above] = phone ? [0.12, 1.2] : [0.5, 0.75];
  const whirl = { left: words.left - beyond * tall, right: words.right + beyond * tall, top: words.top + above * tall, bottom: words.bottom - above * tall };

  const [opens, stands] = TIME.fan;
  const pose = curve([
    [0, ...rest],
    [TIME.turn[0], ...rest],
    [TIME.solid[1], ...both],
    [TIME.leave[0], ...both],
    [TIME.leave[1], ...alone],
    [0.8, ...show(whirl, phone ? 0.98 : 1.08, -0.2, 0.12, phone ? 0 : 0.02)],
    [opens, ...show(whirl, phone ? 1 : 1.02, 0.16, 0.16)],
    [stands, ...show(open, phone ? 1.04 : 1.12, -0.14, -0.04)],
    [TIME.pick[0], ...show(open, phone ? 1.04 : 1.1, -0.1, -0.03)],
    [TIME.reveal[1], ...show(beside, phone ? 1.06 : 1.14, 0.12, 0.02)],
    [TIME.blow, ...show(beside, phone ? 1.03 : 1.08, 0.16, 0.03)],
    [TIME.pin, ...view(0, page, phone ? 1.04 : 1.06, 0.03, 0.02)],
    [TIME.pin + 0.4, ...view(0, page, 1)],
  ]);
  return { pose };
}
