import {
  BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, PlaneGeometry, Shape, SphereGeometry, SRGBColorSpace, Vector2, type Material, type Object3D, type Texture,
} from "three";

export const TONE = { ink: "#111111", paper: "#ece7dd", red: "#c4221e", sand: "#d3bd92", white: "#ffffff" };

export type Paint = CanvasRenderingContext2D;
export type Draw = (width: number, height: number, paint: (context: Paint) => void, scale?: number) => CanvasTexture;

/** Makes pictures for labels, in the units of the machine, and throws them all away at the end. */
export function createPictures(anisotropy: number) {
  const all: Texture[] = [];
  const draw: Draw = (width, height, paint, scale = 5) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d")!;
    context.scale(scale, scale);
    context.textAlign = "center";
    context.lineJoin = "round";
    paint(context);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = anisotropy;
    all.push(texture);
    return texture;
  };
  return { draw, dispose: () => all.forEach((texture) => texture.dispose()) };
}

/** Text in the page's poster letters, `y` being its foot. */
export function letter(context: Paint, font: string, text: string, x: number, y: number, size: number, colour: string) {
  context.font = `400 ${size}px ${font}`;
  context.fillStyle = colour;
  context.fillText(text, x, y);
}

/** The four-pointed spark. */
function spark(context: Paint, x: number, y: number, r: number) {
  context.beginPath();
  context.moveTo(x, y - r);
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) context.quadraticCurveTo(x + (dx - dy) * r * 0.1, y + (dy + dx) * r * 0.1, x + dx * r, y + dy * r);
  context.fill();
}

export function roundedShape(width: number, height: number, r: number, x = 0, y = 0) {
  const [l, b, R, t] = [x - width / 2, y - height / 2, x + width / 2, y + height / 2];
  const shape = new Shape();
  shape.moveTo(l + r, b).lineTo(R - r, b).absarc(R - r, b + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(R, t - r).absarc(R - r, t - r, r, 0, Math.PI / 2, false);
  shape.lineTo(l + r, t).absarc(l + r, t - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(l, b + r).absarc(l + r, b + r, r, Math.PI, 1.5 * Math.PI, false);
  return shape;
}

/** A flat picture, standing in front of something. */
export function sheet(width: number, height: number, map: Texture, more: object = {}) {
  return new Mesh(new PlaneGeometry(width, height), new MeshStandardMaterial({ map, transparent: true, roughness: 0.5, ...more }));
}

/** A drinks can: red lacquer on aluminium. */
function can(draw: Draw, font: string) {
  const [r, h] = [37, 122];
  const round = 2 * Math.PI * r;
  const label = draw(round, 100, (c) => {
    c.fillStyle = TONE.red;
    c.fillRect(0, 0, round, 100);
    for (const x of [round * 0.25, round * 0.75]) {
      c.fillStyle = TONE.paper;
      spark(c, x, 33, 31);
      c.fillStyle = TONE.ink;
      spark(c, x + 25, 12, 8);
      letter(c, font, "AI", x, 92, 36, TONE.paper);
    }
    c.fillStyle = TONE.ink;
    c.fillRect(0, 97, round, 3);
  });
  const wall = new Mesh(new CylinderGeometry(r, r, 100, 64, 1, true), new MeshPhysicalMaterial({ map: label, metalness: 0.45, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.18 }));
  wall.position.y = 58;
  wall.rotation.y = -Math.PI / 2;
  const metal = new MeshStandardMaterial({ color: "#d9d6d0", metalness: 1, roughness: 0.26 });
  const profile = (points: number[][]) => new Mesh(new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 64), metal);
  const top = profile([[r, 108], [r - 1.5, 112], [r - 7, 118.5], [r - 7, 121], [r - 8, h], [r - 9.5, 121], [r - 10, 117.5], [0.01, 117.5]]);
  const foot = profile([[0.01, 3], [r - 9, 3], [r - 7, 0], [r - 5, 0.5], [r - 0.6, 6], [r, 8]]);
  const tab = new Mesh(new CylinderGeometry(8, 8, 1.6, 24), metal);
  tab.scale.z = 1.5;
  tab.position.set(0, 119, 3);
  return new Group().add(wall, top, foot, tab);
}

/** A phone, showing an app. */
function phone(draw: Draw, font: string) {
  const [w, h] = [74, 130];
  const screen = draw(w - 8, h - 8, (c) => {
    c.beginPath();
    c.roundRect(0, 0, w - 8, h - 8, 8);
    c.fillStyle = TONE.white;
    c.fill();
    c.clip();
    c.fillStyle = TONE.red;
    c.fillRect(0, 0, w - 8, 57);
    c.fillStyle = TONE.ink;
    c.beginPath();
    c.roundRect(23, 5, 20, 6, 3);
    c.fill();
    // A little product page: a shirt, its price and a button.
    c.fillStyle = TONE.paper;
    c.beginPath();
    [[20, 21], [28, 17], [33, 20], [38, 17], [46, 21], [50, 31], [43, 33], [42, 50], [24, 50], [23, 33], [16, 31]].forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, y));
    c.fill();
    letter(c, font, "APP", 33, 94, 31, TONE.ink);
    c.beginPath();
    c.roundRect(8, 102, 50, 12, 3);
    c.fillStyle = TONE.ink;
    c.fill();
  });
  const body = new ExtrudeGeometry(roundedShape(w - 3, h - 3, 11), { depth: 8, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 4, curveSegments: 10 });
  const shell = new Mesh(body, new MeshPhysicalMaterial({ color: "#1b1a19", metalness: 0.8, roughness: 0.3, clearcoat: 0.6 }));
  shell.position.set(0, h / 2, -4);
  const glass = sheet(w - 8, h - 8, screen, { roughness: 0.16, emissive: "#ffffff", emissiveMap: screen, emissiveIntensity: 0.28 });
  glass.position.set(0, h / 2, 5.7);
  return new Group().add(shell, glass);
}

/** A bag of crisps, full of air, with a website on it. */
function bag(draw: Draw, font: string) {
  const [w, h, thick] = [112, 128, 17];
  const print = draw(w, h, (c) => {
    c.fillStyle = TONE.sand;
    c.fillRect(0, 0, w, h);
    c.fillStyle = TONE.ink;
    c.fillRect(0, 0, w, 11);
    c.fillRect(0, h - 11, w, 11);
    c.fillStyle = TONE.white;
    c.strokeStyle = TONE.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(18, 22, w - 36, 46, 4);
    c.fill();
    c.stroke();
    c.fillStyle = TONE.ink;
    c.fillRect(18, 22, w - 36, 10);
    [TONE.red, TONE.paper, TONE.paper].forEach((colour, i) => {
      c.fillStyle = colour;
      c.beginPath();
      c.arc(25 + i * 6, 27, 1.9, 0, 7);
      c.fill();
    });
    c.fillStyle = TONE.red;
    c.fillRect(25, 38, 30, 23);
    c.fillStyle = TONE.ink;
    [38, 45, 52].forEach((y, i) => c.fillRect(61, y, [26, 26, 15][i], 3.4));
    letter(c, font, "WEB", w / 2, 110, 40, TONE.ink);
  });
  const [nx, ny] = [44, 52];
  const side = (front: number) => {
    const geometry = new PlaneGeometry(w, h, nx, ny);
    const p = geometry.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const [u, v] = [(p.getX(i) / w) * 2, (p.getY(i) / h) * 2];
      const seam = Math.min(1, Math.max(0, (1 - Math.abs(v)) * (h / 2) - 10) / 46);
      const full = Math.sqrt(Math.max(0, 1 - u ** 4)) * Math.sin((seam * Math.PI) / 2) ** 0.75;
      // Creases run out from the seams, and the seams themselves are ribbed.
      const crease = Math.sin(u * 19 + Math.sin(v * 5) * 1.6) * 1.5 * (1 - seam) * Math.min(1, seam * 6) + Math.sin(u * 7 + v * 9) * 0.5 * full;
      const ribs = seam === 0 ? Math.sin(u * 95) * 0.7 : 0;
      p.setZ(i, front * (full * thick + crease + 0.4) + ribs);
      p.setX(i, p.getX(i) * (1 - full * 0.07));
    }
    if (front < 0) {
      const index = geometry.getIndex()!;
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i);
        index.setX(i, index.getX(i + 1));
        index.setX(i + 1, a);
      }
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const foil = new MeshPhysicalMaterial({ map: print, metalness: 0.08, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25 });
  const group = new Group().add(new Mesh(side(1), foil), new Mesh(side(-1), foil));
  group.children.forEach((part) => (part.position.y = h / 2));
  return group;
}

/** A milk carton with a folded top: fresh builds. */
function carton(draw: Draw, font: string) {
  const [a, b, h, top, fin] = [43, 25, 88, 116, 130];
  const face = draw(a * 2, h, (c) => {
    c.fillStyle = TONE.white;
    c.fillRect(0, 0, a * 2, h);
    c.fillStyle = TONE.red;
    c.fillRect(0, h - 7, a * 2, 7);
    // The endless loop.
    c.strokeStyle = TONE.red;
    c.lineWidth = 8.5;
    c.beginPath();
    for (let i = 0; i <= 80; i++) {
      const t = (i / 80) * Math.PI * 2;
      const d = 1 + Math.sin(t) ** 2;
      c.lineTo(a + (30 * Math.cos(t)) / d, 25 + (42 * Math.sin(t) * Math.cos(t)) / d);
    }
    c.closePath();
    c.stroke();
    letter(c, font, "CI/CD", a, 74, 30, TONE.ink);
  });
  const positions: number[] = [];
  const uvs: number[] = [];
  const geometry = new BufferGeometry();
  const quad = (group: number, ...corners: number[][]) => {
    geometry.addGroup(positions.length / 3, 6, group);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...corners[i]);
      uvs.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0);
    }
  };
  for (const s of [1, -1]) {
    quad(0, [-a * s, 0, b * s], [a * s, 0, b * s], [a * s, h, b * s], [-a * s, h, b * s]);
    quad(1, [a * s, 0, b * s], [a * s, 0, -b * s], [a * s, h, -b * s], [a * s, h, b * s]);
    quad(2, [-a * s, h, b * s], [a * s, h, b * s], [a * s, top, 1.6 * s], [-a * s, top, 1.6 * s]);
    quad(2, [-a * s, top, 1.6 * s], [a * s, top, 1.6 * s], [a * s, fin, 1.6 * s], [-a * s, fin, 1.6 * s]);
    // The gable, folded inwards.
    quad(1, [a * s, h, b * s], [a * s, h, -b * s], [a * s * 0.72, top - 3, 0], [a * s * 0.72, top - 3, 0]);
  }
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  const card = { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 };
  const body = new Mesh(geometry, [new MeshPhysicalMaterial({ map: face, ...card }), new MeshPhysicalMaterial({ color: "#efece5", side: 2, ...card }), new MeshPhysicalMaterial({ color: TONE.red, side: 2, ...card })]);
  const cap = new Mesh(new CylinderGeometry(8.5, 8.5, 7, 32), new MeshPhysicalMaterial({ color: TONE.ink, roughness: 0.35 }));
  cap.position.set(0, 102.5, 16.5);
  cap.rotation.x = Math.PI / 2 - Math.atan2(b, top - h);
  return new Group().add(body, cap);
}

/** A soft white cloud, as wide as two slots. */
function cloud(draw: Draw, font: string) {
  const soft = new MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.62, sheen: 0.6, sheenRoughness: 0.5, sheenColor: "#fff3e2" });
  const ball = new SphereGeometry(1, 48, 32);
  const group = new Group();
  for (const [x, y, r, flat] of [[-88, 34, 34, 0.72], [-44, 62, 43, 0.68], [14, 72, 53, 0.62], [64, 54, 40, 0.7], [98, 31, 31, 0.72], [-30, 32, 32, 0.9], [24, 32, 32, 0.9], [62, 29, 29, 0.9]]) {
    const puff = new Mesh(ball, soft);
    puff.position.set(x - 4, y, 0);
    puff.scale.set(r, r, r * flat);
    group.add(puff);
  }
  const words = sheet(120, 56, draw(120, 56, (c) => letter(c, font, "AWS", 60, 47, 50, TONE.red)), { depthWrite: false });
  words.position.set(2, 46, 36.5);
  words.renderOrder = 2;
  words.userData.flat = true;
  return group.add(words);
}

/** What is for sale, in the order of data/services.ts: how thick each thing is, and how to make one. Each stands on 0, facing +z. */
export const GOODS = [
  { make: can, thick: 76, row: 2 },
  { make: phone, thick: 42, row: 3 },
  { make: bag, thick: 46, row: 3 },
  { make: carton, thick: 52, row: 3 },
  { make: cloud, thick: 72, row: 2 },
];

export function eachMesh(object: Object3D, visit: (mesh: Mesh) => void) {
  object.traverse((part) => (part as Mesh).isMesh && visit(part as Mesh));
}

/** Everything below `object` lets go of its shapes and surfaces. */
export function disposeAll(object: Object3D) {
  const seen = new Set<BufferGeometry | Material>();
  eachMesh(object, (mesh) => [mesh.geometry, ...[mesh.material].flat()].forEach((item) => seen.add(item)));
  seen.forEach((item) => item.dispose());
}

export const box = (w: number, h: number, d: number, material: Material) => new Mesh(new BoxGeometry(w, h, d), material);
