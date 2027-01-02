import {
  BackSide, CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, RingGeometry, Scene,
  SphereGeometry, SplineCurve, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry, type Material, type WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { box, createPictures, disposeAll, eachMesh, letter, TONE, type Draw } from "./goods";
import { ramp } from "./motion";
import type { View } from "./stage";
import { createKeyLight, createStudio, KEY } from "./studio";
import { WindowCamera } from "./window-camera";

/** A doll is 100 high, and 104 with its hat on. It comes apart at SPLIT. */
export const TALL = 104;
const SPLIT = 38;
const WIDE = 29;
const ROUND = 2 * Math.PI * WIDE;
const SKIN = "#d3a077";
const WOOD = "#d8b583";

/** Seconds from one doll opening to the next: its lid goes up, the one inside hops out and lands. */
const STEP = 0.98;
const LAND = 0.86;

export type Look = { word: string; coat: string; ink: string; trim: string; hat: string; graduate?: boolean };

/** The side of a doll, from its foot to the top of its head. */
const SIDE = new SplineCurve([[24, 0], [26.4, 2.5], [28.4, 13], [29, 25], [27.6, 38], [23.6, 50], [19.6, 57], [18.8, 61], [20.2, 67], [21.4, 75], [20.8, 84], [16.5, 93], [9, 98.4], [0.01, 100]].map(([x, y]) => new Vector2(x, y))).getPoints(150);

/** Turned on a lathe, with its picture wrapped around it by height. Its front faces +z. */
function turned(points: Vector2[], segments = 96) {
  const shape = new LatheGeometry(points, segments);
  const [position, uv] = [shape.getAttribute("position"), shape.getAttribute("uv")];
  for (let i = 0; i < position.count; i++) uv.setY(i, position.getY(i) / 100);
  return shape.rotateY(Math.PI);
}

/** Knitted: ribs all the way round, `count` of them, finer towards the top. */
function knit(shape: BufferGeometry, count: number, depth: number) {
  const p = shape.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const r = Math.hypot(x, z);
    if (r < 1) continue;
    const k = 1 + (depth * Math.min(1, r / 14) * Math.cos(Math.atan2(x, z) * count)) / r;
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  shape.computeVertexNormals();
  return shape;
}

/** One lens of the sunglasses, bent around the head. */
function lens(side: number) {
  const shape = new PlaneGeometry(1, 1, 28, 16);
  const p = shape.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    // From a square to a soft, slightly slanted lens.
    const [a, b] = [p.getX(i) * 2, p.getY(i) * 2];
    const [x, y] = [a * Math.sqrt(1 - (b * b) / 2.6), b * Math.sqrt(1 - (a * a) / 2.6)];
    const edge = Math.max(Math.abs(a), Math.abs(b));
    const turn = (side * 8.7 + x * 9.2) / 22;
    const r = 21.4 + 1.5 * Math.sqrt(1 - edge ** 6);
    p.setXYZ(i, Math.sin(turn) * r, 73.4 + y * 5 + x * side * 0.7, Math.cos(turn) * r);
  }
  shape.computeVertexNormals();
  return shape;
}

function paint(draw: Draw, font: string, { word, coat, ink, trim, graduate }: Look) {
  return draw(ROUND, 100, (c) => {
    const x = ROUND / 2;
    const Y = (y: number) => 100 - y;
    c.fillStyle = SKIN;
    c.fillRect(0, 0, ROUND, 100);
    c.fillStyle = coat;
    c.fillRect(0, Y(59), ROUND, 59);

    // --- The head: everything is drawn wider, as the head is narrower than the coat.
    c.save();
    c.translate(x, 0);
    c.scale(WIDE / 21, 1);
    c.fillStyle = "#211a16";
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 19, Y(86));
      c.quadraticCurveTo(s * 21, Y(72), s * 23.5, Y(66));
      c.quadraticCurveTo(s * 28, Y(63), s * 33, Y(66));
      c.lineTo(s * 33, Y(86));
      c.fill();
    }
    // All of the back of the head.
    c.fillRect(-66, Y(86), 33.5, 22);
    c.fillRect(32.5, Y(86), 33.5, 22);
    c.fillStyle = "rgb(190 60 40 / 0.2)";
    for (const s of [-1, 1]) c.fill(new Path2D(`M${s * 11 - 3.4} ${Y(66.4)}a3.4 2.4 0 1 0 6.8 0a3.4 2.4 0 1 0-6.8 0`));
    // Moustache and mouth.
    c.fillStyle = "#2a1c14";
    c.beginPath();
    c.moveTo(0, Y(67.2));
    c.quadraticCurveTo(3.5, Y(68.2), 6.6, Y(64.6));
    c.quadraticCurveTo(3, Y(65.6), 0, Y(65.5));
    c.quadraticCurveTo(-3, Y(65.6), -6.6, Y(64.6));
    c.quadraticCurveTo(-3.5, Y(68.2), 0, Y(67.2));
    c.fill();
    c.strokeStyle = "#7c3f2c";
    c.lineWidth = 0.9;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-2.8, Y(63.4));
    c.quadraticCurveTo(0, Y(62.2), 2.8, Y(63.4));
    c.stroke();
    c.restore();

    // --- The coat.
    c.strokeStyle = trim;
    if (graduate) {
      c.fillStyle = trim;
      for (const s of [-1, 1]) {
        c.beginPath();
        [[s * 15, 60], [s * 21, 60], [s * 3, 34], [0, 31], [0, 39]].forEach(([a, b], i) => c[i ? "lineTo" : "moveTo"](x + a, Y(b)));
        c.fill();
      }
    } else {
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x, Y(55.5));
      c.lineTo(x, Y(33));
      c.stroke();
      c.fillStyle = trim;
      c.fillRect(x - 1.7, Y(36), 3.4, 5);
      // Stripes from the shoulders, and the pockets.
      for (const s of [-1, 1]) {
        c.lineWidth = 1.6;
        for (const gap of [0, 3.4]) {
          c.beginPath();
          c.moveTo(x + s * (18.5 + gap), Y(55));
          c.quadraticCurveTo(x + s * (23 + gap), Y(47), x + s * (36 + gap), Y(39 + gap * 0.4));
          c.stroke();
        }
      }
    }
    letter(c, font, word, x, Y(11.5), 15, ink);
    c.fillStyle = trim;
    c.fillRect(0, Y(6.4), ROUND, 1.4);
    c.fillRect(0, Y(3.8), ROUND, 1.4);
    // Where it comes apart.
    c.fillStyle = "rgb(0 0 0 / 0.5)";
    c.fillRect(0, Y(SPLIT + 0.35), ROUND, 0.7);
  }, 11);
}

function createDoll(draw: Draw, font: string, look: Look) {
  const lacquer = new MeshPhysicalMaterial({ map: paint(draw, font, look), roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.16 });
  const wood = new MeshStandardMaterial({ color: WOOD, roughness: 0.75, side: BackSide });
  const bare = new MeshStandardMaterial({ color: WOOD, roughness: 0.7 });
  const shade = new MeshPhysicalMaterial({ color: "#0c0b0b", roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.04 });
  const cloth = new MeshStandardMaterial({ color: look.hat, roughness: 0.92, envMapIntensity: 0.7 });
  const coat = new MeshPhysicalMaterial({ color: look.coat, roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.16 });
  const red = new MeshPhysicalMaterial({ color: TONE.red, roughness: 0.5 });

  const edge = SIDE.find(({ y }) => y >= SPLIT)!.x;
  const low = [...SIDE.filter(({ y }) => y < SPLIT), new Vector2(edge, SPLIT)];
  // The cap is flat, so the head under it is, too.
  const high = [new Vector2(edge, SPLIT), ...SIDE.filter(({ y }) => y > SPLIT && !(look.graduate && y > 88))];
  const thin = (points: Vector2[]) => points.map(({ x, y }) => new Vector2(Math.max(0.01, x - 1.8), y));

  const foot = new Group();
  const rim = new Mesh(new CylinderGeometry(edge - 1.9, edge - 1.7, 8, 72, 1, true), bare);
  rim.position.y = SPLIT - 0.5;
  const within = new Mesh(new CylinderGeometry(edge - 3, edge - 3, 20, 72, 1, true), wood);
  within.position.y = SPLIT - 6.6;
  const lip = new Mesh(new RingGeometry(edge - 3, edge - 1.9, 72), bare);
  lip.rotation.x = -Math.PI / 2;
  lip.position.y = SPLIT + 3.5;
  foot.add(new Mesh(turned(low), lacquer), rim, within, lip);

  const lid = new Group();
  lid.add(new Mesh(turned(high), lacquer), new Mesh(turned(thin(high)), wood));
  const ring = new Mesh(new RingGeometry(edge - 1.9, edge, 72), bare);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = SPLIT;
  lid.add(ring);
  // The hood, lying around the neck.
  if (!look.graduate) {
    const hood = new Mesh(new TorusGeometry(18.6, 3.1, 18, 72), coat);
    hood.rotation.x = Math.PI / 2 + 0.16;
    hood.position.set(0, 57.4, -0.8);
    lid.add(hood);
  }

  // Sunglasses, and a nose to put them on.
  const nose = new Mesh(new SphereGeometry(2.1, 20, 16), new MeshPhysicalMaterial({ color: SKIN, roughness: 0.42, clearcoat: 0.75, clearcoatRoughness: 0.16 }));
  nose.position.set(0, 70, 21);
  nose.scale.y = 1.25;
  const arm = (from: number, to: number, y: number, r: number, thick: number) => {
    const points = Array.from({ length: 12 }, (_, i) => {
      const turn = MathUtils.lerp(from, to, i / 11);
      return new Vector3(Math.sin(turn) * r, y, Math.cos(turn) * r);
    });
    return new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 24, thick, 8), shade);
  };
  lid.add(nose, new Mesh(lens(-1), shade), new Mesh(lens(1), shade), arm(-0.12, 0.12, 75.6, 22.2, 0.9), arm(0.72, 1.7, 75, 21.25, 0.75), arm(-1.7, -0.72, 75, 21.25, 0.75));

  if (look.graduate) {
    const cap = new Mesh(turned([[21.9, 80], [22.3, 81], [22, 90.5], [0.01, 91]].map(([x, y]) => new Vector2(x, y))), cloth);
    const board = new Mesh(new RoundedBoxGeometry(44, 1.8, 44, 3, 0.8), cloth);
    board.position.y = 92;
    board.rotation.y = 0.62;
    const button = new Mesh(new SphereGeometry(1.7, 16, 10), red);
    button.position.y = 93.4;
    const [endX, endZ] = [22, 11];
    const cord = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 93.6, 0), new Vector3(endX * 0.6, 93.6, endZ * 0.6), new Vector3(endX, 93.2, endZ), new Vector3(endX + 1, 88, endZ + 1), new Vector3(endX + 1, 80, endZ + 1)]), 32, 0.55, 6), red);
    const tassel = new Mesh(new CylinderGeometry(0.9, 2, 7.5, 12), red);
    tassel.position.set(endX + 1, 76.5, endZ + 1);
    lid.add(cap, board, button, cord, tassel);
  } else {
    const spline = (points: number[][]) => new SplineCurve(points.map(([x, y]) => new Vector2(x, y))).getPoints(28);
    const band = knit(turned(spline([[21.3, 79.4], [22.9, 79.8], [23.4, 83], [23.2, 87.4], [22.2, 88.6], [21, 88]]), 384), 52, 0.42);
    const crown = knit(turned(spline([[22, 86], [22, 90], [19.4, 97], [12.5, 102], [5, 103.8], [0.01, 104]]), 384), 26, 0.42);
    const badge = box(4.4, 4.4, 0.7, look.hat === TONE.red ? new MeshPhysicalMaterial({ color: TONE.paper, roughness: 0.5 }) : red);
    badge.position.set(13.2, 84, 20.4);
    badge.rotation.set(0, 0.57, 0.25);
    lid.add(new Mesh(band, cloth), new Mesh(crown, cloth), badge);
  }
  const body = new Group().add(foot, lid);
  eachMesh(body, (mesh) => (mesh.castShadow = mesh.receiveShadow = true));
  return { body, lid };
}

/**
 * Dolls inside dolls: each stands on the foot of its element in `places`, the largest first. They begin as one.
 * `onOut` hears when one has come out and landed.
 */
export function createDollsView(renderer: WebGLRenderer, element: HTMLElement, places: HTMLElement[], looks: Look[], font: string, { calm, packed, onOut }: { calm: boolean; packed: boolean; onOut: (index: number) => void }) {
  const scene = new Scene();
  scene.environment = createStudio(renderer);
  scene.environmentIntensity = 0.66;
  const camera = new WindowCamera();
  const pictures = createPictures(renderer.capabilities.getMaxAnisotropy());
  const key = createKeyLight(1, 1);
  key.intensity = 2;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 4;
  scene.add(key, key.target);

  // The shadow on the ground, longer to the left, away from the light.
  const dark = pictures.draw(128, 32, (c) => {
    c.scale(1, 0.25);
    const fade = c.createRadialGradient(70, 64, 8, 64, 64, 62);
    fade.addColorStop(0, "rgb(30 14 6 / 0.85)");
    fade.addColorStop(0.5, "rgb(30 14 6 / 0.42)");
    fade.addColorStop(1, "rgb(30 14 6 / 0)");
    c.fillStyle = fade;
    c.fillRect(0, 0, 128, 128);
  }, 2);

  const dolls = looks.map((look) => {
    const { body, lid } = createDoll(pictures.draw, font, look);
    const spot = new Mesh(new PlaneGeometry(88, 13), new MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false, toneMapped: false }) as Material);
    spot.renderOrder = -1;
    scene.add(spot, body);
    return { body, lid, spot, x: 0, y: 0, unit: 1, yaw: 0, look: 0, landed: -10, act: -10 };
  });

  let time = 0;
  /** How many are out, and when the last one began to open. */
  let out = packed ? 1 : dolls.length;
  let opened = -10;
  let opening = false;
  let busy = true;
  let pointer: [number, number] | null = null;
  for (let i = 0; i < out; i++) onOut(i);

  /** Is there something to see where the next one will land? */
  const seen = () => {
    const box = places[out].getBoundingClientRect();
    return box.top + box.height * 0.55 < window.innerHeight;
  };
  const next = () => out < dolls.length && !opening && time - opened > STEP && seen();

  const pose = (delta: number) => {
    let moving = opening;
    const t = time - opened;
    dolls.forEach((doll, i) => {
      const { body, lid, spot, x, y, unit } = doll;
      const child = opening && i === out;
      body.visible = spot.visible = i < out || child;
      if (!body.visible) return;

      let [px, py, pz, up, spin, lean, squash] = [x, y, 0, 0, 0, 0, 0];
      // --- The lid of the one that opens.
      const parent = opening && i === out - 1;
      const lift = parent ? ramp(t, 0.1, 0.32) * (1 - ramp(t, 0.56, 0.8)) : 0;
      if (parent) squash = Math.sin(Math.min(1, t / 0.16) * Math.PI) * 0.05 + (t > 0.78 ? Math.sin((t - 0.78) * 30) * 0.03 * Math.exp(-(t - 0.78) * 9) : 0);
      if (child) {
        // It pushes the lid up, hops out and turns once in the air.
        const from = dolls[i - 1];
        const rise = ramp(t, 0.1, 0.34);
        const hop = MathUtils.clamp((t - 0.34) / (LAND - 0.34), 0, 1);
        const high = from.unit * 42;
        px = MathUtils.lerp(from.x, x, hop ** 0.9);
        py = MathUtils.lerp(from.y + from.unit * 4 + high * rise, y, hop * hop) + Math.sin(hop * Math.PI) * unit * 12;
        pz = Math.sin(Math.min(1, hop * 1.6) * Math.PI) * from.unit * 46;
        up = Math.max(0, py - y);
        spin = -ramp(hop, 0, 1) * Math.PI * 2;
        lean = Math.sin(hop * Math.PI) * 0.16;
      }
      // --- It lands, and rocks a little.
      const since = time - doll.landed;
      if (since < 1.2) {
        moving = true;
        squash += Math.cos(since * 22) * 0.09 * Math.exp(-since * 7);
        lean += Math.sin(since * 13) * 0.05 * Math.exp(-since * 4);
      }
      // --- Pressed: it jumps, turns round and lifts its hat.
      let tip = 0;
      const act = time - doll.act;
      if (act < 1.5) {
        moving = true;
        const air = MathUtils.clamp((act - 0.1) / 0.52, 0, 1);
        const high = 4 * air * (1 - air);
        up = high * unit * 15;
        py = y + up;
        spin = ramp(air, 0, 1) * Math.PI * 2;
        tip = Math.sin(MathUtils.clamp((act - 0.16) / 0.52, 0, 1) * Math.PI);
        if (act < 0.1) squash = Math.sin((act / 0.1) * Math.PI) * 0.08;
        else if (act > 0.62) squash = Math.cos((act - 0.62) * 24) * 0.08 * Math.exp(-(act - 0.62) * 7);
      }
      // --- It looks at the mouse. All are seen from straight in front, wherever they stand.
      const goal = (pointer && !calm ? Math.atan((pointer[0] - px) / (unit * 190)) * 0.75 : -0.06) - px / camera.distance;
      doll.yaw = calm ? goal : MathUtils.damp(doll.yaw, goal, 5, delta);
      const down = pointer && !calm ? MathUtils.clamp((py + unit * 74 - pointer[1]) / (unit * 900), -0.07, 0.1) : 0;
      doll.look = calm ? down : MathUtils.damp(doll.look, down, 5, delta);
      if (Math.abs(doll.yaw - goal) + Math.abs(doll.look - down) > 0.002) moving = true;

      // It leans forward a little, so its front would be below the floor.
      body.position.set(px, py + unit * 2.6, pz);
      body.rotation.set(0.1 + doll.look + py / camera.distance, doll.yaw + spin, lean, "ZXY");
      body.scale.set(unit * (1 + squash * 0.5), unit * (1 - squash), unit * (1 + squash * 0.5));
      lid.position.set(lift * 24, lift * 50 + tip * 15, lift * 8);
      lid.rotation.set(-tip * 0.12, lift * 0.5, -lift * 0.44);
      const height = Math.min(1, up / (unit * 60));
      // Behind everything, but where it would be on the floor.
      const away = 1 + (unit * 30) / camera.distance;
      spot.position.set((px - unit * 5) * away, (y + unit * 0.6) * away, -unit * 30);
      spot.scale.set(unit * (1 - height * 0.4), unit * (1 - height * 0.4), 1);
      (spot.material as MeshBasicMaterial).opacity = child && t < 0.45 ? 0 : 1 - height * 0.75;
    });
    return moving;
  };

  const view: View = {
    element,
    resize({ width, height }) {
      camera.setSize(width, height, Math.max(width, 1100) * 2.6);
      const origin = element.getBoundingClientRect();
      dolls.forEach((doll, i) => {
        const box = places[i].getBoundingClientRect();
        doll.x = box.left + box.width / 2 - origin.left - width / 2;
        doll.y = height / 2 - (box.bottom - origin.top);
        doll.unit = box.height / TALL;
      });
      const reach = Math.max(width, height) * 0.62;
      key.position.copy(KEY).multiplyScalar(reach * 2);
      Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: reach * 0.4, far: reach * 3.6 });
      key.shadow.camera.updateProjectionMatrix();
      busy = true;
    },
    render(target, _now, delta) {
      time += delta;
      if (next()) [opening, opened] = [true, time];
      if (opening && time - opened >= LAND) {
        dolls[out].landed = time;
        onOut(out);
        out++;
        opening = false;
      }
      // The lid of the last one is still on its way down.
      busy = pose(delta) || time - opened < STEP + 0.1;
      target.render(scene, camera);
    },
    still: () => !busy && !next(),
    dispose() {
      disposeAll(scene);
      pictures.dispose();
      scene.environment!.dispose();
      key.shadow.dispose();
    },
  };

  return {
    view,
    warm: () => renderer.compileAsync(scene, camera),
    /** The mouse, in pixels from the upper left of the canvas. */
    point(x: number, y: number) {
      const box = element.getBoundingClientRect();
      pointer = [x - box.left - box.width / 2, box.height / 2 - (y - box.top)];
      busy = true;
    },
    press(index: number) {
      if (calm || index >= out || time - dolls[index].act < 0.9) return;
      dolls[index].act = time;
      busy = true;
    },
  };
}
