import { Color, Mesh, MeshStandardMaterial, NoColorSpace, RepeatWrapping, TextureLoader, Vector2, type BufferGeometry } from "three";
import { asset } from "./asset";
import { lathe, type Corner } from "./lathe";

export type BrassMaterials = Awaited<ReturnType<typeof loadBrass>>;

/** One worn-brass surface, shared by all three objects with slightly different tints. */
export async function loadBrass() {
  const loader = new TextureLoader();
  const [normalMap, surface] = await Promise.all([
    loader.loadAsync(asset("/images/brass-normal.webp")),
    loader.loadAsync(asset("/images/brass-surface.webp")),
  ]);
  for (const map of [normalMap, surface]) {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.colorSpace = NoColorSpace;
    map.anisotropy = 8;
  }
  const brass = (color: string, roughness: number, scratches: number) => {
    const material = new MeshStandardMaterial({
      color,
      metalness: 1,
      roughness,
      roughnessMap: surface,
      normalMap,
      normalScale: new Vector2(scratches, scratches),
      vertexColors: true,
    });
    // The surface map's red channel holds tarnish: darker, browner patches.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float tarnish = texture2D( roughnessMap, vRoughnessMapUv * 0.5 ).r;
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.72, 0.6, 0.46 ), tarnish * 0.5 );`,
      );
    };
    return material;
  };
  return {
    bullet: brass("#f5d6a2", 0.5, 0.9),
    casing: brass("#fadb9e", 0.42, 0.9),
    coin: brass("#f7d59c", 0.46, 1.8),
  };
}

const bump = (x: number, from: number, to: number, fade: number) => {
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const clamp = (t: number) => Math.min(1, Math.max(0, t));
  return smooth(clamp((x - from) / fade)) * smooth(clamp((to - x) / fade));
};

/** Calibre 1, length 3.1, tip towards +Y, base at y = 0. */
export function createBullet({ bullet }: BrassMaterials, detail = 1) {
  const tip: Corner[] = [];
  for (let i = 1; i <= 40; i++) {
    const t = Math.sin(((i / 40) * Math.PI) / 2); // closer together towards the point
    tip.push([0.5 * Math.pow(1 - Math.pow(t, 2), 0.62), 1.42 + 1.68 * t]);
  }
  tip[tip.length - 1][0] = 0;
  const profile: Corner[] = [
    [0, 0.05],
    [0.3, 0.05, 0.03],
    [0.34, 0, 0.03],
    [0.42, 0, 0.05],
    [0.5, 0.42, 0.05],
    [0.5, 0.98, 0.015],
    [0.462, 1.01, 0.012],
    [0.462, 1.13, 0.012],
    [0.5, 1.16, 0.015],
    [0.5, 1.42],
    ...tip,
  ];
  const geometry = lathe(profile, {
    segments: Math.round(220 * detail),
    step: 0.05 / detail,
    relief: (angle, r, y) => {
      // Six shallow rifling marks twist round the body, so its spin can be seen.
      const twist = Math.cos(6 * (angle + y * 0.4));
      const rifling = -0.011 * bump(twist, 0.5, 2, 0.4) * bump(y, 0.42, 1.55, 0.16);
      const knurl = r < 0.49 ? 0.012 * Math.cos(44 * angle) * bump(y, 1.0, 1.14, 0.03) : 0;
      return rifling + knurl;
    },
    dirt: (r, y) => 0.55 * bump(y, 0.985, 1.155, 0.02) + 0.35 * bump(y, -0.1, 0.09, 0.05) * (r < 0.36 ? 1 : 0),
  });
  return new Mesh(geometry, bullet);
}

/** Fits the bullet: outer radius 0.56, length 2.25, open mouth towards +Y, base at y = 0. */
export function createCasing({ casing }: BrassMaterials, detail = 1) {
  const profile: Corner[] = [
    [0, 0.085],
    [0.07, 0.08, 0.03],
    [0.12, 0.025, 0.04],
    [0.205, 0.02, 0.025],
    [0.222, 0.06, 0.008],
    [0.236, 0.06, 0.008],
    [0.25, 0, 0.015],
    [0.55, 0, 0.03],
    [0.56, 0.12, 0.022],
    [0.47, 0.15, 0.015],
    [0.47, 0.25, 0.02],
    [0.565, 0.36, 0.03],
    [0.548, 2.25, 0.016],
    [0.502, 2.25, 0.016],
    [0.5, 0.42, 0.12],
    [0, 0.36],
  ];
  const geometry = lathe(profile, {
    segments: Math.round(180 * detail),
    step: 0.09 / detail,
    // Fired brass is never perfectly round at the mouth.
    relief: (angle, r, y) => (y > 1.2 && r > 0.4 ? 0.009 * Math.cos(2 * angle + 0.6) * ((y - 1.2) / 1.05) ** 2 : 0),
    dirt: (r, y) => {
      const inside = r < 0.525 && y > 0.3;
      if (inside) return Math.min(0.93, 0.5 + (2.25 - y) * 0.4);
      const groove = 0.45 * bump(y, 0.12, 0.33, 0.03);
      const primer = r > 0.2 && r < 0.245 && y < 0.1 ? 0.6 : 0;
      const heat = 0.22 * bump(y, 1.75, 2.6, 0.35);
      return Math.max(groove, primer, heat);
    },
  });
  return new Mesh(geometry, casing);
}

/** Radius 1, thickness 0.15, centred, faces towards ±Y. Plain on purpose: no symbols or text. */
export function createCoin({ coin }: BrassMaterials, detail = 1) {
  const half: Corner[] = [
    [0, 0.05],
    [0.6, 0.05, 0.02],
    [0.625, 0.062, 0.012],
    [0.65, 0.05, 0.02],
    [0.85, 0.046, 0.03],
    [0.885, 0.075, 0.022],
    [0.985, 0.075, 0.025],
    [1, 0.05],
  ];
  const profile: Corner[] = [
    ...half.map(([r, y, round]): Corner => [r, -y, round]),
    ...[...half].reverse(),
  ];
  const reeds = 96;
  const geometry = lathe(profile, {
    segments: reeds * Math.max(2, Math.round(8 * detail)),
    step: 0.1,
    relief: (angle, r, y) => (r > 0.985 ? -0.011 * (0.5 + 0.5 * Math.cos(reeds * angle)) * bump(y, -0.068, 0.068, 0.012) : 0),
    dirt: (r, y) => {
      if (Math.abs(y) < 0.045) return 0.25;
      const recess = 0.42 * bump(r, 0.79, 0.895, 0.045);
      const ring = 0.3 * (bump(r, 0.57, 0.615, 0.02) + bump(r, 0.635, 0.68, 0.02));
      return Math.max(0.1, recess, ring) * (r > 0.9 ? 0 : 1);
    },
  });
  return new Mesh(geometry, coin);
}

/** Dips the tip of a bullet in red lacquer: the full stop it was made from. Works on any shift along its axis. */
export function dipTip(geometry: BufferGeometry, base: Color) {
  geometry.computeBoundingBox();
  const end = geometry.boundingBox!.max.y;
  const position = geometry.getAttribute("position");
  const color = geometry.getAttribute("color");
  // Vertex colours are multiplied with the brass, so the brass is taken out of the red.
  const red = new Color("#d9241f");
  const dip = [red.r / base.r, red.g / base.g, red.b / base.b];
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > end - 1.02) color.setXYZ(i, dip[0], dip[1], dip[2]);
  }
  color.needsUpdate = true;
}
