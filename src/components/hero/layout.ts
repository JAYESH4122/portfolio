import { STACKED_ASPECT } from "./config";
import glyphs from "./glyphs.json";

/**
 * Units: 1 world unit is 100px of the 1456x819 reference image, measured on the
 * plane z = 0, where the fronts of the letters sit.
 */
export type Char = keyof typeof glyphs;

export interface LetterPlacement {
  char: Char;
  /** Centre of the baseline. */
  x: number;
  y: number;
  /** Cap height. */
  size: number;
}

export interface Layout {
  stacked: boolean;
  /** Height of the view on the plane z = 0. */
  viewHeight: number;
  cameraY: number;
  letters: LetterPlacement[];
  /** Portrait: position of the eyes, and world units per photo pixel, at z = 0. */
  person: { x: number; eyeY: number; scale: number };
}

/** Portrait photo landmarks, in photo pixels. */
export const PHOTO = { width: 952, height: 1259, eyeX: 458, eyeY: 207, top: 34 } as const;

/** How far the outlines are pushed outwards, per unit of cap height. */
export const EMBOLDEN = 0.012;
const GAP = 0.022;

const inkWidth = (c: Char) => glyphs[c].right - glyphs[c].left + 2 * EMBOLDEN;

function lineWidth(line: Char[]) {
  return line.reduce((w, c) => w + inkWidth(c), 0) + GAP * (line.length - 1);
}

function setLine(text: string, centerX: number, baseline: number, size: number): LetterPlacement[] {
  const line = text.split("") as Char[];
  let x = centerX - (lineWidth(line) * size) / 2;
  return line.map((char) => {
    const w = inkWidth(char) * size;
    const placed = { char, x: x + w / 2, y: baseline, size };
    x += w + GAP * size;
    return placed;
  });
}

const widthOf = (text: string) => lineWidth(text.split("") as Char[]);

function wide(aspect: number): Layout {
  // At 16:9 and wider this is the reference framing. Narrower windows pull back
  // to keep the whole word in frame.
  const viewHeight = Math.max(8.19, 14.56 / aspect);
  const cameraY = (viewHeight - 8.19) * 0.15;
  const width = 12;
  const eyeY = 1.375;
  const bottom = cameraY - viewHeight / 2 - 0.3;
  return {
    stacked: false,
    viewHeight,
    cameraY,
    letters: setLine("PORTFOLIO", 0, -1.68, width / widthOf("PORTFOLIO")),
    person: {
      x: -0.3,
      eyeY,
      // Never let the cut-off bottom edge of the photo into frame.
      scale: Math.max(0.006, (eyeY - bottom) / (PHOTO.height - PHOTO.eyeY)),
    },
  };
}

function stacked(aspect: number, heightPx: number): Layout {
  const viewHeight = 8.44;
  const viewWidth = viewHeight * aspect;
  const lineGap = 0.13;
  const top = viewHeight / 2 - Math.max(1.05, (96 / heightPx) * viewHeight); // clears the name and role

  let first = (viewWidth * 0.9) / widthOf("PORT");
  let second = (viewWidth * 0.9) / widthOf("FOLIO");
  const fit = Math.min(1, (viewHeight * (aspect < 0.5 ? 0.48 : 0.44)) / (first + second));
  first *= fit;
  second *= fit;

  const baseline1 = top - first;
  const baseline2 = baseline1 - lineGap - second;

  const scale = Math.min((viewWidth * 1.3) / PHOTO.width, 0.0064);
  const headTop = baseline2 + second * 0.62;
  return {
    stacked: true,
    viewHeight,
    cameraY: 0,
    letters: [...setLine("PORT", 0, baseline1, first), ...setLine("FOLIO", 0, baseline2, second)],
    person: {
      x: 0,
      eyeY: headTop - (PHOTO.eyeY - PHOTO.top) * scale,
      scale,
    },
  };
}

export function computeLayout(aspect: number, heightPx: number): Layout {
  return aspect < STACKED_ASPECT ? stacked(aspect, heightPx) : wide(aspect);
}
