import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { BudgetSplitLineModal } from "../components/budget/BudgetSplitLineModal";
import {
  BudgetIconAdd,
  BudgetIconAutoPush,
  BudgetIconClear,
  BudgetIconDuplicate,
  BudgetIconExcel,
  BudgetIconEyeOff,
  BudgetIconHide,
  BudgetIconImport,
  BudgetIconPdf,
  BudgetIconPush,
  BudgetIconRemove,
  BudgetIconSelectAll,
  BudgetIconSplit
} from "../components/budget/BudgetLineToolbarIcons";
import { BudgetBucketsModal } from "../components/budget/BudgetSettingsModal";
import { TradeContractTabs } from "../components/jobinfo/TradeContractTabs";
import { useAuth } from "../contexts/AuthContext";
import {
  coerceTransmittalContract,
  budgetProfileValues,
  hasTransmittalContractSwitch,
  parseProjectDataBlob,
  TRANSMITTAL_CONTRACT_LABELS,
  transmittalPrintInfo
} from "../lib/jobInfo";
import {
  contractManpowerAlreadyPushed,
  manpowerPushForContract,
  patchManpowerPushForContract
} from "../lib/budgetManpowerPush";
import {
  applyBudgetContractSlice,
  mergeActiveBudgetContractSlice
} from "../lib/budgetPerContract";
import { parseBudgetExcelFile } from "../lib/budgetExcelImport";
import { loadBudgetLibrary, downloadBudgetExcel, saveBudgetLibrary } from "../lib/budgetLibrary";
import { loadBudgetAutoPushKeywords } from "../lib/budgetAutoPushKeywordSettings";
import { downloadBudgetPdf, downloadHoursPdf } from "../lib/budgetExportPdf";
import { budgetHoursPdfFilename, budgetPdfFilename } from "../lib/pdfFilenames";
import {
  activeLines,
  applyLineSplit,
  autoPushLines,
  bucketDisplay,
  bucketLabel,
  buildSummaryRows,
  computeSummaryMetrics,
  computeManpowerBudgetHours,
  defaultTemplateDraftPatch,
  formatPct,
  resolveDefaultTemplateName
} from "../lib/budgetMakerCore";
import { parseBudgetPdf } from "../lib/budgetPdfParse";
import { pushBudgetHoursToManpower } from "../lib/pushBudgetHoursToManpower";
import { commitProjectUpdate } from "../lib/projectActivity";
import { parseStartupChecklist } from "../lib/projectStartupChecklist";
import { useProjectTradeData } from "../lib/useProjectTradeData";
import { supabase } from "../lib/supabase";
import {
  defaultBudgetMaker,
  defaultBudgetLibrary,
  emptyBudgetScanLine,
  normalizeBudgetMaker,
  parseBudgetNumber,
  BUDGET_LINE_TABLE_COLS,
  BUDGET_LINE_TABLE_LABELS
} from "../types/budgetMaker";
function fmtMoney(n) {
  return n ? `$${n.toLocaleString(void 0, { maximumFractionDigits: 0 })}` : "\u2014";
}
function BudgetPage() {
  const { user, isAdmin } = useAuth();
  const { project, projectId } = useOutletContext();
  const { tradeData, saving, error, setError, save, loading, load } = useProjectTradeData(projectId);
  const [library, setLibrary] = useState(null);
  const [draft, setDraft] = useState(() => defaultBudgetMaker(project.job_name));
  const [selectedLineIds, setSelectedLineIds] = useState(/* @__PURE__ */ new Set());
  const [targetBucket, setTargetBucket] = useState(0);
  const [showBuckets, setShowBuckets] = useState(false);
  const [splitLineId, setSplitLineId] = useState(null);
  const [importing, setImporting] = useState(null);
  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [pushingManpower, setPushingManpower] = useState(false);
  const [pdfDragOver, setPdfDragOver] = useState(false);
  const pdfRef = useRef(null);
  const excelRef = useRef(null);
  const importMenuRef = useRef(null);
  const lib = library ?? defaultBudgetLibrary();
  const templateNames = useMemo(
    () => lib.bucket_templates.map((t) => t.name).filter(Boolean),
    [lib]
  );
  const loadLib = useCallback(async () => {
    if (!user) return;
    setLibrary(await loadBudgetLibrary(user.id));
  }, [user]);
  useEffect(() => {
    void loadLib();
  }, [loadLib]);
  useEffect(() => {
    if (!user?.id) return;
    void loadBudgetAutoPushKeywords(user.id);
  }, [user?.id]);
  useEffect(() => {
    if (!loading) {
      const raw = tradeData.budget_maker ?? tradeData.budget;
      const base = normalizeBudgetMaker(raw, project.job_name);
      const contract = coerceTransmittalContract(project, base.contract);
      const profile = budgetProfileValues(project, contract);
      setDraft(
        applyBudgetContractSlice(base, contract, profile.jobName, profile.grandTotal)
      );
    }
  }, [loading, tradeData.budget_maker, tradeData, project.job_name, project]);
  useEffect(() => {
    if (!library || loading) return;
    if (draft.buckets.length > 0) return;
    const tplPatch = defaultTemplateDraftPatch(library);
    if (!tplPatch) return;
    setDraft((d) => ({ ...d, ...tplPatch }));
  }, [library, loading, draft.contract, draft.buckets.length]);
  const contractJob = useMemo(
    () => transmittalPrintInfo(project, draft.contract),
    [project, draft.contract]
  );
  const profileBudget = useMemo(
    () => budgetProfileValues(project, draft.contract),
    [project, draft.contract]
  );
  const exportDraft = useMemo(
    () => ({
      ...draft,
      job_name: profileBudget.jobName,
      grand_total: profileBudget.grandTotal
    }),
    [draft, profileBudget.grandTotal, profileBudget.jobName]
  );
  const budgetPdfName = useMemo(
    () => budgetPdfFilename(contractJob.job_name, contractJob.job_number),
    [contractJob.job_name, contractJob.job_number]
  );
  const budgetHoursPdfName = useMemo(
    () => budgetHoursPdfFilename(contractJob.job_name, contractJob.job_number),
    [contractJob.job_name, contractJob.job_number]
  );
  const visibleLines = useMemo(() => activeLines(draft.lines), [draft.lines]);
  const metrics = useMemo(
    () => computeSummaryMetrics(draft.lines, profileBudget.grandTotal),
    [draft.lines, profileBudget.grandTotal]
  );
  const summaryRows = useMemo(
    () => buildSummaryRows(draft.buckets, draft.lines, lib, draft.hide_zero_amounts),
    [draft.buckets, draft.lines, lib, draft.hide_zero_amounts]
  );
  const includeSupervisionInManpowerPush = draft.manpower_push_include_supervision === true;
  const manpowerHours = useMemo(
    () => computeManpowerBudgetHours(
      draft.buckets,
      draft.lines,
      includeSupervisionInManpowerPush
    ),
    [draft.buckets, draft.lines, includeSupervisionInManpowerPush]
  );
  const profit = metrics.userGrandTotal != null ? metrics.userGrandTotal - metrics.budgetTotal : null;
  function patch(p) {
    setDraft((d) => ({ ...d, ...p }));
  }
  function addLine() {
    const line = emptyBudgetScanLine();
    setDraft((d) => ({
      ...d,
      lines: [...d.lines, line],
      scanned_pdf_name: d.scanned_pdf_name || "Manual entry"
    }));
    setSelectedLineIds(/* @__PURE__ */ new Set([line.id]));
    setError(null);
  }
  function removeSelectedLines() {
    if (!selectedLineIds.size) {
      setError("Select one or more lines to remove.");
      return;
    }
    const nextLines = draft.lines.filter((l) => !selectedLineIds.has(l.id));
    patch({
      lines: nextLines,
      scanned_pdf_name: nextLines.length === 0 ? "" : draft.scanned_pdf_name
    });
    setSelectedLineIds(/* @__PURE__ */ new Set());
    setError(null);
  }
  function duplicateSelectedLines() {
    const ids = [...selectedLineIds];
    if (!ids.length) {
      setError("Select one or more lines to duplicate.");
      return;
    }
    const copies = draft.lines.filter((l) => ids.includes(l.id)).map((l) => ({ ...l, id: crypto.randomUUID(), Bucket: "" }));
    setDraft((d) => ({
      ...d,
      lines: [...d.lines, ...copies],
      scanned_pdf_name: d.scanned_pdf_name || "Manual entry"
    }));
    setSelectedLineIds(new Set(copies.map((l) => l.id)));
    setError(null);
  }
  function lineSourceLabel() {
    if (!draft.lines.length) return "No lines yet";
    const name = draft.scanned_pdf_name.trim();
    if (name === "Manual entry") return `\u270F\uFE0F ${visibleLines.length} manual line${visibleLines.length === 1 ? "" : "s"}`;
    if (name) {
      const fromExcel = /\.xlsx?$|\.xlsm$/i.test(name);
      const mark = fromExcel ? "\u{1F4CA}" : "\u{1F4C4}";
      return `${mark} ${visibleLines.length} item${visibleLines.length === 1 ? "" : "s"} \xB7 ${name}${hiddenCount ? ` \xB7 ${hiddenCount} hidden` : ""}`;
    }
    return `${visibleLines.length} line${visibleLines.length === 1 ? "" : "s"}${hiddenCount ? ` \xB7 ${hiddenCount} hidden` : ""}`;
  }
  function requireLines(action) {
    if (draft.lines.length) return true;
    setError(`Add lines manually or import a PDF or Excel file first (${action}).`);
    return false;
  }
  function patchLine(id, patchRow) {
    setDraft((d) => ({
      ...d,
      lines: d.lines.map((l) => l.id === id ? { ...l, ...patchRow } : l)
    }));
  }
  async function handleSave() {
    const profile = budgetProfileValues(project, draft.contract);
    const merged = mergeActiveBudgetContractSlice({
      ...draft,
      job_name: profile.jobName,
      grand_total: profile.grandTotal,
      saved_at: (/* @__PURE__ */ new Date()).toLocaleString()
    });
    const { budget_maker: _saved, ...rest } = tradeData;
    const ok = await save({ ...rest, budget_maker: merged });
    if (ok) {
      setDraft(applyBudgetContractSlice(merged, merged.contract, profile.jobName, profile.grandTotal));
      setSavedAt(merged.saved_at ?? null);
    }
    return ok;
  }
  async function handlePushToManpower() {
    const activeContract = draft.contract;
    if (contractManpowerAlreadyPushed(draft, activeContract)) return;
    const { pushHours, supervisionHours } = manpowerHours;
    if (!pushHours || pushHours <= 0) {
      setError(
        includeSupervisionInManpowerPush ? "Add man hours to the budget before pushing to Manpower." : "Add field man-hours to the budget before pushing (or enable Include supervision)."
      );
      return;
    }
    const jobLabel = [contractJob.job_number, contractJob.job_name].filter(Boolean).join(" ").trim();
    const contractLabel = TRANSMITTAL_CONTRACT_LABELS[activeContract];
    const supervisionNote = includeSupervisionInManpowerPush && supervisionHours > 0 ? `
Includes ${supervisionHours.toFixed(1)} supervision hrs (990).` : supervisionHours > 0 ? `
Supervision (${supervisionHours.toFixed(1)} hrs) is excluded.` : "";
    const confirmed = window.confirm(
      `Push ${pushHours.toFixed(1)} budget hours to Manpower for the ${contractLabel} contract (${jobLabel || "this job"})?${supervisionNote}

This can only be done once per contract and cannot be undone from JobFlow.`
    );
    if (!confirmed) return;
    setPushingManpower(true);
    setError(null);
    try {
      const saved = await handleSave();
      if (!saved) return;
      const { data, error: pushErr } = await pushBudgetHoursToManpower(
        projectId,
        pushHours,
        includeSupervisionInManpowerPush,
        activeContract
      );
      if (pushErr) {
        setError(pushErr);
        return;
      }
      await load();
      if (data?.pushed_at) {
        setDraft(
          (d) => patchManpowerPushForContract(d, activeContract, {
            pushed_at: data.pushed_at,
            hours: data.budgeted_hours,
            include_supervision: includeSupervisionInManpowerPush,
            manpower_job_name: data.job_name
          })
        );
        try {
          const { data: projectRow } = await supabase.from("projects").select("data").eq("id", projectId).single();
          const blob = parseProjectDataBlob(projectRow?.data);
          const checklist = parseStartupChecklist(blob.startup_checklist);
          if (!checklist.field_has_hours) {
            await commitProjectUpdate({
              projectId,
              mergeData: {
                startup_checklist: { ...checklist, field_has_hours: true }
              },
              activity: {
                action: "startup_checklist_updated",
                summary: "Startup checklist \u2014 Field has hours (budget pushed to Manpower)"
              }
            });
          }
        } catch {
        }
      }
    } finally {
      setPushingManpower(false);
    }
  }
  function manpowerPushControl() {
    const activeContract = draft.contract;
    const priorPush = manpowerPushForContract(draft, activeContract);
    if (priorPush?.pushed_at) {
      const incl = priorPush.include_supervision;
      const contractLabel2 = TRANSMITTAL_CONTRACT_LABELS[activeContract];
      return /* @__PURE__ */ jsxs(
        "span",
        {
          className: "budget-manpower-status-pill",
          role: "status",
          title: `${contractLabel2} budget hours were sent to Manpower Cal (one-time push per contract)`,
          children: [
            /* @__PURE__ */ jsx("span", { className: "budget-manpower-status-dot", "aria-hidden": "true" }),
            "Manpower: ",
            contractLabel2,
            " Manpower pushed",
            " ",
            new Date(priorPush.pushed_at).toLocaleString(),
            priorPush.hours != null ? ` \xB7 ${priorPush.hours.toFixed(1)} hrs` : "",
            incl != null ? incl ? " \xB7 incl. supervision" : " \xB7 field only" : ""
          ]
        }
      );
    }
    const pushHours = manpowerHours.pushHours;
    const contractLabel = TRANSMITTAL_CONTRACT_LABELS[activeContract];
    return /* @__PURE__ */ jsxs("div", { className: "budget-manpower-push-actions", children: [
      /* @__PURE__ */ jsxs("label", { className: "checkbox-inline budget-manpower-supervision-opt", children: [
        /* @__PURE__ */ jsx(
          "input",
          {
            type: "checkbox",
            checked: includeSupervisionInManpowerPush,
            onChange: (e) => patch({ manpower_push_include_supervision: e.target.checked })
          }
        ),
        "Include supervision"
      ] }),
      /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          className: "btn btn-success btn-sm",
          disabled: pushingManpower || saving || !pushHours,
          onClick: () => void handlePushToManpower(),
          title: pushHours ? `Send ${contractLabel} budget man-hours to Manpower Cal (one time per contract)` : "Add man hours to the budget first",
          children: pushingManpower ? "Pushing to Manpower\u2026" : `Push ${pushHours ? pushHours.toFixed(1) : "0"} hrs (${contractLabel})`
        }
      )
    ] });
  }
  async function handleDefaultTemplateChange(name) {
    if (!user) return;
    const nextLib = { ...lib, default_bucket_template: name };
    if (isAdmin) {
      const err = await saveBudgetLibrary(user.id, nextLib);
      if (err) {
        setError(err);
        return;
      }
      setLibrary(nextLib);
    } else {
      setLibrary(nextLib);
    }
    setError(null);
    if (!draft.buckets.length && name) {
      const tplPatch = defaultTemplateDraftPatch(nextLib);
      if (tplPatch) setDraft((d) => ({ ...d, ...tplPatch }));
    }
  }
  useEffect(() => {
    if (!importMenuOpen) return;
    function onPointerDown(event) {
      if (!importMenuRef.current?.contains(event.target)) setImportMenuOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") setImportMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [importMenuOpen]);
  function openImportPicker(kind) {
    setImportMenuOpen(false);
    if (kind === "pdf") pdfRef.current?.click();
    else excelRef.current?.click();
  }
  function isExcelImport(name) {
    return /\.xlsx?$|\.xlsm$/i.test(name);
  }
  async function onPdfFile(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please choose a PDF file.");
      return;
    }
    setImporting("pdf");
    setError(null);
    try {
      const lines = await parseBudgetPdf(await file.arrayBuffer());
      if (!lines.length) {
        setError("No line items detected. Is this the expected Job Cost Summary format?");
        return;
      }
      patch({ lines, scanned_pdf_name: file.name });
      setSelectedLineIds(/* @__PURE__ */ new Set());
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF scan failed");
    } finally {
      setImporting(null);
      if (pdfRef.current) pdfRef.current.value = "";
    }
  }
  async function onExcelFile(file) {
    if (!file) return;
    if (!isExcelImport(file.name)) {
      setError("Please choose an Excel file (.xlsx or .xls).");
      return;
    }
    setImporting("excel");
    setError(null);
    try {
      const imported = await parseBudgetExcelFile(await file.arrayBuffer(), lib);
      patch({
        lines: imported.lines,
        buckets: imported.buckets,
        scanned_pdf_name: file.name,
        loaded_template_name: ""
      });
      setSelectedLineIds(/* @__PURE__ */ new Set());
      setTargetBucket(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Excel import failed");
    } finally {
      setImporting(null);
      if (excelRef.current) excelRef.current.value = "";
    }
  }
  function pickImportFile(files) {
    return [...files].find((file) => {
      const name = file.name.toLowerCase();
      return name.endsWith(".pdf") || isExcelImport(name);
    }) ?? null;
  }
  function onPdfDragEnter(e) {
    e.preventDefault();
    e.stopPropagation();
    setPdfDragOver(true);
  }
  function onPdfDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    setPdfDragOver(true);
  }
  function onPdfDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setPdfDragOver(false);
  }
  function onPdfDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setPdfDragOver(false);
    const files = [...e.dataTransfer?.files ?? []];
    if (!files.length) return;
    const file = pickImportFile(files);
    if (!file) {
      setError("Drop a Job Cost Summary PDF or an Initial PM Budget Excel file (.xlsx).");
      return;
    }
    if (file.name.toLowerCase().endsWith(".pdf")) void onPdfFile(file);
    else void onExcelFile(file);
  }
  function pushSelected() {
    if (!requireLines("push to buckets")) return;
    if (!draft.buckets.length) {
      setError("Open Buckets & Templates and add at least one bucket first.");
      return;
    }
    const ids = [...selectedLineIds];
    if (!ids.length) {
      setError("Select one or more lines.");
      return;
    }
    patch({
      lines: draft.lines.map(
        (l) => ids.includes(l.id) ? { ...l, Bucket: String(targetBucket) } : l
      )
    });
    setSelectedLineIds(/* @__PURE__ */ new Set());
  }
  function clearSelectedBuckets() {
    const ids = selectedLineIds;
    if (!ids.size) return;
    patch({
      lines: draft.lines.map((l) => ids.has(l.id) ? { ...l, Bucket: "" } : l)
    });
  }
  async function runAutoPush() {
    if (!requireLines("auto-push")) return;
    if (!draft.buckets.length) {
      setError("Add buckets first.");
      return;
    }
    await loadBudgetAutoPushKeywords(user?.id);
    const { lines, matchedRule, matchedCode } = autoPushLines(draft.lines, draft.buckets);
    const matched = matchedRule + matchedCode;
    if (!matched) {
      setError("No lines matched Auto-push keywords or a PDF code.");
      return;
    }
    patch({ lines });
    setError(null);
  }
  function selectAllVisibleLines() {
    if (!visibleLines.length) return;
    const allSelected = visibleLines.every((l) => selectedLineIds.has(l.id));
    setSelectedLineIds(allSelected ? /* @__PURE__ */ new Set() : new Set(visibleLines.map((l) => l.id)));
  }
  function hideSelected() {
    const ids = selectedLineIds;
    if (!ids.size) return;
    patch({
      lines: draft.lines.map(
        (l) => ids.has(l.id) ? { ...l, Hidden: true, Bucket: "" } : l
      )
    });
    setSelectedLineIds(/* @__PURE__ */ new Set());
  }
  function exportExcel() {
    if (!requireLines("export")) return;
    downloadBudgetExcel(exportDraft, lib);
    setError(null);
  }
  async function exportPdf() {
    if (!requireLines("export")) return;
    try {
      await downloadBudgetPdf(exportDraft, lib, contractJob.job_number);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF export failed");
    }
  }
  async function exportHoursPdf() {
    if (!requireLines("export")) return;
    try {
      await downloadHoursPdf(exportDraft, lib, contractJob.job_number);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hours PDF export failed");
    }
  }
  function openSplitDialog() {
    if (!draft.buckets.length) {
      setError("Add buckets first (Buckets & templates\u2026).");
      return;
    }
    if (selectedLineIds.size !== 1) {
      setError("Select exactly one line to split.");
      return;
    }
    setSplitLineId([...selectedLineIds][0]);
    setError(null);
  }
  function applySplit(splits) {
    if (!splitLineId) return;
    patch({ lines: applyLineSplit(draft.lines, splitLineId, splits) });
    setSelectedLineIds(/* @__PURE__ */ new Set());
    setSplitLineId(null);
  }
  const splitLine = splitLineId ? draft.lines.find((l) => l.id === splitLineId) : null;
  function onContractChange(contract) {
    if (contract === draft.contract) return;
    setDraft((current) => {
      const stored = mergeActiveBudgetContractSlice(current);
      const profile = budgetProfileValues(project, contract);
      return applyBudgetContractSlice(stored, contract, profile.jobName, profile.grandTotal);
    });
    setSelectedLineIds(/* @__PURE__ */ new Set());
    setTargetBucket(0);
    setSplitLineId(null);
    setError(null);
  }
  const hiddenCount = draft.lines.filter((l) => l.Hidden).length;
  const showContractSwitch = hasTransmittalContractSwitch(project);
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    error && /* @__PURE__ */ jsx("div", { className: "banner banner-error", children: error }),
    /* @__PURE__ */ jsxs("div", { className: "stack budget-maker-page", children: [
      savedAt && /* @__PURE__ */ jsx("div", { className: "row-gap wrap budget-maker-page-header", children: /* @__PURE__ */ jsxs("span", { className: "muted small", children: [
        "Saved ",
        savedAt
      ] }) }),
      /* @__PURE__ */ jsxs(
        "section",
        {
          className: `card stack budget-tools-card${pdfDragOver ? " budget-lines-section-dragover" : ""}`,
          onDragEnter: onPdfDragEnter,
          onDragOver: onPdfDragOver,
          onDragLeave: onPdfDragLeave,
          onDrop: onPdfDrop,
          children: [
            /* @__PURE__ */ jsxs("div", { className: "budget-tools-row budget-tools-row--primary", children: [
              /* @__PURE__ */ jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: saving, onClick: () => void handleSave(), children: saving ? "Saving\u2026" : "Save" }),
              /* @__PURE__ */ jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setShowBuckets(true), children: "Buckets\u2026" }),
              /* @__PURE__ */ jsx("span", { className: "budget-tools-spacer", "aria-hidden": "true" }),
              manpowerPushControl()
            ] }),
            /* @__PURE__ */ jsxs("div", { className: "budget-tools-row", children: [
              /* @__PURE__ */ jsxs("div", { className: "budget-import-menu", ref: importMenuRef, children: [
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    className: "btn btn-secondary btn-sm budget-toolbar-btn",
                    disabled: importing !== null,
                    "aria-haspopup": "menu",
                    "aria-expanded": importMenuOpen,
                    title: "Import a Job Cost Summary PDF or an Initial PM Budget Excel file",
                    onClick: () => setImportMenuOpen((open) => !open),
                    children: [
                      /* @__PURE__ */ jsx(BudgetIconImport, {}),
                      importing === "pdf" ? "Scanning\u2026" : importing === "excel" ? "Importing\u2026" : "Import",
                      /* @__PURE__ */ jsx("svg", { className: "budget-import-chevron", viewBox: "0 0 12 12", "aria-hidden": "true", children: /* @__PURE__ */ jsx(
                        "path",
                        {
                          d: "M2.5 4.5 6 8l3.5-3.5",
                          fill: "none",
                          stroke: "currentColor",
                          strokeWidth: "1.5",
                          strokeLinecap: "round",
                          strokeLinejoin: "round"
                        }
                      ) })
                    ]
                  }
                ),
                importMenuOpen && /* @__PURE__ */ jsxs("div", { className: "budget-import-menu-panel", role: "menu", "aria-label": "Import budget", children: [
                  /* @__PURE__ */ jsxs("button", { type: "button", role: "menuitem", onClick: () => openImportPicker("pdf"), children: [
                    /* @__PURE__ */ jsx(BudgetIconPdf, {}),
                    "PDF",
                    /* @__PURE__ */ jsx("span", { className: "budget-import-menu-hint", children: "Job Cost Summary" })
                  ] }),
                  /* @__PURE__ */ jsxs("button", { type: "button", role: "menuitem", onClick: () => openImportPicker("excel"), children: [
                    /* @__PURE__ */ jsx(BudgetIconExcel, {}),
                    "Excel",
                    /* @__PURE__ */ jsx("span", { className: "budget-import-menu-hint", children: "PM budget sheet" })
                  ] })
                ] }),
                /* @__PURE__ */ jsx(
                  "input",
                  {
                    ref: pdfRef,
                    type: "file",
                    accept: ".pdf,application/pdf",
                    className: "sr-only",
                    tabIndex: -1,
                    disabled: importing !== null,
                    onClick: (e) => {
                      e.currentTarget.value = "";
                    },
                    onChange: (e) => void onPdfFile(e.target.files?.[0] ?? null)
                  }
                ),
                /* @__PURE__ */ jsx(
                  "input",
                  {
                    ref: excelRef,
                    type: "file",
                    accept: ".xlsx,.xlsm,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    className: "sr-only",
                    tabIndex: -1,
                    disabled: importing !== null,
                    onClick: (e) => {
                      e.currentTarget.value = "";
                    },
                    onChange: (e) => void onExcelFile(e.target.files?.[0] ?? null)
                  }
                )
              ] }),
              /* @__PURE__ */ jsx("span", { className: "budget-tools-divider", "aria-hidden": "true" }),
              /* @__PURE__ */ jsxs("div", { className: "budget-attached-cluster", role: "group", "aria-label": "Export", children: [
                /* @__PURE__ */ jsx("span", { className: "budget-attached-cluster-label", children: "Export" }),
                /* @__PURE__ */ jsxs("button", { type: "button", className: "budget-attached-cluster-btn", onClick: exportExcel, children: [
                  /* @__PURE__ */ jsx(BudgetIconExcel, {}),
                  "Excel"
                ] }),
                /* @__PURE__ */ jsxs("button", { type: "button", className: "budget-attached-cluster-btn", onClick: () => void exportPdf(), children: [
                  /* @__PURE__ */ jsx(BudgetIconPdf, {}),
                  "Budget PDF"
                ] }),
                /* @__PURE__ */ jsxs("button", { type: "button", className: "budget-attached-cluster-btn", onClick: () => void exportHoursPdf(), children: [
                  /* @__PURE__ */ jsx(BudgetIconPdf, {}),
                  "Hours PDF"
                ] })
              ] }),
              /* @__PURE__ */ jsxs(
                "button",
                {
                  type: "button",
                  className: `budget-toggle-chip${draft.combine_cost_codes_on_export !== false ? " budget-toggle-chip--on" : ""}`,
                  "aria-pressed": draft.combine_cost_codes_on_export !== false,
                  onClick: () => patch({ combine_cost_codes_on_export: draft.combine_cost_codes_on_export === false }),
                  children: [
                    /* @__PURE__ */ jsx("span", { className: "budget-toggle-chip-dot", "aria-hidden": "true" }),
                    "Combine same codes"
                  ]
                }
              ),
              /* @__PURE__ */ jsxs(
                "button",
                {
                  type: "button",
                  className: `budget-toggle-chip${draft.hide_zero_amounts ? " budget-toggle-chip--on" : ""}`,
                  "aria-pressed": draft.hide_zero_amounts,
                  onClick: () => patch({ hide_zero_amounts: !draft.hide_zero_amounts }),
                  children: [
                    /* @__PURE__ */ jsx("span", { className: "budget-toggle-chip-dot", "aria-hidden": "true" }),
                    "Hide $0 rows"
                  ]
                }
              ),
              hiddenCount > 0 && /* @__PURE__ */ jsxs(
                "button",
                {
                  type: "button",
                  className: "btn btn-ghost btn-sm",
                  onClick: () => patch({ lines: draft.lines.map((l) => ({ ...l, Hidden: false })) }),
                  children: [
                    "Unhide all (",
                    hiddenCount,
                    ")"
                  ]
                }
              )
            ] }),
            /* @__PURE__ */ jsxs("p", { className: "budget-save-as-line", children: [
              "Will save as: ",
              /* @__PURE__ */ jsx("code", { children: budgetPdfName }),
              " \xB7 ",
              /* @__PURE__ */ jsx("code", { children: budgetHoursPdfName })
            ] })
          ]
        }
      ),
      /* @__PURE__ */ jsxs("section", { className: "card stack", children: [
        showContractSwitch && /* @__PURE__ */ jsxs(Fragment, { children: [
          /* @__PURE__ */ jsx(
            TradeContractTabs,
            {
              project,
              value: draft.contract,
              onChange: onContractChange,
              showJobLabel: true
            }
          ),
          /* @__PURE__ */ jsx("p", { className: "muted small", children: "Each contract has its own budget lines and buckets. Switch tabs to edit paint vs wallcovering separately; save keeps all contracts." })
        ] }),
        /* @__PURE__ */ jsxs("div", { className: "row-gap wrap budget-summary-inputs", children: [
          /* @__PURE__ */ jsxs("label", { className: "budget-inline-label", children: [
            isAdmin ? "Default template" : "Template",
            /* @__PURE__ */ jsxs(
              "select",
              {
                value: resolveDefaultTemplateName(lib),
                disabled: !templateNames.length,
                onChange: (e) => void handleDefaultTemplateChange(e.target.value),
                children: [
                  /* @__PURE__ */ jsx("option", { value: "", children: templateNames.length ? "\u2014 Select \u2014" : "No saved templates" }),
                  templateNames.map((name) => /* @__PURE__ */ jsx("option", { value: name, children: name }, name))
                ]
              }
            )
          ] }),
          /* @__PURE__ */ jsx("span", { className: "muted small budget-scan-status", children: lineSourceLabel() })
        ] }),
        /* @__PURE__ */ jsx("div", { className: "budget-metrics-bar", children: [
          ["Budget", fmtMoney(metrics.budgetTotal), ""],
          ["Grand total", metrics.userGrandTotal != null ? fmtMoney(metrics.userGrandTotal) : "\u2014", ""],
          ["Profit & OH", profit != null ? fmtMoney(profit) : "\u2014", "ok"],
          ["Profit %", profit != null && metrics.userGrandTotal ? formatPct(profit, metrics.userGrandTotal) : "\u2014", "ok"],
          ["Hours", metrics.totalHours ? String(Math.trunc(metrics.totalHours)) : "\u2014", ""],
          ["Unassigned", fmtMoney(metrics.unassignedTotal), "warn"]
        ].map(([label, value, tone]) => /* @__PURE__ */ jsxs("div", { className: `budget-metric ${tone}`, children: [
          /* @__PURE__ */ jsx("span", { className: "muted small", children: label }),
          /* @__PURE__ */ jsx("strong", { children: value })
        ] }, String(label))) })
      ] }),
      /* @__PURE__ */ jsxs(
        "section",
        {
          className: `card stack budget-lines-section${pdfDragOver ? " budget-lines-section-dragover" : ""}`,
          onDragEnter: onPdfDragEnter,
          onDragOver: onPdfDragOver,
          onDragLeave: onPdfDragLeave,
          onDrop: onPdfDrop,
          children: [
            /* @__PURE__ */ jsxs("div", { className: "budget-line-toolbar", children: [
              /* @__PURE__ */ jsxs("div", { className: "budget-toolbar-group", children: [
                /* @__PURE__ */ jsxs("button", { type: "button", className: "btn btn-success btn-sm budget-toolbar-btn", onClick: addLine, children: [
                  /* @__PURE__ */ jsx(BudgetIconAdd, {}),
                  "Add"
                ] }),
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    className: "btn btn-secondary btn-sm budget-toolbar-btn",
                    onClick: duplicateSelectedLines,
                    disabled: selectedLineIds.size === 0,
                    children: [
                      /* @__PURE__ */ jsx(BudgetIconDuplicate, {}),
                      "Dupe"
                    ]
                  }
                )
              ] }),
              /* @__PURE__ */ jsx("span", { className: "budget-toolbar-divider", "aria-hidden": "true" }),
              /* @__PURE__ */ jsxs("div", { className: "budget-toolbar-group", children: [
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    className: "btn btn-secondary btn-sm budget-toolbar-btn",
                    onClick: selectAllVisibleLines,
                    children: [
                      /* @__PURE__ */ jsx(BudgetIconSelectAll, {}),
                      visibleLines.length > 0 && visibleLines.every((l) => selectedLineIds.has(l.id)) ? "Clear all" : "Select all"
                    ]
                  }
                ),
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    className: "btn btn-secondary btn-sm budget-toolbar-btn",
                    onClick: hideSelected,
                    disabled: selectedLineIds.size === 0,
                    children: [
                      /* @__PURE__ */ jsx(BudgetIconHide, {}),
                      "Hide"
                    ]
                  }
                ),
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    className: "btn btn-secondary btn-sm budget-toolbar-btn budget-toolbar-btn--danger",
                    onClick: removeSelectedLines,
                    disabled: selectedLineIds.size === 0,
                    children: [
                      /* @__PURE__ */ jsx(BudgetIconRemove, {}),
                      "Delete"
                    ]
                  }
                )
              ] }),
              /* @__PURE__ */ jsx("span", { className: "budget-toolbar-divider", "aria-hidden": "true" }),
              /* @__PURE__ */ jsxs("div", { className: "budget-attached-cluster", role: "group", "aria-label": "Bucket actions", children: [
                /* @__PURE__ */ jsx("span", { className: "budget-attached-cluster-label", children: "Bucket" }),
                /* @__PURE__ */ jsx(
                  "select",
                  {
                    className: "budget-bucket-cluster-select",
                    "aria-label": "Target bucket",
                    value: String(targetBucket),
                    onChange: (e) => setTargetBucket(parseInt(e.target.value, 10)),
                    disabled: !draft.buckets.length,
                    children: draft.buckets.map((b, i) => /* @__PURE__ */ jsx("option", { value: String(i), children: bucketLabel(b, i, lib, { showIndex: false, showTemplate: false }) }, i))
                  }
                ),
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    className: "budget-attached-cluster-btn budget-attached-cluster-btn--push",
                    onClick: pushSelected,
                    disabled: selectedLineIds.size === 0,
                    children: [
                      /* @__PURE__ */ jsx(BudgetIconPush, {}),
                      "Push"
                    ]
                  }
                ),
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    className: "budget-attached-cluster-btn",
                    onClick: clearSelectedBuckets,
                    disabled: selectedLineIds.size === 0,
                    title: "Clear bucket assignment",
                    children: [
                      /* @__PURE__ */ jsx(BudgetIconClear, {}),
                      "Clear"
                    ]
                  }
                ),
                /* @__PURE__ */ jsxs(
                  "button",
                  {
                    type: "button",
                    className: "budget-attached-cluster-btn",
                    onClick: openSplitDialog,
                    disabled: selectedLineIds.size !== 1 || !draft.buckets.length,
                    title: "Split one line across buckets",
                    children: [
                      /* @__PURE__ */ jsx(BudgetIconSplit, {}),
                      "Split"
                    ]
                  }
                )
              ] }),
              /* @__PURE__ */ jsxs(
                "button",
                {
                  type: "button",
                  className: "btn btn-secondary btn-sm budget-toolbar-btn",
                  onClick: () => void runAutoPush(),
                  title: "Auto-assign lines to buckets using rules",
                  children: [
                    /* @__PURE__ */ jsx(BudgetIconAutoPush, {}),
                    "Auto-push"
                  ]
                }
              ),
              selectedLineIds.size > 0 && /* @__PURE__ */ jsxs("span", { className: "budget-selection-chip", children: [
                selectedLineIds.size,
                " selected",
                /* @__PURE__ */ jsx(
                  "button",
                  {
                    type: "button",
                    className: "budget-selection-chip-clear",
                    onClick: () => setSelectedLineIds(/* @__PURE__ */ new Set()),
                    children: "clear"
                  }
                )
              ] })
            ] }),
            !draft.lines.length && /* @__PURE__ */ jsxs("p", { className: "muted budget-drop-hint", children: [
              "Drag and drop a Job Cost Summary PDF or an Initial PM Budget Excel file here, use",
              " ",
              /* @__PURE__ */ jsx("strong", { children: "Import" }),
              ", or click ",
              /* @__PURE__ */ jsx("strong", { children: "Add" }),
              " to enter job cost items by hand."
            ] }),
            draft.lines.length > 0 && /* @__PURE__ */ jsx("div", { className: "table-wrap budget-lines-table", children: /* @__PURE__ */ jsxs("table", { children: [
              /* @__PURE__ */ jsxs("colgroup", { children: [
                /* @__PURE__ */ jsx("col", { className: "budget-col-check" }),
                /* @__PURE__ */ jsx("col", { className: "budget-col-bucket" }),
                /* @__PURE__ */ jsx("col", { className: "budget-col-code" }),
                /* @__PURE__ */ jsx("col", { className: "budget-col-desc" }),
                /* @__PURE__ */ jsx("col", { className: "budget-col-amount" }),
                /* @__PURE__ */ jsx("col", { className: "budget-col-hours" })
              ] }),
              /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
                /* @__PURE__ */ jsx("th", {}),
                BUDGET_LINE_TABLE_COLS.map((c) => /* @__PURE__ */ jsx("th", { children: BUDGET_LINE_TABLE_LABELS[c] ?? c }, c))
              ] }) }),
              /* @__PURE__ */ jsx("tbody", { children: visibleLines.map((line) => /* @__PURE__ */ jsxs("tr", { className: line.Bucket ? "assigned" : "", children: [
                /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(
                  "input",
                  {
                    type: "checkbox",
                    checked: selectedLineIds.has(line.id),
                    onChange: (e) => {
                      const next = new Set(selectedLineIds);
                      if (e.target.checked) next.add(line.id);
                      else next.delete(line.id);
                      setSelectedLineIds(next);
                    }
                  }
                ) }),
                /* @__PURE__ */ jsx("td", { children: bucketDisplay(line.Bucket, draft.buckets, lib, { showTemplate: false, showIndex: false }) }),
                /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(
                  "input",
                  {
                    className: "budget-cell-input budget-cell-code",
                    value: line["PDF Code"],
                    onChange: (e) => patchLine(line.id, { "PDF Code": e.target.value }),
                    placeholder: "Code"
                  }
                ) }),
                /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(
                  "input",
                  {
                    className: "budget-cell-input budget-cell-desc",
                    value: line.Description,
                    onChange: (e) => patchLine(line.id, { Description: e.target.value }),
                    placeholder: "Description"
                  }
                ) }),
                /* @__PURE__ */ jsx("td", { className: "num", children: /* @__PURE__ */ jsx(
                  "input",
                  {
                    className: "budget-cell-input budget-cell-num",
                    value: line.Amount ?? "",
                    onChange: (e) => patchLine(line.id, { Amount: parseBudgetNumber(e.target.value) }),
                    placeholder: "0"
                  }
                ) }),
                /* @__PURE__ */ jsx("td", { className: "num", children: /* @__PURE__ */ jsx(
                  "input",
                  {
                    className: "budget-cell-input budget-cell-num",
                    value: line["Man Hours"] ?? "",
                    onChange: (e) => patchLine(line.id, { "Man Hours": parseBudgetNumber(e.target.value) }),
                    placeholder: "0"
                  }
                ) })
              ] }, line.id)) })
            ] }) })
          ]
        }
      ),
      /* @__PURE__ */ jsxs("section", { className: "card stack", children: [
        /* @__PURE__ */ jsx("h3", { children: "Bucket totals" }),
        /* @__PURE__ */ jsx("div", { className: "table-wrap", children: /* @__PURE__ */ jsxs("table", { children: [
          /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
            /* @__PURE__ */ jsxs("th", { className: "budget-hours-pdf-check", title: "Include on Hours PDF export", children: [
              /* @__PURE__ */ jsx("span", { className: "sr-only", children: "Hours PDF" }),
              /* @__PURE__ */ jsx(BudgetIconEyeOff, {})
            ] }),
            /* @__PURE__ */ jsx("th", { children: "Cost Code" }),
            /* @__PURE__ */ jsx("th", { children: "Class" }),
            /* @__PURE__ */ jsx("th", { children: "GL" }),
            /* @__PURE__ */ jsx("th", { children: "Hours" }),
            /* @__PURE__ */ jsx("th", { children: "Amount" }),
            /* @__PURE__ */ jsx("th", { children: "%" }),
            /* @__PURE__ */ jsx("th", { children: "Notes" })
          ] }) }),
          /* @__PURE__ */ jsx("tbody", { children: summaryRows.map((r) => /* @__PURE__ */ jsxs(
            "tr",
            {
              className: draft.buckets[r.bucketIdx]?.hide_from_hours_pdf ? "budget-hours-pdf-hidden" : void 0,
              children: [
                /* @__PURE__ */ jsx("td", { className: "budget-hours-pdf-check", children: /* @__PURE__ */ jsx(
                  "input",
                  {
                    type: "checkbox",
                    checked: !draft.buckets[r.bucketIdx]?.hide_from_hours_pdf,
                    title: "Include on Hours PDF",
                    "aria-label": `Include ${r.costCode || r.workItem} on Hours PDF`,
                    onChange: (e) => {
                      const buckets = draft.buckets.map(
                        (b, i) => i === r.bucketIdx ? {
                          ...b,
                          hide_from_hours_pdf: e.target.checked ? void 0 : true
                        } : b
                      );
                      patch({ buckets });
                    }
                  }
                ) }),
                /* @__PURE__ */ jsx("td", { children: r.costCode }),
                /* @__PURE__ */ jsx("td", { children: r.costClass }),
                /* @__PURE__ */ jsx("td", { children: r.glAcct }),
                /* @__PURE__ */ jsx("td", { className: "num", children: r.hours }),
                /* @__PURE__ */ jsxs("td", { className: "num", children: [
                  "$",
                  r.amount.toFixed(2)
                ] }),
                /* @__PURE__ */ jsx("td", { children: r.pct }),
                /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(
                  "input",
                  {
                    className: "budget-notes-input",
                    value: draft.buckets[r.bucketIdx]?.notes ?? "",
                    onChange: (e) => {
                      const buckets = draft.buckets.map(
                        (b, i) => i === r.bucketIdx ? { ...b, notes: e.target.value } : b
                      );
                      patch({ buckets });
                    }
                  }
                ) })
              ]
            },
            r.bucketIdx
          )) })
        ] }) })
      ] })
    ] }),
    showBuckets && user && /* @__PURE__ */ jsx(
      BudgetBucketsModal,
      {
        userId: user.id,
        library: lib,
        draft,
        canEditCatalog: isAdmin,
        onClose: () => setShowBuckets(false),
        onChange: patch,
        onLibraryChange: setLibrary
      }
    ),
    splitLine && /* @__PURE__ */ jsx(
      BudgetSplitLineModal,
      {
        line: splitLine,
        buckets: draft.buckets,
        library: lib,
        onClose: () => setSplitLineId(null),
        onSplit: applySplit
      }
    )
  ] });
}
export {
  BudgetPage
};
