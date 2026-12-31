import { CircleGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, Scene, ShadowMaterial, type BufferGeometry, type Material, type Texture } from "three";
import type { PagePath } from "@/story/page-path";
import { CARD, createTrail, LEAN } from "./card";
import { random, ramp } from "./motion";
import { createKeyLight, KEY } from "./studio";

/** Over this many pixels it lets go of the page, spins down and grows into the calling card. */
const LANDING = 380;
/** How far the light's shadow map reaches around the card, in pixels, before it grows. */
const REACH = 170;

/**
 * The card beside the text. While it draws a line it stands on one long edge, on the paper; in
 * between it jumps and turns over, with its shadow. page-path.ts says where.
 */
export function createPageFlight(body: { geometry: BufferGeometry; material: Material | Material[] }, environment: Texture, tall: { value: number }) {
  const scene = new Scene();
  scene.environment = environment;
  const light = createKeyLight(600, REACH);
  light.shadow.mapSize.set(512, 512);
  light.shadow.radius = 5;
  const paper = new Mesh(new CircleGeometry(1, 64), new ShadowMaterial({ color: "#111111", opacity: 0.2 }));
  paper.receiveShadow = true;
  paper.rotation.z = Math.atan2(KEY.y, KEY.x);
  const mesh = new Mesh(body.geometry, body.material);
  mesh.castShadow = true;
  const flyer = new Group().add(mesh);
  const trail = createTrail(body);

  // Its red side is drawn at the shape it has at that moment.
  [mesh, ...trail.meshes].forEach((part) => {
    const whole = tall.value;
    part.onBeforeRender = () => void (tall.value = (CARD.tall * part.scale.y) / (CARD.wide * part.scale.x));
    part.onAfterRender = () => void (tall.value = whole);
  });

  // The little rounds of paper the holes leave behind.
  const rand = random(7);
  const chip = new CircleGeometry(1, 20);
  const chipPaint = new MeshBasicMaterial({ color: "#d8d1c3", side: 2, toneMapped: false });
  const chips: Mesh[] = [];
  const spread: [number, number, number][] = [];
  const scraps = new Group();
  scene.add(light, light.target, paper, flyer, trail.group, scraps);

  return {
    scene,
    /** `toScreen` turns page positions into scene positions, `length` is the card's size in pixels, `speed` how far it comes in a second. */
    update(path: PagePath, distance: number, speed: number, length: number, toScreen: (x: number, y: number) => [number, number], cameraDistance: number) {
      const { route } = path;
      const unit = length / 3.1;
      const lifted = (x: number, y: number, z: number): [number, number, number] => {
        const [sx, sy] = toScreen(x, y);
        const k = (cameraDistance - z) / cameraDistance;
        return [sx * k, sy * k, z];
      };
      const put = (d: number, outer: Group, inner: Mesh) => {
        const land = ramp(d, route.length - LANDING, route.length - 4);
        const [x, y] = route.at(d);
        const [ax, ay] = route.at(d - length * 0.35);
        const [bx, by] = route.at(d + length * 0.35);
        const heading = d < 1 ? -Math.PI / 2 : Math.atan2(ay - by, bx - ax);
        const { roll, lift } = path.turned(d);
        // Its lower edge just touches the paper, unless it jumps.
        const down = (CARD.wide / 2) * Math.sin(LEAN) * unit + 1.5;
        const z = MathUtils.lerp(down, 4, land) + length * (0.75 * lift + 0.9 * Math.sin(Math.PI * land));
        outer.position.set(...lifted(x, y, z));
        // It comes to rest face up, as the calling card: its size, its tilt.
        inner.rotation.set(LEAN * (1 - land) + roll, 0, -Math.PI / 2);
        outer.rotation.set(0, 0, heading * (1 - land) + (Math.PI / 2 - 4 * Math.PI - MathUtils.degToRad(path.rest.tilt)) * land);
        const [wide, tall] = [path.rest.size / (unit * CARD.wide), path.rest.size / (unit * CARD.tall)];
        const grown = ramp(land, 0.35, 1);
        outer.scale.setScalar(unit);
        inner.scale.set(MathUtils.lerp(1, wide, grown), MathUtils.lerp(1, tall, grown), 1);
      };
      put(distance, flyer, mesh);
      const done = distance >= route.length - 0.5;
      flyer.visible = !done;
      const gap = MathUtils.clamp(speed * 0.02, -0.34 * length, 0.34 * length);
      trail.update(done ? 0 : Math.abs(gap) / (0.2 * length), (i, copy, inner) => put(MathUtils.clamp(distance - i * gap, 0, route.length), copy, inner));

      while (chips.length < path.holes.length) {
        const part = new Mesh(chip, chipPaint);
        part.castShadow = true;
        chips.push(part);
        spread.push([rand(), rand(), rand()]);
        scraps.add(part);
      }
      chips.forEach((part, i) => {
        const hole = path.holes[i];
        const q = hole ? (distance + length / 2 - hole.distance) / 420 : -1;
        part.visible = q > 0 && q < 1;
        if (!part.visible) return;
        const [a, b, c] = spread[i];
        const [hx, hy] = route.at(hole.distance);
        const [ex, ey] = route.at(hole.distance + 10);
        const [ux, uy] = [(ex - hx) / 10, (ey - hy) / 10];
        part.position.set(...lifted(hx + ux * q * (70 + 60 * a), hy + uy * q * 60 - q * (30 + 40 * b) + q * q * 190, 8 + 50 * q * c));
        part.rotation.set(q * 9 * (a + 0.4), q * 7 * (b + 0.4), 0);
        part.scale.setScalar(length * 0.065 * (1 - ramp(q, 0.7, 1)) + 0.001);
      });

      const lens = light.shadow.camera;
      const reach = distance > route.length - LANDING ? Math.max(REACH, 0.75 * path.rest.size + 0.6 * length) : REACH;
      if (lens.right !== reach) {
        lens.left = lens.bottom = -reach;
        lens.right = lens.top = reach;
        lens.updateProjectionMatrix();
      }
      light.target.position.set(flyer.position.x, flyer.position.y, 0);
      // Only as much paper as the light reaches, drawn out the way it falls: past that the edge of its shadow map would show.
      paper.position.copy(light.target.position);
      paper.scale.set((0.94 * reach) / KEY.z, 0.94 * reach, 1);
      light.position.copy(KEY).multiplyScalar(600).add(light.target.position);
    },
    dispose() {
      [paper.geometry, paper.material, trail, chip, chipPaint, light].forEach((item) => item.dispose());
    },
  };
}
