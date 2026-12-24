import {
  CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, SphereGeometry, Vector3,
  type Texture,
} from "three";
import { TIME } from "@/story/hero-story";
import { createSmoke } from "./air";
import { createCasing, type BrassMaterials } from "./brass";
import { curve, ramp } from "./motion";
import { createPistol } from "./pistol";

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

const RED = "#c4221e";
const SHOT = TIME.shot;
const slide = curve([[SHOT, 0], [SHOT + 0.007, 1], [SHOT + 0.016, 1], [SHOT + 0.034, 0]]);

/** The pistol with casing, flash and smoke. One unit is a millimetre, the muzzle is the origin, and it points left. */
export function createGun(brass: BrassMaterials, steel: Texture) {
  const group = new Group();
  const pistol = createPistol(brass, steel);
  // The model points right; mirrored, it points left and still ejects towards the camera.
  pistol.group.scale.x = -1;
  const casing = createCasing(brass);
  casing.geometry.translate(0, -1.125, 0);
  casing.scale.setScalar(8.9);
  casing.castShadow = true;

  const burst = burstTexture();
  const flare = new Mesh(
    new PlaneGeometry(1, 1).translate(0.266, 0, 0),
    new MeshBasicMaterial({ map: burst, transparent: true, depthWrite: false, toneMapped: false, side: 2 }),
  );
  flare.position.set(-2, 0, 6);
  flare.rotation.z = Math.PI;
  const glow = new PointLight("#ffd9a0", 0, 0, 1.2);
  glow.position.set(-24, 4, 34);
  const smoke = createSmoke(5);
  smoke.mesh.scale.set(120, 60, 1);
  smoke.mesh.position.set(-2, 2, 10);
  smoke.mesh.rotation.z = -Math.PI / 2 + 0.25;
  group.add(pistol.group, casing, flare, glow, smoke.mesh);

  return {
    group,
    pistol,
    laserFrom: new Vector3(-pistol.laserOrigin[0], pistol.laserOrigin[1], 0),
    /** `since` = seconds since the shot. Only the flash and the kick play in real time. */
    update(t: number, since: number, time: number) {
      const flash = Math.exp(-since * 9) * Math.min(1, since * 60 + 0.2);
      flare.visible = flash > 0.01;
      flare.material.opacity = Math.min(1, flash * 1.3);
      flare.scale.setScalar(130 + (1 - flash) * 50);
      glow.intensity = flash * 900;
      const kick = Math.exp(-since * 7) * Math.sin(since * 16);
      pistol.group.rotation.z = -kick * 0.075;
      pistol.group.position.x = kick * 7;
      pistol.recoil = slide(t)[0];

      const c = (t - SHOT - 0.004) / 0.1;
      casing.visible = c > 0 && c < 1;
      casing.position.set(93 + 70 * c, 8 + 235 * c - 420 * c * c, 12 + 62 * c);
      casing.rotation.set(c * 5 + 0.2, -c * 2.4, Math.PI / 2 - c * 11);
      const puff = ramp(t, SHOT + 0.004, SHOT + 0.03);
      smoke.mesh.visible = puff > 0;
      smoke.uniforms.opacity.value = puff * 0.8;
      smoke.uniforms.time.value = time;
      return kick;
    },
    dispose() {
      [pistol, casing.geometry, burst, flare.geometry, flare.material, smoke.mesh.geometry, smoke.mesh.material].forEach((item) => item.dispose());
    },
  };
}

/** The thin red line and the dot where it lands. `size` = letter size compared with the design. */
export function createLaser() {
  const red = new MeshBasicMaterial({ color: RED, toneMapped: false });
  const line = new Mesh(new CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), red);
  const dot = new Mesh(new SphereGeometry(1, 24, 16), red);
  const group = new Group().add(line, dot);
  const up = new Vector3(0, 1, 0);
  const way = new Vector3();
  return {
    group,
    red,
    update(from: Vector3, to: Vector3, reach: number, size: number) {
      group.visible = reach > 0;
      way.subVectors(to, from);
      const length = way.length() * reach;
      way.normalize();
      line.position.copy(from);
      line.quaternion.setFromUnitVectors(up, way);
      line.scale.set(0.42 * size, length, 0.42 * size);
      dot.position.copy(to);
      dot.scale.setScalar(2.8 * size);
      dot.visible = reach === 1;
    },
    dispose() {
      [line.geometry, dot.geometry, red].forEach((item) => item.dispose());
    },
  };
}

