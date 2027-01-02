import {
  BackSide, BoxGeometry, CatmullRomCurve3, CustomBlending, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor,
  PlaneGeometry, PointLight, Raycaster, Scene, ShadowMaterial, SphereGeometry, SrcAlphaFactor, TubeGeometry, Vector2, Vector3, type Object3D, type WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { WAVE } from "./card-wave";
import { box, createPictures, disposeAll, eachMesh, GOODS, letter, roundedShape, sheet, TONE } from "./goods";
import { PADS, READER, SIZE, SLOTS } from "./machine-layout";
import { ramp } from "./motion";
import type { View } from "./stage";
import { createKeyLight, createStudio } from "./studio";
import { WindowCamera } from "./window-camera";

/** Room around the machine in its canvas, for its side and its shadow, as a share of its width. */
export const MARGIN = 0.16;

/** Seconds of a sale: the coil turns, then the thing tips over the edge and falls. */
const TURN = 0.62;
const GRAVITY = 3800;
const SHELF_Z = -112;
const TRAY_Y = 774;
const GAP = 10;

const X = (x: number) => x - READER[0];
const Y = (y: number) => READER[1] - y;

/** What the section tells the machine: which service, whether it still waits for the card, and what a visitor points at. */
export type Order = { on: number; waiting: boolean; over: number };

export function createMachineView(renderer: WebGLRenderer, element: HTMLElement, codes: string[], font: string, calm: boolean) {
  const scene = new Scene();
  scene.environment = createStudio(renderer, true);
  scene.environmentIntensity = 0.62;
  const camera = new WindowCamera();
  const pictures = createPictures(renderer.capabilities.getMaxAnisotropy());
  const { draw } = pictures;
  const machine = new Group();
  scene.add(machine);

  const lacquer = new MeshPhysicalMaterial({ color: "#121110", roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.16 });
  const dark = new MeshStandardMaterial({ color: "#1d1b19", roughness: 0.7 });
  const steel = new MeshStandardMaterial({ color: "#d8d4cc", metalness: 1, roughness: 0.24 });
  const put = <T extends Object3D>(part: T, x: number, y: number, z: number, into: Object3D = machine) => {
    part.position.set(X(x), Y(y), z);
    into.add(part);
    return part;
  };

  // --- The cabinet: a front with openings, and walls behind it.
  const middle = [SIZE.left + SIZE.width / 2, SIZE.top + SIZE.height / 2];
  const front = roundedShape(SIZE.width - 8, SIZE.height - 8, 20);
  const opening = (left: number, top: number, right: number, bottom: number, r: number) =>
    front.holes.push(roundedShape(right - left, bottom - top, r, (left + right) / 2 - middle[0], middle[1] - (top + bottom) / 2));
  opening(68, 66, 504, 582, 12);
  opening(92, 608, 480, 780, 10);
  opening(532, 66, 692, 158, 8);
  opening(530, 166, 694, 398, 10);
  [0, 1, 2].forEach((i) => opening(536, 551 + i * 22, 688, 558 + i * 22, 3.4));
  const face = new ExtrudeGeometry(front, { depth: 20, bevelSize: 4, bevelThickness: 4, bevelSegments: 4, curveSegments: 10 });
  put(new Mesh(face, lacquer), middle[0], middle[1], -24);
  put(box(24, 776, 310, lacquer), 50, 424, -181);
  put(box(206, 776, 310, lacquer), 617, 424, -181);
  put(box(470, 28, 310, lacquer), 286, 43, -181);
  put(box(470, 36, 310, lacquer), 286, 796, -181);
  put(box(676, 776, 8, dark), 380, 424, -338);
  put(box(436, 14, 150, dark), 286, 600, -255);

  const room = put(box(444, 530, 304, new MeshStandardMaterial({ color: "#f0ede7", roughness: 0.85, side: BackSide, envMapIntensity: 0.35 })), 286, 326, -180);
  // Its back: a board full of small holes, darker under each shelf.
  const wallpaper = draw(444, 530, (c) => {
    c.fillStyle = "#f3f0ea";
    c.fillRect(0, 0, 444, 530);
    c.fillStyle = "rgb(60 45 30 / 0.17)";
    for (let y = 9; y < 530; y += 15) for (let x = 12; x < 440; x += 15) c.fill(new Path2D(`M${x - 2} ${y}a2 2 0 1 0 4 0a2 2 0 1 0-4 0`));
    for (const y of [0, 176, 342]) {
      const shade = c.createLinearGradient(0, y, 0, y + 120);
      shade.addColorStop(0, `rgb(50 30 15 / ${y ? 0.5 : 0.1})`);
      shade.addColorStop(1, "rgb(50 30 15 / 0)");
      c.fillStyle = shade;
      c.fillRect(0, y, 444, 120);
    }
  }, 3);
  put(new Mesh(new PlaneGeometry(444, 530), new MeshStandardMaterial({ map: wallpaper, roughness: 0.9, envMapIntensity: 0.3 })), 286, 326, -330);
  const tray = put(box(396, 180, 200, new MeshStandardMaterial({ color: "#35312d", roughness: 0.62, side: BackSide, envMapIntensity: 0.3 })), 286, 693, -126);
  const glow = new MeshBasicMaterial({ color: "#fffaf0", toneMapped: false });
  put(box(416, 5, 7, glow), 286, 70, -32);

  // --- Lights: the page's own from the upper right, a tube behind the front, and one that comes on in the tray.
  const key = createKeyLight(1, 1);
  key.intensity = 1.7;
  scene.add(key, key.target);
  const inside = [150, 420].map((x) => put(new PointLight("#fff8ee", 0.95, 0, 0), x, 96, -36));
  const lamp = put(new PointLight("#ffe9cc", 0, 0, 0), 286, 640, -30);

  // --- Shelves, price tags, and coils that push things out.
  const rail = new MeshPhysicalMaterial({ color: "#1a1918", roughness: 0.4, clearcoat: 0.5 });
  const board = new MeshStandardMaterial({ color: "#c9c3b7", roughness: 0.5, metalness: 0.3 });
  for (const y of [222, 390, 556]) {
    put(box(440, 6, 212, board), 286, y + 3, SHELF_Z - 106);
    put(box(440, 25, 5, rail), 286, y + 12.5, SHELF_Z + 1);
  }
  const shelves = SLOTS.map(([x, y], i) => {
    const { make, thick, row } = GOODS[i];
    const pitch = thick + GAP;
    const wide = i === 4;
    const tag = draw(40, 18, (c) => {
      c.beginPath();
      c.roundRect(0, 0, 40, 18, 3);
      c.fillStyle = TONE.paper;
      c.fill();
      letter(c, font, codes[i], 20, 15.2, 15, TONE.ink);
    }, 8);
    put(sheet(40, 18, tag), x, y + 12.5, SHELF_Z + 4.2);

    // Wide enough to go round the thing, with a flat ring for its end.
    const r = wide ? 46 : 62;
    const points = Array.from({ length: (row + 1) * 24 + 1 }, (_, k) => {
      const turn = (k / 24) * Math.PI * 2;
      return new Vector3(Math.sin(turn) * r, -Math.cos(turn) * r, (wide ? -thick * 0.62 : 0) - Math.max(0, k / 24 - 1) * pitch - Math.min(1, k / 24) * 2);
    });
    const wire = new TubeGeometry(new CatmullRomCurve3(points), (row + 1) * 40, 2.5, 8);
    const coils = (wide ? [-92, 92] : [0]).map((dx) => put(new Mesh(wire, steel), x + dx, y - r - 3, SHELF_Z));

    const thing = make(draw, font);
    const line = put(new Group(), x, y, 0);
    const copies = Array.from({ length: row }, () => {
      const copy = thing.clone();
      line.add(copy);
      return copy;
    });
    const sold = put(thing, x, y, 0);
    sold.visible = false;
    const fall = Math.sqrt((2 * (TRAY_Y - y)) / GRAVITY);
    return { y, pitch, coils, copies, sold, fall, over: 0, lands: TURN + 0.12 + fall };
  });

  // --- The control panel.
  put(box(164, 232, 4, dark), 612, 282, -12);
  const keys = PADS.map(([x, y, width], i) => {
    const print = (ground: string, text: string) =>
      draw(width - 4, 64, (c) => {
        c.fillStyle = ground;
        c.fillRect(0, 0, width - 4, 64);
        letter(c, font, codes[i], width / 2 - 2, 45, 34, text);
      }, 4);
    const [off, lit] = [print(TONE.paper, TONE.ink), print("#d8221d", TONE.white)];
    const body = new MeshPhysicalMaterial({ color: TONE.paper, roughness: 0.42, clearcoat: 0.4 });
    const key = put(new Mesh(new RoundedBoxGeometry(width, 68, 18, 4, 5), body), x + width / 2, y + 34, 0);
    const top = new Mesh(new PlaneGeometry(width - 9, 59), new MeshStandardMaterial({ map: off, roughness: 0.42, emissive: "#ffffff", emissiveMap: lit, emissiveIntensity: 0 }));
    top.position.z = 9.2;
    key.add(top);
    return { key, body, top: top.material as MeshStandardMaterial, off, lit, press: 0 };
  });

  const screen = document.createElement("canvas");
  const shown = draw(156, 88, () => {}, 4);
  shown.image = screen;
  [screen.width, screen.height] = [624, 352];
  const write = (text: string) => {
    const c = screen.getContext("2d")!;
    c.setTransform(4, 0, 0, 4, 0, 0);
    c.fillStyle = "#171312";
    c.fillRect(0, 0, 156, 88);
    c.textAlign = "center";
    c.shadowColor = "#ff3b2f";
    c.shadowBlur = 42;
    letter(c, font, text, 78, 66, 56, "#ff5a4c");
    c.shadowBlur = 0;
    // The dots of a lamp display.
    c.fillStyle = "rgb(23 19 18 / 0.34)";
    for (let y = 0; y < 88; y += 3) c.fillRect(0, y, 156, 0.9);
    for (let x = 0; x < 156; x += 3) c.fillRect(x, 0, 0.9, 88);
    shown.needsUpdate = true;
  };
  put(new Mesh(new PlaneGeometry(164, 96), new MeshBasicMaterial({ map: shown, toneMapped: false })), 612, 112, -14);

  // The card reader: a raised plate with a slot down its middle, and a lamp.
  const plate = roundedShape(150, 108, 9);
  plate.holes.push(roundedShape(11, 82, 4));
  put(new Mesh(new ExtrudeGeometry(plate, { depth: 12, bevelSize: 3, bevelThickness: 3, bevelSegments: 3, curveSegments: 8 }), lacquer), READER[0], READER[1], 0);
  put(box(20, 90, 2, new MeshBasicMaterial({ color: "#000000" })), READER[0], READER[1], 2);
  put(sheet(140, 98, draw(140, 98, (c) => {
    c.strokeStyle = TONE.paper;
    c.lineWidth = 2.6;
    c.beginPath();
    c.roundRect(2, 2, 136, 94, 6);
    c.stroke();
    for (const x of [33, 107]) {
      c.beginPath();
      [[x, 30, x, 66], [x - 9, 57, x, 67], [x + 9, 57, x, 67]].forEach(([a, b, d, e]) => [c.moveTo(a, b), c.lineTo(d, e)]);
      c.stroke();
    }
  })), READER[0], READER[1], 15.4);
  const signal = new MeshBasicMaterial({ toneMapped: false });
  put(new Mesh(new SphereGeometry(3.6, 20, 14), signal), 676, 427, 16);

  // The squares of the flying card, as the maker's badge.
  const badge = draw(150, 150, (c) => {
    c.fillStyle = "#c4221e";
    c.fillRect(0, 0, 150, 150);
    c.strokeStyle = c.fillStyle = TONE.paper;
    c.translate(75, 75);
    WAVE.forEach(({ size, turn, line }, i) => {
      const s = size * 0.21;
      c.save();
      c.rotate((turn * Math.PI) / 180);
      c.lineWidth = line * 0.2;
      if (i) c.strokeRect(-s / 2, -s / 2, s, s);
      else c.fillRect(-s / 2, -s / 2, s, s);
      c.restore();
    });
  }, 4);
  const enamel = new MeshPhysicalMaterial({ map: badge, roughness: 0.3, clearcoat: 0.8 });
  const edge = new MeshPhysicalMaterial({ color: "#a81a16", roughness: 0.3, clearcoat: 0.8 });
  put(new Mesh(new BoxGeometry(150, 150, 5), [edge, edge, edge, edge, enamel, edge]), 612, 704, 1);

  // The flap of the tray hangs from its upper edge.
  const hinge = put(new Group(), 286, 606, -34);
  const flap = new Mesh(new RoundedBoxGeometry(384, 36, 6, 3, 3), new MeshPhysicalMaterial({ color: "#242120", roughness: 0.28, clearcoat: 0.9 }));
  flap.position.y = -18;
  hinge.add(flap);

  // Two streaks on the glass, which slide as the machine turns.
  const shine = draw(436, 516, (c) => {
    const streak = (x: number, width: number, power: number) => {
      const fade = c.createLinearGradient(0, 0, 0, 430);
      fade.addColorStop(0, `rgb(255 255 255 / ${power})`);
      fade.addColorStop(1, "rgb(255 255 255 / 0)");
      c.fillStyle = fade;
      c.beginPath();
      [[x, 0], [x + width, 0], [x + width - 190, 430], [x - 190, 430]].forEach(([a, b], i) => c[i ? "lineTo" : "moveTo"](a, b));
      c.fill();
    };
    streak(250, 84, 0.3);
    streak(350, 22, 0.24);
  }, 1);
  const glass = put(new Mesh(new PlaneGeometry(436, 516), new MeshBasicMaterial({ map: shine, transparent: true, depthWrite: false, toneMapped: false })), 286, 324, -10);
  glass.renderOrder = 5;

  // The wall behind the machine: only its shadow can be seen. Drawn first, so it never falls on the machine itself.
  const wall = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({
    opacity: 0.34, color: "#1a0302", transparent: false, depthWrite: false,
    blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
  }));
  wall.renderOrder = -10;
  wall.receiveShadow = true;
  scene.add(wall);

  eachMesh(machine, (mesh) => {
    mesh.castShadow = mesh !== room && mesh !== tray && mesh !== glass && !mesh.userData.flat;
    mesh.receiveShadow = true;
  });

  // --- What can be pressed: the buttons and the things themselves.
  const targets = new Map<Object3D, number>();
  keys.forEach(({ key }, i) => targets.set(key, i));
  shelves.forEach(({ copies }, i) => targets.set(copies[0], i));
  const ray = new Raycaster();
  const at = new Vector2();

  let order: Order = { on: 0, waiting: true, over: -1 };
  let time = 0;
  /** When the last sale began, and what was in the tray before it. */
  let since = -10;
  let before = -1;
  let cleared = -10;
  let sale = false;
  let busy = true;
  const aim = { yaw: 0, pitch: 0 };
  const turn = { yaw: 0, pitch: 0 };

  const begin = (instant: boolean) => {
    since = instant ? time - 10 : time;
    sale = true;
    keys.forEach((key, i) => {
      const lit = i === order.on;
      key.top.map = lit ? key.lit : key.off;
      key.top.emissiveIntensity = lit ? 0.5 : 0;
      key.body.color.set(lit ? TONE.red : TONE.paper);
    });
    write(codes[order.on]);
    signal.color.set("#ffffff");
  };
  const wait = () => {
    sale = false;
    keys.forEach((key) => {
      key.top.map = key.off;
      key.top.emissiveIntensity = 0;
      key.body.color.set(TONE.paper);
    });
    write("CARD");
    signal.color.set("#ff3b2f");
  };
  wait();

  /** Puts everything where it is `t` seconds into the sale. */
  const pose = (t: number, delta: number) => {
    let moving = false;
    shelves.forEach((shelf, i) => {
      const { y, pitch, coils, copies, sold, fall, lands } = shelf;
      const selling = sale && i === order.on;
      const turned = selling ? ramp(t, 0.06, TURN) : 0;
      const gone = selling && t >= TURN;
      coils.forEach((coil) => (coil.rotation.z = -turned * Math.PI * 2));
      const lift = order.over === i && !(selling && t < TURN) ? 1 : 0;
      shelf.over = calm ? 0 : MathUtils.damp(shelf.over, lift, 9, delta);
      if (Math.abs(shelf.over - lift) > 0.004 && !calm) moving = true;
      copies.forEach((copy, k) => {
        copy.position.z = SHELF_Z - pitch * (k + 0.5 - (gone ? 0 : turned));
        copy.position.y = k ? 0 : shelf.over * 7;
        copy.rotation.y = k ? 0 : shelf.over * 0.3;
        // A new one comes up from behind.
        copy.scale.setScalar(gone && k === copies.length - 1 ? Math.max(0.001, ramp(t, TURN, TURN + 0.3)) : 1);
      });

      const leaving = i === before && t < 0.24 && time - cleared < 0.24;
      sold.visible = gone || leaving;
      if (gone) {
        const f = t - TURN;
        const tip = ramp(f, 0, 0.14);
        const drop = Math.max(0, f - 0.12);
        const after = t - lands;
        const landed = after >= 0;
        const way = landed ? TRAY_Y - y : 0.5 * GRAVITY * drop * drop;
        const bounce = landed ? Math.abs(Math.sin(after * 13)) * 20 * Math.exp(-after * 7.5) : 0;
        const wobble = landed ? Math.sin(after * 19) * Math.exp(-after * 6.5) : 0;
        const share = Math.min(1, drop / fall);
        sold.position.set(X(SLOTS[i][0]), Y(y + way) + bounce, SHELF_Z + pitch / 2 + 6 * tip);
        sold.rotation.set(landed ? wobble * 0.05 : 0.34 * tip * (1 - share ** 2), 0, landed ? wobble * 0.07 : Math.sin(share * Math.PI) * (i % 2 ? -0.16 : 0.16));
        sold.scale.setScalar(1);
      } else if (leaving) {
        // Taken out of the tray.
        const away = ramp(time - cleared, 0, 0.24);
        sold.position.y = Y(TRAY_Y) - away * 40;
        sold.scale.setScalar(1 - away * 0.98);
      }
    });

    const { lands } = shelves[order.on];
    const after = sale ? t - lands : -1;
    hinge.rotation.x = after > -0.06 ? Math.max(0, Math.cos((after + 0.06) * 11 - 1.4)) * 1.1 * Math.exp(-(after + 0.06) * 3.4) : 0;
    lamp.intensity = sale ? 1.5 * ramp(t, lands - 0.15, lands + 0.2) : 0;
    machine.rotation.z = after > 0 && !calm ? Math.sin(after * 46) * 0.0035 * Math.exp(-after * 9) : 0;
    keys.forEach((key, i) => {
      const down = sale && i === order.on ? 1 - 0.35 * ramp(t, 0.14, 0.4) : order.over === i ? 0.3 : 0;
      key.press = MathUtils.damp(key.press, down, 26, delta);
      if (Math.abs(key.press - down) > 0.01) moving = true;
      key.key.position.z = -key.press * 9;
    });
    return moving || (sale && t < lands + 1.1);
  };

  let scale = 1;
  const view: View = {
    element,
    resize({ width, height }) {
      scale = width / (1 + MARGIN * 2) / SIZE.width;
      camera.setSize(width, height, SIZE.width * scale * 2.5);
      machine.scale.setScalar(scale);
      const left = MARGIN * SIZE.width * scale;
      machine.position.set(-width / 2 + left + (READER[0] - SIZE.left) * scale, height / 2 - left - (READER[1] - SIZE.top) * scale, 0);
      const reach = SIZE.height * scale;
      const centre = new Vector3(-10 * scale, 0, -80 * scale);
      key.target.position.copy(centre);
      key.position.set(0.5, 0.8, 1).normalize().multiplyScalar(reach * 2).add(centre);
      Object.assign(key.shadow.camera, { left: -reach * 0.78, right: reach * 0.78, top: reach * 0.78, bottom: -reach * 0.78, near: reach * 0.6, far: reach * 3.4 });
      key.shadow.camera.updateProjectionMatrix();
      wall.scale.set(width * 1.6, height * 1.6, 1);
      wall.position.z = -120 * scale;
      busy = true;
    },
    render(target, _now, delta) {
      time += delta;
      turn.yaw = calm ? aim.yaw : MathUtils.damp(turn.yaw, aim.yaw, 5, delta);
      turn.pitch = calm ? aim.pitch : MathUtils.damp(turn.pitch, aim.pitch, 5, delta);
      const swaying = Math.abs(turn.yaw - aim.yaw) + Math.abs(turn.pitch - aim.pitch) > 0.0006;
      machine.rotation.x = turn.pitch;
      machine.rotation.y = turn.yaw;
      shine.offset.x = -turn.yaw * 0.9;
      busy = pose(time - since, delta) || swaying;
      target.render(scene, camera);
    },
    still: () => !busy,
    dispose() {
      disposeAll(scene);
      pictures.dispose();
      scene.environment!.dispose();
      key.shadow.dispose();
    },
  };
  inside.forEach((light) => (light.castShadow = false));

  return {
    view,
    /** Gets the shaders ready before the machine comes into view. */
    warm: () => renderer.compileAsync(scene, camera),
    set(next: Order) {
      const changed = next.on !== order.on || next.waiting !== order.waiting;
      const old = order;
      order = next;
      busy = true;
      if (!changed) return;
      before = sale ? old.on : -1;
      cleared = time;
      if (next.waiting) wait();
      else begin(calm);
    },
    /** How far it is turned, each from -1 to 1. */
    aim(x: number, y: number) {
      aim.yaw = 0.1 - x * 0.13;
      aim.pitch = y * 0.045;
      if (Math.abs(turn.yaw - aim.yaw) + Math.abs(turn.pitch - aim.pitch) > 0.0006) busy = true;
    },
    /** The service under a point of the canvas, 0 to 1 from its upper left, or -1. */
    hit(x: number, y: number) {
      at.set(x * 2 - 1, 1 - y * 2);
      ray.setFromCamera(at, camera);
      const [first] = ray.intersectObjects([...targets.keys()], true);
      for (let part: Object3D | null = first?.object ?? null; part; part = part.parent) if (targets.has(part)) return targets.get(part)!;
      return -1;
    },
  };
}
