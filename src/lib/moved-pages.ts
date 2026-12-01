/**
 * Pages that moved. The old pages no longer exist as assets, so their requests reach the Worker, which sends them
 * on for good (301). The query string is kept: already shared result links (?vysledek=…) still open the result.
 */
const MOVED_PAGES: ReadonlyArray<readonly [from: string, to: string]> = [
  // The detailed interest quiz, first published as a pilot.
  ["/vyberstredni/test-pilot", "/vyberstredni/podrobnytest/"],
];

export const movedPageRedirect = (url: URL): string | null => {
  const moved = MOVED_PAGES.find(([from]) => url.pathname === from || url.pathname.startsWith(`${from}/`));
  return moved ? `${url.origin}${moved[1]}${url.search}` : null;
};
