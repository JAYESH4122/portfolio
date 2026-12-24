import { BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from "three";
import { KEY } from "./studio";

type Point = [number, number];

/** Keeps the part of a convex polygon that is nearer to `a` than to `b`. */
function nearer(polygon: Point[], a: Point, b: Point) {
  const nx = b[0] - a[0];
  const ny = b[1] - a[1];
  const limit = (b[0] ** 2 + b[1] ** 2 - a[0] ** 2 - a[1] ** 2) / 2;
  const side = ([x, y]: Point) => x * nx + y * ny - limit;
  const out: Point[] = [];
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp < 0 !== sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

/** Same numbers every time, so the wall always breaks the same way. */
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** The wall cut into pieces, smallest around the point of impact at y = 0. */
function cut(width: number, bottom: number, top: number, depth: number, pieces: number) {
  const rand = random(41);
  const sites: Point[] = [];
  for (let i = 0; i < pieces; i++) {
    const close = i < pieces * 0.45;
    const y = close ? (rand() + rand() - 1) * width * 2.6 : bottom + rand() * (top - bottom);
    sites.push([(rand() - 0.5) * width, Math.min(top - 1, Math.max(bottom + 1, y))]);
  }
  const wall: Point[] = [[-width / 2, bottom], [width / 2, bottom], [width / 2, top], [-width / 2, top]];
  const data = { position: [] as number[], normal: [] as number[], centre: [] as number[], seed: [] as number[] };
  const z = depth / 2;

  sites.forEach((site, i) => {
    let shape = wall;
    sites.forEach((other, j) => j !== i && (shape = nearer(shape, site, other)));
    if (shape.length < 3) return;
    const seed = [rand(), rand(), rand(), rand()];
    const centre = [
      shape.reduce((sum, p) => sum + p[0], 0) / shape.length,
      shape.reduce((sum, p) => sum + p[1], 0) / shape.length,
    ];
    const push = (points: [number, number, number][], normal: number[]) => {
      for (let k = 1; k < points.length - 1; k++) {
        for (const p of [points[0], points[k], points[k + 1]]) {
          data.position.push(p[0] - centre[0], p[1] - centre[1], p[2]);
          data.normal.push(...normal);
          data.centre.push(...centre);
          data.seed.push(...seed);
        }
      }
    };
    push(shape.map(([x, y]) => [x, y, z]), [0, 0, 1]);
    push([...shape].reverse().map(([x, y]) => [x, y, -z]), [0, 0, -1]);
    shape.forEach((p, k) => {
      const q = shape[(k + 1) % shape.length];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      push(
        [[p[0], p[1], z], [p[0], p[1], -z], [q[0], q[1], -z], [q[0], q[1], z]],
        [(q[1] - p[1]) / length, -(q[0] - p[0]) / length, 0],
      );
    });
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(data.position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(data.normal, 3));
  geometry.setAttribute("centre", new Float32BufferAttribute(data.centre, 2));
  geometry.setAttribute("seed", new Float32BufferAttribute(data.seed, 4));
  return geometry;
}

/**
 * The black border of the hero as a solid wall. `progress` 0 = whole, 1 = every
 * piece has fallen. All movement is worked out from that one number, so scrolling
 * back puts the wall together again.
 */
export function createWall() {
  const uniforms = { progress: { value: 0 }, scale: { value: 1 }, key: { value: KEY } };
  const vertexShader = `
    attribute vec2 centre; attribute vec4 seed;
    uniform float progress, scale;
    varying vec3 vNormal;
    vec3 turn( vec3 p, vec3 axis, float angle ) {
      return p * cos( angle ) + cross( axis, p ) * sin( angle ) + axis * dot( axis, p ) * ( 1.0 - cos( angle ) );
    }
    void main() {
      float far = abs( centre.y ) / scale;
      float near = exp( -far * 5.0 );
      float t = max( 0.0, progress * 1.5 - far * 0.42 );
      vec3 speed = vec3(
        mix( 0.05, 0.62, near ) * ( 0.4 + seed.x ),
        ( seed.y - 0.35 ) * 0.34 + sign( centre.y ) * near * 0.3 * seed.z,
        mix( 0.05, 0.34, near ) * ( seed.w - 0.15 ) );
      vec3 place = vec3( centre, 0.0 ) + scale * ( speed * t * ( 1.6 - 0.6 * min( t, 1.0 ) ) + vec3( 0.0, -1.35 * t * t, 0.0 ) );
      vec3 axis = normalize( seed.xyz - 0.5 );
      float angle = t * ( 1.5 + 6.0 * seed.w );
      vec4 world = modelMatrix * vec4( place + turn( position, axis, angle ), 1.0 );
      vNormal = turn( normal, axis, angle );
      gl_Position = projectionMatrix * viewMatrix * world;
    }`;
  const ink = new ShaderMaterial({
    uniforms,
    vertexShader,
    // Exactly the page's ink when facing front; facets that turn to the light go grey.
    fragmentShader: `
      uniform vec3 key; varying vec3 vNormal;
      void main() {
        float light = dot( normalize( vNormal ), key );
        float tone = 0.0667 + 0.30 * smoothstep( key.z + 0.03, 1.0, light ) - 0.03 * smoothstep( key.z - 0.05, -0.6, light );
        gl_FragColor = vec4( vec3( tone ), 1.0 );
      }`,
    toneMapped: false,
  });
  const mesh = new Mesh(new BufferGeometry(), ink);
  // The same movement seen from the light, so the wall casts one soft shadow like everything else.
  mesh.customDepthMaterial = new ShaderMaterial({ uniforms, vertexShader, fragmentShader: "void main() { gl_FragColor = vec4( 1.0 ); }" });
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  let size = "";

  return {
    mesh,
    uniforms,
    /** Heights are measured from the point of impact. */
    build(width: number, bottom: number, top: number, scale: number, pieces: number) {
      const next = [width, bottom, top, scale, pieces].map(Math.round).join();
      if (next === size) return;
      size = next;
      mesh.geometry.dispose();
      mesh.geometry = cut(width, bottom, top, width * 0.42, pieces);
      uniforms.scale.value = scale;
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.customDepthMaterial?.dispose();
      ink.dispose();
    },
  };
}

/** Where coin `i` is, relative to the impact, in shares of the hero's height. */
export function coinPath(i: number, t: number, position: Vector3) {
  const rand = random(97 + i * 13);
  rand();
  const [a, b, c] = [rand(), rand(), rand()];
  const start = Math.max(0, t * 1.35 - i * 0.03);
  return position.set(
    (0.05 + 0.5 * a) * start * (i % 3 === 0 ? -0.5 : 1),
    (i / 5 - 0.5) * 0.22 + (0.3 + 0.45 * b) * start - 1.25 * start * start,
    -0.06 + (0.1 + 0.14 * c) * Math.min(1, start * 4),
  );
}
