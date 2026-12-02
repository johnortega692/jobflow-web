import type { GcTrade } from "./gcScheduleImport";
import type { ManpowerPhase } from "../types/projectBilling";

export function phaseMatchScore(phase: ManpowerPhase, activityName: string): number {
  const hay = activityName.toLowerCase();
  let score = 0;
  const code = phase.costCode.trim().toLowerCase();
  const label = phase.name.trim().toLowerCase();
  if (code && hay.includes(code)) score += 3;
  if (label && label.length > 3 && hay.includes(label)) score += 2;
  for (const word of label.split(/\W+/)) {
    if (word.length > 3 && hay.includes(word)) score += 1;
  }
  return score;
}

/** Cost code to use when a checked activity was saved before the budget existed. */
export function budgetPhaseIdForActivity(phases: ManpowerPhase[], trade: GcTrade, activityName: string): string {
  const pool = phases.filter((phase) => phase.contract === trade && !phase.hidden && phase.budgetHours > 0);
  if (!pool.length) return "";
  if (pool.length === 1) return pool[0]!.id;
  let bestId = "";
  let bestScore = 0;
  for (const phase of pool) {
    const score = phaseMatchScore(phase, activityName);
    if (score > bestScore) {
      bestId = phase.id;
      bestScore = score;
    }
  }
  return bestId;
}
