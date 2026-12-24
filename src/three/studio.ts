import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  Scene,
  Vector3,
  type WebGLRenderer,
} from "three";

/** Everything is lit from the upper right, in front, so every shadow falls to the lower left. */
export const KEY = new Vector3(0.62, 0.95, 0.72).normalize();

/** What the metal reflects: a warm paper room, one big softbox, a rim strip and dark cards. `neutral` takes the warmth out, for black steel. */
export function createStudio(renderer: WebGLRenderer, neutral = false) {
  const room = new Scene();
  const box = new BoxGeometry();
  const add = (color: string, power: number, position: number[], size: number[], side = 0) => {
    const tone = new Color(color);
    if (neutral) tone.setScalar(tone.g);
    const material = new MeshBasicMaterial({ color: tone.multiplyScalar(power), side: side ? BackSide : 0 });
    const mesh = new Mesh(box, material);
    mesh.position.fromArray(position);
    mesh.scale.fromArray(size);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  add("#b8a994", 0.6, [0, 0, 0.001], [40, 40, 40], 1);
  add("#fff6e6", 9, [7.5, 11, 8], [9, 6, 0.2]);
  add("#fff1da", 5, [13, 1, -5], [2.2, 14, 0.2]);
  add("#f3eee6", 2.6, [-12, 4, 5], [2.6, 12, 0.2]);
  add("#ece7dd", 1.7, [0, -12, 2], [22, 22, 0.2]);
  add("#fff2de", 7, [-1, 15, -3], [14, 3, 0.2]);
  add("#f6eddd", 1.7, [1, 6, 16], [16, 7, 0.2]);
  add("#111111", 0.5, [-8, 0, 12], [4, 16, 0.2]);
  add("#111111", 0.5, [9, -3, 13], [3, 9, 0.2]);
  add("#111111", 0.5, [-13, 0, -7], [10, 18, 0.2]);

  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.015);
  pmrem.dispose();
  box.dispose();
  return target.texture;
}

export function createKeyLight(distance: number, spread: number) {
  const light = new DirectionalLight("#fff4e2", 2.2);
  light.position.copy(KEY).multiplyScalar(distance);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.radius = 7;
  light.shadow.blurSamples = 16;
  light.shadow.bias = -0.0004;
  light.shadow.camera.left = light.shadow.camera.bottom = -spread;
  light.shadow.camera.right = light.shadow.camera.top = spread;
  light.shadow.camera.near = distance * 0.2;
  light.shadow.camera.far = distance * 2.4;
  return light;
}
