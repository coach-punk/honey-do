import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_LISTS, createNewList } from "../defaultLists";
import type { HoneyDoList } from "../types";
import { duplicateList, mergeImportedLists, newId } from "./ids";
import { parseHoneyDoLists } from "./parseLists";
import { importFromTodoTxt } from "./todotxt";

function collectAllIds(lists: HoneyDoList[]) {
  const listIds: string[] = [];
  const sectionIds: string[] = [];
  const taskIds: string[] = [];

  for (const list of lists) {
    listIds.push(list.id);
    for (const section of list.sections) {
      sectionIds.push(section.id);
      for (const task of section.tasks) {
        taskIds.push(task.id);
      }
    }
  }

  return { listIds, sectionIds, taskIds };
}

describe("newId", () => {
  it("prefixes generated IDs and produces unique values", () => {
    const ids = new Set(Array.from({ length: 100 }, () => newId("t")));
    expect(ids.size).toBe(100);
    for (const id of ids) {
      expect(id.startsWith("t-")).toBe(true);
      expect(id.length).toBeGreaterThan("t-".length);
    }
  });
});

describe("ID uniqueness on import and duplicate", () => {
  it("importing JSON.stringify(DEFAULT_LISTS) into state holding DEFAULT_LISTS produces strictly unique list, section, and task IDs", () => {
    const exported = JSON.stringify(DEFAULT_LISTS);
    const parsed = parseHoneyDoLists(exported);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const { lists, activeListId } = mergeImportedLists(DEFAULT_LISTS, parsed.lists);

    expect(lists).toHaveLength(DEFAULT_LISTS.length * 2);
    expect(lists[0].id).toBe(activeListId);

    const { listIds, sectionIds, taskIds } = collectAllIds(lists);
    expect(new Set(listIds).size).toBe(listIds.length);
    expect(new Set(sectionIds).size).toBe(sectionIds.length);
    expect(new Set(taskIds).size).toBe(taskIds.length);
  });

  it("duplicating a list assigns fresh unique IDs for the list, sections, and tasks without mutating the original", () => {
    const original = DEFAULT_LISTS[0];
    const originalSnapshot = structuredClone(original);
    const copy = duplicateList(original);

    expect(copy.title).toBe(`${original.title} (Copy)`);
    expect(copy.sections).toHaveLength(original.sections.length);
    expect(original).toEqual(originalSnapshot);

    const { listIds, sectionIds, taskIds } = collectAllIds([original, copy]);
    expect(new Set(listIds).size).toBe(listIds.length);
    expect(new Set(sectionIds).size).toBe(sectionIds.length);
    expect(new Set(taskIds).size).toBe(taskIds.length);
  });

  it("createNewList and importFromTodoTxt produce unique IDs across repeated calls", () => {
    const listA = createNewList("A");
    const listB = createNewList("B");
    const todoA = importFromTodoTxt("Fix sink +Kitchen");
    const todoB = importFromTodoTxt("Fix sink +Kitchen");

    const { listIds, sectionIds, taskIds } = collectAllIds([listA, listB, todoA, todoB]);
    expect(new Set(listIds).size).toBe(listIds.length);
    expect(new Set(sectionIds).size).toBe(sectionIds.length);
    expect(new Set(taskIds).size).toBe(taskIds.length);
  });
});
