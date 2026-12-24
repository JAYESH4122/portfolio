/**
 * Takes stills of a running site: node scripts/shadow-play/shoot.js <address> <folder> [name ...]
 * Names: see SHOTS. Prints, per room, the draw calls and the smallest angle between camera and lamp.
 */
const { chromium } = require("playwright");
const [, , base, folder, ...only] = process.argv;

const DESKTOP = { width: 1440, height: 810 };
const PHONE = { width: 390, height: 844 };
const stop = (cut, through) => ({ path: "/", cut, through });
const SHOTS = {
  "opening-desktop": { path: "/", view: DESKTOP },
  "opening-phone": { path: "/", view: PHONE },
  "shirt-scrap-desktop": { ...stop("wear-wine", 0.05), view: DESKTOP },
  "shirt-desktop": { ...stop("wear-wine", 0.7), view: DESKTOP },
  "shirt-scrap-phone": { ...stop("wear-wine", 0.05), view: PHONE },
  "shirt-phone": { ...stop("wear-wine", 0.7), view: PHONE },
  "name-scrap-desktop": { ...stop("name", 0.1), view: DESKTOP },
  "name-desktop": { ...stop("name", 0.7), view: DESKTOP },
  "name-phone": { ...stop("name", 0.7), view: PHONE },
  "form-desktop": { path: "/", hash: "#contact", view: DESKTOP },
  "form-phone": { path: "/", hash: "#contact", view: PHONE },
  "test-camera": { path: "/shadow-test", panel: "camera", view: DESKTOP },
  "test-lamp": { path: "/shadow-test", panel: "lamp", view: DESKTOP },
  "test-shadow": { path: "/shadow-test", panel: "shadow", view: DESKTOP },
};

async function open(browser, name) {
  const { path, view } = SHOTS[name];
  const phone = view === PHONE;
  const page = await browser.newPage({ viewport: view, deviceScaleFactor: Number(process.env.SCALE ?? 1), isMobile: phone, hasTouch: phone });
  page.on("pageerror", (error) => console.log(name, "ERROR", error.message));
  page.on("console", (message) => /error|3D is off/i.test(message.type() + message.text()) && console.log(name, message.text().slice(0, 900)));
  await page.goto(base + path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function shoot(page, name) {
  const { cut, through, hash, panel } = SHOTS[name];
  const target = cut ? `[data-cut="${cut}"]` : panel && `[data-mode="${panel}"]`;
  await page.evaluate(([to, share]) => {
    if (!to) return scrollTo({ top: 0, behavior: "instant" });
    const box = document.querySelector(to).getBoundingClientRect();
    scrollTo({ top: scrollY + box.top + (share === undefined ? 0 : share * (box.height - innerHeight)), behavior: "instant" });
  }, [target ?? hash, through]);
  if (target) {
    await page.waitForSelector(`${target}[data-room="ready"]`, { timeout: 40000 });
    // Until the text is in and a few frames are drawn, however slow the machine is.
    await page.evaluate(() => new Promise((done) => {
      let left = 4;
      const next = () => (left-- ? requestAnimationFrame(next) : setTimeout(done, 700));
      next();
    }));
    console.log(name, await page.evaluate((to) => {
      const { room } = document.querySelector(to);
      return JSON.stringify({ pieces: room.pieces(), angle: Math.round(room.angle() * 10) / 10, swing: Math.round(room.state.swing * 100) / 100, draws: room.draws() });
    }, target));
  } else await page.waitForTimeout(300);
  // The slider would lie over the picture.
  if (panel) await page.addStyleTag({ content: ".lab-control { position: static !important; }" });
  const element = panel ? await page.$(target) : page;
  await element.screenshot({ path: `${folder}/${name}.png` });
}

(async () => {
  const names = only.length ? only : Object.keys(SHOTS);
  const browser = await chromium.launch();
  // One tab per page and screen size, two at a time: more would starve the software renderer.
  const groups = Object.values(Object.groupBy(names, (name) => SHOTS[name].path + SHOTS[name].view.width));
  await Promise.all([0, 1].map(async () => {
    while (groups.length) {
      const group = groups.shift();
      const page = await open(browser, group[0]);
      for (const name of group) await shoot(page, name).catch((error) => console.log(name, "FAILED", error.message.slice(0, 300)));
      await page.close();
    }
  }));
  await browser.close();
})();
