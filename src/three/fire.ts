import {
  CanvasTexture, Color, DynamicDrawUsage, Euler, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ramp } from "./motion";

const { clamp } = MathUtils;

/**
 * Everything burns by the same rule: a front runs outwards from one point, faster upwards than
 * down, and noise makes it ragged. `scorch` below is the same in JavaScript, so ashes come
 * loose exactly where the shader eats something away.
 */
export const FIRE = `
  float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  float noise( vec2 p ) {
    vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
  }
  float fbm( vec2 p ) { return 0.533 * noise( p ) + 0.267 * noise( p * 2.03 + 17.0 ) + 0.133 * noise( p * 4.1 + 41.0 ) + 0.067 * noise( p * 8.3 + 73.0 ); }
  float scorch( vec2 p, vec2 from, float size ) {
    vec2 q = p - from; q.y *= q.y > 0.0 ? 0.74 : 1.15;
    return length( q ) + ( fbm( p / size + 100.0 ) - 0.5 ) * size * 1.7 + ( noise( p / ( size * 0.13 ) + 300.0 ) - 0.5 ) * size * 0.16;
  }
  // From the outside of a flame to its heart.
  vec3 blaze( float h ) {
    vec3 c = mix( vec3( 0.55, 0.05, 0.04 ), vec3( 0.83, 0.13, 0.08 ), smoothstep( 0.0, 0.25, h ) );
    c = mix( c, vec3( 0.98, 0.36, 0.1 ), smoothstep( 0.22, 0.5, h ) );
    c = mix( c, vec3( 1.0, 0.7, 0.3 ), smoothstep( 0.48, 0.74, h ) );
    return mix( c, vec3( 1.0, 0.95, 0.78 ), smoothstep( 0.72, 1.0, h ) );
  }`;

const fract = (value: number) => value - Math.floor(value);
const hash = (x: number, y: number) => {
  let [a, b, c] = [fract(x * 0.1031), fract(y * 0.1031), fract(x * 0.1031)];
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  [a, b, c] = [a + d, b + d, c + d];
  return fract((a + b) * c);
};
const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j].map((v) => v * v * (3 - 2 * v));
  const low = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * f;
  const high = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * f;
  return low + (high - low) * g;
};
const fbm = (x: number, y: number) =>
  0.533 * noise(x, y) + 0.267 * noise(x * 2.03 + 17, y * 2.03 + 17) + 0.133 * noise(x * 4.1 + 41, y * 4.1 + 41) + 0.067 * noise(x * 8.3 + 73, y * 8.3 + 73);
/** How far the front has to run to reach a point. */
export function scorch(x: number, y: number, from: { x: number; y: number }, size: number) {
  const up = y - from.y;
  return Math.hypot(x - from.x, up * (up > 0 ? 0.74 : 1.15)) + (fbm(x / size + 100, y / size + 100) - 0.5) * size * 1.7 + (noise(x / (size * 0.13) + 300, y / (size * 0.13) + 300) - 0.5) * size * 0.16;
}

/** A fire: where it starts, how ragged it is, and how far it has come. Shared by all shaders it eats through. */
export type Burn = { from: { value: Vector2 }; size: { value: number }; front: { value: number } };
export const createBurn = (): Burn => ({ from: { value: new Vector2() }, size: { value: 100 }, front: { value: -1e5 } });

const flat = "varying vec2 vPage; void main() { vec4 at = modelMatrix * vec4( position, 1.0 ); vPage = at.xy; gl_Position = projectionMatrix * viewMatrix * at; }";

/** The red wall behind him, on fire: charred along the front, with flames where it has just been. */
export function createWall(red: string) {
  const burn = createBurn();
  const uniforms = { from: burn.from, size: burn.size, front: burn.front, time: { value: 0 }, red: { value: new Vector3(...hex(red)) }, high: { value: 90 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: flat,
    fragmentShader: `${FIRE}
      uniform vec2 from; uniform float size; uniform float front; uniform float time; uniform vec3 red; uniform float high; varying vec2 vPage;
      void main() {
        if ( front < -9e4 ) { gl_FragColor = vec4( red, 1.0 ); return; }
        float gone = front - scorch( vPage, from, size );
        if ( gone < 0.0 ) {
          float near = - gone / size;
          vec3 c = mix( red, vec3( 0.1, 0.03, 0.025 ), 1.0 - smoothstep( 0.05, 0.42, near ) );
          c = mix( c, blaze( 1.0 - near * 9.0 ), 1.0 - smoothstep( 0.03, 0.1, near ) );
          gl_FragColor = vec4( c, 1.0 );
          return;
        }
        // Flames stand on whatever still burns below them.
        float under = scorch( vPage - vec2( 0.0, high * 0.55 ), from, size ) - front;
        float edge = 1.0 - gone / high;
        float heat = max( edge, 0.75 * ( 1.0 - abs( under ) / ( high * 0.8 ) ) );
        float bend = noise( vec2( vPage.x / ( high * 0.5 ), vPage.y / ( high * 0.7 ) - time * 1.4 ) );
        float lick = fbm( vec2( vPage.x / ( high * 0.2 ) + bend * 1.6, vPage.y / ( high * 0.8 ) - time * 2.1 ) );
        float h = heat * 0.95 + ( lick - 0.5 ) * 2.1 - 0.42;
        if ( h < 0.01 ) discard;
        gl_FragColor = vec4( blaze( h * 0.95 ), smoothstep( 0.0, 0.16, h ) );
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.renderOrder = -5;
  return {
    mesh,
    burn,
    place(area: { left: number; right: number; top: number; bottom: number }, behind: number, distance: number, high: number) {
      const k = 1 + behind / distance;
      mesh.position.set(((area.left + area.right) / 2) * k, ((area.top + area.bottom) / 2) * k, -behind);
      mesh.scale.set((area.right - area.left) * k, (area.top - area.bottom) * k, 1);
      uniforms.high.value = high;
    },
    set time(value: number) {
      uniforms.time.value = value;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

/** The fire that runs over the name: flames as high as the letters and higher, wherever the front has just been. */
export function createBlaze(burn: Burn) {
  const uniforms = { from: burn.from, size: burn.size, front: burn.front, time: { value: 0 }, ground: { value: 0 }, high: { value: 100 }, power: { value: 1 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: flat,
    fragmentShader: `${FIRE}
      uniform vec2 from; uniform float size; uniform float front; uniform float time; uniform float ground; uniform float high; uniform float power; varying vec2 vPage;
      void main() {
        float up = ( vPage.y - ground ) / high;
        // What burns up here was lit further down.
        vec2 root = vec2( vPage.x, min( vPage.y, ground + high * 0.55 ) );
        float gone = ( front - scorch( root, from, size ) ) / high;
        float heat = smoothstep( -0.16, 0.12, gone ) * ( 1.0 - smoothstep( 0.12, 0.72, gone ) ) * power;
        // Tongues: narrow, drawn out upwards, and bent by a slower swirl.
        float bend = ( noise( vec2( vPage.x / ( high * 0.3 ), vPage.y / ( high * 0.45 ) - time * 1.5 ) ) - 0.5 ) * 0.42 * ( 1.0 + min( max( up, 0.0 ), 0.8 ) );
        float lick = fbm( vec2( vPage.x / ( high * 0.115 ) + bend * 2.6, vPage.y / ( high * 0.5 ) - time * 2.3 ) );
        float h = heat * ( 1.36 - max( up, 0.0 ) * 0.74 - max( up - 0.9, 0.0 ) * 0.8 ) + ( lick - 0.5 ) * 2.5 - 0.6 - max( - up - 0.02, 0.0 ) * 22.0;
        if ( h < 0.01 || heat < 0.02 ) discard;
        gl_FragColor = vec4( blaze( h * 0.9 ), smoothstep( 0.0, 0.14, h ) );
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.renderOrder = 4;
  mesh.visible = false;
  return {
    mesh,
    place({ left, right, top, bottom }: { left: number; right: number; top: number; bottom: number }, z: number) {
      const tall = top - bottom;
      mesh.position.set((left + right) / 2, bottom + 1.2 * tall, z);
      mesh.scale.set(right - left + 2.4 * tall, 2.6 * tall, 1);
      uniforms.ground.value = bottom;
      uniforms.high.value = tall;
    },
    update(time: number, power: number) {
      mesh.visible = power > 0;
      uniforms.time.value = time;
      uniforms.power.value = power;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

/** One flame, one unit high, standing on its origin. It always stands upright, however its lighter is held. */
export function createFlame() {
  const uniforms = { time: { value: 0 }, power: { value: 0 }, lean: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `${FIRE}
      uniform float time; uniform float power; uniform float lean; varying vec2 vUv;
      void main() {
        float y = vUv.y / max( power, 0.001 );
        if ( y > 1.0 ) discard;
        float x = ( vUv.x - 0.5 ) * 2.0;
        x -= lean * y * y + ( noise( vec2( y * 1.7 - time * 2.1, 3.0 ) ) - 0.5 ) * 0.75 * y;
        float lick = fbm( vec2( x * 2.4, y * 2.6 - time * 2.7 ) );
        float wide = 0.98 * pow( y + 0.015, 0.42 ) * pow( 1.0 - y, 0.95 ) * ( 0.72 + 0.6 * lick );
        float h = 1.0 - abs( x ) / max( wide, 0.001 );
        if ( h < 0.0 ) discard;
        gl_FragColor = vec4( blaze( h * 1.12 + 0.12 - y * 0.42 ), smoothstep( 0.0, 0.2, h ) * smoothstep( 0.0, 0.05, y ) );
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(new PlaneGeometry(0.62, 1).translate(0, 0.5, 0), material);
  mesh.renderOrder = 5;
  mesh.visible = false;
  return {
    mesh,
    update(time: number, power: number, lean: number) {
      mesh.visible = power > 0.01;
      uniforms.time.value = time;
      uniforms.power.value = power;
      uniforms.lean.value = lean;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

/** Warm light on the wall. One unit wide. */
export function createGlow(color = "226,74,34", order = -3) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const shade = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 10; i++) shade.addColorStop(i / 10, `rgba(${color},${(0.5 + 0.5 * Math.cos((Math.PI * i) / 10)) ** 1.6})`);
  context.fillStyle = shade;
  context.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas);
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.renderOrder = order;
  return {
    mesh,
    set strength(value: number) {
      mesh.visible = value > 0.004;
      mesh.material.opacity = value;
    },
    dispose() {
      [map, mesh.geometry, mesh.material].forEach((item) => item.dispose());
    },
  };
}

/** A spark: where and when it comes loose, how it flies, how long it glows, in moments of the story. */
export type Spark = { x: number; y: number; z: number; start: number; life: number; vx: number; vy: number; vz: number; fall: number; size: number; swirl: number;
  /** Given, it rises again and again, so many times per second, while the moment lies within its life. */
  rate?: number;
};
const HOT = new Color("#ffd58a");
const WARM = new Color("#f0481c");
const DEAD = new Color("#2a1512");

/** Sparks, each worked out from the moment alone, so they fly back when the story does. */
export function createSparks(most: number) {
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ side: 2, toneMapped: false }), most);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  let sparks: Spark[] = [];
  const [place, scale] = [new Vector3(), new Vector3()];
  const turn = new Quaternion();
  const euler = new Euler();
  const matrix = new Matrix4();
  const color = new Color();
  return {
    mesh,
    set(next: Spark[]) {
      sparks = next.slice(0, most);
      mesh.count = sparks.length;
    },
    update(t: number, time = 0) {
      let any = false;
      sparks.forEach((spark, i) => {
        const life = (t - spark.start) / spark.life;
        const u = spark.rate ? fract(time * spark.rate + spark.swirl) : life;
        if (life <= 0 || life >= 1) {
          mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
          return;
        }
        any = true;
        const go = 1 - (1 - u) ** 1.8;
        place.set(spark.x + spark.vx * go + Math.sin(u * 9 + spark.swirl) * spark.size * 2.4 * u, spark.y + spark.vy * go - spark.fall * u * u, spark.z + spark.vz * go);
        turn.setFromEuler(euler.set(u * 7 + spark.swirl, u * 5, spark.swirl));
        scale.setScalar(spark.size * (spark.rate ? Math.sin(Math.PI * life) ** 0.5 : 1) * clamp(u * 12, 0, 1) * (1 - ramp(u, 0.55, 1)));
        mesh.setMatrixAt(i, matrix.compose(place, turn, scale));
        mesh.setColorAt(i, u < 0.4 ? color.lerpColors(HOT, WARM, u / 0.4) : color.lerpColors(WARM, DEAD, (u - 0.4) / 0.6));
      });
      mesh.visible = any;
      if (!any) return;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}

function hex(color: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) as [number, number, number];
}

/** The red full stop, on fire: a glowing block with a flame on it. Cold it is exactly the page's full stop. */
export function createEmber(red: string) {
  const uniforms = { red: { value: new Vector3(...hex(red)) }, hot: { value: 0 }, time: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: "varying vec3 vAt; varying vec3 vNormal2; void main() { vAt = position; vNormal2 = normalize( normalMatrix * normal ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `${FIRE}
      uniform vec3 red; uniform float hot; uniform float time; varying vec3 vAt; varying vec3 vNormal2;
      void main() {
        vec3 cold = red * ( 0.55 + 0.45 * smoothstep( 0.2, 0.95, vNormal2.z ) );
        vec2 p = vAt.xy * 3.2 + vAt.z * 2.0;
        // A dark crust with the heat showing through its cracks.
        float crack = fbm( p + vec2( 4.0, - time * 0.22 ) );
        vec3 glow = mix( vec3( 0.2, 0.035, 0.025 ), blaze( 0.16 + 0.72 * smoothstep( 0.42, 0.78, crack ) ), smoothstep( 0.3, 0.5, crack ) );
        gl_FragColor = vec4( mix( cold, glow, hot ), 1.0 );
      }`,
    toneMapped: false,
  });
  const block = new Mesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.035), material);
  block.castShadow = true;
  const flame = createFlame();
  const group = new Group().add(block, flame.mesh);
  return {
    group,
    /** `hot` = the block, `power` = its flame, which leans by `lean`. */
    pose(w: number, h: number, d: number, hot: number, power: number, lean: number, time: number) {
      block.scale.set(w, h, d);
      uniforms.hot.value = hot;
      uniforms.time.value = time;
      flame.mesh.position.set(0, h * 0.18, d * 0.55);
      flame.mesh.scale.set(Math.max(w, h) * 2.9, Math.max(w, h) * 3.1, 1);
      flame.update(time, power, lean);
    },
    dispose() {
      block.geometry.dispose();
      material.dispose();
      flame.dispose();
    },
  };
}
