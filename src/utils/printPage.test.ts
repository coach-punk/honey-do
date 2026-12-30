import { describe, expect, it } from "vite-plus/test";
import { getPrintPageCss } from "./printPage";

describe("getPrintPageCss", () => {
  it("uses letter portrait for the default full-page sheet", () => {
    expect(getPrintPageCss("letter", "full-page")).toBe(
      "@page { size: letter portrait; margin: 0.45in; }",
    );
  });

  it("uses A4 landscape for half-sheet 2-up", () => {
    expect(getPrintPageCss("a4", "half-sheet-2up")).toBe(
      "@page { size: A4 landscape; margin: 0.35in; }",
    );
  });
});
