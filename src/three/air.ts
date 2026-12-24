import { Mesh, PlaneGeometry, ShaderMaterial } from "three";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }`;

/** Thin strands of smoke. They start at the local origin and drift towards -X, one unit long. */
export function createSmoke(seed: number) {
  const uniforms = { opacity: { value: 0 }, time: { value: 0 }, seed: { value: seed } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
      uniform float opacity, time, seed; varying vec2 vUv;
      float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float noise( vec2 p ) {
        vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y );
      }
      void main() {
        float x = 1.0 - vUv.x; float y = vUv.y * 2.0 - 1.0; float sum = 0.0;
        for ( int i = 0; i < 4; i ++ ) {
          float k = float( i ) + seed;
          float centre = x * ( 0.30 * sin( x * 5.0 + k * 2.1 - time * 0.5 ) + 0.13 * sin( x * 13.0 + k * 4.7 - time * 0.9 ) );
          float width = 0.012 + 0.07 * pow( x, 1.25 ) * ( 0.6 + 0.4 * sin( k * 3.0 ) );
          float strand = exp( -pow( ( y - centre ) / width, 2.0 ) );
          sum += strand * ( 0.25 + 0.75 * noise( vec2( x * 9.0 - time * 0.7, y * 5.0 + k * 7.0 ) ) );
        }
        float fade = smoothstep( 0.0, 0.05, x ) * pow( 1.0 - x, 1.3 );
        gl_FragColor = vec4( vec3( 0.12 ), min( sum * 0.34 * fade * opacity, 0.5 ) );
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  return { mesh: new Mesh(new PlaneGeometry(1, 1).translate(-0.5, 0, 0), material), uniforms };
}
