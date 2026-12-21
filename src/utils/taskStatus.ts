import type { TaskItem, TaskSignifier } from "../types";

export function isTaskDone(task: TaskItem): boolean {
  return task.completed || task.signifier === "completed";
}

export function isCompletedSignifier(signifier?: TaskSignifier): boolean {
  return signifier === "completed";
}
