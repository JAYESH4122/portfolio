/** What every picture shows, in pixels of portrait-cutout.png, so the first one lies exactly on the photo. Made by scripts/photos. */
export const AREA = { left: -140, right: 716, top: -50, bottom: 1060 };
export const PHOTO = { width: 701, height: 1050 };
/** Where his fingers meet in the snap: the ripple starts here. Nothing is ever placed there. */
export const FINGERS = { x: 30, y: 241 };

const COUNT = { desktop: 28, phone: 16 };

/** Loads the photos in the background: every third first, then the ones in between. */
export function loadFrames(phone: boolean) {
  const folder = phone ? "phone" : "desktop";
  const last = COUNT[folder] - 1;
  const images: (ImageBitmap | undefined)[] = new Array(last + 1);
  const stop = new AbortController();

  const load = async (i: number, priority: RequestPriority) => {
    const response = await fetch(`/images/snap/${folder}/${String(i + 1).padStart(2, "0")}.webp`, { signal: stop.signal, priority });
    if (!response.ok) throw new Error(`Photo ${i + 1} is missing.`);
    const image = await createImageBitmap(await response.blob(), { imageOrientation: "flipY", premultiplyAlpha: "premultiply" });
    if (stop.signal.aborted) image.close();
    else images[i] = image;
  };
  const order = Array.from(images, (_, i) => i);
  const coarse = order.filter((i) => i % 3 === 0 || i === last);
  Promise.all(coarse.map((i) => load(i, "auto")))
    .then(() => Promise.allSettled(order.filter((i) => !coarse.includes(i)).map((i) => load(i, "low"))))
    .catch((error) => {
      if (!stop.signal.aborted) console.info("The photos of the snap could not be loaded; the portrait stays as it is.", error);
    });

  return {
    /** The loaded photo at or before number `n` (from 1), or nothing yet. */
    at(n: number) {
      for (let i = Math.min(n - 1, last); i >= 0; i--) if (images[i]) return images[i];
    },
    dispose() {
      stop.abort();
      images.forEach((image) => image?.close());
    },
  };
}

export type Frames = ReturnType<typeof loadFrames>;
