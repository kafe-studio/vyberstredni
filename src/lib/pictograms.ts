import { PICTOGRAM_BODIES } from "./pictogram-bodies";

/** The colour pictograms the site ships (see scripts/build-pictograms.mjs to add one). */
export type PictogramName = keyof typeof PICTOGRAM_BODIES;

/**
 * A colour pictogram (Fluent Emoji Flat) for topics: interest areas, quiz answers and section headings. Sized like the
 * surrounding text (1em) and decorative, like icon(); small interface symbols in buttons and links stay icon().
 */
export const pictogram = (name: PictogramName, className = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="1em" height="1em" class="icon pictogram${className ? ` ${className}` : ""}" aria-hidden="true" focusable="false">${PICTOGRAM_BODIES[name]}</svg>`;
