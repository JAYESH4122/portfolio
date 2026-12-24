"use client";

import { useRef, type FormEvent } from "react";
import type { Room } from "@/shadow/room";
import { Rooms } from "./Rooms";

const views = [
  { mode: "camera", text: "From the camera: what a visitor sees." },
  { mode: "lamp", text: "From the lamp: the pieces line up." },
  { mode: "shadow", text: "The shadow alone: the pieces are hidden but still throw it." },
];

export function ShadowLab({ cut, kind }: { cut: string; kind: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (event: FormEvent<HTMLInputElement>) => {
    const value = Number(event.currentTarget.value);
    ref.current!.querySelectorAll<HTMLElement & { room?: Room }>("[data-cut]").forEach(({ room }) => room && (room.state.swing = value));
  };
  return (
    <>
      <label className="lab-control">
        Lamp: away on the left, in its place on the right
        <input type="range" min="0" max="1" step="0.001" defaultValue="1" onInput={move} />
      </label>
      <Rooms />
      <div className="lab-views" ref={ref}>
        {views.map(({ mode, text }) => (
          <figure key={mode}>
            <div className="lab-view" data-cut={cut} data-kind={kind} data-mode={mode} data-hold="" />
            <figcaption>{text}</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
