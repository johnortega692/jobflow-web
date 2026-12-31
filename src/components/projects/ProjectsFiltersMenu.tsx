import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useMediaQuery } from "../../lib/useMediaQuery";
import { ProjectsStatusChips } from "./ProjectsStatusChips";
import {
  projectsListDesktopFilterCount,
  projectsListPanelFilterCount,
  resetProjectsListDesktopFilters,
  resetProjectsListPanelFilters,
  toggleGcFilter,
  type ProjectsBrushoutFilter,
  type ProjectsListFilters,
  type ProjectsListStatusId,
  type ProjectsStartFilter,
} from "../../lib/projectListFilters";
import {
  PROJECTS_LIST_OPTIONAL_COLUMNS,
  defaultProjectsListColumnVisibility,
  toggleProjectsListColumn,
  type ProjectsListColumnVisibility,
} from "../../lib/projectListColumns";

type Props = {
  filters: ProjectsListFilters;
  gcOptions: { name: string; count: number }[];
  statusCounts: Record<ProjectsListStatusId, number>;
  statusTotal: number;
  onFiltersChange: (next: ProjectsListFilters) => void;
  columnVisibility: ProjectsListColumnVisibility;
  onColumnsChange: (next: ProjectsListColumnVisibility) => void;
};

type ViewTab = "filters" | "columns";

const GC_PREVIEW_COUNT = 5;

const BRUSHOUTS: { id: ProjectsBrushoutFilter; label: string }[] = [
  { id: "any", label: "Any" },
  { id: "added", label: "Added" },
  { id: "not_added", label: "Not added" },
];

const STARTS: { id: ProjectsStartFilter; label: string }[] = [
  { id: "any", label: "Any time" },
  { id: "started", label: "Already started" },
  { id: "next_30", label: "Next 30 days" },
  { id: "next_90", label: "Next 90 days" },
  { id: "beyond_90", label: "90+ days out" },
];

function ViewSlidersIcon() {
  return (
    <svg
      className="projects-view-icon"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="21" x2="14" y1="4" y2="4" />
      <line x1="10" x2="3" y1="4" y2="4" />
      <line x1="21" x2="12" y1="12" y2="12" />
      <line x1="8" x2="3" y1="12" y2="12" />
      <line x1="21" x2="16" y1="20" y2="20" />
      <line x1="12" x2="3" y1="20" y2="20" />
      <line x1="14" x2="14" y1="2" y2="6" />
      <line x1="8" x2="8" y1="10" y2="14" />
      <line x1="16" x2="16" y1="18" y2="22" />
    </svg>
  );
}

export function ProjectsFiltersMenu({
  filters,
  gcOptions,
  statusCounts,
  statusTotal,
  onFiltersChange,
  columnVisibility,
  onColumnsChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ViewTab>("filters");
  const [gcExpanded, setGcExpanded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const filtersTabId = useId();
  const columnsTabId = useId();
  const desktopFilters = useMediaQuery("(min-width: 721px)");
  const activeCount = desktopFilters
    ? projectsListDesktopFilterCount(filters)
    : projectsListPanelFilterCount(filters);
  const selectedGcs = new Set(filters.gcs);
  const gcRows = [
    ...gcOptions,
    ...filters.gcs
      .filter((name) => !gcOptions.some((option) => option.name === name))
      .map((name) => ({ name, count: 0 })),
  ];
  const visibleGcRows = gcExpanded
    ? gcRows
    : gcRows.filter((option, index) => index < GC_PREVIEW_COUNT || selectedGcs.has(option.name));
  const gcListCanCollapse = gcRows.length > GC_PREVIEW_COUNT;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    if (!panel || !trigger) return;

    const fit = () => {
      const top = trigger.getBoundingClientRect().bottom + 6;
      const available = Math.max(180, window.innerHeight - top - 12);
      panel.style.maxHeight = `${available}px`;
    };

    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, true);
    return () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", fit, true);
      panel.style.maxHeight = "";
    };
  }, [open, tab, gcExpanded]);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function toggleOpen() {
    setOpen((value) => {
      if (!value) {
        setTab("filters");
        setGcExpanded(false);
      }
      return !value;
    });
  }

  const filtersTabLabel = activeCount > 0 ? `Filters (${activeCount})` : "Filters";
  const triggerLabel = desktopFilters ? "Filters" : "View";

  return (
    <div className="projects-filters-anchor" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`btn btn-secondary btn-sm projects-filters-trigger${open ? " projects-filters-trigger--open" : ""}${
          desktopFilters && activeCount > 0 ? " projects-filters-trigger--on" : ""
        }`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={
          activeCount > 0 ? `${triggerLabel}, ${activeCount} active filters` : triggerLabel
        }
        onClick={toggleOpen}
      >
        <ViewSlidersIcon />
        {triggerLabel}
        {activeCount > 0 ? (
          <span className="projects-view-count">{desktopFilters ? activeCount : `· ${activeCount}`}</span>
        ) : null}
      </button>
      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="projects-filters-panel"
          role="dialog"
          aria-label="Project list view"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="projects-view-tabs" role="tablist" aria-label="View options">
            <button
              id={filtersTabId}
              type="button"
              role="tab"
              className={`projects-view-tab${tab === "filters" ? " projects-view-tab--active" : ""}`}
              aria-selected={tab === "filters"}
              aria-controls={`${panelId}-filters`}
              onClick={() => setTab("filters")}
            >
              {filtersTabLabel}
            </button>
            <button
              id={columnsTabId}
              type="button"
              role="tab"
              className={`projects-view-tab${tab === "columns" ? " projects-view-tab--active" : ""}`}
              aria-selected={tab === "columns"}
              aria-controls={`${panelId}-columns`}
              onClick={() => setTab("columns")}
            >
              Columns
            </button>
          </div>

          <div className="projects-view-body">
            {tab === "filters" ? (
              <div id={`${panelId}-filters`} role="tabpanel" aria-labelledby={filtersTabId}>
                {desktopFilters ? (
                  <section className="projects-filters-section">
                    <h3>Submittal status</h3>
                    <ProjectsStatusChips
                      filters={filters}
                      counts={statusCounts}
                      total={statusTotal}
                      onToggle={(id) =>
                        onFiltersChange({
                          ...filters,
                          stages: filters.stages.includes(id) ? [] : [id],
                        })
                      }
                      onClear={() => onFiltersChange({ ...filters, stages: [] })}
                    />
                  </section>
                ) : null}

                <section className="projects-filters-section">
                  <h3>General contractor</h3>
                  {gcRows.length === 0 ? (
                    <p className="muted small">No general contractors on these jobs.</p>
                  ) : (
                    <div className="projects-filters-checks">
                      {visibleGcRows.map((option) => (
                        <label key={option.name} className="projects-filter-check">
                          <input
                            type="checkbox"
                            checked={selectedGcs.has(option.name)}
                            onChange={() => onFiltersChange(toggleGcFilter(filters, option.name))}
                          />
                          <span className="projects-filter-check-name">{option.name}</span>
                          <span className="projects-filter-check-count">{option.count}</span>
                        </label>
                      ))}
                      {gcListCanCollapse ? (
                        <button
                          type="button"
                          className="projects-filters-more"
                          onClick={() => setGcExpanded((value) => !value)}
                        >
                          {gcExpanded ? "Show less" : `Show all (${gcRows.length})`}
                        </button>
                      ) : null}
                    </div>
                  )}
                </section>

                <section className="projects-filters-section">
                  <h3>Brush-outs</h3>
                  <div className="projects-filter-segment" role="group" aria-label="Brush-outs">
                    {BRUSHOUTS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={filters.brushouts === option.id}
                        onClick={() => onFiltersChange({ ...filters, brushouts: option.id })}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="projects-filters-section">
                  <h3>Job start</h3>
                  <div className="projects-filter-segment" role="group" aria-label="Job start">
                    {STARTS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={filters.start === option.id}
                        onClick={() => onFiltersChange({ ...filters, start: option.id })}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="projects-filters-section">
                  <h3>Other</h3>
                  {desktopFilters ? (
                    <>
                      <label className="projects-filter-check">
                        <input
                          type="checkbox"
                          checked={filters.exteriorOnly}
                          onChange={() => onFiltersChange({ ...filters, exteriorOnly: !filters.exteriorOnly })}
                        />
                        <span>Exterior only</span>
                      </label>
                      <label className="projects-filter-check">
                        <input
                          type="checkbox"
                          checked={filters.rainRisk}
                          onChange={() => onFiltersChange({ ...filters, rainRisk: !filters.rainRisk })}
                        />
                        <span>Rain risk</span>
                      </label>
                    </>
                  ) : null}
                  <label className="projects-filter-check">
                    <input
                      type="checkbox"
                      checked={filters.flaggedOnly}
                      onChange={() => onFiltersChange({ ...filters, flaggedOnly: !filters.flaggedOnly })}
                    />
                    <span>Flagged jobs only</span>
                  </label>
                  <label className="projects-filter-check">
                    <input
                      type="checkbox"
                      checked={filters.includeClosed}
                      onChange={() => onFiltersChange({ ...filters, includeClosed: !filters.includeClosed })}
                    />
                    <span>Include closed jobs</span>
                  </label>
                </section>
              </div>
            ) : (
              <div id={`${panelId}-columns`} role="tabpanel" aria-labelledby={columnsTabId}>
                <section className="projects-filters-section">
                  <h3>Show columns</h3>
                  <div className="projects-filters-checks projects-columns-checks">
                    {PROJECTS_LIST_OPTIONAL_COLUMNS.map((column) => (
                      <label key={column.id} className="projects-filter-check">
                        <input
                          type="checkbox"
                          checked={columnVisibility[column.id]}
                          onChange={() => onColumnsChange(toggleProjectsListColumn(columnVisibility, column.id))}
                        />
                        <span className="projects-filter-check-name">{column.label}</span>
                      </label>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </div>

          <div className="projects-filters-footer">
            {tab === "filters" ? (
              <button
                type="button"
                className="projects-filters-reset"
                onClick={() =>
                  onFiltersChange(
                    desktopFilters
                      ? resetProjectsListDesktopFilters(filters)
                      : resetProjectsListPanelFilters(filters),
                  )
                }
              >
                Reset filters
              </button>
            ) : (
              <button
                type="button"
                className="projects-filters-reset"
                onClick={() => onColumnsChange(defaultProjectsListColumnVisibility())}
              >
                Show all
              </button>
            )}
            <button type="button" className="projects-filters-done" onClick={close}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
