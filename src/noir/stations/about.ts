import { CylinderGeometry, Group, Mesh, TorusGeometry } from "three";
import { createCoin } from "@/three/brass";
import { createLetter, shatter } from "@/three/letters";
import { random } from "@/three/motion";
import { site } from "@/config/site";
import { placeBullet } from "../bullet";
import { overFloor, under } from "../camera";
import { engraved, faces } from "../engrave";
import { free, Kit } from "../kit";
import type { Build } from "../station";
import { CAPITAL, createLine } from "../type";
import font from "@/three/anton.json";

/** The round stamp, cut into steel: words along the rim, rings, and the red dot of my name in the middle. */
function createSeal(words: string) {
  const { inter } = faces();
  const face = engraved({
    width: 2, height: 2, sharp: 512, tone: 92,
    draw(context) {
      context.translate(1, 1);
      // The end of a turned cylinder carries its picture a quarter round.
      context.rotate(-Math.PI / 2);
      context.lineWidth = 0.014;
      for (const r of [0.95, 0.6, 0.555]) {
        context.beginPath();
        context.arc(0, 0, r, 0, Math.PI * 2);
        context.stroke();
      }
      // Fine lines, as on an old watch.
      context.lineWidth = 0.005;
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        context.beginPath();
        context.moveTo(Math.cos(a) * 0.24, Math.sin(a) * 0.24);
        context.lineTo(Math.cos(a) * 0.52, Math.sin(a) * 0.52);
        context.stroke();
      }
      context.font = `600 0.2px ${inter}`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      const text = [...words.toUpperCase()];
      const wide = text.map((char) => context.measureText(char).width);
      const gap = (Math.PI * 2 * 0.775 - wide.reduce((a, b) => a + b, 0)) / text.length;
      let along = -0.36 * 0.775;
      text.forEach((char, i) => {
        const a = (along + wide[i] / 2) / 0.775;
        context.save();
        context.rotate(a);
        context.fillText(char, 0, -0.775);
        context.restore();
        along += wide[i] + gap;
      });
    },
  });
  return face;
}

export const buildAbout: Build = ({ surfaces, window }) => {
  const { phone, width, height } = window;
  const group = new Group();
  // --- The headline: three lines stacked like blocks, the last one on the floor.
  const size = 1;
  const step = CAPITAL * size + 0.085;
  const depth = 0.34;
  // On a phone every word of weight gets a line of its own.
  const words = phone ? site.manifesto.flatMap((text) => text.match(/^(.+)\s(\S+)$/)?.slice(1) ?? [text]) : site.manifesto;
  const lines = words.map((text, i) => {
    const line = createLine(text, size, depth, surfaces.letter);
    line.group.position.set(0, (words.length - 1 - i) * step, i * 0.05);
    group.add(line.group);
    return line;
  });
  const wide = Math.max(...lines.map((line) => line.width));
  const tall = step * (words.length - 1) + CAPITAL;

  // --- What is left of the P: pieces and two coins on the floor beside it.
  const unit = 100 / font.upm;
  const letter = createLetter({ char: "P", left: 0, top: 0, width: 47, height: (font.ascent - font.descent) * unit }, 100, 34, surfaces.letter);
  const pieces = shatter(letter, 34, [12, 18], phone ? 12 : 26);
  const rand = random(41);
  const rubble = new Kit(1);
  pieces.forEach(({ geometry, size: big }, i) => {
    const s = 0.0088;
    const lie = big * s * 0.42;
    const last = lines[lines.length - 1].width;
    const x = phone ? wide * (0.42 + rand() * 0.5) : last + 0.12 + rand() * (wide - last) * 0.62;
    rubble.add(surfaces.letter, geometry, { at: [x, lie + (i % 5 === 0 ? 0.12 : 0), phone ? 1.15 + rand() * 0.8 : 0.15 + rand() * 0.7], turn: [rand() * 6, rand() * 6, rand() * 6], scale: s });
  });
  letter.mesh.geometry.dispose();
  group.add(rubble.build());
  const coin = createCoin(surfaces.brass, 0.25);
  for (const [x, z, turn] of [[wide * 0.8, 1.15, 0.2], [wide * 1.02, 0.3, 1.1]]) {
    const mesh = new Mesh(coin.geometry, coin.material);
    mesh.scale.setScalar(0.105);
    mesh.position.set(x, 0.018, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  // --- The bullet has gone past, on its way to the wall panel.
  const at: [number, number, number] = [wide + (phone ? -0.62 : 0.62), phone ? step * 3.45 : step * 1.5 + 0.1, 0.95];
  group.add(placeBullet(surfaces.brass, phone ? 0.4 : 0.42, at, [0, 0.25, 0.04]));

  const seal = createSeal("Strategy • Engineering • Code • ");
  const disc = new Group();
  const body = new Mesh(new CylinderGeometry(1, 1, 0.16, 96).rotateX(Math.PI / 2), surfaces.dark);
  const rim = new Mesh(new TorusGeometry(1.0, 0.045, 16, 96).translate(0, 0, 0.075), surfaces.steel);
  const front = new Mesh(new CylinderGeometry(0.97, 0.97, 0.01, 96).rotateX(Math.PI / 2), [surfaces.dark, seal.material, surfaces.dark]);
  front.position.z = 0.082;
  const dot = new Mesh(new CylinderGeometry(0.15, 0.17, 0.05, 48).rotateX(Math.PI / 2).translate(0, 0, 0.1), surfaces.red);
  disc.add(body, rim, front, dot);
  disc.traverse((item) => (item.castShadow = item.receiveShadow = true));
  group.add(disc);

  const region = window.box(".stop-title");
  return {
    group,
    back: 1.5,
    shot: {
      at: [wide / 2, tall / 2, 0], size: [wide * 1.03, tall * (phone ? 1.14 : 1.17)], yaw: phone ? -16 : -24, pitch: phone ? 9 : 5, lens: 30, region,
    },
    light: {
      pool: { from: [wide * 0.12, tall + 3.6, 5.6], to: [wide * 0.46, tall * 0.42, 0], wide: 26, power: 235 },
      wash: { from: [wide * 0.3, tall + 0.8, 0.9], to: [wide * 0.42, tall * 0.7, -1.5], wide: 52, power: 13 },
      edge: { from: [4, 3, -2.5], power: 2 },
      ember: { at: [at[0] - 0.12, at[1] - 0.05, at[2] - 0.5], power: 3.4, reach: 6 },
    },
    settle(camera) {
      const box = window.box(".seal");
      const depthOf = camera.position.distanceTo(group.position.clone().set(wide / 2, tall / 2, 0)) * (phone ? 0.8 : 0.7);
      const { point, pixel } = under(camera, box.left + box.width / 2, box.top + box.height / 2, width, height, overFloor(camera, { ...box, height: box.height * 1.1 }, width, height, depthOf));
      disc.position.copy(point);
      disc.quaternion.copy(camera.quaternion);
      disc.rotateY(-0.38);
      disc.rotateX(-0.14);
      disc.scale.setScalar((box.width / 2) * pixel * 0.95);
    },
    dispose() {
      seal.dispose();
      free(group);
    },
  };
};
