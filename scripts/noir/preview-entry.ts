/** What the pages of the preview run instead of Next.js: the set, the menu, and an honest form. */
import { startWorld } from "@/noir/start";

const canvas = document.querySelector<HTMLCanvasElement>(".world");
if (canvas) {
  const run = () => void startWorld(canvas);
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
}
const menu = document.querySelector<HTMLDialogElement>(".menu");
document.querySelector("header .menu-button")?.addEventListener("click", () => menu?.showModal());
menu?.querySelectorAll("button, a").forEach((item) => item.addEventListener("click", () => menu.close()));
document.querySelector(".form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  document.querySelector(".form-note")!.textContent = "This is a preview, so nothing was sent.";
});
