import { PerspectiveCamera } from "three";

/**
 * A camera whose z = 0 plane is the page itself: 1 unit = 1 CSS pixel, origin in
 * the centre. Moving it sideways shifts near and far things apart while
 * everything on the page plane stays exactly where the HTML put it.
 */
export class WindowCamera extends PerspectiveCamera {
  private half = [1, 1];

  constructor(readonly distance = 1500) {
    super();
    this.near = 50;
    this.far = distance * 3;
    this.position.z = distance;
  }

  setSize(width: number, height: number) {
    this.half = [width / 2, height / 2];
    this.look(0, 0);
  }

  look(x: number, y: number) {
    this.position.set(x, y, this.distance);
    const [w, h] = this.half;
    const k = this.near / this.distance;
    this.projectionMatrix.makePerspective((-w - x) * k, (w - x) * k, (h - y) * k, (-h - y) * k, this.near, this.far);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
}
