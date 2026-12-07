import { useEffect, useMemo, useState } from "react";
import { COR_TAG_STATUS } from "../../lib/corLog";
import { fieldViewRpcAuthArgs, loadFieldViewSession, noteFieldViewSessionFailure } from "../../lib/fieldViewAuth";
import { supabase } from "../../lib/supabase";
import { FieldEmptyPanel, FieldLoadingPanel, useFieldDashboard } from "./FieldDashboardLayout";
import "./FieldChangesPage.css";

type FieldChange = {
  id: string;
  projectId: string;
  jobNumber: string;
  jobName: string;
  corNumber: string;
  description: string;
  area: string;
  coNumber: string;
  kind: "pending" | "approved" | "rejected";
  isTag: boolean;
};

type JobGroup = {
  projectId: string;
  jobNumber: string;
  jobName: string;
  changes: FieldChange[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function mapChange(value: unknown): FieldChange | null {
  const record = asRecord(value);
  if (!record) return null;
  const kind =
    record.kind === "pending" || record.kind === "approved" || record.kind === "rejected"
      ? record.kind
      : record.kind === "proceed"
        ? "approved"
        : record.kind === "stop"
          ? "rejected"
          : null;
  const id = String(record.id ?? "");
  const projectId = String(record.project_id ?? "");
  if (!kind || !id || !projectId) return null;
  return {
    id,
    projectId,
    jobNumber: String(record.job_number ?? "").trim(),
    jobName: String(record.job_name ?? "").trim(),
    corNumber: String(record.cor_number ?? "").trim(),
    description: String(record.description ?? "").trim(),
    area: String(record.area ?? "").trim(),
    coNumber: String(record.co_number ?? "").trim(),
    kind,
    isTag: record.is_tag === true,
  };
}

async function loadReleasedChanges(): Promise<FieldChange[]> {
  const { data, error } = await supabase.rpc(
    "field_view_list_released_changes" as never,
    fieldViewRpcAuthArgs(loadFieldViewSession()) as never,
  );
  if (error) throw new Error(error.message);
  const rows = Array.isArray(data) ? data : [];
  return rows.flatMap((row) => {
    const change = mapChange(row);
    return change ? [change] : [];
  });
}

async function clearStop(id: string): Promise<void> {
  const { error } = await supabase.rpc(
    "field_view_clear_change_stop" as never,
    { p_id: id, ...fieldViewRpcAuthArgs(loadFieldViewSession()) } as never,
  );
  if (error) throw new Error(error.message);
}

export function FieldChangesPage() {
  const { toast } = useFieldDashboard();
  const [changes, setChanges] = useState<FieldChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clearingId, setClearingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [allExpanded, setAllExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadReleasedChanges()
      .then((rows) => {
        if (!cancelled) setChanges(rows);
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "Could not load released changes.";
        if (noteFieldViewSessionFailure(message)) return;
        if (!cancelled) setError(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo<JobGroup[]>(() => {
    const query = search.trim().toLowerCase();
    const visible = changes.filter((change) => {
      if (!query) return true;
      return [change.jobNumber, change.jobName, change.corNumber, change.description, change.area, change.coNumber]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
    const byProject = new Map<string, JobGroup>();
    for (const change of visible) {
      const group = byProject.get(change.projectId) ?? {
        projectId: change.projectId,
        jobNumber: change.jobNumber,
        jobName: change.jobName,
        changes: [],
      };
      group.changes.push(change);
      byProject.set(change.projectId, group);
    }
    return [...byProject.values()].map((group) => ({
      ...group,
      changes: [...group.changes].sort((a, b) => a.corNumber.localeCompare(b.corNumber)),
    }));
  }, [changes, search]);

  const searching = search.trim().length > 0;

  function toggleCard(projectId: string, open: boolean) {
    setAllExpanded(false);
    setExpanded((prev) => ({ ...prev, [projectId]: !open }));
  }

  function toggleExpandAll() {
    const next = !allExpanded;
    setAllExpanded(next);
    const patch: Record<string, boolean> = {};
    groups.forEach((group) => {
      patch[group.projectId] = next;
    });
    setExpanded(patch);
  }

  async function onClear(change: FieldChange) {
    setClearingId(change.id);
    setError(null);
    try {
      await clearStop(change.id);
      setChanges((prev) => prev.filter((row) => row.id !== change.id));
      toast(`${change.corNumber} cleared`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not clear the stop.";
      if (!noteFieldViewSessionFailure(message)) setError(message);
    } finally {
      setClearingId(null);
    }
  }

  if (loading) return <FieldLoadingPanel message="Loading released changes…" />;

  return (
    <div className="field-changes">
      <input
        className="input field-changes-search"
        value={search}
        placeholder="Search jobs or CO numbers"
        aria-label="Search released changes"
        onChange={(event) => setSearch(event.target.value)}
      />
      {error && <div className="banner banner-error">{error}</div>}
      {changes.length === 0 ? (
        <div className="loading-panel">No change orders yet.</div>
      ) : groups.length === 0 ? (
        <FieldEmptyPanel />
      ) : (
        <div className="field-mobile-list">
          <div className="groups-toolbar">
            <button type="button" className="expand-all-btn" onClick={toggleExpandAll}>
              {allExpanded ? "Collapse All" : "Expand All"}
            </button>
            <span className="groups-count">
              {groups.length} job{groups.length === 1 ? "" : "s"}
            </span>
          </div>
          {groups.map((group) => {
            const open = expanded[group.projectId] ?? searching;
            const label = [group.jobNumber, group.jobName].filter(Boolean).join(" ");
            return (
            <section key={group.projectId} className={`job-group field-mobile-card-wrap${open ? " open" : ""}`}>
              <button
                type="button"
                className={`group-header field-changes-job-header${open ? " open" : ""}`}
                aria-expanded={open}
                aria-label={`${open ? "Collapse" : "Expand"} ${label || "job"}`}
                onClick={() => toggleCard(group.projectId, open)}
              >
                <span className={`gh-chevron${open ? " open" : ""}`} aria-hidden>
                  ▶
                </span>
                <span className="field-changes-job-label">
                  <span className="field-mobile-job">{group.jobNumber || "Job"}</span>
                  <span className="field-mobile-title">{group.jobName}</span>
                </span>
                <span className="field-changes-job-count">{group.changes.length}</span>
              </button>
              {open && (
              <ul className="field-changes-list">
                {group.changes.map((change) => (
                  <li key={change.id} className={`field-change field-change--${change.kind}`}>
                    <div className={`field-change-kind${change.isTag && change.kind === "pending" ? " field-change-kind--tag" : ""}`}>
                      {change.isTag && change.kind === "pending"
                        ? COR_TAG_STATUS
                        : change.kind === "pending"
                          ? "Pending"
                          : change.kind === "approved"
                            ? "Approved"
                            : "Rejected"}
                    </div>
                    <div className="field-change-title">
                      {change.kind === "approved" && change.coNumber ? change.coNumber : change.corNumber}
                      {change.description ? ` · ${change.description.split("\n")[0]}` : ""}
                    </div>
                    {change.description.includes("\n") ? (
                      <div className="field-change-desc">{change.description.split("\n").slice(1).join("\n").trim()}</div>
                    ) : null}
                    {change.kind === "pending" && !change.isTag ? (
                      <div className="field-change-note">Do not start this work.</div>
                    ) : null}
                    {change.kind === "approved" && !change.coNumber ? (
                      <div className="field-change-note">CO number is not in yet.</div>
                    ) : null}
                    {change.area ? <div className="field-change-area">{change.area}</div> : null}
                    {change.kind === "rejected" && (
                      <button
                        type="button"
                        className="btn field-change-clear"
                        disabled={clearingId === change.id}
                        onClick={() => void onClear(change)}
                      >
                        {clearingId === change.id ? "Clearing…" : "Cleared"}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              )}
            </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
