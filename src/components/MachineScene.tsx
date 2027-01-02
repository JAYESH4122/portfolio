"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import type { Order } from "@/three/machine-view";

type Machine = ReturnType<typeof import("@/three/machine-view").createMachineView>;

/** The machine in 3D, over the flat drawing of it, which stays where WebGL is missing. It loads as the section comes near. */
export function MachineScene({ on, over, used, codes, pick, point }: { on: number; over: number; used: boolean; codes: string[]; pick: (index: number) => void; point: (index: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const machine = useRef<Machine>(null);
  const order = useRef<Order>({ on, over, waiting: false });
  const taken = useRef(used);

  const tell = () => {
    const waiting = !taken.current && "waiting" in ref.current!.closest<HTMLElement>(".services")!.dataset;
    machine.current?.set({ ...order.current, waiting });
  };
  useEffect(() => {
    order.current = { on, over, waiting: false };
    taken.current = used;
    tell();
  }, [on, over, used]);

  useEffect(() => {
    const canvas = ref.current!;
    const section = canvas.closest<HTMLElement>(".services")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");
    let gone = false;
    let dispose = () => {};

    const start = async () => {
      const [{ Stage }, { createMachineView }] = await Promise.all([import("@/three/stage"), import("@/three/machine-view"), document.fonts.ready]);
      if (gone) return;
      const end = () => {
        delete section.dataset.scene;
        machine.current = null;
      };
      const stage = new Stage(canvas, section, () => (section.dataset.scene = "ready"), end);
      dispose = () => {
        end();
        stage.dispose();
      };
      const made = createMachineView(stage.renderer, canvas, codes, getComputedStyle(section.querySelector("h2")!).fontFamily, calm);
      const box = canvas.getBoundingClientRect();
      made.view.resize(box);
      await made.warm();
      if (gone) return made.view.dispose();
      machine.current = made;
      tell();
      stage.add(made.view);

      if (calm) return made.aim(0, 0);
      // It turns towards the mouse, or with the page where there is none.
      const lean = () => {
        if (mouse.matches) return;
        const { top, height } = canvas.getBoundingClientRect();
        made.aim(Math.max(-1, Math.min(1, ((top + height / 2) / window.innerHeight - 0.5) * 2)), 0);
      };
      const follow = (event: globalThis.PointerEvent) => {
        if (!mouse.matches || event.pointerType === "touch") return;
        made.aim((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
      };
      made.aim(0, 0);
      lean();
      window.addEventListener("scroll", lean, { passive: true });
      section.addEventListener("pointermove", follow);
      const stop = dispose;
      dispose = () => {
        window.removeEventListener("scroll", lean);
        section.removeEventListener("pointermove", follow);
        stop();
      };
    };

    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      start().catch(() => dispose());
    }, { rootMargin: "150% 0px" });
    near.observe(section);
    const paid = new MutationObserver(tell);
    paid.observe(section, { attributeFilter: ["data-waiting"] });
    return () => {
      gone = true;
      near.disconnect();
      paid.disconnect();
      dispose();
    };
  }, [codes]);

  const under = (event: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    return machine.current?.hit((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height) ?? -1;
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const index = under(event);
    ref.current!.style.cursor = index < 0 ? "" : "pointer";
    point(index);
  };

  return (
    <canvas ref={ref} className="machine-scene" onPointerMove={move} onPointerLeave={() => point(-1)}
      onClick={(event) => {
        const index = under(event as unknown as PointerEvent);
        if (index >= 0) pick(index);
      }} />
  );
}
