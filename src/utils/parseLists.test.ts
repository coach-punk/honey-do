import { describe, expect, it, vi } from "vite-plus/test";
import { DEFAULT_LISTS } from "../defaultLists";
import type { HoneyDoList } from "../types";
import {
  loadSavedHoneyDoLists,
  parseHoneyDoLists,
  persistHoneyDoLists,
  type StorageLike,
} from "./parseLists";

describe("parseHoneyDoLists", () => {
  it.each([
    ["array with empty object", "[{}]"],
    ["array with null", "[null]"],
    ["array of primitives", "[1,2]"],
    ["empty array", "[]"],
    ["object with non-array sections", '{"sections":"x"}'],
    ["object with section whose tasks is null", '{"sections":[{"tasks":null}]}'],
    [
      "list with missing required fields",
      JSON.stringify({
        id: "list-1",
        title: "Partial",
        sections: [{ id: "sec-1", title: "S", tasks: null, blankLinesCount: 0 }],
      }),
    ],
    [
      "list with invalid paperSize",
      JSON.stringify({
        ...DEFAULT_LISTS[0],
        paperSize: "tabloid",
      }),
    ],
    [
      "list with invalid task signifier",
      JSON.stringify({
        ...DEFAULT_LISTS[0],
        sections: [
          {
            id: "sec-1",
            title: "Section",
            blankLinesCount: 1,
            tasks: [{ id: "t-1", text: "Do thing", completed: false, signifier: "bogus" }],
          },
        ],
      }),
    ],
  ])("rejects malformed shape: %s", (_label, input) => {
    const result = parseHoneyDoLists(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.kind).toBe("shape");
    }
  });

  it("reports syntax errors separately from shape errors", () => {
    const result = parseHoneyDoLists("{not valid json");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.kind).toBe("syntax");
    }
  });

  it("accepts a valid JSON export of all lists", () => {
    const result = parseHoneyDoLists(JSON.stringify(DEFAULT_LISTS));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lists).toEqual(DEFAULT_LISTS);
    }
  });

  it("accepts a valid JSON export of a single active list", () => {
    const single: HoneyDoList = {
      ...DEFAULT_LISTS[0],
      bulletStyle: "bujo",
      showBujoLegend: true,
      sections: [
        {
          id: "sec-1",
          title: "Kitchen",
          blankLinesCount: 2,
          tasks: [
            {
              id: "t-1",
              text: "Fix faucet",
              completed: false,
              signifier: "priority",
              priority: "A",
              contexts: ["@home"],
              dueDate: "2026-12-20",
              notes: "Need wrench",
            },
          ],
        },
      ],
    };

    const result = parseHoneyDoLists(JSON.stringify(single));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lists).toEqual([single]);
    }
  });

  it("rejects a single list object when allowSingle is false", () => {
    const result = parseHoneyDoLists(JSON.stringify(DEFAULT_LISTS[0]), { allowSingle: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.kind).toBe("shape");
    }
  });
});

describe("loadSavedHoneyDoLists", () => {
  function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
    data: Map<string, string>;
  } {
    const data = new Map<string, string>(Object.entries(initial));
    return {
      data,
      getItem(key: string) {
        return data.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        data.set(key, value);
      },
    };
  }

  it("falls back to defaults without overwriting corrupt localStorage data", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const corruptRaw = '[{"sections":"x"}]';
    const storage = createMemoryStorage({ honeydo_lists_storage_v1: corruptRaw });

    const loaded = loadSavedHoneyDoLists(storage, "honeydo_lists_storage_v1", DEFAULT_LISTS);

    expect(loaded.lists).toBe(DEFAULT_LISTS);
    expect(loaded.corruptRaw).toBe(corruptRaw);
    expect(storage.getItem("honeydo_lists_storage_v1")).toBe(corruptRaw);
    errorSpy.mockRestore();
  });

  it("returns validated lists when localStorage holds valid data", () => {
    const storage = createMemoryStorage({
      honeydo_lists_storage_v1: JSON.stringify(DEFAULT_LISTS),
    });

    const loaded = loadSavedHoneyDoLists(storage, "honeydo_lists_storage_v1", DEFAULT_LISTS);

    expect(loaded.lists).toEqual(DEFAULT_LISTS);
    expect(loaded.corruptRaw).toBeNull();
  });

  it("still persists updated lists if writing the corrupt backup throws", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const data = new Map<string, string>([["honeydo_lists_storage_v1", '{"sections":"x"}']]);
    const storage: StorageLike = {
      getItem(key) {
        return data.get(key) ?? null;
      },
      setItem(key, value) {
        if (key === "honeydo_lists_storage_v1_corrupt_backup") {
          throw new Error("QuotaExceededError");
        }
        data.set(key, value);
      },
    };

    const result = persistHoneyDoLists(storage, "honeydo_lists_storage_v1", DEFAULT_LISTS, {
      key: "honeydo_lists_storage_v1_corrupt_backup",
      raw: '{"sections":"x"}',
    });

    expect(result).toEqual({ backupWritten: false, listsWritten: true });
    expect(storage.getItem("honeydo_lists_storage_v1")).toBe(JSON.stringify(DEFAULT_LISTS));
    expect(storage.getItem("honeydo_lists_storage_v1_corrupt_backup")).toBeNull();
    errorSpy.mockRestore();
  });

  it("reports both writes failed so caller can retry backup on a later save", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const storage: StorageLike = {
      getItem: () => '{"sections":"x"}',
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };

    const result = persistHoneyDoLists(storage, "honeydo_lists_storage_v1", DEFAULT_LISTS, {
      key: "honeydo_lists_storage_v1_corrupt_backup",
      raw: '{"sections":"x"}',
    });

    expect(result).toEqual({ backupWritten: false, listsWritten: false });
    errorSpy.mockRestore();
  });
});
