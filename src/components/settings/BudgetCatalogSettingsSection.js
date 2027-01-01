import { jsx, jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BudgetCostClassesPanel } from "../budget/BudgetCostClassesPanel";
import { BudgetCostCodesPanel } from "../budget/BudgetCostCodesPanel";
import { BudgetTemplatesPanel } from "../budget/BudgetTemplatesPanel";
import { useAuth } from "../../contexts/AuthContext";
import { loadBudgetLibrary, saveBudgetLibrary } from "../../lib/budgetLibrary";
import { dedupeCostClassesByClass, dedupeCostCodeRecords } from "../../lib/budgetMakerCore";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import {
  defaultBudgetLibrary
} from "../../types/budgetMaker";
import { AutoPushKeywordsSettingsSection } from "./AutoPushKeywordsSettingsSection";
import { CostCodeKeywordsSettingsSection } from "./CostCodeKeywordsSettingsSection";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
const TABS = [
  { id: "codes", label: "Cost codes" },
  { id: "classes", label: "Cost classes" },
  { id: "templates", label: "Templates" },
  { id: "keywords", label: "Cost code keywords" },
  { id: "auto-push", label: "Auto-push keywords" }
];
function BudgetCatalogSettingsSection({
  readOnly = false,
  onDirtyChange,
  onBindActions
}) {
  const { user } = useAuth();
  const [tab, setTab] = useState("codes");
  const [library, setLibrary] = useState(defaultBudgetLibrary);
  const [codes, setCodes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const trackData = useMemo(
    () => ({
      codes,
      classes,
      templates: library.bucket_templates,
      defaultTemplate: library.default_bucket_template
    }),
    [codes, classes, library.bucket_templates, library.default_bucket_template]
  );
  const ready = !loading && Boolean(user?.id);
  const catalogDirtyRef = useRef(false);
  const keywordsDirtyRef = useRef(false);
  const keywordsActionsRef = useRef(null);
  const autoPushDirtyRef = useRef(false);
  const autoPushActionsRef = useRef(null);
  const publishDirty = useCallback(() => {
    onDirtyChange?.(catalogDirtyRef.current || keywordsDirtyRef.current || autoPushDirtyRef.current);
  }, [onDirtyChange]);
  const onCatalogDirty = useCallback(
    (dirty) => {
      catalogDirtyRef.current = dirty;
      publishDirty();
    },
    [publishDirty]
  );
  const onKeywordsDirty = useCallback(
    (dirty) => {
      keywordsDirtyRef.current = dirty;
      publishDirty();
    },
    [publishDirty]
  );
  const onAutoPushDirty = useCallback(
    (dirty) => {
      autoPushDirtyRef.current = dirty;
      publishDirty();
    },
    [publishDirty]
  );
  const bindKeywords = useCallback((actions) => {
    keywordsActionsRef.current = actions;
  }, []);
  const bindAutoPush = useCallback((actions) => {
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
  const persist = useCallback(async () => {
    if (!user?.id || readOnly) return false;
    setSaving(true);
    setMessage(null);
    setError(null);
    const next = {
      ...library,
      cost_codes: dedupeCostCodeRecords(codes),
      cost_classes: dedupeCostClassesByClass(classes)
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
  const saveAll = useCallback(async () => {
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
    () => catalogDirtyRef.current || keywordsDirtyRef.current || autoPushDirtyRef.current || getIsDirty() || (keywordsActionsRef.current?.getIsDirty() ?? false) || (autoPushActionsRef.current?.getIsDirty() ?? false),
    [getIsDirty]
  );
  useEffect(() => {
    onBindActions?.({
      save: saveAll,
      discard: discardAll,
      getIsDirty: getAnyDirty
    });
  }, [onBindActions, saveAll, discardAll, getAnyDirty]);
  if (loading) return /* @__PURE__ */ jsx("p", { className: "muted", children: "Loading budget catalog\u2026" });
  return /* @__PURE__ */ jsxs("div", { className: "stack", children: [
    readOnly && /* @__PURE__ */ jsx(SharedSettingsNotice, {}),
    /* @__PURE__ */ jsx("p", { className: "muted small", children: "Company cost codes, classes, bucket templates, GC schedule keywords, and Budget Maker Auto-push keywords." }),
    (error || message) && /* @__PURE__ */ jsx("div", { className: `banner ${error ? "banner-error" : "banner-ok"}`, children: error ?? message }),
    /* @__PURE__ */ jsx("div", { className: "budget-settings-tabs", role: "tablist", "aria-label": "Budget catalog", children: TABS.map((item) => /* @__PURE__ */ jsx(
      "button",
      {
        type: "button",
        role: "tab",
        "aria-selected": tab === item.id,
        className: `budget-settings-tab${tab === item.id ? " budget-settings-tab--active" : ""}`,
        onClick: () => {
          setTab(item.id);
          setError(null);
          setMessage(null);
        },
        children: item.label
      },
      item.id
    )) }),
    /* @__PURE__ */ jsxs("div", { className: "budget-settings-tab-body", children: [
      tab === "codes" && /* @__PURE__ */ jsx(
        BudgetCostCodesPanel,
        {
          codes,
          onCodesChange: readOnly ? () => void 0 : setCodes,
          onClassesChange: readOnly ? () => void 0 : setClasses,
          onError: setError
        }
      ),
      tab === "classes" && /* @__PURE__ */ jsx(
        BudgetCostClassesPanel,
        {
          classes,
          onClassesChange: readOnly ? () => void 0 : setClasses,
          onError: setError
        }
      ),
      tab === "templates" && /* @__PURE__ */ jsx(
        BudgetTemplatesPanel,
        {
          library: { ...library, cost_codes: codes, cost_classes: classes },
          readOnly,
          onError: setError,
          onLibraryChange: (next) => {
            setLibrary(next);
            setError(null);
            setMessage(null);
          }
        }
      ),
      /* @__PURE__ */ jsx("div", { hidden: tab !== "keywords", children: /* @__PURE__ */ jsx(
        CostCodeKeywordsSettingsSection,
        {
          embedded: true,
          readOnly,
          onDirtyChange: readOnly ? void 0 : onKeywordsDirty,
          onBindActions: readOnly ? void 0 : bindKeywords
        }
      ) }),
      /* @__PURE__ */ jsx("div", { hidden: tab !== "auto-push", children: /* @__PURE__ */ jsx(
        AutoPushKeywordsSettingsSection,
        {
          embedded: true,
          readOnly,
          onDirtyChange: readOnly ? void 0 : onAutoPushDirty,
          onBindActions: readOnly ? void 0 : bindAutoPush
        }
      ) })
    ] }),
    !readOnly && tab !== "keywords" && tab !== "auto-push" && /* @__PURE__ */ jsx("div", { className: "row-gap wrap", children: /* @__PURE__ */ jsx("button", { type: "button", className: "btn btn-primary", disabled: saving, onClick: () => void persist(), children: saving ? "Saving\u2026" : "Save budget catalog" }) })
  ] });
}
export {
  BudgetCatalogSettingsSection
};
