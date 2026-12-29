import { loadRawUserSettings, patchOrgSettings, removeUserSettingsKeys } from "./budgetLibrary.js";
import {
  BUDGET_AUTO_PUSH_KEYWORDS_KEY,
  budgetAutoPushKeywordEntries,
  defaultBudgetAutoPushKeywordEntries,
  normalizeBudgetAutoPushKeywords,
  setActiveBudgetAutoPushKeywords,
  type BudgetAutoPushKeywordEntry,
} from "./budgetAutoPushKeywords.js";

let loadPromise: Promise<BudgetAutoPushKeywordEntry[]> | null = null;
let loaded = false;

export async function loadBudgetAutoPushKeywords(userId?: string | null): Promise<BudgetAutoPushKeywordEntry[]> {
  if (loaded) return budgetAutoPushKeywordEntries();
  if (!userId) return budgetAutoPushKeywordEntries();
  if (!loadPromise) {
    loadPromise = loadRawUserSettings(userId)
      .then((raw) => {
        const custom = normalizeBudgetAutoPushKeywords(raw[BUDGET_AUTO_PUSH_KEYWORDS_KEY]);
        const entries = custom && custom.length ? custom : defaultBudgetAutoPushKeywordEntries();
        setActiveBudgetAutoPushKeywords(entries);
        loaded = true;
        return entries;
      })
      .catch(() => {
        const entries = defaultBudgetAutoPushKeywordEntries();
        setActiveBudgetAutoPushKeywords(entries);
        loaded = true;
        return entries;
      });
  }
  return loadPromise;
}

export async function loadBudgetAutoPushKeywordSettingsDraft(userId: string): Promise<{
  entries: BudgetAutoPushKeywordEntry[];
  usingCustom: boolean;
}> {
  const raw = await loadRawUserSettings(userId);
  const custom = normalizeBudgetAutoPushKeywords(raw[BUDGET_AUTO_PUSH_KEYWORDS_KEY]);
  if (custom && custom.length) return { entries: custom, usingCustom: true };
  return { entries: defaultBudgetAutoPushKeywordEntries(), usingCustom: false };
}

export async function saveBudgetAutoPushKeywords(
  userId: string,
  entries: BudgetAutoPushKeywordEntry[],
): Promise<string | null> {
  const next = normalizeBudgetAutoPushKeywords(entries) ?? [];
  const err = await patchOrgSettings(userId, { [BUDGET_AUTO_PUSH_KEYWORDS_KEY]: next });
  if (!err) {
    setActiveBudgetAutoPushKeywords(next.length ? next : defaultBudgetAutoPushKeywordEntries());
    loaded = true;
    loadPromise = null;
  }
  return err;
}

export async function resetBudgetAutoPushKeywords(userId: string): Promise<string | null> {
  const err = await removeUserSettingsKeys(userId, [BUDGET_AUTO_PUSH_KEYWORDS_KEY]);
  if (!err) {
    setActiveBudgetAutoPushKeywords(null);
    loaded = false;
    loadPromise = null;
  }
  return err;
}
