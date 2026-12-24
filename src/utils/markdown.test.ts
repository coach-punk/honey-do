import { describe, expect, it } from "vite-plus/test";
import type { HoneyDoList } from "../types";
import { exportToMarkdown, importFromMarkdown, looksLikeMarkdown } from "./markdown";
import { exportToTodoTxt } from "./todotxt";

function sampleList(): HoneyDoList {
  return {
    id: "list-md",
    title: "HONEY-DO LIST",
    subtitle: "Weekend Maintenance & Fixes",
    assignedTo: "Honey",
    assignedBy: "Me",
    targetDate: "This Weekend",
    paperSize: "letter",
    layoutMode: "full-page",
    columns: "2",
    printContentMode: "filled",
    createdAt: 1,
    updatedAt: 1,
    sections: [
      {
        id: "sec-yard",
        title: "Yard & Exterior",
        blankLinesCount: 2,
        tasks: [
          {
            id: "t1",
            text: "Clean leaves from front and back gutters",
            completed: true,
            signifier: "completed",
            dueDate: "2026-12-24",
            notes: "Use the tall ladder",
          },
          {
            id: "t2",
            text: "Trim back overhanging branches near roof line",
            completed: false,
            signifier: "todo",
          },
        ],
      },
    ],
  };
}

describe("markdown import/export", () => {
  it("round-trips Honey-Do markdown including metadata, completion, due dates, and blank lines", () => {
    const exported = exportToMarkdown(sampleList());
    const imported = importFromMarkdown(exported);

    expect(imported.title).toBe("HONEY-DO LIST");
    expect(imported.subtitle).toBe("Weekend Maintenance & Fixes");
    expect(imported.assignedTo).toBe("Honey");
    expect(imported.assignedBy).toBe("Me");
    expect(imported.targetDate).toBe("This Weekend");
    expect(imported.sections).toHaveLength(1);
    expect(imported.sections[0].title).toBe("Yard & Exterior");
    expect(imported.sections[0].blankLinesCount).toBe(2);
    expect(imported.sections[0].tasks).toHaveLength(2);
    expect(imported.sections[0].tasks[0]).toMatchObject({
      text: "Clean leaves from front and back gutters",
      completed: true,
      dueDate: "2026-12-24",
      notes: "Use the tall ladder",
    });
    expect(imported.sections[0].tasks[1].completed).toBe(false);
  });

  it("detects Honey-Do markdown and leaves Todo.txt headers to the Todo.txt parser", () => {
    expect(looksLikeMarkdown(exportToMarkdown(sampleList()))).toBe(true);
    expect(looksLikeMarkdown("- [ ] Buy mulch\n- [x] Sweep porch")).toBe(true);
    expect(looksLikeMarkdown(exportToTodoTxt(sampleList()))).toBe(false);
    expect(looksLikeMarkdown("(A) Fix faucet +Plumbing")).toBe(false);
  });

  it("round-trips task text that contains notes or due tokens", () => {
    const list = sampleList();
    list.sections[0].tasks[1].text = "Ask about notes: ladder rental due:2026-12-31";
    const imported = importFromMarkdown(exportToMarkdown(list));
    expect(imported.sections[0].tasks[1].text).toBe(
      "Ask about notes: ladder rental due:2026-12-31",
    );
    expect(imported.sections[0].tasks[1].dueDate).toBeUndefined();
    expect(imported.sections[0].tasks[1].notes).toBeUndefined();
  });

  it("round-trips non-ISO due dates", () => {
    const list = sampleList();
    list.sections[0].tasks[1].dueDate = "next-weekend";
    const imported = importFromMarkdown(exportToMarkdown(list));
    expect(imported.sections[0].tasks[1].dueDate).toBe("next-weekend");
    expect(imported.sections[0].tasks[1].text).toBe(
      "Trim back overhanging branches near roof line",
    );
  });

  it("keeps For/From/Target metadata when those values end with an asterisk", () => {
    const list = sampleList();
    list.assignedTo = "Honey*";
    list.assignedBy = "Me*";
    list.targetDate = "Friday*";
    const imported = importFromMarkdown(exportToMarkdown(list));
    expect(imported.subtitle).toBe("Weekend Maintenance & Fixes");
    expect(imported.assignedTo).toBe("Honey*");
    expect(imported.assignedBy).toBe("Me*");
    expect(imported.targetDate).toBe("Friday*");
  });

  it("reimports an exported checklist whose sections have no tasks or blank lines", () => {
    const list = sampleList();
    list.sections[0].tasks = [];
    list.sections[0].blankLinesCount = 0;
    const exported = exportToMarkdown(list);
    const imported = importFromMarkdown(exported);
    expect(imported.sections).toHaveLength(1);
    expect(imported.sections[0].title).toBe("Yard & Exterior");
    expect(imported.sections[0].tasks).toHaveLength(0);
  });
});
