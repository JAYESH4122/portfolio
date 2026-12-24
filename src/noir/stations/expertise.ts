import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, PlaneGeometry, TubeGeometry, Vector3, ExtrudeGeometry, Shape, Path } from "three";
import { skills } from "@/config/site";
import { placeBullet } from "../bullet";
import { engraved, faces, fitText } from "../engrave";
import { block, free, Kit, type V3 } from "../kit";
import type { Build, Station, Tools } from "../station";

/** The panel turns round its middle; both sides share these measures. */
const measures = (phone: boolean) => (phone ? { w: 2.5, h: 4.1, d: 0.3 } : { w: 5.4, h: 3.0, d: 0.34 });

const bolt = () => new CylinderGeometry(0.036, 0.04, 0.03, 6).rotateX(Math.PI / 2);

/** A toothed wheel, flat towards the viewer. */
function gear(radius: number, teeth: number, thick: number) {
  const shape = new Shape();
  const tooth = 0.11 * Math.sqrt(radius);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const s = (Math.PI * 2) / teeth;
    for (const [k, r] of [[0, radius - tooth], [0.22, radius - tooth], [0.34, radius], [0.62, radius], [0.76, radius - tooth]]) {
      const p: [number, number] = [Math.cos(a + s * k) * r, Math.sin(a + s * k) * r];
      if (i === 0 && k === 0) shape.moveTo(...p);
      else shape.lineTo(...p);
    }
  }
  shape.closePath();
  const inner = radius * 0.62;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    shape.holes.push(new Path().absarc(Math.cos(a) * inner * 0.92, Math.sin(a) * inner * 0.92, radius * 0.17, 0, Math.PI * 2, true) as Path);
  }
  const geometry = new ExtrudeGeometry(shape, { depth: thick, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 18 });
  return geometry.translate(0, 0, -thick / 2);
}

/** Front: what people see. One clean sheet of steel, the skills on raised plates in strict order. */
function createFront({ surfaces, window: { phone } }: Tools) {
  const { w, h, d } = measures(phone);
  const { anton, inter } = faces();
  const kit = new Kit();
  const group = new Group();
  const cuts: { dispose(): void }[] = [];
  kit.add(surfaces.dark, block(w, h, d, 0.05));
  // A frame round the edge, and bolts on it.
  const rim = 0.1;
  for (const y of [-1, 1]) kit.add(surfaces.steel, block(w, rim, 0.05, 0.015), { at: [0, y * (h / 2 - rim / 2), d / 2 + 0.012] });
  for (const x of [-1, 1]) kit.add(surfaces.steel, block(rim, h - rim * 2, 0.05, 0.015), { at: [x * (w / 2 - rim / 2), 0, d / 2 + 0.012] });
  const [bx, by] = phone ? [2, 4] : [5, 3];
  for (let i = 0; i <= bx; i++) for (const y of [-1, 1]) kit.add(surfaces.bright, bolt(), { at: [(i / bx - 0.5) * (w - rim), y * (h / 2 - rim / 2), d / 2 + 0.045], turn: [0, 0, i] });
  for (let i = 1; i < by; i++) for (const x of [-1, 1]) kit.add(surfaces.bright, bolt(), { at: [x * (w / 2 - rim / 2), (i / by - 0.5) * (h - rim), d / 2 + 0.045], turn: [0, 0, i] });

  const plate = (x: number, y: number, pw: number, ph: number, lift: number, sharp: number, tone: number, draw: (c: CanvasRenderingContext2D) => void) => {
    kit.add(surfaces.steel, block(pw, ph, 0.07, 0.014), { at: [x, y, d / 2 + lift - 0.036] });
    const cut = engraved({ width: pw - 0.04, height: ph - 0.04, sharp, tone, draw });
    const face = new Mesh(new PlaneGeometry(pw - 0.04, ph - 0.04), cut.material);
    face.position.set(x, y, d / 2 + lift + 0.001);
    face.receiveShadow = true;
    group.add(face);
    cuts.push(cut);
  };
  const inside = w - rim * 2 - 0.12;
  const head = phone ? 0.86 : 0.9;
  const top = h / 2 - rim - 0.06;
  plate(0, top - head / 2, inside, head, 0.05, phone ? 640 : 380, 74, (c) => {
    c.textBaseline = "alphabetic";
    const size = phone ? 0.66 : 0.76;
    fitText(c, "FRONTEND", 0.1, head / 2 - 0.02 + size * 0.43, size, inside - 0.24, (s) => `400 ${s}px ${anton}`);
  });
  const columns = phone ? 1 : 3;
  const rows = Math.ceil(skills.frontend.length / columns);
  const gap = 0.07;
  const area = top - head - gap + (h / 2 - rim - 0.06);
  const pw = (inside - gap * (columns - 1)) / columns;
  const ph = (area - gap * (rows - 1)) / rows;
  skills.frontend.forEach((name, i) => {
    const [col, row] = [i % columns, Math.floor(i / columns)];
    plate(-inside / 2 + pw / 2 + col * (pw + gap), top - head - gap - ph / 2 - row * (ph + gap), pw, ph, 0.075, phone ? 640 : 460, 60, (c) => {
      c.textBaseline = "middle";
      const size = phone ? 0.25 : 0.25;
      if (phone) fitText(c, name, 0.12, (ph - 0.04) / 2 + 0.012, size, pw - 0.3, (s) => `500 ${s}px ${inter}`);
      else fitText(c, name, 0.13, ph - 0.27, size, pw - 0.3, (s) => `500 ${s}px ${inter}`);
      if (!phone) c.fillRect(0.13, ph - 0.5, 0.26, 0.014);
    });
  });
  group.add(kit.build());
  return { group, cuts };
}

/** Back: what makes it move. Rails with carriages, cables between them, and wheels that drive it. */
function createBack({ surfaces, window: { phone } }: Tools) {
  const { w, h, d } = measures(phone);
  const { anton, inter } = faces();
  const kit = new Kit();
  const group = new Group();
  const cuts: { dispose(): void }[] = [];
  // An open tray: the sheet of the front seen from behind, with a deep frame round it.
  kit.add(surfaces.stone, block(w, h, 0.08, 0.02), { at: [0, 0, -d / 2 + 0.05] });
  const rim = 0.12;
  for (const y of [-1, 1]) kit.add(surfaces.steel, block(w, rim, d, 0.02), { at: [0, y * (h / 2 - rim / 2), 0] });
  for (const x of [-1, 1]) kit.add(surfaces.steel, block(rim, h, d, 0.02), { at: [x * (w / 2 - rim / 2), 0, 0] });
  for (const x of [-1, 1]) for (let i = 0; i <= 4; i++) kit.add(surfaces.bright, bolt(), { at: [x * (w / 2 - rim / 2), (i / 4 - 0.5) * (h - rim), d / 2 + 0.012] });

  const plate = (x: number, y: number, pw: number, ph: number, z: number, sharp: number, tone: number, draw: (c: CanvasRenderingContext2D) => void) => {
    const cut = engraved({ width: pw, height: ph, sharp, tone, draw });
    const face = new Mesh(new PlaneGeometry(pw, ph), cut.material);
    face.position.set(x, y, z);
    face.receiveShadow = true;
    group.add(face);
    cuts.push(cut);
  };
  const inside = w - rim * 2;
  const head = phone ? 0.62 : 0.62;
  const top = h / 2 - rim;
  // The name on a bar that spans the tray.
  const barW = phone ? inside : inside * 0.66;
  kit.add(surfaces.dark, block(barW, head, 0.1, 0.018), { at: [-inside / 2 + barW / 2, top - head / 2, 0.08] });
  plate(-inside / 2 + barW / 2, top - head / 2, barW - 0.05, head - 0.05, 0.132, phone ? 640 : 460, 70, (c) => {
    c.textBaseline = "alphabetic";
    fitText(c, "BACKEND & TOOLS", 0.1, head / 2 - 0.025 + 0.2, 0.47, barW - 0.3, (s) => `400 ${s}px ${anton}`);
  });

  // Rails: two carriages on each.
  const works = phone ? inside : inside * 0.76;
  const rows = 4;
  const area = top - head + top;
  const step = area / rows;
  const spots: V3[] = [];
  const cw = phone ? 0.96 : 1.42;
  const ch = Math.min(step * 0.6, 0.42);
  for (let r = 0; r < rows; r++) {
    const y = top - head - step * (r + 0.5);
    for (const o of [-1, 1]) kit.add(surfaces.bright, new CylinderGeometry(0.026, 0.026, works, 16).rotateZ(Math.PI / 2), { at: [-inside / 2 + works / 2, y + o * ch * 0.3, 0.0] });
    for (const x of [0.04, works - 0.04]) kit.add(surfaces.steel, block(0.08, ch * 1.02, 0.17, 0.014), { at: [-inside / 2 + x, y, -0.03] });
    // Carriages stand where they happened to stop, never in line with the row above.
    const slack = works - 0.2 - cw * 2;
    const shift = [0.12, 0.78, 0.35, 0.95][r] * slack * 0.5;
    const lots = [0.1 + shift, 0.1 + shift + cw + slack * 0.42];
    lots.forEach((x, k) => {
      const name = skills.backend[r * 2 + k];
      if (!name) return;
      const cx = -inside / 2 + x + cw / 2;
      kit.add(surfaces.steel, block(cw, ch, 0.17, 0.022), { at: [cx, y, 0.06] });
      for (const side of [-1, 1]) kit.add(surfaces.black, block(0.07, ch * 0.8, 0.21, 0.014), { at: [cx + side * (cw / 2 - 0.02), y, 0.05] });
      plate(cx, y, cw - 0.16, ch - 0.05, 0.147, phone ? 640 : 520, 74, (c) => {
        c.textBaseline = "middle";
        c.textAlign = "center";
        fitText(c, name, (cw - 0.16) / 2, (ch - 0.05) / 2 + 0.01, phone ? 0.185 : 0.225, cw - 0.26, (s) => `600 ${s}px ${inter}`);
      });
      spots.push([cx, y, 0.02]);
    });
  }

  // Cables hang behind the carriages, from one row to the next. One of them is live.
  const cable = (points: V3[], thick: number, live = false) =>
    kit.add(live ? surfaces.red : surfaces.rubber, new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal"), 60, thick, 10));
  for (let i = 0; i + 2 < spots.length; i++) {
    const [a, b] = [spots[i], spots[i + 2]];
    const side = i % 2 ? 1 : -1;
    const out = side * (cw / 2 + 0.05);
    cable([[a[0] + out * 0.7, a[1] - ch * 0.4, 0.0], [a[0] + out * 0.72, a[1] - ch * 0.66, 0.02], [(a[0] + b[0]) / 2 + out * 0.75, (a[1] + b[1]) / 2, 0.05], [b[0] + out * 0.6, b[1] + ch * 0.66, 0.02], [b[0] + out * 0.6, b[1] + ch * 0.4, 0]], 0.03, i === 3 || i === 0);
  }

  if (!phone) {
    // The drive, on the right: three wheels that mesh, and the cables that leave it.
    const x = inside / 2 - (inside - works) / 2;
    const wheels: [number, number, number, number, number][] = [[x + 0.06, 0.62, 0.42, 20, 0.0], [x - 0.12, -0.06, 0.29, 14, 0.12], [x + 0.14, -0.72, 0.44, 21, 0.05]];
    for (const [gx, gy, r, teeth, turn] of wheels) {
      kit.add(surfaces.bright, gear(r, teeth, 0.1), { at: [gx, gy, 0.0], turn: [0, 0, turn] });
      kit.add(surfaces.bright, new CylinderGeometry(r * 0.2, r * 0.22, 0.2, 32).rotateX(Math.PI / 2), { at: [gx, gy, 0.02] });
      kit.add(surfaces.black, new CylinderGeometry(r * 0.09, r * 0.09, 0.03, 6).rotateX(Math.PI / 2), { at: [gx, gy, 0.128] });
    }
    for (let i = 0; i < 4; i++) {
      const y = top - 0.1 - i * 0.085;
      cable([[-inside / 2 + barW - 0.02, y, 0.04], [-inside / 2 + barW + 0.3, y - 0.01, 0.06], [x - 0.1 + i * 0.06, y - 0.02 + i * 0.02, 0.07], [inside / 2 - 0.05, top - 0.36 - i * 0.05, 0.05]], 0.03, i === 2);
    }
  }
  group.add(kit.build());
  return { group, cuts };
}

function station(tools: Tools, side: "front" | "back"): Station {
  const { surfaces, window } = tools;
  const { phone, width, height } = window;
  const { w, h } = measures(phone);
  const made = side === "front" ? createFront(tools) : createBack(tools);
  const panel = new Group().add(made.group);
  const middle = h / 2 + 0.42;
  const kit = new Kit();
  // It stands on one post, the axis it turns round.
  kit.add(surfaces.black, new CylinderGeometry(0.11, 0.11, 0.42, 32), { at: [0, 0.21, 0] });
  kit.add(surfaces.dark, new CylinderGeometry(0.62, 0.68, 0.08, 64), { at: [0, 0.035, 0] });
  panel.position.y = middle;
  panel.rotation.y = side === "front" ? (phone ? -0.2 : -0.3) : phone ? 0.2 : 0.3;
  const group = new Group().add(panel, kit.build());
  // Front: the bullet is about to strike the near edge. Back: it has gone round and leaves on the other side.
  const spin = panel.rotation.y;
  const edge: V3 = [Math.cos(spin) * (w / 2), middle, -Math.sin(spin) * (w / 2)];
  const s = side === "front" ? 1 : -1;
  const at: V3 = phone ? [s * (w / 2 - 0.42), middle + h / 2 + 0.24, 0.5] : [s * edge[0] + s * 0.26, middle + h * 0.31, s * edge[2] + 0.02];
  group.add(placeBullet(surfaces.brass, phone ? 0.36 : 0.4, at, side === "front" ? [0, phone ? 0.15 : Math.PI + 0.25, 0] : [0, phone ? 0.15 : 0.5, 0]));

  const top = window.box(".stop-title").top;
  const text = window.box(".label");
  const from = Math.max(top, text.top + text.height + (phone ? 40 : 22));
  const room = { left: phone ? 14 : width * (side === "front" ? 0.075 : 0.125), top: from, width: phone ? width - 28 : width * 0.8, height: height - from - (phone ? 26 : height * 0.055) };
  return {
    group,
    back: 2.3,
    shot: { at: [0, middle, 0], size: phone ? [w * 1.0, h * 1.03] : [w * 1.0, h * 1.05], yaw: 0, pitch: 3, lens: 28, region: room },
    light: {
      pool: { from: [-s * 1.9, middle + 3.9, 6.4], to: [0, middle, 0], wide: 22, power: side === "front" ? 330 : 420 },
      wash: { from: [s * 0.6, middle + 1.7, 0.2], to: [0, middle + 0.5, -2.3], wide: 55, power: 26.1 },
      edge: { from: [s * 5, 2.5, -1.8], power: 3 },
      ember: { at: [at[0] - s * 0.05, at[1] - 0.08, at[2] + 0.4], power: 1.5, reach: 4 },
      room: side === "front" ? 1.15 : 1.35,
    },
    dispose() {
      made.cuts.forEach((cut) => cut.dispose());
      free(group);
    },
  };
}

export const buildFront: Build = (tools) => station(tools, "front");
export const buildBack: Build = (tools) => station(tools, "back");
