import { LinearFilter, Mesh, NoColorSpace, PlaneGeometry, ShaderMaterial, Texture, Vector2, Vector4, type ShadowMaterial } from "three";
import { KEY } from "@/three/studio";
import { AREA, type Frames } from "./frames";

const WIDTH = AREA.right - AREA.left;
const HEIGHT = AREA.bottom - AREA.top;

/** The photos as one flat picture on the page, and their soft shadow on the wall behind it. */
export function createSnapFigure(frames: Frames, wall: ShadowMaterial) {
  const map = new Texture();
  map.colorSpace = NoColorSpace;
  map.flipY = false;
  map.generateMipmaps = false;
  map.minFilter = LinearFilter;
  let shown = -1;

  const material = new ShaderMaterial({
    uniforms: { map: { value: map } },
    // The picture is the left two thirds of the file; half a pixel short of the edge, so the mask next to it stays out.
    vertexShader: "varying vec2 vUv; void main() { vUv = vec2( mix( 0.001, 0.6655, uv.x ), uv.y ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D( map, vUv ); if ( gl_FragColor.a < 0.004 ) discard; }",
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.renderOrder = 20;
  mesh.visible = false;

  // The wall draws the letters' shadows. His joins them there, so where they meet it does not get darker.
  const shade = {
    figureMap: { value: map },
    /** Left and top edge of the picture on the page, and its size. */
    figureBox: { value: new Vector4(0, 0, 1, 1) },
    /** From a point on the wall back along the light to the picture. */
    figureShift: { value: new Vector2() },
    figureShade: { value: 0 },
  };
  wall.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shade);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWall;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWall = position.xy;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vWall; uniform sampler2D figureMap; uniform vec4 figureBox; uniform vec2 figureShift; uniform float figureShade;
        float figureShadow() {
          if ( figureShade <= 0.0 ) return 0.0;
          vec2 at = ( vWall + figureShift - figureBox.xy ) / figureBox.zw;
          if ( at.x < -0.1 || at.x > 1.1 || at.y < -1.1 || at.y > 0.1 ) return 0.0;
          float sum = 0.0;
          for ( int i = 0; i < 32; i ++ ) {
            float r = 0.032 * sqrt( ( float( i ) + 0.5 ) / 32.0 ); float a = float( i ) * 2.39996;
            vec2 p = at + r * vec2( cos( a ) * ${(HEIGHT / WIDTH).toFixed(4)}, sin( a ) );
            if ( p.x > 0.0 && p.x < 1.0 && p.y > -1.0 && p.y < 0.0 ) sum += texture2D( figureMap, vec2( p.x * 0.6655, 1.0 + p.y ) ).a;
          }
          return sum / 32.0 * figureShade;
        }`)
      .replace("( 1.0 - getShadowMask() )", "max( 1.0 - getShadowMask(), figureShadow() )");
  };
  wall.needsUpdate = true;

  return {
    mesh,
    /** `frame` counts from 1. Until a frame has loaded, the one before it stays. False: there is none yet. */
    show(frame: number) {
      const i = frames.below(Math.min(frame - 1, frames.last));
      if (!frames.images[i]) return shown >= 0;
      if (i === shown) return true;
      shown = i;
      map.image = frames.images[i];
      map.needsUpdate = true;
      return true;
    },
    /** `x`, `y` = page position of the photo's top left corner, `size` = page units per photo pixel. */
    place(x: number, y: number, size: number, depth: number) {
      const [left, top] = [x + AREA.left * size, y - AREA.top * size];
      mesh.scale.set(WIDTH * size, HEIGHT * size, 1);
      mesh.position.set(left + (WIDTH * size) / 2, top - (HEIGHT * size) / 2, 0);
      shade.figureBox.value.set(left, top, WIDTH * size, HEIGHT * size);
      shade.figureShift.value.set(KEY.x, KEY.y).multiplyScalar(depth / KEY.z);
    },
    set shadow(value: number) {
      shade.figureShade.value = value;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
