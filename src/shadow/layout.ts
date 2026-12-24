import { Vector2, Vector3 } from "three";
import type { Aim } from "./pieces";

/** The room is measured on the wall: the picture shows `width` x `height` of it, whatever the screen. */
export type Layout = Aim & {
  camera: { eye: [x: number, y: number]; look: [x: number, y: number]; width: number; height: number };
  pieces: "desktop" | "phone";
  /** The way the lamp swings, seen from above (x, z). Across its own light: along it, the shadow would hardly break. */
  way: [number, number];
  /** The light ends at this height, because text stands below it. */
  flag?: number;
};

export const FOV = 30;

/**
 * Text on the left, pieces in the middle, shadow on the right. The lamp hangs on the left,
 * the camera stands in front: that is what keeps the two at least 35 degrees apart.
 */
const desktop = {
  project: {
    lamp: new Vector3(-2.95, 1.6, 3.15), at: new Vector2(2.6, -0.3), scale: 3.5, range: [0.32, 0.72], clear: 0.95,
    camera: { eye: [0.9, 0.1], look: [0.05, 0], width: 10.4, height: 5.9 }, pieces: "desktop", way: [0.49, 0.87],
  },
  name: {
    lamp: new Vector3(-2.3, 1.75, 3.0), at: new Vector2(0.95, -1.05), scale: 1.3, range: [0.3, 0.72], clear: 0.9,
    camera: { eye: [0.7, 0.15], look: [0, 0], width: 10.4, height: 5.9 }, pieces: "desktop", way: [0.49, 0.87],
  },
} satisfies Record<string, Layout>;

/** Lamp on top, pieces below it, then the shadow, then the text. */
const phone = {
  project: {
    lamp: new Vector3(-0.95, 2.85, 2.2), at: new Vector2(0.08, 0.1), scale: 2.6, range: [0.34, 0.74], clear: 0.8, flag: -1.75,
    camera: { eye: [0.35, 0.2], look: [0, 0], width: 3.75, height: 8.1 }, pieces: "phone", way: [0.98, 0.2],
  },
  name: {
    lamp: new Vector3(-0.85, 2.7, 2.3), at: new Vector2(0, -0.75), scale: 0.68, range: [0.3, 0.74], clear: 0.9,
    camera: { eye: [0.3, 0.2], look: [0, 0], width: 3.75, height: 8.1 }, pieces: "phone", way: [0.98, 0.2],
  },
} satisfies Record<string, Layout>;

export type StopKind = keyof typeof desktop;
export const layoutFor = (kind: StopKind, aspect: number): Layout => (aspect < 0.85 ? phone : desktop)[kind] as Layout;
