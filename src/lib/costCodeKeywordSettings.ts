import { loadRawUserSettings, patchOrgSettings, removeUserSettingsKeys } from "./budgetLibrary.js";
import {
  COST_CODE_KEYWORDS_KEY,
  costCodeKeywordEntries,
  defaultCostCodeKeywordEntries,
  normalizeCostCodeKeywords,
  setActiveCostCodeKeywords,
  type CostCodeKeywordEntry,
} from "./costCodeKeywords.js";

let loadPromise: Promise<CostCodeKeywordEntry[]> | null = null;
let loaded = false;

export async function loadCostCodeKeywords(userId?: string | null): Promise<CostCodeKeywordEntry[]> {
  if (loaded) return costCodeKeywordEntries();
  if (!userId) return costCodeKeywordEntries();
  if (!loadPromise) {
    loadPromise = loadRawUserSettings(userId)
      .then((raw) => {
        const custom = normalizeCostCodeKeywords(raw[COST_CODE_KEYWORDS_KEY]);
        const entries = custom && custom.length ? custom : defaultCostCodeKeywordEntries();
        setActiveCostCodeKeywords(entries);
        loaded = true;
        return entries;
      })
      .catch(() => {
        const entries = defaultCostCodeKeywordEntries();
        setActiveCostCodeKeywords(entries);
        loaded = true;
        return entries;
      });
  }
  return loadPromise;
}

export async function loadCostCodeKeywordSettingsDraft(userId: string): Promise<{
  entries: CostCodeKeywordEntry[];
  usingCustom: boolean;
}> {
  const raw = await loadRawUserSettings(userId);
  const custom = normalizeCostCodeKeywords(raw[COST_CODE_KEYWORDS_KEY]);
  if (custom && custom.length) return { entries: custom, usingCustom: true };
  return { entries: defaultCostCodeKeywordEntries(), usingCustom: false };
}

export async function saveCostCodeKeywords(userId: string, entries: CostCodeKeywordEntry[]): Promise<string | null> {
  const next = normalizeCostCodeKeywords(entries) ?? [];
  const err = await patchOrgSettings(userId, { [COST_CODE_KEYWORDS_KEY]: next });
  if (!err) {
    setActiveCostCodeKeywords(next.length ? next : defaultCostCodeKeywordEntries());
    loaded = true;
    loadPromise = null;
  }
  return err;
}

export async function resetCostCodeKeywords(userId: string): Promise<string | null> {
  const err = await removeUserSettingsKeys(userId, [COST_CODE_KEYWORDS_KEY]);
  if (!err) {
    setActiveCostCodeKeywords(null);
    loaded = false;
    loadPromise = null;
  }
  return err;
}
