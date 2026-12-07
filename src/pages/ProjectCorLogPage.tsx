import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useLetterhead } from "../contexts/LetterheadContext";
import { resolveDisplayCompanyName } from "../lib/displayCompanyName";
import {
  COR_SITS,
  corLogHours,
  corLogStatusLabel,
  draftFromRow,
  prepareCorSave,
  type CorDraft,
  type CorRow,
  type CorSit,
} from "../lib/corLog";
import { parseCorExcel } from "../lib/corExcel";
import { downloadCorLogPdf } from "../lib/corLogPdf";
import { addCor, deleteCor, importParsedCor, listCors, saveCor } from "../lib/corLogService";
import { formatSubmittalDisplayDate } from "../lib/dateInputUtils";
import { formatMoney } from "../lib/workOrderCalc";
import type { ProjectForm } from "../types/database";
import "./ProjectCorLogPage.css";

type Ctx = { project: ProjectForm; projectId: string };

function moneyCell(value: number | null): string {
  return value == null ? "—" : formatMoney(value);
}

function hoursCell(value: number | null): string {
  return value == null ? "—" : corLogHours(value);
}

function totalOf(values: Array<number | null>): number | null {
  const numbers = values.filter((value): value is number => value != null);
  if (!numbers.length) return null;
  return Math.round(numbers.reduce((sum, value) => sum + value, 0) * 100) / 100;
}

export function ProjectCorLogPage() {
  const { project, projectId } = useOutletContext<Ctx>();
  const { branding, settings } = useLetterhead();
  const [rows, setRows] = useState<CorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CorDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selected = rows.find((row) => row.id === selectedId) ?? null;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listCors(projectId)
      .then((next) => {
        if (!cancelled) setRows(next);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the COR log.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  function selectRow(row: CorRow) {
    setSelectedId(row.id);
    setDraft(draftFromRow(row));
    setError(null);
  }

  async function onAdd() {
    setBusy(true);
    setError(null);
    try {
      const row = await addCor(projectId, rows.map((item) => item.sequence));
      setRows((prev) => [...prev, row].sort((a, b) => a.sequence - b.sequence));
      selectRow(row);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not add a COR.");
    } finally {
      setBusy(false);
    }
  }

  function closeEditor() {
    setSelectedId(null);
    setDraft(null);
  }

  async function onSave() {
    if (!selected || !draft) return;
    const current = draftFromRow(selected);
    const unchanged = (Object.keys(current) as (keyof CorDraft)[]).every((key) => current[key] === draft[key]);
    if (unchanged) {
      setError(null);
      closeEditor();
      return;
    }
    const prepared = prepareCorSave(draft, selected.stopClearedAt);
    if (!prepared.ok) {
      setError(prepared.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await saveCor(projectId, selected.id, selected.corNumber, prepared.fields);
      setRows((prev) => prev.map((row) => (row.id === saved.id ? saved : row)));
      closeEditor();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save the COR.");
    } finally {
      setBusy(false);
    }
  }

  async function onToggleTag(row: CorRow, isTag: boolean) {
    if (selectedId === row.id && draft) {
      setDraft({ ...draft, isTag });
      return;
    }
    const prepared = prepareCorSave({ ...draftFromRow(row), isTag }, row.stopClearedAt);
    if (!prepared.ok) {
      setError(prepared.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await saveCor(projectId, row.id, row.corNumber, prepared.fields);
      setRows((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update the tag.");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!selected) return;
    if (!window.confirm(`Delete ${selected.corNumber}? The next number will not reuse it.`)) return;
    setBusy(true);
    setError(null);
    try {
      await deleteCor(projectId, selected.id, selected.corNumber);
      setRows((prev) => prev.filter((row) => row.id !== selected.id));
      setSelectedId(null);
      setDraft(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not delete the COR.");
    } finally {
      setBusy(false);
    }
  }

  async function importFiles(fileList: FileList | File[]) {
    const files = [...fileList].filter((file) => /\.xls[xm]?$/i.test(file.name));
    if (!files.length) {
      setError("Drop a COR Excel file (.xls or .xlsx).");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    let current = rows;
    const notes: string[] = [];
    const problems: string[] = [];
    let last: CorRow | null = null;
    for (const file of files) {
      try {
        const parsed = parseCorExcel(await file.arrayBuffer());
        const existing = current.find((row) => row.sequence === parsed.sequence);
        const saved = await importParsedCor(projectId, existing, parsed);
        current = existing
          ? current.map((row) => (row.id === saved.id ? saved : row))
          : [...current, saved].sort((a, b) => a.sequence - b.sequence);
        notes.push(`${existing ? "Updated" : "Added"} ${saved.corNumber}`);
        last = saved;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Could not read this file.";
        problems.push(`${file.name}: ${message}`);
      }
    }
    setRows(current);
    if (last) selectRow(last);
    if (notes.length) setNotice(`${notes.join(". ")}.`);
    if (problems.length) setError(problems.join(" "));
    setBusy(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function onPdf() {
    setPdfBusy(true);
    setError(null);
    try {
      await downloadCorLogPdf({
        jobNumber: project.job_number ?? "",
        jobName: project.job_name ?? "",
        addressLine1: project.job_address ?? "",
        addressLine2: project.job_address2 ?? "",
        companyName: resolveDisplayCompanyName(settings.company_name.trim() || branding.companyName, 80),
        rows,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not generate the PDF.");
    } finally {
      setPdfBusy(false);
    }
  }

  const showApproval = draft?.sits === "approved";
  const showStop = draft?.sits === "rejected";

  return (
    <section className="stack cor-log-page">
      <div className="rfi-list-header">
        <div className="cor-log-actions">
          <button type="button" className="btn" onClick={() => void onPdf()} disabled={pdfBusy || loading}>
            {pdfBusy ? "Generating…" : "COR log PDF"}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void onAdd()} disabled={busy || loading}>
            + Add COR
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".xls,.xlsx,.xlsm,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files?.length) void importFiles(event.target.files);
        }}
      />
      <div
        className={`cor-log-drop${dragOver ? " is-over" : ""}`}
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          void importFiles(event.dataTransfer.files);
        }}
      >
        Drop a COR Excel file here, or click to choose one. The COR number, subject, description, total cost, and total hours are added to the log.
      </div>

      {notice && <p className="muted">{notice}</p>}
      {error && <div className="banner banner-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading the COR log…</p>
      ) : rows.length === 0 ? (
        <p className="muted">No change order requests yet.</p>
      ) : (
        <div className="card cor-log-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>COR #</th>
                <th>Subject</th>
                <th>Where it sits</th>
                <th className="cor-log-tag">Tag</th>
                <th>CO #</th>
                <th className="num">Hours</th>
                <th className="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className={row.id === selectedId ? "cor-log-row is-selected" : "cor-log-row"}
                  tabIndex={0}
                  aria-selected={row.id === selectedId}
                  onClick={() => selectRow(row)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      selectRow(row);
                    }
                  }}
                >
                  <td>{row.corNumber}</td>
                  <td className="cor-log-desc" title={row.description}>
                    {row.description.split("\n")[0] || "—"}
                  </td>
                  <td className="cor-log-sit">{corLogStatusLabel(row)}</td>
                  <td className="cor-log-tag" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedId === row.id && draft ? draft.isTag : row.isTag}
                      disabled={busy}
                      aria-label={`Tag ${row.corNumber}. Work is complete. Waiting on payment.`}
                      onChange={(event) => void onToggleTag(row, event.target.checked)}
                    />
                  </td>
                  <td>{row.coNumber || "—"}</td>
                  <td className="num">{hoursCell(row.hours)}</td>
                  <td className="num">{moneyCell(row.amountRequested)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="cor-log-total">
                <td colSpan={5}>Total</td>
                <td className="num">{hoursCell(totalOf(rows.map((row) => row.hours)))}</td>
                <td className="num">{moneyCell(totalOf(rows.map((row) => row.amountRequested)))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {selected && draft && (
        <form
          className="card cor-log-editor"
          onSubmit={(event) => {
            event.preventDefault();
            void onSave();
          }}
        >
          <h2>{selected.corNumber}</h2>
          <div className="cor-log-form">
            <label className="span-2">
              <span className="label">Subject and description</span>
              <textarea className="input" rows={3} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </label>
            <label>
              <span className="label">Area</span>
              <input className="input" value={draft.area} onChange={(event) => setDraft({ ...draft, area: event.target.value })} />
            </label>
            <label>
              <span className="label">Hours</span>
              <input className="input" inputMode="decimal" value={draft.hours} onChange={(event) => setDraft({ ...draft, hours: event.target.value })} />
            </label>
            <label>
              <span className="label">Amount</span>
              <input className="input" inputMode="decimal" value={draft.amountRequested} onChange={(event) => setDraft({ ...draft, amountRequested: event.target.value })} />
            </label>
            <label>
              <span className="label">Date sent</span>
              <input className="input" type="date" value={draft.dateSent} onChange={(event) => setDraft({ ...draft, dateSent: event.target.value })} />
            </label>
            <label className="cor-log-check span-2">
              <input
                type="checkbox"
                checked={draft.isTag}
                onChange={(event) => setDraft({ ...draft, isTag: event.target.checked })}
              />
              <span>Tag. Work is complete. Waiting on payment.</span>
            </label>
            <label>
              <span className="label">Where it sits</span>
              <select
                className="input"
                value={draft.sits}
                onChange={(event) => {
                  const sits = event.target.value as CorSit;
                  setDraft({
                    ...draft,
                    sits,
                    coNumber: sits === "approved" ? draft.coNumber : "",
                    approvedAmount: sits === "approved" ? draft.approvedAmount : "",
                    approvalDate: sits === "approved" ? draft.approvalDate : "",
                  });
                }}
              >
                {COR_SITS.map((sit) => (
                  <option key={sit.id} value={sit.id}>
                    {sit.label}
                  </option>
                ))}
              </select>
            </label>
            {showApproval && (
              <>
                <label>
                  <span className="label">CO #</span>
                  <input className="input" value={draft.coNumber} onChange={(event) => setDraft({ ...draft, coNumber: event.target.value })} />
                </label>
                <label>
                  <span className="label">Approved amount</span>
                  <input className="input" inputMode="decimal" value={draft.approvedAmount} onChange={(event) => setDraft({ ...draft, approvedAmount: event.target.value })} />
                </label>
                <label>
                  <span className="label">Approval date</span>
                  <input className="input" type="date" value={draft.approvalDate} onChange={(event) => setDraft({ ...draft, approvalDate: event.target.value })} />
                </label>
              </>
            )}
            {showStop && (
              <label className="cor-log-check span-2">
                <input
                  type="checkbox"
                  checked={draft.hideStop}
                  onChange={(event) => setDraft({ ...draft, hideStop: event.target.checked })}
                />
                <span>Crew has stopped. Hide this from Field Tools.</span>
              </label>
            )}
          </div>
          {showApproval && !draft.coNumber.trim() && (
            <p className="muted small">Field Tools shows this after the CO number is filled in.</p>
          )}
          {selected.dateSent && <p className="muted small">Sent {formatSubmittalDisplayDate(selected.dateSent)}</p>}
          <div className="cor-log-editor-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save
            </button>
            <button type="button" className="btn" onClick={() => void onDelete()} disabled={busy}>
              Delete
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
