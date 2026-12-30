import { useState, useEffect, useCallback, useRef } from "react";
import type {
  HoneyDoList,
  PaperSize,
  LayoutMode,
  PrintColumns,
  PrintContentMode,
  BulletStyle,
  TaskFilter,
  TaskItem,
} from "./types";
import { DEFAULT_LISTS, createNewList } from "./defaultLists";
import { cloneListWithFreshIds, duplicateList, newId, reassignImportedLists } from "./utils/ids";
import { loadSavedHoneyDoLists, persistHoneyDoLists } from "./utils/parseLists";
import { isTaskDone } from "./utils/taskStatus";
import { Sidebar } from "./components/Sidebar";
import { Toolbar } from "./components/Toolbar";
import { PaperSheet } from "./components/PaperSheet";
import { ExportImportModal } from "./components/ExportImportModal";
import { TodoMvcControls } from "./components/TodoMvcControls";

const STORAGE_KEY_LISTS = "honeydo_lists_storage_v1";
const STORAGE_KEY_LISTS_CORRUPT_BACKUP = "honeydo_lists_storage_v1_corrupt_backup";
const STORAGE_KEY_ACTIVE = "honeydo_active_list_id_v1";

export function App() {
  // LocalStorage initialization
  const [initialLoad] = useState(() =>
    loadSavedHoneyDoLists(localStorage, STORAGE_KEY_LISTS, DEFAULT_LISTS),
  );
  const corruptRawRef = useRef<string | null>(initialLoad.corruptRaw);
  const corruptFallbackListsRef = useRef<HoneyDoList[] | null>(
    initialLoad.corruptRaw !== null ? initialLoad.lists : null,
  );

  const [lists, setLists] = useState<HoneyDoList[]>(() => initialLoad.lists);

  const [activeListId, setActiveListId] = useState<string>(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEY_ACTIVE);
      if (savedId && lists.some((l) => l.id === savedId)) return savedId;
    } catch (e) {
      console.error("Failed to load active list id", e);
    }
    return lists[0]?.id || DEFAULT_LISTS[0].id;
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window === "undefined" ? true : window.innerWidth > 960,
  );
  const [modalMode, setModalMode] = useState<"export" | "import" | null>(null);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");

  // Sync lists to localStorage
  useEffect(() => {
    if (corruptFallbackListsRef.current === lists) {
      return;
    }
    corruptFallbackListsRef.current = null;
    const corruptRaw = corruptRawRef.current;

    const { backupWritten, listsWritten } = persistHoneyDoLists(
      localStorage,
      STORAGE_KEY_LISTS,
      lists,
      corruptRaw !== null ? { key: STORAGE_KEY_LISTS_CORRUPT_BACKUP, raw: corruptRaw } : undefined,
    );

    if (backupWritten || listsWritten) {
      corruptRawRef.current = null;
    }
  }, [lists]);

  // Sync active id to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE, activeListId);
    } catch (e) {
      console.error("Failed to persist active id", e);
    }
  }, [activeListId]);

  const activeList = lists.find((l) => l.id === activeListId) || lists[0];

  // Helper to update current active list
  const updateActiveList = useCallback(
    (updates: Partial<HoneyDoList>) => {
      setLists((prev) =>
        prev.map((l) => (l.id === activeListId ? { ...l, ...updates, updatedAt: Date.now() } : l)),
      );
    },
    [activeListId],
  );

  const closeSidebarOnNarrowScreen = () => {
    if (window.innerWidth <= 960) {
      setIsSidebarOpen(false);
    }
  };

  // Print trigger
  const handlePrint = () => {
    window.print();
  };

  // List Management
  const handleNewList = (templateType?: "blank" | "maintenance" | "weekend") => {
    let newList: HoneyDoList;
    if (templateType === "maintenance") {
      const now = Date.now();
      newList = cloneListWithFreshIds(DEFAULT_LISTS[0], {
        title: "HOME MAINTENANCE",
        subtitle: "Seasonal & Home Care",
        createdAt: now,
        updatedAt: now,
      });
    } else if (templateType === "weekend") {
      newList = {
        ...createNewList("WEEKEND BLITZ"),
        subtitle: "Weekend Project Checklist",
        sections: [
          {
            id: newId("sec"),
            title: "Saturday Morning",
            blankLinesCount: 4,
            tasks: [{ id: newId("t"), text: "Hardware store run for supplies", completed: false }],
          },
          {
            id: newId("sec"),
            title: "Saturday Afternoon",
            blankLinesCount: 4,
            tasks: [],
          },
          {
            id: newId("sec"),
            title: "Sunday Projects & Wrap-up",
            blankLinesCount: 4,
            tasks: [],
          },
        ],
      };
    } else {
      newList = createNewList("HONEY-DO LIST");
    }

    setLists((prev) => [newList, ...prev]);
    setActiveListId(newList.id);
    closeSidebarOnNarrowScreen();
  };

  const handleDuplicateList = (id: string) => {
    const target = lists.find((l) => l.id === id);
    if (!target) return;
    const duplicated = duplicateList(target);
    setLists((prev) => [duplicated, ...prev]);
    setActiveListId(duplicated.id);
    closeSidebarOnNarrowScreen();
  };

  const handleDeleteList = (id: string) => {
    if (lists.length <= 1) {
      alert("You must keep at least one checklist.");
      return;
    }
    const remaining = lists.filter((l) => l.id !== id);
    setLists(remaining);
    if (activeListId === id) {
      setActiveListId(remaining[0]?.id || "");
    }
  };

  const handleClearCompleted = () => {
    if (!activeList) return;
    const cleanedSections = activeList.sections.map((sec) => ({
      ...sec,
      tasks: sec.tasks.filter((t) => !isTaskDone(t)),
    }));
    updateActiveList({ sections: cleanedSections });
  };

  const handleToggleAll = () => {
    if (!activeList) return;
    let anyActive = false;
    activeList.sections.forEach((s) => {
      s.tasks.forEach((t) => {
        if (!isTaskDone(t)) {
          anyActive = true;
        }
      });
    });

    const markAs = anyActive;
    const updated = activeList.sections.map((s) => ({
      ...s,
      tasks: s.tasks.map((t) => ({
        ...t,
        completed: markAs,
        signifier: (markAs ? "completed" : "todo") as TaskItem["signifier"],
      })),
    }));
    updateActiveList({ sections: updated });
  };

  // Section & Task Actions
  const handleAddSection = () => {
    if (!activeList) return;
    const newSection = {
      id: newId("sec"),
      title: "New Section",
      blankLinesCount: 3,
      tasks: [{ id: newId("t"), text: "", completed: false }],
    };
    updateActiveList({ sections: [...activeList.sections, newSection] });
  };

  const handleUpdateSectionTitle = (sectionId: string, title: string) => {
    if (!activeList) return;
    const updated = activeList.sections.map((sec) =>
      sec.id === sectionId ? { ...sec, title } : sec,
    );
    updateActiveList({ sections: updated });
  };

  const handleDeleteSection = (sectionId: string) => {
    if (!activeList) return;
    const updated = activeList.sections.filter((sec) => sec.id !== sectionId);
    updateActiveList({ sections: updated });
  };

  const handleUpdateBlankLines = (sectionId: string, count: number) => {
    if (!activeList) return;
    const updated = activeList.sections.map((sec) =>
      sec.id === sectionId ? { ...sec, blankLinesCount: count } : sec,
    );
    updateActiveList({ sections: updated });
  };

  const handleAddTask = (sectionId: string, text = ""): string | undefined => {
    if (!activeList) return undefined;
    const newTask: TaskItem = {
      id: newId("t"),
      text,
      completed: false,
      signifier: "todo",
    };
    const updated = activeList.sections.map((sec) =>
      sec.id === sectionId ? { ...sec, tasks: [...sec.tasks, newTask] } : sec,
    );
    updateActiveList({ sections: updated });
    return newTask.id;
  };

  const handleUpdateTask = (sectionId: string, taskId: string, updates: Partial<TaskItem>) => {
    if (!activeList) return;
    const updated = activeList.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      return {
        ...sec,
        tasks: sec.tasks.map((t) => (t.id === taskId ? { ...t, ...updates } : t)),
      };
    });
    updateActiveList({ sections: updated });
  };

  const handleDeleteTask = (sectionId: string, taskId: string) => {
    if (!activeList) return;
    const updated = activeList.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      return {
        ...sec,
        tasks: sec.tasks.filter((t) => t.id !== taskId),
      };
    });
    updateActiveList({ sections: updated });
  };

  const handleImportLists = (imported: HoneyDoList[]) => {
    if (!imported || imported.length === 0) return;
    const reassigned = reassignImportedLists(imported);
    setLists((prev) => [...reassigned, ...prev]);
    setActiveListId(reassigned[0].id);
    closeSidebarOnNarrowScreen();
  };

  if (!activeList) return null;

  return (
    <div className="app-container">
      {isSidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop no-print"
          aria-label="Close lists"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      {/* Collapsible Sidebar */}
      <Sidebar
        isOpen={isSidebarOpen}
        lists={lists}
        activeListId={activeListId}
        onSelectList={(id) => {
          setActiveListId(id);
          closeSidebarOnNarrowScreen();
        }}
        onNewList={handleNewList}
        onDuplicateList={handleDuplicateList}
        onDeleteList={handleDeleteList}
        onOpenExportModal={() => setModalMode("export")}
        onOpenImportModal={() => setModalMode("import")}
        onClearCompleted={handleClearCompleted}
      />

      {/* Main Studio Workspace */}
      <main className="workspace">
        <Toolbar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          paperSize={activeList.paperSize}
          onChangePaperSize={(paperSize: PaperSize) => updateActiveList({ paperSize })}
          layoutMode={activeList.layoutMode}
          onChangeLayoutMode={(layoutMode: LayoutMode) => updateActiveList({ layoutMode })}
          columns={activeList.columns}
          onChangeColumns={(columns: PrintColumns) => updateActiveList({ columns })}
          printContentMode={activeList.printContentMode}
          onChangePrintContentMode={(printContentMode: PrintContentMode) =>
            updateActiveList({ printContentMode })
          }
          bulletStyle={activeList.bulletStyle || "checkbox"}
          onChangeBulletStyle={(bulletStyle: BulletStyle) => updateActiveList({ bulletStyle })}
          showBujoLegend={activeList.showBujoLegend ?? true}
          onToggleBujoLegend={() =>
            updateActiveList({ showBujoLegend: !(activeList.showBujoLegend ?? true) })
          }
          onAddSection={handleAddSection}
          onPrint={handlePrint}
        />

        {/* TodoMVC Productivity Controls Bar */}
        <TodoMvcControls
          list={activeList}
          currentFilter={taskFilter}
          onChangeFilter={setTaskFilter}
          onClearCompleted={handleClearCompleted}
          onToggleAll={handleToggleAll}
        />

        {/* Paper Canvas */}
        <div className="canvas-viewport">
          <PaperSheet
            list={activeList}
            taskFilter={taskFilter}
            onUpdateList={updateActiveList}
            onAddSection={handleAddSection}
            onUpdateSectionTitle={handleUpdateSectionTitle}
            onDeleteSection={handleDeleteSection}
            onAddTask={handleAddTask}
            onUpdateTask={handleUpdateTask}
            onDeleteTask={handleDeleteTask}
            onUpdateBlankLines={handleUpdateBlankLines}
          />
        </div>
      </main>

      {/* Export / Import Modal */}
      {modalMode && (
        <ExportImportModal
          mode={modalMode}
          currentList={activeList}
          allLists={lists}
          onClose={() => setModalMode(null)}
          onImport={handleImportLists}
        />
      )}
    </div>
  );
}

export default App;
