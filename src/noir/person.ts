import { Group, Mesh, MeshBasicMaterial, NoColorSpace, PlaneGeometry, ShaderMaterial, Texture, Vector2 } from "three";
import type { Window } from "./station";

/** The lamp behind me. It only touches the outline, from inside the cut-out, so nothing glows round it. */
export const RIM = `
  // How open the picture is a little further along: 0 inside, 1 past the outline.
  float openTowards( sampler2D map, vec2 at, vec2 way ) {
    float sum = 0.0;
    for ( int i = 1; i <= 7; i ++ ) sum += 1.0 - texture2D( map, at + way * float( i ) / 7.0 ).a;
    return sum / 7.0;
  }`;

/** The photo on the page as part of the set: graded for the dark, with a thin edge of light on the jacket. */
export async function createPerson(image: HTMLImageElement, window: Window) {
  await image.decode();
  const blob = await (await fetch(image.currentSrc)).blob();
  const bitmap = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "premultiply" });
  const map = new Texture(bitmap);
  map.colorSpace = NoColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const box = window.box(".portrait img");

  const material = new ShaderMaterial({
    uniforms: { map: { value: map }, ratio: { value: new Vector2(1, box.width / box.height) } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `
      uniform sampler2D map; uniform vec2 ratio; varying vec2 vUv;
      ${RIM}
      void main() {
        vec4 seen = texture2D( map, vUv, -0.6 );
        if ( seen.a < 0.01 ) discard;
        // The cut-out's last pixel still holds the bright studio it was taken in.
        float solid = smoothstep( 0.35, 0.95, seen.a );
        vec3 tone = seen.rgb / max( seen.a, 0.001 );
        // Between arm and body a little of that studio is left as well.
        float grey = min( tone.g, mix( 0.34, 1.0, smoothstep( 0.46, 0.6, vUv.y ) ) );
        // The lamp hangs to the right of the camera; the left side and the jacket's end fall off into the dark.
        float fall = mix( 0.62, 1.0, smoothstep( 0.1, 0.75, vUv.x ) ) * smoothstep( -0.02, 0.42, vUv.y );
        float face = smoothstep( 0.64, 0.74, vUv.y );
        vec3 lit = vec3( pow( grey, 1.12 ) ) * mix( fall, 1.0, face * 0.72 ) * vec3( 1.0, 0.975, 0.94 ) * 0.94;
        // Two lamps from behind: a clear one from the right, a faint one from the left.
        float right = openTowards( map, vUv, vec2( 0.017, 0.012 ) * ratio );
        float left = openTowards( map, vUv, vec2( -0.013, 0.010 ) * ratio );
        float near = mix( 1.0, 0.3, face );
        float edge = ( pow( right, 1.5 ) * 0.85 + pow( left, 1.6 ) * 0.42 ) * near * smoothstep( 0.0, 0.3, vUv.y );
        lit += vec3( 1.0, 0.95, 0.87 ) * edge * ( 0.16 + grey * 1.1 );
        gl_FragColor = vec4( lit * solid, solid );
      }`,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(box.width, box.height), material);
  mesh.position.set(box.left + box.width / 2 - window.width / 2, window.height / 2 - box.top - box.height / 2, 0);
  mesh.renderOrder = 20;
  // My shadow is thrown by an unseen twin, cut out along the same line.
  const twin = new Mesh(mesh.geometry, new MeshBasicMaterial({ map, alphaTest: 0.5, colorWrite: false, depthWrite: false }));
  twin.position.copy(mesh.position);
  twin.castShadow = true;
  return {
    group: new Group().add(mesh, twin),
    dispose() {
      map.dispose();
      bitmap.close();
      material.dispose();
      twin.material.dispose();
    },
  };
}
