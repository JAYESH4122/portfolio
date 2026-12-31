import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, Path, Shape, TextureLoader, Vector3,
  type BufferGeometry, type Material, type Texture,
} from "three";
import { smoothEdges } from "./smooth-edges";

/** Its own units: 100 wide, 150 high when shut, centred. */
export const CASE = { width: 100, height: 150, depth: 36 };
const { width: W, height: H, depth: D } = CASE;
/** Where the lid begins. */
const SPLIT = 18;
/** Where the flame stands: the top of the chimney. */
export const WICK = new Vector3(-13, 60, 0);
/** How far the lid opens. */
const OPEN = -2.25;
const HINGE = { x: W / 2 - 1.5, y: SPLIT };

const rounded = <T extends Path>(path: T, w: number, d: number, r: number) => {
  const [x, y] = [w / 2, d / 2];
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  path.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
};

/** An upright piece with this outline, seen from above, from one height to another. */
function upright(shape: Shape, from: number, to: number, bevel: number) {
  const geometry = new ExtrudeGeometry(shape, { depth: to - from - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 7 });
  geometry.rotateX(-Math.PI / 2).translate(0, from + bevel, 0);
  smoothEdges(geometry, 0.6);
  return geometry;
}
const tube = (from: number, to: number) => {
  const shape = rounded(new Shape(), W, D, 5.5);
  shape.holes.push(rounded(new Path(), W - 4.4, D - 4.4, 3.6));
  return upright(shape, from, to, 0.55);
};
const lid = (from: number, to: number) => upright(rounded(new Shape(), W, D, 5.5), from, to, 1.7);

/** Lays the engraving on the front and, the same way round, on the back. Everywhere else the case is plain. */
function engrave(geometry: BufferGeometry) {
  const [at, uv] = [geometry.getAttribute("position"), geometry.getAttribute("uv")];
  for (let i = 0; i < at.count; i += 3) {
    const zs = [0, 1, 2].map((k) => at.getZ(i + k));
    const side = zs.every((z) => z > D / 2 - 0.05) ? 1 : zs.every((z) => z < -D / 2 + 0.05) ? -1 : 0;
    for (let k = 0; k < 3; k++) {
      if (side) uv.setXY(i + k, 0.5 + (side * at.getX(i + k)) / W, 0.5 + at.getY(i + k) / H);
      // The dark gap between lid and body, slightly spread, so the scratches go on.
      else uv.setXY(i + k, 0.2 + at.getX(i + k) * 0.002 + at.getZ(i + k) * 0.006, 0.622 + at.getY(i + k) * 0.00004);
    }
  }
  return geometry;
}

export async function loadCase() {
  const map = await new TextureLoader().loadAsync("/images/lighter.webp");
  map.colorSpace = NoColorSpace;
  map.anisotropy = 8;
  return map;
}

/** A flip-top lighter: black, engraved with me and my snap in red. */
export function createLighter(environment: Texture, wear: Texture, engraving: Texture) {
  const heat = { value: 0 };
  const worn = wear.clone();
  worn.repeat.setScalar(1.6);
  const shell = new MeshStandardMaterial({
    color: "#1b1c1e", metalness: 0.72, roughness: 0.62, roughnessMap: worn, envMap: environment, envMapIntensity: 1.15, bumpMap: engraving, bumpScale: 1.6,
  });
  shell.onBeforeCompile = (shader) => {
    shader.uniforms.heat = heat;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float heat; float cut;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        cut = texture2D( bumpMap, vBumpMapUv ).r;
        // Red paint in the cuts, rubbed off here and there.
        cut *= 0.72 + 0.28 * smoothstep( 0.25, 0.6, texture2D( roughnessMap, vBumpMapUv * 2.3 ).g );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.56, 0.02, 0.014 ), cut );`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - 0.65 * cut;")
      // It glows a little once the flame burns.
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += cut * vec3( 0.3, 0.02, 0.008 ) * ( 0.3 + 0.5 * heat );");
  };
  const steel = new MeshStandardMaterial({ color: "#85888b", metalness: 1, roughness: 0.42, roughnessMap: worn, envMap: environment, envMapIntensity: 1.15 });
  const dark = new MeshStandardMaterial({ color: "#0c0c0d", metalness: 0.4, roughness: 0.8, envMap: environment, envMapIntensity: 0.6 });
  const ember = new MeshBasicMaterial({ color: "#120807", toneMapped: false });

  const group = new Group();
  const cover = new Group();
  cover.position.set(HINGE.x, HINGE.y, 0);
  group.add(cover);
  const add = (geometry: BufferGeometry, material: Material, to: Group = group) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    if (to === cover) geometry.translate(-HINGE.x, -HINGE.y, 0);
    to.add(mesh);
    return mesh;
  };

  // --- The case.
  add(engrave(tube(-H / 2 + 2.6, SPLIT - 0.6)), shell);
  add(engrave(lid(-H / 2, -H / 2 + 5)), shell);
  add(engrave(tube(SPLIT + 0.6, H / 2 - 2.6)), shell, cover);
  add(engrave(lid(H / 2 - 5, H / 2)), shell, cover);
  add(new BoxGeometry(W - 5, 1, D - 5).translate(0, H / 2 - 6, 0), dark, cover);
  add(new CylinderGeometry(2.5, 2.5, D * 0.74, 20).rotateX(Math.PI / 2).translate(HINGE.x + 1.8, HINGE.y, 0), steel);

  // --- What is inside.
  add(upright(rounded(new Shape(), W - 5.4, D - 5.4, 3.4), -H / 2 + 6, 31, 1.2), steel);
  const [cx, cw, cd, low, high] = [WICK.x, 46, 22, 30, 61];
  const plate = new Shape().moveTo(-cw / 2, low).lineTo(cw / 2, low).lineTo(cw / 2, high - 3).quadraticCurveTo(cw / 2, high, cw / 2 - 3, high).lineTo(-cw / 2 + 3, high).quadraticCurveTo(-cw / 2, high, -cw / 2, high - 3);
  for (const y of [40, 51]) for (const x of [-15, -5, 5, 15]) plate.holes.push(new Path().absarc(x, y, 3.3, 0, Math.PI * 2, true));
  const front = new ExtrudeGeometry(plate, { depth: 1.2, bevelThickness: 0.3, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 2, curveSegments: 12 });
  add(front.clone().translate(cx, 0, cd / 2 - 1.2), steel);
  add(front.translate(cx, 0, -cd / 2), steel);
  for (const side of [-1, 1]) add(new BoxGeometry(1.4, high - low - 1.5, cd - 1).translate(cx + side * (cw / 2 - 0.7), (low + high) / 2 - 0.7, 0), steel);
  // Seen through the holes: black, and glowing once it is lit.
  add(new BoxGeometry(cw - 4, high - low - 5, cd - 5).translate(cx, (low + high) / 2 - 2, 0), ember).castShadow = false;

  // --- The wheel that strikes, between its two holders, and the spring of the lid.
  const teeth = 26;
  const gear = new Shape();
  for (let i = 0; i < teeth * 2; i++) {
    const angle = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 ? 9.6 : 11;
    if (i) gear.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else gear.moveTo(r, 0);
  }
  const wheel = add(new ExtrudeGeometry(gear, { depth: 7, bevelThickness: 0.5, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 1 }).translate(0, 0, -3.5), steel);
  wheel.position.set(23, 47, 0);
  const holder = new Shape().moveTo(-7, 30).lineTo(8, 30).lineTo(5, 47).absarc(0, 48, 5, 0, Math.PI, false);
  for (const z of [5.2, -6.6]) add(new ExtrudeGeometry(holder, { depth: 1.4, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 1 }).translate(23, 0, z), steel);
  const spring = new Shape().moveTo(0, 0).lineTo(10, -2).quadraticCurveTo(12, 6, 4, 9).quadraticCurveTo(-2, 8, 0, 0);
  add(new ExtrudeGeometry(spring, { depth: 4, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2 }).translate(36, 31, -2), steel);

  return {
    group,
    /** `open` = the lid, may go past 1; `struck` = the wheel; `glow` = how hot it is. */
    pose(open: number, struck: number, glow: number) {
      cover.rotation.z = OPEN * open;
      wheel.rotation.z = -4.4 * struck;
      heat.value = glow;
      ember.color.setRGB(0.05 + 0.95 * glow, 0.02 + 0.3 * glow ** 2, 0.02 + 0.05 * glow);
    },
    dispose() {
      group.traverse((part) => part instanceof Mesh && part.geometry.dispose());
      [shell, steel, dark, ember, worn].forEach((item) => item.dispose());
    },
  };
}
export type Lighter = ReturnType<typeof createLighter>;
