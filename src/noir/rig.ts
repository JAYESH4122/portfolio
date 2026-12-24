import { Color, DirectionalLight, Group, PlaneGeometry, Mesh, PointLight, SpotLight, type PerspectiveCamera } from "three";
import type { V3 } from "./kit";
import type { Surfaces } from "./surfaces";

/** How one section is lit. Every section uses the same few lamps, so changing section changes numbers and compiles nothing. */
export type Light = {
  /** The pool: one soft lamp and what it points at. `wide` is its half angle in degrees. */
  pool: { from: V3; to: V3; wide: number; power: number; soft?: number };
  /** A second soft lamp without shadow, usually on the wall. */
  wash?: { from: V3; to: V3; wide: number; power: number };
  /** Thin light from behind, that draws the edges. */
  edge: { from: V3; power: number };
  /** The bullet's own small warm light. */
  ember?: { at: V3; power: number; reach?: number };
  /** How much metal sees of the studio. */
  room?: number;
};

export function createRig(surfaces: Surfaces, phone: boolean) {
  const group = new Group();
  const pool = new SpotLight("#fff3e4", 1, 0, 0.5, 1, 2);
  pool.castShadow = true;
  pool.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  pool.shadow.radius = 7;
  pool.shadow.blurSamples = phone ? 10 : 16;
  pool.shadow.bias = -0.0005;
  pool.shadow.normalBias = 0.01;
  const wash = new SpotLight("#fff1e2", 0, 0, 0.5, 1, 2);
  const edge = new DirectionalLight("#fff4e6", 1);
  const ember = new PointLight(new Color("#ffb066"), 0, 0, 2);
  // The set: one long wall and its floor, shared by everything that happens in front of it.
  const repeat = (plane: PlaneGeometry, w: number, h: number) => {
    const uv = plane.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    return plane;
  };
  const wall = new Mesh(repeat(new PlaneGeometry(60, 24), 60 / 3.4, 24 / 3.4), surfaces.wall);
  wall.position.y = 12;
  const floor = new Mesh(repeat(new PlaneGeometry(60, 30), 60 / 2.6, 30 / 2.6), surfaces.floor);
  floor.rotation.x = -Math.PI / 2;
  wall.receiveShadow = floor.receiveShadow = true;
  group.add(pool, pool.target, wash, wash.target, edge, edge.target, ember, wall, floor);

  return {
    group,
    wall,
    floor,
    /** `back`: how far behind the subject the wall stands. */
    set(light: Light, back: number, camera: PerspectiveCamera, standing: boolean) {
      const spot = (lamp: SpotLight, { from, to, wide, power }: { from: V3; to: V3; wide: number; power: number }) => {
        lamp.position.set(...from);
        lamp.target.position.set(...to);
        lamp.angle = (wide * Math.PI) / 180;
        lamp.intensity = power;
      };
      spot(pool, light.pool);
      pool.penumbra = light.pool.soft ?? 1;
      const far = pool.position.distanceTo(pool.target.position);
      pool.shadow.camera.near = far * 0.25;
      pool.shadow.camera.far = far * 2.6;
      if (light.wash) spot(wash, light.wash);
      wash.intensity = light.wash?.power ?? 0;
      edge.position.set(...light.edge.from);
      edge.intensity = light.edge.power;
      ember.position.set(...(light.ember?.at ?? [0, -50, 0]));
      ember.intensity = light.ember?.power ?? 0;
      ember.distance = light.ember?.reach ?? 0;
      floor.visible = standing;
      wall.position.y = standing ? 12 : 0;
      wall.position.z = -back;
      floor.position.z = 15 - back;
      wall.position.x = floor.position.x = Math.round(camera.position.x);
      group.updateMatrixWorld(true);
    },
    dispose() {
      [wall.geometry, floor.geometry, pool, wash, edge, ember].forEach((item) => item.dispose());
    },
  };
}
