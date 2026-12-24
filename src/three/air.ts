import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";

const vertexShader = `
  varying vec2 vPage; varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4( position, 1.0 );
    vPage = world.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

/**
 * The thin grid on the paper. A shock wave from the bullet bends its lines, so
 * the ripples are seen in the page itself instead of being drawn on top.
 */
export function createPaperGrid() {
  const uniforms = {
    anchor: { value: new Vector2() },
    cell: { value: 90 },
    /** Lowest and highest page position the grid may cover. */
    range: { value: new Vector2(-1e4, 1e4) },
    nose: { value: new Vector2() },
    reach: { value: 1 },
    ripple: { value: 0 },
    opacity: { value: 1 },
    time: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    // Drawn exactly on the page plane, but with a depth behind everything that flies.
    vertexShader: `
      varying vec2 vPage;
      void main() {
        vec4 world = modelMatrix * vec4( position, 1.0 );
        vPage = world.xy;
        gl_Position = projectionMatrix * viewMatrix * world;
        vec4 back = projectionMatrix * viewMatrix * ( world - vec4( 0.0, 0.0, 60.0, 0.0 ) );
        gl_Position.z = back.z / back.w * gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec2 anchor, range, nose; uniform float cell, reach, ripple, opacity, time;
      varying vec2 vPage;
      // Height of the wave trailing a point that moves towards +x.
      float wave( vec2 r, float slope ) {
        float d = abs( r.y ) + r.x * slope;
        float behind = smoothstep( 0.06, -0.2, r.x );
        return sin( d * 17.0 - time * 1.6 ) * exp( -d * d * 7.0 ) * behind * exp( r.x * 0.42 );
      }
      void main() {
        if ( vPage.y < range.x || vPage.y > range.y ) discard;
        vec2 r = ( vPage - nose ) / reach;
        float w = ( wave( r, 0.52 ) + 0.6 * wave( r + vec2( 0.92, 0.0 ), 0.40 ) ) * ripple;
        vec2 bent = vPage + vec2( -0.4, sign( r.y ) * smoothstep( 0.0, 0.12, abs( r.y ) ) ) * w * reach * 0.052;
        vec2 off = abs( fract( ( bent - anchor ) / cell - 0.5 ) - 0.5 ) * cell;
        float line = clamp( 1.05 - min( off.x, off.y ), 0.0, 1.0 );
        float alpha = opacity * ( line * ( 0.13 + 0.2 * abs( w ) ) + 0.075 * max( w, 0.0 ) );
        gl_FragColor = vec4( vec3( 0.067 ), alpha );
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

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
