/** The machine is drawn 688 wide, from 36,24 to 724,824. The flat picture and the 3D one share these places. */
export const SIZE = { left: 36, top: 24, width: 688, height: 800 };
/** Where each thing stands. The last one has a shelf to itself. */
export const SLOTS: [x: number, y: number][] = [[182, 222], [394, 222], [182, 390], [394, 390], [286, 556]];
/** The buttons: the last one is as wide as two. */
export const PADS: [x: number, y: number, width: number][] = [[536, 172, 68], [620, 172, 68], [536, 248, 68], [620, 248, 68], [536, 324, 152]];
/** The middle of the card reader. The machine turns about it, so the flying card always meets it. */
export const READER: [x: number, y: number] = [612, 471];
