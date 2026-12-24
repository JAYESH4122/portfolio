import { MathUtils, Mesh, PlaneGeometry, Scene, ShadowMaterial, type Texture } from "three";
import { createBullet, createCasing, createCoin, type BrassMaterials } from "./brass";
import { createFigure } from "./figure";
import type { View } from "./stage";
import { createKeyLight } from "./studio";
import { WindowCamera } from "./window-camera";

/** The photo and the brass under the same light, casting onto the same paper. Review page only. */
export async function createLightCheckView(
  element: HTMLElement,
  brass: BrassMaterials,
  environment: Texture,
  still: boolean,
): Promise<View> {
  const camera = new WindowCamera();
  const scene = new Scene();
  scene.environment = environment;
  const figure = await createFigure(element.querySelector("img")!, camera.distance);
  const light = createKeyLight(1500, 700);
  light.shadow.radius = 11;
  const paper = new Mesh(new PlaneGeometry(4000, 3000), new ShadowMaterial({ opacity: 0.17, color: "#111111" }));
  paper.position.z = -45;
  paper.receiveShadow = true;
  const objects = [createBullet(brass), createCasing(brass), createCoin(brass)];
  objects.forEach((mesh) => {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.geometry.center();
  });
  scene.add(paper, light, figure.mesh, ...objects);
  let relief = 0;

  return {
    element,
    resize({ width, height }) {
      camera.setSize(width, height);
      relief = figure.place(element.getBoundingClientRect()) * 0.2;
      const unit = Math.min(width, height * 1.6) / 1000;
      const [bullet, casing, coin] = objects;
      const narrow = width < 600;
      bullet.scale.setScalar(62 * unit * (narrow ? 1.5 : 1));
      bullet.position.set(width * 0.13, height * 0.2, 45);
      casing.scale.setScalar(58 * unit * (narrow ? 1.5 : 1));
      casing.position.set(width * (narrow ? 0.34 : 0.2), -height * 0.22, 40);
      coin.scale.setScalar(64 * unit * (narrow ? 1.5 : 1));
      coin.position.set(width * 0.37, height * (narrow ? 0.32 : 0.02), 42);
    },
    render(renderer, time) {
      const t = still ? 0 : time;
      const [bullet, casing, coin] = objects;
      bullet.rotation.set(0, 0, -Math.PI / 2 + 0.12);
      bullet.rotateY(t * 1.6);
      casing.rotation.set(0.75 + Math.sin(t * 0.4) * 0.2, 0.2, 0.75 + t * 0.15);
      coin.rotation.set(1.05 + MathUtils.degToRad(18) * Math.sin(t * 0.5), 0, -0.45);
      figure.relief = relief;
      camera.look(Math.sin(t * 0.37) * 60, Math.sin(t * 0.8) * 16);
      renderer.render(scene, camera);
    },
    dispose() {
      figure.dispose();
      objects.forEach((mesh) => mesh.geometry.dispose());
    },
  };
}
