import {
  CustomBlending,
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
  type Texture,
} from "three";
import { PIXEL_RATIO } from "./config";
import { computeLayout, PHOTO, type Char, type Layout } from "./layout";
import { createLetterGeometry } from "./letters";
import * as glsl from "./shaders";

const CAMERA_DISTANCE = 20;
const LETTER_DEPTH = 1;
/** Depth the geometry is built with, at cap height 1, so bevels stay in proportion. */
const UNIT_DEPTH = 0.27;
const WALL_Z = -2;
const PERSON_Z = 1.6;
/** The baked portrait shadow covers this much more than the photo itself. */
const MASK_MARGIN = 1.4;
const PHOTO_URL = "/hero/portrait-cutout.webp";

export interface HeroScene {
  /** The one value that drives everything, 0 to 1. */
  setProgress(progress: number): void;
  /** Stops all drawing while the hero is off screen. */
  setVisible(visible: boolean): void;
  /** Redraws every frame, so the FPS reading means something. */
  setContinuous(on: boolean, onFrame?: (ms: number) => void): void;
  dispose(): void;
}

interface Options {
  /** Called with false if the GPU context is lost, true when a frame is on screen. */
  onReady(ready: boolean): void;
}

export async function createHeroScene(host: HTMLElement, { onReady }: Options): Promise<HeroScene> {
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
  };

  const letterMaterial = new ShaderMaterial({
    vertexShader: glsl.letterVertex,
    fragmentShader: glsl.letterFragment,
    uniforms: shared,
  });
  const wallMaterial = new ShaderMaterial({
    vertexShader: glsl.wallVertex,
    fragmentShader: glsl.wallFragment,
    uniforms: shared,
  });
  const personMaterial = new ShaderMaterial({
    vertexShader: glsl.personVertex,
    fragmentShader: glsl.personFragment,
    uniforms: { uPhoto: { value: photo } },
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
  scene.add(wall, letters, person);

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
    wall.visible = person.visible = false;
    renderer.setRenderTarget(shadowTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    wall.visible = person.visible = true;
    const softness = 0.0085; // world units per blur tap
    blur(shadowTarget, shadowScratch, softness / width, softness / height);
  }

  // ─── Layout ──────────────────────────────────────────────────────────────
  let layoutKey = "";

  function applyLayout(layout: Layout) {
    letters.clear();
    for (const { char, x, y, size } of layout.letters) {
      // Depth is the same for every letter whatever its size.
      let geometry = geometries.get(char);
      if (!geometry) {
        geometry = createLetterGeometry(char, UNIT_DEPTH);
        geometries.set(char, geometry);
      }
      const mesh = new Mesh(geometry, letterMaterial);
      mesh.position.set(x, y, 0);
      mesh.scale.set(size, size, LETTER_DEPTH / UNIT_DEPTH);
      mesh.frustumCulled = false; // the shadow bake uses its own projection
      letters.add(mesh);
    }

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
    const first = layout.letters[0];
    shared.uGraze.value.set(first.x - first.size * 0.2, first.y + first.size);
    scene.updateMatrixWorld(true);
  }

  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(PIXEL_RATIO.max, Math.max(PIXEL_RATIO.min, window.devicePixelRatio || 1));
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

    const key = JSON.stringify([layout.letters, layout.person, layout.cameraY]);
    if (key !== layoutKey) {
      layoutKey = key;
      applyLayout(layout);
      bakeShadows(layout);
    }
    invalidate();
  }

  // ─── Drawing: on demand, never while off screen ──────────────────────────
  let frame = 0;
  let visible = true;
  let continuous = false;
  let lost = false;
  let progress = 0;
  let lastTime = 0;
  let onFrame: ((ms: number) => void) | undefined;

  function draw(time: number) {
    frame = 0;
    if (!visible || lost) return;
    renderer.render(scene, camera);
    if (continuous) {
      if (lastTime) onFrame?.(time - lastTime);
      lastTime = time;
      invalidate();
    }
  }
  function invalidate() {
    if (!frame && visible && !lost) frame = requestAnimationFrame(draw);
  }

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

  resize();
  renderer.render(scene, camera);
  host.appendChild(canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  onReady(true);

  return {
    setProgress(value) {
      // Stage 1 is a still: progress is wired through but moves nothing yet.
      if (value === progress) return;
      progress = value;
    },
    setVisible(on) {
      visible = on;
      lastTime = 0;
      if (on) invalidate();
    },
    setContinuous(on, callback) {
      continuous = on;
      onFrame = callback;
      lastTime = 0;
      invalidate();
    },
    dispose() {
      cancelAnimationFrame(frame);
      visible = false;
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      canvas.remove();
      geometries.forEach((g) => g.dispose());
      [plane, blitQuad.geometry, photo, shadowTarget, shadowScratch, maskTarget, maskScratch].forEach((r) => r.dispose());
      [letterMaterial, wallMaterial, personMaterial, shadowMaterial, alphaMaterial, blurMaterial].forEach((m) => m.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
