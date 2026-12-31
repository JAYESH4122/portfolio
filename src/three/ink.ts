import { Color, DoubleSide, FrontSide, LinearSRGBColorSpace, MeshDepthMaterial, MeshStandardMaterial, type Texture } from "three";
import { FIRE, type Burn } from "./fire";

/** Leaves a material out where the fire has been. The shadow has to know about it, too. */
const eaten = (shader: { uniforms: object; vertexShader: string; fragmentShader: string }, burn: Burn) => {
  Object.assign(shader.uniforms, { burnFrom: burn.from, burnSize: burn.size, burnFront: burn.front });
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vBurn;")
    .replace("#include <project_vertex>", "#include <project_vertex>\nvBurn = ( modelMatrix * vec4( transformed, 1.0 ) ).xy;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${FIRE}\nvarying vec2 vBurn; uniform vec2 burnFrom; uniform float burnSize; uniform float burnFront;`)
    .replace("void main() {", `void main() {
      float left = burnFront < -9e4 ? 1e5 : ( scorch( vBurn, burnFrom, burnSize ) - burnFront ) / burnSize;
      if ( left < 0.0 ) discard;`);
};

/**
 * The letters' surface. With `solid` at 0 it is exactly the page's flat ink, so
 * 3D letters and real text look the same; at 1 it is lit like everything else.
 * With `burn` the first one of them can be set on fire; its clones cannot.
 */
export function createInk(environment: Texture, wear: Texture, letterSize: number, burn?: Burn) {
  const worn = wear.clone();
  worn.repeat.setScalar(1 / (letterSize * 1.6));
  const make = (shine = 1.5, roughness = 0.52, color = "#131313", flat = "#111111", fire?: Burn) => {
    const uniforms = { solid: { value: 0 }, flatInk: { value: new Color().setStyle(flat, LinearSRGBColorSpace) } };
    const material = new MeshStandardMaterial({
      color,
      roughness,
      metalness: 0,
      envMap: environment,
      envMapIntensity: shine,
      roughnessMap: worn,
      // Burnt open, a letter is a shell that glows inside.
      side: fire ? DoubleSide : FrontSide,
      shadowSide: FrontSide,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float solid; uniform vec3 flatInk;")
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>
          gl_FragColor.rgb = mix( flatInk, gl_FragColor.rgb, solid );
          ${fire ? `if ( left < 9e4 ) {
            if ( ! gl_FrontFacing ) gl_FragColor.rgb = mix( vec3( 0.07, 0.02, 0.018 ), blaze( 0.25 + 0.5 * noise( vBurn / ( burnSize * 0.1 ) ) ), exp( - left * 2.6 ) );
            float hot = exp( - left * 11.0 );
            gl_FragColor.rgb = mix( gl_FragColor.rgb, blaze( hot * 1.15 - 0.1 ), smoothstep( 0.1, 0.55, hot ) );
          }` : ""}`);
      if (fire) eaten(shader, fire);
    };
    material.customProgramCacheKey = () => (fire ? "ink on fire" : "ink");
    return {
      material,
      /** The page's own colour, shown while it is not solid. */
      flat: uniforms.flatInk.value,
      set solid(value: number) {
        uniforms.solid.value = value;
      },
      clone: (...look: [shine?: number, roughness?: number, color?: string, flat?: string]) => make(...look),
      disposeMap: () => worn.dispose(),
    };
  };
  return make(undefined, undefined, undefined, undefined, burn);
}

/** What a burning letter casts its shadow with. */
export function createBurntShadow(burn: Burn) {
  const material = new MeshDepthMaterial();
  material.onBeforeCompile = (shader) => eaten(shader, burn);
  material.customProgramCacheKey = () => "shadow on fire";
  return material;
}
