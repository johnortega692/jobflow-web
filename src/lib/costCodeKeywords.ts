export const COST_CODE_KEYWORDS_KEY = "gc_cost_code_keywords";

export type CostCodeKeywordEntry = {
  /** Cost code number, or words from the cost code title such as "overhead > exposed". */
  costCode: string;
  keywords: string[];
};

/** Starting library. A saved company list replaces this. */
export const DEFAULT_COST_CODE_KEYWORDS: CostCodeKeywordEntry[] = [
  {
    costCode: "overhead > exposed",
    keywords: [
      "exposed overhead",
      "overhead exposed",
      "exposed structure",
      "exposed deck",
      "exposed steel",
      "exposed joist",
      "exposed soffit",
      "open structure",
      "oh exposed",
    ],
  },
  {
    costCode: "overhead > concealed",
    keywords: [
      "concealed overhead",
      "overhead concealed",
      "above ceiling",
      "concealed deck",
      "concealed structure",
      "oh concealed",
    ],
  },
  { costCode: "ceiling", keywords: ["acoustic ceiling", "lay-in", "t-bar"] },
  { costCode: "door", keywords: ["hollow metal", "door frame", "hm door", "hm frame"] },
  { costCode: "wall", keywords: ["partition", "partitions", "gypsum", "drywall", "gyp board"] },
  { costCode: "floor", keywords: ["flooring", "sealed concrete"] },
  { costCode: "exterior", keywords: ["outside", "ext paint"] },
  { costCode: "trim", keywords: ["casing", "baseboard", "crown molding"] },
  { costCode: "stair", keywords: ["stair", "stairs", "stairwell"] },
  { costCode: "cabinet", keywords: ["cabinet", "cabinets", "millwork", "casework"] },
  { costCode: "epoxy", keywords: ["epoxy", "high performance"] },
];

let active: CostCodeKeywordEntry[] | null = null;

export function costCodeKeywordEntries(): CostCodeKeywordEntry[] {
  return active ?? DEFAULT_COST_CODE_KEYWORDS;
}

/** `null` goes back to the built-in list. */
export function setActiveCostCodeKeywords(entries: CostCodeKeywordEntry[] | null): void {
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

export function normalizeCostCodeKeywords(raw: unknown): CostCodeKeywordEntry[] | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw)) return null;
  const out: CostCodeKeywordEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const costCode = String(record.costCode ?? record.cost_code ?? "").replace(/\s+/g, " ").trim();
    const keywords = keywordList(record.keywords);
    if (!costCode || !keywords.length) continue;
    out.push({ costCode, keywords });
  }
  return out;
}

export function defaultCostCodeKeywordEntries(): CostCodeKeywordEntry[] {
  return DEFAULT_COST_CODE_KEYWORDS.map((entry) => ({
    costCode: entry.costCode,
    keywords: [...entry.keywords],
  }));
}

