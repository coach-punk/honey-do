import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_LISTS, createNewList } from "./defaultLists";

describe("defaultLists", () => {
  it("provides non-empty starter lists with sections", () => {
    expect(DEFAULT_LISTS.length).toBeGreaterThan(0);
    for (const list of DEFAULT_LISTS) {
      expect(list.id).toBeTruthy();
      expect(list.sections.length).toBeGreaterThan(0);
    }
  });

  it("createNewList creates a checklist with the requested title and starter sections", () => {
    const list = createNewList("GARAGE CLEANUP");
    expect(list.title).toBe("GARAGE CLEANUP");
    expect(list.id.startsWith("list-")).toBe(true);
    expect(list.sections.length).toBe(2);
    expect(list.paperSize).toBe("letter");
    expect(list.layoutMode).toBe("full-page");
  });
});
