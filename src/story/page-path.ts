import { inkBox, measureLetters } from "@/three/letters";
import { curve, ramp } from "@/three/motion";
import { hitAt, isPile, measureTargets, paintPile, pileHold, pileScreens, pressAt } from "./posters";

type Point = [x: number, y: number];

/** A logo the bullet fires out of the line it draws, in page positions. */
export type Shot = { item: HTMLElement; logo: SVGElement; from: Point; to: Point; size: number; turn: number; fired: boolean };

/** Lines with rounded corners, measured by the distance along them. */
export function createRoute(corners: Point[], radius: number) {
  const points: Point[] = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const [a, b, c] = [corners[i - 1], corners[i], corners[i + 1]];
    const before = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const after = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const cut = Math.min(radius, before / 2, after / 2);
    const from: Point = [b[0] + ((a[0] - b[0]) / before) * cut, b[1] + ((a[1] - b[1]) / before) * cut];
    const to: Point = [b[0] + ((c[0] - b[0]) / after) * cut, b[1] + ((c[1] - b[1]) / after) * cut];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const mix = (n: 0 | 1) => (1 - t) ** 2 * from[n] + 2 * t * (1 - t) * b[n] + t * t * to[n];
      points.push([mix(0), mix(1)]);
    }
  }
  points.push(corners[corners.length - 1]);
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const length = lengths[lengths.length - 1];

  const at = (distance: number): Point => {
    if (distance <= 0) return points[0];
    if (distance >= length) return points[points.length - 1];
    let [low, high] = [0, lengths.length - 1];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (lengths[middle] <= distance) low = middle;
      else high = middle;
    }
    const t = (distance - lengths[low]) / (lengths[high] - lengths[low] || 1);
    return [points[low][0] + (points[high][0] - points[low][0]) * t, points[low][1] + (points[high][1] - points[low][1]) * t];
  };
  return {
    length,
    at,
    /** Distance at which the route passes closest to a point, looking onwards from `after`. */
    find([x, y]: Point, after: number) {
      let best = after;
      let nearest = Infinity;
      for (let d = after; d <= length; d += 3) {
        const [px, py] = at(d);
        const gap = Math.hypot(px - x, py - y);
        if (gap < nearest - 0.01) [best, nearest] = [d, gap];
        // The first close pass counts, not a later, slightly closer one.
        else if (nearest < 12 && gap > nearest + 60) break;
      }
      return best;
    },
  };
}

/** How far About and Work are held in view right now. */
const heldBy = (hold: HTMLElement) => hold.firstElementChild!.getBoundingClientRect().top - hold.getBoundingClientRect().top;

/** Scroll position as if About were not held: what About and everything up to the posters has really moved. */
export function contentScroll() {
  const hold = document.querySelector<HTMLElement>(".hold");
  return window.scrollY - (hold ? heldBy(hold) : 0);
}

/** The same without the hold of the posters, too: for the bullet, whose way knows neither. */
export function flightScroll() {
  const pile = document.querySelector<HTMLElement>(".pile-track");
  return contentScroll() - (pile ? pileHold(pile).held : 0);
}

/**
 * The bullet's way through About, Work and Contact, taken from where the real
 * elements are. `startScroll` = scroll position at which it leaves the hero. All page effects are worked out from how far it has come.
 */
export function createPagePath(start: Point, startScroll: number, bulletLength: number) {
  const all = <T extends Element = HTMLElement>(selector: string) => [...document.querySelectorAll<T & HTMLElement>(selector)];
  const [hold] = all(".hold");
  const [about] = all(".about");
  const [contact] = all(".contact");
  const skills = all(".skills");
  const [pile] = all(".pile-track");
  const [press] = all(".sheet-next .stamp");
  const [stop] = all(".full-stop");
  const [block] = all(".contact-card");

  const written = new Map<Element, Record<string, string>>();
  const write = (element: HTMLElement, name: string, value: number) => {
    const text = String(Math.round(value * 1000) / 1000);
    const known = written.get(element) ?? {};
    if (known[name] === text) return;
    element.style.setProperty(name, text);
    written.set(element, { ...known, [name]: text });
  };
  const clear = () => {
    written.forEach((names, element) => Object.keys(names).forEach((name) => (element as HTMLElement).style.removeProperty(name)));
    written.clear();
    delete block.dataset.away;
    delete stop.dataset.landed;
    // The posters go on by themselves.
    delete pile.dataset.led;
    window.dispatchEvent(new Event("scroll"));
  };
  clear();

  // --- Where everything is, without the hold.
  const wide = window.innerWidth >= 900;
  const width = document.documentElement.clientWidth;
  const view = window.innerHeight;
  const header = document.querySelector("header")!.offsetHeight;
  const extra = hold.offsetHeight - (hold.firstElementChild as HTMLElement).offsetHeight;
  const piled = isPile(pile);
  /** The posters' own hold. `pinned` = where they are when it begins. */
  const { extra: pause } = piled ? pileHold(pile) : { extra: 0 };
  const pinned = pile.getBoundingClientRect().top + contentScroll();
  const scrolled = contentScroll();
  const box = (element: Element, after = false) => {
    const rect = element.getBoundingClientRect();
    const top = rect.top + (after ? window.scrollY - extra - pause : scrolled);
    return { left: rect.left, right: rect.right, top, bottom: top + rect.height, x: (rect.left + rect.right) / 2, y: top + rect.height / 2, width: rect.width };
  };
  const u = Math.min(width, 1920) / 819;
  const [one, two] = skills.map((list) => box(list));
  const bottom = box(about).bottom;
  const margin = wide ? 15 * u : 9;
  const dot = inkBox(measureLetters(stop)[0], parseFloat(getComputedStyle(stop).fontSize));
  const end: Point = [dot.x, dot.y + window.scrollY - extra - pause];

  // --- Work: the red thing on every poster, and the closing stamp.
  const targets = measureTargets(pile);
  const origin = pile.firstElementChild!.getBoundingClientRect();
  const onPile = (x: number, y: number): Point => [x + origin.left, y + pinned];
  const hits = targets.map(([x, y]) => onPile(x, y));
  const stamp = press.getBoundingClientRect();
  const last = onPile(stamp.left + stamp.width / 2 - origin.left, stamp.top + stamp.height / 2 - origin.top);

  const corners: Point[] = [start];
  const go = (x: number, y: number) => corners.push([x, y]);
  let edge: number;
  if (wide) {
    // Under the text, up the first divider, over, down the second, left along the section line.
    const under = bottom - 12 * u;
    const over = one.top - 22 * u;
    go(start[0], under);
    go(one.left, under);
    go(one.left, over);
    go(two.left, over);
    go(two.left, bottom);
    go(margin, bottom);
    edge = margin;
  } else {
    // Down beside the text, down both dividers, one below the other, and out to the right.
    const over = one.top - 17;
    go(start[0], over);
    go(one.left, over);
    go(one.left, two.bottom + 18);
    edge = width - margin;
    go(edge, two.bottom + 18);
  }
  // Along the top of the poster, down through its target, out to the nearer side and up again: the next one waits behind the hole.
  [...hits, last].forEach(([x, y], i) => {
    const lane = piled || !i ? pinned + (wide ? 0.055 * view : 26) : y - 0.3 * view;
    go(edge, lane);
    go(x, lane);
    go(x, y);
    if (i === hits.length) return;
    edge = x > width / 2 ? width - margin : margin;
    const out = y + (wide ? 0.1 * view : 52);
    go(x, out);
    go(edge, out);
  });
  const above = box(contact, true).top;
  go(last[0], above);
  go(end[0], above);
  go(...end);

  const route = createRoute(corners, wide ? 34 * u : 26);

  // --- When it gets where: distance along the route for scroll positions.
  const from = box(about).top - header;
  const furthest = document.documentElement.scrollHeight - view;
  /** Scroll position at which something at `y` stands at a share of the window's height. */
  const seen = (y: number, share: number) => {
    const content = y - share * view;
    return content <= from ? content : content + extra + (content > pinned ? pause : 0);
  };
  const marks: { distance: number; scroll: number; y: number }[] = [{ distance: 0, scroll: startScroll, y: start[1] }];
  const mark = (point: Point, scroll: number) => {
    const distance = route.find(point, marks[marks.length - 1].distance);
    marks.push({ distance, scroll, y: point[1] });
    return distance;
  };
  const during = (share: number) => from + extra * share;
  const draw = wide
    ? [
        [mark([one.left, one.bottom], from - view * 0.15), mark([one.left, one.top], from + extra * 0.12)],
        [mark([two.left, two.top], during(0.3)), mark([two.left, two.bottom], during(0.56))],
      ]
    : [
        [mark([one.left, one.top], seen(one.top, 0.62)), mark([one.left, one.bottom], seen(one.bottom, 0.72))],
        [mark([two.left, two.top], seen(two.top, 0.68)), mark([two.left, two.bottom], seen(two.bottom, 0.72))],
      ];
  const rule = wide ? [mark([two.left - 60, bottom], during(0.68)), mark([margin + 60, bottom], during(0.96))] : null;
  if (rule) about.style.setProperty("--from", `${two.left}px`);
  /** Scroll position at which the pile starts to stand still, and the length of one of its screens. */
  const begin = pinned + extra;
  const screen = pause / pileScreens(hits.length);
  const holes = hits.map((point, i) => {
    const distance = mark(point, piled ? begin + hitAt(i) * screen : seen(point[1], 0.5));
    // It is the tip that hits.
    marks[marks.length - 1].distance -= bulletLength / 2;
    return { distance };
  });
  mark(last, piled ? begin + pressAt(hits.length) * screen : seen(last[1], 0.5));
  marks.push({ distance: route.length, scroll: Math.min(furthest - 26, seen(end[1], 0.55)), y: end[1] });
  // Nothing happens before it can be seen, and nothing moves faster than the eye follows.
  marks.forEach((item, i) => {
    if (!i) return;
    item.scroll = Math.max(item.scroll, seen(item.y, 0.94), marks[i - 1].scroll + (item.distance - marks[i - 1].distance) * 0.09);
  });
  for (let i = marks.length - 1, limit = furthest - 14; i >= 0; i--) {
    marks[i].scroll = Math.min(marks[i].scroll, limit);
    limit = marks[i].scroll - 1;
  }
  const flight = curve(marks.map(({ scroll, distance }) => [scroll, distance]));

  const lists = skills.map((list, i) => {
    const place = i ? two : one;
    const up = wide && i === 0;
    list.style.setProperty("--from", up ? "100%" : "0%");
    const passed = (y: number) => (up ? place.bottom - y : y - place.top) / (place.bottom - place.top);
    const title = list.querySelector("h3")!;
    const shots = [...list.querySelectorAll("li")].map((item) => {
      const logo = item.querySelector("svg")!;
      const { x, y, width: size } = box(logo);
      // Along a row, the furthest one leaves first.
      const share = Math.min(0.99, passed(y) + 0.13 * (1 - (x - place.left) / place.width));
      const shot: Shot = { item, logo, from: [place.left, y], to: [x, y], size, turn: i + share, fired: false };
      return { shot, share };
    });
    return { list, title, share: passed(box(title).y), shots, range: draw[i] };
  });

  return {
    route,
    end,
    holes,
    dot,
    shots: lists.flatMap(({ shots }) => shots.map(({ shot }) => shot)),
    /** Where to jump for a finished About, and for Work at the top of the window. */
    anchors: { about: extra * 0.97, work: extra + box(document.querySelector(".work")!).top - box(about).top },
    distance: (scroll: number) => flight(scroll)[0],
    /** Puts the page in the state that belongs to a scroll position and the distance flown by then. */
    update(distance: number, scroll: number) {
      const nose = distance + bulletLength / 2;
      for (const { list, title, share: place, shots, range } of lists) {
        const share = Math.min(1, Math.max(0, (nose - range[0]) / (range[1] - range[0])));
        write(list, "--draw", share);
        write(title, "--in", ramp(share, place * 0.8, place * 0.8 + 0.2));
        for (const item of shots) item.shot.fired = share >= item.share;
      }
      // The section line grows both ways from where the bullet meets it.
      if (rule) write(about, "--draw", Math.min(1, Math.max(0, (nose - rule[0] + 60) / two.left)));
      if (piled) {
        pile.dataset.led = "";
        paintPile(pile, (scroll - begin) / screen, targets);
      }
      const landed = distance >= route.length - 0.5;
      write(stop, "--in", landed ? 1 : 0);
      if (landed !== "landed" in stop.dataset) {
        if (landed) stop.dataset.landed = "";
        else delete stop.dataset.landed;
      }
      // The red block follows once the full stop is there and the block can be seen.
      const away = !landed || block.getBoundingClientRect().top > view * 0.9;
      if (away !== "away" in block.dataset) {
        if (away) block.dataset.away = "";
        else delete block.dataset.away;
      }
    },
    clear,
  };
}

export type PagePath = ReturnType<typeof createPagePath>;
