/** Size of the drawing on the card, in pixels. */
export const [CARD_W, CARD_H] = [568, 960];

/** The squares on its red side, from the full stop in the middle outwards: strong there, finer the further they have come. */
export const WAVE = Array.from({ length: 11 }, (_, i) => ({ size: 74 * 1.34 ** i, turn: i * 11, line: 15 * 0.88 ** i }));
