/**
 * The page opens on its paper, the name and a red line that fills while everything the story
 * needs is made ready. Only then does the hero open and the page scroll, so the first swipe
 * is as smooth as any later one. globals.css has the looks, under "Loading".
 */

/** Nobody waits longer than this, in milliseconds. After it the hero opens and the rest loads behind it. */
const LONGEST = 8000;

/**
 * Runs before the first paint, so the finished hero never flashes up. Not for visitors who get the still
 * hero, nor for links to a place further down; and it steps aside when the browser returns to such a place.
 *
 * Until it is done nothing scrolls. Hiding the scroll bar instead would change what 1vw is on computers that
 * give it room of its own, and the letters would be built at the wrong size. (On phones globals.css does it.)
 */
export const loaderScript = `(function () {
  var root = document.documentElement, timer;
  if (location.pathname !== "/" || location.hash || matchMedia("(prefers-reduced-motion: reduce), (max-height: 500px)").matches) return;
  root.dataset.loading = "";
  function stop() {
    delete root.dataset.loading;
    clearTimeout(timer);
    removeEventListener("scroll", moved);
    removeEventListener("wheel", hold);
    removeEventListener("touchmove", hold);
    removeEventListener("keydown", hold);
    document.removeEventListener("visibilitychange", wait);
  }
  function hold(event) {
    if (event.type === "keydown" ? / |Page|End|Home|ArrowUp|ArrowDown/.test(event.key) && !event.altKey && !event.metaKey : !event.ctrlKey && event.cancelable) event.preventDefault();
  }
  function moved() { if (scrollY > 4) stop(); }
  function wait() { clearTimeout(timer); if (!document.hidden) timer = setTimeout(stop, ${LONGEST}); }
  addEventListener("scroll", moved, { passive: true });
  addEventListener("wheel", hold, { passive: false });
  addEventListener("touchmove", hold, { passive: false });
  addEventListener("keydown", hold);
  document.addEventListener("visibilitychange", wait);
  wait();
})();`;

export const isLoading = () => "loading" in document.documentElement.dataset;

/** `share` = how much is done, 0 to 1. It never goes back. */
export function showProgress(hero: HTMLElement, share: number) {
  const load = hero.querySelector<HTMLElement>(".load")!;
  const next = Math.max(Number(load.style.getPropertyValue("--load")), Math.min(1, share));
  load.style.setProperty("--load", next.toFixed(3));
  load.querySelector(".load-number")!.textContent = String(Math.round(next * 100));
}

/** Opens the hero: its entrance plays now. */
export function endLoading() {
  delete document.documentElement.dataset.loading;
}

/** The entrance of the hero. The scroll cue never stops, so it does not count. */
const entrance = (hero: HTMLElement) =>
  hero.getAnimations({ subtree: true }).filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);

export const entranceDone = (hero: HTMLElement) => Promise.allSettled(entrance(hero).map((animation) => animation.finished));

/** Calls `done` when the entrance is over. Whoever scrolls before that cuts it short: the story answers at once. */
export function afterEntrance(hero: HTMLElement, done: () => void) {
  const over = () => {
    stop();
    done();
  };
  const skip = () => {
    entrance(hero).forEach((animation) => animation.finish());
    over();
  };
  const stop = () => {
    stopped = true;
    window.removeEventListener("scroll", skip);
    window.removeEventListener("resize", skip);
  };
  let stopped = false;
  window.addEventListener("scroll", skip, { passive: true });
  window.addEventListener("resize", skip);
  entranceDone(hero).then(() => {
    if (!stopped) over();
  });
  return stop;
}
