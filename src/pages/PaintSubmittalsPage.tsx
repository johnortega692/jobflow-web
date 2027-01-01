import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { HelpButton } from "../components/help/HelpButton";
import { HelpFrame } from "../components/help/HelpFrame";
import { StartRevisionFromHistoryModal } from "../components/submittals/StartRevisionFromHistoryModal";
import { applySubmittalEdit } from "../lib/submittalDraftGuard";
import { AtticStockOrderModal } from "../components/paint/AtticStockOrderModal";
import { EmailVendorModal } from "../components/paint/EmailVendorModal";
import { PaintOrderSamplesModal } from "../components/paint/PaintOrderSamplesModal";
import { ImportBrushoutPrepModal } from "../components/paint/ImportBrushoutPrepModal";
import { PaintAddMenu } from "../components/paint/PaintAddMenu";
import { PaintBulkAddModal } from "../components/paint/PaintBulkAddModal";
import { PaintSubmittalMetaPanel } from "../components/paint/PaintSubmittalMetaPanel";
import { PaintItemRow } from "../components/paint/PaintItemRow";
import { SubmittalHistoryModal } from "../components/paint/SubmittalHistoryModal";
import { PaintImageImport } from "../components/PaintImageImport";
import { PaintPackageLinkStatus } from "../components/sds/PaintPackageLinkList";
import { useAuth } from "../contexts/AuthContext";
import { useLetterhead } from "../contexts/LetterheadContext";
import {
  loadFieldToolsPaintCatalog,
  loadPaintColors,
  loadPaintProducts,
  loadPaintSheens,
  omitCatalogPrimerItems,
  paintItemPrimerView,
  type PaintColorsDb,
  type PaintProduct,
} from "../lib/paintCatalog";
import {
  dropPaintPlaceholders,
  paintColorColumnCh,
  paintItemsReadiness,
  paintRowAutoLabel,
} from "../lib/paintItemLabels";
import { paintRevisionChangeLabel } from "../lib/paintBrushouts";
import { syncApprovedBrushoutPrimers } from "../lib/approvedBrushouts";
import {
  discardPaintScheduleDraft,
  listCompletedPaintScheduleImports,
  loadOpenPaintScheduleDraft,
  setPendingPaintScheduleFile,
  type PaintScheduleImportRecord,
} from "../lib/paintScheduleImport";
import { icbiProjectManager, icbiSuperEmail, icbiSuperintendent, jobArchitectAddressOneLine, jobFullAddressOneLine, projectPrintInfo } from "../lib/jobInfo";
import { downloadPaintSubmittal } from "../lib/paintSubmittalPrint";
import {
  applyPaintPackageChoices,
  paintPackageGaps,
  paintPackageImportSummary,
  paintSchedulePackageWarning,
  suggestPaintPackageTargets,
} from "../lib/paintPackageLink";
import { paintPackageGroupsForItem, paintPackageGroupsFromSchedule } from "../lib/paintSystemSchedule";
import { sortSdsSectionsBySpec } from "../lib/sdsSectionModel";
import { formatSubmittalNumberDisplay } from "../lib/printCore";
import { paintSubmittalFilename } from "../lib/pdfFilenames";
import { applyApprovedPaintVendor, patchPaintTrackerSubmittalOrdered, paintVendorSnapshot, reloadProject, removePaintSpecialOrderFromTracker, resolvePaintTracker, updatePaintTrackerFromSpecialOrders } from "../lib/fieldTrackerProject";
import { paintVendorLabelFromOrder } from "../lib/paintTrackerSync";
import {
  addSubmittalToHistory,
  createNewSubmittalPackageDraft,
  previousIssuedHistoryEntryForRevision,
  removeSubmittalFromHistory,
} from "../lib/submittalHistory";
import { issueSubmittalDraft, startNextRevision, submittalDraftIsLocked } from "../lib/submittalPackageActions";
import { stampPaintItemTopcoat } from "../lib/paintItemCoats";
import { stampPaintPacketTracking } from "../lib/paintPacketTracking";
import { trackingLink } from "../lib/trackingLink";
import { recordPdfLogRow } from "../lib/submittalLogService";
import { parseSpecSectionForLog } from "../lib/submittalLogHelpers";
import {
  addPaintItemToTransmittal,
  addPaintSubmittalToTransmittal,
  paintItemTransmittalDescription,
} from "../lib/transmittalHelpers";
import { loadTransmittalContentAutoOn } from "../lib/transmittalCategories";
import type { SubmittalLogRow } from "../types/submittalLog";
import { listOpenBrushoutPreps, loadPaintUserSettings } from "../lib/paintUserSettings";
import { useProjectTradeData } from "../lib/useProjectTradeData";
import { useTradeDraftDirty } from "../lib/useTradeDraftDirty";
import { useUnsavedNavigationGuard } from "../contexts/UnsavedNavigationContext";
import type { ProjectForm } from "../types/database";
import {
  applyPaintDraftAutoLabels,
  defaultPaintSubmittal,
  emptyPaintItem,
  normalizePaintSubmittal,
  normalizeSdsPacket,
  normalizeTransmittal,
  paintAnySpecShowFloor,
  paintDualSpecEnabled,
  paintItemSpecIndex,
  paintItemSpecSection,
  paintSpecAssignment,
  paintSpecAutoLabel,
  paintSpecSectionShortLabel,
  paintSpecSectionsOf,
  paintSpecShowFloor,
  paintSubjectForType,
  setPaintSpecAutoLabel,
  setPaintSpecShowFloor,
  withPaintSpecSections,
  type BrushoutPrepLink,
  type PaintItem,
  type PaintSubmittalData,
  type SdsPacketData,
  type SubmittalHistoryEntry,
  type TradeSubmittalType,
  type TransmittalData,
} from "../types/tradeDocuments";

type Ctx = { project: ProjectForm; projectId: string; setProject: (p: ProjectForm) => void };

function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  const [row] = next.splice(from, 1);
  next.splice(to, 0, row!);
  return next;
}

export function PaintSubmittalsPage() {
  const { user } = useAuth();
  const { branding, profile } = useLetterhead();
  const { project, projectId, setProject } = useOutletContext<Ctx>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { tradeData, saving, error, setError, save, loading } = useProjectTradeData(projectId);
  const [draft, setDraft] = useState<PaintSubmittalData>(defaultPaintSubmittal());
  const [history, setHistory] = useState<SubmittalHistoryEntry[]>([]);
  const [products, setProducts] = useState<PaintProduct[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<PaintProduct[]>([]);
  const [sheens, setSheens] = useState<string[]>([]);
  const [colors, setColors] = useState<PaintColorsDb | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkSpecIndex, setBulkSpecIndex] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [startRevisionOpen, setStartRevisionOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [atticOpen, setAtticOpen] = useState(false);
  const [emailDraft, setEmailDraft] = useState<PaintSubmittalData | null>(null);
  const [prepOpen, setPrepOpen] = useState(false);
  const [toolbarMenu, setToolbarMenu] = useState<"new" | "order" | null>(null);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [trackingDraft, setTrackingDraft] = useState("");
  const [itemsMenu, setItemsMenu] = useState<"more" | null>(null);
  const [focusNewOnly, setFocusNewOnly] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const itemsActionsRef = useRef<HTMLDivElement>(null);
  const trackingSkipCommitRef = useRef(false);
  const [status, setStatus] = useState<string | null>(null);
  const [importDraft, setImportDraft] = useState<PaintScheduleImportRecord | null>(null);
  const [completedImports, setCompletedImports] = useState<PaintScheduleImportRecord[]>([]);
  const [importStoreError, setImportStoreError] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [trackerBusy, setTrackerBusy] = useState(false);
  const [transmittalBusy, setTransmittalBusy] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [dragOverScope, setDragOverScope] = useState<number | null>(null);
  const [clearItemsConfirm, setClearItemsConfirm] = useState(false);
  const [userSettings, setUserSettings] = useState<Awaited<ReturnType<typeof loadPaintUserSettings>> | null>(
    null,
  );

  const dirtyState = useMemo(() => ({ draft, history }), [draft, history]);
  const { isDirty, syncBaseline, readBaseline } = useTradeDraftDirty(dirtyState, !loading);

  const persist = useCallback(
    async (
      nextDraft: PaintSubmittalData,
      nextHistory = history,
      nextPacket?: SdsPacketData,
      nextTransmittal?: TransmittalData,
    ) => {
      const previousItems = normalizePaintSubmittal(tradeData.paint_submittal).items;
      const snapshot = await paintVendorSnapshot(projectId);
      const paint_vendor = snapshot?.paint_vendor ?? nextDraft.paint_vendor;
      const ok = await save({
        ...tradeData,
        ...(snapshot ? { paint_tracker: snapshot.paint_tracker } : {}),
        paint_submittal: { ...nextDraft, paint_vendor },
        paint_submittal_history: stampPaintPacketTracking(nextHistory, nextDraft),
        ...(nextPacket ? { sds_packet: nextPacket } : {}),
        ...(nextTransmittal ? { transmittal: nextTransmittal } : {}),
      });
      if (ok) {
        const nextSubmittal = { ...nextDraft, paint_vendor };
        const stampedHistory = stampPaintPacketTracking(nextHistory, nextDraft);
        setDraft(nextSubmittal);
        setHistory(stampedHistory);
        syncBaseline({ draft: nextSubmittal, history: stampedHistory });
        setError(null);
        try {
          await syncApprovedBrushoutPrimers({
            projectId,
            previous: previousItems,
            next: nextDraft.items,
            products: catalogProducts,
          });
        } catch {
          /* Paint saved. The next save retries the brush-out primer update. */
        }
        const updated = await reloadProject(projectId);
        if (updated) setProject(updated);
      }
      return ok;
    },
    [history, tradeData, save, setError, syncBaseline, projectId, setProject, catalogProducts],
  );

  const onDiscardUnsaved = useCallback(() => {
    const baseline = readBaseline();
    if (!baseline) return;
    setDraft(baseline.draft);
    setHistory(baseline.history);
  }, [readBaseline]);

  useUnsavedNavigationGuard({
    sectionLabel: "Paint submittals",
    isDirty:
      isDirty ||
      Boolean(trackingOpen && trackingDraft.trim() && trackingDraft.trim() !== (draft.packet_tracking?.trim() ?? "")),
    onSave: () => persist(draftWithPendingTracking(), history),
    onDiscard: onDiscardUnsaved,
  });

  useEffect(() => {
    if (!loading) {
      const vendor = resolvePaintTracker(tradeData).paintVendor;
      const d = { ...normalizePaintSubmittal(tradeData.paint_submittal), paint_vendor: vendor };
      const h = tradeData.paint_submittal_history ?? [];
      setDraft(d);
      setHistory(h);
      syncBaseline({ draft: d, history: h });
    }
  }, [loading, tradeData, syncBaseline]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [open, completed] = await Promise.all([
        loadOpenPaintScheduleDraft(projectId),
        listCompletedPaintScheduleImports(projectId),
      ]);
      if (cancelled) return;
      if (open.error || completed.error) {
        setImportStoreError(open.error?.message ?? completed.error?.message ?? null);
        setImportDraft(null);
        setCompletedImports([]);
        return;
      }
      setImportStoreError(null);
      setImportDraft(open.draft);
      setCompletedImports(completed.rows);
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    const show = searchParams.get("show");
    if (!show || loading) return;
    const ids = show.split(",").map((id) => id.trim()).filter(Boolean);
    const first = ids
      .map((id) => document.querySelector(`[data-paint-item-id="${CSS.escape(id)}"]`))
      .find((node) => node instanceof HTMLElement);
    if (first instanceof HTMLElement) {
      first.scrollIntoView({ block: "center" });
      first.classList.add("paint-item-row--shown");
    }
  }, [draft.items, loading, searchParams]);

  useEffect(() => {
    if (!toolbarMenu) return;
    function onPointer(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const menus = toolbarRef.current?.querySelectorAll(".paint-toolbar-menu");
      if (!menus) return;
      for (const menu of menus) {
        if (menu.contains(target)) return;
      }
      setToolbarMenu(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setToolbarMenu(null);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [toolbarMenu]);

  useEffect(() => {
    if (!itemsMenu) return;
    function onPointer(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const anchors = itemsActionsRef.current?.querySelectorAll(".paint-items-menu-anchor");
      if (!anchors) return;
      for (const anchor of anchors) {
        if (anchor.contains(target)) return;
      }
      setItemsMenu(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setItemsMenu(null);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [itemsMenu]);

  useEffect(() => {
    let cancelled = false;
    const loadCatalog = async () => {
      try {
        const uid = user?.id ?? null;
        await loadFieldToolsPaintCatalog(true);
        const [visible, all, s, c] = await Promise.all([
          loadPaintProducts(uid),
          loadPaintProducts(uid, { includeHidden: true }),
          loadPaintSheens(uid),
          loadPaintColors(),
        ]);
        if (!cancelled) {
          setProducts(visible);
          setCatalogProducts(all);
          setSheens(s);
          setColors(c);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load paint catalogs");
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    };
    void loadCatalog();
    const onFocus = () => {
      void loadCatalog();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, [setError, user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    void loadPaintUserSettings(user.id).then(setUserSettings);
  }, [user?.id]);

  const openPreps = useMemo(
    () => listOpenBrushoutPreps(userSettings?.brushout_preps ?? []),
    [userSettings?.brushout_preps],
  );
  const showPreviousColor = draft.submittal_type === "substitution";
  const draftLocked = submittalDraftIsLocked(draft);
  const packetNumber = draft.packet_tracking?.trim() ?? "";
  const packetShipment = trackingLink(packetNumber);

  function openPacketTracking() {
    setTrackingDraft(packetNumber);
    setTrackingOpen(true);
  }

  function draftWithPendingTracking(): PaintSubmittalData {
    if (!trackingOpen) return draft;
    const next = trackingDraft.trim();
    if (!next || next === (draft.packet_tracking ?? "")) return draft;
    return { ...draft, packet_tracking: next };
  }

  function commitPacketTracking(raw: string) {
    const next = raw.trim();
    setTrackingOpen(false);
    if (!next) return;
    const saved = normalizePaintSubmittal(tradeData.paint_submittal).packet_tracking ?? "";
    if (next === (draft.packet_tracking ?? "") && next === saved) return;
    const nextDraft = { ...draft, packet_tracking: next };
    setDraft(nextDraft);
    if (next === saved) return;
    void persist(nextDraft, history).then((ok) => {
      if (ok) setStatus("Tracking saved.");
    });
  }

  function cancelPacketTracking() {
    trackingSkipCommitRef.current = true;
    setTrackingOpen(false);
  }

  function clearPacketTracking() {
    setTrackingOpen(false);
    setTrackingDraft("");
    const saved = normalizePaintSubmittal(tradeData.paint_submittal).packet_tracking ?? "";
    const nextDraft = { ...draft, packet_tracking: undefined };
    setDraft(nextDraft);
    if (!saved) return;
    void persist(nextDraft, history);
  }
  const previouslyOrderedItems = useMemo(() => {
    if (draft.revision_number < 1) return [];
    const entry = previousIssuedHistoryEntryForRevision(
      history,
      draft.submittal_number,
      draft.revision_number,
    );
    return (entry?.items as PaintItem[] | undefined) ?? [];
  }, [draft.revision_number, draft.submittal_number, history]);
  const showRevisionChange =
    !showPreviousColor && previouslyOrderedItems.some((item) => item.color.trim() || item.label.trim());
  const newItemCount = useMemo(() => {
    if (!showRevisionChange) return 0;
    return draft.items.filter((item) => paintRevisionChangeLabel(item, previouslyOrderedItems) === "NEW").length;
  }, [draft.items, previouslyOrderedItems, showRevisionChange]);
  const autoLabel = draft.auto_label !== false;
  const specSections = paintSpecSectionsOf(draft);
  const secondaryOn = paintDualSpecEnabled(draft);
  const itemsReadiness = useMemo(
    () => paintItemsReadiness(omitCatalogPrimerItems(draft.items, catalogProducts)),
    [draft.items, catalogProducts],
  );
  const primerStatus = useMemo(() => {
    const missing = draft.items.filter((item) => paintItemPrimerView(item, catalogProducts).missing).length;
    if (missing === 0) return { tone: "ok" as const, text: "Every item has a primer" };
    return {
      tone: "bad" as const,
      text: `${missing} ${missing === 1 ? "item" : "items"} missing a primer`,
    };
  }, [draft.items, catalogProducts]);
  const productPacket = useMemo(() => normalizeSdsPacket(tradeData.sds_packet), [tradeData.sds_packet]);
  const paintLinkGaps = useMemo(() => {
    const groups = paintPackageGroupsFromSchedule(
      draft.items,
      (item) => paintItemSpecSection(item, draft),
      catalogProducts,
    );
    return paintPackageGaps(groups, productPacket.sections, productPacket.product_links);
  }, [draft, productPacket.sections, catalogProducts]);
  const itemsStatus = useMemo(() => {
    const packageNumber = formatSubmittalNumberDisplay(productPacket.submittal_number);
    const missingFromPackage = paintLinkGaps.scheduleOnly.length;
    if (itemsReadiness.missingColor > 0) {
      const n = itemsReadiness.missingColor;
      return { tone: "warn" as const, text: `${n} missing color${n === 1 ? "" : "s"}` };
    }
    if (missingFromPackage > 0) {
      return {
        tone: "warn" as const,
        text: `${missingFromPackage} not in Packet #${packageNumber}`,
        title: paintLinkGaps.scheduleOnly.join(", "),
      };
    }
    return { tone: "ok" as const, text: `Complete · all in Packet #${packageNumber}` };
  }, [itemsReadiness.missingColor, paintLinkGaps.scheduleOnly, productPacket.submittal_number]);

  const indexedBySpec = useMemo(() => {
    const count = Math.max(1, specSections.length);
    return Array.from({ length: count }, (_, specIndex) =>
      draft.items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => !secondaryOn || paintItemSpecIndex(item, count) === specIndex)
        .filter(
          ({ item }) =>
            !focusNewOnly ||
            !showRevisionChange ||
            paintRevisionChangeLabel(item, previouslyOrderedItems) === "NEW",
        ),
    );
  }, [draft.items, secondaryOn, specSections.length, focusNewOnly, showRevisionChange, previouslyOrderedItems]);
  const primaryIndexed = indexedBySpec[0] ?? [];

  useEffect(() => {
    if (!showRevisionChange) setFocusNewOnly(false);
  }, [showRevisionChange]);

  function updateDraft(updater: (d: PaintSubmittalData) => PaintSubmittalData) {
    setDraft((current) => {
      const next = applySubmittalEdit(current, history, updater);
      if (!next) return current;
      if (next.revision_number !== current.revision_number) {
        setStatus(`Now editing Rev ${next.revision_number} (draft).`);
      }
      return next;
    });
  }

  function setType(t: TradeSubmittalType) {
    updateDraft((d) => ({
      ...d,
      package_type: "Paint Brush-Outs / Color Samples" as const,
      submittal_type: t,
      subject: paintSubjectForType(t),
    }));
  }

  function addPaintRow(specIndex = 0) {
    updateDraft((d) => {
      const count = Math.max(1, paintSpecSectionsOf(d).length);
      const enabled = paintSpecAutoLabel(d, specIndex);
      const row = { ...emptyPaintItem(), ...paintSpecAssignment(specIndex) };
      if (enabled) {
        const inSpec = d.items.filter((item) => paintItemSpecIndex(item, count) === specIndex).length;
        row.label = paintRowAutoLabel(inSpec);
      }
      return { ...d, items: [...d.items, row] };
    });
  }

  function clearPaintItems() {
    updateDraft((d) => ({
      ...d,
      items: withMaybeAutoLabels([emptyPaintItem()], d),
    }));
    setClearItemsConfirm(false);
    setStatus("Cleared paint items. Save to keep changes.");
  }

  function clearDragState() {
    setDragFrom(null);
    setDragOver(null);
    setDragOverScope(null);
  }

  /** Move a row into a CSI table (append within that scope). Works even when the target table is empty. */
  function moveItemToScope(from: number, specIndex: number) {
    updateDraft((d) => {
      const current = d.items[from];
      if (!current) return d;
      const count = Math.max(1, paintSpecSectionsOf(d).length);
      if (paintItemSpecIndex(current, count) === specIndex) return d;

      const without = d.items.filter((_, i) => i !== from);
      const moved = { ...current, ...paintSpecAssignment(specIndex) };
      let insertAt = without.length;

      for (let i = without.length - 1; i >= 0; i--) {
        if (paintItemSpecIndex(without[i]!, count) === specIndex) {
          insertAt = i + 1;
          break;
        }
      }

      if (!without.some((item) => paintItemSpecIndex(item, count) === specIndex)) {
        if (specIndex === 0) {
          const firstOther = without.findIndex((item) => paintItemSpecIndex(item, count) !== 0);
          insertAt = firstOther >= 0 ? firstOther : without.length;
        } else {
          insertAt = without.length;
        }
      }

      const next = [...without];
      next.splice(insertAt, 0, moved);
      return { ...d, items: withMaybeAutoLabels(next, d) };
    });
  }

  function renderPaintItemsTable(
    indexedRows: { item: PaintItem; index: number }[],
    options: {
      showFloor: boolean;
      autoLabel: boolean;
      ariaLabel: string;
      scope: number;
      emptyHint?: string;
    },
  ) {
    const colorCh = paintColorColumnCh(indexedRows.map(({ item }) => item.color));
    return (
      <div
        className={`paint-items-grid${showPreviousColor ? " paint-items-grid--substitution" : ""}${
          showRevisionChange ? " paint-items-grid--revision-status" : ""
        }${
          !options.showFloor ? " paint-items-grid--no-floor" : ""
        }${dragFrom !== null && dragOverScope === options.scope ? " paint-items-grid--scope-dragover" : ""}`}
        role="table"
        aria-label={options.ariaLabel}
        style={{ "--paint-color-ch": colorCh } as CSSProperties}
        onDragOver={(e: DragEvent) => {
          if (dragFrom === null) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          setDragOverScope(options.scope);
        }}
        onDragLeave={(e: DragEvent) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setDragOverScope((cur) => (cur === options.scope ? null : cur));
          }
        }}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          if (dragFrom !== null) moveItemToScope(dragFrom, options.scope);
          clearDragState();
        }}
      >
        <div className="paint-items-header" role="row">
          <span className="paint-row-handle-spacer" aria-hidden />
          <span className="paint-col-head paint-col-label">Label</span>
          {options.showFloor && <span className="paint-col-head paint-col-floor">Location</span>}
          <span className="paint-col-head paint-col-color paint-col-color-head">
            Color
            <span
              className="paint-col-info"
              title="Type a name or number (SW7004 or 7004), then Enter, Tab, or search"
              aria-label="Type a name or number (SW7004 or 7004), then Enter, Tab, or search"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v6" />
                <path d="M12 8h.01" />
              </svg>
            </span>
          </span>
          {showPreviousColor && <span className="paint-col-head paint-col-prev">Previous</span>}
          <span className="paint-col-head paint-col-product">Product</span>
          <span className="paint-col-head paint-col-system">System</span>
          <span className="paint-col-head paint-col-sheen">Sheen</span>
          {showRevisionChange && <span className="paint-col-head paint-col-rev-status">Status</span>}
          <span className="paint-col-head paint-col-head-actions" aria-hidden />
        </div>
        {indexedRows.map(({ item, index }) => (
          <PaintItemRow
            key={index}
            item={item}
            index={index}
            total={draft.items.length}
            products={products}
            catalogProducts={catalogProducts}
            sheenOptions={sheens}
            colors={colors}
            showPreviousColor={showPreviousColor}
            showFloor={options.showFloor}
            revisionChange={
              showRevisionChange ? paintRevisionChangeLabel(item, previouslyOrderedItems) : null
            }
            autoLabel={options.autoLabel}
            locked={draftLocked}
            dragging={dragFrom === index}
            dragOver={dragOver === index}
            onChange={(patch) => patchItem(index, patch)}
            onDragStart={() => setDragFrom(index)}
            onDragOver={(e: DragEvent) => {
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = "move";
              setDragOver(index);
              setDragOverScope(options.scope);
            }}
            onDragLeave={() => setDragOver((cur) => (cur === index ? null : cur))}
            onDrop={() => {
              if (dragFrom !== null && dragFrom !== index) reorderItems(dragFrom, index);
              clearDragState();
            }}
            onDragEnd={clearDragState}
            inPacket={productPacket.sections.some(
              (section) => section.product.trim().toLowerCase() === item.product.trim().toLowerCase(),
            )}
            onIncludeInPacket={() => void includeItemInPacket(index)}
            transmittalDisabled={
              transmittalBusy ||
              saving ||
              !(item.label.trim() || item.color.trim() || item.product.trim() || item.manufacturer.trim())
            }
            onAddToTransmittal={() => void addItemToTransmittal(index)}
            onDuplicate={() =>
              updateDraft((d) => {
                const source = d.items[index];
                if (!source) return d;
                const copy = { ...source, special_order: false };
                const items = [...d.items.slice(0, index + 1), copy, ...d.items.slice(index + 1)];
                return { ...d, items: withMaybeAutoLabels(items, d) };
              })
            }
            onRemove={() =>
              updateDraft((d) => {
                const filtered =
                  d.items.length > 1 ? d.items.filter((_, i) => i !== index) : d.items;
                return {
                  ...d,
                  items: withMaybeAutoLabels(filtered, d),
                };
              })
            }
          />
        ))}
        {indexedRows.length === 0 && options.emptyHint ? (
          <div className="paint-items-drop-empty" role="status">
            {options.emptyHint}
          </div>
        ) : null}
      </div>
    );
  }

  function withMaybeAutoLabels(items: PaintItem[], draftState: PaintSubmittalData): PaintItem[] {
    return applyPaintDraftAutoLabels({ ...draftState, items });
  }

  async function applyTrackToMaterialTracker(next: PaintSubmittalData, index: number, on: boolean) {
    const item = next.items[index];
    const name = [item?.label, item?.color].filter((part) => part?.trim()).join(" ") || "Finish";
    setError(null);
    if (on) {
      const result = await updatePaintTrackerFromSpecialOrders(projectId, next.items);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (!result.marked) {
        setStatus("Add a color or product on this finish, then turn Special order tracker on again.");
        return;
      }
      setStatus(`${name} is on Material Tracker, under Paint → Special orders.`);
    } else if (item) {
      const result = await removePaintSpecialOrderFromTracker(projectId, item);
      if (result.error) {
        setError(result.error);
        return;
      }
      setStatus(result.removed ? `${name} was taken off Material Tracker.` : "Special order cleared.");
    }
    const updated = await reloadProject(projectId);
    if (updated) setProject(updated);
  }

  async function includeItemInPacket(index: number) {
    const item = draft.items[index];
    const name = item?.product.trim() ?? "";
    if (!item || !name) {
      setStatus("Choose a product on this row, then add it to the packet.");
      return;
    }
    const groups = paintPackageGroupsForItem(
      item,
      draft.items,
      (row) => paintItemSpecSection(row, draft),
      catalogProducts,
    );
    if (!groups.length) {
      setStatus(`${name} has nothing to add to the packet.`);
      return;
    }
    const packet = normalizeSdsPacket(tradeData.sds_packet);
    const merged = applyPaintPackageChoices(
      packet.sections,
      groups,
      suggestPaintPackageTargets(groups, packet.sections),
    );
    const ok = await persist(draft, history, {
      ...packet,
      sections: sortSdsSectionsBySpec(merged.sections),
    });
    if (ok) setStatus(`${name}. ${paintPackageImportSummary(merged.added, merged.updated)}`);
  }

  async function addItemToTransmittal(index: number) {
    const nextDraft = draftWithPendingTracking();
    if (nextDraft !== draft) {
      setDraft(nextDraft);
      setTrackingOpen(false);
    }
    const item = nextDraft.items[index];
    if (!item || !(item.label.trim() || item.color.trim() || item.product.trim() || item.manufacturer.trim())) {
      setStatus("Add a color or product on this row first.");
      return;
    }
    setTransmittalBusy(true);
    setError(null);
    setStatus(null);
    try {
      const description = paintItemTransmittalDescription(item, nextDraft);
      const autoOn = await loadTransmittalContentAutoOn(user?.id);
      const { transmittal: nextTransmittal, added, already } = addPaintItemToTransmittal(
        normalizeTransmittal(tradeData.transmittal),
        description,
        autoOn,
      );
      const ok = await persist(nextDraft, history, undefined, nextTransmittal);
      if (!ok) return;
      const name = item.label.trim() || item.color.trim() || item.product.trim();
      setStatus(
        already && !added
          ? `${name} is already on the Transmittal.`
          : `${name} added to Transmittal.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add this paint color to Transmittal.");
    } finally {
      setTransmittalBusy(false);
    }
  }

  function patchItem(index: number, patch: Partial<PaintItem>) {
    if (Object.keys(patch).length === 1 && "special_order" in patch) {
      const on = patch.special_order === true;
      const next = {
        ...draft,
        items: draft.items.map((item, i) => (i === index ? { ...item, special_order: on } : item)),
      };
      setDraft(next);
      void (async () => {
        if (draftLocked) {
          const ok = await persist(next, history);
          if (!ok) {
            setDraft(draft);
            return;
          }
        }
        await applyTrackToMaterialTracker(next, index, on);
      })();
      return;
    }
    updateDraft((d) => {
      const count = Math.max(1, paintSpecSectionsOf(d).length);
      const current = d.items[index];
      const specIndex = current ? paintItemSpecIndex(current, count) : 0;
      const enabled = paintSpecAutoLabel(d, specIndex);
      const items = d.items.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, ...patch };
        if (enabled) {
          const position = d.items
            .slice(0, index + 1)
            .filter((row) => paintItemSpecIndex(row, count) === specIndex).length - 1;
          next.label = paintRowAutoLabel(Math.max(0, position));
        }
        return next;
      });
      return { ...d, items };
    });
  }

  function reorderItems(from: number, to: number) {
    updateDraft((d) => {
      const count = Math.max(1, paintSpecSectionsOf(d).length);
      const targetIndex = paintItemSpecIndex(d.items[to]!, count);
      const scoped = d.items.map((item, i) =>
        i === from ? { ...item, ...paintSpecAssignment(targetIndex) } : item,
      );
      const moved = moveItem(scoped, from, to);
      return { ...d, items: withMaybeAutoLabels(moved, d) };
    });
  }

  function confirmGapsIfNeeded(): boolean {
    const readiness = paintItemsReadiness(draft.items);
    const packet = normalizeSdsPacket(tradeData.sds_packet);
    const packageWarning = paintSchedulePackageWarning(
      paintLinkGaps,
      packet.submittal_number,
      packet.sections.length > 0,
    );
    const itemNote = readiness.complete ? "" : readiness.confirmMessage.replace(/\n?Continue\?$/, "");
    const parts = [itemNote.trim(), packageWarning].filter(Boolean);
    if (!parts.length) return true;
    return window.confirm(`${parts.join("\n\n")}\n\nContinue?`);
  }

  async function saveBeforeImport(): Promise<boolean> {
    const dirty =
      isDirty ||
      Boolean(trackingOpen && trackingDraft.trim() && trackingDraft.trim() !== (draft.packet_tracking?.trim() ?? ""));
    if (!dirty) return true;
    const nextDraft = draftWithPendingTracking();
    const ok = await persist(nextDraft, history);
    if (!ok) {
      setError((current) =>
        current
          ? `${current} The import page was not opened, and the paint edits are still here.`
          : "Could not save the paint edits, so the import page was not opened.",
      );
      return false;
    }
    return true;
  }

  async function openImportSchedule(file?: File | null) {
    if (file && (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg"))) {
      setError("SVG files cannot be used for paint schedule import. Choose a PNG, JPG, or another photo.");
      return;
    }
    setImportBusy(true);
    setError(null);
    const saved = await saveBeforeImport();
    if (!saved) {
      setImportBusy(false);
      return;
    }
    const open = await loadOpenPaintScheduleDraft(projectId);
    if (open.error) {
      setImportStoreError(open.error.message);
      setImportBusy(false);
      return;
    }
    if (open.draft && file) {
      const replace = window.confirm("An unfinished import is already open. Discard it and start a new import?");
      if (!replace) {
        setImportBusy(false);
        navigate(`/projects/${projectId}/submittals/paint/import-schedule`);
        return;
      }
      const discardError = await discardPaintScheduleDraft(open.draft);
      if (discardError) {
        setImportStoreError(discardError.message);
        setImportBusy(false);
        return;
      }
    }
    if (file) setPendingPaintScheduleFile(file);
    setImportBusy(false);
    navigate(`/projects/${projectId}/submittals/paint/import-schedule`);
  }

  function loadHistoryItems(items: PaintItem[], replace: boolean) {
    const mapped = items.length ? items.map((i) => ({ ...emptyPaintItem(), ...i })) : [emptyPaintItem()];
    updateDraft((d) => ({
      ...d,
      items: replace ? mapped : [...dropPaintPlaceholders(d.items), ...mapped],
    }));
    setHistoryOpen(false);
    setStatus(`Loaded ${items.length} item(s) from history. Save to keep changes.`);
  }

  function importPrepItems(items: PaintItem[], replace: boolean, link: BrushoutPrepLink) {
    const mapped = items.length ? items.map((i) => ({ ...emptyPaintItem(), ...i })) : [emptyPaintItem()];
    updateDraft((d) => ({
      ...d,
      items: replace ? mapped : [...dropPaintPlaceholders(d.items), ...mapped],
      brushout_prep: link,
    }));
    setStatus(`Imported ${items.length} line(s) from prep ${link.prep_id}. Save to keep changes.`);
  }

  async function onSave() {
    const nextDraft = draftWithPendingTracking();
    if (nextDraft !== draft) {
      setDraft(nextDraft);
      setTrackingOpen(false);
    }
    await persist(nextDraft, history);
  }

  async function onLinkPackageProduct(groupKey: string, sectionId: string) {
    const label = paintLinkGaps.unmatched.find((gap) => gap.key === groupKey)?.label ?? "Product";
    const nextPacket = {
      ...productPacket,
      product_links: [
        ...(productPacket.product_links ?? []).filter((link) => link.group_key !== groupKey),
        { group_key: groupKey, section_id: sectionId },
      ],
    };
    const ok = await save({ ...tradeData, sds_packet: nextPacket });
    if (ok) setStatus(`${label} linked to the packet product.`);
  }

  async function onDownloadPdf() {
    if (!confirmGapsIfNeeded()) return;
    try {
      await downloadPaintSubmittal(
        projectPrintInfo(project, project.jobInfo),
        draft,
        branding,
        previouslyOrderedItems,
        undefined,
        catalogProducts,
      );
      let nextHistory = history;
      if (draftLocked) {
        nextHistory = addSubmittalToHistory(
          history,
          draft.submittal_number,
          draft.revision_number,
          draft.items,
          draft.submittal_type,
          "paint",
          {
            revisionNote: draft.revision_note,
            issueStatus: draft.issue_status,
            locked: true,
            packageType: draft.package_type,
            date: draft.date,
            specSection: draft.spec_section,
            specSectionSecondary: draft.spec_sections?.[1],
            specSections: draft.spec_sections,
            packetTracking: draft.packet_tracking,
          },
        );
      }
      await persist(draft, nextHistory);
      try {
        const parsed = parseSpecSectionForLog(draft.spec_section);
        await recordPdfLogRow(projectId, {
          submittal_type: draft.package_type,
          scope: "Paint",
          spec: parsed.spec || "099000",
          section: parsed.section || draft.spec_section,
          notes: `Paint submittal #${draft.submittal_number}`,
          trade_submittal_number: String(draft.submittal_number),
          revision_number: draft.revision_number,
          status: "Ready",
        });
      } catch {
        /* log row optional */
      }
      setStatus(
        draftLocked
          ? `Submittal #${String(draft.submittal_number).padStart(3, "0")} Rev ${draft.revision_number} PDF downloaded.`
          : `Submittal PDF downloaded. Issue this package to lock Rev ${draft.revision_number} in history.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF download failed");
    }
  }

  async function onAddToMaterialTracker() {
    const marked = draft.items.some((item) => item.special_order);
    if (!marked) {
      setError("Mark Special order tracker on the paint finishes that are special orders.");
      setStatus(null);
      return;
    }
    setTrackerBusy(true);
    setError(null);
    setStatus(null);
    try {
      const result = await updatePaintTrackerFromSpecialOrders(projectId, draft.items);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (!result.added && !result.updated) {
        setStatus("Those special orders are already on Material Tracker.");
        return;
      }
      const parts = [
        result.added ? `added ${result.added}` : null,
        result.updated ? `updated ${result.updated}` : null,
      ].filter(Boolean);
      setStatus(`Material Tracker ${parts.join(", ")}. Lead times, dates, and quantities were kept. The finishes stay on this paint package.`);
      const next = await reloadProject(projectId);
      if (next) setProject(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add the special orders to Material Tracker.");
    } finally {
      setTrackerBusy(false);
    }
  }

  async function onAddToTransmittal() {
    const nextDraft = draftWithPendingTracking();
    if (nextDraft !== draft) {
      setDraft(nextDraft);
      setTrackingOpen(false);
    }
    setTransmittalBusy(true);
    setError(null);
    setStatus(null);
    try {
      let logRow: SubmittalLogRow | null = null;
      try {
        const parsed = parseSpecSectionForLog(nextDraft.spec_section);
        logRow = await recordPdfLogRow(projectId, {
          submittal_type: nextDraft.package_type,
          scope: "Paint",
          spec: parsed.spec || "099000",
          section: parsed.section || nextDraft.spec_section,
          notes: `Paint submittal #${nextDraft.submittal_number}`,
          trade_submittal_number: String(nextDraft.submittal_number),
          revision_number: nextDraft.revision_number,
          status: "Ready",
        });
      } catch {
        logRow = null;
      }
      const autoOn = await loadTransmittalContentAutoOn(user?.id);
      const { transmittal: nextTransmittal, added, already } = addPaintSubmittalToTransmittal(
        normalizeTransmittal(tradeData.transmittal),
        {
          submittal_number: nextDraft.submittal_number,
          package_type: nextDraft.package_type,
          spec_section: nextDraft.spec_section,
          spec_sections: nextDraft.spec_sections,
        },
        logRow,
        autoOn,
      );
      const ok = await persist(nextDraft, history, undefined, nextTransmittal);
      if (!ok) return;
      const num = String(nextDraft.submittal_number).padStart(3, "0");
      setStatus(
        already && !added
          ? `Paint submittal #${num} is already on the Transmittal.`
          : `Paint submittal #${num} added to Transmittal.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add this paint submittal to Transmittal.");
    } finally {
      setTransmittalBusy(false);
    }
  }

  async function onSubmittalOrderedChange(checked: boolean) {
    const next = { ...draft, submittal_ordered: checked };
    setDraft(next);
    const ok = await persist(next, history);
    if (!ok) return;
    const trackerErr = await patchPaintTrackerSubmittalOrdered(projectId, checked);
    if (trackerErr) {
      setStatus(`Saved submittal. Paint tracker update failed: ${trackerErr}`);
      return;
    }
    const updated = await reloadProject(projectId);
    if (updated) setProject(updated);
    setStatus(checked ? "Submittal marked ordered." : "Submittal ordered cleared.");
  }

  async function onIssueSubmittal() {
    if (!confirmGapsIfNeeded()) return;
    const stamped = {
      ...draft,
      items: draft.items.map((item) => stampPaintItemTopcoat(item, catalogProducts)),
    };
    const { draft: issued, history: nextHistory } = issueSubmittalDraft(stamped, history, "paint");
    const ok = await persist(issued, nextHistory);
    if (ok) {
      setStatus(
        `Submittal #${String(issued.submittal_number).padStart(3, "0")} Rev ${issued.revision_number} issued and locked.`,
      );
    }
  }

  function onCreateRevision() {
    const next = startNextRevision(draft, history);
    if (next === draft) return;
    setHistory(stampPaintPacketTracking(history, draft));
    setDraft({ ...next, packet_tracking: undefined });
    setStatus(
      `Editing Rev ${next.revision_number} (draft). Add a revision note before issuing.`,
    );
  }

  function onNewSubmittalPackage() {
    if (
      !window.confirm(
        "Start a new submittal package? This assigns the next submittal number and resets revision to 0.",
      )
    ) {
      return;
    }
    const nextBase = {
      ...createNewSubmittalPackageDraft(draft, history),
      submittal_type: "new" as const,
      package_type: "Paint Brush-Outs / Color Samples" as const,
      subject: paintSubjectForType("new"),
      auto_label: false,
      packet_tracking: undefined,
      items: [emptyPaintItem()],
    };
    const leadOnly = (draft.spec_sections?.[0] || draft.spec_section || "").trim();
    if (draft.packet_tracking?.trim()) {
      setHistory(
        addSubmittalToHistory(
          history,
          draft.submittal_number,
          draft.revision_number,
          draft.items,
          draft.submittal_type,
          "paint",
          {
            revisionNote: draft.revision_note,
            issueStatus: draft.issue_status,
            locked: draftLocked,
            packageType: draft.package_type,
            date: draft.date,
            specSection: draft.spec_section,
            specSectionSecondary: draft.spec_sections?.[1],
            specSections: draft.spec_sections,
            packetTracking: draft.packet_tracking,
          },
        ),
      );
    }
    setDraft(withPaintSpecSections(nextBase, leadOnly ? [leadOnly] : ["09 91 23 - Interior Painting"]));
    setStatus("New submittal package started (Rev 0, draft).");
  }

  async function onDeleteHistory(submittalNumber: number, revisionNumber: number) {
    const nextHistory = removeSubmittalFromHistory(history, submittalNumber, revisionNumber);
    setHistory(nextHistory);
    await persist(draft, nextHistory);
    setStatus(`Removed submittal #${submittalNumber} Rev ${revisionNumber} from history.`);
  }

  const submittalPdfFilename = useMemo(
    () =>
      paintSubmittalFilename(
        project.job_name,
        project.job_number,
        draft.submittal_number,
        draft.submittal_type,
        draft.spec_section,
        draft.revision_number,
      ),
    [project.job_name, project.job_number, draft.submittal_number, draft.submittal_type, draft.spec_section, draft.revision_number],
  );

  if (loading) return <p className="muted">Loading paint submittal…</p>;

  return (
    <HelpFrame helpId="submittal-paint">
    <div className="stack paint-submittal-page">
      <div className="card paint-toolbar" ref={toolbarRef}>
        <div className="paint-toolbar-row">
        <div className="paint-toolbar-menu">
          <button
            type="button"
            className="btn paint-toolbar-new"
            data-help="new"
            aria-haspopup="menu"
            aria-expanded={toolbarMenu === "new"}
            onClick={() => setToolbarMenu((open) => (open === "new" ? null : "new"))}
          >
            + New
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {toolbarMenu === "new" ? (
            <div className="paint-toolbar-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                title="Assign the next submittal number (Rev 0, draft). Does not lock or issue."
                onClick={() => {
                  setToolbarMenu(null);
                  onNewSubmittalPackage();
                }}
              >
                New submittal package
              </button>
              <button
                type="button"
                role="menuitem"
                title="Copy paint lines from a saved brush-out request into this submittal"
                onClick={() => {
                  setToolbarMenu(null);
                  setPrepOpen(true);
                }}
              >
                Import request
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setToolbarMenu(null);
                  setStartRevisionOpen(true);
                }}
              >
                Start revision from…
              </button>
              {!draftLocked ? (
                <button
                  type="button"
                  role="menuitem"
                  disabled={saving}
                  title="Lock this revision in history as issued"
                  onClick={() => {
                    setToolbarMenu(null);
                    void onIssueSubmittal();
                  }}
                >
                  Issue submittal
                </button>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  title="Copy this issued package into the next revision"
                  data-help="create-next-revision"
                  onClick={() => {
                    setToolbarMenu(null);
                    onCreateRevision();
                  }}
                >
                  Create next revision
                </button>
              )}
            </div>
          ) : null}
        </div>

        <div className="paint-toolbar-brush" aria-label="Brush-outs">
          <div className="paint-toolbar-segment">
            <div className="paint-toolbar-menu">
              <button
                type="button"
                className="btn paint-toolbar-order"
                data-help="order"
                aria-haspopup="menu"
                aria-expanded={toolbarMenu === "order"}
                onClick={() => setToolbarMenu((open) => (open === "order" ? null : "order"))}
              >
                Order
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {toolbarMenu === "order" ? (
                <div className="paint-toolbar-dropdown paint-toolbar-dropdown-narrow" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setToolbarMenu(null);
                      setEmailOpen(true);
                    }}
                  >
                    Order Brushouts
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setToolbarMenu(null);
                      setSamplesOpen(true);
                    }}
                  >
                    Order samples
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setToolbarMenu(null);
                      setAtticOpen(true);
                    }}
                  >
                    Attic stock
                  </button>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className={`btn paint-toolbar-ordered${draft.submittal_ordered ? " is-on" : ""}`}
              aria-pressed={Boolean(draft.submittal_ordered)}
              onClick={() => void onSubmittalOrderedChange(!Boolean(draft.submittal_ordered))}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
                <path d="M20 6 9 17l-5-5" />
              </svg>
              Ordered
            </button>
          </div>
        </div>

        <div className="paint-toolbar-end">
          <button type="button" className="btn btn-secondary paint-toolbar-history" onClick={() => setHistoryOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="12" cy="12" r="8" />
              <path d="M12 8v5l3 2" />
            </svg>
            History
          </button>
          <HelpButton helpId="submittal-paint" />
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => void onSave()}>
            {saving ? "Saving…" : "Save"}
          </button>
          {packetNumber && !trackingOpen ? (
            <span className="paint-packet-chip">
              {packetShipment ? (
                <a href={packetShipment.url} target="_blank" rel="noopener noreferrer" title="Open tracking">
                  {packetNumber}
                </a>
              ) : (
                <span>{packetNumber}</span>
              )}
              <button type="button" aria-label="Clear tracking number" onClick={clearPacketTracking}>
                ✕
              </button>
            </span>
          ) : trackingOpen ? (
            <input
              className="paint-packet-tracking-input"
              value={trackingDraft}
              placeholder="UPS, FedEx, or USPS"
              aria-label="Tracking number"
              autoFocus
              onChange={(e) => setTrackingDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitPacketTracking(e.currentTarget.value);
                } else if (e.key === "Escape") {
                  cancelPacketTracking();
                }
              }}
              onBlur={(e) => {
                if (trackingSkipCommitRef.current) {
                  trackingSkipCommitRef.current = false;
                  return;
                }
                commitPacketTracking(e.currentTarget.value);
              }}
            />
          ) : (
            <button type="button" className="btn btn-secondary" onClick={openPacketTracking}>
              Tracking
            </button>
          )}
          <span className="paint-toolbar-download-wrap">
            <button
              type="button"
              className="btn btn-primary paint-toolbar-download"
              data-help="download-pdf"
              onClick={() => void onDownloadPdf()}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M12 4v10" />
                <path d="m7 11 5 5 5-5" />
                <path d="M5 19h14" />
              </svg>
              Download PDF
            </button>
            <span className="paint-toolbar-download-tip" role="tooltip">
              {submittalPdfFilename}
            </span>
          </span>
        </div>
        </div>
        {draft.brushout_prep?.prep_id ? (
          <p className="paint-toolbar-filename">
            <span className="muted small">
              Linked prep: {draft.brushout_prep.prep_id}
              {draft.brushout_prep.site_location ? ` · ${draft.brushout_prep.site_location}` : ""}
            </span>
          </p>
        ) : null}
      </div>

      {error && <div className="banner banner-error">{error}</div>}
      {status && <div className="banner banner-ok">{status}</div>}

      <PaintSubmittalMetaPanel
        draft={draft}
        draftLocked={draftLocked}
        onSubmittalNumberChange={(submittal_number) => setDraft({ ...draft, submittal_number })}
        onIssueStatusChange={(issue_status) => setDraft({ ...draft, issue_status })}
        onDateChange={(date) => setDraft({ ...draft, date })}
        onTypeChange={setType}
        onSubjectChange={(subject) => setDraft({ ...draft, subject })}
        onSpecSectionsChange={updateDraft}
        onRevisionNoteChange={(revision_note) => setDraft({ ...draft, revision_note })}
        onCreateNextRevision={draftLocked ? onCreateRevision : undefined}
      />

      {importStoreError ? <div className="banner banner-error">{importStoreError}</div> : null}
      {importDraft ? (
        <div className="banner paint-schedule-import-banner">
          <span>An unfinished paint schedule import is saved.</span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => void openImportSchedule()}
          >
            Resume
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => {
              void discardPaintScheduleDraft(importDraft).then((discardError) => {
                if (discardError) setImportStoreError(discardError.message);
                else setImportDraft(null);
              });
            }}
          >
            Discard
          </button>
        </div>
      ) : null}
      {completedImports.length ? (
        <div className="banner paint-schedule-import-banner">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => {
              void saveBeforeImport().then((ok) => {
                if (ok) navigate(`/projects/${projectId}/submittals/paint/imported-schedule`);
              });
            }}
          >
            View imported schedule
          </button>
          {completedImports.length > 1 ? (
            <span className="muted small">{completedImports.length} saved imports</span>
          ) : null}
        </div>
      ) : null}

      <PaintImageImport onFilePicked={(file) => void openImportSchedule(file)}>
        {(zone) => (
      <section
        className={`card stack paint-items-section${zone.dragOver ? " paint-items-section--drop" : ""}`}
        onDragOver={zone.onDragOver}
        onDragLeave={zone.onDragLeave}
        onDrop={zone.onDrop}
      >
        <div className="row-between paint-items-toolbar">
          <div className="paint-items-title">
            <h3>Paint items ({draft.items.length})</h3>
            <p className={`paint-items-status paint-items-status--${primerStatus.tone}`}>{primerStatus.text}</p>
            {paintLinkGaps.unmatched.length && itemsReadiness.missingColor === 0 ? (
              <PaintPackageLinkStatus
                text={itemsStatus.text}
                gaps={paintLinkGaps.unmatched}
                sections={productPacket.sections}
                disabled={saving}
                onLink={(groupKey, sectionId) => void onLinkPackageProduct(groupKey, sectionId)}
              />
            ) : (
            <p
              className={`paint-items-status paint-items-status--${itemsStatus.tone}`}
              title={"title" in itemsStatus ? itemsStatus.title : undefined}
            >
              {itemsStatus.tone === "ok" ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <path d="m8 12 2.5 2.5L16 9" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                  <path d="M10.3 4.8 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.8a2 2 0 0 0-3.4 0z" />
                </svg>
              )}
              {itemsStatus.text}
            </p>
            )}
            {draft.items.some((item) => item.pdf_hidden) ? (
              <p className="muted small paint-items-pdf-note">
                {draft.items.filter((item) => item.pdf_hidden).length} hidden from the PDF
              </p>
            ) : null}
          </div>
          <div className="paint-items-toolbar-actions" ref={itemsActionsRef}>
            {!secondaryOn ? (
              <>
            <button
              type="button"
              className={`paint-toggle-btn${paintSpecShowFloor(draft, 0) ? " is-on" : ""}`}
              aria-pressed={paintSpecShowFloor(draft, 0)}
              title="Show the location column"
              onClick={() => updateDraft((d) => setPaintSpecShowFloor(d, 0, !paintSpecShowFloor(d, 0)))}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              Location
            </button>
            <button
              type="button"
              className={`paint-toggle-btn${autoLabel ? " is-on" : ""}`}
              aria-pressed={autoLabel}
              title="Label rows in order"
              onClick={() => {
                updateDraft((d) => setPaintSpecAutoLabel(d, 0, !paintSpecAutoLabel(d, 0)));
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M8 6h13M8 12h13M8 18h13" />
                <path d="M3 6h.01M3 12h.01M3 18h.01" />
              </svg>
              Auto-label
            </button>
            <PaintAddMenu
              helpId="add-row"
              bulkDisabled={catalogLoading}
              onAddRow={() => addPaintRow(0)}
              onAddMultiple={() => {
                setBulkSpecIndex(0);
                setBulkOpen(true);
              }}
            />
              </>
            ) : null}
            {showRevisionChange ? (
              <button
                type="button"
                className={`paint-toggle-btn${focusNewOnly ? " is-on" : ""}`}
                aria-pressed={focusNewOnly}
                title={focusNewOnly ? "Show every paint row" : "Show only colors marked NEW on this revision"}
                onClick={() => setFocusNewOnly((on) => !on)}
              >
                New{newItemCount ? ` ${newItemCount}` : ""}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-secondary paint-items-action-btn paint-import-schedule-btn"
              title={zone.error ?? "Paste (Ctrl+V), drop an image, or choose a file"}
              disabled={importBusy || saving}
              onClick={() => {
                if (zone.importing) {
                  zone.cancelImport();
                  return;
                }
                if (importDraft) {
                  void openImportSchedule();
                  return;
                }
                zone.openFilePicker();
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M4 8V5h4" />
                <path d="M16 5h4v3" />
                <path d="M20 16v3h-4" />
                <path d="M8 19H4v-3" />
                <path d="M7 12h10" />
              </svg>
              {zone.importing ? "Reading…" : "Import schedule"}
            </button>
            <div className="paint-items-menu-anchor">
              <button
                type="button"
                className="btn btn-secondary paint-items-action-btn paint-items-more-btn"
                aria-label="More"
                aria-haspopup="menu"
                aria-expanded={itemsMenu === "more"}
                onClick={() => setItemsMenu((open) => (open === "more" ? null : "more"))}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <circle cx="5" cy="12" r="1.6" />
                  <circle cx="12" cy="12" r="1.6" />
                  <circle cx="19" cy="12" r="1.6" />
                </svg>
              </button>
              {itemsMenu === "more" ? (
                <div className="paint-items-menu paint-items-menu--end" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={trackerBusy}
                    onClick={() => {
                      setItemsMenu(null);
                      void onAddToMaterialTracker();
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M8 6h13M8 12h13M8 18h13" />
                      <path d="M3 6h.01M3 12h.01M3 18h.01" />
                    </svg>
                    {trackerBusy ? "Adding…" : "Material Tracker"}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={transmittalBusy || saving}
                    onClick={() => {
                      setItemsMenu(null);
                      void onAddToTransmittal();
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M22 2L11 13" />
                      <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                    </svg>
                    {transmittalBusy ? "Adding…" : "Add to Transmittal"}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="paint-items-menu-danger"
                    disabled={!dropPaintPlaceholders(draft.items).length}
                    onClick={() => {
                      setItemsMenu(null);
                      setClearItemsConfirm(true);
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                      <path d="M3 6h18" />
                      <path d="M8 6V4h8v2" />
                      <path d="M19 6l-1 14H6L5 6" />
                      <path d="M10 11v6M14 11v6" />
                    </svg>
                    Clear all rows
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {clearItemsConfirm ? (
          <div className="sds-clear-confirm" role="alert">
            <span>
              Remove all {dropPaintPlaceholders(draft.items).length} paint items?
            </span>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setClearItemsConfirm(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-small sds-clear-confirm-go" onClick={clearPaintItems}>
              Clear all
            </button>
          </div>
        ) : null}

        {catalogLoading && <p className="muted small">Loading color catalog…</p>}

        {secondaryOn ? (
          <>
            {specSections.map((section, specIndex) => {
              const rows = indexedBySpec[specIndex] ?? [];
              const shortLabel = specIndex === 0 ? "Primary" : paintSpecSectionShortLabel(section);
              const isLead = specIndex === 0;
              return (
                <div className="paint-items-scope-block" key={`${section}-${specIndex}`}>
                  <div className="paint-items-scope-heading">
                    <div>
                      <h4>
                        {shortLabel} · {section || "Spec section"}
                      </h4>
                      <p className="muted small">
                        {rows.length} line(s)
                      </p>
                    </div>
                    <div className="paint-add-buttons">
                      <button
                        type="button"
                        className={`paint-toggle-btn${paintSpecShowFloor(draft, specIndex) ? " is-on" : ""}`}
                        aria-pressed={paintSpecShowFloor(draft, specIndex)}
                        title={`Show the location column on ${shortLabel}`}
                        onClick={() =>
                          updateDraft((d) => setPaintSpecShowFloor(d, specIndex, !paintSpecShowFloor(d, specIndex)))
                        }
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                          <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" />
                          <circle cx="12" cy="10" r="2.5" />
                        </svg>
                        Location
                      </button>
                      <button
                        type="button"
                        className={`paint-toggle-btn${paintSpecAutoLabel(draft, specIndex) ? " is-on" : ""}`}
                        aria-pressed={paintSpecAutoLabel(draft, specIndex)}
                        title={`Label ${shortLabel} rows in order`}
                        onClick={() =>
                          updateDraft((d) => setPaintSpecAutoLabel(d, specIndex, !paintSpecAutoLabel(d, specIndex)))
                        }
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                          <path d="M8 6h13M8 12h13M8 18h13" />
                          <path d="M3 6h.01M3 12h.01M3 18h.01" />
                        </svg>
                        Auto-label
                      </button>
                      <PaintAddMenu
                        helpId={isLead ? "add-row" : undefined}
                        bulkDisabled={catalogLoading}
                        onAddRow={() => addPaintRow(specIndex)}
                        onAddMultiple={() => {
                          setBulkSpecIndex(specIndex);
                          setBulkOpen(true);
                        }}
                      />
                    </div>
                  </div>
                  {renderPaintItemsTable(rows, {
                    showFloor: paintSpecShowFloor(draft, specIndex),
                    autoLabel: paintSpecAutoLabel(draft, specIndex),
                    ariaLabel: `${shortLabel} paint items`,
                    scope: specIndex,
                    emptyHint: focusNewOnly
                      ? `No NEW colors in ${shortLabel}.`
                      : `Drop rows here for ${shortLabel}`,
                  })}
                </div>
              );
            })}
          </>
        ) : (
          renderPaintItemsTable(primaryIndexed, {
            showFloor: paintSpecShowFloor(draft, 0),
            autoLabel: paintSpecAutoLabel(draft, 0),
            ariaLabel: "Paint items",
            scope: 0,
            emptyHint: focusNewOnly ? "No NEW colors on this revision." : undefined,
          })
        )}

      </section>
        )}
      </PaintImageImport>

      {bulkOpen && (
        <PaintBulkAddModal
          products={products}
          sheenOptions={sheens}
          autoLabel={paintSpecAutoLabel(draft, bulkSpecIndex)}
          nextAutoLabelIndex={
            dropPaintPlaceholders(draft.items).filter(
              (item) => paintItemSpecIndex(item, specSections.length) === bulkSpecIndex,
            ).length
          }
          existingLabels={draft.items.map((item) => item.label)}
          sectionLabels={draft.items
            .filter((item) => paintItemSpecIndex(item, specSections.length) === bulkSpecIndex)
            .map((item) => item.label)}
          sectionLabel={
            secondaryOn
              ? `${bulkSpecIndex === 0 ? "Primary" : paintSpecSectionShortLabel(specSections[bulkSpecIndex] ?? "")} · ${specSections[bulkSpecIndex] || "Spec section"}`
              : undefined
          }
          onAdd={(items, opts) =>
            updateDraft((d) => {
              const kept = dropPaintPlaceholders(d.items);
              const merged = [...kept, ...items.map((item) => ({ ...item, ...paintSpecAssignment(bulkSpecIndex) }))];
              const next = opts.turnOffAutoLabel ? setPaintSpecAutoLabel({ ...d, items: merged }, bulkSpecIndex, false) : { ...d, items: merged };
              return { ...next, items: withMaybeAutoLabels(next.items, next) };
            })
          }
          onClose={() => setBulkOpen(false)}
        />
      )}

      {historyOpen && (
        <SubmittalHistoryModal
          scope="paint"
          jobNumber={project.job_number}
          jobName={project.job_name}
          history={history}
          onLoadPaint={loadHistoryItems}
          onDelete={(n, r) => void onDeleteHistory(n, r)}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {startRevisionOpen && (
        <StartRevisionFromHistoryModal
          scope="paint"
          history={history}
          currentDraft={draft}
          onClose={() => setStartRevisionOpen(false)}
          onStart={(revisedDraft) => {
            setDraft(normalizePaintSubmittal(revisedDraft as PaintSubmittalData));
            setStartRevisionOpen(false);
            setStatus(
              `Editing Submittal #${String(revisedDraft.submittal_number).padStart(3, "0")} Rev ${revisedDraft.revision_number} (draft). Save or issue when ready.`,
            );
          }}
        />
      )}

      {atticOpen && userSettings && (
        <AtticStockOrderModal
          projectId={projectId}
          jobNumber={project.job_number}
          jobName={project.job_name}
          items={draft.items}
          vendors={userSettings.vendors}
          signature={userSettings.signature}
          logoUrl={branding.logoUrl}
          composeEmailMethod={userSettings.compose_email_method}
          createdBy={user?.id}
          createdByName={profile.name}
          onOrdered={(message) => {
            setStatus(message);
            setError(null);
          }}
          onClose={() => setAtticOpen(false)}
        />
      )}

      {samplesOpen && userSettings && (
        <PaintOrderSamplesModal
          jobNumber={project.job_number}
          jobName={project.job_name}
          jobLocation={jobFullAddressOneLine(project, project.jobInfo)}
          architect={project.architect}
          specifierAddress={jobArchitectAddressOneLine(project.jobInfo)}
          pmName={icbiProjectManager(project.jobInfo)}
          items={omitCatalogPrimerItems(draft.items, catalogProducts)}
          vendors={userSettings.vendors}
          includeLocation={paintAnySpecShowFloor(draft)}
          onClose={() => setSamplesOpen(false)}
        />
      )}

      {emailOpen && userSettings && (
        <EmailVendorModal
          jobNumber={project.job_number}
          jobName={project.job_name}
          items={omitCatalogPrimerItems((emailDraft ?? draft).items, catalogProducts)}
          submittalType={(emailDraft ?? draft).submittal_type}
          vendors={userSettings.vendors}
          defaultQty={userSettings.default_brushout_qty}
          signature={userSettings.signature}
          logoUrl={branding.logoUrl}
          staffSuperName={icbiSuperintendent(project.jobInfo)}
          staffSuperEmail={icbiSuperEmail(project.jobInfo)}
          staffSuperRoleLabel="Super"
          foremanName={project.jobInfo?.icbi_foreman}
          foremanEmail={project.jobInfo?.icbi_foreman_email}
          composeEmailMethod={userSettings.compose_email_method}
          previouslyOrderedItems={omitCatalogPrimerItems(previouslyOrderedItems, catalogProducts)}
          includeItemFloor={paintAnySpecShowFloor(draft)}
          onOrderVendor={async (vendor) => {
            const label = paintVendorLabelFromOrder(vendor);
            if (!label) return;
            const err = await applyApprovedPaintVendor(projectId, label);
            if (err) {
              setError(err);
              return;
            }
            setError(null);
            setStatus(`Paint vendor set to ${label}.`);
            const updated = await reloadProject(projectId);
            if (updated) setProject(updated);
          }}
          onClose={() => {
            setEmailOpen(false);
            setEmailDraft(null);
          }}
        />
      )}

      {prepOpen && (
        <ImportBrushoutPrepModal
          preps={openPreps}
          onImport={importPrepItems}
          onClose={() => setPrepOpen(false)}
        />
      )}

    </div>
    </HelpFrame>
  );
}
