import {
  BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, PMREMGenerator, RepeatWrapping,
  Scene, ShaderChunk, SRGBColorSpace, NoColorSpace, TextureLoader, Vector3, Vector4, type WebGLRenderer,
} from "three";

/**
 * A round, even penumbra: three's own five samples show as noise once the edge gets wide.
 * The width comes from `light.shadow.radius`, so the lamp can sharpen the shadow as it settles.
 */
const softShadow = (samples: number) => `
  float softShadow( sampler2DShadow map, vec2 size, float bias, float radius, vec4 coord ) {
    coord.xyz /= coord.w;
    coord.z += bias;
    if ( coord.x < 0.0 || coord.x > 1.0 || coord.y < 0.0 || coord.y > 1.0 || coord.z > 1.0 ) return 1.0;
    float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
    float sum = 0.0;
    for ( int i = 0; i < ${samples}; i ++ ) sum += texture( map, vec3( coord.xy + vogelDiskSample( i, ${samples}, phi ) * radius / size, coord.z ) );
    return sum / float( ${samples} );
  }`;
const lights = ShaderChunk.lights_fragment_begin.replace(
  /getShadow\( spotShadowMap\[ i \][^;]*? \) : 1\.0;/,
  "softShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;",
);

const NOISE = `
  float hash3( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float noise3( vec3 x ) {
    vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( hash3( i ), hash3( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 0 ) ), hash3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
      mix( mix( hash3( i + vec3( 0, 0, 1 ) ), hash3( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 1 ) ), hash3( i + 1.0 ), f.x ), f.y ), f.z );
  }`;

/** The wall. The red glass is a filter in front of the lamp: seen from any point of the wall it covers the lamp or it does not. */
export function createWallMaterial(samples: number) {
  const plaster = new TextureLoader().load("/images/room/plaster.webp");
  plaster.wrapS = plaster.wrapT = RepeatWrapping;
  plaster.colorSpace = NoColorSpace;
  plaster.anisotropy = 8;
  const uniforms = {
    plaster: { value: plaster },
    lampAt: { value: new Vector3(0, 0, 1) },
    /** Middle and radius. The disc hangs parallel to the wall. */
    glass: { value: new Vector4(0, 0, 0.5, 0) },
    /** Middle of the picture and how far the last bit of light reaches. */
    dim: { value: new Vector3(0, 0, 6) },
    flagAt: { value: -20 },
  };
  const material = new MeshStandardMaterial({ color: "#cfc6b8", roughness: 0.96 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoom;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoom = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoom; uniform sampler2D plaster; uniform vec3 lampAt; uniform vec4 glass; uniform vec3 dim; uniform float flagAt;")
      .replace("#include <shadowmap_pars_fragment>", `#include <shadowmap_pars_fragment>${softShadow(samples)}`)
      .replace("#include <color_fragment>", `
        // Two sizes, turned against each other, so the tile never shows.
        vec3 near = texture2D( plaster, vRoom.xy * 0.27 ).rgb;
        vec3 wide = texture2D( plaster, vec2( vRoom.x * 0.8 - vRoom.y * 0.6, vRoom.x * 0.6 + vRoom.y * 0.8 ) * 0.095 + 0.37 ).rgb;
        diffuseColor.rgb *= 0.72 + 0.3 * near.b + 0.22 * wide.b;`)
      .replace("#include <normal_fragment_maps>", `
        normal = normalize( normal + ( viewMatrix * vec4( ( near.xy - 0.5 ) * 0.115 + ( wide.xy - 0.5 ) * 0.13, 0.0, 0.0 ) ).xyz );`)
      .replace("#include <lights_fragment_begin>", lights)
      .replace("#include <opaque_fragment>", `
        vec2 through = vRoom.xy + ( lampAt.xy - vRoom.xy ) * glass.z / lampAt.z;
        float off = length( through - glass.xy );
        float rim = fwidth( off ) + glass.w * 0.05;
        float red = 1.0 - smoothstep( glass.w - rim, glass.w + rim, off );
        outgoingLight = mix( outgoingLight, dot( reflectedLight.directDiffuse, vec3( 0.4 ) ) * vec3( 2.1, 0.075, 0.05 ), red );
        // Below this height the light is flagged off, so text can stand there.
        outgoingLight *= smoothstep( - 0.75, 0.75, vRoom.y - flagAt );
        // What the room gives back: the wall is never quite black.
        outgoingLight += diffuseColor.rgb * vec3( 0.0245, 0.0228, 0.0213 );
        outgoingLight *= 1.0 - 0.86 * smoothstep( 0.25, 1.0, length( vRoom.xy - dim.xy ) / dim.z );
        #include <opaque_fragment>`);
  };
  return { material, uniforms, dispose: () => (plaster.dispose(), material.dispose()) };
}

/** One material for every piece: matte plaster, dark wood and brushed steel, told apart by the `look` attribute. */
export function createPieceMaterial(samples: number) {
  const material = new MeshStandardMaterial({ color: "#ffffff", roughness: 1, metalness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 look; varying vec3 vLook; varying vec3 vSolid;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLook = look; vSolid = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLook; varying vec3 vSolid; ${NOISE}`)
      .replace("#include <shadowmap_pars_fragment>", `#include <shadowmap_pars_fragment>${softShadow(samples)}`)
      .replace("#include <color_fragment>", `
        // Every piece has its own grain: turned and moved by its number.
        float turn = vLook.y * 6.283; vec3 own = vSolid + vLook.y * 31.0;
        own.xy = mat2( cos( turn ), sin( turn ), - sin( turn ), cos( turn ) ) * own.xy;
        own.yz = mat2( cos( turn * 1.7 ), sin( turn * 1.7 ), - sin( turn * 1.7 ), cos( turn * 1.7 ) ) * own.yz;
        float isWood = step( 0.5, vLook.x ) * step( vLook.x, 1.5 ); float isSteel = step( 1.5, vLook.x );
        float near = 1.0 - smoothstep( 0.004, 0.016, length( fwidth( own ) ) ); float fine = mix( 0.5, noise3( own * 70.0 ), near ); float broad = noise3( own * 9.0 );
        float wear = smoothstep( 0.35, 0.8, noise3( own * 26.0 ) ) * vLook.z;
        float ring = noise3( vec3( own.x * 46.0 + broad * 5.0, own.y * 3.0, own.z * 46.0 ) );
        float brush = noise3( vec3( own.x * 150.0, own.y * 5.0, own.z * 150.0 ) );
        vec3 plasterTone = vec3( 0.62, 0.585, 0.53 ) * ( 0.74 + 0.22 * broad + 0.16 * fine ) * ( 0.92 + 0.16 * vLook.y );
        vec3 woodTone = mix( vec3( 0.085, 0.045, 0.026 ), vec3( 0.235, 0.13, 0.072 ), ring * 0.75 + fine * 0.2 );
        vec3 steelTone = vec3( 0.62, 0.61, 0.595 ) * ( 0.68 + 0.42 * brush );
        diffuseColor.rgb = mix( mix( plasterTone, woodTone, isWood ), steelTone, isSteel );
        diffuseColor.rgb *= 1.0 + wear * mix( 0.35, 1.1, isWood );
        float rough = mix( mix( 0.95, 0.62 + 0.2 * ring, isWood ), 0.34 + 0.2 * brush, isSteel );`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = isSteel * 0.6;")
      .replace("#include <normal_fragment_maps>", `
        // Dents and chips, from the slope of the noise itself: screen derivatives would show as blocks.
        vec3 at = vSolid * 38.0 + vLook.y * 31.0; float here = noise3( at );
        vec3 slope = vec3( noise3( at + vec3( 0.2, 0.0, 0.0 ) ), noise3( at + vec3( 0.0, 0.2, 0.0 ) ), noise3( at + vec3( 0.0, 0.0, 0.2 ) ) ) - here;
        normal = normalize( normal - ( viewMatrix * vec4( slope, 0.0 ) ).xyz * mix( mix( 0.34, 0.2, isWood ), 0.08, isSteel ) );`)
      // The sides lie along the light. Dents must not catch it there, or every side gets speckled.
      .replace("#include <lights_fragment_begin>", lights.replace("softShadow( spot", "smoothstep( 0.02, 0.22, dot( nonPerturbedNormal, directLight.direction ) ) * softShadow( spot"));
  };
  return material;
}

/** What the pieces see of a dark studio: next to nothing, and one dim warm wall. It keeps the sides that lie along the light from going black. */
export function createDarkStudio(renderer: WebGLRenderer) {
  const room = new Scene();
  const box = new BoxGeometry();
  const add = (color: string, power: number, position: [number, number, number], size: [number, number, number], side: 0 | 1 = 0) => {
    const mesh = new Mesh(box, new MeshBasicMaterial({ color: new Color().setStyle(color, SRGBColorSpace).multiplyScalar(power), side: side ? BackSide : 0 }));
    mesh.position.set(...position);
    mesh.scale.set(...size);
    room.add(mesh);
  };
  add("#46403a", 1, [0, 0, 0], [30, 30, 30], 1);
  add("#ffdcae", 2.2, [5, 0, -12], [13, 9, 0.2]);
  add("#ffe9cc", 2.4, [-9, 7, 4], [0.2, 5, 5]);
  add("#a9b4c4", 0.7, [12, 3, 9], [0.2, 10, 3]);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  box.dispose();
  return target;
}
