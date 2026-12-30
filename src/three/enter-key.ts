import {
  Color, Curve, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, TubeGeometry, Vector3, type BufferGeometry, type Material, type Texture,
} from "three";
import { glyphShapes } from "./letters";
import { block, loft, type Corner } from "./loft";
import font from "./anton.json";

/** The big Enter key of a European keyboard: 100 high, 75 wide, with a step on its left. The origin is its centre. */
export const KEY_SIZE = { width: 75, height: 100, rim: 5 };
const OUTLINE: Corner[] = [
  [-23.5, -50, 1, 1], [37.5, -50, -1, 1], [37.5, 50, -1, -1], [-37.5, 50, 1, -1], [-37.5, 0, 1, 1], [-23.5, 0, 1, 1],
];
/** Where the switch sits. */
const SWITCH = 5;

class Helix extends Curve<Vector3> {
  constructor(private radius: number, private length: number, private turns: number) {
    super();
  }
  getPoint(t: number, out = new Vector3()) {
    const angle = t * this.turns * Math.PI * 2;
    // The ends lie flat, like on a real spring.
    const rise = Math.min(1, Math.max(0, (t - 0.1) / 0.8));
    return out.set(Math.cos(angle) * this.radius, Math.sin(angle) * this.radius, (rise * 0.92 + t * 0.08) * this.length);
  }
}

/** The sign for "return": down, then left, straight at my name. */
function arrow() {
  const shape = new Shape();
  const points = [[17, 15], [17, -5.5], [-7, -5.5], [-7, -14], [-21, -2], [-7, 10], [-7, 1.5], [10, 1.5], [10, 15]];
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return new ShapeGeometry(shape);
}

/** A word in the page's own headline letters, `size` high, from its left end. */
function word(text: string, size: number) {
  const scale = size / 0.86 / font.upm;
  let x = 0;
  return [...text].map((char) => {
    const geometry = new ShapeGeometry(glyphShapes(char, scale, scale), 8).translate(x, 0, 0);
    x += (font.glyphs as Record<string, { w: number }>)[char].w * scale + size * 0.04;
    return geometry;
  });
}

export type PartName = "plate" | "stabiliser" | "housing" | "spring" | "stem" | "collar" | "cap";
/** From the wall to the front: the height each part hovers at while the key is open. */
export const OPEN: Record<PartName, number> = { plate: 0, stabiliser: 13, housing: 30, spring: 52, stem: 88, collar: 108, cap: 158 };

/** The front of the finished key, and how far it goes down. */
export const CAP = { front: 24, travel: 13 };

/**
 * A real switch under a real cap, one unit = a hundredth of the key's height. z = 0 is the
 * front of the letters beside it, and its back lies as deep as theirs.
 */
export function createEnterKey(environment: Texture, wear: Texture) {
  const worn = wear.clone();
  worn.repeat.setScalar(1 / 130);
  const make = (color: string, roughness: number, metalness: number, shine: number, map: Texture | null = null) =>
    new MeshStandardMaterial({ color, roughness, metalness, envMap: environment, envMapIntensity: shine, roughnessMap: map });
  const black = make("#141414", 0.6, 0, 1.4, worn);
  const dark = make("#1d1c1b", 0.62, 0, 1.2);
  const steel = make("#96938d", 0.36, 1, 1);
  const bone = make("#d8d0c0", 0.6, 0, 0.8);
  const sign = new MeshBasicMaterial({ color: "#393633", toneMapped: false });
  const print = new MeshBasicMaterial({ color: "#d9d3c7", toneMapped: false });
  const geometries: BufferGeometry[] = [];

  const part = (name: PartName, ...meshes: [BufferGeometry, Material][]) => {
    const group = new Group();
    group.name = name;
    for (const [geometry, material] of meshes) {
      geometries.push(geometry);
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = !(material instanceof MeshBasicMaterial);
      mesh.receiveShadow = mesh.castShadow;
      group.add(mesh);
    }
    return group;
  };

  const { rim } = KEY_SIZE;
  const plate = part("plate", [loft(OUTLINE, [[-rim + 1, -30, 6], [-rim, -29, 7], [-rim, -21.5, 7], [-rim + 1.4, -20, 6]]), steel]);
  const holder = (y: number) => loft(block(15, 9, SWITCH, y), [[0, -20, 1.6], [0, -9, 1.6], [1, -8, 1.2]]);
  const rod = (y: number) => loft(block(5, 5, SWITCH, y), [[0, -10, 0.8], [0, -1, 0.8], [0.6, -0.4, 0.6]]);
  const stabiliser = part("stabiliser",
    [holder(-35), dark], [holder(35), dark], [rod(-35), bone], [rod(35), bone],
    [new CylinderGeometry(1, 1, 70, 12).translate(SWITCH - 11, 0, -12), steel],
    [new CylinderGeometry(1, 1, 11, 12).rotateZ(Math.PI / 2).translate(SWITCH - 5.5, 35, -12), steel],
    [new CylinderGeometry(1, 1, 11, 12).rotateZ(Math.PI / 2).translate(SWITCH - 5.5, -35, -12), steel],
  );
  const housing = part("housing",
    [loft(block(33, 33, SWITCH), [[3, -23, 2], [1.2, -20, 2], [0, -11, 2.4], [0, -9, 2.4], [2.6, -8.6, 2]]), black],
    [new CylinderGeometry(3, 3, 9, 20).rotateX(Math.PI / 2).translate(SWITCH, 0, -4.5), bone],
  );
  const spring = part("spring", [new TubeGeometry(new Helix(6.2, 26, 7), 190, 0.95, 8).translate(SWITCH, 0, -10), steel]);
  const stem = part("stem",
    [loft(block(18, 15, SWITCH), [[0, -8, 1.6], [0, -1, 1.6], [1, 0, 1.2]]), bone],
    [loft(block(13, 4, SWITCH), [[0, 0, 0.6], [0, 8.4, 0.6], [0.5, 9, 0.4]]), bone],
    [loft(block(4, 13, SWITCH), [[0, 0, 0.6], [0, 8.4, 0.6], [0.5, 9, 0.4]]), bone],
  );
  // The upper half of the housing: four walls round the opening the stem comes through.
  const wall = (width: number, height: number, x: number, y: number) =>
    loft(block(width, height, SWITCH + x, y), [[0, -8, 1.4], [0.3, -2, 1.4], [1.2, 1.6, 1], [2, 2, 0.8]]);
  const collar = part("collar", [wall(33, 8, 0, 12.5), dark], [wall(33, 8, 0, -12.5), dark], [wall(8, 20, 12.5, 0), dark], [wall(8, 20, -12.5, 0), dark]);

  // The cap: steep sides, a rounded edge, and a shallow hollow for the finger.
  const { front } = CAP;
  const letters = word("ENTER", 9.4).map((geometry): [BufferGeometry, Material] => [geometry.translate(-25.5, 29.2, front + 0.12), print]);
  const cap = part("cap",
    [loft(OUTLINE, [[0.6, front - 38, 4.6], [0, front - 37, 5], [0.6, front - 30, 5], [6.4, front - 4, 6], [7.2, front - 1.6, 6.4], [8.6, front - 0.3, 6.6], [10.2, front, 6.8], [13, front - 0.45, 7], [18, front - 0.95, 6]]), black],
    [arrow().translate(4.5, -8, front + 0.12), sign],
    ...letters,
  );

  const parts = { plate, stabiliser, housing, spring, stem, collar, cap };
  const group = new Group().add(...Object.values(parts));
  const [off, on, hot] = [new Color("#393633"), new Color("#d3251f"), new Color("#ff4a3d")];
  return {
    group,
    parts,
    /** 0 = dark, 1 = the arrow is red, 2 = the moment it is pressed. */
    set light(value: number) {
      sign.color.lerpColors(off, on, Math.min(1, value));
      if (value > 1) sign.color.lerp(hot, value - 1);
    },
    dispose() {
      [...geometries, black, dark, steel, bone, sign, print, worn].forEach((item) => item.dispose());
    },
  };
}

export type EnterKey = ReturnType<typeof createEnterKey>;
