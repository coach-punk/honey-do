import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { SectionBlock } from "../components/SectionBlock";
import { Sidebar } from "../components/Sidebar";
import { TodoMvcControls } from "../components/TodoMvcControls";
import type { HoneyDoList, TaskItem } from "../types";
import { isTaskDone } from "./taskStatus";
import { exportToTodoTxt } from "./todotxt";

const listWithMismatchedTask: HoneyDoList = {
  id: "list-mismatch",
  title: "Mismatch Check",
  subtitle: "Testing completion consistency",
  assignedTo: "",
  assignedBy: "",
  targetDate: "",
  paperSize: "letter",
  layoutMode: "full-page",
  columns: "1",
  printContentMode: "filled",
  createdAt: 1,
  updatedAt: 1,
  sections: [
    {
      id: "sec-1",
      title: "Section 1",
      blankLinesCount: 0,
      tasks: [
        {
          id: "t-mismatch",
          text: "Done via BuJo signifier only",
          completed: false,
          signifier: "completed",
        },
        {
          id: "t-open",
          text: "Still open",
          completed: false,
          signifier: "todo",
        },
      ],
    },
  ],
};

describe("isTaskDone", () => {
  it("treats completed: false with signifier: 'completed' as done", () => {
    const task: TaskItem = {
      id: "t-1",
      text: "Check gutters",
      completed: false,
      signifier: "completed",
    };
    expect(isTaskDone(task)).toBe(true);
  });

  it("treats completed: true as done regardless of signifier", () => {
    expect(isTaskDone({ id: "t-2", text: "A", completed: true })).toBe(true);
    expect(isTaskDone({ id: "t-3", text: "B", completed: true, signifier: "todo" })).toBe(true);
  });

  it("treats non-completed tasks with non-completed signifiers as not done", () => {
    expect(isTaskDone({ id: "t-4", text: "C", completed: false })).toBe(false);
    expect(isTaskDone({ id: "t-5", text: "D", completed: false, signifier: "migrated" })).toBe(
      false,
    );
    expect(isTaskDone({ id: "t-6", text: "E", completed: false, signifier: "priority" })).toBe(
      false,
    );
  });
});

describe("task completion consistency across components and export", () => {
  it("counts completed: false + signifier: 'completed' as done in Sidebar, TodoMvcControls, SectionBlock, and exportToTodoTxt", () => {
    const noop = () => {
      return;
    };

    const sidebarHtml = renderToStaticMarkup(
      <Sidebar
        isOpen={true}
        lists={[listWithMismatchedTask]}
        activeListId={listWithMismatchedTask.id}
        onSelectList={noop}
        onNewList={noop}
        onDuplicateList={noop}
        onDeleteList={noop}
        onOpenExportModal={noop}
        onOpenImportModal={noop}
        onClearCompleted={noop}
      />,
    );

    const controlsHtml = renderToStaticMarkup(
      <TodoMvcControls
        list={listWithMismatchedTask}
        currentFilter="all"
        onChangeFilter={noop}
        onClearCompleted={noop}
        onToggleAll={noop}
      />,
    );

    const completedSectionHtml = renderToStaticMarkup(
      <SectionBlock
        section={listWithMismatchedTask.sections[0]}
        printContentMode="filled"
        taskFilter="completed"
        onUpdateTitle={noop}
        onDeleteSection={noop}
        onAddTask={noop}
        onUpdateTask={noop}
        onDeleteTask={noop}
        onUpdateBlankLines={noop}
      />,
    );

    const todoTxt = exportToTodoTxt(listWithMismatchedTask);

    expect(controlsHtml).toContain("Completed (1)");
    expect(sidebarHtml).toContain("1/2 done");
    expect(completedSectionHtml).toContain("Done via BuJo signifier only");
    expect(completedSectionHtml).not.toContain("Still open");
    expect(todoTxt).toMatch(/^x \d{4}-\d{2}-\d{2} Done via BuJo signifier only/m);
  });
});
