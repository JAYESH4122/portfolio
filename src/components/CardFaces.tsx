import Image from "next/image";
import type { ReactNode } from "react";
import brainIcon from "../../public/images/projects/cards/brain-icon.webp";
import brainInput from "../../public/images/projects/cards/brain-input.webp";
import brainScreen from "../../public/images/projects/cards/brain-screen.webp";
import wearvineBlack from "../../public/images/projects/cards/wearvine-black.webp";
import wearvinePage from "../../public/images/projects/cards/wearvine-page.webp";
import wearvineWhite from "../../public/images/projects/cards/wearvine-white.webp";

export type CardFace = {
  /** The website itself, behind the edge of the card. */
  screen: ReactNode;
  /** Pieces of it that stand off the card. */
  pieces: ReactNode;
  /** The pattern on the back, and the name on it, line by line. */
  pattern: ReactNode;
  name: string[];
};

/** One stem from the top edge to the bottom one. */
const stem = "M318-90V128a112 112 0 0 1-112 112a112 112 0 0 0-112 112V780";
const leaf = "M0 0h78a78 78 0 0 1 78 78H78A78 78 0 0 1 0 0Z";

/** Rings cut in two and shifted by half a ring, so they run on into each other like the folds of a brain. */
const folds = [58, 174, 290].map((r) => ({ left: `M371 ${237 - r}a${r} ${r} 0 0 0 0 ${2 * r}`, right: `M371 ${295 - r}a${r} ${r} 0 0 1 0 ${2 * r}` }));

/** What is on the card of a project, by its slug. The home page shows the projects that have one. Sizes and places are in projects.css. */
export const cardFaces: Record<string, CardFace> = {
  wearvine: {
    screen: <Image src={wearvinePage} alt="" sizes="(min-width: 900px) 30vw, 72vw" className="screen-scroll" />,
    pieces: (
      <>
        <Image src={wearvineBlack} alt="" sizes="(min-width: 900px) 13vw, 32vw" className="piece piece-black" />
        <Image src={wearvineWhite} alt="" sizes="(min-width: 900px) 13vw, 32vw" className="piece piece-white" />
      </>
    ),
    pattern: (
      <svg viewBox="0 0 412 680" preserveAspectRatio="xMidYMid slice">
        <path className="vine-stem" d={stem} pathLength={1} />
        <g transform="translate(287 126) rotate(180)"><path className="vine-leaf" d={leaf} /></g>
        <g transform="translate(125 470)"><path className="vine-leaf" d={leaf} /></g>
      </svg>
    ),
    name: ["Wear", "Vine"],
  },
  "my-learning-brain": {
    screen: <Image src={brainScreen} alt="" sizes="(min-width: 900px) 54vw, 88vw" />,
    pieces: (
      <>
        <p className="piece piece-ask">What’s one idea you’d like to make stick?</p>
        <div className="piece piece-input"><Image src={brainInput} alt="" sizes="(min-width: 900px) 40vw, 66vw" /><span>What did I learn last week?</span></div>
        <Image src={brainIcon} alt="" sizes="180px" className="piece piece-icon" />
      </>
    ),
    pattern: (
      <svg viewBox="0 0 742 533" preserveAspectRatio="xMidYMid slice">
        <g className="folds">{folds.map(({ left, right }) => <path key={left} d={left + right} />)}</g>
      </svg>
    ),
    name: ["My", "Learning", "Brain"],
  },
};
