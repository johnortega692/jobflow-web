import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DateInput } from "../DateInput";
import { catalogSeedForId, STARTUP_CHECKLIST_GROUP_META, STARTUP_SOURCE_LABELS } from "../../config/projectStartupItemsCatalog";
import { isoDateToDisplay, toIsoDateValue } from "../../lib/dateInputUtils";
import { DashboardTablerIcon } from "./DashboardTablerIcon";
import {
  dueBadgeForItem,
  groupProgress,
  itemsForGroup,
  startupGroupsWithEnabledItems,
  startupItemsProgress,
  WARRANTY_ITEM_ID,
  warrantyItem,
  type StartupChecklistGroup,
  type StartupChecklistItem,
  type StartupItemsState,
} from "../../lib/projectStartupItems";
import type { JobInfoData } from "../../types/jobInfo";

type Props = {
  items: StartupItemsState;
  projectId: string;
  jobInfo: JobInfoData;
  focus?: { group: StartupChecklistGroup; itemId: string } | null;
  onFocusHandled?: () => void;
  onOpenJobSetup: () => void;
  onConfigureStartup?: () => void;
  onToggleManualItem: (itemId: string, complete: boolean) => void;
  onSetWarrantyTimer: (dueDate: string | null) => void;
  savingId: string | null;
};

function groupCountClass(done: number, total: number): string {
  if (total === 0) return "muted";
  if (done === total) return "job-startup-group-count--done";
  if (done === 0) return "job-startup-group-count--none";
  return "job-startup-group-count--partial";
}

function ItemRow({
  item,
  projectId,
  jobInfo,
  highlighted,
  saving,
  onToggle,
  onOpenJobSetup,
}: {
  item: StartupChecklistItem;
  projectId: string;
  jobInfo: JobInfoData;
  highlighted: boolean;
  saving: boolean;
  onToggle: (complete: boolean) => void;
  onOpenJobSetup: () => void;
}) {
  const dueBadge = dueBadgeForItem(item, jobInfo);
  const isManual = item.source === "manual";
  const canToggle = isManual && !saving;
  const modulePath = catalogSeedForId(item.id)?.modulePath;

  return (
    <div
      className={`job-startup-item${item.complete ? " job-startup-item--done" : ""}${highlighted ? " job-startup-item--highlight" : ""}`}
      id={`startup-item-${item.id}`}
    >
      <button
        type="button"
        className="job-startup-item-main"
        disabled={!canToggle}
        onClick={() => {
          if (!canToggle) return;
          onToggle(!item.complete);
        }}
      >
        <span className={`job-startup-item-check${item.complete ? " job-startup-item-check--done" : ""}`} aria-hidden>
          {item.complete ? <DashboardTablerIcon name="check" size={12} /> : null}
        </span>
        <span className={`job-startup-item-label${item.complete ? " job-startup-item-label--done" : ""}`}>
          {item.label}
        </span>
      </button>
      <div className="job-startup-item-badges">
        {modulePath ? (
          <Link to={`/projects/${projectId}/${modulePath}`} className="link-btn small">
            Open
          </Link>
        ) : null}
        {item.source !== "manual" && (
          <span className="job-startup-badge job-startup-badge--source">
            auto · {STARTUP_SOURCE_LABELS[item.source]}
          </span>
        )}
        {item.blocking && !item.complete && (
          <span className="job-startup-badge job-startup-badge--blocking">blocking</span>
        )}
        {dueBadge &&
          (dueBadge.label === "set start date" ? (
            <button
              type="button"
              className={`job-startup-badge job-startup-badge--due job-startup-badge--due-${dueBadge.tone}`}
              onClick={onOpenJobSetup}
            >
              {dueBadge.label}
            </button>
          ) : (
            <span className={`job-startup-badge job-startup-badge--due job-startup-badge--due-${dueBadge.tone}`}>
              {dueBadge.label}
            </span>
          ))}
      </div>
    </div>
  );
}

function WarrantyRow({
  item,
  jobInfo,
  highlighted,
  saving,
  onToggle,
  onSetTimer,
}: {
  item: StartupChecklistItem;
  jobInfo: JobInfoData;
  highlighted: boolean;
  saving: boolean;
  onToggle: (complete: boolean) => void;
  onSetTimer: (dueDate: string | null) => void;
}) {
  const [addingTimer, setAddingTimer] = useState(false);
  const [dateText, setDateText] = useState(item.dueDate ? isoDateToDisplay(item.dueDate) : "");
  const dueBadge = dueBadgeForItem(item, jobInfo);
  const standby = !item.complete && !item.dueDate;

  useEffect(() => {
    setDateText(item.dueDate ? isoDateToDisplay(item.dueDate) : "");
  }, [item.dueDate]);

  function saveTimer() {
    const iso = dateText.trim() ? toIsoDateValue(dateText) : null;
    if (dateText.trim() && !iso) return;
    onSetTimer(iso);
    setAddingTimer(false);
  }

  return (
    <div
      className={`job-startup-warranty${item.complete ? " job-startup-warranty--done" : ""}${highlighted ? " job-startup-item--highlight" : ""}`}
      id={`startup-item-${item.id}`}
    >
      <div className="job-startup-warranty-head">
        <button
          type="button"
          className="job-startup-item-main"
          disabled={saving}
          onClick={() => onToggle(!item.complete)}
        >
          <span className={`job-startup-item-check${item.complete ? " job-startup-item-check--done" : ""}`} aria-hidden>
            {item.complete ? <DashboardTablerIcon name="check" size={12} /> : null}
          </span>
          <span className={`job-startup-item-label${item.complete ? " job-startup-item-label--done" : ""}`}>
            Warranty
          </span>
        </button>
        {standby ? <span className="job-startup-badge job-startup-badge--standby">Standby</span> : null}
        {item.complete ? <span className="job-startup-badge job-startup-badge--source">Completed</span> : null}
        {!item.complete && dueBadge ? (
          <span className={`job-startup-badge job-startup-badge--due job-startup-badge--due-${dueBadge.tone}`}>
            {dueBadge.label}
          </span>
        ) : null}
        {standby && !addingTimer ? (
          <button type="button" className="link-btn small" disabled={saving} onClick={() => setAddingTimer(true)}>
            Add timer
          </button>
        ) : null}
      </div>
      {!item.complete && (addingTimer || item.dueDate) ? (
        <div className="job-startup-warranty-timer">
          <label>
            Timer
            <DateInput value={dateText} onChange={setDateText} disabled={saving} />
          </label>
          <button type="button" className="btn btn-secondary btn-small" disabled={saving} onClick={saveTimer}>
            {saving ? "Saving…" : "Save timer"}
          </button>
          <p className="muted small">Digest emails include this until you mark Warranty completed.</p>
        </div>
      ) : standby ? (
        <p className="muted small">On standby until you add a timer.</p>
      ) : null}
    </div>
  );
}

export function ProjectStartupItemsCard({
  items,
  projectId,
  jobInfo,
  focus,
  onFocusHandled,
  onOpenJobSetup,
  onConfigureStartup,
  onToggleManualItem,
  onSetWarrantyTimer,
  savingId,
}: Props) {
  const progress = startupItemsProgress(items);
  const groups = startupGroupsWithEnabledItems(items);
  const warranty = warrantyItem(items);
  const [expanded, setExpanded] = useState<StartupChecklistGroup | null>(null);

  useEffect(() => {
    if (!focus) return;
    setExpanded(focus.group);
    requestAnimationFrame(() => {
      document.getElementById(`startup-item-${focus.itemId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      onFocusHandled?.();
    });
  }, [focus, onFocusHandled]);

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const allDone = progress.total > 0 && progress.done === progress.total;

  return (
    <div className="job-startup-items-card stack">
      <div className="job-startup-items-head">
        <div className="row-between wrap gap">
          <h3 className="job-startup-stepper-title">Project startup</h3>
          <span className={`job-startup-stepper-count small${allDone ? " job-startup-stepper-count--done" : " muted"}`}>
            {progress.done}/{progress.total}
          </span>
        </div>
        <div className="job-startup-progress" aria-hidden>
          <div
            className={`job-startup-progress-bar${allDone ? " job-startup-progress-bar--done" : ""}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {allDone ? (
        <p className="job-startup-complete" role="status">
          <DashboardTablerIcon name="check" size={16} />
          <span>
            Startup complete — all {groups.length} group{groups.length === 1 ? "" : "s"} done
          </span>
        </p>
      ) : null}

      <div className="job-startup-groups">
        {groups.map((group) => {
          const meta = STARTUP_CHECKLIST_GROUP_META[group];
          const groupItems = itemsForGroup(items, group).filter((item) => item.id !== WARRANTY_ITEM_ID);
          const { done, total } = groupProgress(items, group);
          const open = expanded === group;
          const complete = total > 0 && done === total;

          return (
            <div
              key={group}
              className={`job-startup-group${open ? " job-startup-group--open" : ""}${complete ? " job-startup-group--done" : ""}`}
            >
              <button type="button" className="job-startup-group-row" onClick={() => setExpanded(open ? null : group)}>
                <span className={`job-startup-group-icon${complete ? " job-startup-group-icon--done" : ""}`}>
                  <DashboardTablerIcon name={complete ? "circle-check" : meta.icon} size={16} />
                </span>
                <span className="job-startup-group-label">{meta.label}</span>
                <span className={`job-startup-group-count ${groupCountClass(done, total)}`}>
                  {done}/{total}
                </span>
                <DashboardTablerIcon name={open ? "chevron-down" : "chevron-right"} size={16} className="job-startup-group-chevron" />
              </button>
              {open && (
                <div className="job-startup-group-items">
                  {groupItems.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      projectId={projectId}
                      jobInfo={jobInfo}
                      highlighted={focus?.itemId === item.id}
                      saving={savingId === item.id}
                      onToggle={(complete) => onToggleManualItem(item.id, complete)}
                      onOpenJobSetup={onOpenJobSetup}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {warranty ? (
        <WarrantyRow
          item={warranty}
          jobInfo={jobInfo}
          highlighted={focus?.itemId === WARRANTY_ITEM_ID}
          saving={savingId === WARRANTY_ITEM_ID}
          onToggle={(complete) => onToggleManualItem(WARRANTY_ITEM_ID, complete)}
          onSetTimer={onSetWarrantyTimer}
        />
      ) : null}

      <p className="muted small job-startup-config-link">
        <button type="button" className="link-btn" onClick={onConfigureStartup ?? onOpenJobSetup}>
          Configure items · Job info
        </button>
      </p>
    </div>
  );
}
