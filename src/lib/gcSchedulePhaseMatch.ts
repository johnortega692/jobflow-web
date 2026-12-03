import { costCodeKeywordEntries, type CostCodeKeywordEntry } from "./costCodeKeywords.js";
import type { GcTrade } from "./gcScheduleImport";
import type { ManpowerPhase } from "../types/projectBilling";

const TITLE_STOP_WORDS = new Set([
  "and",
  "the",
  "for",
  "with",
  "paint",
  "painting",
  "coat",
  "coats",
  "area",
  "level",
]);

function titleTokens(label: string): string[] {
  return label
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !TITLE_STOP_WORDS.has(word));
}

function activityHasPhrase(activity: string, phrase: string): boolean {
  const escaped = phrase
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  const plural = phrase.includes(" ") ? "" : "s?";
  return new RegExp(`(?:^|[^a-z0-9])${escaped}${plural}(?:[^a-z0-9]|$)`, "i").test(activity);
}

function entryMatchesPhase(entry: CostCodeKeywordEntry, phase: ManpowerPhase): boolean {
  const target = entry.costCode.trim().toLowerCase();
  const label = phase.name.trim().toLowerCase();
  const letters = target.replace(/[^a-z]/g, "");
  const targetDigits = target.replace(/\D/g, "");
  const phaseDigits = phase.costCode.replace(/\D/g, "");
  if (!letters && targetDigits.length >= 3 && phaseDigits && (phaseDigits === targetDigits || phaseDigits.endsWith(targetDigits) || targetDigits.endsWith(phaseDigits))) {
    return true;
  }
  const words = titleTokens(target);
  if (!words.length) return false;
  return words.every((word) => label.includes(word));
}

export function phaseMatchScore(
  phase: ManpowerPhase,
  activityName: string,
  entries: CostCodeKeywordEntry[] = costCodeKeywordEntries(),
): number {
  const hay = activityName.toLowerCase();
  const code = phase.costCode.trim().toLowerCase();
  const label = phase.name.trim().toLowerCase();
  const tokens = titleTokens(label);
  let score = 0;
  if (code && hay.includes(code)) score += 6;
  let hits = 0;
  for (const word of tokens) {
    if (activityHasPhrase(hay, word)) {
      hits += 1;
      score += 2;
    }
  }
  if (tokens.length > 1 && hits === tokens.length) score += 4;
  for (const entry of entries) {
    if (!entryMatchesPhase(entry, phase)) continue;
    for (const phrase of entry.keywords) {
      if (!activityHasPhrase(hay, phrase)) continue;
      score += phrase.includes(" ") ? 8 : 4;
    }
  }
  return score;
}

/** Cost code to use when a checked activity was saved before the budget existed. */
export function budgetPhaseIdForActivity(
  phases: ManpowerPhase[],
  trade: GcTrade,
  activityName: string,
  entries: CostCodeKeywordEntry[] = costCodeKeywordEntries(),
): string {
  const pool = phases.filter((phase) => phase.contract === trade && !phase.hidden && phase.budgetHours > 0);
  if (!pool.length) return "";
  if (pool.length === 1) return pool[0]!.id;
  let bestId = "";
  let bestScore = 0;
  let tied = false;
  for (const phase of pool) {
    const score = phaseMatchScore(phase, activityName, entries);
    if (score > bestScore) {
      bestId = phase.id;
      bestScore = score;
      tied = false;
    } else if (score > 0 && score === bestScore) {
      tied = true;
    }
  }
  if (!bestId || tied) return "";
  return bestId;
}
