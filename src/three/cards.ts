import {
  CanvasTexture, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, LinearMipmapLinearFilter, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace,
  type Matrix4, type Texture, type WebGLRenderer,
} from "three";

export const CARD_RED = "#c4221e";
const FACE = "#f2ede2";
const INK = "#131313";
const PAPER = "#ece7dd";
/** Height of a card, for a width of 1. */
export const TALL = 1.4;

type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;
/** Pictures side by side in one texture, `cols` in a row, each `width` pixels wide. */
export type Sheet = { map: Texture; cols: number; rows: number };

function sheet(renderer: WebGLRenderer, faces: Paint[], cols: number, width: number): Sheet {
  const rows = Math.ceil(faces.length / cols);
  const height = Math.round(width * TALL);
  const canvas = document.createElement("canvas");
  canvas.width = cols * width;
  canvas.height = rows * height;
  const c = canvas.getContext("2d")!;
  faces.forEach((paint, i) => {
    c.save();
    c.translate((i % cols) * width, Math.floor(i / cols) * height);
    c.beginPath();
    c.rect(0, 0, width, height);
    c.clip();
    paint(c, width, height);
    c.restore();
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return { map, cols, rows };
}

/** A small square on its corner: the full stop of my name, as the suit of the deck. */
function diamond(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI / 4);
  c.fillRect(-size / 2, -size / 2, size, size);
  c.restore();
}

/** The same drawing twice, once upside down, as on every playing card. */
function twice(c: CanvasRenderingContext2D, w: number, h: number, draw: () => void) {
  draw();
  c.save();
  c.translate(w, h);
  c.rotate(Math.PI);
  draw();
  c.restore();
}

const plain: Paint = (c, w, h) => {
  c.fillStyle = FACE;
  c.fillRect(0, 0, w, h);
};

const back: Paint = (c, w, h) => {
  c.fillStyle = CARD_RED;
  c.fillRect(0, 0, w, h);
  const m = w * 0.075;
  c.strokeStyle = c.fillStyle = FACE;
  c.lineWidth = w * 0.014;
  c.strokeRect(m, m, w - 2 * m, h - 2 * m);
  c.save();
  c.beginPath();
  c.rect(m * 1.6, m * 1.6, w - 3.2 * m, h - 3.2 * m);
  c.clip();
  const step = w * 0.105;
  c.globalAlpha = 0.85;
  for (let row = -14; row <= 14; row++) {
    for (let col = -8; col <= 8; col++) diamond(c, w / 2 + (col + (row % 2 ? 0.5 : 0)) * step, h / 2 + (row * step) / 2, step * 0.27);
  }
  c.restore();
  c.fillStyle = CARD_RED;
  diamond(c, w / 2, h / 2, w * 0.36);
  c.fillStyle = FACE;
  diamond(c, w / 2, h / 2, w * 0.2);
};

/** An <svg> of the page as a picture in one colour. */
async function drawing(svg: SVGElement, color: string) {
  const image = new Image();
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="${svg.getAttribute("viewBox")}" fill="${color}">${svg.innerHTML}</svg>`;
  image.src = `data:image/svg+xml;utf8,${encodeURIComponent(markup)}`;
  await image.decode();
  return image;
}

/** Cells of the deck: first one for every skill, then these. */
export type Deck = { sheet: Sheet; skills: number; guest: number; blank: number; back: number };

/** One card for every skill on the page: red ones for the first group, black ones for the second. */
export async function paintDeck(renderer: WebGLRenderer, groups: Element[], font: string): Promise<Deck> {
  const faces = await Promise.all(
    groups.flatMap((group, i) =>
      [...group.querySelectorAll("li")].map(async (item): Promise<Paint> => {
        const color = i ? INK : CARD_RED;
        const logo = await drawing(item.querySelector("svg")!, color);
        const name = item.textContent!.trim().toUpperCase();
        return (c, w, h) => {
          plain(c, w, h);
          c.fillStyle = color;
          c.drawImage(logo, w * 0.25, h / 2 - w * 0.25, w * 0.5, w * 0.5);
          c.font = `${w * 0.1}px ${font}`;
          c.textBaseline = "top";
          twice(c, w, h, () => {
            c.drawImage(logo, w * 0.07, w * 0.075, w * 0.17, w * 0.17);
            diamond(c, w * 0.155, w * 0.325, w * 0.06);
            c.textAlign = "right";
            c.fillText(name, w * 0.92, w * 0.07);
          });
        };
      }),
    ),
  );
  const guest: Paint = (c, w, h) => {
    plain(c, w, h);
    c.fillStyle = CARD_RED;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `${w * 0.23}px ${font}`;
    ["YOUR", "PROJECT"].forEach((line, i) => c.fillText(line, w / 2, h / 2 + (i - 0.5) * w * 0.27));
    twice(c, w, h, () => diamond(c, w * 0.155, w * 0.16, w * 0.09));
  };
  const skills = faces.length;
  return { sheet: sheet(renderer, [...faces, guest, plain, back], 8, 256), skills, guest: skills, blank: skills + 1, back: skills + 2 };
}

/** The Jack: J for Jayesh. Me, twice, as on any court card. Cell 0 is the face, 1 the back. */
export function paintJack(renderer: WebGLRenderer, photo: HTMLImageElement, font: string) {
  const face: Paint = (c, w, h) => {
    plain(c, w, h);
    const [left, top, right, slant] = [w * 0.185, w * 0.09, w * 0.815, w * 0.09];
    twice(c, w, h, () => {
      c.save();
      c.beginPath();
      c.moveTo(left, top);
      c.lineTo(right, top);
      c.lineTo(right, h / 2 - slant);
      c.lineTo(left, h / 2 + slant);
      c.clip();
      c.fillStyle = CARD_RED;
      c.fillRect(0, 0, w, h);
      const size = (w * 0.69) / photo.naturalWidth;
      c.drawImage(photo, w * 0.505 - (photo.naturalWidth * size) / 2, top + w * 0.045, photo.naturalWidth * size, photo.naturalHeight * size);
      c.restore();
    });
    c.strokeStyle = FACE;
    c.lineWidth = w * 0.014;
    c.beginPath();
    c.moveTo(left, h / 2 + slant);
    c.lineTo(right, h / 2 - slant);
    c.stroke();
    c.strokeStyle = INK;
    c.lineWidth = w * 0.007;
    c.strokeRect(left, top, right - left, h - 2 * top);
    twice(c, w, h, () => {
      c.fillStyle = INK;
      c.font = `${w * 0.19}px ${font}`;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillText("J", w * 0.092, w * 0.252);
      c.fillStyle = CARD_RED;
      diamond(c, w * 0.092, w * 0.345, w * 0.072);
    });
  };
  return sheet(renderer, [face, back], 2, 1024);
}

/** How a card looks right now, besides where it is. */
export type Look = {
  /** What is on its front and on its back. */
  front: number; back: number;
  /** 0 = a plain red back, 1 = with its pattern. From there to 2 its front turns into the paper of the page. */
  pattern: number;
  /** 0 = the flat colours of the page, 1 = lit like everything else. */
  lit: number;
  /** How far it is curled, in card widths. */
  bend: number;
  /** Radius of its corners, in card widths. */
  round: number;
};

/** Up to `count` cards from one sheet of pictures. They are one unit wide and one high until their matrix says more. */
export function createCards({ map, cols, rows }: Sheet, count: number, environment: Texture) {
  const geometry = new PlaneGeometry(1, 1, 4, 12);
  const cell = new InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(DynamicDrawUsage);
  const style = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
  geometry.setAttribute("aCell", cell);
  geometry.setAttribute("aStyle", style);
  const material = new MeshStandardMaterial({ map, roughness: 0.6, metalness: 0, envMap: environment, envMapIntensity: 0.9, side: DoubleSide, alphaToCoverage: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aCell; attribute vec4 aStyle; varying vec2 vCell; varying vec4 vStyle; varying vec2 vCard; varying vec2 vSize;")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = vec3( 0.0, - aStyle.z * 8.0 * position.y, 1.0 );")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed.z += aStyle.z * ( 4.0 * position.y * position.y - 0.33 );
        vCell = aCell; vStyle = aStyle; vCard = uv; vSize = vec2( 1.0, length( instanceMatrix[1].xyz ) / max( length( instanceMatrix[0].xyz ), 0.0001 ) );`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vCell; varying vec4 vStyle; varying vec2 vCard; varying vec2 vSize; vec3 cardFlat;`)
      .replace("#include <map_fragment>", `
        vec2 card = vCard; float which = vCell.x;
        if ( ! gl_FrontFacing ) { card.x = 1.0 - card.x; which = vCell.y; }
        vec2 grid = vec2( ${cols.toFixed(1)}, ${rows.toFixed(1)} );
        which = floor( which + 0.5 );
        vec2 slot = vec2( mod( which, grid.x ), grid.y - 1.0 - floor( which / grid.x ) );
        vec2 inside = clamp( card, 0.006, 0.994 );
        vec4 print = texture2D( map, ( slot + inside ) / grid );
        if ( ! gl_FrontFacing ) print.rgb = mix( vec3( ${srgb(CARD_RED)} ), print.rgb, min( vStyle.x, 1.0 ) );
        else print.rgb = mix( print.rgb, vec3( ${srgb(PAPER)} ), clamp( vStyle.x - 1.0, 0.0, 1.0 ) );
        vec2 away = abs( vCard - 0.5 ) * vSize - vSize * 0.5 + vStyle.w;
        float edge = length( max( away, 0.0 ) ) + min( max( away.x, away.y ), 0.0 ) - vStyle.w;
        float soft = max( fwidth( edge ), 0.0001 );
        // A fine darker rim: the thickness of the paper.
        if ( gl_FrontFacing ) print.rgb *= mix( 1.0, 0.72, vStyle.y * ( 1.0 - smoothstep( 0.0, 1.4 * soft + 0.004, - edge ) ) );
        // Only the corners are cut here: the straight edges are those of the plane.
        if ( vStyle.w > 0.0 && min( away.x, away.y ) > 0.0 ) { diffuseColor.a = clamp( 0.5 - edge / soft, 0.0, 1.0 ); if ( diffuseColor.a < 0.02 ) discard; }
        cardFlat = print.rgb; diffuseColor.rgb = print.rgb;`)
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.rgb = mix( sRGBTransferOETF( vec4( cardFlat, 1.0 ) ).rgb, gl_FragColor.rgb, vStyle.y ) * diffuseColor.a;");
  };
  // The grid is written into the shader, so every sheet needs its own.
  material.customProgramCacheKey = () => `cards ${cols} ${rows}`;
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  return {
    mesh,
    set(i: number, matrix: Matrix4, look: Look) {
      mesh.setMatrixAt(i, matrix);
      cell.setXY(i, look.front, look.back);
      style.setXYZW(i, look.pattern, look.lit, look.bend, look.round);
    },
    /** After all of them are set. */
    done() {
      mesh.instanceMatrix.needsUpdate = cell.needsUpdate = style.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}

export type Cards = ReturnType<typeof createCards>;

/** A colour of the page as linear numbers for a shader. */
function srgb(hex: string) {
  return [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).toFixed(6))
    .join(", ");
}
