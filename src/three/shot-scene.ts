import {
  CanvasTexture,
  CircleGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  Scene,
  ShadowMaterial,
  type WebGLRenderer,
} from "three";
import type { StoryMode } from "@/config/site";
import type { StoryState } from "@/story/hero-story";
import { WALL } from "@/story/hero-story";
import { createPaperGrid, createSmoke } from "./air";
import { createBullet, createCasing, createCoin, loadBrass } from "./brass";
import { createPistol } from "./pistol";
import { coinPath, createWall } from "./shards";
import { createKeyLight, createStudio } from "./studio";

const { lerp } = MathUtils;
const RED = "#c4221e";
/** Millimetres per model unit, so bullet and casing fit the barrel. */
const CALIBRE = 8.9;
const BULLET_LENGTH = 3.1 * CALIBRE;
const COINS = 6;

/** A small warm burst with ragged spokes, painted once. */
function burstTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  c.translate(60, 128);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, 60);
  glow.addColorStop(0, "rgba(255,252,240,1)");
  glow.addColorStop(0.35, "rgba(255,232,186,0.85)");
  glow.addColorStop(1, "rgba(240,170,90,0)");
  c.fillStyle = glow;
  c.fillRect(-60, -60, 120, 120);
  c.filter = "blur(3px)";
  for (const [angle, length, width] of [[0, 180, 15], [-0.3, 105, 9], [0.33, 112, 9], [-0.75, 62, 7], [0.8, 58, 7]]) {
    c.save();
    c.rotate(angle);
    const streak = c.createLinearGradient(0, 0, length, 0);
    streak.addColorStop(0, "rgba(255,250,232,1)");
    streak.addColorStop(0.5, "rgba(255,214,150,0.8)");
    streak.addColorStop(1, "rgba(226,140,60,0)");
    c.fillStyle = streak;
    c.beginPath();
    c.moveTo(0, -width);
    c.quadraticCurveTo(length * 0.4, -width * 0.7, length, 0);
    c.quadraticCurveTo(length * 0.4, width * 0.7, 0, width);
    c.fill();
    c.restore();
  }
  return new CanvasTexture(canvas);
}

/** The pistol with its casing, flash and laser. Left out in "clean" mode. */
function createGun(brass: Awaited<ReturnType<typeof loadBrass>>, renderer: WebGLRenderer, rig: Group) {
  const greyStudio = createStudio(renderer, true);
  const pistol = createPistol(brass, greyStudio);
  const casing = createCasing(brass);
  casing.geometry.translate(0, -1.125, 0);
  casing.scale.setScalar(CALIBRE);
  casing.castShadow = true;

  const burst = burstTexture();
  const flare = new Mesh(
    new PlaneGeometry(1, 1).translate(0.266, 0, 0),
    new MeshBasicMaterial({ map: burst, transparent: true, depthWrite: false, toneMapped: false }),
  );
  flare.position.set(2, 0, 6);
  const glow = new PointLight("#ffd9a0", 0, 0, 1.2);
  glow.position.set(24, 4, 40);
  const smoke = createSmoke(5);
  smoke.mesh.scale.set(120, 70, 1);
  smoke.mesh.position.set(2, 2, 14);
  smoke.mesh.rotation.z = -Math.PI / 2 - 0.25;
  rig.add(pistol.group, casing, flare, glow, smoke.mesh);

  return {
    laserOrigin: pistol.laserOrigin,
    update(state: StoryState, since: number, time: number, still: boolean) {
      const flash = still ? 0 : Math.exp(-since * 9) * Math.min(1, since * 60 + 0.2);
      flare.visible = flash > 0.01;
      flare.material.opacity = Math.min(1, flash * 1.3);
      flare.scale.setScalar(130 + (1 - flash) * 50);
      glow.intensity = flash * 900;

      // Damped spring: up and back, then settles.
      const kick = still ? 0 : Math.exp(-since * 7) * Math.sin(since * 16);
      pistol.group.rotation.z = kick * 0.075;
      pistol.group.position.x = -kick * 7;
      pistol.recoil = state.slide;

      const c = state.casing;
      const [px, py, pz] = pistol.port;
      casing.visible = c > 0 && c < 1;
      casing.position.set(px - 58 * c, py + 235 * c - 460 * c * c, pz + 62 * c);
      casing.rotation.set(c * 5 + 0.2, c * 2.4, -Math.PI / 2 + c * 11);

      smoke.mesh.visible = state.smoke > 0;
      smoke.uniforms.opacity.value = state.smoke;
      smoke.uniforms.time.value = still ? 0 : time;
      return kick;
    },
    dispose() {
      [pistol, casing.geometry, burst, greyStudio, flare.geometry, flare.material].forEach((item) => item.dispose());
      smoke.mesh.geometry.dispose();
      smoke.mesh.material.dispose();
    },
  };
}

export type Layout = {
  width: number;
  /** Height of the canvas. */
  height: number;
  /** Height of the hero, which can differ slightly while a phone's address bar moves. */
  hero: number;
  border: number;
  cell: number;
};

/** Everything after the black panel: the aim, the shot, the flight and the breach. */
export async function createShotScene(renderer: WebGLRenderer, mode: StoryMode) {
  const scene = new Scene();
  const brass = await loadBrass();
  const environment = createStudio(renderer);
  scene.environment = environment;

  const grid = createPaperGrid();
  const rig = new Group();
  const wall = createWall();
  const light = createKeyLight(1500, 850);
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.radius = 9;
  const paper = new Mesh(new PlaneGeometry(4000, 3000), new ShadowMaterial({ color: "#111111", opacity: 0.2 }));
  paper.position.z = -70;
  paper.receiveShadow = true;

  const red = new MeshBasicMaterial({ color: RED, toneMapped: false });
  const laser = new Mesh(new PlaneGeometry(1, 1).translate(0.5, 0, 0), red);

  // What flies: the bullet, or the red dot. Its own +X is always forwards; its length is 1.
  const flyer = new Group();
  const trail = createSmoke(1);
  trail.mesh.scale.set(2.6, 0.95, 1);
  const shotMode = mode === "shot";
  const body = shotMode ? createBullet(brass) : new Mesh(new CircleGeometry(0.33, 72), red);
  if (shotMode) {
    body.geometry.translate(0, -1.55, 0);
    body.scale.setScalar(1 / 3.1);
    body.castShadow = true;
    trail.mesh.position.x = -0.46;
    flyer.add(trail.mesh);
  }
  flyer.add(body);

  const coinModel = createCoin(brass, 0.6);
  const coins = Array.from({ length: COINS }, () => {
    const coin = new Mesh(coinModel.geometry, coinModel.material);
    coin.castShadow = true;
    return coin;
  });
  const debris = new Group().add(wall.mesh, ...coins);
  scene.add(grid.mesh, paper, light, rig, laser, debris, flyer);
  const gun = shotMode ? createGun(brass, renderer, rig) : null;

  /** Where the flight starts, in millimetres from the muzzle. */
  const start = shotMode ? [-34 + BULLET_LENGTH / 2, 0] : [-90, -28];
  const beam = gun ? gun.laserOrigin : start;
  const home = { x: 0, y: 0 };
  let layout: Layout = { width: 1, height: 1, hero: 1, border: 0, cell: 90 };
  let mm = 1;
  let sizes = { near: 1, small: 1 };
  /** Seconds since the shot. The flash and kick play in real time; everything else follows the scroll. */
  let since = 100;
  let sinceHit = 100;

  return {
    scene,
    place(next: Layout) {
      layout = next;
      const { width, height, hero, border } = layout;
      const phone = width < 900;
      const floor = height / 2 - hero + border;
      mm = phone ? Math.min(width / 188, hero / 300) : Math.min(hero * 0.0048, (width * 0.52) / 186);
      // The grip runs down behind the black border, so the pistol never looks as if it floats.
      home.x = width * (phone ? 0.77 : 0.57) - width / 2;
      home.y = floor + 116 * mm;
      sizes = {
        near: Math.min(width * (phone ? 0.6 : 0.3), hero * 0.62) * (shotMode ? 1 : 0.55),
        small: phone ? 50 : hero * 0.092,
      };
      grid.mesh.scale.set(width * 1.2, height * 1.2, 1);
      wall.build(phone ? 34 : border * 1.05, floor - height * WALL.y, height * 0.8, hero, phone ? 80 : 150);
      coins.forEach((coin, i) => coin.scale.setScalar((phone ? 15 : hero * 0.031) * (0.85 + (i % 3) * 0.14)));
    },
    fire() {
      since = 0;
    },
    hit() {
      sinceHit = 0;
    },
    /** `lift` is how far the hero has already scrolled away under the fixed canvas. */
    update(state: StoryState, time: number, delta: number, still: boolean, lift: number) {
      const { width, height, hero, border } = layout;
      const clock = still ? 0 : time;
      since += delta;
      sinceHit += delta;

      // The camera leaves the pistol: it closes in on the flyer and keeps it in frame.
      const base = BULLET_LENGTH * mm;
      const length = base * (sizes.near / base) ** state.close * (sizes.small / sizes.near) ** state.small;
      const zoom = length / base;
      const gone = start[0] + state.leave;
      const x = lerp(home.x + gone * mm, state.x * width, state.follow);
      const y = lerp(home.y + start[1] * mm + lift, state.y * height, state.follow);
      const flown = gone * mm * zoom + state.travel * width;
      rig.position.set(x - flown, lerp(home.y + lift, y - start[1] * mm * zoom, state.follow), 20);
      rig.scale.setScalar(mm * zoom);
      rig.visible = state.follow < 1;

      flyer.position.set(x, y, 20);
      flyer.scale.setScalar(length);
      flyer.rotation.set(0, state.yaw, state.turn * -Math.PI * 0.5);
      flyer.visible = (shotMode ? state.leave > 0 : true) && state.now < 1.115;
      if (shotMode) {
        const spin = state.leave * 0.12 + state.travel * 11 + clock * 0.9;
        body.rotation.set(0, spin, -Math.PI / 2, "ZYX");
      }
      trail.uniforms.opacity.value = state.trail;
      trail.uniforms.time.value = clock + state.travel * 6;

      const g = grid.uniforms;
      g.cell.value = layout.cell * Math.sqrt(zoom ** (1 - state.small));
      g.anchor.value.set(x - flown, home.y + lift);
      g.range.value.set(height / 2 - hero + border + lift, height / 2 + lift);
      g.nose.value.set(x + length * (shotMode ? 0.5 : 0.33), y);
      g.reach.value = length;
      g.ripple.value = state.ripple;
      g.opacity.value = state.grid;
      g.time.value = clock + state.travel * 5;
      grid.mesh.visible = state.grid > 0;

      // The wall belongs to the world, so it comes in at the speed of the grid.
      const wallX = x + length * (shotMode ? 0.5 : 0.33) + (WALL.at - state.travel) * width + (shotMode ? 0 : 1);
      debris.visible = state.breach < 1 && wallX < width * 0.6 && state.follow === 1;
      debris.position.set(wallX + wall.uniforms.scale.value * 0.035, height * WALL.y + lift, 20);
      wall.uniforms.progress.value = state.breach;
      coins.forEach((coin, i) => {
        coin.visible = state.breach > 0;
        coinPath(i, state.breach, coin.position).multiplyScalar(hero);
        const roll = state.breach * (5 + i) + clock * 0.25;
        coin.rotation.set(1.1 + roll * 0.8 + i, roll * 0.35, i * 1.3 + roll * 0.3);
      });

      laser.visible = state.laser > 0 && state.leave === 0;
      const lx = home.x + beam[0] * mm;
      laser.position.set(lx, home.y + beam[1] * mm + lift, 20);
      laser.scale.set((width / 2 - lx) * 1.02 * state.laser, 2, 1);
      laser.rotation.z = still || !gun ? 0 : Math.sin(time * 1.7) * 0.0028 + Math.sin(time * 4.1) * 0.0009;

      const kick = gun?.update(state, since, time, still) ?? 0;
      const jolt = still ? 0 : Math.exp(-sinceHit * 8) * Math.sin(sinceHit * 18) * 0.7;
      return kick + jolt;
    },
    dispose() {
      gun?.dispose();
      wall.dispose();
      [grid.mesh, paper, laser, trail.mesh].forEach((mesh) => mesh.geometry.dispose());
      [grid.mesh.material, paper.material, trail.mesh.material, red, body.geometry, coinModel.geometry].forEach((item) => item.dispose());
      [brass.bullet, brass.casing, brass.coin, environment].forEach((item) => item.dispose());
    },
  };
}
