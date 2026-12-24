import { Group, LinearFilter, Mesh, NoColorSpace, PlaneGeometry, ShaderMaterial, Texture, Vector2, Vector3 } from "three";
import { AREA, type Frames } from "./frames";

const vertexShader = `
  uniform vec3 pin; uniform vec2 pinAt; uniform vec3 side; uniform float scale; uniform float bias;
  uniform vec4 area; varying vec2 vUv;
  void main() {
    vUv = uv;
    vec2 at = vec2( mix( area.x, area.y, uv.x ), mix( area.w, area.z, uv.y ) );
    vec3 world = pin + side * ( at.x - pinAt.x ) * scale + vec3( 0.0, ( pinAt.y - at.y ) * scale, 0.0 );
    gl_Position = projectionMatrix * viewMatrix * vec4( world, 1.0 );
    // The whole picture gets the depth of the hand, a little behind or in front of the pistol.
    vec4 depth = projectionMatrix * vec4( 0.0, 0.0, ( viewMatrix * vec4( pin, 1.0 ) ).z + bias, 1.0 );
    gl_Position.z = depth.z / depth.w * gl_Position.w;
  }`;
const fragmentShader = `
  uniform sampler2D even; uniform sampler2D odd; uniform float blend; uniform float opacity; uniform float front; varying vec2 vUv;
  vec4 frame( sampler2D map ) {
    // Half a pixel short of the edge, so the mask next to it does not shine through.
    vec2 vUv = clamp( vUv, 0.002, 0.998 );
    vec4 tone = texture2D( map, vec2( vUv.x * 2.0 / 3.0, vUv.y ) );
    if ( front < 0.5 ) return tone;
    // The mask sits at the top right, at half size.
    return tone * smoothstep( 0.35, 0.65, texture2D( map, vec2( ( 2.0 + vUv.x ) / 3.0, 0.5 + vUv.y / 2.0 ) ).r );
  }
  void main() {
    gl_FragColor = mix( frame( even ), frame( odd ), blend ) * opacity;
    if ( gl_FragColor.a < 0.004 ) discard;
  }`;

/** The figure as a picture that stands upright and faces the camera, in two layers: behind the pistol and in front of it. */
export function createTurnFigure(frames: Frames) {
  const slot = () => {
    const texture = new Texture();
    texture.colorSpace = NoColorSpace;
    texture.flipY = false;
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    return texture;
  };
  const slots = [slot(), slot()];
  const inSlot = [-1, -1];
  const shared = {
    even: { value: slots[0] },
    odd: { value: slots[1] },
    blend: { value: 0 },
    opacity: { value: 1 },
    pin: { value: new Vector3() },
    pinAt: { value: new Vector2() },
    side: { value: new Vector3(1, 0, 0) },
    scale: { value: 1 },
    area: { value: [AREA.left, AREA.right, AREA.top, AREA.bottom] },
  };
  const geometry = new PlaneGeometry(1, 1);
  const layer = (front: number) => {
    const bias = { value: 0 };
    const material = new ShaderMaterial({
      uniforms: { ...shared, front: { value: front }, bias },
      vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false,
    });
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    // Under the flash, the smoke and the stamp.
    mesh.renderOrder = front ? -1 : -2;
    return { mesh, material, bias };
  };
  const [back, front] = [layer(0), layer(1)];
  const group = new Group().add(back.mesh, front.mesh);

  return {
    group,
    /** Shows frame number `at`, blended lightly with its neighbour. Returns the pistol's place in that picture. */
    show(at: number) {
      const from = frames.below(Math.floor(at));
      const to = at > from ? frames.above(Math.min(frames.last, from + 1)) : from;
      const way = to > from ? (at - from) / (to - from) : 0;
      // Mostly one frame at a time; the change itself is short, so there are never two faces for long.
      const mix = Math.min(1, Math.max(0, (way - 0.43) / 0.14));
      const pair = [from, to];
      const place = (i: number, slotIndex: number) => {
        if (inSlot[slotIndex] === i) return;
        inSlot[slotIndex] = i;
        slots[slotIndex].dispose();
        slots[slotIndex].image = frames.images[i];
        slots[slotIndex].needsUpdate = true;
      };
      // Whatever is already on the graphics card stays where it is.
      const first = inSlot[1] === from || inSlot[0] === to ? 1 : 0;
      place(pair[0], first);
      if (mix > 0) place(pair[1], 1 - first);
      shared.blend.value = first ? 1 - mix : mix;
      return frames.hand(from, to, mix);
    },
    /** Puts picture point `at` on world point `pin`. `size` = world units per photo pixel. */
    place(pin: Vector3, at: readonly number[], side: Vector3, size: number, thickness: number) {
      shared.pin.value.copy(pin);
      shared.pinAt.value.set(at[0], at[1]);
      shared.side.value.copy(side);
      shared.scale.value = size;
      back.bias.value = -thickness;
      front.bias.value = thickness;
    },
    set opacity(value: number) {
      shared.opacity.value = value;
    },
    dispose() {
      geometry.dispose();
      [back, front].forEach(({ material }) => material.dispose());
      slots.forEach((texture) => texture.dispose());
    },
  };
}
