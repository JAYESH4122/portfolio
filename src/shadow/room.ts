import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry, MathUtils, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, SphereGeometry,
  SpotLight, Sprite, SpriteMaterial, Vector2, Vector3, type WebGLRenderer,
} from "three";
import type { Rect, View } from "@/three/stage";
import { random } from "@/three/motion";
import { FOV, layoutFor, type Layout, type StopKind } from "./layout";
import { buildPieces, onWall, type Cut } from "./pieces";
import { createDarkStudio, createPieceMaterial, createWallMaterial } from "./surfaces";

/** "camera" – the picture. "lamp" – what the lamp sees. "shadow" – the pieces throw their shadow but are not drawn. */
export type RoomMode = "camera" | "lamp" | "shadow";

/** The cord is this long; the lamp swings on it. */
const CORD = 3.4;
/** How far the lamp starts from its place, in degrees on the cord. */
const SWING = 32;
/** The furthest a pointer can push it. */
const PUSH = 0.34;

const DUST = 130;

/**
 * The cord's two angles for a moment of the swing: heavy, wide, then still. It comes close,
 * goes back once and settles, but never crosses its place on the way, so the shadow comes together once, at the end. At 1 both are exactly 0.
 */
export function swing(p: number): [along: number, across: number] {
  const t = MathUtils.clamp(p, 0, 1);
  const wide = SWING * (1 - MathUtils.smootherstep(t, 0, 1)) ** 1.15;
  const turn = t * Math.PI * 3;
  return [wide * (0.62 + 0.38 * Math.cos(turn)), wide * 0.3 * Math.sin(turn)];
}

function halo() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, "rgb(255 255 255 / 0.9)");
  glow.addColorStop(0.12, "rgb(255 255 255 / 0.32)");
  glow.addColorStop(0.4, "rgb(255 255 255 / 0.06)");
  glow.addColorStop(1, "rgb(255 255 255 / 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

export type RoomOptions = { element: HTMLElement; cut: Cut; kind: StopKind; seed: number; color?: string; mode?: RoomMode; phone: boolean };

/** One stop: wall, pieces, red glass and the lamp. `state.swing` runs from 0 (scrap) to 1 (the shadow). */
export function createRoom(renderer: WebGLRenderer, { element, cut, kind, seed, color = "#ffe0b8", mode = "camera", phone }: RoomOptions) {
  const samples = phone ? 12 : 24;
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 60);
  const studio = createDarkStudio(renderer);

  const wall = createWallMaterial(samples);
  const plane = new Mesh(new PlaneGeometry(44, 34), wall.material);
  plane.receiveShadow = true;
  scene.add(plane);

  const material = createPieceMaterial(samples);
  material.envMap = studio.texture;
  material.envMapIntensity = 0.75;
  const pieces = new Mesh(new BufferGeometry(), material);
  pieces.castShadow = pieces.receiveShadow = true;
  if (mode === "shadow") material.colorWrite = material.depthWrite = false;
  pieces.frustumCulled = false;
  scene.add(pieces);

  const redGlass = new MeshStandardMaterial({ color: "#e5322d", roughness: 0.25, emissive: "#e5322d", emissiveIntensity: 0.42, envMap: studio.texture });
  const glass = new Mesh(new CylinderGeometry(1, 1, 1, 48).rotateX(Math.PI / 2), redGlass);
  glass.visible = mode !== "shadow";
  scene.add(glass);

  // Intensity is set in resize: it depends on how far away the shadow is.
  const light = new SpotLight(color, 1, 0, 0.5, 1, 1);
  light.castShadow = true;
  // The name is wide, so its map is too.
  if (kind === "name") light.shadow.mapSize.set(4096, phone ? 1024 : 2048);
  else light.shadow.mapSize.setScalar(phone ? 2048 : 3072);
  light.shadow.camera.near = 0.25;
  light.shadow.camera.far = 16;
  light.shadow.bias = -0.0006;
  scene.add(light, light.target);

  // The lamp: a bulb in a small steel cup, on a cord.
  const warm = new Color(color);
  const steel = new MeshStandardMaterial({ color: "#1d1b19", roughness: 0.45, metalness: 0.7, envMap: studio.texture, envMapIntensity: 0.7, side: 2 });
  const bulb = new Mesh(new SphereGeometry(0.07, 24, 16), new MeshBasicMaterial({ color: warm.clone().lerp(new Color("#fff"), 0.55).multiplyScalar(1.5), toneMapped: false }));
  const profile = [[0.0, -0.17], [0.03, -0.17], [0.034, -0.1], [0.062, -0.075], [0.09, -0.02], [0.098, 0.028], [0.094, 0.028], [0.084, -0.02]].map(([x, y]) => new Vector2(x, y));
  const cup = new Mesh(new LatheGeometry(profile, 32).rotateX(Math.PI / 2), steel);
  const cord = new Mesh(new CylinderGeometry(0.007, 0.007, 1, 6).translate(0, 0.5, 0), steel);
  const glowMap = halo();
  const glow = new Sprite(new SpriteMaterial({ map: glowMap, color: warm, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
  glow.scale.setScalar(2.1);
  for (const part of [bulb, cup, cord, glow]) {
    part.visible = mode === "camera";
    scene.add(part);
  }

  // Dust is only seen where the light is: inside the cone, away from the lamp.
  const next = random(seed + 5);
  const spots = new BufferGeometry();
  spots.setAttribute("position", new Float32BufferAttribute(Array.from({ length: DUST * 3 }, next), 3));
  const dustUniforms = { time: { value: 0 }, from: { value: new Vector3() }, to: { value: new Vector3() }, tint: { value: warm }, size: { value: 1 } };
  const dustMaterial = new ShaderMaterial({
    uniforms: dustUniforms,
    vertexShader: `uniform float time; uniform vec3 from; uniform vec3 to; uniform float size; varying float vLight;
      void main() {
        vec3 r = position; float t = time * ( 0.006 + 0.01 * r.z );
        vec3 axis = to - from; float along = 0.1 + 0.8 * fract( r.x + t );
        vec3 p = from + axis * along;
        p += ( vec3( fract( r.y + t * 0.7 ), fract( r.z - t * 0.5 ), fract( r.x * 7.3 + r.y ) ) - 0.5 ) * 3.0;
        float cone = dot( normalize( p - from ), normalize( axis ) );
        vLight = smoothstep( 0.9, 0.985, cone ) * smoothstep( 0.1, 0.2, along ) * smoothstep( 0.9, 0.7, along ) * ( 0.25 + 0.75 * fract( r.z * 9.1 ) );
        vec4 view = modelViewMatrix * vec4( p, 1.0 );
        gl_Position = projectionMatrix * view;
        gl_PointSize = size * ( 0.5 + fract( r.y * 5.7 ) ) / - view.z;
      }`,
    fragmentShader: "uniform vec3 tint; varying float vLight; void main() { float d = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( tint, vLight * 0.5 * smoothstep( 0.5, 0.05, d ) ); }",
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const dust = new Points(spots, dustMaterial);
  dust.frustumCulled = false;
  dust.visible = mode === "camera";
  scene.add(dust);

  let layout: Layout;
  let middles: Vector3[] = [];
  let draws = 0;
  /** The part of the light that the shadow map covers while the lamp is in its place. */
  let tight = 1;
  const lamp = new Vector3();
  const up = new Vector3(0, 1, 0);
  const ahead = new Vector3();
  const push = { x: 0, y: 0, vx: 0, vy: 0 };
  const state = { swing: 1, /** Where the pointer wants the lamp, -1 to 1. */ wantX: 0, wantY: 0 };

  const setLamp = () => {
    const rest = layout.lamp;
    const [a, b] = swing(state.swing).map((angle) => Math.sin(MathUtils.degToRad(angle)) * CORD);
    lamp.set(rest.x + layout.way[0] * a - layout.way[1] * b + push.x * PUSH, rest.y + CORD - Math.sqrt(CORD * CORD - a * a - b * b) + push.y * PUSH, rest.z + layout.way[1] * a + layout.way[0] * b);
    light.position.copy(lamp);
    wall.uniforms.lampAt.value.copy(lamp);
    dustUniforms.from.value.copy(lamp);
    dustUniforms.to.value.copy(light.target.position);
    // Sharp only at the very end of the move.
    const off = Math.min(lamp.distanceTo(rest) / 0.55, 1);
    // At rest the shadow map covers just the silhouette, so its texels are small.
    light.shadow.focus = tight + (1 - tight) * MathUtils.smoothstep(off, 0, 0.5);
    light.shadow.radius = 2 + (phone ? 6.5 : 10) * off;
    bulb.position.copy(lamp);
    glow.position.copy(lamp);
    cup.lookAt(light.target.position);
    cup.position.copy(lamp).addScaledVector(cup.getWorldDirection(ahead), -0.035);
    cord.position.copy(lamp);
    const pivot = new Vector3(rest.x, rest.y + CORD, rest.z).sub(lamp);
    cord.scale.y = pivot.length() + 3;
    cord.quaternion.setFromUnitVectors(up, pivot.normalize());
    if (mode === "lamp") {
      camera.position.copy(lamp);
      camera.lookAt(light.target.position);
    }
  };

  const view: View = {
    element,
    resize({ width, height }: Rect) {
      const aspect = width / height;
      const wanted = mode === "camera" ? layoutFor(kind, aspect) : layoutFor(kind, 2);
      if (wanted !== layout) {
        layout = wanted;
        pieces.geometry.dispose();
        const built = buildPieces(cut[layout.pieces], layout, seed);
        pieces.geometry = built.geometry;
        middles = built.middles;
        const spot = onWall(cut.red[0], cut.red[1], layout);
        const share = 0.46;
        glass.position.copy(spot).lerp(layout.lamp, share);
        const radius = cut.red[2] * layout.scale * (1 - share);
        glass.scale.set(radius, radius, 0.035);
        wall.uniforms.glass.value.set(glass.position.x, glass.position.y, glass.position.z, radius);
        light.target.position.set(layout.at.x, layout.at.y, 0);
        const far = layout.lamp.distanceTo(light.target.position);
        const half = (Math.hypot(...cut.size) / 2) * layout.scale;
        // The light covers the whole silhouette with room to spare, and the shadow map just the silhouette.
        const axis = light.target.position.clone().sub(layout.lamp);
        const corners = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].map((y) => onWall(x * cut.size[0], y * cut.size[1], layout).sub(layout.lamp)));
        const reach = Math.max(...corners.map((corner) => corner.angleTo(axis)));
        light.angle = Math.min(reach * 1.32 + 0.03, 1.1);
        const side = new Vector3().crossVectors(axis, up).normalize();
        const over = new Vector3().crossVectors(side, axis).normalize();
        const straight = axis.normalize();
        const spanX = Math.max(...corners.map((c) => Math.abs(c.dot(side) / c.dot(straight))));
        const spanY = Math.max(...corners.map((c) => Math.abs(c.dot(over) / c.dot(straight))));
        const { width: mapWidth, height: mapHeight } = light.shadow.mapSize;
        tight = Math.atan(Math.max(spanY, (spanX * mapHeight) / mapWidth) * 1.04) / light.angle;
        const slant = layout.lamp.z / far;
        light.intensity = (3.0 * far) / slant ** 0.8;
        wall.uniforms.dim.value.set(layout.at.x, layout.at.y, half * 3.1);
        wall.uniforms.flagAt.value = layout.flag ?? -20;
      }
      camera.aspect = aspect;
      const { eye, look, width: wide, height: tall } = layout.camera;
      if (mode === "lamp") {
        const far = layout.lamp.distanceTo(light.target.position);
        const half = (Math.max(cut.size[1], cut.size[0] / aspect) / 2) * layout.scale * 1.16;
        camera.fov = MathUtils.radToDeg(Math.atan(half / far)) * 2;
      } else if (mode === "shadow") {
        // Straight on and close, so the outline can be measured (scripts/shadow-play/measure.js).
        const half = Math.max(cut.size[1], cut.size[0] / aspect) * layout.scale * 0.6;
        camera.position.set(layout.at.x, layout.at.y, half / Math.tan(MathUtils.degToRad(FOV / 2)));
        camera.lookAt(layout.at.x, layout.at.y, 0);
      } else {
        const distance = Math.max(tall, wide / aspect) / 2 / Math.tan(MathUtils.degToRad(FOV / 2));
        camera.position.set(eye[0], eye[1], distance);
        camera.lookAt(look[0], look[1], 0);
        dustUniforms.size.value = height * 0.028;
      }
      camera.updateProjectionMatrix();
      setLamp();
    },
    render(target, time, delta) {
      // The lamp has weight: a pointer pushes it, a spring brings it back.
      for (let left = delta; left > 0; left -= 1 / 120) {
        const step = Math.min(left, 1 / 120);
        push.vx += ((state.wantX - push.x) * 38 - push.vx * 5) * step;
        push.vy += ((state.wantY - push.y) * 38 - push.vy * 5) * step;
        push.x += push.vx * step;
        push.y += push.vy * step;
      }
      setLamp();
      dustUniforms.time.value = time;
      target.render(scene, camera);
      draws = target.info.render.calls;
    },
    dispose() {
      for (const mesh of [plane, pieces, glass, bulb, cup, cord]) mesh.geometry.dispose();
      spots.dispose();
      for (const each of [material, redGlass, steel, bulb.material, glow.material, dustMaterial]) each.dispose();
      glowMap.dispose();
      wall.dispose();
      studio.dispose();
      light.dispose();
    },
  };

  return {
    view,
    state,
    /** The smallest angle, at any piece, between the way to the camera and the way to the lamp's place. */
    angle: () => Math.min(...middles.map((p) => MathUtils.radToDeg(camera.position.clone().sub(p).angleTo(layout.lamp.clone().sub(p))))),
    pieces: () => middles.length,
    draws: () => draws,
  };
}

export type Room = ReturnType<typeof createRoom>;
