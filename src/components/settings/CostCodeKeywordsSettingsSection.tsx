import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  loadCostCodeKeywordSettingsDraft,
  resetCostCodeKeywords,
  saveCostCodeKeywords,
} from "../../lib/costCodeKeywordSettings";
import { defaultCostCodeKeywordEntries } from "../../lib/costCodeKeywords";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import type { SettingsSectionBindings } from "./settingsSectionTypes";
import { SharedSettingsNotice } from "./SharedSettingsNotice";

type KeywordRow = {
  costCode: string;
  keywords: string;
};

type TrackData = {
  rows: KeywordRow[];
  usingCustom: boolean;
};

function toRows(entries: { costCode: string; keywords: string[] }[]): KeywordRow[] {
  return entries.map((entry) => ({
    costCode: entry.costCode,
    keywords: entry.keywords.join(", "),
  }));
}

export function CostCodeKeywordsSettingsSection({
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
    void loadCostCodeKeywordSettingsDraft(user.id)
      .then((draft) => {
        setRows(toRows(draft.entries));
        setUsingCustom(draft.usingCustom);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load cost code keywords"))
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
        keywords: row.keywords.split(/[,;\n]/).map((part) => part.trim()).filter(Boolean),
      }))
      .filter((row) => row.costCode && row.keywords.length);
    if (!next.length) {
      setSaving(false);
      setError("Add a cost code and at least one keyword before saving.");
      return false;
    }
    const err = await saveCostCodeKeywords(user.id, next);
    setSaving(false);
    if (err) {
      setError(err);
      return false;
    }
    setRows(toRows(next));
    setUsingCustom(true);
    markSaved();
    setMessage("Cost code keywords saved. Re-import the GC schedule, or use Refresh from budget, to apply them.");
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
    const err = await resetCostCodeKeywords(user.id);
    setResetting(false);
    if (err) {
      setError(err);
      return;
    }
    setRows(toRows(defaultCostCodeKeywordEntries()));
    setUsingCustom(false);
    markSaved();
    setMessage("Restored the built-in cost code keywords.");
  }

  if (loading) return <p className="muted">Loading cost code keywords…</p>;
  if (!user?.id) return null;

  return (
    <form className="stack" onSubmit={(e) => void onSave(e)}>
      {readOnly && !embedded && <SharedSettingsNotice />}
      <div>
        {!embedded && <h2>Cost code keywords</h2>}
        <p className="muted small">
          Words the GC schedule uses for a cost code. A row matches when the cost code title contains every word
          you enter, or when you enter the cost code number. Shared company-wide.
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
              <th>Keywords</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={`keyword-${i}`}>
                <td>
                  <input
                    value={row.costCode}
                    disabled={readOnly}
                    aria-label={`Cost code ${i + 1}`}
                    placeholder="overhead > exposed"
                    onChange={(e) =>
                      setRows((list) => list.map((item, j) => (j === i ? { ...item, costCode: e.target.value } : item)))
                    }
                  />
                </td>
                <td>
                  <input
                    value={row.keywords}
                    disabled={readOnly}
                    aria-label={`Keywords ${i + 1}`}
                    placeholder="exposed structure, oh exposed"
                    onChange={(e) =>
                      setRows((list) => list.map((item, j) => (j === i ? { ...item, keywords: e.target.value } : item)))
                    }
                  />
                </td>
                <td className="paint-catalog-row-actions">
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
          onClick={() => setRows((list) => [...list, { costCode: "", keywords: "" }])}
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
