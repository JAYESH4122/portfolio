"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Focus } from "@/data/projects";

/** Screens of scrolling: the preview stands up, then one part for every place the camera goes to, then a last look. */
const OPEN = 0.7;
const EACH = 0.52;
const REST = 0.22;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => value * value * (3 - 2 * value);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type CaseStageProps = {
  /** Navigation, title and summary. */
  head: ReactNode;
  /** The preview, in a box that keeps the shape of `canvas`. */
  children: ReactNode;
  /** Size the places in `focus` are measured in. */
  canvas: [width: number, height: number];
  focus: Focus[];
};

/**
 * The top of a project page. The preview lies on the desk; scrolling stands it up until it
 * fills the window, and then flies a camera over it from place to place, each with a line of text.
 * Without motion it is a picture with its notes below.
 */
export function CaseStage({ head, children, canvas: [across, down], focus }: CaseStageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const screens = OPEN + focus.length * EACH + REST;

  useEffect(() => {
    const track = ref.current!;
    const stage = track.firstElementChild as HTMLElement;
    const frame = stage.querySelector<HTMLElement>(".case-frame")!;
    const image = stage.querySelector<HTMLElement>(".case-image")!;
    const mark = stage.querySelector<HTMLElement>(".case-mark")!;
    const nav = stage.querySelector<HTMLElement>(".page-nav")!;
    let [at, request, last] = [-1, 0, 0];

    /** Where the camera looks: the middle, as shares of the picture, and how close it is. */
    const look = (i: number, width: number, height: number): [x: number, y: number, zoom: number] => {
      const tall = (width * down) / across;
      const whole = Math.max(1, height / tall);
      if (i === 0) return [0.5, height / 2 / (tall * whole), whole];
      const [x, y, w, h] = focus[i - 1].at;
      const wide = window.innerWidth >= 900;
      const close = Math.min(width / ((w / across) * width), height / ((h / down) * tall)) * (wide ? 0.66 : 0.84);
      return [(x + w / 2) / across, (y + h / 2) / down, Math.min(Math.max(close, wide ? whole : 1), wide ? 2.5 : 3.6)];
    };

    const paint = () => {
      const wide = window.innerWidth >= 900;
      const view = (track.offsetHeight - stage.offsetHeight) / screens;
      const gutter = parseFloat(getComputedStyle(nav).paddingLeft);
      const full = track.clientWidth;
      const open = smooth(clamp(at / OPEN));
      const place = focus.length ? clamp((at - OPEN) / (focus.length * EACH)) * focus.length : 0;
      const step = Math.min(focus.length, Math.floor(place));
      // It arrives, stays while the line is read, and moves on.
      const now = step + smooth(clamp((place - step) / 0.55));

      // --- The frame: from lying on the desk to filling the window.
      const small = wide ? Math.min(full * 0.6, view * 1.05) : full - 2 * gutter;
      const width = mix(small, full - 2 * gutter, open);
      const room = view - (wide ? 72 + 112 : 64 + 138);
      const height = mix(small / 1.6, wide ? room : Math.min(room, width * 1.3), open);
      const top = mix(view * (wide ? 0.5 : 0.56), wide ? 72 : 64, open);
      stage.style.setProperty("--below", `${(top + height).toFixed(1)}px`);
      frame.style.width = `${width.toFixed(1)}px`;
      frame.style.height = `${height.toFixed(1)}px`;
      frame.style.transform = `translate(${((full - width) / 2).toFixed(1)}px, ${top.toFixed(1)}px) perspective(1300px) rotateX(${(46 * (1 - open)).toFixed(2)}deg)`;
      stage.style.setProperty("--open", open.toFixed(4));
      stage.style.setProperty("--now", now.toFixed(4));

      // --- The camera.
      const i = Math.min(focus.length, Math.floor(now));
      const t = now - i;
      const [ax, ay, az] = look(i, width, height);
      const [bx, by, bz] = look(Math.min(focus.length, i + 1), width, height);
      const zoom = Math.exp(mix(Math.log(az), Math.log(bz), t));
      const tall = (width * down) / across;
      const keep = (middle: number, size: number, room: number) =>
        size * zoom < room ? (room - size * zoom) / 2 : Math.min(0, Math.max(room - size * zoom, room / 2 - middle * size * zoom));
      const x = keep(mix(ax, bx, t), width, width);
      const y = keep(mix(ay, by, t), tall, height);
      // It is laid out larger than it is ever shown whole, so it stays sharp up close.
      const laid = Math.round((full - 2 * gutter) * Math.min(3, Math.max(1, 2400 / ((full - 2 * gutter) * window.devicePixelRatio))));
      image.style.width = `${laid}px`;
      image.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${((width * zoom) / laid).toFixed(5)})`;

      // --- The corners around what the text is about.
      const nearest = Math.round(now);
      const shown = nearest ? clamp(1 - Math.abs(now - nearest) * 4) : 0;
      mark.style.opacity = shown.toFixed(3);
      if (shown) {
        const [fx, fy, fw, fh] = focus[nearest - 1].at;
        const k = (width / across) * zoom;
        const air = 10 + 40 * (1 - shown);
        mark.style.transform = `translate(${(x + fx * k - air).toFixed(1)}px, ${(y + fy * k - air).toFixed(1)}px)`;
        mark.style.width = `${(fw * k + 2 * air).toFixed(1)}px`;
        mark.style.height = `${(fh * k + 2 * air).toFixed(1)}px`;
      }
    };

    const step = (time: number) => {
      request = 0;
      if (getComputedStyle(stage).position !== "sticky") {
        // The style sheet shows everything at once.
        for (const element of [frame, image, mark]) ["width", "height", "transform", "opacity"].forEach((name) => element.style.removeProperty(name));
        at = -1;
        return;
      }
      const view = (track.offsetHeight - stage.offsetHeight) / screens;
      const goal = Math.min(screens, Math.max(0, -track.getBoundingClientRect().top / view));
      const passed = Math.min(50, time - last || 16);
      last = time;
      at = at < 0 ? goal : at + (goal - at) * (1 - Math.exp(-passed / 70));
      if (Math.abs(goal - at) < 0.0006) at = goal;
      paint();
      if (at !== goal) request = requestAnimationFrame(step);
      else last = 0;
    };
    const wake = () => {
      request ||= requestAnimationFrame(step);
    };
    step(0);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
    };
  }, [across, down, focus, screens]);

  return (
    <div ref={ref} className="case-track" style={{ "--screens": screens } as CSSProperties}>
      <div className="case-stage">
        {head}
        {children}
        {focus.length > 0 && (
          <ul className="case-notes">
            {focus.map(({ text }, i) => <li key={text} style={{ "--i": i + 1 } as CSSProperties}>{text}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}
