import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BudgetCostClassesPanel } from "../budget/BudgetCostClassesPanel";
import { BudgetCostCodesPanel } from "../budget/BudgetCostCodesPanel";
import { BudgetTemplatesPanel } from "../budget/BudgetTemplatesPanel";
import { useAuth } from "../../contexts/AuthContext";
import { loadBudgetLibrary, saveBudgetLibrary } from "../../lib/budgetLibrary";
import { dedupeCostClassesByClass, dedupeCostCodeRecords } from "../../lib/budgetMakerCore";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import {
  defaultBudgetLibrary,
  type BudgetLibrary,
  type CostClassRecord,
  type CostCodeRecord,
} from "../../types/budgetMaker";
import { AutoPushKeywordsSettingsSection } from "./AutoPushKeywordsSettingsSection";
import { CostCodeKeywordsSettingsSection } from "./CostCodeKeywordsSettingsSection";
import type { SettingsSectionActions, SettingsSectionBindings } from "./settingsSectionTypes";
import { SharedSettingsNotice } from "./SharedSettingsNotice";

type CatalogTab = "codes" | "classes" | "templates" | "keywords" | "auto-push";

const TABS: { id: CatalogTab; label: string }[] = [
  { id: "codes", label: "Cost codes" },
  { id: "classes", label: "Cost classes" },
  { id: "templates", label: "Templates" },
  { id: "keywords", label: "Cost code keywords" },
  { id: "auto-push", label: "Auto-push keywords" },
];

type TrackData = {
  codes: CostCodeRecord[];
  classes: CostClassRecord[];
  templates: BudgetLibrary["bucket_templates"];
  defaultTemplate: string;
};

export function BudgetCatalogSettingsSection({
  readOnly = false,
  onDirtyChange,
  onBindActions,
}: SettingsSectionBindings) {
  const { user } = useAuth();
  const [tab, setTab] = useState<CatalogTab>("codes");
  const [library, setLibrary] = useState<BudgetLibrary>(defaultBudgetLibrary);
  const [codes, setCodes] = useState<CostCodeRecord[]>([]);
  const [classes, setClasses] = useState<CostClassRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const trackData = useMemo<TrackData>(
    () => ({
      codes,
      classes,
      templates: library.bucket_templates,
      defaultTemplate: library.default_bucket_template,
    }),
    [codes, classes, library.bucket_templates, library.default_bucket_template],
  );
  const ready = !loading && Boolean(user?.id);
  const catalogDirtyRef = useRef(false);
  const keywordsDirtyRef = useRef(false);
  const keywordsActionsRef = useRef<SettingsSectionActions | null>(null);
  const autoPushDirtyRef = useRef(false);
  const autoPushActionsRef = useRef<SettingsSectionActions | null>(null);
  const publishDirty = useCallback(() => {
    onDirtyChange?.(catalogDirtyRef.current || keywordsDirtyRef.current || autoPushDirtyRef.current);
  }, [onDirtyChange]);
  const onCatalogDirty = useCallback(
    (dirty: boolean) => {
      catalogDirtyRef.current = dirty;
      publishDirty();
    },
    [publishDirty],
  );
  const onKeywordsDirty = useCallback(
    (dirty: boolean) => {
      keywordsDirtyRef.current = dirty;
      publishDirty();
    },
    [publishDirty],
  );
  const onAutoPushDirty = useCallback(
    (dirty: boolean) => {
      autoPushDirtyRef.current = dirty;
      publishDirty();
    },
    [publishDirty],
  );
  const bindKeywords = useCallback((actions: SettingsSectionActions) => {
    keywordsActionsRef.current = actions;
  }, []);
  const bindAutoPush = useCallback((actions: SettingsSectionActions) => {
    autoPushActionsRef.current = actions;
  }, []);
  const { markSaved, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onCatalogDirty);

  const reload = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const lib = await loadBudgetLibrary(user.id);
      setLibrary(lib);
      setCodes([...lib.cost_codes]);
      setClasses([...lib.cost_classes]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load budget catalog");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const persist = useCallback(async (): Promise<boolean> => {
    if (!user?.id || readOnly) return false;
    setSaving(true);
    setMessage(null);
    setError(null);
    const next: BudgetLibrary = {
      ...library,
      cost_codes: dedupeCostCodeRecords(codes),
      cost_classes: dedupeCostClassesByClass(classes),
    };
    const err = await saveBudgetLibrary(user.id, next);
    setSaving(false);
    if (err) {
      setError(err);
      return false;
    }
    setLibrary(next);
    setCodes([...next.cost_codes]);
    setClasses([...next.cost_classes]);
    markSaved();
    setMessage("Budget catalog saved for everyone.");
    return true;
  }, [user?.id, readOnly, library, codes, classes, markSaved]);

  const saveAll = useCallback(async (): Promise<boolean> => {
    if (catalogDirtyRef.current || getIsDirty()) {
      const ok = await persist();
      if (!ok) return false;
    }
    if (keywordsDirtyRef.current || keywordsActionsRef.current?.getIsDirty()) {
      const ok = await keywordsActionsRef.current?.save();
      if (!ok) return false;
    }
    if (autoPushDirtyRef.current || autoPushActionsRef.current?.getIsDirty()) {
      const ok = await autoPushActionsRef.current?.save();
      if (!ok) return false;
    }
    return true;
  }, [getIsDirty, persist]);

  const discardAll = useCallback(() => {
    void reload();
    void keywordsActionsRef.current?.discard();
    void autoPushActionsRef.current?.discard();
  }, [reload]);

  const getAnyDirty = useCallback(
    () =>
      catalogDirtyRef.current ||
      keywordsDirtyRef.current ||
      autoPushDirtyRef.current ||
      getIsDirty() ||
      (keywordsActionsRef.current?.getIsDirty() ?? false) ||
      (autoPushActionsRef.current?.getIsDirty() ?? false),
    [getIsDirty],
  );

  useEffect(() => {
    onBindActions?.({
      save: saveAll,
      discard: discardAll,
      getIsDirty: getAnyDirty,
    });
  }, [onBindActions, saveAll, discardAll, getAnyDirty]);

  if (loading) return <p className="muted">Loading budget catalog…</p>;

  return (
    <div className="stack">
      {readOnly && <SharedSettingsNotice />}
      <p className="muted small">
        Company cost codes, classes, bucket templates, GC schedule keywords, and Budget Maker Auto-push keywords.
      </p>

      {(error || message) && (
        <div className={`banner ${error ? "banner-error" : "banner-ok"}`}>{error ?? message}</div>
      )}

      <div className="budget-settings-tabs" role="tablist" aria-label="Budget catalog">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`budget-settings-tab${tab === item.id ? " budget-settings-tab--active" : ""}`}
            onClick={() => {
              setTab(item.id);
              setError(null);
              setMessage(null);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="budget-settings-tab-body">
        {tab === "codes" && (
          <BudgetCostCodesPanel
            codes={codes}
            onCodesChange={readOnly ? () => undefined : setCodes}
            onClassesChange={readOnly ? () => undefined : setClasses}
            onError={setError}
          />
        )}
        {tab === "classes" && (
          <BudgetCostClassesPanel
            classes={classes}
            onClassesChange={readOnly ? () => undefined : setClasses}
            onError={setError}
          />
        )}
        {tab === "templates" && (
          <BudgetTemplatesPanel
            library={{ ...library, cost_codes: codes, cost_classes: classes }}
            readOnly={readOnly}
            onError={setError}
            onLibraryChange={(next) => {
              setLibrary(next);
              setError(null);
              setMessage(null);
            }}
          />
        )}
        <div hidden={tab !== "keywords"}>
          <CostCodeKeywordsSettingsSection
            embedded
            readOnly={readOnly}
            onDirtyChange={readOnly ? undefined : onKeywordsDirty}
            onBindActions={readOnly ? undefined : bindKeywords}
          />
        </div>
        <div hidden={tab !== "auto-push"}>
          <AutoPushKeywordsSettingsSection
            embedded
            readOnly={readOnly}
            onDirtyChange={readOnly ? undefined : onAutoPushDirty}
            onBindActions={readOnly ? undefined : bindAutoPush}
          />
        </div>
      </div>

      {!readOnly && tab !== "keywords" && tab !== "auto-push" && (
        <div className="row-gap wrap">
          <button type="button" className="btn btn-primary" disabled={saving} onClick={() => void persist()}>
            {saving ? "Saving…" : "Save budget catalog"}
          </button>
        </div>
      )}
    </div>
  );
}
