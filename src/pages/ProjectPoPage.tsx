import { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { FieldToolsOrderViewModal } from "../components/fieldTools/FieldToolsOrderViewModal";
import { MaterialOrderPoViewModal } from "../components/fieldTools/MaterialOrderPoViewModal";
import { LastMinReceiptsModal } from "../components/fieldTools/LastMinReceiptsModal";
import { PoSequencePanel } from "../components/fieldTools/PoSequencePanel";
import { useAuth } from "../contexts/AuthContext";
import { userJobRoleIsPm } from "../types/jobRoles";
import { projectTradeJobIdentities, type TransmittalContract } from "../lib/jobInfo";
import {
  formatPoOrderMeta,
  listFieldOrderTotals,
  listPoDispatchesForJobs,
  normalizeFieldToolsJobCode,
  type FieldOrderMoney,
  type FieldToolsPoDispatchRow,
  updatePoDispatchTracking,
} from "../lib/fieldToolsPoTracker";
import { fetchMaterialOrderSpend, formatMaterialDollars } from "../lib/materialOrderSpend";
import { getProjectFieldAppVisibility } from "../lib/projectFieldAppVisibility";
import type { ProjectForm } from "../types/database";

type Ctx = { project: ProjectForm; projectId: string };

type ViewTarget = { orderId: string; poNumber: string; dispatchId: string };

type PoMaterialBudget = {
  jobNumber: string;
  contractLabel: string;
  budget: number;
  ordered: number;
};

/** Known paint vendors. Longer keys are matched first so "Sherwin Williams" wins over shorter prefixes. */
const VENDOR_SHORT_CODES: Record<string, string> = {
  "sherwin williams": "S-W",
  "sherwin william": "S-W",
  "dunn edwards": "D-E",
  "dunn edward": "D-E",
  "benjamin moore": "B-M",
  ppg: "PPG",
  vista: "Vista",
};

function formatMdYy(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(-2)}`;
}

function formatCompactTime(d: Date): string {
  const hours24 = d.getHours();
  const suffix = hours24 >= 12 ? "p" : "a";
  const hours12 = hours24 % 12 || 12;
  return `${hours12}:${String(d.getMinutes()).padStart(2, "0")}${suffix}`;
}

function formatSubmittedParts(iso: string): { date: string; time: string } | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return { date: formatMdYy(d), time: formatCompactTime(d) };
}

function formatNeededDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return formatMdYy(d);
}

function vendorShortCode(label: string): string | null {
  const normalized = label
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!normalized) return null;
  const keys = Object.keys(VENDOR_SHORT_CODES).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (normalized === key || normalized.startsWith(key)) return VENDOR_SHORT_CODES[key];
  }
  return null;
}

function shortPersonName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? "";
  const initial = parts[0]?.[0]?.toUpperCase() ?? "";
  return `${initial}. ${parts[parts.length - 1]}`;
}

function orderDispatchLabel(row: FieldToolsPoDispatchRow): string {
  const parts = formatPoOrderMeta(row).split(" · ");
  return parts.length > 1 ? parts.slice(1).join(" · ") : "";
}

function orderTypeChip(type: string): { label: string; tone: string } {
  switch (type) {
    case "pm_order":
      return { label: "PM", tone: "pm" };
    case "last_min":
      return { label: "Last-min", tone: "last-min" };
    case "haul_off":
      return { label: "Haul", tone: "haul" };
    case "job_scope_kit":
      return { label: "Kit", tone: "kit" };
    case "material_order":
      return { label: "Order", tone: "order" };
    default:
      return { label: "Field", tone: "field" };
  }
}

function PoReceivedFieldIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M5 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M15 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M5 17h-2v-4m-1 -8h11v12m-4 0h6m4 0h2v-6h-8m0 -5h5l3 5" />
      <path d="M3 9l4 0" />
    </svg>
  );
}

function PoCompletedIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M3 5a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1l0 -10" />
      <path d="M7 20h10" />
      <path d="M9 16v4" />
      <path d="M15 16v4" />
      <path d="M9 12v-4" />
      <path d="M12 12v-1" />
      <path d="M15 12v-2" />
      <path d="M12 12v-1" />
    </svg>
  );
}

function PoViewIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
      <path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6" />
    </svg>
  );
}

function PoPaintIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M3 21v-4a4 4 0 1 1 4 4h-4" />
      <path d="M21 3a16 16 0 0 0 -12.8 10.2" />
      <path d="M21 3a16 16 0 0 1 -10.2 12.8" />
      <path d="M10.6 9a9 9 0 0 1 4.4 4.4" />
    </svg>
  );
}

function PoReceiptIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16l-3 -2l-2 2l-2 -2l-2 2l-2 -2l-3 2" />
      <path d="M9 7h6" />
      <path d="M9 11h6" />
      <path d="M9 15h4" />
    </svg>
  );
}

export function ProjectPoPage() {
  const { project, projectId } = useOutletContext<Ctx>();
  const { isAdmin, jobRole } = useAuth();
  const canAdjustPoSequence = isAdmin || userJobRoleIsPm(jobRole);
  const [rows, setRows] = useState<FieldToolsPoDispatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewOrder, setViewOrder] = useState<ViewTarget | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<{ orderId: string; poNumber: string } | null>(null);
  const [contractFilter, setContractFilter] = useState<TransmittalContract | "all">("all");
  const [hiddenFromFieldApps, setHiddenFromFieldApps] = useState(false);
  const [visibilityLoaded, setVisibilityLoaded] = useState(false);
  const [materialBudgets, setMaterialBudgets] = useState<PoMaterialBudget[]>([]);
  const [materialBudgetLoading, setMaterialBudgetLoading] = useState(false);
  const [materialBudgetTick, setMaterialBudgetTick] = useState(0);
  const [orderMoneyTick, setOrderMoneyTick] = useState(0);
  const [orderMoney, setOrderMoney] = useState<Map<string, FieldOrderMoney>>(() => new Map());

  useEffect(() => {
    let cancelled = false;
    setVisibilityLoaded(false);
    void (async () => {
      try {
        const hidden = await getProjectFieldAppVisibility(projectId);
        if (!cancelled) setHiddenFromFieldApps(hidden);
      } catch {
        if (!cancelled) setHiddenFromFieldApps(false);
      } finally {
        if (!cancelled) setVisibilityLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const jobLookups = useMemo(
    () =>
      projectTradeJobIdentities(project).map((identity) => ({
        jobNumber: identity.jobNumber,
        contractLabel: identity.contractLabel,
      })),
    [project],
  );

  const hasMultipleContracts = jobLookups.length > 1;

  const sequenceJobs = useMemo(() => {
    const byCode = new Map<string, string[]>();
    for (const lookup of jobLookups) {
      const code = normalizeFieldToolsJobCode(lookup.jobNumber);
      if (!code || code === "JOB") continue;
      const labels = byCode.get(code) ?? [];
      if (!labels.includes(lookup.contractLabel)) labels.push(lookup.contractLabel);
      byCode.set(code, labels);
    }
    return [...byCode.entries()].map(([code, labels]) => ({ code, labels }));
  }, [jobLookups]);

  const load = useCallback(async () => {
    if (!jobLookups.length || hiddenFromFieldApps) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setRows(await listPoDispatchesForJobs(jobLookups));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load PO orders.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [jobLookups, hiddenFromFieldApps]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!visibilityLoaded || hiddenFromFieldApps || jobLookups.length === 0) {
      setMaterialBudgets([]);
      setMaterialBudgetLoading(false);
      return;
    }
    let cancelled = false;
    setMaterialBudgetLoading(true);
    void Promise.all(
      jobLookups.map(async (lookup) => {
        const spend = await fetchMaterialOrderSpend(lookup.jobNumber);
        if (!spend) return null;
        return {
          jobNumber: lookup.jobNumber,
          contractLabel: lookup.contractLabel,
          budget: spend.budget,
          ordered: spend.ordered,
        };
      }),
    )
      .then((loaded) => {
        if (!cancelled) setMaterialBudgets(loaded.filter((row): row is PoMaterialBudget => row != null));
      })
      .catch(() => {
        if (!cancelled) setMaterialBudgets([]);
      })
      .finally(() => {
        if (!cancelled) setMaterialBudgetLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visibilityLoaded, hiddenFromFieldApps, jobLookups, materialBudgetTick]);

  useEffect(() => {
    if (!visibilityLoaded || hiddenFromFieldApps || jobLookups.length === 0) {
      setOrderMoney(new Map());
      return;
    }
    let cancelled = false;
    void Promise.all(jobLookups.map((lookup) => listFieldOrderTotals(lookup.jobNumber)))
      .then((loaded) => {
        if (cancelled) return;
        const next = new Map<string, FieldOrderMoney>();
        for (const rows of loaded) {
          for (const row of rows) next.set(row.orderId, row);
        }
        setOrderMoney(next);
      })
      .catch(() => {
        if (!cancelled) setOrderMoney(new Map());
      });
    return () => {
      cancelled = true;
    };
  }, [visibilityLoaded, hiddenFromFieldApps, jobLookups, orderMoneyTick]);

  const filteredRows = useMemo(() => {
    if (contractFilter === "all") return rows;
    const identity = projectTradeJobIdentities(project).find((item) => item.contract === contractFilter);
    if (!identity) return rows;
    return rows.filter((row) => row.contractLabel === identity.contractLabel);
  }, [contractFilter, project, rows]);

  const stats = useMemo(() => {
    const total = filteredRows.length;
    const received = filteredRows.filter((r) => r.receivedField).length;
    const completed = filteredRows.filter((r) => r.completed).length;
    return { total, received, completed };
  }, [filteredRows]);

  async function toggleRow(
    row: FieldToolsPoDispatchRow,
    field: "receivedField" | "completed",
    next: boolean,
  ) {
    setBusyId(row.dispatchId);
    setError(null);
    const prev = rows;
    setRows((current) =>
      current.map((r) => (r.dispatchId === row.dispatchId ? { ...r, [field]: next } : r)),
    );
    try {
      await updatePoDispatchTracking(
        row.dispatchId,
        {
          receivedField: field === "receivedField" ? next : undefined,
          completed: field === "completed" ? next : undefined,
        },
        row.source,
      );
    } catch (e) {
      setRows(prev);
      setError(e instanceof Error ? e.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  const shownBudgets = useMemo(() => {
    if (contractFilter === "all") return materialBudgets;
    const identity = projectTradeJobIdentities(project).find((item) => item.contract === contractFilter);
    if (!identity) return materialBudgets;
    return materialBudgets.filter((row) => row.jobNumber === identity.jobNumber);
  }, [contractFilter, materialBudgets, project]);
  const materialBudgetTotal = shownBudgets.reduce((sum, row) => sum + row.budget, 0);
  const materialOrderedTotal = shownBudgets.reduce((sum, row) => sum + row.ordered, 0);
  const materialLeft = materialBudgetTotal > 0 ? materialBudgetTotal - materialOrderedTotal : null;

  const viewRow = viewOrder ? rows.find((r) => r.dispatchId === viewOrder.dispatchId) : null;

  function noteReceiptCount(orderId: string, count: number) {
    setRows((current) =>
      current.map((row) => (row.orderId === orderId ? { ...row, hasReceipt: count > 0 } : row)),
    );
  }

  if (visibilityLoaded && hiddenFromFieldApps) {
    return (
      <div className="stack po-tracker-page">
        <div className="banner banner-warn">
          Order history is hidden while this project is hidden from Field Tools. Uncheck{" "}
          <strong>Hide from Field Tools ordering, Field View, digest emails, order history, and Manpower Cal</strong> in Job
          setup to show PO tracking again.
        </div>
      </div>
    );
  }

  return (
    <div className="stack po-tracker-page">
      <div className="po-tracker-intro">
        <p className="muted small">
          PO numbers issued from <strong>Field Tools</strong> and <strong>Material orders</strong>{" "}
          for this job (shared sequence, e.g. 1058-002).
        </p>
        <ul className="po-tracker-legend">
          <li>
            <span className="po-tracker-legend-icon" aria-hidden="true">
              <PoReceivedFieldIcon size={15} />
            </span>
            <span>
              Check <strong>Received Field</strong> when the foreman sends a packing slip photo
            </span>
          </li>
          <li>
            <span className="po-tracker-legend-icon" aria-hidden="true">
              <PoCompletedIcon size={15} />
            </span>
            <span>
              and <strong>Completed</strong> after the PO is entered in FSI.
            </span>
          </li>
        </ul>
        {jobLookups.length > 0 && (
          <p className="muted small">
            Tracking POs for{" "}
            {jobLookups.map((lookup, index) => (
              <span key={lookup.jobNumber}>
                <strong>{lookup.contractLabel}</strong> {lookup.jobNumber}
                {index < jobLookups.length - 1 ? " · " : ""}
              </span>
            ))}
            {stats.total > 0 && (
              <>
                {" "}
                · {stats.received}/{stats.total} received · {stats.completed}/{stats.total} completed
              </>
            )}
          </p>
        )}
      </div>

      {jobLookups.length > 0 && (materialBudgetLoading || shownBudgets.length > 0) ? (
        <section className="po-material-budget" aria-label="Material budget">
          {materialBudgetLoading && shownBudgets.length === 0 ? (
            <p className="muted small">Loading material budget…</p>
          ) : (
            <>
              <div className="po-material-budget-stats">
                <div>
                  <span className="po-material-budget-label">Material budget</span>
                  <strong>{materialBudgetTotal > 0 ? formatMaterialDollars(materialBudgetTotal) : "Not set"}</strong>
                </div>
                <div>
                  <span className="po-material-budget-label">Material left</span>
                  <strong className={materialLeft != null && materialLeft < 0 ? "po-material-budget-over" : undefined}>
                    {materialLeft == null
                      ? "—"
                      : materialLeft < 0
                        ? `${formatMaterialDollars(Math.abs(materialLeft))} over`
                        : formatMaterialDollars(materialLeft)}
                  </strong>
                </div>
              </div>
              {shownBudgets.length > 1 ? (
                <p className="muted small po-material-budget-split">
                  {shownBudgets
                    .map((row) => {
                      const left = row.budget > 0 ? row.budget - row.ordered : null;
                      const leftText =
                        left == null ? "budget not set" : left < 0 ? `${formatMaterialDollars(Math.abs(left))} over` : `${formatMaterialDollars(left)} left`;
                      return `${row.contractLabel} ${row.jobNumber}: ${row.budget > 0 ? formatMaterialDollars(row.budget) : "no budget"} · ${leftText}`;
                    })
                    .join(" · ")}
                </p>
              ) : null}
              <p className="muted small po-material-budget-note">
                Left is the Budget Maker amount minus ordered paint and sundries, including sales tax, Last-Min receipt amounts, and any field-request invoice amount.
              </p>
            </>
          )}
        </section>
      ) : null}

      {canAdjustPoSequence && sequenceJobs.length > 0 && <PoSequencePanel jobs={sequenceJobs} />}

      {hasMultipleContracts && (
        <div className="row-gap wrap po-tracker-filters">
          <span className="muted small">Show</span>
          <button
            type="button"
            className={`btn btn-sm${contractFilter === "all" ? " btn-secondary" : " btn-ghost"}`}
            onClick={() => setContractFilter("all")}
          >
            All contracts
          </button>
          {projectTradeJobIdentities(project).map((identity) => (
            <button
              key={identity.contract}
              type="button"
              className={`btn btn-sm${contractFilter === identity.contract ? " btn-secondary" : " btn-ghost"}`}
              onClick={() => setContractFilter(identity.contract)}
            >
              {identity.contractLabel}
            </button>
          ))}
        </div>
      )}

      {error && <div className="banner banner-error">{error}</div>}

      {!jobLookups.length ? (
        <p className="banner banner-warn">Add a job number on the project dashboard to track POs.</p>
      ) : loading ? (
        <p className="muted">Loading PO orders…</p>
      ) : filteredRows.length === 0 ? (
        <p className="muted">
          No PO orders yet
          {contractFilter === "all" ? " for this job" : " for this contract"}. Field Tools material
          orders and JobFlow Material Order PDFs will appear here.
        </p>
      ) : (
        <div className="po-tracker-table-wrap">
          <table className={`po-tracker-table${hasMultipleContracts ? " po-tracker-table--contracts" : ""}`}>
            <colgroup>
              <col className="po-tracker-col-po" />
              {hasMultipleContracts && <col className="po-tracker-col-contract" />}
              <col className="po-tracker-col-submitted" />
              <col className="po-tracker-col-order" />
              <col className="po-tracker-col-vendor" />
              <col className="po-tracker-col-by" />
              <col className="po-tracker-col-needed" />
              <col className="po-tracker-col-total" />
              <col className="po-tracker-col-check" />
              <col className="po-tracker-col-check" />
              <col className="po-tracker-col-actions" />
            </colgroup>
            <thead>
              <tr>
                <th>PO#</th>
                {hasMultipleContracts && <th>Contract</th>}
                <th>Submitted</th>
                <th>Order</th>
                <th>Vendor</th>
                <th>By</th>
                <th>Needed</th>
                <th className="po-tracker-total" title="Order placed. An invoice amount replaces it on the material budget.">
                  Total
                </th>
                <th className="po-tracker-check-col" title="Received Field">
                  <span className="po-tracker-th-icon">
                    <PoReceivedFieldIcon size={15} />
                  </span>
                  <span className="sr-only">Received Field</span>
                </th>
                <th className="po-tracker-check-col" title="Completed">
                  <span className="po-tracker-th-icon">
                    <PoCompletedIcon size={15} />
                  </span>
                  <span className="sr-only">Completed</span>
                </th>
                <th className="po-tracker-action-col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => {
                const submitted = formatSubmittedParts(row.submittedAt);
                const chip = orderTypeChip(row.orderType);
                const dispatchLabel = orderDispatchLabel(row);
                const emailNote = row.emailStatus !== "sent" ? `Email: ${row.emailStatus}` : "";
                const vendorFull = row.vendorLabel.trim();
                const vendorCode = vendorFull ? vendorShortCode(vendorFull) : null;
                const byFull = row.submittedBy.trim();
                const byShort = byFull ? shortPersonName(byFull) : "";
                const money =
                  row.orderType === "field_request" || row.orderType === "pm_order"
                    ? orderMoney.get(row.orderId)
                    : undefined;
                const moneyTitle = money
                  ? money.invoice != null
                    ? `Order placed ${formatMaterialDollars(money.placed)}. Invoice ${formatMaterialDollars(money.invoice)}.`
                    : `Order placed ${formatMaterialDollars(money.placed)}.`
                  : undefined;
                return (
                  <tr key={row.dispatchId} className={row.completed ? "po-tracker-row--done" : undefined}>
                    <td title={row.poNumber}>
                      <strong>{row.poNumber}</strong>
                    </td>
                    {hasMultipleContracts && <td title={row.contractLabel}>{row.contractLabel}</td>}
                    <td title={submitted ? `${submitted.date} ${submitted.time}` : row.submittedAt}>
                      {submitted ? (
                        <span className="po-tracker-line">
                          {submitted.date} <span className="po-tracker-sub">{submitted.time}</span>
                        </span>
                      ) : (
                        row.submittedAt
                      )}
                    </td>
                    <td title={[formatPoOrderMeta(row), emailNote].filter(Boolean).join(" · ")}>
                      <span className="po-tracker-line po-tracker-order-line">
                        <span className={`po-tracker-type po-tracker-type--${chip.tone}`}>{chip.label}</span>
                        <span className="po-tracker-order-text">
                          {dispatchLabel ? ` · ${dispatchLabel}` : ""}
                          {emailNote ? ` · ${emailNote}` : ""}
                        </span>
                      </span>
                    </td>
                    <td title={vendorFull || undefined}>{vendorCode || vendorFull || "—"}</td>
                    <td title={byFull || undefined}>{byShort || "—"}</td>
                    <td>{formatNeededDate(row.dateNeeded)}</td>
                    <td className={`po-tracker-total${money?.invoice != null ? " is-invoice" : ""}`} title={moneyTitle}>
                      {money ? formatMaterialDollars(money.invoice ?? money.placed) : "—"}
                    </td>
                    <td className="po-tracker-check-col">
                      <label className="po-tracker-check">
                        <input
                          type="checkbox"
                          checked={row.receivedField}
                          disabled={busyId === row.dispatchId}
                          onChange={(e) => void toggleRow(row, "receivedField", e.target.checked)}
                        />
                        <span className="sr-only">Received Field for {row.poNumber}</span>
                      </label>
                    </td>
                    <td className="po-tracker-check-col">
                      <label className="po-tracker-check">
                        <input
                          type="checkbox"
                          checked={row.completed}
                          disabled={busyId === row.dispatchId}
                          onChange={(e) => void toggleRow(row, "completed", e.target.checked)}
                        />
                        <span className="sr-only">Completed for {row.poNumber}</span>
                      </label>
                    </td>
                    <td className="po-tracker-action-col">
                      <div className="po-tracker-actions">
                        {row.paperReceiptAt && !row.hasReceipt ? (
                          <span
                            className="po-tracker-paper-receipt"
                            title={`Paper receipt at office${row.paperReceiptBy ? ` · marked by ${row.paperReceiptBy}` : ""}`}
                          >
                            Paper receipt
                          </span>
                        ) : null}
                        {row.orderType === "last_min" && row.source === "field_tools" ? (
                          <button
                            type="button"
                            className={`btn btn-ghost po-tracker-icon-btn${row.paintEntered ? "" : " po-tracker-icon-btn--paint-needed"}`}
                            aria-label={
                              row.paintEntered
                                ? `Edit paint gallons for PO ${row.poNumber}`
                                : `Enter paint gallons for PO ${row.poNumber}`
                            }
                            title={row.paintEntered ? "Paint gallons" : "Enter paint gallons"}
                            onClick={() =>
                              setViewOrder({
                                orderId: row.orderId,
                                poNumber: row.poNumber,
                                dispatchId: row.dispatchId,
                              })
                            }
                          >
                            <PoPaintIcon />
                          </button>
                        ) : null}
                        {(row.orderType === "last_min" || row.hasReceipt) && (
                          <button
                            type="button"
                            className="btn btn-ghost po-tracker-icon-btn"
                            aria-label={`View receipt for PO ${row.poNumber}`}
                            title="Receipt"
                            onClick={() =>
                              setReceiptOrder({ orderId: row.orderId, poNumber: row.poNumber })
                            }
                          >
                            <PoReceiptIcon />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost po-tracker-icon-btn"
                          aria-label={`View PO ${row.poNumber}`}
                          title="View"
                          onClick={() =>
                            setViewOrder({
                              orderId: row.orderId,
                              poNumber: row.poNumber,
                              dispatchId: row.dispatchId,
                            })
                          }
                        >
                          <PoViewIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="row-between wrap">
        <button type="button" className="btn btn-secondary" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {receiptOrder && (
        <LastMinReceiptsModal
          orderId={receiptOrder.orderId}
          poNumber={receiptOrder.poNumber}
          onClose={() => setReceiptOrder(null)}
          onReceiptCount={(count) => noteReceiptCount(receiptOrder.orderId, count)}
        />
      )}

      {viewOrder && viewRow && viewRow.source === "field_tools" && (
        <FieldToolsOrderViewModal
          orderId={viewOrder.orderId}
          poNumber={viewOrder.poNumber}
          dispatchType={viewRow.dispatchType}
          vendorLabel={viewRow.vendorLabel}
          receivedField={viewRow.receivedField}
          completed={viewRow.completed}
          hasReceipt={viewRow.hasReceipt}
          trackingBusy={busyId === viewRow.dispatchId}
          projectId={projectId}
          canEditPaint={isAdmin}
          onAmountSaved={() => setMaterialBudgetTick((tick) => tick + 1)}
          onFieldInvoiceSaved={(money) => {
            setOrderMoney((current) => {
              const next = new Map(current);
              next.set(money.orderId, money);
              return next;
            });
            setOrderMoneyTick((tick) => tick + 1);
            setMaterialBudgetTick((tick) => tick + 1);
          }}
          onPaintSaved={(entered) =>
            setRows((current) =>
              current.map((row) => (row.orderId === viewOrder.orderId ? { ...row, paintEntered: entered } : row)),
            )
          }
          onToggleReceived={(next) => void toggleRow(viewRow, "receivedField", next)}
          onToggleCompleted={(next) => void toggleRow(viewRow, "completed", next)}
          onClose={() => setViewOrder(null)}
          onReceiptCount={(count) => noteReceiptCount(viewOrder.orderId, count)}
          onPaperReceipt={(paperReceiptAt, paperReceiptBy) =>
            setRows((current) =>
              current.map((row) =>
                row.orderId === viewOrder.orderId ? { ...row, paperReceiptAt, paperReceiptBy } : row,
              ),
            )
          }
        />
      )}

      {viewOrder && viewRow && viewRow.source === "jobflow_material" && (
        <MaterialOrderPoViewModal
          poId={viewRow.orderId}
          poNumber={viewOrder.poNumber}
          receivedField={viewRow.receivedField}
          completed={viewRow.completed}
          trackingBusy={busyId === viewRow.dispatchId}
          onToggleReceived={(next) => void toggleRow(viewRow, "receivedField", next)}
          onToggleCompleted={(next) => void toggleRow(viewRow, "completed", next)}
          onClose={() => setViewOrder(null)}
        />
      )}
    </div>
  );
}
