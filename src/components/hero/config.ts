/** Your details. Everything the hero says about you comes from here. */
export const DETAILS = {
  name: "Jayesh PJ",
  role: "Full-stack developer",
  tagline: "Pixel-perfect interactive experiences, from concept to production.",
  menu: [
    { label: "Work", href: "#work" },
    { label: "About", href: "#about" },
    { label: "Contact", href: "#contact" },
  ],
} as const;

/** Viewports narrower than this (width / height) get the PORT / FOLIO layout. */
export const STACKED_ASPECT = 1;

export const PIXEL_RATIO = { min: 1.5, max: 2 } as const;

/** Moments of the film, on the 0 to 1 progress value. */
export const SHOT_AT = 0.345;
export const IMPACT_AT = 0.694;
