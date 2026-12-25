import { TIME } from "@/story/hero-story";

/** The photo for a moment of the story, numbered as the desktop files are. One at a time, never two. */
const COUNT = { turn: 13, raise: 9 };
const FROM: [time: number, frame: number][] = [
  // He turns: slow at first, slow at the end.
  ...Array.from({ length: COUNT.turn }, (_, i): [number, number] => {
    const s = i / COUNT.turn;
    return [TIME.turn[0] + (TIME.turn[1] - TIME.turn[0]) * (s + 0.08 * Math.sin(2 * Math.PI * s)), i + 1];
  }),
  // The hand rises ...
  ...Array.from({ length: COUNT.raise }, (_, i): [number, number] => [TIME.raise[0] + ((TIME.raise[1] - TIME.raise[0]) * i) / COUNT.raise, i + 14]),
  // ... holds, winds up ...
  [TIME.raise[1], 23], [TIME.wind - 0.012, 24], [TIME.wind, 25],
  // ... and snaps.
  [TIME.snap, 26], [TIME.snap + 0.014, 27], [TIME.snap + 0.028, 28],
];
/** Which of the 28 photos the 16 for phones are. */
const PHONE = [2, 4, 6, 8, 10, 12, 14, 16, 18, 19, 20, 22, 23, 24, 26, 28];

/** Counts from 1; 0 = still the photo of the page. */
export function frameAt(t: number, phone: boolean) {
  const frame = FROM.reduce((found, [time, number]) => (t >= time ? number : found), 0);
  return phone ? PHONE.filter((number) => number <= frame).length : frame;
}
