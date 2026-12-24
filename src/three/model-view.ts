import { Group, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, type Texture } from "three";
import { createBullet, createCasing, createCoin, type BrassMaterials } from "./brass";
import { ContactShadow } from "./contact-shadow";
import type { View } from "./stage";
import { createKeyLight } from "./studio";

export type ModelName = "bullet" | "casing" | "coin";

const POSES: Record<ModelName, { build: typeof createBullet; pose(mesh: Mesh): void; height: number }> = {
  bullet: { build: createBullet, pose: () => {}, height: 3.1 },
  casing: {
    build: createCasing,
    // Lying on its side, resting on rim and mouth, turned so the open end can be seen.
    pose: (mesh) => {
      mesh.rotation.set(0, 0, -Math.PI / 2 + 0.004);
      mesh.position.set(-1.12, 0.562, 0);
    },
    height: 1.3,
  },
  coin: {
    build: createCoin,
    pose: (mesh) => {
      mesh.rotation.set(Math.PI / 2, 0, 0);
      mesh.position.y = 1;
    },
    height: 2,
  },
};

/** A model on paper that turns slowly and can be dragged. Used by the /models review page. */
export function createModelView(
  element: HTMLElement,
  name: ModelName,
  brass: BrassMaterials,
  environment: Texture,
  still: boolean,
): View {
  const { build, pose, height } = POSES[name];
  const scene = new Scene();
  scene.environment = environment;
  const mesh = build(brass);
  mesh.castShadow = mesh.receiveShadow = true;
  pose(mesh);
  const turntable = new Group().add(mesh);
  const light = createKeyLight(12, 4);
  const floor = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: 0.2, color: "#111111" }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const contact = new ContactShadow(6, 0.7);
  contact.position.y = 0.002;
  scene.add(turntable, light, floor, contact);

  const camera = new PerspectiveCamera(24, 1, 0.5, 60);
  let yaw = name === "casing" ? -0.78 : name === "coin" ? 0.62 : 0.3;
  let pitch = 0.3;
  let spin = still ? 0 : 0.25;
  let drag: { x: number; y: number } | null = null;

  const down = (event: PointerEvent) => {
    drag = { x: event.clientX, y: event.clientY };
    element.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (!drag) return;
    yaw += (event.clientX - drag.x) * 0.01;
    pitch = MathUtils.clamp(pitch + (event.clientY - drag.y) * 0.006, 0.05, 1.35);
    drag = { x: event.clientX, y: event.clientY };
    spin = 0;
  };
  const up = () => (drag = null);
  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", up);
  element.addEventListener("pointercancel", up);

  return {
    element,
    resize({ width, height: boxHeight }) {
      camera.aspect = width / boxHeight;
      camera.updateProjectionMatrix();
    },
    render(renderer, _time, delta) {
      yaw += spin * delta;
      turntable.rotation.y = yaw;
      const distance = 10.2 / Math.min(1, camera.aspect * 1.05);
      camera.position.set(0, height / 2 + Math.sin(pitch) * distance, Math.cos(pitch) * distance);
      camera.lookAt(0, height * 0.46, 0);
      renderer.setScissorTest(false);
      contact.render(renderer, scene, [floor]);
      renderer.setScissorTest(true);
      renderer.render(scene, camera);
    },
    dispose() {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
      contact.dispose();
      mesh.geometry.dispose();
    },
  };
}
