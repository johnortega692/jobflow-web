import { loadRawUserSettings, patchOrgSettings, removeUserSettingsKeys } from "./budgetLibrary.js";
import {
  BUDGET_AUTO_PUSH_KEYWORDS_KEY,
  budgetAutoPushKeywordEntries,
  defaultBudgetAutoPushKeywordEntries,
  normalizeBudgetAutoPushKeywords,
  setActiveBudgetAutoPushKeywords
} from "./budgetAutoPushKeywords.js";
let loadPromise = null;
let loaded = false;
async function loadBudgetAutoPushKeywords(userId) {
  if (loaded) return budgetAutoPushKeywordEntries();
  if (!userId) return budgetAutoPushKeywordEntries();
  if (!loadPromise) {
    loadPromise = loadRawUserSettings(userId).then((raw) => {
      const custom = normalizeBudgetAutoPushKeywords(raw[BUDGET_AUTO_PUSH_KEYWORDS_KEY]);
      const entries = custom && custom.length ? custom : defaultBudgetAutoPushKeywordEntries();
      setActiveBudgetAutoPushKeywords(entries);
      loaded = true;
      return entries;
    }).catch(() => {
      const entries = defaultBudgetAutoPushKeywordEntries();
      setActiveBudgetAutoPushKeywords(entries);
      loaded = true;
      return entries;
    });
  }
  return loadPromise;
}
async function loadBudgetAutoPushKeywordSettingsDraft(userId) {
  const raw = await loadRawUserSettings(userId);
  const custom = normalizeBudgetAutoPushKeywords(raw[BUDGET_AUTO_PUSH_KEYWORDS_KEY]);
  if (custom && custom.length) return { entries: custom, usingCustom: true };
  return { entries: defaultBudgetAutoPushKeywordEntries(), usingCustom: false };
}
async function saveBudgetAutoPushKeywords(userId, entries) {
  const next = normalizeBudgetAutoPushKeywords(entries) ?? [];
  const err = await patchOrgSettings(userId, { [BUDGET_AUTO_PUSH_KEYWORDS_KEY]: next });
  if (!err) {
    setActiveBudgetAutoPushKeywords(next.length ? next : defaultBudgetAutoPushKeywordEntries());
    loaded = true;
    loadPromise = null;
  }
  return err;
}
async function resetBudgetAutoPushKeywords(userId) {
  const err = await removeUserSettingsKeys(userId, [BUDGET_AUTO_PUSH_KEYWORDS_KEY]);
  if (!err) {
    setActiveBudgetAutoPushKeywords(null);
    loaded = false;
    loadPromise = null;
  }
  return err;
}
export {
  loadBudgetAutoPushKeywordSettingsDraft,
  loadBudgetAutoPushKeywords,
  resetBudgetAutoPushKeywords,
  saveBudgetAutoPushKeywords
};
