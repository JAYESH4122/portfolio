import { Color, ExtrudeGeometry, MathUtils, Mesh, PlaneGeometry, Scene, ShadowMaterial, type BufferGeometry, type MeshStandardMaterial, type Texture } from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { contentScroll, type Entry } from "@/story/page-path";
import { createInk } from "./ink";
import { ramp, random } from "./motion";
import { createKeyLight } from "./studio";

const { clamp, damp, lerp } = MathUtils;
/** Seconds from the line to the paper, and back into it when scrolling up. */
const FLY = 1.05;
const BACK = 0.4;
/** Seconds between two logos, however fast the cursor goes by. */
const GAP = 0.05;
/** Share of the way at which a logo first touches the paper. The rest is one small bounce. */
const TOUCH = 0.76;
/** Thickness, as a share of the logo's size. */
const DEPTH = 0.2;
const HOT = new Color("#c4221e");
const COLD = new Color("#131313");

type Logo = {
  entry: Entry;
  mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  ink: ReturnType<typeof createInk>;
  a: number;
  b: number;
  c: number;
  /** 0 = in the line, 1 = lying on the paper. */
  p: number;
  /** How far the cursor lifts it, how red it is, and how far it still has to turn. */
  lift: number;
  hot: number;
  spin: number;
  touched: boolean;
  /** Seconds a tap keeps it up. */
  tapped: number;
};

/** A logo as a solid, one unit wide, from the very drawing the page shows. Its front face is at z = 0. */
function solidLogo(svg: SVGElement) {
  const [, , w, h] = svg.getAttribute("viewBox")!.split(/[\s,]+/).map(Number);
  const k = 1 / Math.max(w, h);
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><g transform="matrix(${k} 0 0 ${-k} ${(-w * k) / 2} ${(h * k) / 2})">${svg.innerHTML}</g></svg>`);
  const geometry = new ExtrudeGeometry(paths.flatMap((path) => SVGLoader.createShapes(path)), { depth: DEPTH, bevelEnabled: false, curveSegments: 5 });
  return geometry.translate(0, 0, -DEPTH);
}

/**
 * The skills. The cursor types each logo out of the line it draws: red at first, tumbling over the
 * paper, black when it lands. There the real logo takes over. Under the cursor they lift off again.
 */
export function createLogos(environment: Texture, wear: Texture) {
  const scene = new Scene();
  scene.environment = environment;
  const light = createKeyLight(1400, 460);
  light.shadow.radius = 5;
  const paper = new Mesh(new PlaneGeometry(6000, 6000), new ShadowMaterial({ color: "#111111", opacity: 0.2, depthWrite: false }));
  paper.receiveShadow = true;
  paper.renderOrder = -1;
  scene.add(light, light.target, paper);

  const base = createInk(environment, wear, 1);
  const rand = random(4711);
  const known = new Map<Element, Logo>();
  let logos: Logo[] = [];
  let middle = { x: 0, y: 0 };
  let changed = false;
  let wait = 0;

  const pointer = { x: 0, y: 0, over: false };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "mouse") Object.assign(pointer, { x: event.clientX, y: event.clientY, over: true });
  };
  const leave = () => (pointer.over = false);
  const tap = (event: PointerEvent) => {
    const logo = logos.find(({ entry }) => entry.item.contains(event.target as Node));
    if (!logo || logo.p < 1) return;
    logo.tapped = 0.75;
    logo.spin += Math.PI * 2;
  };
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", tap, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);

  const release = ({ entry }: Logo) => {
    entry.logo.style.opacity = "";
    entry.item.style.removeProperty("--in");
  };

  return {
    scene,
    /** Cuts the solids. Done once, before the first scroll, in slices short enough for the entrance to run on. */
    async build(svgs: Iterable<SVGElement>) {
      let start = performance.now();
      for (const svg of svgs) {
        if (performance.now() - start > 6) {
          await new Promise((resolve) => setTimeout(resolve));
          start = performance.now();
        }
        const ink = base.clone();
        const mesh = new Mesh(solidLogo(svg), ink.material);
        mesh.castShadow = true;
        mesh.visible = false;
        scene.add(mesh);
        known.set(svg, { entry: null!, mesh, ink, a: rand(), b: rand(), c: rand(), p: 0, lift: 0, hot: 0, spin: 0, touched: false, tapped: 0 });
      }
    },
    /** After the page was measured. Without entries the page simply shows its logos. */
    place(entries: Entry[]) {
      logos.forEach(release);
      logos = entries.map((entry) => Object.assign(known.get(entry.logo)!, { entry })).sort((a, b) => a.entry.turn - b.entry.turn);
      if (!logos.length) return;
      const [xs, ys] = [logos.map(({ entry }) => entry.to[0]), logos.map(({ entry }) => entry.to[1])];
      middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
      const spread = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 190;
      const lens = light.shadow.camera;
      lens.left = lens.bottom = -spread;
      lens.right = lens.top = spread;
      lens.updateProjectionMatrix();
      changed = true;
    },
    /** Once per frame: true while anything moves. A logo flies by itself once the cursor has set it off. */
    step(seconds: number) {
      if (!logos.length) return false;
      const scroll = contentScroll();
      const near = middle.y - scroll;
      const seen = near > -window.innerHeight * 0.6 && near < window.innerHeight * 1.6;
      let moving = changed;
      changed = false;
      wait = Math.max(0, wait - seconds);
      for (const logo of logos) {
        const { entry } = logo;
        const goal = entry.typed ? 1 : 0;
        const before = [logo.p, logo.lift, logo.hot, logo.spin];
        if (!seen) Object.assign(logo, { p: goal, lift: 0, hot: 0, spin: 0, tapped: 0, touched: false });
        else if (goal && !logo.p && wait > 0) moving = true;
        else {
          if (goal && !logo.p) wait += GAP;
          logo.p = goal ? Math.min(1, logo.p + seconds / FLY) : Math.max(0, logo.p - seconds / BACK);
          const [dx, dy] = [pointer.x - entry.to[0], pointer.y - (entry.to[1] - scroll)];
          const away = pointer.over ? Math.hypot(dx, dy) / entry.size : Infinity;
          const landed = logo.p === 1;
          const touched = landed && away < 0.75;
          if (touched && !logo.touched) logo.spin += Math.PI * 2;
          logo.touched = touched;
          logo.tapped = Math.max(0, logo.tapped - seconds);
          const up = !landed ? 0 : logo.tapped ? 1 : away < 4 ? Math.exp(-((away / 1.7) ** 2)) : 0;
          const ease = (from: number, to: number, speed: number) => (Math.abs(to - from) < 0.004 ? to : damp(from, to, speed, seconds));
          logo.lift = ease(logo.lift, Math.max(up, Math.min(0.9, logo.spin)), up > logo.lift ? 11 : 6);
          logo.hot = ease(logo.hot, touched || logo.tapped ? 1 : 0, 9);
          logo.spin = ease(logo.spin, 0, 4.6);
        }
        if (before.some((value, i) => value !== [logo.p, logo.lift, logo.hot, logo.spin][i])) moving = true;
      }
      // While something is up, it also follows the cursor.
      return moving || (pointer.over && logos.some(({ lift }) => lift > 0.004) && this.followed());
    },
    /** Whether the cursor has moved since the last frame. */
    followed: (() => {
      let last = "";
      return () => {
        const now = `${pointer.x} ${pointer.y}`;
        const other = now !== last;
        last = now;
        return other;
      };
    })(),
    /** Poses everything. True when there is something to draw. */
    update(toScreen: (x: number, y: number) => [number, number]) {
      let any = false;
      const scroll = contentScroll();
      for (const { entry, mesh, ink, a, b, c, p, lift, hot, spin } of logos) {
        const flying = p > 0 && p < 1;
        const up = p === 1 && lift > 0;
        mesh.visible = flying || up;
        any ||= mesh.visible;
        const hidden = p < 1 || up ? "0" : "";
        if (entry.logo.style.opacity !== hidden) entry.logo.style.opacity = hidden;
        const name = String(Math.round(ramp(p, 0.6, 0.9) * 100) / 100);
        if (entry.item.style.getPropertyValue("--in") !== name) entry.item.style.setProperty("--in", name);
        if (!mesh.visible) continue;

        const { size } = entry;
        const [tx, ty] = toScreen(...entry.to);
        let thick: number;
        if (flying) {
          const [fx, fy] = toScreen(...entry.from);
          const air = Math.min(1, p / TOUCH);
          const rest = clamp((p - TOUCH) / (1 - TOUCH), 0, 1);
          const left = 1 - air;
          const along = 1 - left ** 1.7;
          thick = 1 - ramp(p, 0.9, 1);
          const height = (1.9 + 1.5 * c) * size * 4 * air * left + 0.5 * size * Math.sin(Math.PI * rest) * (1 - rest);
          const wobble = 0.34 * Math.sin(rest * 9) * (1 - rest) ** 2;
          mesh.position.set(lerp(fx, tx, along), lerp(fy, ty, along) + (b - 0.35) * 1.7 * size * 4 * air * left, height + thick * DEPTH * size);
          mesh.rotation.set(left * (5 + 5 * a) + wobble * (a - 0.5) * 2, left * (4 + 6 * b) * (c > 0.5 ? 1 : -1) + wobble, left * (a - 0.5) * 7);
          mesh.scale.setScalar(size * ramp(air, 0, 0.22) || 0.001);
          mesh.material.color.lerpColors(HOT, COLD, ramp(air, 0.4, 1));
          ink.solid = 1 - ramp(p, 0.88, 1);
        } else {
          // It leans towards the cursor, more the further away the cursor is.
          const lean = (value: number) => clamp(value / (2.4 * size), -1, 1) * 0.75 * lift;
          const over = pointer.over && !entry.item.matches(":active");
          thick = ramp(lift, 0, 0.35);
          mesh.position.set(tx, ty, lift * 0.85 * size + thick * DEPTH * size);
          mesh.rotation.set(over ? lean(pointer.y - (entry.to[1] - scroll)) : 0, (over ? lean(pointer.x - entry.to[0]) : 0) + spin, 0);
          mesh.scale.setScalar(size);
          mesh.material.color.lerpColors(COLD, HOT, hot);
          ink.solid = ramp(lift, 0, 0.3);
        }
        mesh.scale.z = Math.max(0.001, thick) * size;
      }
      if (any) {
        const [x, y] = toScreen(middle.x, middle.y);
        light.position.sub(light.target.position);
        light.target.position.set(x, y, 0);
        light.position.add(light.target.position);
      }
      return any;
    },
    dispose() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", tap);
      document.documentElement.removeEventListener("pointerleave", leave);
      logos.forEach(release);
      known.forEach(({ mesh }) => [mesh.geometry, mesh.material].forEach((item) => item.dispose()));
      base.material.dispose();
      base.disposeMap();
      [paper.geometry, paper.material, light].forEach((item) => item.dispose());
    },
  };
}
