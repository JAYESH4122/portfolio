import { curve } from "./motion";

export type PathLayout = {
  phone: boolean;
  /** Centre of the last O of PORTFOLIO, on the page. */
  anchor: [number, number];
  /** Letter size compared with the one the numbers below were set for. */
  unit: number;
  /** Camera distance at rest. */
  distance: number;
  /** Width / height of the canvas. */
  aspect: number;
};

/** Everything flies along this line: height and depth in path units. */
export const LINE = { y: -28, z: 38 };
const ANCHOR = [-45.5, -69.1];

/**
 * Camera and bullet, as [time, eye x y z, look x y z, roll]. Path units are the
 * page pixels of a 1440 x 900 window, measured from the last O, so the camera
 * keeps its place among the letters on every screen.
 */
const DESKTOP = [
  [0.2, -190, 10, 840, -190, -4, 0, 0],
  [0.29, 300, 24, 640, 22, -26, 10, 0],
  [0.366, 294, 22, 622, 22, -26, 10, 0],
  [0.405, 230, 18, 430, 14, -30, 14, 0],
  [0.455, 66, 22, 236, -120, -40, 22, 0],
  [0.5, -46, 14, 142, -250, -44, 26, 0],
  [0.555, -108, 30, 216, -322, -44, 24, 0],
  [0.625, -285, 20, 160, -480, -46, 20, 0],
  [0.67, -430, 18, 250, -556, -46, 14, 0],
  [0.71, -548, 14, 330, -586, -48, 4, 0],
  [0.77, -556, 2, 380, -588, -56, 0, 0],
  [0.86, -452, -6, 680, -468, -18, 0, 0],
  [0.94, -330, 4, 740, -340, -6, 0, 0],
  [1.02, -310, 10, 760, -320, 0, 0, 0],
];
const PHONE = [
  [0.2, -110, -30, 1560, -120, -24, 0, -0.12],
  [0.29, 39, 6, 1484, -37, 14, 0, -0.5],
  [0.366, 38, 5, 1440, -37, 12, 0, -0.5],
  [0.405, 60, 12, 860, -20, -10, 8, -0.46],
  [0.455, 40, 30, 420, -90, -38, 14, -0.42],
  [0.5, -36, 34, 290, -164, -40, 16, -0.38],
  [0.555, -110, 44, 430, -262, -40, 20, -0.34],
  [0.625, -286, 32, 310, -414, -42, 14, -0.3],
  [0.685, -430, 16, 440, -556, -46, 8, -0.26],
  [0.735, -551, -27, 742, -625, -56, 0, -0.2],
  [0.79, -560, -40, 860, -626, -62, 0, -0.13],
  [0.88, -490, 130, 1360, -500, 130, 0, 0],
  [1.02, -380, 140, 1400, -385, 140, 0, 0],
];
/** Where the muzzle stops, closer to the letters on a narrow screen. */
const MUZZLE = { desktop: 178, phone: 122 };
/** [time, x] of the bullet once it has left the barrel. */
const FLIGHT = [
  [0.41, 40],
  [0.46, -60],
  [0.55, -240],
  [0.66, -478],
  [0.715, -572],
  [0.76, -640],
  [0.8, -690],
];

export function createFlightPath({ phone, anchor, unit, distance, aspect }: PathLayout) {
  // A window narrower than the design steps back a little, so the letters keep their share of it.
  const back = phone ? 1 : Math.min(1.45, Math.max(1, 1.6 / aspect));
  const x = (v: number) => anchor[0] + (v - ANCHOR[0]) * unit;
  const y = (v: number) => anchor[1] + (v - ANCHOR[1]) * unit;
  const page = distance / 1500;
  const rest = [0, 0, distance, 0, 0, 0, 0];
  const pass = (phone ? [2, 96, 1080, 0, 78, 0, 0] : [-10, 62, 1190, -30, 58, 0, 0]).map((v) => v * page);
  const camera = curve([
    [0, ...rest],
    [0.03, ...rest],
    [0.14, ...pass],
    ...(phone ? PHONE : DESKTOP).map(([t, ex, ey, ez, lx, ly, lz, roll]) => [
      t,
      x(lx) + (ex - lx) * unit * back,
      y(ly) + (ey - ly) * unit * back,
      (lz + (ez - lz) * back) * unit,
      x(lx),
      y(ly),
      lz * unit,
      roll,
    ]),
  ]);
  const muzzle = phone ? MUZZLE.phone : MUZZLE.desktop;
  const flight = curve([[0.366, muzzle - 2], [0.38, muzzle * 0.7], ...FLIGHT]);
  /** How far in front of the letters the photo stands: it passes the camera and is gone. */
  const stand = curve([[0.03, 0], [0.14, 300 * page], [0.2, 790 * page]]);
  return {
    x,
    y,
    muzzle: x(muzzle),
    camera,
    stand: (t: number) => stand(t)[0],
    bullet: (t: number) => x(flight(t)[0]),
  };
}
