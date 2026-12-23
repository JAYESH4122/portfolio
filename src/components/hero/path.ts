import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { heavy } from "./motion";

/**
 * The one line everything follows: the pencil flies along it, and the red line
 * is drawn on it. Past me, through the final O, into the dark, then round the
 * frame of the Work section.
 */
export interface FlightPath {
  /** Arc length at which the tip reaches each place. */
  at: { rest: number; chest: number; hole: number; frame: number; end: number };
  point(s: number, out: Vector3): Vector3;
  direction(s: number, out: Vector3): Vector3;
  /** Places the rigid pencil: on the curve until it enters the O, then dead straight. */
  place(s: number, length: number, position: Vector3, direction: Vector3): void;
  /** Strip that the line shader widens to a constant width on screen. */
  geometry: BufferGeometry;
}

export interface PathPlaces {
  rest: Vector3;
  chest: Vector3;
  hole: Vector3;
  /** Corners of the frame, in drawing order, starting top right. */
  frame: Vector3[];
  /** Length of straight run-up kept behind the resting place. */
  runUp: number;
}

function hermite(a: Vector3, ta: Vector3, b: Vector3, tb: Vector3, steps: number): Vector3[] {
  return Array.from({ length: steps }, (_, i) => {
    const t = i / steps;
    const t2 = t * t;
    const t3 = t2 * t;
    return new Vector3()
      .addScaledVector(a, 2 * t3 - 3 * t2 + 1)
      .addScaledVector(ta, t3 - 2 * t2 + t)
      .addScaledVector(b, -2 * t3 + 3 * t2)
      .addScaledVector(tb, t3 - t2);
  });
}

export function createFlightPath({ rest, chest, hole, frame, runUp }: PathPlaces): FlightPath {
  const toChest = chest.clone().sub(rest);
  const toHole = hole.clone().sub(chest);
  const toFrame = frame[0].clone().sub(hole);

  // Heading at each place, scaled to the distance of the leg it belongs to.
  const restDir = toChest.clone().normalize();
  restDir.y *= 0.1; // hangs almost level
  restDir.normalize();
  const chestDir = toChest.clone().normalize().add(toHole.clone().normalize()).normalize();
  // Turns into the wall as it arrives, so it enters the O instead of grazing it.
  const holeDir = new Vector3(toHole.x, toHole.y, 0).normalize().multiplyScalar(0.6).setZ(-0.8);
  const leg = (dir: Vector3, along: Vector3, k = 1) => dir.clone().multiplyScalar(along.length() * k);

  // Run-up behind the resting place, so the pencil can be drawn back.
  const back = rest.clone().addScaledVector(restDir, -runUp);
  const points = [
    ...hermite(back, restDir.clone().multiplyScalar(runUp), rest, restDir.clone().multiplyScalar(runUp), 16),
    ...hermite(rest, leg(restDir, toChest), chest, leg(chestDir, toChest), 48),
    ...hermite(chest, leg(chestDir, toHole), hole, leg(holeDir, toHole), 64),
    // Straight from the O to the far corner. Any bend here would double back on screen.
    ...hermite(hole, toFrame, frame[0], toFrame, 96),
  ];
  // Extra points hugging each corner keep the mitres short and square.
  points.push(points[points.length - 1].clone().lerp(frame[0], 0.99));
  const [restIndex, chestIndex, holeIndex, frameIndex] = [16, 64, 128, 225];
  frame.forEach((corner, i) => {
    const next = frame[(i + 1) % frame.length];
    for (const t of [0, 0.002, 0.25, 0.5, 0.75, 0.998]) points.push(corner.clone().lerp(next, t));
  });
  // Close the frame, and run on a little so the corner is a true corner.
  points.push(frame[0].clone(), frame[0].clone().lerp(frame[1], 0.03));

  const length: number[] = [0];
  for (let i = 1; i < points.length; i++) length.push(length[i - 1] + points[i].distanceTo(points[i - 1]));

  const locate = (s: number) => {
    let lo = 0;
    let hi = length.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (length[mid] <= s) lo = mid;
      else hi = mid;
    }
    return { i: lo, t: (s - length[lo]) / (length[lo + 1] - length[lo] || 1) };
  };
  const point = (s: number, out: Vector3) => {
    const { i, t } = locate(s);
    return out.lerpVectors(points[i], points[i + 1], t);
  };
  const ahead = new Vector3();
  const direction = (s: number, out: Vector3) => {
    point(Math.min(s + 0.15, length[length.length - 1]), ahead);
    point(Math.max(s - 0.15, 0), out);
    return out.subVectors(ahead, out).normalize();
  };

  const place: FlightPath["place"] = (s, body, position, heading) => {
    const past = s - length[holeIndex];
    if (past >= 0) {
      heading.copy(holeDir);
      position.copy(hole).addScaledVector(holeDir, past);
      return;
    }
    // The body follows its tip, less so the closer it gets.
    const settle = heavy(Math.min(1, -past / (body * 0.9)));
    point(s, position);
    direction(s - body * 0.3 * settle, heading).lerp(holeDir, (1 - settle) ** 2).normalize();
  };

  const geometry = new BufferGeometry();
  const n = points.length;
  const position = new Float32Array(n * 6);
  const tangent = new Float32Array(n * 6);
  const info = new Float32Array(n * 6); // side, mitre, arc length
  const index: number[] = [];
  const before = new Vector3();
  const after = new Vector3();
  for (let i = 0; i < n; i++) {
    before.subVectors(points[Math.max(i, 1)], points[Math.max(i - 1, 0)]).normalize();
    after.subVectors(points[Math.min(i + 1, n - 1)], points[Math.min(i, n - 2)]).normalize();
    const mitre = 1 / Math.max(0.5, Math.sqrt((1 + before.dot(after)) / 2));
    before.add(after).normalize();
    for (let side = 0; side < 2; side++) {
      const o = (i * 2 + side) * 3;
      points[i].toArray(position, o);
      before.toArray(tangent, o);
      info.set([side * 2 - 1, mitre, length[i]], o);
    }
    if (i < n - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("along", new BufferAttribute(tangent, 3));
  geometry.setAttribute("info", new BufferAttribute(info, 3));
  geometry.setIndex(index);

  return {
    at: {
      rest: length[restIndex],
      chest: length[chestIndex],
      hole: length[holeIndex],
      frame: length[frameIndex],
      end: length[n - 1],
    },
    point,
    direction,
    place,
    geometry,
  };
}
