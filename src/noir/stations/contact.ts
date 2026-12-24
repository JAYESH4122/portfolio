import { Group, Mesh, PlaneGeometry } from "three";
import { block, free, Kit } from "../kit";
import { overFloor, under } from "../camera";
import { engraved } from "../engrave";
import type { Build } from "../station";
import { CAPITAL, createLine } from "../type";

const LINES = ["Let’s build", "something", "meaningful"];

/** The last words, the bullet as their full stop, and the form in its light. */
export const buildContact: Build = ({ surfaces, window }) => {
  const { phone, width, height, view } = window;
  const group = new Group();
  const step = CAPITAL + 0.09;
  const words = LINES.map((text, i) => {
    const line = createLine(text, 1, 0.36, surfaces.letter);
    line.group.position.set(0, (LINES.length - 1 - i) * step, i * 0.05);
    group.add(line.group);
    return line;
  });
  const stop = createLine(".", 1, 0.36, surfaces.red);
  const end = words[2].width;
  stop.group.position.set(end + 0.03, 0, 0.1);
  group.add(stop.group);
  const wide = Math.max(...words.map((line) => line.width), end + stop.width + 0.03);
  const tall = step * 2 + CAPITAL;

  // --- The slab under the form: every field is a slot milled into it.
  const slab = new Group();
  group.add(slab);
  let done = () => {};
  const region = window.box(".stop-title");
  return {
    group, back: 1.5,
    shot: { at: [wide / 2, tall / 2, 0], size: [wide * (phone ? 1.02 : 0.95), tall * 1.02], yaw: phone ? 13 : 20, pitch: 4, lens: 30, region },
    light: {
      pool: { from: [wide * 0.9, tall + 3.4, 5.4], to: [wide * 0.5, tall * 0.45, 0], wide: 27, power: phone ? 190 : 200 },
      wash: { from: [wide * 0.5, tall + 0.6, 0.6], to: [wide * 0.5, tall * 0.6, -1.5], wide: 50, power: 10.2 },
      edge: { from: [-3.5, 3, -2.2], power: 2 },
      ember: { at: [end + 0.5, 0.95, 1.15], power: 3.2, reach: 8 },
    },
    settle(camera) {
      const box = window.box(".form");
      const away = camera.position.distanceTo(group.position.clone().set(wide / 2, tall / 2, 0)) * 0.84;
      const { point, pixel } = under(camera, box.left + box.width / 2, box.top + box.height / 2, width, height, overFloor(camera, box, width, height, away));
      const [w, h] = [box.width, box.height];
      const page = view.getBoundingClientRect();
      const slots = [...view.querySelectorAll<HTMLElement>(".form .slot")].map((item) => {
        const rect = item.getBoundingClientRect();
        return { x: rect.left - page.left - box.left, y: rect.top - page.top - box.top, w: rect.width, h: rect.height };
      });
      const face = engraved({
        width: w, height: h, sharp: Math.min(2, 2048 / w), tone: 62, paint: "#0a0a0b", metal: 0.35,
        draw(c) {
          for (const slot of slots) {
            c.beginPath();
            c.roundRect(slot.x, slot.y, slot.w, slot.h, 5);
            c.fill();
          }
        },
      });
      face.material.bumpScale = 3;
      const kit = new Kit(0.004);
      kit.add(surfaces.dark, block(w + 14, h + 14, 26, 6), { at: [0, 0, -13.5] });
      const plate = new Mesh(new PlaneGeometry(w, h), face.material);
      plate.receiveShadow = true;
      slab.clear();
      slab.add(kit.build(), plate);
      slab.position.copy(point);
      slab.quaternion.copy(camera.quaternion);
      slab.scale.setScalar(pixel);
      done = () => face.dispose();
    },
    dispose() {
      done();
      free(group);
    },
  };
};
