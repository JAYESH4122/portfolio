import { CanvasTexture, Group, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type WebGLRenderer } from "three";

type Paint = (context: CanvasRenderingContext2D, width: number, height: number) => void;

/** A canvas `scale` times sharper than the page, so it holds up when the camera comes close. */
function picture(renderer: WebGLRenderer, width: number, height: number, scale: number, paint: Paint) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const context = canvas.getContext("2d")!;
  context.scale(canvas.width / width, canvas.height / height);
  paint(context, width, height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return map;
}

/** Writes every line of text exactly where the browser put it. `box` is the picture's place on screen. */
function write(context: CanvasRenderingContext2D, element: Element, box: { left: number; top: number }) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent!.trim()) continue;
    const style = getComputedStyle(node.parentElement!);
    range.selectNodeContents(node);
    const rect = range.getClientRects()[0];
    if (!rect) continue;
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    context.letterSpacing = style.letterSpacing;
    context.fillStyle = style.color;
    context.textBaseline = "alphabetic";
    let text = style.textTransform === "uppercase" ? node.textContent!.toUpperCase() : node.textContent!;
    // Spaces at the start of a line take no room in the browser.
    if (context.measureText(text).width > rect.width + 1) text = text.trim();
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = context.measureText(text);
    const baseline = rect.top + (rect.height - up - down) / 2 + up;
    context.fillText(text, rect.left - box.left, baseline - box.top);
  }
}

type Place = (left: number, top: number) => [number, number];

/** A line of hero text as a flat sheet in the scene. */
export function paintText(renderer: WebGLRenderer, element: HTMLElement, place: Place) {
  const rect = element.getBoundingClientRect();
  const pad = 6;
  const range = document.createRange();
  range.selectNodeContents(element);
  const width = range.getBoundingClientRect().width + pad * 2;
  const box = { left: rect.left - pad, top: rect.top - pad };
  const height = rect.height + pad * 2;
  const map = picture(renderer, width, height, Math.min(5, 4000 / width), (context) => write(context, element, box));
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.position.set(...place(box.left + width / 2, box.top + height / 2), 0);
  mesh.renderOrder = -2;
  return mesh;
}

/** The red stamp, with a plain red back for when it turns round. */
export function paintStamp(renderer: WebGLRenderer, element: HTMLElement, wear: HTMLImageElement, place: Place) {
  // Measured straight, then put back at its angle before the browser draws again.
  element.style.rotate = "0deg";
  const rect = element.getBoundingClientRect();
  const em = parseFloat(getComputedStyle(element).fontSize);
  const red = getComputedStyle(element).getPropertyValue("--red");
  const note = element.querySelector(".stamp-note")!.getBoundingClientRect();
  const sheet = (front: boolean): Paint => (context, width, height) => {
    context.fillStyle = red;
    context.beginPath();
    context.roundRect(0, 0, width, height, em * 0.28);
    context.fill();
    context.globalCompositeOperation = "destination-in";
    context.drawImage(wear, 0, 0, width, height);
    context.globalCompositeOperation = "source-over";
    context.strokeStyle = "rgb(236 231 221 / 0.75)";
    context.lineWidth = 1;
    const inset = em * 0.22 + 0.5;
    context.beginPath();
    context.roundRect(inset, inset, width - inset * 2, height - inset * 2, em * 0.16);
    context.stroke();
    if (!front) return;
    context.fillStyle = context.strokeStyle;
    context.fillRect(note.left - rect.left, note.top - rect.top, note.width, 1);
    write(context, element, rect);
  };
  const scale = Math.min(6, 2048 / rect.width);
  const material = (front: boolean) =>
    new MeshBasicMaterial({ map: picture(renderer, rect.width, rect.height, scale, sheet(front)), transparent: true, alphaTest: 0.02, toneMapped: false });
  const [faceSide, backSide] = [material(true), material(false)];
  element.style.rotate = "";

  const geometry = new PlaneGeometry(rect.width, rect.height);
  const front = new Mesh(geometry, faceSide);
  const back = new Mesh(geometry, backSide);
  back.rotation.y = Math.PI;
  front.castShadow = back.castShadow = true;
  const group = new Group().add(front, back);
  const [x, y] = place(rect.left + rect.width / 2, rect.top + rect.height / 2);
  return { group, x, y, width: rect.width };
}
