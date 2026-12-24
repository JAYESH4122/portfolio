import { CustomToneMapping, PCFShadowMap, ShaderChunk, WebGLRenderer } from "three";

// Untouched up to 0.7, then a soft shoulder. three's own curves lift or crush the blacks, and here the blacks are the picture.
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  "vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; vec3 over = max( color - 0.7, 0.0 ); return min( color, 0.7 ) + 0.3 * over / ( over + 0.3 ); }",
);

export type Rect = { width: number; height: number };

/** One scene drawn into the part of the canvas that sits over `element`. */
export type View = {
  element: HTMLElement;
  resize(rect: Rect): void;
  /** Called before every frame, with seconds since start and since the last frame. */
  render(renderer: WebGLRenderer, time: number, delta: number): void;
  dispose(): void;
  /** True when the next frame would look exactly like the last one. */
  still?(): boolean;
};

/** The page's single canvas. Draws only what is on screen, and stops when nothing is. */
export class Stage {
  readonly renderer: WebGLRenderer;
  private views: (View & { size?: string })[] = [];
  private frame = 0;
  private last = 0;
  private time = 0;
  private started = false;
  private observer: IntersectionObserver;
  private onScreen = true;

  /** Draws while `watch` is on screen. Throws when WebGL is not available, so callers can keep the plain HTML version. */
  constructor(private canvas: HTMLCanvasElement, watch: Element, private onFirstFrame: () => void, private onLost: () => void) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = CustomToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;
    canvas.addEventListener("webglcontextlost", this.lost);
    this.observer = new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      // A fixed canvas must not leave its last picture over the rest of the page.
      if (!this.onScreen) {
        this.renderer.setScissorTest(false);
        this.renderer.clear();
      }
      this.wake();
    });
    this.observer.observe(watch);
    document.addEventListener("visibilitychange", this.wake);
  }

  add(view: View) {
    this.views.push(view);
    this.wake();
  }

  private lost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.onScreen = false;
    this.observer.disconnect();
    this.onLost();
  };

  private wake = () => {
    if (this.frame || !this.onScreen || document.hidden || !this.views.length) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (now: number) => {
    this.frame = 0;
    if (!this.onScreen || document.hidden) return;
    const delta = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.time += delta;

    const origin = this.canvas.getBoundingClientRect();
    const { width, height } = origin;
    if (this.started && this.views.every((view) => view.still?.())) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    const ratio = Math.min(window.devicePixelRatio, 2);
    if (this.canvas.width !== Math.floor(width * ratio) || this.canvas.height !== Math.floor(height * ratio)) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height, false);
    }
    this.renderer.setScissorTest(false);
    this.renderer.clear();

    for (const view of this.views) {
      const box = view.element.getBoundingClientRect();
      const x = box.left - origin.left;
      const y = box.top - origin.top;
      if (y > height || y + box.height < 0) continue;
      const size = `${box.width}x${box.height}`;
      if (view.size !== size) {
        view.size = size;
        view.resize(box);
      }
      this.renderer.setScissorTest(true);
      this.renderer.setViewport(x, height - y - box.height, box.width, box.height);
      this.renderer.setScissor(x, height - y - box.height, box.width, box.height);
      view.render(this.renderer, this.time, delta);
    }
    if (!this.started) {
      this.started = true;
      this.onFirstFrame();
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    document.removeEventListener("visibilitychange", this.wake);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.views.forEach((view) => view.dispose());
    this.views = [];
    this.renderer.dispose();
  }
}
