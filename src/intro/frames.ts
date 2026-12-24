import snap from "../../public/images/snap/hands.json";
import aim from "../../public/images/turn-silhouette/aim/hands.json";
import point from "../../public/images/turn-silhouette/point/hands.json";

/**
 * The frame set. Every picture covers the same area, given in pixels of
 * portrait-cutout.png, so frame 1 lies exactly on the photo. Right of it, at half
 * size, is a mask: white where the figure is in front of the pistol.
 */
export const AREA = { left: -300, right: 760, top: -50, bottom: 1200 };
export const PHOTO = { width: 701, height: 1050 };
/** Photo pixels per millimetre: how big the pistol is next to the figure. */
export const PX_PER_MM = 1.06;

/** Grey stand-ins until the photos of the turn exist. `hands` = palm (or fingertip) x, y and the barrel's angle in degrees, per frame. */
export const TURN_FRAMES = {
  shot: { folder: "/images/turn-silhouette/aim", hands: aim },
  clean: { folder: "/images/turn-silhouette/point", hands: point },
};

/** The photos of the snap. `hands` = where the fingers meet, the start of the ripple; nothing is ever placed there. */
export const SNAP_FRAMES = { folder: "/images/snap", hands: snap };

/** Loads the frames in the background: a coarse set first, then the ones in between. */
export function loadFrames({ folder, hands: all }: { folder: string; hands: number[][] }, phone: boolean) {
  const step = phone ? 2 : 1;
  const hands = all.filter((_, i) => (all.length - 1 - i) % step === 0);
  const last = hands.length - 1;
  const images: (ImageBitmap | undefined)[] = new Array(hands.length);
  const stop = new AbortController();

  const load = async (i: number, priority: RequestPriority) => {
    const response = await fetch(`${folder}/${phone ? "phone" : "desktop"}/${String(i + 1).padStart(2, "0")}.webp`, { signal: stop.signal, priority });
    if (!response.ok) throw new Error(`Turn frame ${i + 1} is missing.`);
    images[i] = await createImageBitmap(await response.blob(), { imageOrientation: "flipY", premultiplyAlpha: "premultiply" });
    if (stop.signal.aborted) images[i]?.close();
  };
  const order = hands.map((_, i) => i);
  const coarse = order.filter((i) => i % 4 === 0 || i === last);
  const state = { ready: false, failed: false };
  Promise.all(coarse.map((i) => load(i, "auto")))
    .then(() => {
      state.ready = true;
      return Promise.allSettled(order.filter((i) => !coarse.includes(i)).map((i) => load(i, "low")));
    })
    .catch((error) => {
      state.failed = true;
      if (!stop.signal.aborted) console.info("The turn could not be loaded, keeping the approved opening.", error);
    });

  return {
    last,
    images,
    /** Enough frames are here to play the whole turn. */
    get ready() {
      return state.ready;
    },
    /** They will not come. */
    get failed() {
      return state.failed;
    },
    /** The nearest loaded frame at or before / at or after `i`. */
    below: (i: number) => { while (i > 0 && !images[i]) i--; return i; },
    above: (i: number) => { while (i < last && !images[i]) i++; return i; },
    /** Hand position and angle at a frame number that may lie between two frames. */
    hand(from: number, to: number, mix: number) {
      return hands[from].map((value, k) => value + (hands[to][k] - value) * mix) as [number, number, number];
    },
    dispose() {
      stop.abort();
      images.forEach((image) => image?.close());
    },
  };
}

export type Frames = ReturnType<typeof loadFrames>;
