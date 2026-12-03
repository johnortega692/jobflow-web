export type ScheduleBlockRow = {
  activityId: string;
  name: string;
  indent: number;
  startIso: string | null;
  finishIso: string | null;
};

export type ScheduleBlockLabel = {
  /** Unused. The area title is stored on block. */
  group: string;
  /** The summary bar this activity sits inside, such as "L2 - RESTROOMS (CORE + GNR)". */
  block: string;
};

const EMPTY: ScheduleBlockLabel = { group: "", block: "" };

/** The activity's dates fall inside the block, including a block that starts or ends on the same day. */
function covers(block: ScheduleBlockRow, activity: ScheduleBlockRow, slackDays = 0): boolean {
  if (!block.startIso || !block.finishIso || !activity.startIso) return false;
  const end = activity.finishIso || activity.startIso;
  const start = slackDays ? shiftIso(block.startIso, -slackDays) : block.startIso;
  const finish = slackDays ? shiftIso(block.finishIso, slackDays) : block.finishIso;
  return activity.startIso >= start && end <= finish;
}

function shiftIso(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function spanDays(row: ScheduleBlockRow): number {
  if (!row.startIso || !row.finishIso) return Number.POSITIVE_INFINITY;
  const start = Date.parse(`${row.startIso}T00:00:00Z`);
  const finish = Date.parse(`${row.finishIso}T00:00:00Z`);
  return Math.round((finish - start) / 86_400_000);
}

/**
 * Area bars are printed as capitals or a floor/zone code: "L3 - INTERIOR FINISHES", "B20-2".
 * A normal task such as "Install Muraflex Partition" is not a bar.
 */
function isAreaTitle(name: string): boolean {
  const trimmed = name.replace(/\bStandard\b/gi, " ").replace(/\s+/g, " ").trim();
  if (/^[A-Z]{1,4}\d+(?:[.-]\d+)*$/i.test(trimmed)) return true;
  const letters = trimmed.replace(/[^A-Za-z]/g, "");
  return letters.length >= 3 && letters === letters.toUpperCase();
}

/** How many later rows sit inside this bar. A task that starts after the bar ends closes the section. */
function containedCount(rows: ScheduleBlockRow[], index: number): number {
  const row = rows[index];
  if (!row?.finishIso) return 0;
  let inside = 0;
  for (let next = index + 1; next < rows.length; next++) {
    const child = rows[next]!;
    if (!child.startIso) continue;
    if (child.startIso > row.finishIso) break;
    if (covers(row, child)) inside += 1;
  }
  return inside;
}

export function scheduleBlockLabel(group: string | undefined, block: string | undefined): string {
  const outer = group?.trim() ?? "";
  const inner = block?.trim() ?? "";
  if (outer && inner && outer !== inner) return `${outer} · ${inner}`;
  return inner || outer;
}

/**
 * A block is an area title whose dates contain at least two later rows,
 * such as "L3 - INTERIOR FINISHES". A task printed above the activity is not a block.
 * The activity keeps the tightest area above it that still contains its dates.
 */
export function assignScheduleBlocks(rows: ScheduleBlockRow[]): ScheduleBlockLabel[] {
  const summary = rows.map(
    (row, index) =>
      Boolean(row.startIso && row.finishIso && row.finishIso >= row.startIso && isAreaTitle(row.name) && containedCount(rows, index) >= 2),
  );

  const pick = (index: number, slackDays: number) => {
    let best = -1;
    let bestSpan = Number.POSITIVE_INFINITY;
    for (let earlier = index - 1; earlier >= 0; earlier--) {
      if (!summary[earlier]) continue;
      const header = rows[earlier]!;
      if (!covers(header, rows[index]!, slackDays)) continue;
      const span = spanDays(header);
      if (span < bestSpan || (span === bestSpan && earlier > best)) {
        best = earlier;
        bestSpan = span;
      }
    }
    return best;
  };

  return rows.map((_row, index) => {
    if (summary[index]) return { ...EMPTY };
    const earlier = pick(index, 0);
    const chosen = earlier >= 0 ? earlier : pick(index, 3);
    if (chosen < 0) return { ...EMPTY };
    return { group: "", block: rows[chosen]!.name.trim() };
  });
}

/** Put the area block in front of the activity name. */
export function activityNameWithBlock(name: string, block: string): string {
  const title = block.trim();
  const activity = name.trim();
  if (!title || !activity) return activity;
  if (activity.toLowerCase().startsWith(title.toLowerCase())) return activity;
  return `${title} — ${activity}`;
}
