import {
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  AddEquation,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  NoColorSpace,
  NoToneMapping,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector2,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  LinearSRGBColorSpace,
  type BufferGeometry,
  type InstancedBufferGeometry,
  type Texture,
} from "three";
import { PIXEL_RATIO, SHOT_AT } from "./config";
import { createDust } from "./dust";
import { CAMERA_DISTANCE, createPose, createStage, PERSON_Z, type Stage } from "./film";
import { computeLayout, PHOTO, type Char, type Layout } from "./layout";
import { createLetterGeometry } from "./letters";
import { ramp } from "./motion";
import { createPencilGeometry, createPencilMaterial, PENCIL_LENGTH } from "./pencil";
import * as glsl from "./shaders";

const LETTER_DEPTH = 1;
/** Depth the geometry is built with, at cap height 1, so bevels stay in proportion. */
const UNIT_DEPTH = 0.27;
const WALL_Z = -2;
/** The baked portrait shadow covers this much more than the photo itself. */
const MASK_MARGIN = 1.4;
const PHOTO_URL = "/hero/portrait-cutout.webp";

const SHARDS = 14;

export interface HeroScene {
  /** The one value that drives everything, 0 to 1. */
  setProgress(progress: number): void;
  /** Stops all drawing while the hero is off screen. */
  setVisible(visible: boolean): void;
  /** Draws every frame and reports on it, for ?debug=1. */
  setMonitor(callback?: (stats: { ms: number; calls: number; tier: number; progress: number }) => void): void;
  dispose(): void;
}

interface Options {
  /** Called with false if the GPU context is lost, true when a frame is on screen. */
  onReady(ready: boolean): void;
  /** The smoothed progress, whenever it changes, so the HTML moves with the scene. */
  onProgress(progress: number): void;
  progress: number;
  reducedMotion: boolean;
  /** Keep every effect on, however slow. For screenshots. */
  lockQuality: boolean;
}

export async function createHeroScene(host: HTMLElement, options: Options): Promise<HeroScene> {
  const { onReady, onProgress, reducedMotion, lockQuality } = options;
  const compact = window.matchMedia("(pointer: coarse), (max-width: 767px)").matches;

  // Throws when WebGL is unavailable; the caller keeps the still image.
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.toneMapping = NoToneMapping;

  let photo: Texture;
  try {
    const loader = new TextureLoader();
    photo = await loader.loadAsync(PHOTO_URL);
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  photo.colorSpace = NoColorSpace;
  photo.premultiplyAlpha = true;
  photo.minFilter = LinearMipmapLinearFilter;
  photo.anisotropy = 4;

  const scene = new Scene();
  const camera = new PerspectiveCamera(23, 1, 0.1, 100);

  const shadowTarget = new WebGLRenderTarget(1024, 512, { depthBuffer: false });
  const shadowScratch = shadowTarget.clone();
  const maskTarget = new WebGLRenderTarget(192, 256, { depthBuffer: false });
  const maskScratch = maskTarget.clone();
  for (const t of [shadowTarget, shadowScratch, maskTarget, maskScratch]) {
    t.texture.minFilter = LinearFilter;
  }

  const shared = {
    uPersonMask: { value: maskTarget.texture },
    uPersonRect: { value: new Vector4(0, 0, 1, 1) },
    uPersonZ: { value: PERSON_Z },
    uFrameCenter: { value: new Vector2() },
    uFrameSize: { value: new Vector2(1, 1) },
    uShadow: { value: shadowTarget.texture },
    uShadowRect: { value: new Vector4(0, 0, 1, 1) },
    uWallZ: { value: WALL_Z },
    uGraze: { value: new Vector2() },
    uDepth: { value: LETTER_DEPTH },
    uAmbient: { value: 1 },
    uPool: { value: 0 },
    uPoolAt: { value: new Vector3() },
    uPoolSize: { value: 3 },
    uFlash: { value: 0 },
    uPencilLight: { value: 1 },
    uHole: { value: new Vector4(0, 0, 0, 0) },
    uPhoto: { value: photo },
    uPhotoRect: { value: new Vector4(0, 0, 1, 1) },
    uDust: { value: 0 },
    uDustAlpha: { value: 0 },
    uPathY: { value: 0 },
    uScale: { value: 1 },
    uTime: { value: 0 },
    uPixel: { value: 0.001 },
    uLineWidth: { value: 4 },
    uLineRange: { value: new Vector2() },
  };

  const letterMaterial = new ShaderMaterial({
    vertexShader: glsl.letterVertex,
    fragmentShader: glsl.letterFragment,
    uniforms: { ...shared, uBroken: { value: 0 } },
  });
  const brokenMaterial = new ShaderMaterial({
    vertexShader: glsl.letterVertex,
    fragmentShader: glsl.letterFragment,
    uniforms: { ...shared, uBroken: { value: 1 } },
  });
  const wallMaterial = new ShaderMaterial({
    vertexShader: glsl.wallVertex,
    fragmentShader: glsl.wallFragment,
    uniforms: shared,
  });
  const personMaterial = new ShaderMaterial({
    vertexShader: glsl.personVertex,
    fragmentShader: glsl.personFragment,
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  const shadowMaterial = new ShaderMaterial({
    vertexShader: glsl.shadowVertex,
    fragmentShader: glsl.shadowFragment,
    uniforms: shared,
    blending: NoBlending,
    depthTest: false,
  });

  const plane = new PlaneGeometry(1, 1);
  const wall = new Mesh(plane, wallMaterial);
  wall.position.z = WALL_Z;
  wall.scale.set(80, 60, 1);
  const person = new Mesh(plane, personMaterial);
  const letters = new Group();
  person.renderOrder = 2;
  /** Everything that moves. Left out of the baked shadows. */
  const actors = new Group();
  scene.add(wall, letters, person, actors);

  const pencil = new Mesh(createPencilGeometry(), createPencilMaterial(shared));
  pencil.material.side = DoubleSide;
  pencil.frustumCulled = false;

  const dust = createDust(photo.image as HTMLImageElement, compact ? 4000 : 12000, shared);

  const line = new Mesh(
    new PlaneGeometry(1, 1) as BufferGeometry,
    new ShaderMaterial({ vertexShader: glsl.lineVertex, fragmentShader: glsl.lineFragment, uniforms: shared, side: DoubleSide }),
  );
  line.frustumCulled = false;

  const bore = new Mesh(
    new CylinderGeometry(1, 1, 1, 104, 1, true),
    new ShaderMaterial({ vertexShader: glsl.boreVertex, fragmentShader: glsl.boreFragment, uniforms: shared, side: DoubleSide }),
  );
  bore.frustumCulled = false;

  const shards = new InstancedMesh(
    new CylinderGeometry(1, 1.12, 0.5, 3, 1),
    new ShaderMaterial({ vertexShader: glsl.shardVertex, fragmentShader: glsl.shardFragment, uniforms: shared, side: DoubleSide }),
    SHARDS,
  );
  shards.frustumCulled = false;
  actors.add(pencil, dust, line, bore, shards);

  const geometries = new Map<Char, BufferGeometry>();

  // ─── Baking ──────────────────────────────────────────────────────────────
  const blitScene = new Scene();
  const blitQuad = new Mesh(new PlaneGeometry(2, 2));
  blitQuad.frustumCulled = false;
  blitScene.add(blitQuad);
  const alphaMaterial = new ShaderMaterial({
    vertexShader: glsl.blitVertex,
    fragmentShader: glsl.alphaFragment,
    uniforms: { uSource: { value: photo }, uMargin: { value: MASK_MARGIN } },
    blending: NoBlending,
    depthTest: false,
  });
  const blurMaterial = new ShaderMaterial({
    vertexShader: glsl.blitVertex,
    fragmentShader: glsl.blurFragment,
    uniforms: { uSource: { value: null as Texture | null }, uStep: { value: new Vector2() } },
    blending: NoBlending,
    depthTest: false,
  });

  function blur(target: WebGLRenderTarget, scratch: WebGLRenderTarget, x: number, y: number) {
    blitQuad.material = blurMaterial;
    const passes = [
      [target, scratch, x, 0],
      [scratch, target, 0, y],
    ] as const;
    for (const [from, to, dx, dy] of passes) {
      blurMaterial.uniforms.uSource.value = from.texture;
      blurMaterial.uniforms.uStep.value.set(dx, dy);
      renderer.setRenderTarget(to);
      renderer.render(blitScene, camera);
    }
    renderer.setRenderTarget(null);
  }

  /** Nothing that casts a shadow moves, so shadows are drawn once per layout. */
  function bakeShadows(layout: Layout) {
    blitQuad.material = alphaMaterial;
    renderer.setRenderTarget(maskTarget);
    renderer.render(blitScene, camera);
    blur(maskTarget, maskScratch, 0.0054, 0.0054 * (PHOTO.width / PHOTO.height));

    const xs = layout.letters.map((l) => l.x);
    const ys = layout.letters.flatMap((l) => [l.y, l.y + l.size]);
    const width = Math.max(...xs) - Math.min(...xs) + 6;
    const height = Math.max(...ys) - Math.min(...ys) + 5;
    shared.uShadowRect.value.set(
      (Math.max(...xs) + Math.min(...xs)) / 2 + 0.5,
      (Math.max(...ys) + Math.min(...ys)) / 2 - 0.5,
      width,
      height,
    );
    scene.overrideMaterial = shadowMaterial;
    wall.visible = person.visible = actors.visible = false;
    renderer.setRenderTarget(shadowTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    wall.visible = person.visible = actors.visible = true;
    const softness = 0.0085; // world units per blur tap
    blur(shadowTarget, shadowScratch, softness / width, softness / height);
  }

  let tier = 0;

  // ─── Layout ──────────────────────────────────────────────────────────────
  let layoutKey = "";
  let stage: Stage | null = null;

  function applyLayout(layout: Layout, width: number, height: number) {
    letters.clear();
    layout.letters.forEach(({ char, x, y, size }, i) => {
      // Depth is the same for every letter whatever its size.
      let geometry = geometries.get(char);
      if (!geometry) {
        geometry = createLetterGeometry(char, UNIT_DEPTH);
        geometries.set(char, geometry);
      }
      const mesh = new Mesh(geometry, i === layout.letters.length - 1 ? brokenMaterial : letterMaterial);
      mesh.position.set(x, y, 0);
      mesh.scale.set(size, size, LETTER_DEPTH / UNIT_DEPTH);
      mesh.frustumCulled = false; // the shadow bake uses its own projection
      letters.add(mesh);
    });

    // Uniform scale only: the photo is never stretched.
    const k = (CAMERA_DISTANCE - PERSON_Z) / CAMERA_DISTANCE;
    const s = layout.person.scale * k;
    const eyeX = layout.person.x * k;
    const eyeY = layout.cameraY + (layout.person.eyeY - layout.cameraY) * k;
    person.scale.set(PHOTO.width * s, PHOTO.height * s, 1);
    person.position.set(
      eyeX + (PHOTO.width / 2 - PHOTO.eyeX) * s,
      eyeY - (PHOTO.height / 2 - PHOTO.eyeY) * s,
      PERSON_Z,
    );
    shared.uPersonRect.value.set(
      person.position.x,
      person.position.y,
      person.scale.x * MASK_MARGIN,
      person.scale.y * MASK_MARGIN,
    );
    shared.uPhotoRect.value.set(person.position.x, person.position.y, person.scale.x, person.scale.y);
    const first = layout.letters[0];
    shared.uGraze.value.set(first.x - first.size * 0.2, first.y + first.size);

    stage = createStage(layout, { x: eyeX, y: eyeY, unitsPerPixel: s }, { width, height });
    line.geometry.dispose();
    line.geometry = stage.path.geometry;
    pencil.scale.setScalar(stage.pencilRadius);
    shared.uPathY.value = stage.pathY;
    shared.uScale.value = layout.stacked ? 0.7 : 1;
    shared.uPoolSize.value = layout.stacked ? 2.1 : 3.1;
    scene.updateMatrixWorld(true);
  }

  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    const full = Math.min(PIXEL_RATIO.max, Math.max(PIXEL_RATIO.min, window.devicePixelRatio || 1));
    const ratio = tier >= 3 ? PIXEL_RATIO.min : full;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height);

    const aspect = width / height;
    const layout = computeLayout(aspect, height);
    camera.aspect = aspect;
    camera.fov = (2 * Math.atan(layout.viewHeight / 2 / CAMERA_DISTANCE) * 180) / Math.PI;
    camera.position.set(0, layout.cameraY, CAMERA_DISTANCE);
    camera.updateProjectionMatrix();
    shared.uFrameCenter.value.set(0, layout.cameraY);
    shared.uFrameSize.value.set(layout.viewHeight * aspect, layout.viewHeight);

    shared.uPixel.value = layout.viewHeight / CAMERA_DISTANCE / (height * ratio);
    shared.uLineWidth.value = 2.2 * ratio;
    frameTarget.setSize(Math.round(width * ratio), Math.round(height * ratio));
    air.uniforms.uAspect.value = aspect;

    const key = JSON.stringify([layout, width, height]);
    if (key !== layoutKey) {
      layoutKey = key;
      applyLayout(layout, width, height);
      bakeShadows(layout);
    }
    moved = true;
    invalidate();
  }

  // ─── The film: scene state is a pure function of progress ───────────────
  const pose = createPose();
  const forward = new Vector3();
  const tail = new Vector3();
  const xAxis = new Vector3(1, 0, 0);
  const spin = new Quaternion();
  const matrix = new Matrix4();
  const at = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  const axis = new Vector3();

  function placeShards(amount: number) {
    if (!stage) return;
    for (let i = 0; i < SHARDS; i++) {
      // Evenly spread, unevenly sized: a few clean pieces, not a cloud.
      const a = i * 2.39996 + 0.4;
      const h = (n: number) => {
        const v = Math.sin((i + 1) * n) * 43758.5453;
        return v - Math.floor(v);
      };
      const out = 0.5 + h(12.9) * 1.7;
      const r = stage.holeRadius;
      at.set(Math.cos(a) * r * (0.75 + out * 1.9 * amount), Math.sin(a) * r * (0.75 + out * 1.9 * amount), 0.05 + (0.6 + h(39.3) * 5.2) * r * amount);
      at.x += r * 1.2 * amount;
      at.y -= r * 1.5 * amount * amount;
      at.add(stage.hole);
      axis.set(h(3.1) - 0.5, h(5.7) - 0.5, h(9.2) - 0.5).normalize();
      turn.setFromAxisAngle(axis, h(7.7) * 6 + amount * (1.5 + h(4.4) * 3));
      const scale = r * (0.09 + 0.19 * h(21.7) ** 2);
      size.set(scale, scale * 0.9, scale * (0.6 + h(2.2)));
      shards.setMatrixAt(i, matrix.compose(at, turn, size));
    }
    shards.instanceMatrix.needsUpdate = true;
  }

  function direct(p: number, seconds: number) {
    if (!stage) return;
    if (reducedMotion) {
      stage.pose(0, pose);
      pose.ambient = pose.pencilLight = 1 - ramp(p, 0.35, 0.8);
      pose.drift = 0;
    } else {
      stage.pose(p, pose);
    }

    const { camera: eye, target } = pose;
    const k = shared.uScale.value;
    camera.position.copy(eye);
    camera.position.x += k * pose.drift * (0.16 * Math.sin(seconds * 0.23) + 0.3 * pointer.x);
    camera.position.y += k * pose.drift * (0.07 * Math.sin(seconds * 0.31 + 1) - 0.16 * pointer.y);
    camera.lookAt(target);
    // The kick: up fast, straight back down, gone in 0.3s. Under one degree.
    const since = Math.abs(seconds - shotTime);
    const kick = since < 0.3 ? Math.min(1, since / 0.035) * (1 - since / 0.3) ** 2 : 0;
    camera.rotateX(kick * 0.0125);
    camera.updateMatrixWorld();
    shared.uFlash.value = since < 0.42 ? Math.min(1, since / 0.05) * (1 - since / 0.42) ** 2 : 0;

    shared.uTime.value = seconds;
    shared.uAmbient.value = pose.ambient;
    shared.uPool.value = pose.pool;
    shared.uPoolAt.value.copy(pose.poolAt);
    shared.uPencilLight.value = pose.pencilLight;
    shared.uDust.value = pose.dust;
    shared.uDustAlpha.value = pose.dustAlpha;
    shared.uHole.value.set(stage.hole.x, stage.hole.y, 0, stage.holeRadius * pose.hole);
    shared.uLineRange.value.set(pose.lineFrom, pose.lineTo);

    // Only what the moment needs is drawn at all.
    const black = pose.ambient <= 0 && pose.pool <= 0;
    pencil.visible = pose.pencilVisible;
    dust.visible = pose.dustAlpha > 0 && pose.dust > 0;
    line.visible = pose.lineTo > pose.lineFrom;
    bore.visible = pose.hole > 0 && !black;
    shards.visible = pose.shards > 0 && pose.shards < 1 && !black;
    letters.visible = person.visible = !black && camera.position.z > 0;
    wall.visible = !black && camera.position.z > WALL_Z;

    if (pencil.visible) {
      stage.path.place(pose.tip, stage.pencilRadius * PENCIL_LENGTH, pencil.position, forward);
      pencil.quaternion.setFromUnitVectors(xAxis, forward);
      pencil.quaternion.multiply(spin.setFromAxisAngle(xAxis, 0.32 + pose.roll * Math.PI * 2));
    }
    if (shards.visible) placeShards(pose.shards);
  }

  // The air is the one full-screen effect, and only runs while it is seen.
  const frameTarget = new WebGLRenderTarget(4, 4, { samples: 4 });
  const air = new ShaderMaterial({
    vertexShader: glsl.blitVertex,
    fragmentShader: glsl.airFragment,
    uniforms: {
      uFrame: { value: frameTarget.texture },
      uTip: { value: new Vector2() },
      uTail: { value: new Vector2() },
      uAspect: { value: 1 },
      uRipple: { value: 0 },
      uChin: { value: 1 },
      uBody: { value: 0.01 },
      uTime: shared.uTime,
    },
    blending: NoBlending,
    depthTest: false,
  });

  function render() {
    if (stage && pose.ripple > 0 && !reducedMotion && tier < 1) {
      const toScreen = (v: Vector3, out: Vector2) => out.set(v.project(camera).x * 0.5 + 0.5, v.y * 0.5 + 0.5);
      toScreen(at.copy(pencil.position), air.uniforms.uTip.value);
      toScreen(tail.copy(pencil.position).addScaledVector(forward, -1), air.uniforms.uTail.value);
      air.uniforms.uChin.value = toScreen(tail.set(person.position.x, stage.chinY, PERSON_Z), new Vector2()).y;
      const distance = camera.position.distanceTo(pencil.position);
      air.uniforms.uBody.value = stage.pencilRadius / (2 * Math.tan((camera.fov * Math.PI) / 360) * distance);
      air.uniforms.uRipple.value = pose.ripple;
      renderer.setRenderTarget(frameTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      blitQuad.material = air;
      renderer.render(blitScene, camera);
    } else {
      renderer.render(scene, camera);
    }
  }

  // ─── Clock: on demand, never while off screen ────────────────────────────
  let frame = 0;
  let visible = true;
  let lost = false;
  let moved = true;
  let goal = options.progress;
  let progress = options.progress;
  let lastTime = 0;
  let shotTime = -10;
  let slowFrames = 0;
  let slowTotal = 0;
  let monitor: Parameters<HeroScene["setMonitor"]>[0];
  const pointer = new Vector2();
  const pointerGoal = new Vector2();

  /** When slow, give up effects first and sharpness last. */
  function watchSpeed(ms: number) {
    if (lockQuality || tier >= 3 || document.hidden) return;
    slowTotal += ms;
    if (++slowFrames < 50) return;
    if (slowTotal / slowFrames > (compact ? 36 : 21)) {
      tier++;
      if (tier === 2) (dust.geometry as InstancedBufferGeometry).instanceCount = compact ? 2000 : 6000;
      if (tier === 3) resize();
    }
    slowFrames = slowTotal = 0;
  }

  function draw(time: number) {
    frame = 0;
    if (!visible || lost) return;
    const gap = lastTime ? Math.max(0, time - lastTime) : 16;
    lastTime = time;
    const dt = gap / 1000;

    // Takes the steps out of a mouse wheel, and catches up within a blink.
    const before = progress;
    progress += (goal - progress) * (reducedMotion ? 1 : 1 - Math.exp(-dt / 0.085));
    if (Math.abs(goal - progress) < 0.00004) progress = goal;
    pointer.lerp(pointerGoal, 1 - Math.exp(-dt / 0.45));

    const seconds = time / 1000;
    if (!reducedMotion && before < SHOT_AT && progress >= SHOT_AT) {
      shotTime = seconds;
    }
    if (progress !== before || moved) onProgress(progress);

    const alive = !reducedMotion && (pose.drift > 0 || pose.ripple > 0 || seconds - shotTime < 0.6);
    if (moved || alive || progress !== before || monitor) {
      renderer.info.reset();
      direct(progress, seconds);
      render();
      watchSpeed(gap);
      monitor?.({ ms: gap, calls: renderer.info.render.calls, tier, progress });
      moved = false;
      invalidate();
    } else {
      lastTime = 0; // at rest: sleep until something changes
      slowFrames = slowTotal = 0;
    }
  }
  function invalidate() {
    if (!frame && visible && !lost) frame = requestAnimationFrame(draw);
  }

  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointerGoal.set((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    if (progress < 0.3) invalidate();
  };
  if (!reducedMotion) window.addEventListener("pointermove", onPointer, { passive: true });

  const canvas = renderer.domElement;
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    onReady(false);
  };
  const onRestored = () => {
    lost = false;
    layoutKey = ""; // baked textures went with the old context
    resize();
    onReady(true);
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  renderer.info.autoReset = false;
  resize();
  // Compile and draw everything once now, so nothing hitches when it first appears.
  for (const actor of actors.children) actor.visible = true;
  renderer.compile(scene, camera);
  direct(progress, 0);
  render();
  onProgress(progress);
  host.appendChild(canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  onReady(true);

  return {
    setProgress(value) {
      goal = value;
      invalidate();
    },
    setVisible(on) {
      visible = on;
      lastTime = 0;
      if (on) {
        // Came back from elsewhere: be where the page is, don't play catch-up.
        if (Math.abs(goal - progress) > 0.2) progress = goal;
        moved = true;
        invalidate();
      }
    },
    setMonitor(callback) {
      monitor = callback;
      invalidate();
    },
    dispose() {
      cancelAnimationFrame(frame);
      visible = false;
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      canvas.remove();
      geometries.forEach((g) => g.dispose());
      for (const { geometry, material } of [pencil, dust, line, bore, shards]) {
        geometry.dispose();
        material.dispose();
      }
      shards.dispose();
      frameTarget.dispose();
      [plane, blitQuad.geometry, photo, shadowTarget, shadowScratch, maskTarget, maskScratch].forEach((r) => r.dispose());
      [air, letterMaterial, brokenMaterial, wallMaterial, personMaterial, shadowMaterial, alphaMaterial, blurMaterial].forEach((m) => m.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
