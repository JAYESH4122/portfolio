import { LinearFilter, Mesh, NoColorSpace, PlaneGeometry, ShaderMaterial, Texture, Vector2, Vector4, type ShadowMaterial } from "three";
import { KEY } from "@/three/studio";
import { AREA, PHOTO, type Frames } from "./frames";

type Area = typeof AREA;
const PAGE: Area = { left: 0, top: 0, right: PHOTO.width, bottom: PHOTO.height };

/** Him, as one flat picture in front of the wall, and his soft shadow on it. */
export async function createPerson(photo: HTMLImageElement, frames: Frames, wall: ShadowMaterial) {
  const texture = () => {
    const map = new Texture();
    map.colorSpace = NoColorSpace;
    map.flipY = false;
    map.generateMipmaps = false;
    map.minFilter = LinearFilter;
    return map;
  };
  const [still, moving] = [texture(), texture()];
  /** The very file the browser already chose for the <img>, so nothing is downloaded twice. */
  const load = async () => {
    const blob = await (await fetch(photo.currentSrc)).blob();
    still.dispose();
    still.image = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "premultiply" });
    still.needsUpdate = true;
  };
  await photo.decode();
  await load();
  const refresh = () => void load();
  photo.addEventListener("load", refresh);

  let shown: ImageBitmap | undefined;
  let area = PAGE;
  const map = { value: still as Texture };
  const material = new ShaderMaterial({
    uniforms: { map },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D( map, vUv ); if ( gl_FragColor.a < 0.004 ) discard; }",
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.renderOrder = 20;

  // The wall draws the letters' shadows. His joins them there, so where they meet it does not get darker.
  const shade = {
    figureMap: map,
    /** Left and top edge of the picture on the page, and its size. */
    figureBox: { value: new Vector4(0, 0, 1, 1) },
    /** From a point on the wall back along the light to the picture. */
    figureShift: { value: new Vector2() },
    figureBlur: { value: 1 },
    figureShade: { value: 0 },
    /** The red field on the wall: left, bottom, right, top, and how far its shadows have gone. */
    redField: { value: new Vector4() },
    redClean: { value: 0 },
  };
  wall.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shade);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWall;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWall = position.xy;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vWall; uniform sampler2D figureMap; uniform vec4 figureBox; uniform vec2 figureShift; uniform float figureShade; uniform float figureBlur; uniform vec4 redField; uniform float redClean;
        float figureShadow() {
          if ( figureShade <= 0.0 ) return 0.0;
          vec2 at = ( vWall + figureShift - figureBox.xy ) / figureBox.zw;
          vec2 blur = figureBlur / figureBox.zw;
          if ( at.x < -blur.x || at.x > 1.0 + blur.x || at.y > blur.y || at.y < -1.0 - blur.y ) return 0.0;
          float sum = 0.0;
          for ( int i = 0; i < 40; i ++ ) {
            float r = sqrt( ( float( i ) + 0.5 ) / 40.0 ); float a = float( i ) * 2.39996;
            vec2 p = at + r * blur * vec2( cos( a ), sin( a ) );
            // Below the picture he goes on, so his shadow has no lower edge.
            if ( p.x > 0.0 && p.x < 1.0 && p.y < 0.0 ) sum += texture2D( figureMap, vec2( p.x, max( 1.0 + p.y, 0.004 ) ) ).a;
          }
          return sum / 40.0 * figureShade;
        }`)
      .replace("opacity * ( 1.0 - getShadowMask() )", "max( opacity * ( 1.0 - getShadowMask() ), figureShadow() ) * ( 1.0 - redClean * step( redField.x, vWall.x ) * step( vWall.x, redField.z ) * step( redField.y, vWall.y ) * step( vWall.y, redField.w ) )");
  };
  wall.needsUpdate = true;

  return {
    mesh,
    /** 0 = the photo of the page. Until a photo has loaded, the one before it stays. */
    show(frame: number) {
      const next = frame > 0 ? frames.at(frame) : undefined;
      area = next ? AREA : PAGE;
      map.value = next ? moving : still;
      if (!next || next === shown) return;
      shown = next;
      moving.image = next;
      moving.needsUpdate = true;
    },
    /** `x`, `y` = page position of the photo's top left corner, `size` = page units per photo pixel, `depth` = distance to the wall. */
    place(x: number, y: number, size: number, depth: number, light: { x: number; y: number }) {
      const [width, height] = [(area.right - area.left) * size, (area.bottom - area.top) * size];
      const [left, top] = [x + area.left * size, y - area.top * size];
      mesh.scale.set(width, height, 1);
      mesh.position.set(left + width / 2, top - height / 2, 0);
      shade.figureBox.value.set(left, top, width, height);
      shade.figureShift.value.set(KEY.x + light.x, KEY.y + light.y).multiplyScalar(depth / KEY.z);
      shade.figureBlur.value = 38 * size;
    },
    /** Shadows leave the red as it draws together, so it is one flat colour with the full stop. */
    clean(field: { position: { x: number; y: number }; scale: { x: number; y: number } }, amount: number) {
      const { position, scale } = field;
      shade.redField.value.set(position.x - scale.x / 2, position.y - scale.y / 2, position.x + scale.x / 2, position.y + scale.y / 2);
      shade.redClean.value = amount;
    },
    /** How dark his shadow is, 0 to 1. */
    set shadow(value: number) {
      shade.figureShade.value = value;
    },
    dispose() {
      photo.removeEventListener("load", refresh);
      mesh.geometry.dispose();
      material.dispose();
      still.dispose();
      moving.dispose();
    },
  };
}
