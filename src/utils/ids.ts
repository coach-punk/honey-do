import type { HoneyDoList } from "../types";

export function newId(prefix: string): string {
  const randomPart =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
  return `${prefix}-${randomPart}`;
}

export function cloneListWithFreshIds(
  list: HoneyDoList,
  overrides: Partial<HoneyDoList> = {},
): HoneyDoList {
  const cloned = structuredClone(list);
  return {
    ...cloned,
    ...overrides,
    id: newId("list"),
    sections: cloned.sections.map((section) => ({
      ...section,
      id: newId("sec"),
      tasks: section.tasks.map((task) => ({
        ...task,
        id: newId("t"),
      })),
    })),
  };
}

export function duplicateList(target: HoneyDoList): HoneyDoList {
  const now = Date.now();
  return cloneListWithFreshIds(target, {
    title: `${target.title} (Copy)`,
    createdAt: now,
    updatedAt: now,
  });
}

export function reassignImportedLists(imported: HoneyDoList[]): HoneyDoList[] {
  return imported.map((list) => cloneListWithFreshIds(list));
}

export function mergeImportedLists(
  existing: HoneyDoList[],
  imported: HoneyDoList[],
): { lists: HoneyDoList[]; activeListId: string } {
  const reassigned = reassignImportedLists(imported);
  return {
    lists: [...reassigned, ...existing],
    activeListId: reassigned[0]?.id ?? existing[0]?.id ?? "",
  };
}
