"use client";

import { useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";

/** Pixels the pointer has to go sideways before it is a flip and not a click. */
const SLACK = 7;
/** Share of the card it has to be pulled across to turn over. */
const FAR = 0.2;

type Pull = { card: HTMLElement; pointer: number; from: number; angle: number; pulled: number };

/** Turns a card (--flip, in degrees). Every odd half turn shows its back. */
function turn(card: HTMLElement, angle: number) {
  card.style.setProperty("--flip", `${angle.toFixed(1)}deg`);
  card.dataset.angle = String(angle);
}
const angleOf = (card: HTMLElement) => Number(card.dataset.angle ?? 0);
const isTurned = (card: HTMLElement) => Math.round(angleOf(card) / 180) % 2 !== 0;
function settle(card: HTMLElement, half: number) {
  turn(card, half * 180);
  card.querySelector(".card-flip")!.setAttribute("aria-pressed", String(isTurned(card)));
}

/**
 * The cards behind the sheet, with the websites up. Under the mouse a card tilts. Pulled
 * sideways, with the mouse or a finger, or with its button it turns over and shows its back.
 */
export function Cards({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const pull = useRef<Pull | null>(null);
  /** The click that ends a pull must not open the project. */
  const pulled = useRef(false);

  // Nothing moves where nobody can see it, and whoever comes back finds the websites up again.
  useEffect(() => {
    const cards = ref.current!;
    const seen = new IntersectionObserver(([entry]) => {
      cards.toggleAttribute("data-seen", entry.isIntersecting);
      if (!entry.isIntersecting) cards.querySelectorAll<HTMLElement>(".card[data-angle]").forEach((card) => settle(card, 0));
    });
    seen.observe(cards);
    return () => seen.disconnect();
  }, []);

  const under = (target: EventTarget) => (target as Element).closest<HTMLElement>(".card");
  const grab = (event: PointerEvent<HTMLUListElement>) => {
    pulled.current = false;
    const card = under(event.target);
    if (!card || event.button || !event.isPrimary || !(event.target as Element).matches(".card-cover")) return;
    pull.current = { card, pointer: event.pointerId, from: event.clientX, angle: angleOf(card), pulled: 0 };
  };
  const move = (event: PointerEvent<HTMLUListElement>) => {
    const held = pull.current;
    if (held?.pointer === event.pointerId) {
      held.pulled = event.clientX - held.from;
      if (!pulled.current && Math.abs(held.pulled) > SLACK) {
        pulled.current = true;
        held.card.toggleAttribute("data-pulled", true);
        (event.target as Element).setPointerCapture(event.pointerId);
      }
      if (pulled.current) turn(held.card, held.angle + Math.min(180, Math.max(-180, (held.pulled / held.card.offsetWidth) * 180)));
      return;
    }
    const card = under(event.target);
    if (event.pointerType !== "mouse" || !card || !(event.target as Element).matches(".card-cover")) return;
    // The place on the flat link above it, which does not tilt along.
    const { offsetX, offsetY } = event.nativeEvent;
    const { offsetWidth, offsetHeight } = event.target as HTMLElement;
    card.style.setProperty("--ry", `${((offsetX / offsetWidth - 0.5) * 20).toFixed(2)}deg`);
    card.style.setProperty("--rx", `${((0.5 - offsetY / offsetHeight) * 16).toFixed(2)}deg`);
  };
  const release = (event: PointerEvent<HTMLUListElement>) => {
    const held = pull.current;
    if (held?.pointer !== event.pointerId) return;
    pull.current = null;
    if (!pulled.current) return;
    held.card.removeAttribute("data-pulled");
    const far = event.type === "pointerup" && Math.abs(held.pulled) > FAR * held.card.offsetWidth;
    settle(held.card, Math.round(held.angle / 180) + (far ? Math.sign(held.pulled) : 0));
  };
  const rest = (event: PointerEvent<HTMLUListElement>) => {
    const card = under(event.target);
    if (!card || card.contains(event.relatedTarget as Node | null)) return;
    card.style.removeProperty("--rx");
    card.style.removeProperty("--ry");
  };
  const click = (event: MouseEvent<HTMLUListElement>) => {
    const card = under(event.target);
    if (!card) return;
    if ((event.target as Element).closest(".card-flip")) return settle(card, Math.round(angleOf(card) / 180) + 1);
    if (!pulled.current || !event.detail) return;
    pulled.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <ul ref={ref} className="panels cards" onPointerDown={grab} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onPointerOut={rest} onClickCapture={click} onDragStart={(event) => event.preventDefault()}>
      {children}
    </ul>
  );
}
