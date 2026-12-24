import {
  AdditiveBlending, CanvasTexture, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial,
  SRGBColorSpace, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector2, Vector3,
} from "three";
import { random } from "@/three/motion";
import type { Region } from "../camera";
import { engraved, faces, fitText } from "../engrave";
import { block, free, Kit, type V3 } from "../kit";
import { loadModel } from "../model";
import type { Build, Window } from "../station";

/** What the text leaves free: on the right of it, on a phone above it. */
function beside(window: Window): Region {
  const { phone, width, height } = window;
  const text = window.box(".stop-text");
  const top = 60;
  if (phone) return { left: 16, top, width: width - 32, height: text.top - top - 18 };
  const left = text.left + text.width + width * 0.03;
  return { left, top: top + height * 0.04, width: width * 0.965 - left, height: height * 0.9 - top };
}

const tube = (points: V3[], thick: number, parts = 40, closed = false) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), closed, "centripetal"), parts, thick, 12, closed);

/** Light in dusty air, brightest at the lamp, never a neon tube. It starts at the origin and goes up. */
function createBeam(near: number, wide: number, length: number, power: number, end: number) {
  const mesh = new Mesh(
    new CylinderGeometry(wide, near, length, 64, 1, true).translate(0, length / 2, 0),
    new ShaderMaterial({
      uniforms: { power: { value: power }, end: { value: end } },
      vertexShader: "varying vec3 vN; varying vec3 vV; varying float vAlong; void main() { vAlong = uv.y; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
      fragmentShader: "uniform float power; uniform float end; varying vec3 vN; varying vec3 vV; varying float vAlong; void main() { float body = pow( abs( dot( normalize( vN ), normalize( vV ) ) ), 1.8 ); gl_FragColor = vec4( vec3( 1.0, 0.95, 0.88 ) * body * mix( power, end, vAlong ), 1.0 ); }",
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false,
    }),
  );
  return mesh;
}

/** Wear Wine: a black shirt on its hanger, with a red tag. */
export const buildShirt: Build = async ({ surfaces, window }) => {
  const model = await loadModel("/models/shirt.bin");
  const group = new Group();
  const s = 2.9;
  const hung = new Group();
  hung.scale.setScalar(s);
  for (const [name, material] of [["shirt", surfaces.cloth], ["collar", surfaces.cloth], ["strip", surfaces.cloth], ["hanger", surfaces.steel]] as const) {
    const mesh = new Mesh(model[name], material);
    mesh.castShadow = mesh.receiveShadow = true;
    hung.add(mesh);
  }
  const small = new Kit(4);
  // The hook, over the rail.
  const over = 0.128;
  const swing = Math.PI / 2 + 0.34;
  const hook = ([[0, -0.012], [0, 0.05], [0.004, 0.072], [0.021, 0.09], [0.021, 0.115], [0, over], [-0.021, 0.115], [-0.024, 0.098]] as const).map(([a, y]): V3 => [Math.cos(swing) * a, y, -Math.sin(swing) * a]);
  small.add(surfaces.bright, tube(hook, 0.0034));
  const middle = [-0.1707, -0.2657, -0.3694, -0.4644, -0.5681, -0.6718];
  const out = [0.0144, 0.0263, 0.0302, 0.0313, 0.0329, 0.0339];
  middle.forEach((y, i) => small.add(surfaces.black, new CylinderGeometry(0.0062, 0.0062, 0.003, 20).rotateX(Math.PI / 2), { at: [0, y, out[i] + 0.0045] }));
  // The tag hangs from the second button on a thread.
  const tag: V3 = [0.062, -0.37, 0.078];
  small.add(surfaces.card, tube([[0, middle[1], out[1] + 0.006], [0.03, middle[1] - 0.014, 0.05], [tag[0] - 0.007, tag[1] + 0.052, tag[2]]], 0.0009, 20));
  const paper = new Kit(3);
  paper.add(surfaces.red, block(0.074, 0.118, 0.0024, 0.001), { at: tag, turn: [0.05, 0.28, 0.13] });
  paper.add(surfaces.bright, new TorusGeometry(0.0052, 0.0013, 8, 20), { at: [tag[0] - 0.007, tag[1] + 0.047, tag[2] + 0.001], turn: [0.05, 0.28, 0.13] });
  hung.add(small.build(), paper.build());
  const rail = 3.02;
  hung.position.y = rail + 0.036 - (over - 0.0034) * s;
  hung.rotation.y = -0.34;
  const bar = new Kit();
  bar.add(surfaces.steel, new CylinderGeometry(0.036, 0.036, 12, 24).rotateZ(Math.PI / 2), { at: [0, rail, 0] });
  group.add(hung, bar.build());
  return {
    group, back: 1.15,
    shot: { at: [0, 1.82, 0], size: [2.35, 2.75], yaw: 7, pitch: 1, lens: 26, region: beside(window) },
    light: {
      pool: { from: [3.4, 4.2, 4.6], to: [0, 1.8, 0], wide: 22, power: 300 },
      wash: { from: [-0.5, 3.3, 0.55], to: [-0.1, 1.55, -1.15], wide: 60, power: 34.8 },
      edge: { from: [-3.2, 2.6, -1.7], power: 6 },
    },
    dispose: () => free(group),
  };
};

/** Job Radar: a dish among dozens of signals. Its beam rests on the one that matters. */
export const buildRadar: Build = ({ surfaces, window }) => {
  const { phone } = window;
  const group = new Group();
  const centre = new Vector3(phone ? -0.42 : -0.62, 1.42, 0.35);
  const target = new Vector3(phone ? 0.86 : 1.22, phone ? 2.5 : 2.36, -0.25);
  const facing = target.clone().sub(centre).normalize();
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), facing);

  // --- The dish: a true parabola, so its struts can meet where the signals do.
  const [radius, focus] = [0.78, 0.5];
  const bowl: Vector2[] = [];
  for (let i = 0; i <= 26; i++) bowl.push(new Vector2((i / 26) * radius, ((i / 26) * radius) ** 2 / (4 * focus)));
  const lip = bowl[26].y;
  bowl.push(new Vector2(radius + 0.018, lip + 0.006), new Vector2(radius + 0.02, lip - 0.02));
  for (let i = 25; i >= 0; i--) bowl.push(new Vector2((i / 26) * radius, ((i / 26) * radius) ** 2 / (4 * focus) - 0.028));
  const head = new Kit(1.2);
  head.add(surfaces.steel, new LatheGeometry(bowl, 96));
  head.add(surfaces.bright, new TorusGeometry(radius + 0.012, 0.014, 10, 96).rotateX(Math.PI / 2), { at: [0, lip - 0.004, 0] });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const path = [0.16, 0.36, 0.58, 0.76].map((r): V3 => [Math.cos(a) * r, (r * r) / (4 * focus) - 0.05, Math.sin(a) * r]);
    head.add(surfaces.dark, tube(path, 0.013, 14));
  }
  for (const r of [0.34, 0.58]) head.add(surfaces.dark, new TorusGeometry(r, 0.012, 8, 72).rotateX(Math.PI / 2), { at: [0, (r * r) / (4 * focus) - 0.055, 0] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    head.add(surfaces.bright, tube([[Math.cos(a) * 0.66, 0.66 ** 2 / 2, Math.sin(a) * 0.66], [Math.cos(a) * 0.035, focus + 0.03, Math.sin(a) * 0.035]], 0.011, 6));
  }
  head.add(surfaces.steel, new CylinderGeometry(0.05, 0.07, 0.15, 32), { at: [0, focus + 0.05, 0] });
  head.add(surfaces.black, new CylinderGeometry(0.062, 0.055, 0.03, 32), { at: [0, focus - 0.035, 0] });
  head.add(surfaces.dark, new CylinderGeometry(0.17, 0.13, 0.2, 40), { at: [0, -0.12, 0] });
  head.add(surfaces.steel, block(0.34, 0.12, 0.34, 0.02), { at: [0, -0.26, 0] });
  const dish = head.build();
  dish.position.copy(centre);
  dish.quaternion.copy(turn);

  // --- What carries it: fork, turntable, column.
  const stand = new Kit();
  const pivot = centre.clone().addScaledVector(facing, -0.26);
  for (const z of [-1, 1]) {
    stand.add(surfaces.dark, block(0.17, 0.5, 0.05, 0.018), { at: [pivot.x, pivot.y - 0.14, pivot.z + z * 0.215] });
    stand.add(surfaces.bright, new CylinderGeometry(0.052, 0.052, 0.035, 32).rotateX(Math.PI / 2), { at: [pivot.x, pivot.y, pivot.z + z * 0.25] });
  }
  stand.add(surfaces.dark, block(0.26, 0.07, 0.5, 0.02), { at: [pivot.x, pivot.y - 0.41, pivot.z] });
  stand.add(surfaces.steel, new CylinderGeometry(0.21, 0.21, 0.06, 48), { at: [pivot.x, pivot.y - 0.475, pivot.z] });
  stand.add(surfaces.black, new CylinderGeometry(0.105, 0.13, pivot.y - 0.5, 40), { at: [pivot.x, (pivot.y - 0.5) / 2, pivot.z] });
  stand.add(surfaces.dark, new CylinderGeometry(0.4, 0.44, 0.07, 64), { at: [pivot.x, 0.035, pivot.z] });
  for (let i = 0; i < 8; i++) stand.add(surfaces.bright, new CylinderGeometry(0.022, 0.022, 0.03, 6), { at: [pivot.x + Math.cos((i / 8) * Math.PI * 2) * 0.33, 0.08, pivot.z + Math.sin((i / 8) * Math.PI * 2) * 0.33] });

  // --- The field: thin rods, a small disc on each. All steel, one red.
  const rand = random(29);
  const disc = (x: number, y: number, z: number, material: typeof surfaces.steel, r = 0.068) => {
    stand.add(material, new CylinderGeometry(r, r, 0.022, 32).rotateX(Math.PI / 2), { at: [x, y, z], turn: [0, -0.35, 0] });
    stand.add(surfaces.dark, new CylinderGeometry(0.0065, 0.0065, y - r, 8), { at: [x, (y - r) / 2, z] });
  };
  const count = phone ? 9 : 17;
  for (let i = 0; i < count; i++) {
    const x = (phone ? 0.24 : 0.16) + ((i + 0.5) / count) * (phone ? 0.94 : 1.72);
    const y = 0.62 + rand() * 1.55;
    const z = -0.75 + rand() * 0.9;
    if (Math.hypot(x - target.x, y - target.y) < 0.3) continue;
    disc(x, y, z, surfaces.steel, 0.045 + rand() * 0.03);
  }
  disc(target.x, target.y, target.z, surfaces.red, 0.115);

  // --- The beam, from the horn to the one that counts.
  const length = target.clone().sub(centre).length() - focus - 0.1;
  const beam = createBeam(0.045, 0.15, length, 0.26, 0.1);
  beam.position.copy(centre).addScaledVector(facing, focus + 0.1);
  beam.quaternion.copy(turn);
  group.add(dish, stand.build(), beam);
  return {
    group, back: 1.9,
    shot: { at: [phone ? 0.04 : 0.17, 1.42, 0], size: phone ? [2.4, 2.66] : [3.2, 2.86], yaw: 10, pitch: 4, lens: 27, region: beside(window) },
    light: {
      pool: { from: [1.4, 4.6, 5.4], to: [0.1, 1.3, 0], wide: 22, power: 290 },
      wash: { from: [0.9, 3.2, 0.2], to: [0.7, 1.7, -1.9], wide: 54, power: 14.5 },
      edge: { from: [3.4, 2.4, -2], power: 3 },
      ember: { at: [target.x - 0.13, target.y - 0.02, target.z + 0.34], power: 0.22, reach: 2.2 },
      room: 1.1,
    },
    dispose() {
      beam.geometry.dispose();
      beam.material.dispose();
      free(group);
    },
  };
};

/** My Learning Brain: a cabinet of cards. One drawer is open, and one card has come up. */
export const buildDrawer: Build = ({ surfaces, window }) => {
  const { phone } = window;
  const group = new Group();
  const kit = new Kit(1);
  const [columns, rows] = phone ? [2, 3] : [3, 3];
  const [dw, dh, deep] = [0.62, 0.42, 0.95];
  const [w, h] = [columns * dw + 0.12, rows * dh + 0.12];
  const foot = 0.2;
  const [openCol, openRow] = [phone ? 0 : 1, 2];
  const spot = (c: number, r: number): [number, number] => [(c - (columns - 1) / 2) * dw, foot + 0.06 + dh * (r + 0.5)];
  // The body, built round the hole of the open drawer.
  const [ox, oy] = spot(openCol, openRow);
  kit.add(surfaces.dark, block(w, 0.06, deep, 0.012), { at: [0, foot + 0.03, -deep / 2] });
  kit.add(surfaces.dark, block(w + 0.05, 0.05, deep + 0.05, 0.014), { at: [0, foot + h - 0.02, -deep / 2] });
  for (const x of [-1, 1]) kit.add(surfaces.dark, block(0.05, h, deep, 0.012), { at: [x * (w / 2 - 0.025), foot + h / 2, -deep / 2] });
  kit.add(surfaces.black, block(w - 0.06, h - 0.06, 0.04, 0.01), { at: [0, foot + h / 2, -deep + 0.03] });
  for (let c = 1; c < columns; c++) kit.add(surfaces.dark, block(0.024, h - 0.06, deep - 0.06, 0.006), { at: [(c - columns / 2) * dw, foot + h / 2, -deep / 2 - 0.015] });
  for (let r = 1; r < rows; r++) kit.add(surfaces.dark, block(w - 0.06, 0.024, deep - 0.06, 0.006), { at: [0, foot + 0.06 + dh * r, -deep / 2 - 0.015] });
  for (const x of [-1, 1]) for (const z of [-0.08, -deep + 0.08]) kit.add(surfaces.black, block(0.06, foot, 0.06, 0.008), { at: [x * (w / 2 - 0.07), foot / 2, z] });

  const front = (x: number, y: number, z: number) => {
    kit.add(surfaces.steel, block(dw - 0.045, dh - 0.045, 0.045, 0.014), { at: [x, y, z] });
    // Label holder with its paper, and a cupped pull.
    kit.add(surfaces.bright, block(0.25, 0.105, 0.014, 0.005), { at: [x, y + 0.075, z + 0.027] });
    kit.add(surfaces.card, block(0.215, 0.072, 0.01, 0.002), { at: [x, y + 0.075, z + 0.031] });
    kit.add(surfaces.bright, new TorusGeometry(0.062, 0.014, 12, 28, Math.PI).rotateZ(Math.PI), { at: [x, y - 0.045, z + 0.038], turn: [0.5, 0, 0] });
    kit.add(surfaces.bright, block(0.165, 0.022, 0.024, 0.006), { at: [x, y - 0.043, z + 0.03] });
  };
  for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) if (c !== openCol || r !== openRow) front(...spot(c, r), 0);

  // --- The open drawer and its cards.
  const out = 0.62;
  front(ox, oy, out);
  for (const x of [-1, 1]) kit.add(surfaces.dark, block(0.014, dh * 0.56, out + 0.12, 0.004), { at: [ox + x * (dw / 2 - 0.045), oy - 0.06, out / 2 - 0.08] });
  kit.add(surfaces.black, block(dw - 0.09, 0.014, out + 0.12, 0.004), { at: [ox, oy - 0.165, out / 2 - 0.08] });
  const rand = random(12);
  const cards = 25;
  const up = 15;
  const cw = dw - 0.11;
  let raised: V3 = [0, 0, 0];
  for (let i = 0; i < cards; i++) {
    const z = 0.03 + (i / cards) * (out - 0.09);
    if (i === up) {
      raised = [ox, oy + 0.4, z];
      continue;
    }
    const high = 0.27 + (i % 6 === 2 ? 0.03 : 0) + rand() * 0.008;
    // Those behind the gap lean back, those in front of it lean forward.
    kit.add(surfaces.card, block(cw, high, 0.007, 0.002), { at: [ox + (rand() - 0.5) * 0.008, oy - 0.155 + high / 2, z], turn: [i < up ? -0.13 : 0.1, 0, 0] });
  }

  // --- The card that came up: a note with one line that matters.
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 440;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#cfc7b8";
  c.fillRect(0, 0, 640, 440);
  c.fillStyle = "#1a1a1c";
  c.fillRect(48, 54, 250, 26);
  for (const [y, long] of [[126, 540], [168, 500], [294, 520], [336, 430], [378, 300]]) c.fillRect(48, y, long, 9);
  c.fillStyle = "#cf2620";
  c.fillRect(48, 206, 470, 46);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const note = new MeshStandardMaterial({ map, roughness: 0.85, dithering: true });
  const sheet = new Mesh(new PlaneGeometry(cw, cw * 0.6875), note);
  sheet.position.set(raised[0], raised[1], raised[2] + 0.0045);
  sheet.receiveShadow = true;
  kit.add(surfaces.card, block(cw, cw * 0.6875, 0.007, 0.002), { at: raised });
  kit.add(surfaces.red, block(0.13, 0.05, 0.007, 0.002), { at: [raised[0] + cw * 0.27, raised[1] + cw * 0.34 + 0.022, raised[2]] });
  group.add(kit.build(), sheet);
  const top = raised[1] + cw * 0.34;
  return {
    group, back: 1.7,
    shot: { at: [phone ? 0.02 : 0.02, top / 2 + 0.03, 0.1], size: phone ? [1.95, top + 0.22] : [2.6, top + 0.24], yaw: phone ? 24 : 27, pitch: 15, lens: 27, region: beside(window) },
    light: {
      pool: { from: [2.3, 4.3, 4.4], to: [0.05, 1.05, 0.2], wide: 20, power: 225 },
      wash: { from: [-0.4, 3.1, 0.1], to: [-0.5, 1.5, -1.7], wide: 54, power: 11.6 },
      edge: { from: [-3.6, 2.5, -1.4], power: 2.6 },
      ember: { at: [ox + 0.06, oy + 0.2, raised[2] + 0.36], power: 0.25, reach: 1.6 },
      room: 1.1,
    },
    dispose() {
      map.dispose();
      note.dispose();
      free(group);
    },
  };
};

/** Alpha Consultancy: three people. Two stay covered, one has turned and shows a face. */
export const buildBusts: Build = async ({ surfaces, window }) => {
  const { phone } = window;
  const model = await loadModel("/models/bust.bin");
  const group = new Group();
  const s = 1.95;
  const plinths = new Kit();
  const person = (x: number, z: number, high: number, turn: number, face: boolean) => {
    const one = new Group();
    const parts = face ? (["bust", "foot", "red"] as const) : (["foot", "veil"] as const);
    for (const name of parts) {
      const material = name === "red" ? surfaces.redCloth : name === "veil" ? surfaces.veil : surfaces.plasterCast;
      const mesh = new Mesh(model[name], material);
      mesh.castShadow = mesh.receiveShadow = true;
      one.add(mesh);
    }
    if (!face) {
      const under = new Mesh(model.bust, surfaces.plasterCast);
      under.receiveShadow = true;
      one.add(under);
    }
    one.scale.setScalar(s);
    one.position.set(x, high, z);
    one.rotation.y = turn;
    group.add(one);
    plinths.add(surfaces.stone, block(0.62, high - 0.05, 0.62, 0.012), { at: [x, (high - 0.05) / 2, z] });
    plinths.add(surfaces.stone, block(0.7, 0.05, 0.7, 0.012), { at: [x, high - 0.025, z] });
  };
  if (phone) {
    person(-0.68, -0.42, 0.95, 0.35, false);
    person(0.7, -0.5, 1.08, -0.75, false);
    person(0.0, 0.42, 0.8, 0.5, true);
  } else {
    person(-1.0, -0.4, 0.95, 0.4, false);
    person(1.04, -0.55, 1.1, -0.9, false);
    person(0.02, 0.35, 0.86, 0.55, true);
  }
  group.add(plinths.build());
  return {
    group, back: 1.75,
    shot: phone
      ? { at: [0, 1.5, 0], size: [2.15, 1.72], yaw: 3, pitch: 1.5, lens: 26, region: beside(window) }
      : { at: [0.02, 1.36, 0], size: [2.95, 2.2], yaw: 4, pitch: 1.5, lens: 26, region: beside(window) },
    light: {
      pool: { from: [3.7, 3.7, 3.0], to: [0.02, 1.5, 0.2], wide: 20, power: 170 },
      wash: { from: [0, 3.3, 0.1], to: [0, 1.7, -1.75], wide: 52, power: 11.6 },
      edge: { from: [-3.4, 2.6, -1.8], power: 2.8 },
    },
    dispose: () => free(group),
  };
};

/** The last place is free. */
export const buildNext: Build = ({ surfaces, window }) => {
  const { phone } = window;
  const group = new Group();
  const kit = new Kit();
  const [w, h, d] = [phone ? 1.7 : 2.1, phone ? 1.36 : 1.3, 1.2];
  kit.add(surfaces.stone, block(w, h - 0.08, d, 0.014), { at: [0, (h - 0.08) / 2, 0] });
  kit.add(surfaces.stone, block(w + 0.1, 0.08, d + 0.1, 0.014), { at: [0, h - 0.04, 0] });
  // Nothing on it but the light that waits: one soft shaft from above.
  const shaft = createBeam(0.3, 0.66, 5, 0.2, 0.075);
  shaft.rotation.x = Math.PI;
  shaft.position.set(0, h + 5, 0);
  group.add(shaft);
  const { anton } = faces();
  const [pw, ph] = [w - 0.3, h * 0.6];
  const words = engraved({
    width: pw, height: ph, sharp: 620, tone: 80,
    draw(c) {
      c.textBaseline = "alphabetic";
      const size = phone ? 0.335 : 0.345;
      fitText(c, "THE NEXT ONE", 0.14, ph / 2 - 0.035, size, pw - 0.28, (s) => `400 ${s}px ${anton}`);
      fitText(c, "IS YOURS.", 0.14, ph / 2 + size * 0.98, size, pw - 0.28, (s) => `400 ${s}px ${anton}`);
    },
  });
  const y = h * 0.47;
  kit.add(surfaces.steel, block(pw + 0.05, ph + 0.05, 0.04, 0.012), { at: [0, y, d / 2 + 0.01] });
  const plate = new Mesh(new PlaneGeometry(pw, ph), words.material);
  plate.position.set(0, y, d / 2 + 0.031);
  plate.receiveShadow = true;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.add(surfaces.bright, new CylinderGeometry(0.02, 0.02, 0.014, 6).rotateX(Math.PI / 2), { at: [x * (pw / 2 - 0.05), y + z * (ph / 2 - 0.05), d / 2 + 0.036] });
  group.add(kit.build(), plate);
  return {
    group, back: 2.1,
    shot: { at: [0, 0.98, 0], size: phone ? [2.0, 2.2] : [3.0, 2.2], yaw: phone ? -14 : -20, pitch: 7, lens: 27, region: beside(window) },
    light: {
      pool: { from: [-0.5, 5.4, 3.0], to: [0, 1.1, 0.1], wide: 15, power: 330 },
      wash: { from: [0, 3, -0.2], to: [0, 1.4, -2.1], wide: 49, power: 8.7 },
      edge: { from: [3.4, 2.4, -1.8], power: 2.4 },
      room: 1.2,
    },
    dispose() {
      shaft.material.dispose();
      words.dispose();
      free(group);
    },
  };
};
