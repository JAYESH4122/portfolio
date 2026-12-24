import { MeshStandardMaterial, type Texture } from "three";

/**
 * The letters' surface. With `solid` at 0 it is exactly the page's flat ink, so
 * 3D letters and real text look the same; at 1 it is lit like everything else.
 */
export function createInk(environment: Texture, wear: Texture, letterSize: number) {
  const worn = wear.clone();
  worn.repeat.setScalar(1 / (letterSize * 1.6));
  const make = (shine = 1.5, roughness = 0.52) => {
    const uniforms = { solid: { value: 0 } };
    const material = new MeshStandardMaterial({
      color: "#131313",
      roughness,
      metalness: 0,
      envMap: environment,
      envMapIntensity: shine,
      roughnessMap: worn,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float solid;")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.rgb = mix( vec3( 0.0667 ), gl_FragColor.rgb, solid );");
    };
    return {
      material,
      set solid(value: number) {
        uniforms.solid.value = value;
      },
      clone: make,
      disposeMap: () => worn.dispose(),
    };
  };
  return make();
}
