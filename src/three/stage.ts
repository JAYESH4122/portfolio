import { NeutralToneMapping, VSMShadowMap, WebGLRenderer } from "three";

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
  /** Does one part of the work the first frames would otherwise have to do, out of sight. Returns how much is done, 0 to 1. */
  warm?(): number;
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
  /** Share of the full resolution, and what it should become. Goes down on devices that cannot keep up. */
  private detail = 1;
  private wanted = 1;
  private slow = 0;
  private drawn = false;
  private tested = false;

  /** Draws while `watch` is on screen. Throws when WebGL is not available, so callers can keep the plain HTML version. */
  constructor(private canvas: HTMLCanvasElement, watch: Element, private onFirstFrame: () => void, private onLost: () => void) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = VSMShadowMap;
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

  /**
   * Before `add`: gets a view ready while nobody waits for a frame, until the graphics card has nothing
   * left to do and the resolution is settled. Stops early when `wanted` says so.
   */
  async warm(view: View, wanted: () => boolean, report: (share: number) => void) {
    const frame = () => new Promise(requestAnimationFrame);
    const views = [view];
    this.draw(0, views);
    for (let done = 0; done < 1 && wanted(); ) {
      done = view.warm?.() ?? 1;
      // The rest belongs to the graphics card, which has yet to catch up.
      report(done * 0.95);
      await frame();
    }
    // Also when loading has just been cut off: the page scrolls smoothly meanwhile, and would freeze if more were asked of the card now.
    await this.idle(3000);
    if (wanted()) await this.test(views);
    if (!wanted()) return;
    this.detail = this.wanted;
    this.draw(0, views);
    await this.idle(1000);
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
    const passed = now - this.last;
    const delta = Math.min(passed / 1000, 0.05);
    this.last = now;
    this.time += delta;

    const still = this.started && this.views.every((view) => view.still?.());
    if (still) {
      this.drawn = false;
      if (this.detail === this.wanted) {
        this.frame = requestAnimationFrame(this.tick);
        return;
      }
      // Changing the resolution takes a moment, so it only happens while nothing moves.
      this.detail = this.wanted;
    } else if (this.started) this.watch(passed);
    this.draw(delta);
    if (!this.started) {
      this.started = true;
      this.onFirstFrame();
      if (!this.tested) void this.test(this.views);
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private draw(delta: number, views: (View & { size?: string })[] = this.views) {
    const origin = this.canvas.getBoundingClientRect();
    const { width, height } = origin;
    const ratio = Math.max(1, Math.min(window.devicePixelRatio, 2) * this.detail);
    if (this.canvas.width !== Math.floor(width * ratio) || this.canvas.height !== Math.floor(height * ratio)) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height, false);
    }
    this.renderer.setScissorTest(false);
    this.renderer.clear();

    for (const view of views) {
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
  }

  /** Before the first scroll: how long does the graphics card need for three pictures? More than half a frame each is too much. */
  private async test(views: View[]) {
    this.tested = true;
    for (let i = 0; i < 3; i++) this.draw(0, views);
    if ((await this.idle(500)) > 26) this.wanted = Math.min(this.wanted, 0.75);
  }

  /** Waits until the graphics card has done everything asked of it, at most `limit` milliseconds. Returns how long that took. */
  private idle(limit: number) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return Promise.resolve(0);
    gl.flush();
    const start = performance.now();
    return new Promise<number>((resolve) => {
      const ask = () => {
        const passed = performance.now() - start;
        if (gl.isContextLost()) return resolve(0);
        if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && passed < limit) return void setTimeout(ask, 4);
        gl.deleteSync(fence);
        resolve(passed);
      };
      setTimeout(ask, 4);
    });
  }

  /** Several slow frames in a row: draw fewer pixels rather than stutter. */
  private watch(passed: number) {
    this.slow = this.drawn && passed > 24 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    this.drawn = true;
    if (this.slow < 5) return;
    this.wanted = this.wanted > 0.75 ? 0.75 : 0.625;
    this.slow = 0;
  }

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
