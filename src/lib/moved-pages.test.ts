import { describe, expect, it } from "vitest";
import { movedPageRedirect } from "./moved-pages";

describe("moved pages", () => {
  it("sends the old detailed quiz address to /podrobnytest/ and keeps a shared result", () => {
    expect(movedPageRedirect(new URL("https://jaknaskolu.cz/vyberstredni/test-pilot/?vysledek=a.cars~r.carRepair3")))
      .toBe("https://jaknaskolu.cz/vyberstredni/podrobnytest/?vysledek=a.cars~r.carRepair3");
    expect(movedPageRedirect(new URL("https://jaknaskolu.cz/vyberstredni/test-pilot")))
      .toBe("https://jaknaskolu.cz/vyberstredni/podrobnytest/");
  });

  it("leaves other pages alone", () => {
    expect(movedPageRedirect(new URL("https://jaknaskolu.cz/vyberstredni/test/"))).toBeNull();
    expect(movedPageRedirect(new URL("https://jaknaskolu.cz/vyberstredni/podrobnytest/"))).toBeNull();
    expect(movedPageRedirect(new URL("https://jaknaskolu.cz/vyberstredni/test-pilotx/"))).toBeNull();
  });
});
