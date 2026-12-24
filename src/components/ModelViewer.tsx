"use client";

import { useEffect, useRef, useState } from "react";
import { Portrait } from "./Portrait";

const MODELS = [
  { name: "bullet", title: "Bullet", note: "Rifling marks, knurled groove, boat tail" },
  { name: "casing", title: "Casing", note: "Hollow, struck primer, soot inside" },
  { name: "coin", title: "Coin", note: "Reeded edge, raised rim, no symbols" },
] as const;

export function ModelViewer() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let dispose = () => {};
    const start = async () => {
      const [{ Stage }, { createStudio }, { loadBrass }, { createModelView }, { createLightCheckView }] =
        await Promise.all([
          import("@/three/stage"),
          import("@/three/studio"),
          import("@/three/brass"),
          import("@/three/model-view"),
          import("@/three/light-check-view"),
        ]);
      if (cancelled) return;
      const element = root.current!;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const stage = new Stage(canvas.current!, element, () => (element.dataset.scene = "ready"), () => setFailed(true));
      dispose = () => stage.dispose();
      const brass = await loadBrass();
      if (cancelled) return;
      const environment = createStudio(stage.renderer);
      const check = element.querySelector<HTMLElement>(".light-check")!;
      const views = [
        await createLightCheckView(check, brass, environment, still),
        ...[...element.querySelectorAll<HTMLElement>("[data-model]")].map((box) =>
          createModelView(box, box.dataset.model as (typeof MODELS)[number]["name"], brass, environment, still),
        ),
      ];
      if (cancelled) return views.forEach((view) => view.dispose());
      views.forEach((view) => stage.add(view));
    };
    start().catch(() => {
      dispose();
      setFailed(true);
    });
    return () => {
      cancelled = true;
      dispose();
    };
  }, []);

  return (
    <div ref={root} className="models">
      <canvas ref={canvas} className="models-canvas" aria-hidden="true" />
      {failed && <p className="body">This page needs WebGL, which is off in this browser.</p>}
      <ul className="model-grid">
        {MODELS.map(({ name, title, note }) => (
          <li key={name}>
            <div className="model-box" data-model={name} />
            <h2>{title}</h2>
            <p>{note}</p>
          </li>
        ))}
      </ul>
      <p className="label">Same light: photo and brass together</p>
      <div className="light-check"><Portrait /></div>
    </div>
  );
}
