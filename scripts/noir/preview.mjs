/**
 * Makes a preview that needs no server. Run `npm run build` and `next start` first, then:
 * node scripts/noir/preview.mjs <address> <folder> <path to esbuild>
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [address, out, esbuild] = process.argv.slice(2);
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "media"), { recursive: true });
const get = async (path) => {
  const response = await fetch(address + path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
};
const saved = new Map();
const media = async (path) => {
  if (!saved.has(path)) {
    const name = `media/${path.split("/").pop().replace(/[^\w.-]/g, "_")}`;
    writeFileSync(join(out, name), Buffer.from(await (await get(path)).arrayBuffer()));
    saved.set(path, name);
  }
  return saved.get(path);
};
const swap = async (text, pattern, make) => {
  const found = [...text.matchAll(pattern)];
  const made = await Promise.all(found.map((match) => make(...match)));
  let i = 0;
  return text.replace(pattern, () => made[i++]);
};

const home = await (await get("/")).text();
const slugs = [...new Set([...home.matchAll(/href="\/work\/([\w-]+)"/g)].map((match) => match[1]))];
const pages = { "index.html": "/", "work.html": "/work", ...Object.fromEntries(slugs.map((slug) => [`work-${slug}.html`, `/work/${slug}`])) };
let css = "";
for (const [file, path] of Object.entries(pages)) {
  let html = await (await get(path)).text();
  const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g)].map((match) => match[1]);
  if (!css) for (const sheet of sheets) css += await (await get(sheet)).text();
  html = html.replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/<link rel="(?:stylesheet|preload|icon)"[^>]*>/g, "").replace(/ srcSet="[^"]*"/gi, "").replace(/ sizes="[^"]*"/g, "");
  html = await swap(html, /src="\/_next\/image\?url=([^&"]+)[^"]*"/g, async (_, url) => `src="${await media(decodeURIComponent(url))}"`);
  const top = file === "index.html" ? "" : "index.html";
  html = html.replace(/href="\/(#[\w-]+)"/g, `href="${top}$1"`).replace(/href="\/work\/([\w-]+)"/g, 'href="work-$1.html"').replace(/href="\/work"/g, 'href="work.html"').replace(/href="\/"/g, 'href="index.html"');
  html = html.replace(/(<title>[^<]*)(<\/title>)/, `$1$2<meta name="claude:search" content="Dark preview of a developer portfolio: a film-set version with full 3D sections. Scroll through solid letters, a steel skills panel, a gallery of project objects and a contact form. Also called the noir version."><link rel="stylesheet" href="site.css">`);
  html = html.replace("</body>", '<script>globalThis.assetBase = ".";</script><script src="site.js"></script></body>');
  writeFileSync(join(out, file), html);
}
css = await swap(css, /url\((["']?)([^"')]+)\1\)/g, async (all, quote, url) => {
  if (url.startsWith("data:")) return all;
  if (url.startsWith("/images/")) return `url(${url.slice(1)})`;
  return `url(${await media(`/_next/static/media/${url.split("/").pop()}`)})`;
});
writeFileSync(join(out, "site.css"), css);
mkdirSync(join(out, "images"));
for (const name of ["film-grain.png", "stamp-wear.png", "brass-normal.webp", "brass-surface.webp"]) cpSync(`public/images/${name}`, join(out, "images", name));
cpSync("public/models", join(out, "models"), { recursive: true });
execFileSync(esbuild, ["scripts/noir/preview-entry.ts", "--bundle", "--minify", "--format=iife", "--target=es2022", "--alias:@=./src", `--outfile=${join(out, "site.js")}`], { stdio: "inherit" });
