import { CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, NoColorSpace, Shape, ShaderChunk, SRGBColorSpace, type BufferGeometry, type Material, type Texture } from "three";
import { CARD_H as H, CARD_W as W, WAVE } from "./card-wave";
import { glyphShapes } from "./letters";

/** Width, height and thickness, in units of the flyer. */
export const CARD = { wide: 1.42, tall: 2.4, thick: 0.022 };
/** How far the card leans back from the paper while it scores the page. */
export const LEAN = 0.52;

/** The red is a little deeper than the page's: the light on the card brings it back to that. */
const [RED, INK, PAPER] = ["#ba1711", "#111111", "#ece7dd"];

type Paint = CanvasRenderingContext2D;

/**
 * A card with hardly rounded corners, lying in the page and centred. Three materials: the red
 * side (towards +z), the black side and the edge. Both sides read the right way round.
 */
export function cardGeometry() {
  const [w, h, r] = [CARD.wide / 2, CARD.tall / 2, 0.035];
  const shape = new Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h).absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w, h - r).absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w + r, h).absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -h + r).absarc(-w + r, -h + r, r, Math.PI, 1.5 * Math.PI, false);
  const geometry = new ExtrudeGeometry(shape, { depth: CARD.thick, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -CARD.thick / 2);
  // three.js puts both faces in one group, the back one first.
  const [faces, sides] = geometry.groups;
  const half = faces.count / 2;
  geometry.clearGroups();
  geometry.addGroup(half, half, 0);
  geometry.addGroup(0, half, 1);
  geometry.addGroup(sides.start, sides.count, 2);
  const [position, uv] = [geometry.getAttribute("position"), geometry.getAttribute("uv")];
  for (let i = 0; i < uv.count; i++) {
    const u = position.getX(i) / CARD.wide + 0.5;
    uv.setXY(i, i < half ? 1 - u : u, position.getY(i) / CARD.tall + 0.5);
  }
  return geometry;
}

/** A J in the letters of the name, centred on `x`, `y`. */
function letterJ(paint: Paint, x: number, y: number, height: number, stretch = 1.35) {
  const shapes = glyphShapes("J", 1, stretch);
  const points = shapes.flatMap((shape) => shape.getPoints(24));
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const size = height / (high - low);
  paint.beginPath();
  shapes.forEach((shape) => {
    shape.getPoints(24).forEach((p, i) => paint[i ? "lineTo" : "moveTo"](x + (p.x - (left + right) / 2) * size, y - (p.y - (low + high) / 2) * size));
    paint.closePath();
  });
  paint.fill();
}

const block = (paint: Paint, x: number, y: number, size: number) => paint.fillRect(x - size / 2, y - size / 2, size, size);

/** The red side: the full stop, and the wave that runs out from it, turning as it goes. */
function redSide(paint: Paint, ground: string, line: string) {
  paint.fillStyle = ground;
  paint.fillRect(0, 0, W, H);
  paint.strokeStyle = paint.fillStyle = line;
  paint.lineWidth = 9;
  paint.strokeRect(27, 27, W - 54, H - 54);
  paint.save();
  paint.beginPath();
  paint.rect(46, 46, W - 92, H - 92);
  paint.clip();
  paint.translate(W / 2, H / 2);
  WAVE.forEach(({ size, turn, line }, i) => {
    paint.save();
    paint.rotate((turn * Math.PI) / 180);
    paint.lineWidth = line;
    if (i) paint.strokeRect(-size / 2, -size / 2, size, size);
    else block(paint, 0, 0, size);
    paint.restore();
  });
  paint.restore();
}

/** The black side: the J of a playing card, cut in two like the ones in the name. */
function blackSide(paint: Paint, ground: string, line: string, accent: string) {
  paint.fillStyle = ground;
  paint.fillRect(0, 0, W, H);
  paint.strokeStyle = line;
  paint.lineWidth = 9;
  paint.strokeRect(27, 27, W - 54, H - 54);
  paint.translate(W / 2, H / 2);
  for (const turn of [0, Math.PI]) {
    paint.save();
    paint.rotate(turn);
    paint.fillStyle = line;
    letterJ(paint, -W / 2 + 94, -H / 2 + 118, 112);
    paint.fillStyle = accent;
    block(paint, -W / 2 + 94, -H / 2 + 208, 40);
    paint.restore();
  }
  // The cut rises to the right. Above it the letter has slid along it.
  const slope = -0.22;
  const [shift, gap] = [26, 13];
  /** Just over the hook, so only the stem is cut. */
  const over = -22;
  paint.fillStyle = line;
  for (const side of [-1, 1]) {
    paint.save();
    paint.beginPath();
    paint.moveTo(-W, over - W * slope + (side * gap) / 2);
    paint.lineTo(W, over + W * slope + (side * gap) / 2);
    paint.lineTo(W, side * H);
    paint.lineTo(-W, side * H);
    paint.clip();
    letterJ(paint, side * -shift, side * -shift * slope, 500, 1.3);
    paint.restore();
  }
  paint.strokeStyle = accent;
  paint.lineWidth = gap;
  paint.beginPath();
  paint.moveTo(-W * 0.34, over - W * 0.34 * slope);
  paint.lineTo(W * 0.34, over + W * 0.34 * slope);
  paint.stroke();
}

/**
 * The red side can get shorter without its drawing being squashed: the ends of the frame come
 * closer and the wave is cut off, as if it had been drawn at that size. `tall`: height over width.
 */
function croppable(material: Material, tall: { value: number }) {
  const [edge, whole] = [(40 / W).toFixed(5), (H / W).toFixed(5)];
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tall = tall;
    const sample = (chunk: string, map: string, uv: string) => ShaderChunk[chunk as "map_fragment"].replace(`texture2D( ${map}, ${uv} )`, `cropped( ${map}, ${uv} )`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        `uniform float tall;
        vec4 cropped( sampler2D drawing, vec2 at ) {
          float y = at.y * tall;
          float shown = y < ${edge} ? y : y > tall - ${edge} ? y + ${whole} - tall : y + ( ${whole} - tall ) * 0.5;
          vec2 size = vec2( 1.0, tall / ${whole} );
          return textureGrad( drawing, vec2( at.x, shown / ${whole} ), dFdx( at ) * size, dFdy( at ) * size );
        }
        void main() {`,
      )
      .replace("#include <map_fragment>", sample("map_fragment", "map", "vMapUv"))
      .replace("#include <roughnessmap_fragment>", sample("roughnessmap_fragment", "roughnessMap", "vRoughnessMapUv"))
      .replace("#include <metalnessmap_fragment>", sample("metalnessmap_fragment", "metalnessMap", "vMetalnessMapUv"));
  };
  material.customProgramCacheKey = () => "croppable";
}

/** Lacquer and foil: what is drawn on the card catches the light, its ground stays deep. */
export function createCardSkin(environment: Texture, anisotropy: number) {
  const textures: Texture[] = [];
  const draw = (picture: (paint: Paint) => void, colour: boolean) => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    picture(canvas.getContext("2d")!);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
    texture.anisotropy = anisotropy;
    textures.push(texture);
    return texture;
  };
  const lacquer = { envMap: environment, clearcoat: 0.4, clearcoatRoughness: 0.3 };
  const side = (map: Texture, foil: Texture, shine: number) =>
    // Green is how rough it is, blue how metallic.
    new MeshPhysicalMaterial({ ...lacquer, map, roughnessMap: foil, metalnessMap: foil, roughness: 1, metalness: 1, envMapIntensity: shine });
  const [matt, foil] = ["rgb(0 165 0)", "rgb(0 95 60)"];
  const materials = [
    side(draw((paint) => redSide(paint, RED, PAPER), true), draw((paint) => redSide(paint, matt, foil), false), 0.62),
    side(draw((paint) => blackSide(paint, INK, PAPER, RED), true), draw((paint) => blackSide(paint, matt, foil, matt), false), 0.6),
    new MeshPhysicalMaterial({ color: PAPER, roughness: 0.6, metalness: 0, envMap: environment, envMapIntensity: 0.6 }),
  ];
  /** Height over width of the red side's drawing. Whoever changes it for one picture puts it back. */
  const tall = { value: H / W };
  croppable(materials[0], tall);
  return { materials, tall, dispose: () => [...textures, ...materials].forEach((item) => item.dispose()) };
}

/** How strong the pictures are that a fast card leaves behind it, nearest first. */
const STRENGTH = [0.42, 0.28, 0.17, 0.09];

/** What the eye keeps of a fast card: a few pale copies behind it. `pose(i, copy)` puts each one in its place. */
export function createTrail(body: { geometry: BufferGeometry; material: Material | Material[] }) {
  const group = new Group();
  const copies = STRENGTH.map((strength, i) => {
    const materials = [body.material].flat().map((original) => {
      const material = original.clone();
      // clone() leaves these behind.
      material.onBeforeCompile = original.onBeforeCompile;
      material.customProgramCacheKey = original.customProgramCacheKey;
      material.transparent = true;
      material.opacity = strength;
      material.depthWrite = false;
      return material;
    });
    const mesh = new Mesh(body.geometry, materials);
    mesh.renderOrder = 20 - i;
    const copy = new Group().add(mesh);
    group.add(copy);
    return { copy, mesh, materials };
  });
  return {
    group,
    meshes: copies.map(({ mesh }) => mesh),
    /** `speed`: 0 = the copies are gone, 1 = as clear as they get. */
    update(speed: number, pose: (index: number, copy: Group, mesh: Mesh) => void) {
      group.visible = speed > 0.02;
      if (!group.visible) return;
      copies.forEach(({ copy, mesh, materials }, i) => {
        materials.forEach((material) => (material.opacity = STRENGTH[i] * Math.min(1, speed)));
        pose(i + 1, copy, mesh);
      });
    },
    dispose: () => copies.forEach(({ materials }) => materials.forEach((material) => material.dispose())),
  };
}
