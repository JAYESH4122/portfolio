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
};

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
  },
};
