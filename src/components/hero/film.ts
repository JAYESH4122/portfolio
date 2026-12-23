import { Vector3 } from "three";
import { SHOT_AT } from "./config";
import type { Layout } from "./layout";
import { PHOTO } from "./layout";
import { mix, ramp, release, track } from "./motion";
import { createFlightPath, type FlightPath } from "./path";
import { PENCIL_LENGTH } from "./pencil";

export const CAMERA_DISTANCE = 20;
export const PERSON_Z = 1.6;

const DIVE_TO = -4;
const FRAME_Z = DIVE_TO - CAMERA_DISTANCE;

/** Frame of the Work section, in CSS pixels from each edge. Also used by the HTML. */
export function frameInsets(width: number, height: number) {
  const phone = width < height;
  const side = width >= 1024 ? width * 0.038 : width >= 640 ? 32 : 20;
  return { side, top: phone ? 96 : Math.max(90, height * 0.15), bottom: phone ? 124 : Math.max(60, height * 0.08) };
}

/** Portrait screens: how far the tagline reaches up, in pixels, as set in HeroSection. */
function taglineTop(width: number, height: number) {
  if (width * 2 < height) return 95;
  return width >= 640 ? 82 : width < 360 ? 73 : width < 400 ? 55 : 60;
}

export interface Stage {
  path: FlightPath;
  pencilRadius: number;
  hole: Vector3;
  holeRadius: number;
  /** World height of the pencil's path across the chest, and of the chin above it. */
  pathY: number;
  chinY: number;
  pose(p: number, out: Pose): Pose;
}

export interface Pose {
  camera: Vector3;
  target: Vector3;
  /** Arc length of the tip, and turns about the pencil's own axis. */
  tip: number;
  roll: number;
  pencilLight: number;
  pencilVisible: boolean;
  /** Light on the set: overall level, and a pool that follows the pencil. */
  ambient: number;
  pool: number;
  poolAt: Vector3;
  dust: number;
  dustAlpha: number;
  ripple: number;
  hole: number;
  shards: number;
  lineFrom: number;
  lineTo: number;
  /** Room for idle drift: gone when everything holds its breath. */
  drift: number;
}

export const createPose = (): Pose => ({
  camera: new Vector3(),
  target: new Vector3(),
  tip: 0,
  roll: 0,
  pencilLight: 1,
  pencilVisible: true,
  ambient: 1,
  pool: 0,
  poolAt: new Vector3(),
  dust: 0,
  dustAlpha: 0,
  ripple: 0,
  hole: 0,
  shards: 0,
  lineFrom: 0,
  lineTo: 0,
  drift: 1,
});

export function createStage(layout: Layout, person: { x: number; y: number; unitsPerPixel: number }, size: { width: number; height: number }): Stage {
  const { stacked, viewHeight, cameraY } = layout;
  const aspect = size.width / size.height;
  const viewWidth = viewHeight * aspect;
  const photoY = (px: number) => person.y - (px - PHOTO.eyeY) * person.unitsPerPixel;

  const lastO = layout.letters[layout.letters.length - 1];
  const hole = new Vector3(lastO.x, lastO.y + lastO.size * (stacked ? 0.27 : 0.5), 0);
  const holeRadius = lastO.size * 0.125;

  const unit = viewHeight / size.height;
  const length = stacked ? 3.2 : 4.6;
  const pencilRadius = length / PENCIL_LENGTH;
  const pathY = photoY(stacked ? 552 : 655);
  const chest = new Vector3(person.x + (stacked ? 135 * person.unitsPerPixel : 0), pathY, stacked ? 2.9 : 3.3);
  // Hanging at the left, its tail out of frame, clear of the letters and text.
  const restZ = stacked ? 3.3 : 4.6;
  const near = (CAMERA_DISTANCE - restZ) / CAMERA_DISTANCE;
  // Lifted off the tagline where the screen is short, but never so far that the
  // pencil would fly down across the face.
  const tagline = taglineTop(size.width, size.height) + 26;
  const lift = tagline * unit - viewHeight / 2 + cameraY - ((pathY - cameraY) / near + cameraY);
  const restY = pathY + Math.min(Math.max(lift, 0), size.width >= 640 ? 0.66 : size.width < 360 ? 0.2 : 0.42) * near;
  const rest = stacked
    ? new Vector3(-0.12 * near, restY, restZ)
    : new Vector3(-viewWidth * 0.5 * near + 3.05, (lastO.y - 0.50 - cameraY) * near + cameraY, restZ);

  const inset = frameInsets(size.width, size.height);
  const left = hole.x - viewWidth / 2 + inset.side * unit;
  const right = hole.x + viewWidth / 2 - inset.side * unit;
  const top = hole.y + viewHeight / 2 - inset.top * unit;
  const bottom = hole.y - viewHeight / 2 + inset.bottom * unit;
  const path = createFlightPath({
    runUp: length * 1.6,
    rest,
    chest,
    hole,
    frame: [
      new Vector3(right, top, FRAME_Z),
      new Vector3(right, bottom, FRAME_Z),
      new Vector3(left, bottom, FRAME_Z),
      new Vector3(left, top, FRAME_Z),
    ],
  });

  const k = length / 4.6;
  const { at } = path;
  const tipTrack = track([
    [0.15, at.rest],
    [0.285, at.rest - 0.5 * k],
    [SHOT_AT - 0.003, at.rest - 0.52 * k],
    [0.378, at.chest - 0.75 * k],
    [0.43, at.chest + 0.1 * k],
    [0.6, at.chest + 2.5 * k],
    [0.655, mix(at.chest + 2.5 * k, at.hole, 0.34)],
    [0.7, at.hole + 0.1 * k],
    [0.745, at.hole + length * 1.05],
    [0.8, at.hole + length * 2.4],
  ]);
  // In turns. Winds up, holds, is let go, then rolls slowly past.
  const rollTrack = track([
    [0.15, 0],
    [0.29, 1.15],
    [SHOT_AT - 0.003, 1.22],
    [0.385, 3.6],
    [0.6, 4.5],
    [0.7, 6.2],
    [0.8, 7],
  ]);
  const ambientTrack = track([
    [0.13, 1],
    [0.29, 0.44],
    [0.36, 0.4],
    [0.46, 0.34],
    [0.64, 0.17],
    [0.78, 0.15],
    [0.9, 0],
  ]);
  const poolTrack = track([
    [0.13, 0],
    [0.29, 0.34],
    [0.345, 0.34],
    [0.4, 0.6],
    [0.7, 0.72],
    [0.79, 0.62],
    [0.9, 0],
  ]);

  // Aim at this point of the photo, but keep the top of the hat in frame.
  const aim = (px: number, z: number) => {
    const halfView = ((viewHeight / 2) * (z - PERSON_Z)) / CAMERA_DISTANCE;
    return stacked ? Math.max(photoY(px), photoY(PHOTO.top) - halfView) : photoY(px);
  };
  const keys = {
    push: { x: mix(rest.x, person.x, stacked ? 0.55 : 0.4), y: aim(stacked ? 520 : 485, 15), z: stacked ? 15 : 14.6 },
    follow: { y: aim(stacked ? 560 : 445, 14), z: stacked ? 14 : 12.8 },
    impact: { x: hole.x + (stacked ? 0.12 : -1.5), y: hole.y - 0.12, z: stacked ? 10.5 : 9.2 },
  };
  const follow = new Vector3();

  function pose(p: number, out: Pose): Pose {
    out.tip = tipTrack(p);
    out.roll = rollTrack(p);

    // ── Camera: each move starts late, overlaps the next, and settles ───────
    const { camera, target } = out;
    camera.set(0, cameraY, CAMERA_DISTANCE);
    target.set(0, cameraY, 0);

    const push = ramp(p, 0.13, 0.312);
    camera.x = mix(camera.x, keys.push.x, push);
    camera.y = mix(camera.y, keys.push.y, push);
    camera.z = mix(camera.z, keys.push.z, push);
    target.x = mix(target.x, keys.push.x, push);
    target.y = mix(target.y, keys.push.y, push);

    // Travels beside the pencil, a little behind it.
    const chase = ramp(p, 0.342, 0.45);
    if (chase > 0) {
      path.point(tipTrack(p - 0.014), follow);
      const fx = follow.x - (stacked ? 0.35 : 1.15 * k);
      camera.x = mix(camera.x, fx, chase);
      camera.y = mix(camera.y, keys.follow.y, chase);
      camera.z = mix(camera.z, keys.follow.z, chase);
      target.x = mix(target.x, fx + 0.25 * k, chase);
      target.y = mix(target.y, keys.follow.y - 0.08, chase);
    }

    const toImpact = ramp(p, 0.605, 0.735);
    camera.x = mix(camera.x, keys.impact.x, toImpact);
    camera.y = mix(camera.y, keys.impact.y, toImpact);
    camera.z = mix(camera.z, keys.impact.z, toImpact);
    target.x = mix(target.x, hole.x + (stacked ? 0.12 : -0.35), toImpact);
    target.y = mix(target.y, hole.y, toImpact);

    const line = ramp(p, 0.755, 0.87);
    camera.x = mix(camera.x, hole.x, line);
    camera.y = mix(camera.y, hole.y, line);
    target.x = mix(target.x, hole.x, line);
    target.y = mix(target.y, hole.y, line);
    camera.z = mix(camera.z, DIVE_TO, ramp(p, 0.775, 0.965));
    target.z = camera.z - CAMERA_DISTANCE;

    // ── Light ───────────────────────────────────────────────────────────────
    out.ambient = ambientTrack(p);
    out.pool = poolTrack(p);
    path.point(Math.min(tipTrack(p - 0.008), at.hole), out.poolAt);
    out.pencilLight = mix(1, 0, ramp(p, 0.735, 0.8));
    out.pencilVisible = p < 0.8;

    // ── Effects ─────────────────────────────────────────────────────────────
    out.dust = ramp(p, 0.4, 0.83, (t) => t);
    out.dustAlpha = ramp(p, 0.4, 0.44) * (1 - ramp(p, 0.7, 0.84));
    out.ripple = ramp(p, 0.36, 0.42) * (1 - ramp(p, 0.62, 0.7));
    out.hole = ramp(p, 0.694, 0.712, release);
    out.shards = ramp(p, 0.696, 0.9, release);

    // ── The red line: trails the pencil through the O, then draws the frame ─
    const tail = out.tip - length * 0.97;
    const drawn = mix(at.hole + length * 1.4, at.frame, ramp(p, 0.79, 0.9));
    out.lineFrom = mix(at.hole - 2.6 * k, at.frame + 0.01 * viewHeight, ramp(p, 0.875, 0.95));
    out.lineTo = p < 0.79 ? tail : mix(drawn, at.end, ramp(p, 0.885, 0.99));
    if (p < 0.6) out.lineTo = out.lineFrom;

    out.drift = p < 0.3 ? 1 - ramp(p, 0.22, 0.3) : ramp(p, 0.4, 0.5) * 0.4 * (1 - ramp(p, 0.7, 0.8));
    return out;
  }

  return { path, pencilRadius, hole, holeRadius, pathY, chinY: photoY(375), pose };
}
