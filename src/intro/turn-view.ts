import { createHeroView } from "@/three/hero-view";

/**
 * The opening for HERO_INTRO = "turn". Everything it needs lives in this folder.
 * Not built yet: until then it plays the current opening.
 */
export const createTurnView: typeof createHeroView = (...args) => createHeroView(...args);
