import type { Room, RoomMode } from "./room";
import type { StopKind } from "./layout";
import type { Cut } from "./pieces";

const cuts = new Map<string, Promise<Cut>>();
const loadCut = (name: string) => {
  if (!cuts.has(name))
    cuts.set(name, fetch(`/shadows/${name}.json`).then((answer) => {
      if (!answer.ok) throw new Error(`No silhouette for ${name}.`);
      return answer.json();
    }));
  return cuts.get(name)!;
};

/** The lamp has settled at this share of a stop's scrolling. The rest is for reading. */
const SETTLED = 0.55;

/** Opens a room behind every [data-cut] element, each just before it is needed. Returns how to close them all. */
export function openRooms(canvas: HTMLCanvasElement) {
  const main = canvas.closest("main")!;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = window.matchMedia("(max-width: 899px)").matches;
  const close = new AbortController();
  const { signal } = close;
  const cleanups: (() => void)[] = [];
  let broken = false;

  const standDown = (error?: unknown) => {
    if (broken) return;
    broken = true;
    close.abort();
    cleanups.splice(0).forEach((clean) => clean());
    main.querySelectorAll<HTMLElement>("[data-cut]").forEach((element) => delete element.dataset.room);
    if (error) console.info("3D is off, showing the page without it.", error);
  };

  let stage: Promise<import("@/three/stage").Stage> | undefined;
  const getStage = () =>
    (stage ??= import("@/three/stage").then(({ Stage }) => {
      const made = new Stage(canvas, main, () => {}, () => standDown("The graphics context was lost."));
      cleanups.push(() => made.dispose());
      return made;
    }));

  const open = async (element: HTMLElement) => {
    const { cut: name, kind, mode } = element.dataset as { cut: string; kind: StopKind; mode?: RoomMode };
    const [made, { createRoom }, cut] = await Promise.all([getStage(), import("./room"), loadCut(name)]);
    if (signal.aborted) return;
    const frame = element.querySelector<HTMLElement>(".stop-frame") ?? element;
    const room = createRoom(made.renderer, { element: frame, cut, kind, mode, seed: 7, phone });
    follow(element, frame, room);
    made.add(room.view);
    element.dataset.room = "ready";
    // For the checks in scripts/shadow-play/shoot.js.
    Object.assign(element, { room });
  };

  const follow = (element: HTMLElement, frame: HTMLElement, room: Room) => {
    const track = element.offsetHeight > frame.offsetHeight + 10;
    const update = () => {
      const box = element.getBoundingClientRect();
      const through = -box.top / (box.height - window.innerHeight);
      room.state.swing = calm || !track ? 1 : (through + 0.12) / (SETTLED + 0.12);
      element.toggleAttribute("data-lit", room.state.swing > 0.93);
    };
    if (element.dataset.hold === undefined) {
      update();
      window.addEventListener("scroll", update, { passive: true, signal });
      window.addEventListener("resize", update, { signal });
    }
    if (calm) return;
    const rest = () => (room.state.wantX = room.state.wantY = 0);
    frame.addEventListener("pointermove", (event) => {
      const box = frame.getBoundingClientRect();
      room.state.wantX = ((event.clientX - box.left) / box.width) * 2 - 1;
      room.state.wantY = 1 - ((event.clientY - box.top) / box.height) * 2;
      clearTimeout(still);
      // A pointer that lies still lets go of the lamp.
      still = window.setTimeout(rest, 700);
    }, { signal });
    let still = 0;
    for (const end of ["pointerleave", "pointerup", "pointercancel"]) frame.addEventListener(end, rest, { signal });
  };

  const soon = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      soon.unobserve(target);
      open(target as HTMLElement).catch(standDown);
    }
  }, { rootMargin: "80% 0px" });
  main.querySelectorAll("[data-cut]").forEach((element) => soon.observe(element));
  cleanups.push(() => soon.disconnect());

  return () => standDown();
}
