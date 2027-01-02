import { curve, ramp, settle } from "@/three/motion";
import { isHeld, OPENED, RIP, ripHold, tearLine, tipAt } from "./rip";

type Point = [x: number, y: number];

const lerp = (a: number, b: number, share: number) => a + (b - a) * share;

/** A logo the card fires out of the line it draws, in page positions. */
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

/** Scroll position as if About were not held: what About and everything up to the projects has really moved. */
export function contentScroll() {
  const hold = document.querySelector<HTMLElement>(".hold");
  return window.scrollY - (hold ? heldBy(hold) : 0);
}

/** The same without the hold of the projects, too: for the card, whose way knows neither. */
export function flightScroll() {
  const track = document.querySelector<HTMLElement>(".rip-track");
  return contentScroll() - (track ? ripHold(track).held : 0);
}

/**
 * The card's way through About, Work and Contact, taken from where the real
 * elements are. `startScroll` = scroll position at which it leaves the hero. All page effects are worked out from how far it has come.
 */
export function createPagePath(start: Point, startScroll: number, bulletLength: number) {
  const all = <T extends Element = HTMLElement>(selector: string) => [...document.querySelectorAll<T & HTMLElement>(selector)];
  const [hold] = all(".hold");
  const [about] = all(".about");
  const [contact] = all(".contact");
  const skills = all(".skills");
  const [track] = all(".rip-track");
  const [press] = all(".work-stamp .stamp");
  /** The lines down the sections between the stamp and Contact. */
  const trails = all(".trail");
  /** The services: a machine with a card reader, which this card goes down. */
  const [shop] = all(".services");
  const [landing] = all(".landing");
  const [calling] = all(".calling");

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
    delete landing.dataset.card;
    // The sheet over the projects follows the scroll position by itself again.
    delete track.dataset.tip;
    delete shop.dataset.waiting;
  };
  clear();

  // --- Where everything is, without the hold.
  const wide = window.innerWidth >= 900;
  const width = document.documentElement.clientWidth;
  const view = window.innerHeight;
  const header = document.querySelector("header")!.offsetHeight;
  const extra = hold.offsetHeight - (hold.firstElementChild as HTMLElement).offsetHeight;
  const held = isHeld(track);
  /** The projects' own hold. `pinned` = where they are when it begins. */
  const { extra: pause } = held ? ripHold(track) : { extra: 0 };
  const pinned = track.getBoundingClientRect().top + contentScroll();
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
  // The calling card the flying one turns into: its centre, its size and how far it is tilted, in degrees.
  const rest = { ...box(landing, true), size: landing.offsetWidth, tilt: parseFloat(getComputedStyle(calling).rotate) || 0 };
  const end: Point = [rest.x, rest.y];

  // --- Work: the tear across the sheet, and the closing stamp.
  const sheet = track.getBoundingClientRect();
  const tear = (x: number): Point => [sheet.left + x, pinned + (held ? tearLine(x, sheet.width, view) : 60)];
  // Still inside the first hold, but below the second.
  const last: Point = [box(press).x, box(press).y - pause];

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
    // Down beside the text and down both dividers, one below the other.
    const over = one.top - 17;
    go(start[0], over);
    go(one.left, over);
    edge = one.left;
  }
  // Straight across the sheet and out of the window, then back in for the stamp.
  const outside = width + bulletLength * 1.6;
  go(...tear(edge - sheet.left));
  go(...tear(outside - sheet.left));
  go(outside, last[1]);
  go(...last);
  // Along the top of each section to its line, and down that. Where text follows below a line, it goes round that, outside the window.
  const lines = trails.map((trail) => ({ trail, ...box(trail, true), edge: box(trail.closest("section")!, true).top }));
  let beside = last[0];
  for (const [i, line] of lines.entries()) {
    if (i && line.edge - lines[i - 1].bottom > 60) {
      // Far enough for its shadow, too.
      beside = outside + 70;
      go(beside, lines[i - 1].bottom);
    }
    go(beside, line.edge);
    go(line.left, line.edge);
    go(line.left, line.bottom);
    beside = line.left;
  }
  const above = box(contact, true).top;
  go(beside, above);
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
  /** Scroll position at which the projects start to stand still, and the length of one screen of it. */
  const begin = pinned + extra;
  const screen = pause / RIP.screens;
  const [enter, exit] = [mark(tear(edge - sheet.left), held ? begin + RIP.enter * screen : seen(pinned, 0.6)), mark(tear(sheet.width), held ? begin + RIP.exit * screen : seen(pinned, 0.4))];
  // Scraps fly wherever it crosses from one project to the next.
  const holes = held ? [0.12, 0.3, 0.5, 0.7, 0.88].map((share) => ({ distance: enter + (exit - enter) * share })) : [];
  const pressed = mark(last, seen(last[1], 0.72));
  const drawn = lines.map(({ trail, left, top, bottom }) => {
    const range = [mark([left, top], seen(top, 0.6)), mark([left, bottom], seen(bottom, 0.66))];
    return { trail, range };
  });
  // The card reader, as a share of the machine's height.
  const machine = box(shop.querySelector(".machine")!, true);
  const paid = drawn[0].range[0] + lerp(machine.top, machine.bottom, 0.5) - lines[0].top;
  marks.push({ distance: route.length, scroll: Math.min(furthest - 26, seen(end[1], 0.78)), y: end[1] });
  // Nothing happens before it can be seen, and nothing moves faster than the eye follows.
  marks.forEach((item, i) => {
    if (!i) return;
    item.scroll = Math.max(item.scroll, seen(item.y, 0.94), marks[i - 1].scroll + (item.distance - marks[i - 1].distance) * 0.09);
  });
  for (let i = marks.length - 1, limit = furthest - 14; i >= 0; i--) {
    marks[i].scroll = Math.min(marks[i].scroll, limit);
    limit = marks[i].scroll - 1;
  }
  /** Scroll position from which the card, once it has landed, turns over. Going back up, it has that far to turn back. */
  const touchdown = marks[marks.length - 1].scroll;
  const turning = touchdown + Math.min(70, (furthest - touchdown) / 2);
  const flight = curve(marks.map(({ scroll, distance }) => [scroll, distance]));

  // --- Where it jumps and turns over, in half turns. Over paper its red side is up, over the red sheet the black one.
  const jumps = [
    // Out from beside the headline, and from one list to the next.
    { from: draw[0][0] * (wide ? 0.4 : 0.15), to: draw[0][0] * 0.92, halves: 2 },
    { from: draw[0][1], to: draw[1][0], halves: 2 },
    { from: lerp(rule ? rule[1] + 60 : draw[1][1], enter, 0.12), to: lerp(rule ? rule[1] + 60 : draw[1][1], enter, 0.8), halves: 1 },
    // Out of sight, beside the window.
    { from: exit + 110, to: exit + 330, halves: 1 },
    // Off the stamp, from one line to the next, and off the last one.
    ...[pressed, ...drawn.map(({ range }) => range[1])].map((left, i) => ({ from: left + 30, to: drawn[i] ? lerp(left, drawn[i].range[0], 0.85) : lerp(left, route.length, 0.62), halves: 2 })),
      // Without room it stays down. The single half turns always happen: they say which side is up.
  ].filter(({ from, to, halves }) => halves === 1 || to - from > 90);
  const turned = (distance: number) => {
    let [roll, lift] = [0, 0];
    for (const { from, to, halves } of jumps) {
      const share = ramp(distance, from, to);
      roll += halves * Math.PI * share;
      lift += Math.sin(Math.PI * share);
    }
    return { roll, lift };
  };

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
    rest,
    shots: lists.flatMap(({ shots }) => shots.map(({ shot }) => shot)),
    /** Where to jump for a finished About, and for Work with all projects open. */
    anchors: { about: extra * 0.97, work: extra + pinned - box(about).top + (held ? OPENED * screen : 0) },
    distance: (scroll: number) => flight(scroll)[0],
    /** How far it has turned over by a distance, and how high it is off the paper, 0 to 1. */
    turned,
    /** Puts the page in the state that belongs to a scroll position and the distance flown by then. */
    update(distance: number, scroll: number) {
      const nose = distance + bulletLength / 2;
      for (const { list, title, share: place, shots, range } of lists) {
        const share = Math.min(1, Math.max(0, (nose - range[0]) / (range[1] - range[0])));
        write(list, "--draw", share);
        write(title, "--in", ramp(share, place * 0.8, place * 0.8 + 0.2));
        for (const item of shots) item.shot.fired = share >= item.share;
      }
      // The section line grows both ways from where the card meets it.
      if (rule) write(about, "--draw", Math.min(1, Math.max(0, (nose - rule[0] + 60) / two.left)));
      if (held) {
        // The tear is exactly where the tip is. Once that has left, it runs on until all is open.
        const tip = nose < enter ? 0 : nose < exit ? route.at(nose)[0] - sheet.left : Math.max(sheet.width, tipAt((scroll - begin) / screen, sheet.width));
        const text = tip.toFixed(1);
        if (track.dataset.tip !== text) track.dataset.tip = text;
      }
      write(press, "--press", settle(nose, pressed - 40, pressed + 50));
      for (const { trail, range } of drawn) write(trail, "--draw", Math.min(1, Math.max(0, (nose - range[0]) / (range[1] - range[0]))));
      if (nose < paid) shop.dataset.waiting = "";
      else delete shop.dataset.waiting;
      const landed = distance >= route.length - 0.5;
      // The calling card takes the place of the flying one, and turns over.
      const card = !landed ? "away" : scroll < turning ? "back" : undefined;
      if (card === landing.dataset.card) return;
      if (card) landing.dataset.card = card;
      else delete landing.dataset.card;
    },
    clear,
  };
}

export type PagePath = ReturnType<typeof createPagePath>;
