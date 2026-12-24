"use client";

import { useEffect, useRef } from "react";

/** Review tool: the real hero with the real 3D parts, posed from outside through window.board. */
export function StoryboardLab() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let dispose = () => {};
    void import("@/three/storyboard").then(async ({ createStoryboard }) => {
      await document.fonts.ready;
      const board = await createStoryboard(ref.current!);
      dispose = board.dispose;
      Object.assign(window, { board });
      document.documentElement.dataset.board = "ready";
    });
    return () => dispose();
  }, []);
  return <canvas ref={ref} aria-hidden="true" style={{ position: "fixed", zIndex: 4, inset: "var(--header) 0 0", width: "100%", height: "calc(100vh - var(--header))", pointerEvents: "none" }} />;
}
