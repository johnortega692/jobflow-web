import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  loadBudgetAutoPushKeywordSettingsDraft,
  resetBudgetAutoPushKeywords,
  saveBudgetAutoPushKeywords,
} from "../../lib/budgetAutoPushKeywordSettings";
import { defaultBudgetAutoPushKeywordEntries } from "../../lib/budgetAutoPushKeywords";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import type { SettingsSectionBindings } from "./settingsSectionTypes";
import { SharedSettingsNotice } from "./SharedSettingsNotice";

type KeywordRow = {
  costCode: string;
  keywords: string;
  categoryKeywords: string;
};

type TrackData = {
  rows: KeywordRow[];
  usingCustom: boolean;
};

function toRows(entries: { costCode: string; keywords: string[]; categoryKeywords: string[] }[]): KeywordRow[] {
  return entries.map((entry) => ({
    costCode: entry.costCode,
    keywords: entry.keywords.join(", "),
    categoryKeywords: entry.categoryKeywords.join(", "),
  }));
}

function splitKeywords(value: string): string[] {
  return value.split(/[,;\n]/).map((part) => part.trim()).filter(Boolean);
}

export function AutoPushKeywordsSettingsSection({
  readOnly = false,
  embedded = false,
  onDirtyChange,
  onBindActions,
}: SettingsSectionBindings & { embedded?: boolean }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<KeywordRow[]>([]);
  const [usingCustom, setUsingCustom] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const trackData = useMemo<TrackData>(() => ({ rows, usingCustom }), [rows, usingCustom]);
  const ready = !loading && Boolean(user?.id);
  const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);

  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    void loadBudgetAutoPushKeywordSettingsDraft(user.id)
      .then((draft) => {
        setRows(toRows(draft.entries));
        setUsingCustom(draft.usingCustom);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load Auto-push keywords"))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const persist = useCallback(async (): Promise<boolean> => {
    if (!user?.id) return false;
    setSaving(true);
    setMessage(null);
    setError(null);
    const next = rows
      .map((row) => ({
        costCode: row.costCode.trim(),
        keywords: splitKeywords(row.keywords),
        categoryKeywords: splitKeywords(row.categoryKeywords),
      }))
      .filter((row) => row.costCode && (row.keywords.length || row.categoryKeywords.length));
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
      getIsDirty,
    });
  }, [getIsDirty, onBindActions, persist, readBaseline, readOnly, ready]);

  async function onSave(event: FormEvent) {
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

  function moveRow(index: number, direction: -1 | 1) {
    setRows((list) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= list.length) return list;
      const next = [...list];
      const [row] = next.splice(index, 1);
      next.splice(nextIndex, 0, row!);
      return next;
    });
  }

  if (loading) return <p className="muted">Loading Auto-push keywords…</p>;
  if (!user?.id) return null;

  return (
    <form className="stack" onSubmit={(e) => void onSave(e)}>
      {readOnly && !embedded && <SharedSettingsNotice />}
      <div>
        {!embedded && <h2>Auto-push keywords</h2>}
        <p className="muted small">
          Words Budget Maker Auto-push uses to assign a line to a cost code. Rows are checked from top to bottom.
          A line matches when its description contains a description keyword, or its category contains a category
          keyword. The first matching row whose cost code is in the current buckets wins. Put a comma between
          separate keywords. A phrase such as walking paint stays one keyword. A semicolon or a new line also
          separates keywords. Shared company-wide.
        </p>
        <p className="muted small">
          {usingCustom ? "Using your saved library." : "Using the built-in list until you save changes."}{" "}
          {rows.length} keyword {rows.length === 1 ? "row" : "rows"}.
        </p>
      </div>

      {error && <div className="banner banner-error">{error}</div>}
      {message && <div className="banner banner-ok">{message}</div>}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Cost code</th>
              <th>Description keywords</th>
              <th>Category keywords</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={`auto-push-keyword-${i}`}>
                <td>
                  <input
                    value={row.costCode}
                    disabled={readOnly}
                    aria-label={`Auto-push cost code ${i + 1}`}
                    placeholder="901"
                    onChange={(e) =>
                      setRows((list) => list.map((item, j) => (j === i ? { ...item, costCode: e.target.value } : item)))
                    }
                  />
                </td>
                <td>
                  <input
                    value={row.keywords}
                    disabled={readOnly}
                    aria-label={`Auto-push description keywords ${i + 1}`}
                    placeholder="walking paint, wall paint"
                    onChange={(e) =>
                      setRows((list) => list.map((item, j) => (j === i ? { ...item, keywords: e.target.value } : item)))
                    }
                  />
                </td>
                <td>
                  <input
                    value={row.categoryKeywords}
                    disabled={readOnly}
                    aria-label={`Auto-push category keywords ${i + 1}`}
                    placeholder="material"
                    onChange={(e) =>
                      setRows((list) =>
                        list.map((item, j) => (j === i ? { ...item, categoryKeywords: e.target.value } : item)),
                      )
                    }
                  />
                </td>
                <td className="paint-catalog-row-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={readOnly || i === 0}
                    onClick={() => moveRow(i, -1)}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={readOnly || i === rows.length - 1}
                    onClick={() => moveRow(i, 1)}
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={readOnly}
                    onClick={() => setRows((list) => list.filter((_, j) => j !== i))}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="row-gap wrap">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={readOnly}
          onClick={() => setRows((list) => [...list, { costCode: "", keywords: "", categoryKeywords: "" }])}
        >
          Add keyword
        </button>
        <button type="button" className="btn btn-ghost" disabled={readOnly || resetting} onClick={() => void onReset()}>
          {resetting ? "Resetting…" : "Reset to defaults"}
        </button>
        {!readOnly && (
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save keywords"}
          </button>
        )}
      </div>
    </form>
  );
}
