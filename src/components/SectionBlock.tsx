import React, { useEffect, useRef } from "react";
import type {
  TaskSection,
  TaskItem,
  PrintContentMode,
  BulletStyle,
  TaskFilter,
  TaskSignifier,
} from "../types";
import { BujoBullet } from "./BujoBullet";
import { isCompletedSignifier, isTaskDone } from "../utils/taskStatus";

type PendingFocusTarget =
  | { kind: "task-id"; taskId: string }
  | { kind: "new-task"; previousTaskIds: ReadonlySet<string> }
  | null;

interface SectionBlockProps {
  section: TaskSection;
  printContentMode: PrintContentMode;
  bulletStyle?: BulletStyle;
  taskFilter?: TaskFilter;
  onUpdateTitle: (title: string) => void;
  onDeleteSection: () => void;
  onAddTask: (text?: string) => string | void;
  onUpdateTask: (taskId: string, updates: Partial<TaskItem>) => void;
  onDeleteTask: (taskId: string) => void;
  onUpdateBlankLines: (count: number) => void;
}

export const SectionBlock: React.FC<SectionBlockProps> = ({
  section,
  printContentMode,
  bulletStyle = "checkbox",
  taskFilter = "all",
  onUpdateTitle,
  onDeleteSection,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onUpdateBlankLines,
}) => {
  const taskInputsRef = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const pendingFocusRef = useRef<PendingFocusTarget>(null);
  const sectionRef = useRef<HTMLDivElement | null>(null);

  // Filter tasks based on TodoMVC filter state
  const visibleTasks = section.tasks.filter((task) => {
    const isDone = isTaskDone(task);
    if (taskFilter === "active") return !isDone;
    if (taskFilter === "completed") return isDone;
    return true;
  });

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;

    let targetId: string | null = null;
    if (pending.kind === "task-id") {
      targetId = pending.taskId;
    } else {
      const added = section.tasks.find((t) => !pending.previousTaskIds.has(t.id));
      targetId = added?.id ?? null;
    }

    pendingFocusRef.current = null;

    if (targetId) {
      taskInputsRef.current[targetId]?.focus();
    }
  }, [section.tasks, taskFilter]);

  const resizeTaskField = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    const resizeAll = () => {
      for (const el of Object.values(taskInputsRef.current)) {
        resizeTaskField(el);
      }
    };

    resizeAll();
    const sectionEl = sectionRef.current;
    if (!sectionEl || typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", resizeAll);
      return () => window.removeEventListener("resize", resizeAll);
    }

    let lastWidth = sectionEl.getBoundingClientRect().width;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width === lastWidth) return;
      lastWidth = width;
      resizeAll();
    });
    observer.observe(sectionEl);

    const fonts = document.fonts;
    const onFontsLoaded = () => resizeAll();
    void fonts?.ready.then(onFontsLoaded);
    fonts?.addEventListener("loadingdone", onFontsLoaded);

    return () => {
      observer.disconnect();
      fonts?.removeEventListener("loadingdone", onFontsLoaded);
    };
  }, [section.tasks, taskFilter]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, task: TaskItem) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const previousTaskIds = new Set(section.tasks.map((t) => t.id));
      const createdId = onAddTask("");
      pendingFocusRef.current =
        typeof createdId === "string"
          ? { kind: "task-id", taskId: createdId }
          : { kind: "new-task", previousTaskIds };
    } else if (e.key === "Backspace" && task.text === "" && visibleTasks.length > 0) {
      e.preventDefault();
      const visibleIndex = visibleTasks.findIndex((t) => t.id === task.id);
      const prevTaskId = visibleIndex > 0 ? visibleTasks[visibleIndex - 1]?.id : null;
      pendingFocusRef.current = prevTaskId ? { kind: "task-id", taskId: prevTaskId } : null;
      onDeleteTask(task.id);
    }
  };

  const handleToggleCompleted = (task: TaskItem) => {
    const nextCompleted = !isTaskDone(task);
    const nextSignifier: TaskSignifier = nextCompleted ? "completed" : "todo";
    onUpdateTask(task.id, { completed: nextCompleted, signifier: nextSignifier });
  };

  const handleSelectSignifier = (task: TaskItem, signifier: TaskSignifier) => {
    const isCompleted = isCompletedSignifier(signifier);
    onUpdateTask(task.id, {
      signifier,
      completed: isCompleted,
    });
  };

  const isBlankTemplate = printContentMode === "blank-template";
  const effectiveBlankCount = isBlankTemplate
    ? Math.max(section.blankLinesCount + section.tasks.length, 5)
    : section.blankLinesCount;

  return (
    <div className="sheet-section" ref={sectionRef}>
      <div className="section-header">
        <div className="section-title-wrap">
          <input
            type="text"
            className="section-title-input"
            value={section.title}
            onChange={(e) => onUpdateTitle(e.target.value)}
            placeholder="SECTION TITLE..."
          />
        </div>

        <div className="section-controls no-print">
          <div className="blank-line-stepper" title="Blank handwriting lines for pen write-ins">
            <span>Lines:</span>
            <button
              type="button"
              className="stepper-btn"
              onClick={() => onUpdateBlankLines(Math.max(0, section.blankLinesCount - 1))}
              aria-label="Decrease blank lines"
            >
              -
            </button>
            <span style={{ minWidth: "12px", textAlign: "center" }}>{section.blankLinesCount}</span>
            <button
              type="button"
              className="stepper-btn"
              onClick={() => onUpdateBlankLines(section.blankLinesCount + 1)}
              aria-label="Increase blank lines"
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="icon-btn-ghost danger"
            onClick={onDeleteSection}
            title="Delete section"
            aria-label="Delete section"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Actual tasks (hidden when printContentMode === 'blank-template') */}
      {!isBlankTemplate && (
        <div className="task-list">
          {visibleTasks.map((task) => {
            const isCompleted = isTaskDone(task);
            return (
              <div key={task.id} className={`task-row ${isCompleted ? "completed" : ""}`}>
                <BujoBullet
                  bulletStyle={bulletStyle}
                  signifier={task.signifier}
                  completed={isCompleted}
                  taskLabel={task.text || "untitled task"}
                  onToggle={() => handleToggleCompleted(task)}
                  onSelectSignifier={(sig) => handleSelectSignifier(task, sig)}
                />

                {/* Priority tag (Todo.txt) */}
                {task.priority && (
                  <span
                    className="task-priority-tag"
                    title={`Todo.txt Priority: (${task.priority})`}
                  >
                    ({task.priority})
                  </span>
                )}

                <textarea
                  ref={(el) => {
                    if (el) {
                      taskInputsRef.current[task.id] = el;
                      resizeTaskField(el);
                    } else {
                      delete taskInputsRef.current[task.id];
                    }
                  }}
                  className="task-text-input"
                  rows={1}
                  value={task.text}
                  onChange={(e) => {
                    onUpdateTask(task.id, { text: e.target.value.replace(/\s*\n\s*/g, " ") });
                    resizeTaskField(e.target);
                  }}
                  onKeyDown={(e) => handleKeyDown(e, task)}
                  placeholder="Enter task item..."
                />

                {(task.dueDate || task.notes || (task.contexts && task.contexts.length > 0)) && (
                  <div className="task-contexts-wrap">
                    {task.dueDate && (
                      <span className="task-due-date" title={`Due ${task.dueDate}`}>
                        due {task.dueDate}
                      </span>
                    )}
                    {task.notes && (
                      <span className="task-notes" title={task.notes}>
                        {task.notes}
                      </span>
                    )}
                    {task.contexts?.map((ctx, i) => (
                      <span key={i} className="task-context-badge">
                        {ctx}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  className="task-delete-btn no-print"
                  onClick={() => onDeleteTask(task.id)}
                  title="Delete task"
                  aria-label="Delete task"
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Blank ruled lines for pen write-ins */}
      {effectiveBlankCount > 0 && (
        <div className="blank-lines-group">
          {Array.from({ length: effectiveBlankCount }).map((_, i) => (
            <div key={i} className="blank-ruled-line" title="Blank handwriting line for pen">
              {bulletStyle === "bujo" ? (
                <div className="bujo-blank-glyph" />
              ) : (
                <div className="task-checkbox-mock" />
              )}
              <div className="blank-line-rule" />
            </div>
          ))}
        </div>
      )}

      {/* Add Task prompt button (Screen only) */}
      {!isBlankTemplate && (
        <button
          type="button"
          className="btn-add-task-inline no-print"
          onClick={() => onAddTask("")}
        >
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          Add Task
        </button>
      )}
    </div>
  );
};
