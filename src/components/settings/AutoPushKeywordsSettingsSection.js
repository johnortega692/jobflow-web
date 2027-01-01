import { jsx, jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  loadBudgetAutoPushKeywordSettingsDraft,
  resetBudgetAutoPushKeywords,
  saveBudgetAutoPushKeywords
} from "../../lib/budgetAutoPushKeywordSettings";
import { defaultBudgetAutoPushKeywordEntries } from "../../lib/budgetAutoPushKeywords";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
function toRows(entries) {
  return entries.map((entry) => ({
    costCode: entry.costCode,
    keywords: entry.keywords.join(", "),
    categoryKeywords: entry.categoryKeywords.join(", ")
  }));
}
function splitKeywords(value) {
  return value.split(/[,;\n]/).map((part) => part.trim()).filter(Boolean);
}
function AutoPushKeywordsSettingsSection({
  readOnly = false,
  embedded = false,
  onDirtyChange,
  onBindActions
}) {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [usingCustom, setUsingCustom] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const trackData = useMemo(() => ({ rows, usingCustom }), [rows, usingCustom]);
  const ready = !loading && Boolean(user?.id);
  const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);
  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    void loadBudgetAutoPushKeywordSettingsDraft(user.id).then((draft) => {
      setRows(toRows(draft.entries));
      setUsingCustom(draft.usingCustom);
    }).catch((e) => setError(e instanceof Error ? e.message : "Could not load Auto-push keywords")).finally(() => setLoading(false));
  }, [user?.id]);
  const persist = useCallback(async () => {
    if (!user?.id) return false;
    setSaving(true);
    setMessage(null);
    setError(null);
    const next = rows.map((row) => ({
      costCode: row.costCode.trim(),
      keywords: splitKeywords(row.keywords),
      categoryKeywords: splitKeywords(row.categoryKeywords)
    })).filter((row) => row.costCode && (row.keywords.length || row.categoryKeywords.length));
    if (!next.length) {
      setSaving(false);
      setError("Add a cost code and at least one keyword before saving.");
      return false;
    }
    const err = await saveBudgetAutoPushKeywords(user.id, next);
    setSaving(false);
    if (err) {
      setError(err);
      return false;
    }
    setRows(toRows(next));
    setUsingCustom(true);
    markSaved();
    setMessage("Auto-push keywords saved. Open Budget Maker and run Auto-push to apply them.");
    return true;
  }, [markSaved, rows, user?.id]);
  useEffect(() => {
    if (!ready || !onBindActions || readOnly) return;
    onBindActions({
      save: persist,
      discard: () => {
        const snapshot = readBaseline();
        if (snapshot) {
          setRows(snapshot.rows);
          setUsingCustom(snapshot.usingCustom);
        }
        setError(null);
        setMessage(null);
      },
      getIsDirty
    });
  }, [getIsDirty, onBindActions, persist, readBaseline, readOnly, ready]);
  async function onSave(event) {
    event.preventDefault();
    await persist();
  }
  async function onReset() {
    if (!user?.id || readOnly) return;
    setResetting(true);
    setMessage(null);
    setError(null);
    const err = await resetBudgetAutoPushKeywords(user.id);
    setResetting(false);
    if (err) {
      setError(err);
      return;
    }
    setRows(toRows(defaultBudgetAutoPushKeywordEntries()));
    setUsingCustom(false);
    markSaved();
    setMessage("Restored the built-in Auto-push keywords.");
  }
  function moveRow(index, direction) {
    setRows((list) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= list.length) return list;
      const next = [...list];
      const [row] = next.splice(index, 1);
      next.splice(nextIndex, 0, row);
      return next;
    });
  }
  if (loading) return /* @__PURE__ */ jsx("p", { className: "muted", children: "Loading Auto-push keywords\u2026" });
  if (!user?.id) return null;
  return /* @__PURE__ */ jsxs("form", { className: "stack", onSubmit: (e) => void onSave(e), children: [
    readOnly && !embedded && /* @__PURE__ */ jsx(SharedSettingsNotice, {}),
    /* @__PURE__ */ jsxs("div", { children: [
      !embedded && /* @__PURE__ */ jsx("h2", { children: "Auto-push keywords" }),
      /* @__PURE__ */ jsx("p", { className: "muted small", children: "Words Budget Maker Auto-push uses to assign a line to a cost code. Rows are checked from top to bottom. A line matches when its description contains a description keyword, or its category contains a category keyword. The first matching row whose cost code is in the current buckets wins. Put a comma between separate keywords. A phrase such as walking paint stays one keyword. A semicolon or a new line also separates keywords. Shared company-wide." }),
      /* @__PURE__ */ jsxs("p", { className: "muted small", children: [
        usingCustom ? "Using your saved library." : "Using the built-in list until you save changes.",
        " ",
        rows.length,
        " keyword ",
        rows.length === 1 ? "row" : "rows",
        "."
      ] })
    ] }),
    error && /* @__PURE__ */ jsx("div", { className: "banner banner-error", children: error }),
    message && /* @__PURE__ */ jsx("div", { className: "banner banner-ok", children: message }),
    /* @__PURE__ */ jsx("div", { className: "table-wrap", children: /* @__PURE__ */ jsxs("table", { className: "data-table", children: [
      /* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("th", { children: "Cost code" }),
        /* @__PURE__ */ jsx("th", { children: "Description keywords" }),
        /* @__PURE__ */ jsx("th", { children: "Category keywords" }),
        /* @__PURE__ */ jsx("th", {})
      ] }) }),
      /* @__PURE__ */ jsx("tbody", { children: rows.map((row, i) => /* @__PURE__ */ jsxs("tr", { children: [
        /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(
          "input",
          {
            value: row.costCode,
            disabled: readOnly,
            "aria-label": `Auto-push cost code ${i + 1}`,
            placeholder: "901",
            onChange: (e) => setRows((list) => list.map((item, j) => j === i ? { ...item, costCode: e.target.value } : item))
          }
        ) }),
        /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(
          "input",
          {
            value: row.keywords,
            disabled: readOnly,
            "aria-label": `Auto-push description keywords ${i + 1}`,
            placeholder: "walking paint, wall paint",
            onChange: (e) => setRows((list) => list.map((item, j) => j === i ? { ...item, keywords: e.target.value } : item))
          }
        ) }),
        /* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx(
          "input",
          {
            value: row.categoryKeywords,
            disabled: readOnly,
            "aria-label": `Auto-push category keywords ${i + 1}`,
            placeholder: "material",
            onChange: (e) => setRows(
              (list) => list.map((item, j) => j === i ? { ...item, categoryKeywords: e.target.value } : item)
            )
          }
        ) }),
        /* @__PURE__ */ jsxs("td", { className: "paint-catalog-row-actions", children: [
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              className: "btn btn-ghost btn-sm",
              disabled: readOnly || i === 0,
              onClick: () => moveRow(i, -1),
              children: "Up"
            }
          ),
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              className: "btn btn-ghost btn-sm",
              disabled: readOnly || i === rows.length - 1,
              onClick: () => moveRow(i, 1),
              children: "Down"
            }
          ),
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              className: "btn btn-ghost btn-sm",
              disabled: readOnly,
              onClick: () => setRows((list) => list.filter((_, j) => j !== i)),
              children: "Remove"
            }
          )
        ] })
      ] }, `auto-push-keyword-${i}`)) })
    ] }) }),
    /* @__PURE__ */ jsxs("div", { className: "row-gap wrap", children: [
      /* @__PURE__ */ jsx(
        "button",
        {
          type: "button",
          className: "btn btn-secondary",
          disabled: readOnly,
          onClick: () => setRows((list) => [...list, { costCode: "", keywords: "", categoryKeywords: "" }]),
          children: "Add keyword"
        }
      ),
      /* @__PURE__ */ jsx("button", { type: "button", className: "btn btn-ghost", disabled: readOnly || resetting, onClick: () => void onReset(), children: resetting ? "Resetting\u2026" : "Reset to defaults" }),
      !readOnly && /* @__PURE__ */ jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving\u2026" : "Save keywords" })
    ] })
  ] });
}
export {
  AutoPushKeywordsSettingsSection
};
