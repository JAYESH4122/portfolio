import { CanvasTexture, MeshStandardMaterial, NoColorSpace, SRGBColorSpace, type Texture } from "three";
import { random } from "@/three/motion";
import { BONE } from "./surfaces";

type Draw = (context: CanvasRenderingContext2D, width: number, height: number) => void;

/** The page's own typefaces, as a canvas wants them. */
export function faces() {
  const style = getComputedStyle(document.documentElement);
  const family = (name: string, rest: string) => `${style.getPropertyValue(name).trim() || rest}, ${rest}`;
  return { anton: family("--font-anton", "Impact, sans-serif"), inter: family("--font-inter", "system-ui, sans-serif"), mono: family("--font-jetbrains", "monospace") };
}

/**
 * Brushed steel with words cut into it and filled with bone paint. `draw` paints
 * what is cut, in one colour; `width` and `height` are in scene units.
 */
export function engraved({ width, height, sharp, draw, tone = 62, paint = BONE, metal = 1, envMap }: {
  width: number; height: number;
  /** Pixels per scene unit. */
  sharp: number;
  draw: Draw;
  /** Grey of the steel, 0 to 255. */
  tone?: number;
  paint?: string;
  /** Below 1 the plate also takes light from the side, like painted steel. */
  metal?: number;
  envMap?: Texture;
}) {
  const [w, h] = [Math.round(width * sharp), Math.round(height * sharp)];
  const sheet = () => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return { canvas, context: canvas.getContext("2d")! };
  };
  const cut = sheet();
  cut.context.scale(sharp, sharp);
  cut.context.fillStyle = cut.context.strokeStyle = "#fff";
  draw(cut.context, width, height);
  const tinted = (color: string) => {
    const copy = sheet();
    copy.context.drawImage(cut.canvas, 0, 0);
    copy.context.globalCompositeOperation = "source-in";
    copy.context.fillStyle = color;
    copy.context.fillRect(0, 0, w, h);
    return copy.canvas;
  };

  // What it looks like: brushed lines, then the cut with its shaded upper edge and its lit lower one.
  const color = sheet();
  const rand = random(17);
  color.context.fillStyle = `rgb(${tone} ${tone} ${tone + 4})`;
  color.context.fillRect(0, 0, w, h);
  for (let i = 0; i < h * 1.4; i++) {
    const light = rand() > 0.5;
    color.context.fillStyle = `rgb(${light ? "255 252 246" : "0 0 0"} / ${rand() * 0.05})`;
    const long = w * (0.2 + rand() * 0.8);
    color.context.fillRect(rand() * w - long / 2, rand() * h, long, 0.6 + rand() * 1.4);
  }
  const edge = Math.max(1, sharp * 0.0045);
  color.context.drawImage(tinted("rgb(255 250 240 / 0.35)"), 0, edge);
  color.context.drawImage(tinted("rgb(0 0 0 / 0.9)"), 0, -edge);
  color.context.drawImage(tinted(paint), 0, 0);

  // How it feels: red is height, green is roughness, blue is metal.
  const feel = sheet();
  feel.context.fillStyle = "rgb(255 120 255)";
  feel.context.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    feel.context.fillStyle = `rgb(255 ${95 + rand() * 60} 255 / 0.25)`;
    feel.context.fillRect(rand() * w - w / 3, rand() * h, w * (0.3 + rand() * 0.6), 1 + rand() * 5);
  }
  feel.context.drawImage(tinted("rgb(0 190 0)"), 0, 0);

  const map = new CanvasTexture(color.canvas);
  map.colorSpace = SRGBColorSpace;
  const data = new CanvasTexture(feel.canvas);
  data.colorSpace = NoColorSpace;
  map.anisotropy = data.anisotropy = 8;
  const material = new MeshStandardMaterial({ map, metalness: metal, metalnessMap: data, roughness: 1, roughnessMap: data, bumpMap: data, bumpScale: 2.2, envMap: envMap ?? null, dithering: true });
  return {
    material,
    dispose() {
      [map, data, material].forEach((item) => item.dispose());
    },
  };
}

/** Text that never runs out of its space: it gets smaller instead. */
export function fitText(context: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, room: number, font: (size: number) => string) {
  context.font = font(size);
  const wide = context.measureText(text).width;
  if (wide > room) context.font = font((size * room) / wide);
  context.fillText(text, x, y);
}
