import type { HoneyDoList, TaskItem, TaskSection } from "../types";
import { newId } from "./ids";
import { isTaskDone } from "./taskStatus";

const BLANK_LINE_TEXT = "___________________";
const CHECKBOX_LINE = /^[-*]\s+\[([ xX])\]\s+(.*)$/;

function createEmptyList(title: string): HoneyDoList {
  const now = Date.now();
  return {
    id: newId("list"),
    title,
    subtitle: "",
    assignedTo: "",
    assignedBy: "",
    targetDate: "",
    sections: [],
    paperSize: "letter",
    layoutMode: "full-page",
    columns: "1",
    printContentMode: "filled",
    bulletStyle: "checkbox",
    showBujoLegend: true,
    createdAt: now,
    updatedAt: now,
  };
}

function createSection(title: string): TaskSection {
  return {
    id: newId("sec"),
    title,
    tasks: [],
    blankLinesCount: 0,
  };
}

function flattenInline(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function escapeTaskText(text: string): string {
  return flattenInline(text).replace(/\\/g, "\\\\").replace(/:/g, "\\:");
}

function unescapeTaskText(text: string): string {
  return text.replace(/\\(.)/g, "$1");
}

function parseTaskText(raw: string): Pick<TaskItem, "text" | "dueDate" | "notes"> {
  let text = raw.trim();
  let notes: string | undefined;
  let dueDate: string | undefined;

  const notesMatch = text.match(/(?<!\\)\s+notes:\s*(.+)$/i);
  if (notesMatch) {
    notes = unescapeTaskText(notesMatch[1].trim());
    text = text.slice(0, notesMatch.index).trim();
  }

  const dueMatch = text.match(/(?<!\\)\s+due:(.+)\s*$/i);
  if (dueMatch) {
    dueDate = unescapeTaskText(dueMatch[1]);
    text = text.slice(0, dueMatch.index).trim();
  }

  return { text: unescapeTaskText(text), dueDate, notes };
}

function formatTaskLine(task: TaskItem): string {
  const parts = [`- [${isTaskDone(task) ? "x" : " "}] ${escapeTaskText(task.text)}`];
  if (task.dueDate) parts.push(`due:${flattenInline(task.dueDate)}`);
  if (task.notes) parts.push(`notes: ${flattenInline(task.notes)}`);
  return parts.join(" ");
}

export function markdownHasImportableContent(list: HoneyDoList, rawText: string): boolean {
  if (list.sections.some((section) => section.tasks.length > 0 || section.blankLinesCount > 0)) {
    return true;
  }
  return /^###\s+\S/m.test(rawText);
}

/**
 * Exports a HoneyDoList as GitHub Flavored Markdown with Honey-Do metadata.
 */
export function exportToMarkdown(list: HoneyDoList): string {
  let md = `# ${list.title}\n`;
  if (list.subtitle) md += `*${list.subtitle}*\n`;
  if (list.targetDate) md += `**Target Date:** ${list.targetDate}\n`;
  if (list.assignedTo) md += `**For:** ${list.assignedTo}\n`;
  if (list.assignedBy) md += `**From:** ${list.assignedBy}\n`;
  md += `\n---\n\n`;

  list.sections.forEach((sec) => {
    md += `### ${sec.title}\n\n`;
    sec.tasks.forEach((task) => {
      md += `${formatTaskLine(task)}\n`;
    });
    if (sec.blankLinesCount > 0) {
      for (let i = 0; i < sec.blankLinesCount; i++) {
        md += `- [ ] ${BLANK_LINE_TEXT}\n`;
      }
    }
    md += `\n`;
  });

  return md;
}

/**
 * Detects Honey-Do / GFM checklist Markdown without treating Todo.txt headers as Markdown.
 */
export function looksLikeMarkdown(raw: string): boolean {
  const text = raw.trim();
  if (!text) return false;
  if (/^#\s*honey-do:/im.test(text)) return false;
  if (/^###\s+\S/m.test(text)) return true;
  if (/^[-*]\s+\[[ xX]\]\s+/m.test(text)) return true;
  if (/^#\s+\S/m.test(text) && /^\*\*[^*]+:\*\*/m.test(text)) return true;
  return false;
}

/**
 * Parses Honey-Do Markdown (and plain GFM checklists) into a HoneyDoList.
 */
export function importFromMarkdown(
  rawText: string,
  defaultTitle = "IMPORTED MARKDOWN LIST",
): HoneyDoList {
  const list = createEmptyList(defaultTitle);
  const lines = rawText.split(/\r?\n/);
  let currentSection: TaskSection | null = null;
  let sawTitle = false;

  const ensureSection = (title: string): TaskSection => {
    if (currentSection && currentSection.title === title) return currentSection;
    const existing = list.sections.find((section) => section.title === title);
    if (existing) {
      currentSection = existing;
      return existing;
    }
    const section = createSection(title);
    list.sections.push(section);
    currentSection = section;
    return section;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line === "---") continue;

    if (/^#\s+/.test(line) && !/^###\s+/.test(line) && !/^##\s+/.test(line)) {
      list.title = line.replace(/^#\s+/, "").trim() || list.title;
      sawTitle = true;
      continue;
    }

    const sectionMatch = line.match(/^###\s+(.*)$/);
    if (sectionMatch) {
      currentSection = createSection(sectionMatch[1].trim() || "Untitled Section");
      list.sections.push(currentSection);
      continue;
    }

    const metaMatch = line.match(/^\*\*(Target Date|For|From):\*\*\s*(.*)$/i);
    if (metaMatch) {
      const key = metaMatch[1].toLowerCase();
      const value = metaMatch[2].trim();
      if (key === "target date") list.targetDate = value;
      if (key === "for") list.assignedTo = value;
      if (key === "from") list.assignedBy = value;
      continue;
    }

    const subtitleMatch = line.match(/^\*([^*].*)\*$/);
    if (subtitleMatch && !sawSectionOrTask(list)) {
      list.subtitle = subtitleMatch[1].trim();
      continue;
    }

    const checkboxMatch = line.match(CHECKBOX_LINE);
    if (checkboxMatch) {
      const section = currentSection ?? ensureSection("General Tasks");
      const completed = checkboxMatch[1].toLowerCase() === "x";
      const body = checkboxMatch[2].trim();
      if (body === BLANK_LINE_TEXT) {
        section.blankLinesCount += 1;
        continue;
      }
      const parsed = parseTaskText(body);
      section.tasks.push({
        id: newId("t"),
        text: parsed.text,
        completed,
        signifier: completed ? "completed" : "todo",
        dueDate: parsed.dueDate,
        notes: parsed.notes,
      });
    }
  }

  if (list.sections.length === 0) {
    list.sections.push({
      ...createSection("General Tasks"),
      blankLinesCount: 4,
    });
  }

  if (!sawTitle) {
    list.title = defaultTitle;
  }

  list.columns = list.sections.length > 2 ? "2" : "1";
  return list;
}

function sawSectionOrTask(list: HoneyDoList): boolean {
  return list.sections.length > 0;
}
