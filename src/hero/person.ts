import {
  LinearFilter, Mesh, NoColorSpace, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, Vector2, Vector3, Vector4, WebGLRenderTarget, type ShadowMaterial, type WebGLRenderer,
} from "three";
import { KEY } from "@/three/studio";
import { PHOTO, type Area, type Frames } from "./frames";

const PAGE: Area = { left: 0, top: 0, right: PHOTO.width, bottom: PHOTO.height };
/** He is drawn by himself, after the ripple, so the ripple never runs over his face or hand. */
export const PERSON = 2;
/** Softness of his shadow, in photo pixels. */
const SOFT = 38;

/** Him, as one flat picture in front of the wall, and his soft shadow on it. */
export async function createPerson(photo: HTMLImageElement, frames: Frames, wall: ShadowMaterial) {
  const still = new Texture();
  still.colorSpace = NoColorSpace;
  still.flipY = false;
  still.generateMipmaps = false;
  still.minFilter = LinearFilter;
  let shown: Texture | null = null;
  /** The very file the browser already chose for the <img>, so nothing is downloaded twice. */
  const load = async () => {
    const blob = await (await fetch(photo.currentSrc)).blob();
    still.dispose();
    still.image = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "premultiply" });
    still.needsUpdate = true;
    if (shown === still) shown = null;
  };
  await photo.decode();
  await load();
  const refresh = () => void load();
  photo.addEventListener("load", refresh);

  let area = PAGE;
  const map = { value: still as Texture };
  const grain = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { map, grain },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    // The clips have no grain, the portrait has: a little of it, new for every photo.
    fragmentShader: `
      uniform sampler2D map; uniform float grain; varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D( map, vUv );
        if ( gl_FragColor.a < 0.004 ) discard;
        if ( grain > 0.0 ) {
          vec3 p = fract( vec3( floor( vUv * 1000.0 ).xyx ) * 0.1031 + grain * 0.137 ); p += dot( p, p.yzx + 33.33 );
          gl_FragColor.rgb = clamp( gl_FragColor.rgb + ( fract( ( p.x + p.y ) * p.z ) - 0.5 ) * 0.034 * gl_FragColor.a, 0.0, gl_FragColor.a );
        }
      }`,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.layers.set(PERSON);

  // --- His shadow is blurred once per photo, at a small size, instead of for every pixel of every frame.
  const soft = new WebGLRenderTarget(168, 200, { depthBuffer: false });
  const blur = {
    map,
    /** The picture inside the slightly larger blurred one: its lower left corner and its size, 0 to 1. */
    inner: { value: new Vector4(0, 0, 1, 1) },
    radius: { value: new Vector2() },
  };
  const blurScene = new Scene().add(
    new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: blur,
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
        fragmentShader: `
          uniform sampler2D map; uniform vec4 inner; uniform vec2 radius; varying vec2 vUv;
          void main() {
            vec2 at = ( vUv - inner.xy ) / inner.zw; float sum = 0.0;
            for ( int i = 0; i < 48; i ++ ) {
              float r = sqrt( ( float( i ) + 0.5 ) / 48.0 ); float a = float( i ) * 2.39996;
              vec2 p = at + r * radius * vec2( cos( a ), sin( a ) );
              // Below the picture he goes on, so his shadow has no lower edge.
              if ( p.x > 0.0 && p.x < 1.0 && p.y < 1.0 ) sum += texture2D( map, vec2( p.x, max( p.y, 0.006 ) ) ).a;
            }
            gl_FragColor = vec4( sum / 48.0 );
          }`,
        depthTest: false,
        depthWrite: false,
        blending: 0,
        toneMapped: false,
      }),
    ),
  );
  blurScene.children[0].frustumCulled = false;
  const blurCamera = new OrthographicCamera();

  // The wall draws the letters' shadows. His joins them there, so where they meet it does not get darker.
  const shade = {
    figureMap: { value: soft.texture },
    /** Lower left corner of the blurred picture on the page, and its size. */
    figureBox: { value: new Vector4(0, 0, 1, 1) },
    /** From a point on the wall back along the light to the picture. */
    figureShift: { value: new Vector2() },
    figureShade: { value: 0 },
    /** The red field on the wall: left, bottom, right, top, and how far its shadows have gone. */
    redField: { value: new Vector4() },
    redClean: { value: 0 },
    /** The letters' shadows only fall inside this circle on the wall: x, y and radius. His own falls everywhere. */
    shown: { value: new Vector3(0, 0, 1e9) },
  };
  wall.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shade);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWall;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWall = position.xy;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vWall; uniform sampler2D figureMap; uniform vec4 figureBox; uniform vec2 figureShift; uniform float figureShade; uniform vec4 redField; uniform float redClean; uniform vec3 shown;
        float figureShadow() {
          if ( figureShade <= 0.0 ) return 0.0;
          vec2 at = ( vWall + figureShift - figureBox.xy ) / figureBox.zw;
          if ( at.x < 0.0 || at.x > 1.0 || at.y > 1.0 ) return 0.0;
          return texture2D( figureMap, vec2( at.x, max( at.y, 0.01 ) ) ).a * figureShade;
        }`)
      .replace("opacity * ( 1.0 - getShadowMask() )", "max( opacity * ( 1.0 - getShadowMask() ) * step( distance( vWall, shown.xy ), shown.z ), figureShadow() ) * ( 1.0 - redClean * step( redField.x, vWall.x ) * step( vWall.x, redField.z ) * step( redField.y, vWall.y ) * step( vWall.y, redField.w ) )");
  };
  wall.needsUpdate = true;

  return {
    mesh,
    /** `number` = the photo, 0 for the one of the page. Until it is ready, the one before it stays. */
    show(number: number, renderer: WebGLRenderer) {
      const photo = number > 0 ? frames.at(number) : undefined;
      const next = photo ?? still;
      if (next === shown) return;
      shown = map.value = next;
      area = photo ? frames.set.area : PAGE;
      grain.value = photo ? number : 0;
      const [width, height] = [area.right - area.left, area.bottom - area.top];
      const [wide, tall] = [width + 2 * SOFT, height + 2 * SOFT];
      blur.inner.value.set(SOFT / wide, SOFT / tall, width / wide, height / tall);
      blur.radius.value.set(SOFT / width, SOFT / height);
      const { autoUpdate } = renderer.shadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(soft);
      renderer.render(blurScene, blurCamera);
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = autoUpdate;
    },
    /** `x`, `y` = page position of the photo's top left corner, `size` = page units per photo pixel, `depth` = distance to the wall. */
    place(x: number, y: number, size: number, depth: number, light: { x: number; y: number }) {
      const [width, height] = [(area.right - area.left) * size, (area.bottom - area.top) * size];
      const [left, bottom] = [x + area.left * size, y - area.bottom * size];
      mesh.scale.set(width, height, 1);
      mesh.position.set(left + width / 2, bottom + height / 2, 0);
      const edge = SOFT * size;
      shade.figureBox.value.set(left - edge, bottom - edge, width + 2 * edge, height + 2 * edge);
      shade.figureShift.value.set(KEY.x + light.x, KEY.y + light.y).multiplyScalar(depth / KEY.z);
    },
    /** Shadows leave the red as it draws together, so it is one flat colour with the full stop. */
    clean(field: { position: { x: number; y: number }; scale: { x: number; y: number } }, amount: number) {
      const { position, scale } = field;
      shade.redField.value.set(position.x - scale.x / 2, position.y - scale.y / 2, position.x + scale.x / 2, position.y + scale.y / 2);
      shade.redClean.value = amount;
    },
    /** Where on the wall the other shadows may fall. */
    reveal(x: number, y: number, radius: number) {
      shade.shown.value.set(x, y, radius);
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
      soft.dispose();
      blurScene.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        part.geometry.dispose();
        part.material.dispose();
      });
    },
  };
}
