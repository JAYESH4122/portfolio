import { FramebufferTexture, Mesh, NoBlending, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, type WebGLRenderer } from "three";
import type { WindowCamera } from "@/three/window-camera";

/**
 * A thin wave in the air: one arc that bends what is behind it and catches a
 * little light. It copies the finished picture and draws only its own band anew.
 */
export function createRipple() {
  const uniforms = {
    picture: { value: null as FramebufferTexture | null },
    size: { value: new Vector2(1, 1) },
    origin: { value: new Vector2() },
    /** The way it goes. Behind the hand, where the face is, there is no wave. */
    heading: { value: new Vector2(-1, 0) },
    radius: { value: 0 },
    band: { value: 1 },
    strength: { value: 0 },
    /** Device pixels per page unit. */
    bend: { value: 1 },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 vPage; void main() { vPage = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `
      uniform sampler2D picture; uniform vec2 size; uniform vec2 origin; uniform vec2 heading;
      uniform float radius; uniform float band; uniform float strength; uniform float bend; varying vec2 vPage;
      void main() {
        vec2 away = vPage - origin; float far = length( away ); vec2 way = away / max( far, 0.001 );
        float s = ( far - radius ) / band;
        float power = strength * smoothstep( 0.5, 0.85, dot( way, heading ) ) * ( 1.0 - smoothstep( 0.0, 1.0, abs( s ) ) );
        if ( power < 0.004 ) discard;
        float wave = sin( s * 3.14159 );
        vec4 seen = texture2D( picture, ( gl_FragCoord.xy - way * wave * power * bend ) / size );
        // A fine dark line in front, a fine light one behind it.
        float dark = 0.2 * power * max( wave, 0.0 ); float light = 0.5 * power * max( -wave, 0.0 );
        seen = mix( seen, vec4( vec3( 0.0667 ), 1.0 ), dark );
        gl_FragColor = mix( seen, vec4( 1.0 ), light );
      }`,
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(12000, 12000), material);
  mesh.frustumCulled = false;
  const scene = new Scene().add(mesh);
  const buffer = new Vector2();

  return {
    place(origin: Vector3, towards: Vector3, band: number) {
      uniforms.origin.value.set(origin.x, origin.y);
      uniforms.heading.value.set(towards.x - origin.x, towards.y - origin.y).normalize();
      uniforms.band.value = band;
    },
    draw(renderer: WebGLRenderer, camera: WindowCamera, radius: number, strength: number) {
      if (strength <= 0) return;
      renderer.getDrawingBufferSize(buffer);
      const { value: old } = uniforms.picture;
      if (!old || old.image.width !== buffer.x || old.image.height !== buffer.y) {
        old?.dispose();
        uniforms.picture.value = new FramebufferTexture(buffer.x, buffer.y);
      }
      uniforms.size.value.copy(buffer);
      uniforms.radius.value = radius;
      uniforms.strength.value = strength;
      uniforms.bend.value = uniforms.band.value * 0.28 * renderer.getPixelRatio();
      renderer.copyFramebufferToTexture(uniforms.picture.value!);
      const { autoUpdate } = renderer.shadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.render(scene, camera);
      renderer.shadowMap.autoUpdate = autoUpdate;
    },
    dispose() {
      uniforms.picture.value?.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
