"use client";

import { useEffect, useRef } from "react";

/** The page's only canvas. It starts once text and photo are there. */
export function World() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop = () => {};
    let gone = false;
    const run = () =>
      import("@/noir/start").then(({ startWorld }) => {
        if (!gone) stop = startWorld(ref.current!);
      });
    if (document.readyState === "complete") void run();
    else window.addEventListener("load", run, { once: true });
    return () => {
      gone = true;
      window.removeEventListener("load", run);
      stop();
    };
  }, []);

  return <canvas ref={ref} className="world" aria-hidden="true" />;
}
