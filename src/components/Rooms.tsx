"use client";

import { useEffect, useRef } from "react";
import { openRooms } from "@/shadow/rooms";

/** The page's one canvas. It finds the stops in <main> by themselves; without WebGL their text simply stays. */
export function Rooms() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => openRooms(ref.current!), []);
  return <canvas ref={ref} className="room-canvas" aria-hidden="true" />;
}
