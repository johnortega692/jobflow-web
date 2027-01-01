const BUDGET_AUTO_PUSH_KEYWORDS_KEY = "budget_auto_push_keywords";
const DEFAULT_BUDGET_AUTO_PUSH_KEYWORDS = [
  { costCode: "990", keywords: ["paint clean"], categoryKeywords: [] },
  { costCode: "901", keywords: ["walking paint"], categoryKeywords: [] },
  { costCode: "970", keywords: ["materials"], categoryKeywords: ["material"] }
];
let active = null;
function budgetAutoPushKeywordEntries() {
  return active ?? DEFAULT_BUDGET_AUTO_PUSH_KEYWORDS;
}
function setActiveBudgetAutoPushKeywords(entries) {
  active = entries;
}
function keywordList(value) {
  const parts = Array.isArray(value) ? value : String(value ?? "").split(/[,;\n]/);
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const part of parts) {
    const keyword = String(part ?? "").replace(/\s+/g, " ").trim();
    const key = keyword.toLowerCase();
    if (!keyword || seen.has(key)) continue;
    seen.add(key);
    out.push(keyword);
  }
  return out;
}
function normalizeBudgetAutoPushKeywords(raw) {
  if (raw === void 0 || raw === null) return null;
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item;
    const costCode = String(record.costCode ?? record.cost_code ?? "").replace(/\s+/g, " ").trim();
    const keywords = keywordList(record.keywords ?? record.description_contains);
    const categoryKeywords = keywordList(record.categoryKeywords ?? record.category_keywords ?? record.category_contains);
    if (!costCode || !keywords.length && !categoryKeywords.length) continue;
    out.push({ costCode, keywords, categoryKeywords });
  }
  return out;
}
function defaultBudgetAutoPushKeywordEntries() {
  return DEFAULT_BUDGET_AUTO_PUSH_KEYWORDS.map((entry) => ({
    costCode: entry.costCode,
    keywords: [...entry.keywords],
    categoryKeywords: [...entry.categoryKeywords]
  }));
}
export {
  BUDGET_AUTO_PUSH_KEYWORDS_KEY,
  DEFAULT_BUDGET_AUTO_PUSH_KEYWORDS,
  budgetAutoPushKeywordEntries,
  defaultBudgetAutoPushKeywordEntries,
  normalizeBudgetAutoPushKeywords,
  setActiveBudgetAutoPushKeywords
};
