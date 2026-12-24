/**
 * Compares the shadow on the wall with the silhouette it should be:
 *   node scripts/shadow-play/measure.js <address> [name ...]
 * Prints, for the lamp's way from scrap (0) to its place (1), how much of the two overlaps
 * (100% = identical), then pushes the lamp with a real pointer and lets go.
 */
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const [, , base, ...names] = process.argv;

/** Runs in the page: the share of dark-and-wanted among dark-or-wanted pixels. */
const compare = async ([shot, cut]) => {
  const image = await createImageBitmap(await (await fetch(shot)).blob());
  const { width, height } = image;
  const surface = () => new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  const [seen, wanted] = [surface(), surface()];
  seen.drawImage(image, 0, 0);
  const unit = height / (Math.max(cut.size[1], (cut.size[0] * height) / width) * 1.2);
  wanted.translate(width / 2, height / 2);
  wanted.scale(unit, -unit);
  for (const rings of cut.desktop) {
    wanted.beginPath();
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 2) wanted[i ? "lineTo" : "moveTo"](ring[i], ring[i + 1]);
      wanted.closePath();
    }
    wanted.fill("evenodd");
  }
  const [a, b] = [seen, wanted].map((each) => each.getImageData(0, 0, width, height).data);
  let [both, either] = [0, 0];
  const reach = [cut.size[0] / 2 + 0.03, cut.size[1] / 2 + 0.03].map((v) => v * unit);
  for (let i = 0; i < a.length; i += 4) {
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    // Only around the silhouette: further out the wall is dark because the light ends.
    if (Math.abs(x - width / 2) > reach[0] || Math.abs(y - height / 2) > reach[1]) continue;
    const dark = a[i + 1] < 70 && a[i] < 110;
    const want = b[i + 3] > 127;
    both += dark && want;
    either += dark || want;
  }
  return Math.round((both / either) * 1000) / 10;
};

(async () => {
  const browser = await chromium.launch();
  await Promise.all((names.length ? names : ["wear-wine", "name"]).map(async (name) => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    await page.goto(`${base}/shadow-test?cut=${name}`);
    // Only the panel that is measured: the other two would cost most of the time.
    await page.addStyleTag({ content: ".lab-control { position: static !important; } figure:not(:last-child) { display: none; }" });
    const panel = await page.waitForSelector('[data-mode="shadow"][data-room="ready"]', { timeout: 40000 });
    await panel.scrollIntoViewIfNeeded();
    const cut = JSON.parse(readFileSync(join(__dirname, `../../public/shadows/${name}.json`)));
    const frames = (count) => page.evaluate((n) => new Promise((done) => { const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); }), count);
    const score = async () => page.evaluate(compare, [`data:image/png;base64,${(await panel.screenshot()).toString("base64")}`, cut]);
    const way = {};
    for (const swing of [0, 0.2, 0.4, 0.6, 0.7, 0.8, 0.9, 1]) {
      await panel.evaluate((element, value) => (element.room.state.swing = value), swing);
      await frames(3);
      way[swing] = await score();
    }
    console.log(name, "on the way:", JSON.stringify(way));
    const box = await panel.boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    for (let i = 0; i < 12; i++) {
      await page.mouse.move(box.x + box.width * (0.7 + 0.02 * i), box.y + box.height * 0.3);
      await frames(2);
    }
    const pushed = await score();
    // The pointer stays where it is: the lamp must come back by itself.
    await page.waitForTimeout(6000);
    console.log(name, "pushed by the pointer:", pushed, "after it lies still:", await score());
  }));
  await browser.close();
})();
