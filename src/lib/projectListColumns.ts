export const PROJECTS_LIST_OPTIONAL_COLUMNS = [
  { id: "cor", label: "COR" },
  { id: "attention", label: "Attention" },
  { id: "followups", label: "Follow-ups" },
  { id: "start", label: "Job start" },
] as const;

export type ProjectsListOptionalColumn = (typeof PROJECTS_LIST_OPTIONAL_COLUMNS)[number]["id"];

export type ProjectsListColumnVisibility = Record<ProjectsListOptionalColumn, boolean>;

const COLUMNS_STORAGE_KEY = "jobflow.projectsListColumns";

const OPTIONAL_IDS = new Set<string>(PROJECTS_LIST_OPTIONAL_COLUMNS.map((column) => column.id));

export function defaultProjectsListColumnVisibility(): ProjectsListColumnVisibility {
  return {
    cor: true,
    attention: true,
    followups: true,
    start: true,
  };
}

function parseVisibility(raw: string): ProjectsListColumnVisibility | null {
  try {
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    if (!parsed || typeof parsed !== "object") return null;
    const next = defaultProjectsListColumnVisibility();
    for (const id of OPTIONAL_IDS) {
      const value = parsed[id];
      if (typeof value === "boolean") next[id as ProjectsListOptionalColumn] = value;
    }
    return next;
  } catch {
    return null;
  }
}

export function loadProjectsListColumnVisibility(): ProjectsListColumnVisibility {
  try {
    const stored = localStorage.getItem(COLUMNS_STORAGE_KEY);
    if (stored) {
      const parsed = parseVisibility(stored);
      if (parsed) return parsed;
    }
  } catch {
    /* ignore */
  }
  return defaultProjectsListColumnVisibility();
}

export function saveProjectsListColumnVisibility(visibility: ProjectsListColumnVisibility): void {
  try {
    localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(visibility));
  } catch {
    /* ignore */
  }
}

export function hiddenProjectsListColumnCount(visibility: ProjectsListColumnVisibility): number {
  return PROJECTS_LIST_OPTIONAL_COLUMNS.filter((column) => !visibility[column.id]).length;
}

export function toggleProjectsListColumn(
  visibility: ProjectsListColumnVisibility,
  column: ProjectsListOptionalColumn,
): ProjectsListColumnVisibility {
  return { ...visibility, [column]: !visibility[column] };
}
