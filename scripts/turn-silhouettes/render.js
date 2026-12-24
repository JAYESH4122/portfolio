// Draws the stand-in frames: node scripts/turn-silhouettes/render.js (needs Playwright and sharp).
// They only exist to judge the timing. Photos of Jayesh replace them, with the same data next to them.
/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("playwright");
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const out = process.env.OUT ?? path.join(__dirname, "../../public/images/turn-silhouette");
const FRAMES = Number(process.env.FRAMES ?? 34);
const SIZES = { desktop: { height: Number(process.env.HEIGHT ?? 1000), step: 1 }, phone: { height: 640, step: 2 } };

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"] });
  const modes = [["aim", false], ["point", true]].filter(([name]) => !process.env.ONLY || process.env.ONLY === name);
  await Promise.all(modes.map(async ([name, clean]) => {
    const page = await browser.newPage();
    page.on("pageerror", (error) => console.log(error.message));
    await page.goto(`file://${path.join(__dirname, "figure.html")}`);
    await page.waitForFunction("window.ready");
    const hands = [];
    for (const size of Object.keys(SIZES)) fs.mkdirSync(path.join(out, name, size), { recursive: true });
    for (let i = 0; i < FRAMES; i++) {
      const { png, ...hand } = await page.evaluate(([p, c, h]) => window.draw(p, c, h), [i / (FRAMES - 1), clean, SIZES.desktop.height]);
      hands.push([hand.x, hand.y, hand.angle]);
      const { data, info } = await sharp(Buffer.from(png.split(",")[1], "base64")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      // Left: the picture. Right, at half size: white where it covers the pistol.
      const count = info.width * info.height;
      const picture = Buffer.alloc(count * 4);
      const front = Buffer.alloc(count * 3);
      for (let k = 0; k < count; k++) {
        picture.fill(data[k * 3], k * 4, k * 4 + 3);
        picture[k * 4 + 3] = data[k * 3 + 2];
        front.fill(data[k * 3 + 1], k * 3, k * 3 + 3);
      }
      const raw = (buffer, channels) => sharp(buffer, { raw: { width: info.width, height: info.height, channels } });
      for (const [size, { height, step }] of Object.entries(SIZES)) {
        // The phone takes every second frame, and always the last one.
        if ((FRAMES - 1 - i) % step) continue;
        const file = `${String(Math.floor(i / step) + 1).padStart(2, "0")}.webp`;
        const half = Math.round((height * info.width) / info.height / 2);
        const [left, right] = await Promise.all([
          raw(picture, 4).resize(half * 2, height).png().toBuffer(),
          raw(front, 3).resize(half, height / 2).png().toBuffer(),
        ]);
        await sharp({ create: { width: half * 3, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
          .composite([{ input: left, left: 0, top: 0 }, { input: right, left: half * 2, top: 0 }])
          .webp({ quality: 60, alphaQuality: 80, effort: 6 })
          .toFile(path.join(out, name, size, file));
      }
    }
    fs.writeFileSync(path.join(out, name, "hands.json"), JSON.stringify(hands));
  }));
  await browser.close();
})();
