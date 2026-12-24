import type { Group, PerspectiveCamera, Texture, WebGLRenderer } from "three";
import type { Region, Shot } from "./camera";
import type { Light } from "./rig";
import type { Surfaces } from "./surfaces";

export type Window = {
  phone: boolean; width: number; height: number;
  /** The section's text, as laid out by the browser. */
  view: HTMLElement;
  /** Where an element of the section is, once the section fills the window. */
  box(selector: string): Region;
};
export type Tools = { renderer: WebGLRenderer; surfaces: Surfaces; studio: Texture; window: Window };

/** One place in the world. */
export type Station = {
  group: Group;
  shot: Shot;
  light: Light;
  /** Distance of the wall behind it. */
  back: number;
  /** Hides wall or floor where they would be in the way. */
  floor?: boolean;
  /** Puts things under parts of the page, once the camera stands. */
  settle?(camera: PerspectiveCamera): void;
  dispose(): void;
};
export type Build = (tools: Tools) => Station | Promise<Station>;
