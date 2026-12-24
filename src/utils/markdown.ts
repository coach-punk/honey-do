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

function escapeMarkdownField(value: string): string {
  return flattenInline(value).replace(/\\/g, "\\\\").replace(/:/g, "\\:");
}

function unescapeMarkdownField(text: string): string {
  let result = "";
  for (let i = 0; i < text.length; i++) {
    const current = text[i];
    const next = text[i + 1];
    if (current === "\\" && (next === "\\" || next === ":")) {
      result += next;
      i += 1;
      continue;
    }
    result += current;
  }
  return result;
}

function isEscapedAt(text: string, index: number): boolean {
  let slashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === "\\"; i--) {
    slashes += 1;
  }
  return slashes % 2 === 1;
}

function asciiEqualsIgnoreCase(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    const leftCode = left.charCodeAt(i);
    const rightCode = right.charCodeAt(i);
    const leftFolded = leftCode >= 65 && leftCode <= 90 ? leftCode + 32 : leftCode;
    const rightFolded = rightCode >= 65 && rightCode <= 90 ? rightCode + 32 : rightCode;
    if (leftFolded !== rightFolded) return false;
  }
  return true;
}

function findLastMarker(text: string, marker: string, requireValue: boolean): number {
  for (let index = text.length - marker.length; index >= 0; index--) {
    if (!asciiEqualsIgnoreCase(text.slice(index, index + marker.length), marker)) {
      continue;
    }

    const tokenStart = index + 1;
    const valueStart = index + marker.length;
    const hasLeadingSpace = index > 0 && /\s/.test(text[index] ?? "");
    const value = text.slice(valueStart);
    const hasValue = requireValue
      ? value.trim().length > 0 && !/^\s/.test(value)
      : value.trim().length > 0;

    if (hasLeadingSpace && !isEscapedAt(text, tokenStart) && hasValue) {
      return index;
    }
  }

  return -1;
}

function parseTaskText(raw: string): Pick<TaskItem, "text" | "dueDate" | "notes"> {
  let text = raw.trim();
  let notes: string | undefined;
  let dueDate: string | undefined;

  const notesAt = findLastMarker(text, " notes:", false);
  if (notesAt >= 0) {
    notes = unescapeMarkdownField(text.slice(notesAt + " notes:".length).trim());
    text = text.slice(0, notesAt).trim();
  }

  const dueAt = findLastMarker(text, " due:", true);
  if (dueAt >= 0) {
    dueDate = unescapeMarkdownField(text.slice(dueAt + " due:".length).trim());
    text = text.slice(0, dueAt).trim();
  }

  return {
    text: unescapeMarkdownField(text),
    dueDate: dueDate || undefined,
    notes: notes || undefined,
  };
}

function formatTaskLine(task: TaskItem): string {
  const parts = [`- [${isTaskDone(task) ? "x" : " "}] ${escapeMarkdownField(task.text)}`];
  if (task.dueDate) parts.push(`due:${escapeMarkdownField(task.dueDate)}`);
  if (task.notes) parts.push(`notes: ${escapeMarkdownField(task.notes)}`);
  return parts.join(" ");
}

export function markdownHasImportableContent(list: HoneyDoList, rawText: string): boolean {
  if (list.sections.some((section) => section.tasks.length > 0 || section.blankLinesCount > 0)) {
    return true;
  }
  return /^###\s+\S/m.test(rawText);
}

function isRecognizedMarkdownLine(line: string): boolean {
  if (!line || line === "---") return true;
  if (/^#{1,3}\s+\S/.test(line)) return true;
  if (/^\*\*(Target Date|For|From):\*\*/i.test(line)) return true;
  if (/^\*(.+)\*$/.test(line)) return true;
  return CHECKBOX_LINE.test(line);
}

export function markdownContainsOnlyRecognizedLines(rawText: string): boolean {
  return rawText.split(/\r?\n/).every((rawLine) => isRecognizedMarkdownLine(rawLine.trim()));
}

export function shouldAutoImportMarkdown(list: HoneyDoList, rawText: string): boolean {
  if (!markdownHasImportableContent(list, rawText)) return false;
  if (list.sections.some((section) => section.tasks.length > 0 || section.blankLinesCount > 0)) {
    return true;
  }
  return markdownContainsOnlyRecognizedLines(rawText);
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

    const subtitleMatch = line.match(/^\*(.+)\*$/);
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
