import type {
  BulletStyle,
  HoneyDoList,
  LayoutMode,
  PaperSize,
  PrintColumns,
  PrintContentMode,
  TaskItem,
  TaskSection,
  TaskSignifier,
} from "../types";

const VALID_SIGNIFIERS: ReadonlySet<string> = new Set<TaskSignifier>([
  "todo",
  "completed",
  "migrated",
  "scheduled",
  "priority",
  "note",
]);
const VALID_PAPER_SIZES: ReadonlySet<string> = new Set<PaperSize>(["letter", "a4"]);
const VALID_LAYOUT_MODES: ReadonlySet<string> = new Set<LayoutMode>([
  "full-page",
  "half-sheet-2up",
]);
const VALID_COLUMNS: ReadonlySet<string> = new Set<PrintColumns>(["1", "2"]);
const VALID_PRINT_CONTENT_MODES: ReadonlySet<string> = new Set<PrintContentMode>([
  "filled",
  "blank-template",
]);
const VALID_BULLET_STYLES: ReadonlySet<string> = new Set<BulletStyle>(["checkbox", "bujo"]);

export type ParseListsResult =
  | { ok: true; lists: HoneyDoList[] }
  | { ok: false; kind: "syntax" | "shape"; error: string };

export interface ParseListsOptions {
  allowSingle?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isValidTaskItem(value: unknown): value is TaskItem {
  if (!isRecord(value)) return false;
  if (!isNonEmptyString(value.id)) return false;
  if (typeof value.text !== "string") return false;
  if (typeof value.completed !== "boolean") return false;

  if (value.signifier !== undefined) {
    if (typeof value.signifier !== "string" || !VALID_SIGNIFIERS.has(value.signifier)) {
      return false;
    }
  }
  if (
    value.priority !== undefined &&
    value.priority !== null &&
    typeof value.priority !== "string"
  ) {
    return false;
  }
  if (value.contexts !== undefined) {
    if (!Array.isArray(value.contexts) || !value.contexts.every((ctx) => typeof ctx === "string")) {
      return false;
    }
  }
  if (value.dueDate !== undefined && typeof value.dueDate !== "string") return false;
  if (value.notes !== undefined && typeof value.notes !== "string") return false;

  return true;
}

function isValidTaskSection(value: unknown): value is TaskSection {
  if (!isRecord(value)) return false;
  if (!isNonEmptyString(value.id)) return false;
  if (typeof value.title !== "string") return false;
  if (!isFiniteNumber(value.blankLinesCount) || value.blankLinesCount < 0) return false;
  if (!Array.isArray(value.tasks)) return false;

  return value.tasks.every(isValidTaskItem);
}

export function isValidHoneyDoList(value: unknown): value is HoneyDoList {
  if (!isRecord(value)) return false;
  if (!isNonEmptyString(value.id)) return false;
  if (typeof value.title !== "string") return false;
  if (typeof value.subtitle !== "string") return false;
  if (typeof value.assignedTo !== "string") return false;
  if (typeof value.assignedBy !== "string") return false;
  if (typeof value.targetDate !== "string") return false;
  if (typeof value.paperSize !== "string" || !VALID_PAPER_SIZES.has(value.paperSize)) {
    return false;
  }
  if (typeof value.layoutMode !== "string" || !VALID_LAYOUT_MODES.has(value.layoutMode)) {
    return false;
  }
  if (typeof value.columns !== "string" || !VALID_COLUMNS.has(value.columns)) {
    return false;
  }
  if (
    typeof value.printContentMode !== "string" ||
    !VALID_PRINT_CONTENT_MODES.has(value.printContentMode)
  ) {
    return false;
  }
  if (value.bulletStyle !== undefined) {
    if (typeof value.bulletStyle !== "string" || !VALID_BULLET_STYLES.has(value.bulletStyle)) {
      return false;
    }
  }
  if (value.showBujoLegend !== undefined && typeof value.showBujoLegend !== "boolean") {
    return false;
  }
  if (!isFiniteNumber(value.createdAt)) return false;
  if (!isFiniteNumber(value.updatedAt)) return false;
  if (!Array.isArray(value.sections)) return false;

  return value.sections.every(isValidTaskSection);
}

export function parseHoneyDoLists(raw: string, options: ParseListsOptions = {}): ParseListsResult {
  const { allowSingle = true } = options;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      kind: "syntax",
      error: "JSON syntax error. Please verify formatting.",
    };
  }

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      return {
        ok: false,
        kind: "shape",
        error: "Invalid JSON structure. Expected at least one Honey-Do list.",
      };
    }
    if (!parsed.every(isValidHoneyDoList)) {
      return {
        ok: false,
        kind: "shape",
        error:
          "Invalid JSON structure. Every item must be a valid Honey-Do list with sections and tasks.",
      };
    }
    return { ok: true, lists: parsed };
  }

  if (allowSingle && isValidHoneyDoList(parsed)) {
    return { ok: true, lists: [parsed] };
  }

  return {
    ok: false,
    kind: "shape",
    error: "Invalid JSON structure. Must be a valid Honey-Do list object or array.",
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LoadSavedListsResult {
  lists: HoneyDoList[];
  corruptRaw: string | null;
}

export function loadSavedHoneyDoLists(
  storage: StorageLike,
  storageKey: string,
  fallback: HoneyDoList[],
): LoadSavedListsResult {
  try {
    const saved = storage.getItem(storageKey);
    if (saved === null) {
      return { lists: fallback, corruptRaw: null };
    }
    const result = parseHoneyDoLists(saved, { allowSingle: false });
    if (result.ok) {
      return { lists: result.lists, corruptRaw: null };
    }
    console.error("Saved lists failed validation; using defaults without overwriting raw data.", {
      reason: result.error,
    });
    return { lists: fallback, corruptRaw: saved };
  } catch (e) {
    console.error("Failed to load lists from localStorage", e);
    return { lists: fallback, corruptRaw: null };
  }
}

export interface PersistListsResult {
  backupWritten: boolean;
  listsWritten: boolean;
}

export function persistHoneyDoLists(
  storage: StorageLike,
  storageKey: string,
  lists: HoneyDoList[],
  corruptBackup?: { key: string; raw: string },
): PersistListsResult {
  let backupWritten = false;
  let listsWritten = false;

  if (corruptBackup) {
    try {
      storage.setItem(corruptBackup.key, corruptBackup.raw);
      backupWritten = true;
    } catch (e) {
      console.error("Failed to back up corrupt localStorage data", e);
    }
  }
  try {
    storage.setItem(storageKey, JSON.stringify(lists));
    listsWritten = true;
  } catch (e) {
    console.error("Failed to persist lists to localStorage", e);
  }

  return { backupWritten, listsWritten };
}
