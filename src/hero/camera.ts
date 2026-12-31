import { curve } from "@/three/motion";
import { TIME } from "@/story/hero-story";
import type { Rect } from "./field";
import type { layout } from "./lighter-act";

type Layout = {
  phone: boolean; width: number; height: number;
  /** Visible height of the hero; the canvas can be a little taller on phones. */
  hero: number;
  /** Of the resting camera. */
  distance: number;
  /** The name on the page. */
  words: Rect;
  /** How far his hand or body reaches to the left, and the top of his head. */
  person: { left: number; top: number };
  /** Where the lighter goes. */
  spots: ReturnType<typeof layout>;
};

/** From the page to him and his name, close to the flame, back to see the name burn, and to the page again. */
export function createCamera({ phone, width, height, hero, distance, words, person, spots }: Layout) {
  const page = height / 2 - hero / 2;
  /** Looks at a point; `share` = how much of the resting picture is seen, `side` and `up` = how far to stand off, in screens. */
  const view = (x: number, y: number, share: number, side = 0, up = 0, roll = 0) => [x + side * width * share, y + up * hero * share, distance * share, x, y, 0, roll];
  /** Shows everything between these edges, with `air` around it. */
  const show = ({ left, right, top, bottom }: Rect, air: number, side = 0, up = 0, roll = 0) =>
    view((left + right) / 2, (top + bottom) / 2, Math.max((right - left) / width, (top - bottom) / hero) * air, side, up, roll);
  const rest = [0, 0, distance, 0, 0, 0, 0];
  const wide = words.right - words.left;
  const centre = (words.left + words.right) / 2;
  const { tall, under } = spots;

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
    alone = view(Math.min(centre, person.left - 0.03 * width - (width / 2) * share), words.bottom + 0.2 * tall, share, 0.06, 0.02);
  }
  const [x, y] = [under.x, words.bottom - 0.28 * tall];
  const close = Math.max((tall * 2.15) / hero, (tall * 1.75) / width);
  const fire = { left: words.left - (phone ? 0.06 : 0.3) * tall, right: words.right + (phone ? 0.06 : 0.3) * tall, top: words.top + 0.7 * tall, bottom: words.bottom - 1.16 * tall };
  const whole = { ...fire, top: words.top + 0.8 * tall, bottom: words.bottom - 1.3 * tall };

  const { turn, solid, leave, carry, touch, burn, shut, pin } = TIME;
  const pose = curve([
    [0, ...rest],
    [turn[0], ...rest],
    [solid[1], ...both],
    [leave[0], ...both],
    [leave[1], ...alone],
    [carry[1], ...view(x, y, close * 1.08, 0.18, 0.05)],
    [touch + 0.05, ...view(x, y + 0.04 * tall, close, 0.1, -0.02)],
    [burn[0] + 0.3, ...show(fire, 1.04, -0.12, -0.06, phone ? 0 : -0.012)],
    [burn[1] - 0.08, ...show(fire, 1, 0.12, -0.04)],
    [shut[1] + 0.02, ...show(whole, phone ? 1.02 : 1, 0.12, 0.02)],
    [pin, ...view(0, page, phone ? 1.04 : 1.05, 0.03, 0.02)],
    [pin + 0.4, ...view(0, page, 1)],
  ]);
  return { pose };
}
