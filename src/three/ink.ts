import { Color, LinearSRGBColorSpace, MeshStandardMaterial, type Texture } from "three";

/**
 * The letters' surface. With `solid` at 0 it is exactly the page's flat ink, so
 * 3D letters and real text look the same; at 1 it is lit like everything else.
 */
export function createInk(environment: Texture, wear: Texture, letterSize: number) {
  const worn = wear.clone();
  worn.repeat.setScalar(1 / (letterSize * 1.6));
  const make = (shine = 1.5, roughness = 0.52, color = "#131313", flat = "#111111") => {
    const uniforms = { solid: { value: 0 }, flatInk: { value: new Color().setStyle(flat, LinearSRGBColorSpace) } };
    const material = new MeshStandardMaterial({
      color,
      roughness,
      metalness: 0,
      envMap: environment,
      envMapIntensity: shine,
      roughnessMap: worn,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float solid; uniform vec3 flatInk;")
        .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.rgb = mix( flatInk, gl_FragColor.rgb, solid );");
    };
    return {
      material,
      /** The page's own colour, shown while it is not solid. */
      flat: uniforms.flatInk.value,
      set solid(value: number) {
        uniforms.solid.value = value;
      },
      clone: make,
      disposeMap: () => worn.dispose(),
    };
  };
  return make();
}
