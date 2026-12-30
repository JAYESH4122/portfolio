import { LinearFilter, NoColorSpace, Texture, type WebGLRenderer } from "three";

export const PHOTO = { width: 701, height: 1050 };
export type Area = { left: number; right: number; top: number; bottom: number };
/** First and last photo of a part, counted from 1. */
type Part = readonly [number, number];

/**
 * The photos, made by scripts/photos. On wide screens he turns to his name and
 * snaps; on phones he faces the visitor. A visitor only ever loads one set.
 * `area` = what every picture shows, in pixels of portrait-cutout.png, so the first
 * one lies exactly on the photo of the page. `fingers` = where the ripple starts;
 * nothing is ever placed there.
 */
export const SETS = {
  desktop: {
    count: 47,
    area: { left: -140, right: 716, top: -50, bottom: 1060 } as Area,
    fingers: { x: 30, y: 241 },
    turn: [1, 21] as Part | null,
    raise: [22, 35] as Part,
    wind: [36, 39] as Part | null,
    snap: [40, 47] as Part,
  },
  phone: {
    count: 36,
    area: { left: -124, right: 716, top: -24, bottom: 974 } as Area,
    fingers: { x: -30, y: 212 },
    turn: null as Part | null,
    raise: [1, 27] as Part,
    wind: null as Part | null,
    snap: [28, 36] as Part,
  },
};
export type PhotoSet = (typeof SETS)["desktop"];

/** Loads the photos in the background, every third first, and hands them to the graphics card before they are needed. */
export function loadFrames(name: keyof typeof SETS) {
  const set: PhotoSet = SETS[name];
  const textures: (Texture | undefined)[] = new Array(set.count);
  const waiting: [index: number, image: ImageBitmap][] = [];
  const stop = new AbortController();
  let uploaded = 0;
  /** Nothing more will come, whether it all arrived or not. */
  let over = false;

  const load = async (i: number, priority: RequestPriority) => {
    const response = await fetch(`/images/snap/${name}/${String(i + 1).padStart(2, "0")}.webp`, { signal: stop.signal, priority });
    if (!response.ok) throw new Error(`Photo ${i + 1} is missing.`);
    const image = await createImageBitmap(await response.blob(), { imageOrientation: "flipY", premultiplyAlpha: "premultiply" });
    if (stop.signal.aborted) image.close();
    else waiting.push([i, image]);
  };
  const order = Array.from(textures, (_, i) => i);
  const coarse = order.filter((i) => i % 3 === 0 || i === set.count - 1);
  Promise.all(coarse.map((i) => load(i, "auto")))
    .then(() => Promise.allSettled(order.filter((i) => !coarse.includes(i)).map((i) => load(i, "low"))))
    .catch((error) => {
      if (!stop.signal.aborted) console.info("The photos of the snap could not be loaded; the portrait stays as it is.", error);
    })
    .finally(() => (over = true));

  return {
    set,
    /** Puts one waiting photo on the graphics card: one per frame, so no frame gets long. */
    upload(renderer: WebGLRenderer) {
      const next = waiting.shift();
      if (!next) return false;
      const [i, image] = next;
      const texture = new Texture(image);
      texture.colorSpace = NoColorSpace;
      texture.flipY = false;
      texture.generateMipmaps = false;
      texture.minFilter = LinearFilter;
      texture.needsUpdate = true;
      renderer.initTexture(texture);
      image.close();
      textures[i] = texture;
      uploaded++;
      return true;
    },
    /** How many of the photos are on the graphics card, 0 to 1. */
    ready() {
      return over && !waiting.length ? 1 : uploaded / (set.count + 1);
    },
    /** The photo at or before number `n` (from 1) that is ready, or nothing yet. */
    at(n: number) {
      for (let i = Math.min(n, set.count) - 1; i >= 0; i--) if (textures[i]) return textures[i];
    },
    dispose() {
      stop.abort();
      waiting.forEach(([, image]) => image.close());
      textures.forEach((texture) => texture?.dispose());
    },
  };
}

export type Frames = ReturnType<typeof loadFrames>;
