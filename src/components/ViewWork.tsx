"use client";

/** Screens of scrolling until the snap has happened and the stage stands, wide and on phones. */
const AFTER_SNAP = { wide: 0.62, phone: 1 };
/** How long the button takes to get there. */
const SECONDS = 1.9;

/**
 * The one button of the plain page. It is not a link to the projects: a jump there would skip
 * everything in between. It scrolls on to the snap, as a first scroll would, and the story takes
 * it from there. Where the story does not play, it goes to the next section.
 */
export function ViewWork() {
  const go = (button: HTMLButtonElement) => {
    const hero = button.closest<HTMLElement>(".hero")!;
    const track = hero.parentElement!;
    if (track.offsetHeight <= hero.offsetHeight + 1) return document.getElementById("about")?.scrollIntoView();
    const top = track.getBoundingClientRect().top + window.scrollY;
    const screens = window.innerWidth < 900 ? AFTER_SNAP.phone : AFTER_SNAP.wide;
    // At the pace of a hand on a wheel, so he is seen to turn, raise his hand and snap. Any scrolling of the visitor's own takes over.
    const [from, to, began] = [window.scrollY, top + screens * window.innerHeight, performance.now()];
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
    const step = (now: number) => {
      const p = Math.min(1, (now - began) / SECONDS / 1000);
      window.scrollTo({ top: from + (to - from) * (p * p * (3 - 2 * p)), behavior: "instant" });
      if (p < 1) frame = requestAnimationFrame(step);
      else stop();
    };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    frame = requestAnimationFrame(step);
  };
  return <button type="button" className="plain-button" onClick={(event) => go(event.currentTarget)}>View my work</button>;
}
