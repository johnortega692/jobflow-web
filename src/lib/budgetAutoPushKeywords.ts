export const BUDGET_AUTO_PUSH_KEYWORDS_KEY = "budget_auto_push_keywords";

export type BudgetAutoPushKeywordEntry = {
  costCode: string;
  keywords: string[];
  categoryKeywords: string[];
};

/** Starting Auto-push rules. A saved company list replaces this. */
export const DEFAULT_BUDGET_AUTO_PUSH_KEYWORDS: BudgetAutoPushKeywordEntry[] = [
  { costCode: "990", keywords: ["paint clean"], categoryKeywords: [] },
  { costCode: "901", keywords: ["walking paint"], categoryKeywords: [] },
  { costCode: "970", keywords: ["materials"], categoryKeywords: ["material"] },
];

let active: BudgetAutoPushKeywordEntry[] | null = null;

export function budgetAutoPushKeywordEntries(): BudgetAutoPushKeywordEntry[] {
  return active ?? DEFAULT_BUDGET_AUTO_PUSH_KEYWORDS;
}

/** `null` goes back to the built-in list. */
export function setActiveBudgetAutoPushKeywords(entries: BudgetAutoPushKeywordEntry[] | null): void {
  active = entries;
}

function keywordList(value: unknown): string[] {
  const parts = Array.isArray(value) ? value : String(value ?? "").split(/[,;\n]/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const keyword = String(part ?? "").replace(/\s+/g, " ").trim();
    const key = keyword.toLowerCase();
    if (!keyword || seen.has(key)) continue;
    seen.add(key);
    out.push(keyword);
  }
  return out;
}

export function normalizeBudgetAutoPushKeywords(raw: unknown): BudgetAutoPushKeywordEntry[] | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw)) return null;
  const out: BudgetAutoPushKeywordEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const costCode = String(record.costCode ?? record.cost_code ?? "").replace(/\s+/g, " ").trim();
    const keywords = keywordList(record.keywords ?? record.description_contains);
    const categoryKeywords = keywordList(record.categoryKeywords ?? record.category_keywords ?? record.category_contains);
    if (!costCode || (!keywords.length && !categoryKeywords.length)) continue;
    out.push({ costCode, keywords, categoryKeywords });
  }
  return out;
}

export function defaultBudgetAutoPushKeywordEntries(): BudgetAutoPushKeywordEntry[] {
  return DEFAULT_BUDGET_AUTO_PUSH_KEYWORDS.map((entry) => ({
    costCode: entry.costCode,
    keywords: [...entry.keywords],
    categoryKeywords: [...entry.categoryKeywords],
  }));
}
