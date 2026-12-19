import type { HoneyDoList, TaskItem, TaskSection } from "../types";
import { isCompletedSignifier, isTaskDone } from "./taskStatus";

/**
 * Normalizes a section title to a valid Todo.txt project tag (+ProjectTag)
 * while preserving casing and keeping "&" distinct from "and".
 * e.g., "Yard & Exterior" -> "Yard_&_Exterior"
 */
export function titleToProjectTag(title: string): string {
  const cleaned = title.trim().replace(/^\++/, "").replace(/\s+/g, "_");
  return cleaned || "General";
}

/**
 * Converts a Todo.txt project tag back to a human-readable section title
 * without forcing uppercase or rewriting "and" to "&".
 * e.g., "Garage_Workshop" -> "Garage Workshop"
 */
export function projectTagToTitle(tag: string): string {
  return tag.replace(/_/g, " ").trim() || "General";
}

/**
 * Formats a date into YYYY-MM-DD.
 */
function formatDate(timestamp: number | Date = new Date()): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Exports a HoneyDoList into standard Todo.txt plain text with readable
 * comment metadata so Honey-Do round-trips losslessly.
 */
export function exportToTodoTxt(list: HoneyDoList): string {
  const lines: string[] = [];
  const today = formatDate();

  // Header comments for context and lossless round-trip metadata
  lines.push(`# Honey-Do: ${list.title}`);
  if (list.subtitle) lines.push(`# Subtitle: ${list.subtitle}`);
  if (list.assignedTo) lines.push(`# Assigned To: ${list.assignedTo}`);
  if (list.assignedBy) lines.push(`# Assigned By: ${list.assignedBy}`);
  if (list.targetDate) lines.push(`# Target Date: ${list.targetDate}`);

  list.sections.forEach((section) => {
    lines.push("");
    lines.push(`# Section: ${section.title} | blank-lines: ${section.blankLinesCount}`);

    const projectTag = titleToProjectTag(section.title);

    section.tasks.forEach((task) => {
      if (!task.text.trim()) return;

      const parts: string[] = [];
      const isDone = isTaskDone(task);

      // 1. Completion marker & completion date
      if (isDone) {
        parts.push("x", today);
      }

      // 2. Priority: (A), (B), etc. (preserved even for completed tasks)
      if (task.priority) {
        const pri = task.priority.toUpperCase().replace(/[()]/g, "");
        if (/^[A-Z]$/.test(pri)) {
          parts.push(`(${pri})`);
        }
      }

      // 3. Task text
      parts.push(task.text.trim());

      // 4. Section project tag (+ProjectName)
      parts.push(`+${projectTag}`);

      // 5. Contexts (@context)
      if (task.contexts && task.contexts.length > 0) {
        task.contexts.forEach((ctx) => {
          const formattedCtx = ctx.startsWith("@") ? ctx : `@${ctx}`;
          parts.push(formattedCtx);
        });
      }

      // 6. Due date (due:YYYY-MM-DD)
      if (task.dueDate) {
        parts.push(`due:${task.dueDate}`);
      }

      // 7. BuJo signifier key-value if non-default (also preserve explicit "todo" on priority A)
      const normalizedPri = task.priority?.toUpperCase().replace(/[()]/g, "");
      if (
        task.signifier &&
        !isCompletedSignifier(task.signifier) &&
        (task.signifier !== "todo" || (!isDone && normalizedPri === "A"))
      ) {
        parts.push(`bujo:${task.signifier}`);
      }

      lines.push(parts.join(" "));
    });
  });

  return lines.join("\n");
}

const VALID_SIGNIFIERS = new Set<NonNullable<TaskItem["signifier"]>>([
  "migrated",
  "scheduled",
  "priority",
  "note",
  "todo",
  "completed",
]);

const MAX_BLANK_LINES = 50;

function parseSectionComment(comment: string): { title: string; blankLinesCount: number } | null {
  const match = comment.match(/^section:\s*(.*)$/i);
  if (!match) return null;

  let body = match[1].trim();
  let blankLinesCount = 2;

  const blankLinesMatch = body.match(/^(.*?)\s*\|\s*blank-lines:\s*(\d+)\s*$/i);
  if (blankLinesMatch) {
    body = blankLinesMatch[1].trim();
    const parsedCount = Number.parseInt(blankLinesMatch[2], 10);
    blankLinesCount = Number.isFinite(parsedCount)
      ? Math.min(MAX_BLANK_LINES, Math.max(0, parsedCount))
      : 2;
  }

  return {
    title: body,
    blankLinesCount,
  };
}

/**
 * Parses raw Todo.txt content into a structured HoneyDoList.
 */
export function importFromTodoTxt(
  rawText: string,
  defaultTitle = "IMPORTED TODO.TXT LIST",
): HoneyDoList {
  const lines = rawText.split(/\r?\n/);
  const sections: TaskSection[] = [];
  const sectionByTitle = new Map<string, TaskSection>();
  const sectionByTag = new Map<string, TaskSection>();
  const defaultSectionTitle = "General Tasks";

  let hasHoneyDoHeader = false;
  let hasExplicitSubtitle = false;
  let listTitle = defaultTitle;
  let subtitle = "Imported from Todo.txt";
  let assignedTo = "";
  let assignedBy = "";
  let targetDate = "";
  let currentSection: TaskSection | null = null;

  const createSection = (title: string, blankLinesCount = 2): TaskSection => {
    const section: TaskSection = {
      id: "sec-" + Math.random().toString(36).substring(2, 9),
      title,
      tasks: [],
      blankLinesCount,
    };
    sections.push(section);
    if (!sectionByTitle.has(title)) {
      sectionByTitle.set(title, section);
    }
    const tag = titleToProjectTag(title);
    if (!sectionByTag.has(tag)) {
      sectionByTag.set(tag, section);
    }
    return section;
  };

  const getOrCreateSection = (title: string, blankLinesCount = 2): TaskSection => {
    const existing = sectionByTitle.get(title);
    if (existing) return existing;
    return createSection(title, blankLinesCount);
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Parse header and section comments
    if (line.startsWith("#")) {
      const comment = line.replace(/^#+\s*/, "");
      const lower = comment.toLowerCase();
      if (lower.startsWith("honey-do:")) {
        hasHoneyDoHeader = true;
        listTitle = comment.replace(/^honey-do:\s*/i, "").trim() || listTitle;
      } else if (lower.startsWith("subtitle:")) {
        hasExplicitSubtitle = true;
        subtitle = comment.replace(/^subtitle:\s*/i, "").trim();
      } else if (lower.startsWith("assigned to:")) {
        assignedTo = comment.replace(/^assigned to:\s*/i, "").trim();
      } else if (lower.startsWith("assigned by:")) {
        assignedBy = comment.replace(/^assigned by:\s*/i, "").trim();
      } else if (lower.startsWith("target date:")) {
        targetDate = comment.replace(/^target date:\s*/i, "").trim();
      } else {
        const parsedSection = parseSectionComment(comment);
        if (parsedSection) {
          currentSection = createSection(parsedSection.title, parsedSection.blankLinesCount);
        }
      }
      continue;
    }

    let remaining = line;
    let completed = false;
    let priority: string | null = null;
    const contexts: string[] = [];
    let dueDate: string | undefined = undefined;
    let signifier: TaskItem["signifier"] = undefined;

    // Check completion: starts with "x "
    if (/^x\s+/i.test(remaining)) {
      completed = true;
      remaining = remaining.replace(/^x\s+/i, "");
      // Check for completion date: YYYY-MM-DD
      const dateMatch = remaining.match(/^(\d{4}-\d{2}-\d{2})\s+/);
      if (dateMatch) {
        remaining = remaining.slice(dateMatch[0].length);
      }
    }

    // Check priority: (A)
    const priMatch = remaining.match(/^(\([A-Za-z]\))\s+/);
    if (priMatch) {
      priority = priMatch[1].replace(/[()]/g, "").toUpperCase();
      remaining = remaining.slice(priMatch[0].length);
    }

    // Check creation date: YYYY-MM-DD
    const creationMatch = remaining.match(/^(\d{4}-\d{2}-\d{2})\s+/);
    if (creationMatch) {
      remaining = remaining.slice(creationMatch[0].length);
    }

    // Extract tags from remaining string while preserving token order for extra +tags
    const tokens = remaining.split(/\s+/);
    const bodyTokens: string[] = [];
    const projectTokenIndices: { bodyIndex: number; tag: string }[] = [];

    for (const token of tokens) {
      if (token.startsWith("+") && token.length > 1) {
        projectTokenIndices.push({ bodyIndex: bodyTokens.length, tag: token.slice(1) });
        bodyTokens.push(token);
      } else if (token.startsWith("@") && token.length > 1) {
        contexts.push(token);
      } else if (token.toLowerCase().startsWith("due:")) {
        dueDate = token.slice(4);
      } else if (
        completed &&
        !priority &&
        !hasHoneyDoHeader &&
        token.toLowerCase().startsWith("pri:") &&
        token.length === 5 &&
        /^[A-Za-z]$/.test(token.slice(4))
      ) {
        priority = token.slice(4).toUpperCase();
      } else if (token.toLowerCase().startsWith("bujo:")) {
        const val = token.slice(5) as NonNullable<TaskItem["signifier"]>;
        if (VALID_SIGNIFIERS.has(val)) {
          signifier = val;
        }
      } else {
        bodyTokens.push(token);
      }
    }

    let targetSection: TaskSection;
    let stripBodyIndex: number | null = null;

    if (currentSection) {
      const currentTag = titleToProjectTag(currentSection.title);
      let matchedCurrentIndex: number | null = null;
      for (let i = projectTokenIndices.length - 1; i >= 0; i--) {
        if (projectTokenIndices[i].tag === currentTag) {
          matchedCurrentIndex = projectTokenIndices[i].bodyIndex;
          break;
        }
      }

      if (matchedCurrentIndex !== null) {
        targetSection = currentSection;
        stripBodyIndex = matchedCurrentIndex;
      } else {
        const knownMatch = projectTokenIndices.find((entry) => sectionByTag.has(entry.tag));
        if (knownMatch) {
          targetSection = sectionByTag.get(knownMatch.tag)!;
          stripBodyIndex = knownMatch.bodyIndex;
        } else {
          targetSection = currentSection;
        }
      }
    } else if (projectTokenIndices.length > 0) {
      const firstProject = projectTokenIndices[0];
      targetSection = getOrCreateSection(projectTagToTitle(firstProject.tag));
      stripBodyIndex = firstProject.bodyIndex;
    } else {
      targetSection = getOrCreateSection(defaultSectionTitle);
    }

    const textTokens =
      stripBodyIndex === null ? bodyTokens : bodyTokens.filter((_, idx) => idx !== stripBodyIndex);

    const taskText = textTokens.join(" ").trim();
    if (!taskText && projectTokenIndices.length === 0) continue;

    if (!signifier) {
      signifier = completed ? "completed" : priority === "A" ? "priority" : "todo";
    }

    const taskItem: TaskItem = {
      id: "task-" + Math.random().toString(36).substring(2, 9),
      text: taskText || "Untitled task",
      completed,
      priority,
      contexts: contexts.length > 0 ? contexts : undefined,
      dueDate,
      signifier,
    };

    targetSection.tasks.push(taskItem);
  }

  if (hasHoneyDoHeader && !hasExplicitSubtitle) {
    subtitle = "";
  }

  if (sections.length === 0) {
    sections.push({
      id: "sec-" + Math.random().toString(36).substring(2, 9),
      title: defaultSectionTitle,
      tasks: [],
      blankLinesCount: 4,
    });
  }

  const now = Date.now();
  return {
    id: "list-" + Math.random().toString(36).substring(2, 9),
    title: listTitle,
    subtitle,
    assignedTo,
    assignedBy,
    targetDate,
    sections,
    paperSize: "letter",
    layoutMode: "full-page",
    columns: sections.length > 2 ? "2" : "1",
    printContentMode: "filled",
    bulletStyle: "checkbox",
    showBujoLegend: true,
    createdAt: now,
    updatedAt: now,
  };
}
