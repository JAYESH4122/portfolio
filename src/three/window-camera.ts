import { PerspectiveCamera, Vector3 } from "three";
import type { V3 } from "./motion";

/**
 * At rest this camera's z = 0 plane is the page itself: 1 unit = 1 CSS pixel,
 * origin in the centre. `sway` moves it sideways while whatever it looks at stays
 * exactly where it was, so near and far things shift apart and the page does not.
 * `lift` moves the whole picture up, in pixels, as if the page had scrolled.
 */
export class WindowCamera extends PerspectiveCamera {
  private half = [1, 1];
  private target = new Vector3();

  constructor(public distance = 1500) {
    super();
    this.position.z = distance;
  }

  setSize(width: number, height: number, distance = this.distance) {
    this.half = [width / 2, height / 2];
    this.distance = distance;
    this.near = distance * 0.003;
    this.far = distance * 5;
    this.look(0, 0);
  }

  look(x: number, y: number, eye: V3 = [0, 0, this.distance], at: V3 = [0, 0, 0], roll = 0, lift = 0) {
    this.position.set(...eye);
    this.target.set(...at);
    this.up.set(Math.sin(roll), Math.cos(roll), 0);
    this.lookAt(this.target);
    const focus = this.position.distanceTo(this.target);
    const scale = focus / this.distance;
    this.translateX(x * scale);
    this.translateY(y * scale);
    const [w, h] = this.half;
    const k = this.near / this.distance;
    this.projectionMatrix.makePerspective((-w - x) * k, (w - x) * k, (h - y - lift) * k, (-h - y - lift) * k, this.near, this.far);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
    this.updateMatrixWorld();
  }
}
