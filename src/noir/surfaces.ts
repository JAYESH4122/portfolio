import {
  BackSide, BoxGeometry, CanvasTexture, Color, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace, PMREMGenerator, RepeatWrapping,
  Scene, ShaderChunk, Vector2, type Texture, type WebGLRenderer,
} from "three";
import { loadBrass } from "@/three/brass";
import { random } from "@/three/motion";

export const GROUND = "#0b0b0c";
export const BONE = "#ede8de";
export const RED = "#e5322d";

/**
 * How light becomes picture: straight up to the brightest tones, which roll off
 * softly. The ready-made curves press dark greys down unevenly and turn them olive.
 */
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure;
    float peak = max( color.r, max( color.g, color.b ) );
    if ( peak < 0.7 ) return color;
    float pressed = 1.0 - 0.09 / ( peak + 0.3 - 0.7 );
    color *= pressed / peak;
    return mix( vec3( pressed ), color, 1.0 / ( 0.12 * ( peak - pressed ) + 1.0 ) );
  }`,
);

/** What metal sees on a dark set: nearly nothing, a soft lamp overhead, and two tall strips that draw its edges. */
export function createDarkStudio(renderer: WebGLRenderer) {
  const room = new Scene();
  const box = new BoxGeometry();
  const add = (color: string, power: number, position: number[], size: number[], side = 0) => {
    const mesh = new Mesh(box, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: side ? BackSide : 0 }));
    mesh.position.fromArray(position);
    mesh.scale.fromArray(size);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  add("#8b8884", 0.075, [0, 0, 0.001], [40, 40, 40], 1);
  add("#fff1dc", 7, [3, 13, 5], [9, 5, 0.2]);
  add("#fff6ea", 10, [13, 4, -4], [1.4, 13, 0.2]);
  add("#fff4ea", 0.9, [13, 2, 3], [7, 12, 0.2]);
  add("#f3f0ec", 0.7, [-13, 2, 3], [7, 12, 0.2]);
  add("#f3eee6", 5, [-13, 3, -5], [1.2, 13, 0.2]);
  add("#fff4e4", 0.8, [-6, 5, 13], [5, 7, 0.2]);
  add("#fff4e4", 0.35, [5, -2, 14], [12, 2.5, 0.2]);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  box.dispose();
  room.traverse((item) => item instanceof Mesh && item.material.dispose());
  return target.texture;
}

/** Soft clouds of grey that repeat without a seam. `stretch` pulls them into brushed lines. */
function noise(size: number, octaves: number[], stretch = 1, seed = 5) {
  const rand = random(seed);
  const sum = new Float32Array(size * size);
  octaves.forEach((cells, o) => {
    const rows = Math.max(1, Math.round(cells / stretch));
    const grid = Array.from({ length: cells * rows }, rand);
    const power = 1 / 1.7 ** o;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const [u, v] = [(x / size) * rows, (y / size) * cells];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [s, t] = [u - i, v - j].map((k) => k * k * (3 - 2 * k));
        const at = (a: number, b: number) => grid[(b % cells) * rows + (a % rows)];
        sum[y * size + x] += power * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
      }
    }
  });
  const [low, high] = sum.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(size, size);
  sum.forEach((v, i) => image.data.set([0, 0, 0].map(() => ((v - low) / (high - low)) * 255).concat(255), i * 4));
  context.putImageData(image, 0, 0);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = NoColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Pulls the dark parts of a map up, so it runs from `low` to white. */
function lift(map: CanvasTexture, low: number) {
  const canvas = map.image as HTMLCanvasElement;
  const context = canvas.getContext("2d")!;
  context.fillStyle = `rgb(255 255 255 / ${low})`;
  context.fillRect(0, 0, canvas.width, canvas.height);
}

export type Surfaces = Awaited<ReturnType<typeof createSurfaces>>;

/** Every material of the set. They are shared by all sections, so nothing is compiled twice. */
export async function createSurfaces() {
  const brass = await loadBrass();
  const scratches = brass.casing.normalMap!;
  const worn = brass.casing.roughnessMap!;
  const plaster = noise(512, [3, 7, 17, 41, 97, 211]);
  const brushed = noise(512, [180, 256], 40, 11);
  const soft = noise(256, [3, 7, 13], 1, 8);
  // Cloudy, but only just: a painted wall, not smoke.
  lift(soft, 0.72);
  const weave = noise(256, [128], 1, 3);
  const all: MeshStandardMaterial[] = [];
  const make = <T extends MeshStandardMaterial>(material: T) => {
    material.dithering = true;
    all.push(material);
    return material;
  };
  const steel = (color: string, roughness: number, scratch = 0.35) =>
    make(new MeshStandardMaterial({ color, metalness: 1, roughness, roughnessMap: worn, normalMap: scratches, normalScale: new Vector2(scratch, scratch) }));

  /** Bone paint in front, black steel round the side and behind: the letters and their pieces. */
  const letter = make(new MeshStandardMaterial({ color: "#6a6c73", metalness: 1, roughness: 0.42, roughnessMap: worn, normalMap: scratches, normalScale: new Vector2(0.25, 0.25) }));
  letter.onBeforeCompile = (shader) => {
    shader.uniforms.bone = { value: new Color(BONE) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vFront;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFront = normal.z;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vFront; uniform vec3 bone;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float front = smoothstep( 0.86, 0.94, vFront );
        float rubbed = texture2D( roughnessMap, vRoughnessMapUv * 0.7 ).r;
        diffuseColor.rgb = mix( diffuseColor.rgb, bone * mix( 1.0, 0.86, rubbed ), front );`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - front; roughnessFactor = mix( roughnessFactor, 0.72, front );");
  };

  return {
    brass,
    plaster,
    brushed,
    letter,
    wall: make(new MeshStandardMaterial({ color: "#242427", roughness: 0.96, bumpMap: plaster, bumpScale: 1.6, map: soft, envMapIntensity: 0.05 })),
    floor: make(new MeshStandardMaterial({ color: "#0d0d0e", roughness: 0.94, bumpMap: plaster, bumpScale: 0.5, map: soft, envMapIntensity: 0.12 })),
    steel: steel("#85878d", 0.48),
    dark: steel("#55575d", 0.5),
    black: steel("#303136", 0.52, 0.2),
    bright: steel("#b9babd", 0.34),
    stone: make(new MeshStandardMaterial({ color: "#1c1c1e", roughness: 0.82, bumpMap: plaster, bumpScale: 0.7, envMapIntensity: 0.5 })),
    rubber: make(new MeshStandardMaterial({ color: "#242426", roughness: 0.5 })),
    plasterCast: make(new MeshStandardMaterial({ color: "#b3aca1", roughness: 0.8, vertexColors: true, bumpMap: plaster, bumpScale: 0.15 })),
    red: make(new MeshStandardMaterial({ color: "#a5120e", emissive: "#e5322d", emissiveIntensity: 0.09, roughness: 0.55 })),
    card: make(new MeshStandardMaterial({ color: "#a39c8f", roughness: 0.85 })),
    cloth: make(new MeshPhysicalMaterial({
      color: "#09090a", roughness: 0.8, vertexColors: true, side: 2, specularIntensity: 0.35, envMapIntensity: 0.5, sheen: 1, sheenRoughness: 0.4, sheenColor: new Color("#0d0d0f"), bumpMap: weave, bumpScale: 0.12,
    })),
    veil: make(new MeshPhysicalMaterial({
      color: "#2e2e33", roughness: 0.8, vertexColors: true, side: 2, sheen: 1, sheenRoughness: 0.5, sheenColor: new Color("#4a4848"),
    })),
    redCloth: make(new MeshPhysicalMaterial({
      color: "#8a100e", roughness: 0.75, vertexColors: true, side: 2, sheen: 1, sheenRoughness: 0.45, sheenColor: new Color("#a83a33"),
    })),
    dispose() {
      all.forEach((material) => material.dispose());
      ([plaster, soft, brushed, weave, scratches, worn] as Texture[]).forEach((map) => map.dispose());
      [brass.bullet, brass.casing, brass.coin].forEach((material) => material.dispose());
    },
  };
}
