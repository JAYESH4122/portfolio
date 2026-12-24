import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import type { BrassMaterials } from "./brass";

type Point = [x: number, y: number, round?: number];

/** Closed outline with rounded corners. */
function trace<T extends Path>(path: T, points: Point[]) {
  points.forEach(([x, y, round = 0], i) => {
    const [px, py] = points[(i - 1 + points.length) % points.length];
    const [nx, ny] = points[(i + 1) % points.length];
    const a = Math.hypot(px - x, py - y);
    const b = Math.hypot(nx - x, ny - y);
    const cut = Math.min(round, a * 0.49, b * 0.49);
    const start = [x + ((px - x) / a) * cut, y + ((py - y) / a) * cut] as const;
    if (i === 0) path.moveTo(...start);
    else path.lineTo(...start);
    if (cut) path.quadraticCurveTo(x, y, x + ((nx - x) / b) * cut, y + ((ny - y) / b) * cut);
  });
  path.closePath();
  return path;
}

/**
 * Smooths rounded edges but keeps faces truly flat: neighbours count by area, so
 * a large face is not bent by the thin bevel beside it.
 */
function smoothEdges(geometry: BufferGeometry, crease = 0.7) {
  const position = geometry.getAttribute("position");
  const faces: Vector3[] = [];
  const shared = new Map<string, number[]>();
  const key = (i: number) =>
    `${Math.round(position.getX(i) * 100)},${Math.round(position.getY(i) * 100)},${Math.round(position.getZ(i) * 100)}`;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    faces.push(b.clone().cross(c));
    for (let k = 0; k < 3; k++) {
      const id = key(i + k);
      if (!shared.has(id)) shared.set(id, []);
      shared.get(id)!.push(i / 3);
    }
  }
  const units = faces.map((face) => face.clone().normalize());
  const limit = Math.cos(crease);
  const normals = new Float32Array(position.count * 3);
  const sum = new Vector3();
  for (let i = 0; i < position.count; i++) {
    const own = Math.floor(i / 3);
    sum.set(0, 0, 0);
    for (const face of shared.get(key(i))!) if (units[face].dot(units[own]) > limit) sum.add(faces[face]);
    sum.normalize().toArray(normals, i * 3);
  }
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
}

const slot = (x: number, y0: number, y1: number, width: number, lean: number) =>
  trace(new Path(), [
    [x, y0, 0.5],
    [x + width, y0, 0.5],
    [x + width + lean, y1, 0.5],
    [x + lean, y1, 0.5],
  ]);

/** A plate `half * 2` thick, centred on z, with bevelled edges that stay inside the outline. */
function plate(points: Point[], half: number, bevel: number, holes: Path[] = [], wear = 0) {
  const shape = trace(new Shape(), points);
  shape.holes = holes;
  const raw = new ExtrudeGeometry(shape, {
    depth: (half - bevel) * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: bevel > 2 ? 5 : 2,
    curveSegments: 10,
  });
  raw.translate(0, 0, -(half - bevel));
  const geometry: BufferGeometry = raw;
  smoothEdges(geometry);
  // Edges are rubbed brighter than faces, as on any handled tool.
  const normal = geometry.getAttribute("normal");
  const color: number[] = [];
  for (let i = 0; i < normal.count; i++) {
    const z = Math.abs(normal.getZ(i));
    const edge = z > 0.3 && z < 0.95 ? 1 + wear : 1;
    color.push(edge, edge, edge);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  return geometry;
}

/**
 * A plain, invented pistol: no maker, no markings. Units are millimetres.
 * The barrel lies on the x axis, muzzle at the origin, pointing towards +X.
 */
export function createPistol(brass: BrassMaterials, environment: Texture) {
  const tile = (source: Texture, size: number) => {
    const texture = source.clone();
    texture.repeat.setScalar(1 / size);
    return texture;
  };
  const roughnessMap = tile(brass.casing.roughnessMap!, 150);
  const normalMap = tile(brass.casing.normalMap!, 90);
  const make = (color: string, metalness: number, roughness: number, scratches: number) =>
    new MeshStandardMaterial({
      color: new Color(color),
      metalness,
      roughness,
      roughnessMap,
      normalMap,
      normalScale: new Vector2(scratches, scratches),
      vertexColors: true,
      envMap: environment,
    });
  const steel = make("#5c5d5f", 1, 0.55, 0.5);
  const polymer = make("#262728", 0, 0.85, 0.35);
  const bright = make("#bcbcbc", 1, 0.45, 0.6);
  const dark = make("#121213", 0.2, 0.8, 0);

  const group = new Group();
  const slide = new Group();
  group.add(slide);
  const add = (parent: Group, geometry: BufferGeometry, material: MeshStandardMaterial, x = 0, y = 0, z = 0) => {
    if (!geometry.getAttribute("color")) {
      const count = geometry.getAttribute("position").count;
      geometry.setAttribute("color", new Float32BufferAttribute(new Array(count * 3).fill(1), 3));
    }
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // --- Slide: a core, plus two thin side plates whose slots are real grooves.
  const outline = (inset: number): Point[] => [
    [-181 + inset, -8.5, 1],
    [-181 + inset, 12 - inset, 4],
    [-177, 15 - inset, 2],
    [-109, 15 - inset, 0.6],
    [-109, 3.5, 1.2],
    [-77, 3.5, 1.2],
    [-77, 15 - inset, 0.6],
    [-9, 15 - inset, 3],
    [-0.5 - inset, 8, 3],
    [-0.5 - inset, -8.5, 1.5],
  ];
  add(slide, plate(outline(0), 11.4, 2.6, [], 1.2), steel);
  const grooves = [
    ...Array.from({ length: 8 }, (_, i) => slot(-175 + i * 4.3, -5.5, 9.5, 2, 2.6)),
    ...Array.from({ length: 5 }, (_, i) => slot(-36 + i * 4.3, -5.5, 9.5, 2, 2.6)),
  ];
  const side: Point[] = [
    [-179.5, -7.8, 1],
    [-179.5, 11.2, 3],
    [-110.5, 11.2, 0.5],
    [-110.5, 2.2, 1.2],
    [-75.5, 2.2, 1.2],
    [-75.5, 11.2, 0.5],
    [-6, 11.2, 4],
    [-2, 6, 3],
    [-2, -7.8, 1.5],
  ];
  for (const z of [12, -12]) add(slide, plate(side, 1.4, 0.45, grooves, 1.6), steel, 0, 0, z);
  add(slide, plate([[-174, 14, 0.5], [-172, 20.5, 0.8], [-165, 20.5, 0.8], [-162, 14, 0.5]], 8.5, 0.8, [], 1), dark);
  add(slide, plate([[-13, 14, 0.4], [-11.5, 19.5, 0.6], [-7.5, 19.5, 0.6], [-6, 14, 0.4]], 2, 0.5, [], 1), dark);
  add(slide, plate([[-111, 1.5, 0.5], [-111, 6.5, 0.5], [-122, 6, 1], [-122, 2, 1]], 13.6, 0.4, [], 1), steel);

  // --- Barrel: stays put while the slide moves, so the chamber shows for a moment.
  add(group, plate([[-108, -6, 1], [-108, 13, 1.5], [-78, 13, 1.5], [-78, -6, 1]], 9.4, 2, [], 0.2), bright);
  const tube = new CylinderGeometry(7, 7, 79, 48, 1, true).rotateZ(Math.PI / 2);
  add(group, tube, bright, -38);
  const crown = new CylinderGeometry(4.6, 4.6, 12, 40, 1, true).rotateZ(Math.PI / 2);
  dark.side = 2;
  add(group, crown, dark, -4.6);

  // --- Frame, trigger guard and grip.
  const guard = trace(new Path(), [
    [-73, -24, 4],
    [-76, -43, 7],
    [-98, -45, 7],
    [-110, -36, 6],
    [-106, -24, 4],
  ]);
  add(
    group,
    plate(
      [
        [-16, -8.6, 1],
        [-14, -12, 2],
        [-17, -20, 1.5],
        [-27, -20, 0.6],
        [-27, -17.6, 0.6],
        [-32, -17.6, 0.6],
        [-32, -20, 0.6],
        [-60, -20, 3],
        [-67, -26, 4],
        [-69.5, -46, 6],
        [-76, -50.5, 5],
        [-104, -51.5, 5],
        [-116, -44, 5],
        [-130, -40, 3],
        [-168, -34, 6],
        [-171, -20, 7],
        [-187, -13.5, 3],
        [-186, -8.6, 1],
      ],
      11.6,
      2.2,
      [guard],
      0.5,
    ),
    polymer,
  );
  const grip: Point[] = [
    [-112, -21, 4],
    [-114, -48, 8],
    [-117.5, -62, 5],
    [-120, -78, 6],
    [-124, -94, 6],
    [-128, -117, 2],
    [-186, -117, 3],
    [-187, -100, 12],
    [-181, -74, 26],
    [-170, -42, 10],
    [-171, -21, 5],
  ];
  add(group, plate(grip, 14.4, 5, [], 0.3), polymer);
  const ribs = Array.from({ length: 11 }, (_, i) => {
    const y = -52 - i * 5.3;
    const x = -1.5 * i * 0.62;
    return trace(new Path(), [
      [-166 + x * 1.1, y, 1],
      [-166 + x * 1.1, y - 2.6, 1],
      [-129 + x, y - 2.6, 1],
      [-129 + x, y, 1],
    ]);
  });
  const panel: Point[] = [
    [-125, -46, 4],
    [-139, -112, 5],
    [-180, -112, 8],
    [-177, -80, 14],
    [-166, -46, 5],
  ];
  for (const z of [14.3, -14.3]) add(group, plate(panel, 1.1, 0.4, ribs, 0.25), polymer, 0, 0, z);
  add(group, plate([[-124, -116, 1], [-122, -125, 3], [-188, -125, 3], [-188, -116, 1]], 14, 2, [], 0.4), polymer);

  // --- Small parts.
  add(
    group,
    plate([[-91, -20, 1], [-90, -30, 6], [-93, -42, 1.5], [-97, -42, 1.5], [-96, -31, 6], [-99, -20, 1]], 3.4, 1, [], 0.6),
    dark,
  );
  add(group, plate([[-127, -11.5, 1.5], [-127, -15, 1.5], [-146, -15, 1.5], [-149, -11.5, 1.5]], 13.4, 0.6, [], 1.4), steel);
  add(group, plate([[-73, -11.5, 1], [-73, -15.5, 1], [-82, -15.5, 1], [-82, -11.5, 1]], 12.8, 0.5, [], 1.4), steel);
  for (const [x, y, r] of [[-104, -17, 1.7], [-160, -16, 1.7], [-119.5, -33, 0]] as const) {
    if (r) add(group, new CylinderGeometry(r, r, 24.4, 20).rotateX(Math.PI / 2), steel, x, y);
    else add(group, plate([[-4, -3, 1.6], [-4, 3, 1.6], [4, 3, 1.6], [4, -3, 1.6]], 15.6, 0.7, [], 1), dark, x - 3, y - 7);
  }

  // --- Laser module on the rail. The beam starts at its lens.
  add(group, plate([[-19, -20.4, 1], [-17, -35, 3], [-52, -36, 3], [-57, -26, 3], [-55, -20.4, 1]], 9.5, 2.4, [], 0.7), dark);
  add(group, new CylinderGeometry(4.4, 4.4, 5, 32).rotateZ(Math.PI / 2), steel, -16.5, -28);
  add(group, new CylinderGeometry(3, 3, 19.6, 24).rotateX(Math.PI / 2), steel, -44, -28.4);
  add(group, plate([[-46.4, -28.1], [-46.4, -28.8], [-41.6, -28.8], [-41.6, -28.1]], 10, 0.05), dark);

  return {
    group,
    laserOrigin: [-14, -28] as const,
    /** Where casings come out. */
    port: [-93, 8, 12] as const,
    /** 0 = closed, 1 = fully back. */
    set recoil(value: number) {
      slide.position.x = -40 * value;
    },
    dispose() {
      group.traverse((child) => child instanceof Mesh && child.geometry.dispose());
      [steel, polymer, bright, dark, roughnessMap, normalMap].forEach((item) => item.dispose());
    },
  };
}
