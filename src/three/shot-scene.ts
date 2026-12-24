import {
  CanvasTexture,
  CircleGeometry,
  Group,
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
import { createBullet, createCasing, loadBrass } from "./brass";
import { createPistol } from "./pistol";
import { createKeyLight, createStudio } from "./studio";

const RED = "#c4221e";
/** Millimetres per model unit, so bullet and casing fit the barrel. */
const CALIBRE = 8.9;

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

/** What the black panel reveals: the pistol close-up, or in "clean" mode a red dot. */
export async function createShotScene(renderer: WebGLRenderer, mode: StoryMode) {
  const scene = new Scene();
  const rig = new Group();
  scene.add(rig);
  const red = new MeshBasicMaterial({ color: RED, toneMapped: false });
  const laser = new Mesh(new PlaneGeometry(1, 1).translate(0.5, 0, 0), red);
  scene.add(laser);
  let mm = 1;
  let right = 0;
  const disposables: { dispose(): void }[] = [red, laser.geometry];

  const place = (width: number, height: number, border: number) => {
    const phone = width < 900;
    mm = phone ? Math.min(width / 188, height / 300) : Math.min(height * 0.0048, (width * 0.52) / 186);
    // The grip runs down behind the black border, so the pistol never looks as if it floats.
    rig.position.set(width * (phone ? 0.77 : 0.57) - width / 2, -height / 2 + border + 116 * mm, 20);
    rig.scale.setScalar(mm);
    right = width / 2;
  };

  if (mode === "clean") {
    const dot = new Mesh(new CircleGeometry(1, 64), red);
    scene.add(dot);
    disposables.push(dot.geometry);
    return {
      scene,
      place,
      fire() {},
      update(state: StoryState) {
        const x = rig.position.x - 90 * mm;
        const y = rig.position.y - 28 * mm;
        const flight = state.bullet ** 1.6;
        dot.scale.setScalar(9 * mm);
        dot.position.set(x + (right - x + 40 * mm) * flight, y, 20);
        laser.visible = state.laser > 0 && state.bullet === 0;
        laser.position.set(x, y, 10);
        laser.scale.set((right - x) * state.laser, 2, 1);
      },
      dispose: () => disposables.forEach((item) => item.dispose()),
    };
  }

  const brass = await loadBrass();
  const environment = createStudio(renderer);
  scene.environment = environment;
  const greyStudio = createStudio(renderer, true);
  const pistol = createPistol(brass, greyStudio);
  const casing = createCasing(brass);
  const bullet = createBullet(brass);
  casing.geometry.translate(0, -1.125, 0);
  for (const mesh of [casing, bullet]) {
    mesh.scale.setScalar(CALIBRE);
    mesh.castShadow = true;
  }
  rig.add(pistol.group, casing, bullet);

  const light = createKeyLight(1500, 850);
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.radius = 9;
  const paper = new Mesh(new PlaneGeometry(4000, 3000), new ShadowMaterial({ color: "#111111", opacity: 0.2 }));
  paper.position.z = -70;
  paper.receiveShadow = true;
  scene.add(light, paper);

  const burst = burstTexture();
  const flare = new Mesh(
    new PlaneGeometry(1, 1).translate(0.266, 0, 0),
    new MeshBasicMaterial({ map: burst, transparent: true, depthWrite: false, toneMapped: false }),
  );
  flare.scale.setScalar(150);
  flare.position.set(2, 0, 6);
  const glow = new PointLight("#ffd9a0", 0, 0, 1.2);
  glow.position.set(24, 4, 40);
  rig.add(flare, glow);
  disposables.push(pistol, casing.geometry, bullet.geometry, brass.casing, brass.bullet, brass.coin, environment, greyStudio, burst);

  /** Seconds since the shot. The flash and kick play in real time; everything else follows the scroll. */
  let since = 100;

  return {
    scene,
    place,
    fire() {
      since = 0;
    },
    update(state: StoryState, time: number, delta: number, still: boolean) {
      since += delta;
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

      const { casing: c, bullet: b } = state;
      const [px, py, pz] = pistol.port;
      casing.visible = c > 0 && c < 1;
      casing.position.set(px - 58 * c, py + 235 * c - 460 * c * c, pz + 62 * c);
      casing.rotation.set(c * 5 + 0.2, c * 2.4, -Math.PI / 2 + c * 11);

      bullet.visible = b > 0 && b < 1;
      const edge = (right - rig.position.x) / mm + 40;
      bullet.position.set(-34 + (edge + 34) * b, 0, 0);
      bullet.rotation.set(0, b * 26, -Math.PI / 2, "ZYX");

      const [lx, ly] = pistol.laserOrigin;
      const x = rig.position.x + lx * mm;
      laser.visible = state.laser > 0 && b === 0;
      laser.position.set(x, rig.position.y + ly * mm, 20);
      laser.scale.set((right - x) * 1.02 * state.laser, 2, 1);
      laser.rotation.z = still ? 0 : Math.sin(time * 1.7) * 0.0028 + Math.sin(time * 4.1) * 0.0009;
      return kick;
    },
    dispose: () => disposables.forEach((item) => item.dispose()),
  };
}
