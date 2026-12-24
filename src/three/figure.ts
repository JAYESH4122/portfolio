import { LinearFilter, Mesh, NoColorSpace, PlaneGeometry, ShaderMaterial, Texture, TextureLoader, Vector2 } from "three";

/**
 * The photo as a relief. Every point is pushed towards the camera along its own
 * line of sight, so from the resting camera it is identical to the flat photo.
 */
export async function createFigure(image: HTMLImageElement, cameraDistance: number) {
  const depth = await new TextureLoader().loadAsync("/images/portrait-depth.png");
  depth.colorSpace = NoColorSpace;
  depth.generateMipmaps = false;
  depth.minFilter = LinearFilter;

  const map = new Texture();
  map.colorSpace = NoColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  /** Uses the very file the browser already chose for the <img>, so nothing is downloaded twice. */
  const load = async () => {
    const blob = await (await fetch(image.currentSrc)).blob();
    const bitmap = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "premultiply" });
    map.dispose();
    map.image = bitmap;
    map.needsUpdate = true;
  };
  await image.decode();
  await load();
  const refresh = () => void load();
  image.addEventListener("load", refresh);

  const material = new ShaderMaterial({
    uniforms: {
      map: { value: map },
      depth: { value: depth },
      relief: { value: 0 },
      cameraDistance: { value: cameraDistance },
      centre: { value: new Vector2() },
      size: { value: new Vector2(1, 1) },
    },
    vertexShader: `
      uniform sampler2D depth; uniform float relief; uniform float cameraDistance;
      uniform vec2 centre; uniform vec2 size;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        // Flat at the bottom edge, where the figure meets the black border.
        float z = texture2D( depth, uv ).r * relief * smoothstep( 0.0, 0.22, uv.y );
        vec2 page = centre + position.xy * size + modelMatrix[ 3 ].xy;
        gl_Position = projectionMatrix * viewMatrix * vec4( page * ( cameraDistance - z ) / cameraDistance, z, 1.0 );
      }`,
    fragmentShader: `
      uniform sampler2D map; varying vec2 vUv;
      void main() { gl_FragColor = texture2D( map, vUv, -0.8 ); }`,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
  });

  const mesh = new Mesh(new PlaneGeometry(1, 1, 60, 90), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    set relief(value: number) {
      material.uniforms.relief.value = value;
    },
    /** Lines the relief up with the <img> and returns its height. */
    place(view: DOMRectReadOnly) {
      // Browsers snap images to whole device pixels, so do the same to stay sharp and aligned.
      const snap = (value: number) => Math.round(value * window.devicePixelRatio) / window.devicePixelRatio;
      const rect = image.getBoundingClientRect();
      const [left, top] = [snap(rect.left), snap(rect.top)];
      const box = { left, top, width: snap(rect.right) - left, height: snap(rect.bottom) - top };
      material.uniforms.centre.value.set(
        box.left + box.width / 2 - view.left - view.width / 2,
        view.top + view.height / 2 - box.top - box.height / 2,
      );
      material.uniforms.size.value.set(box.width, box.height);
      return box.height;
    },
    dispose() {
      image.removeEventListener("load", refresh);
      mesh.geometry.dispose();
      material.dispose();
      map.dispose();
      depth.dispose();
    },
  };
}
