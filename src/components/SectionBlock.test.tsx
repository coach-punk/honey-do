// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vite-plus/test";
import type { TaskFilter, TaskItem, TaskSection } from "../types";
import { SectionBlock } from "./SectionBlock";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
});

interface HarnessProps {
  initialTasks: TaskItem[];
  taskFilter?: TaskFilter;
  returnNewTaskId?: boolean;
}

function SectionHarness({
  initialTasks,
  taskFilter = "all",
  returnNewTaskId = true,
}: HarnessProps) {
  const [section, setSection] = useState<TaskSection>({
    id: "sec-1",
    title: "Test Section",
    blankLinesCount: 0,
    tasks: initialTasks,
  });

  let nextCounter = 1;

  const handleAddTask = (text = "") => {
    const newId = `t-new-${nextCounter++}-${section.tasks.length}`;
    const newTask: TaskItem = {
      id: newId,
      text,
      completed: false,
      signifier: "todo",
    };
    setSection((prev) => ({ ...prev, tasks: [...prev.tasks, newTask] }));
    return returnNewTaskId ? newId : undefined;
  };

  const handleUpdateTask = (taskId: string, updates: Partial<TaskItem>) => {
    setSection((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...updates } : t)),
    }));
  };

  const handleDeleteTask = (taskId: string) => {
    setSection((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  };

  return (
    <SectionBlock
      section={section}
      printContentMode="filled"
      taskFilter={taskFilter}
      onUpdateTitle={ignoreSectionEvent}
      onDeleteSection={ignoreSectionEvent}
      onAddTask={handleAddTask}
      onUpdateTask={handleUpdateTask}
      onDeleteTask={handleDeleteTask}
      onUpdateBlankLines={ignoreSectionEvent}
    />
  );
}

function mountHarness(props: HarnessProps): HTMLDivElement {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(<SectionHarness {...props} />);
  });
  return container;
}

function getTaskInputs(host: HTMLElement): HTMLTextAreaElement[] {
  return Array.from(host.querySelectorAll<HTMLTextAreaElement>("textarea.task-text-input"));
}

function ignoreSectionEvent() {
  return;
}

function pressKey(input: HTMLTextAreaElement, key: string) {
  act(() => {
    input.focus();
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
}

describe("SectionBlock keyboard focus under filters", () => {
  it("Backspace on an empty task under 'active' filter focuses the previous visible active task", () => {
    const host = mountHarness({
      taskFilter: "active",
      initialTasks: [
        { id: "t-done-1", text: "Done 1", completed: true, signifier: "completed" },
        { id: "t-active-1", text: "Active 1", completed: false, signifier: "todo" },
        { id: "t-done-2", text: "Done 2", completed: true, signifier: "completed" },
        { id: "t-active-2", text: "", completed: false, signifier: "todo" },
      ],
    });

    const inputsBefore = getTaskInputs(host);
    expect(inputsBefore.map((i) => i.value)).toEqual(["Active 1", ""]);

    pressKey(inputsBefore[1], "Backspace");

    const inputsAfter = getTaskInputs(host);
    expect(inputsAfter.map((i) => i.value)).toEqual(["Active 1"]);
    expect(document.activeElement).toBe(inputsAfter[0]);
  });

  it("Backspace on an empty task under 'completed' filter focuses the previous visible completed task", () => {
    const host = mountHarness({
      taskFilter: "completed",
      initialTasks: [
        { id: "t-active-1", text: "Active 1", completed: false, signifier: "todo" },
        { id: "t-done-1", text: "Done 1", completed: true, signifier: "completed" },
        { id: "t-done-2", text: "", completed: true, signifier: "completed" },
      ],
    });

    const inputsBefore = getTaskInputs(host);
    expect(inputsBefore.map((i) => i.value)).toEqual(["Done 1", ""]);

    pressKey(inputsBefore[1], "Backspace");

    const inputsAfter = getTaskInputs(host);
    expect(inputsAfter.map((i) => i.value)).toEqual(["Done 1"]);
    expect(document.activeElement).toBe(inputsAfter[0]);
  });

  it("Enter on an earlier row focuses the newly appended task immediately after render (no 50ms timer)", () => {
    const host = mountHarness({
      taskFilter: "all",
      initialTasks: [
        { id: "t-1", text: "First", completed: false, signifier: "todo" },
        { id: "t-2", text: "Second", completed: false, signifier: "todo" },
      ],
    });

    const inputsBefore = getTaskInputs(host);
    pressKey(inputsBefore[0], "Enter");

    const inputsAfter = getTaskInputs(host);
    expect(inputsAfter.map((i) => i.value)).toEqual(["First", "Second", ""]);
    expect(document.activeElement).toBe(inputsAfter[2]);
  });

  it("Enter under 'active' filter focuses the newly added task after render", () => {
    const host = mountHarness({
      taskFilter: "active",
      initialTasks: [
        { id: "t-done", text: "Done", completed: true, signifier: "completed" },
        { id: "t-active", text: "Active", completed: false, signifier: "todo" },
      ],
    });

    const inputsBefore = getTaskInputs(host);
    expect(inputsBefore.map((i) => i.value)).toEqual(["Active"]);

    pressKey(inputsBefore[0], "Enter");

    const inputsAfter = getTaskInputs(host);
    expect(inputsAfter.map((i) => i.value)).toEqual(["Active", ""]);
    expect(document.activeElement).toBe(inputsAfter[1]);
  });

  it("Enter also focuses the newly added task when onAddTask returns void", () => {
    const host = mountHarness({
      taskFilter: "active",
      returnNewTaskId: false,
      initialTasks: [
        { id: "t-done", text: "Done", completed: true, signifier: "completed" },
        { id: "t-active", text: "Active", completed: false, signifier: "todo" },
      ],
    });

    const inputsBefore = getTaskInputs(host);
    pressKey(inputsBefore[0], "Enter");

    const inputsAfter = getTaskInputs(host);
    expect(inputsAfter.map((i) => i.value)).toEqual(["Active", ""]);
    expect(document.activeElement).toBe(inputsAfter[1]);
  });
});
