import { loadRawUserSettings, patchOrgSettings, removeUserSettingsKeys } from "./budgetLibrary.js";
import { COST_CODE_KEYWORDS_KEY, costCodeKeywordEntries, defaultCostCodeKeywordEntries, normalizeCostCodeKeywords, setActiveCostCodeKeywords, } from "./costCodeKeywords.js";
let loadPromise = null;
let loaded = false;
export async function loadCostCodeKeywords(userId) {
    if (loaded)
        return costCodeKeywordEntries();
    if (!userId)
        return costCodeKeywordEntries();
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
export async function loadCostCodeKeywordSettingsDraft(userId) {
    const raw = await loadRawUserSettings(userId);
    const custom = normalizeCostCodeKeywords(raw[COST_CODE_KEYWORDS_KEY]);
    if (custom && custom.length)
        return { entries: custom, usingCustom: true };
    return { entries: defaultCostCodeKeywordEntries(), usingCustom: false };
}
export async function saveCostCodeKeywords(userId, entries) {
    const next = normalizeCostCodeKeywords(entries) ?? [];
    const err = await patchOrgSettings(userId, { [COST_CODE_KEYWORDS_KEY]: next });
    if (!err) {
        setActiveCostCodeKeywords(next.length ? next : defaultCostCodeKeywordEntries());
        loaded = true;
        loadPromise = null;
    }
    return err;
}
export async function resetCostCodeKeywords(userId) {
    const err = await removeUserSettingsKeys(userId, [COST_CODE_KEYWORDS_KEY]);
    if (!err) {
        setActiveCostCodeKeywords(null);
        loaded = false;
        loadPromise = null;
    }
    return err;
}
