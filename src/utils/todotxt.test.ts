import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_LISTS } from "../defaultLists";
import type { HoneyDoList } from "../types";
import {
  exportToTodoTxt,
  importFromTodoTxt,
  projectTagToTitle,
  titleToProjectTag,
} from "./todotxt";

function makeSampleList(): HoneyDoList {
  return {
    id: "list-roundtrip",
    title: "Weekend Home Plan",
    subtitle: "Spring Maintenance",
    assignedTo: "Alex",
    assignedBy: "Jordan",
    targetDate: "2026-12-20",
    paperSize: "letter",
    layoutMode: "full-page",
    columns: "2",
    printContentMode: "filled",
    bulletStyle: "checkbox",
    showBujoLegend: true,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    sections: [
      {
        id: "sec-1",
        title: "Yard & Exterior",
        blankLinesCount: 4,
        tasks: [
          {
            id: "t-1",
            text: "Clean leaves from gutters",
            completed: true,
            signifier: "completed",
            priority: "A",
            contexts: ["@yard"],
            dueDate: "2026-12-19",
          },
          {
            id: "t-2",
            text: "Buy cedar mulch +HomeDepot +Landscaping",
            completed: false,
            signifier: "todo",
            priority: "B",
            contexts: ["@errands"],
          },
        ],
      },
      {
        id: "sec-2",
        title: "Quick and Easy Fixes",
        blankLinesCount: 3,
        tasks: [
          {
            id: "t-3",
            text: "Oil squeaky pantry hinge",
            completed: false,
            signifier: "migrated",
          },
        ],
      },
      {
        id: "sec-3",
        title: "Empty Backlog Section",
        blankLinesCount: 6,
        tasks: [],
      },
    ],
  };
}

describe("todo.txt round-trip export and import", () => {
  it("preserves completed task priority on round-trip", () => {
    const original = makeSampleList();
    const exported = exportToTodoTxt(original);
    const reimported = importFromTodoTxt(exported);

    const yardSection = reimported.sections.find((s) => s.title === "Yard & Exterior");
    expect(yardSection).toBeDefined();
    expect(yardSection?.tasks[0].completed).toBe(true);
    expect(yardSection?.tasks[0].priority).toBe("A");
  });

  it("preserves extra +project tags in task text without dropping them or changing sections", () => {
    const original = makeSampleList();
    const exported = exportToTodoTxt(original);
    const reimported = importFromTodoTxt(exported);

    const yardSection = reimported.sections.find((s) => s.title === "Yard & Exterior");
    expect(yardSection).toBeDefined();
    expect(yardSection?.tasks[1].text).toBe("Buy cedar mulch +HomeDepot +Landscaping");
  });

  it("preserves extra +project tags when importing plain third-party todo.txt lines", () => {
    const raw = "(A) Pick up lumber +Garage +HomeDepot @store";
    const imported = importFromTodoTxt(raw);

    expect(imported.sections).toHaveLength(1);
    expect(imported.sections[0].title).toBe("Garage");
    expect(imported.sections[0].tasks[0].text).toBe("Pick up lumber +HomeDepot");
    expect(imported.sections[0].tasks[0].contexts).toEqual(["@store"]);
  });

  it("preserves section title casing and keeps 'and' vs '&' distinct", () => {
    const original = makeSampleList();
    const exported = exportToTodoTxt(original);
    const reimported = importFromTodoTxt(exported);

    expect(reimported.sections.map((s) => s.title)).toEqual([
      "Yard & Exterior",
      "Quick and Easy Fixes",
      "Empty Backlog Section",
    ]);
  });

  it("preserves empty sections and blankLinesCount for every section", () => {
    const original = makeSampleList();
    const exported = exportToTodoTxt(original);
    const reimported = importFromTodoTxt(exported);

    expect(reimported.sections).toHaveLength(3);
    expect(reimported.sections[0].blankLinesCount).toBe(4);
    expect(reimported.sections[1].blankLinesCount).toBe(3);
    expect(reimported.sections[2]).toMatchObject({
      title: "Empty Backlog Section",
      blankLinesCount: 6,
      tasks: [],
    });
  });

  it("preserves assignedBy and list header metadata on round-trip", () => {
    const original = makeSampleList();
    const exported = exportToTodoTxt(original);
    const reimported = importFromTodoTxt(exported);

    expect(reimported.title).toBe("Weekend Home Plan");
    expect(reimported.subtitle).toBe("Spring Maintenance");
    expect(reimported.assignedTo).toBe("Alex");
    expect(reimported.assignedBy).toBe("Jordan");
    expect(reimported.targetDate).toBe("2026-12-20");
  });

  it("supports pri:X completed priority syntax from external todo.txt files", () => {
    const imported = importFromTodoTxt("x 2026-12-19 Paint trim +Garage pri:B");
    expect(imported.sections[0].tasks[0]).toMatchObject({
      text: "Paint trim",
      completed: true,
      priority: "B",
    });
  });

  it("preserves literal pri:X tokens in task text on Honey-Do round-trip", () => {
    const original: HoneyDoList = {
      ...makeSampleList(),
      sections: [
        {
          id: "sec-pri",
          title: "Electrical",
          blankLinesCount: 1,
          tasks: [
            {
              id: "t-a",
              text: "Label breaker pri:B in panel",
              completed: false,
              signifier: "todo",
            },
            {
              id: "t-b",
              text: "Replaced fuse pri:C",
              completed: true,
              signifier: "completed",
            },
          ],
        },
      ],
    };

    const reimported = importFromTodoTxt(exportToTodoTxt(original));
    expect(reimported.sections[0].tasks[0].text).toBe("Label breaker pri:B in panel");
    expect(reimported.sections[0].tasks[0].priority).toBeNull();
    expect(reimported.sections[0].tasks[1].text).toBe("Replaced fuse pri:C");
    expect(reimported.sections[0].tasks[1].priority).toBeNull();
  });

  it("preserves empty section titles without merging into General Tasks or leaking +General", () => {
    const original: HoneyDoList = {
      ...makeSampleList(),
      sections: [
        {
          id: "sec-empty-title",
          title: "",
          blankLinesCount: 2,
          tasks: [
            { id: "t-1", text: "Untitled section task", completed: false, signifier: "todo" },
          ],
        },
        {
          id: "sec-general-tasks",
          title: "General Tasks",
          blankLinesCount: 3,
          tasks: [{ id: "t-2", text: "Real general task", completed: false, signifier: "todo" }],
        },
      ],
    };

    const reimported = importFromTodoTxt(exportToTodoTxt(original));
    expect(reimported.sections).toHaveLength(2);
    expect(reimported.sections[0].title).toBe("");
    expect(reimported.sections[0].tasks[0].text).toBe("Untitled section task");
    expect(reimported.sections[1].title).toBe("General Tasks");
    expect(reimported.sections[1].tasks[0].text).toBe("Real general task");
  });

  it("clamps oversized blank-lines counts from pasted section comments", () => {
    const raw = [
      "# Section: Huge | blank-lines: 999999999999999999999999",
      "Check roof +Huge",
      "# Section: Also Huge | blank-lines: 100000",
      "Wash siding +Also_Huge",
    ].join("\n");

    const imported = importFromTodoTxt(raw);
    expect(imported.sections[0].blankLinesCount).toBeLessThanOrEqual(50);
    expect(imported.sections[1].blankLinesCount).toBeLessThanOrEqual(50);
  });

  it("round-trips titleToProjectTag and projectTagToTitle without mangling casing or 'and'", () => {
    expect(projectTagToTitle(titleToProjectTag("Yard & Exterior"))).toBe("Yard & Exterior");
    expect(projectTagToTitle(titleToProjectTag("Quick and Easy Fixes"))).toBe(
      "Quick and Easy Fixes",
    );
  });

  it("round-trips DEFAULT_LISTS including empty sections and blankLinesCount", () => {
    for (const original of DEFAULT_LISTS) {
      const reimported = importFromTodoTxt(exportToTodoTxt(original));
      expect(reimported.title).toBe(original.title);
      expect(reimported.subtitle).toBe(original.subtitle);
      expect(reimported.assignedTo).toBe(original.assignedTo);
      expect(reimported.assignedBy).toBe(original.assignedBy);
      expect(reimported.targetDate).toBe(original.targetDate);
      expect(
        reimported.sections.map((s) => ({
          title: s.title,
          blankLinesCount: s.blankLinesCount,
          texts: s.tasks.map((t) => t.text),
        })),
      ).toEqual(
        original.sections.map((s) => ({
          title: s.title,
          blankLinesCount: s.blankLinesCount,
          texts: s.tasks.map((t) => t.text),
        })),
      );
    }
  });
});
