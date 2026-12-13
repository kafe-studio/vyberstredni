import { ICON_BODIES } from "./icon-bodies";

/** The Tabler icons the site ships (see scripts/build-icons.mjs to add one). */
export type IconName = keyof typeof ICON_BODIES;

export const isIconName = (value: string): value is IconName => value in ICON_BODIES;

/**
 * An inline SVG icon that takes the colour and size of the surrounding text (1em). Decorative: the text next to it
 * says what it means. Works in templates (via <TablerIcon>) and in HTML built in the browser.
 */
export const icon = (name: IconName, className = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" class="icon${className ? ` ${className}` : ""}" aria-hidden="true" focusable="false">${ICON_BODIES[name]}</svg>`;
