const MANUFACTURERS = [
  "BENJAMIN MOORE & CO",
  "BENJAMIN MOORE",
  "SHERWIN-WILLIAMS",
  "SHERWIN WILLIAMS",
  "KELLY-MOORE",
  "KELLY MOORE",
  "DUNN-EDWARDS",
  "DUNN EDWARDS",
  "VISTA PAINTS",
  "SCUFFMASTER",
  "PPG",
  "BEHR",
];

const MANUFACTURER_ABBREV: Record<string, string> = {
  "BENJAMIN MOORE & CO": "BM",
  "BENJAMIN MOORE": "BM",
  "SHERWIN-WILLIAMS": "SW",
  "SHERWIN WILLIAMS": "SW",
  "KELLY-MOORE": "KM",
  "KELLY MOORE": "KM",
  "DUNN-EDWARDS": "DE",
  "DUNN EDWARDS": "DE",
  PPG: "PPG",
  BEHR: "BEHR",
  "VISTA PAINTS": "Vista Paints",
  SCUFFMASTER: "SCUFFMASTER",
};

export type ExtractedPaintRow = {
  label: string;
  manufacturer: string;
  color: string;
  product: string;
  sheen: string;
  surfaces: string;
  unclear: boolean;
};

export const EXTRACTED_PAINT_FIELDS = [
  "label",
  "manufacturer",
  "color",
  "product",
  "sheen",
  "surfaces",
  "unclear",
] as const;

function savedExtractedText(value: unknown): { text: string; check: boolean } {
  const trimmed = String(value ?? "").trim();
  const key = trimmed.toLowerCase();
  if (!trimmed || key === "not listed") return { text: "", check: false };
  if (key === "check") return { text: "", check: true };
  return { text: trimmed, check: false };
}

function abbreviateManufacturer(name: string): string {
  const upper = name.toUpperCase().trim();
  for (const mfr of MANUFACTURERS) {
    if (upper.includes(mfr)) return MANUFACTURER_ABBREV[mfr] ?? mfr;
  }
  return name.trim();
}

function splitList(value: string): string[] {
  return value
    .split(/\s*(?:,|;|\/|&|\band\b)\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

function joinUnique(parts: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const key = part.toLowerCase();
    if (!part || seen.has(key)) continue;
    seen.add(key);
    out.push(part);
  }
  return out.join(", ");
}

export function normalizeExtractedPaintRow(raw: Record<string, unknown>): ExtractedPaintRow | null {
  const label = String(raw.label ?? "").trim();
  if (!label) return null;
  let manufacturer = String(raw.manufacturer ?? "").trim();
  let color = String(raw.color ?? "").trim();
  if (!manufacturer && color) {
    const upper = color.toUpperCase();
    for (const mfr of MANUFACTURERS) {
      if (upper.startsWith(mfr) || upper.includes(mfr)) {
        manufacturer = MANUFACTURER_ABBREV[mfr] ?? mfr;
        color = color.replace(new RegExp(mfr, "i"), "").trim();
        break;
      }
    }
  }
  if (manufacturer) manufacturer = abbreviateManufacturer(manufacturer);
  const sheen = savedExtractedText(raw.sheen);
  const unclearRaw = raw.unclear;
  const unclear =
    unclearRaw === true ||
    String(unclearRaw ?? "")
      .trim()
      .toLowerCase() === "true" ||
    sheen.check;

  return {
    label,
    manufacturer,
    color,
    product: "",
    sheen: sheen.text,
    surfaces: String(raw.surfaces ?? raw.surface ?? "").trim(),
    unclear,
  };
}

/** Pull the JSON array out of a model reply that may include a sentence or a code fence. */
export function parseExtractedPaintJson(text: string): Record<string, unknown>[] {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  const candidate = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    throw new Error("The schedule reader did not return paint rows. Try a clearer screenshot of the table.");
  }
  if (Array.isArray(parsed)) return parsed as Record<string, unknown>[];
  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)) {
    return (parsed as { items: Record<string, unknown>[] }).items;
  }
  throw new Error("Claude did not return a JSON array.");
}

/** One row per label. Combine sheens and surfaces from repeated schedule lines. */
export function mergeExtractedPaintRows(rows: ExtractedPaintRow[]): ExtractedPaintRow[] {
  const merged: ExtractedPaintRow[] = [];
  const indexByLabel = new Map<string, number>();
  for (const row of rows) {
    const key = row.label.trim().toLowerCase();
    const existingIndex = indexByLabel.get(key);
    if (existingIndex == null) {
      indexByLabel.set(key, merged.length);
      merged.push({ ...row });
      continue;
    }
    const current = merged[existingIndex]!;
    merged[existingIndex] = {
      label: current.label,
      manufacturer: current.manufacturer || row.manufacturer,
      color: current.color || row.color,
      product: "",
      sheen: joinUnique([...splitList(current.sheen), ...splitList(row.sheen)]),
      surfaces: joinUnique([...splitList(current.surfaces), ...splitList(row.surfaces)]),
      unclear: current.unclear || row.unclear,
    };
  }
  return merged;
}

export const EXTRACT_PAINT_PROMPT = `Look at this image of a paint schedule or paint color table. Extract every paint item you can see.

Return ONE object per label. If the same label appears on more than one line for different surfaces, merge those lines into that one object.

For each item return:
- label: item ID (e.g. PT-1, P-15, PT-02)
- manufacturer: paint manufacturer if visible (e.g. Benjamin Moore, Sherwin-Williams, Dunn-Edwards, Kelly Moore, PPG, Behr)
- color: color name and/or code WITHOUT the manufacturer prefix (e.g. "Simply White 2143-70", "Dark & Stormy DET572")
- product: always "". Do not extract or guess a product. The user chooses the product.
- sheen: every finish listed for that label, combined (e.g. "eggshell, semi-gloss, flat"). Use "" if no sheen is listed. Do not invent a sheen.
- surfaces: surfaces named for that label, such as walls, doors/frames, or ceilings. Use "" if none are shown.
- unclear: true if a sheen is hard to read or ambiguous, otherwise false.

Ignore product, floor, and location columns even if they are in the image.

Return ONLY a JSON array of objects with those keys. No markdown. Example:
[{"label":"P-15","manufacturer":"BM","color":"White","product":"","sheen":"eggshell, semi-gloss, flat","surfaces":"walls, doors/frames","unclear":false}]`;

export async function runExtractPaint(body: {
  image_base64?: string;
  media_type?: string;
}): Promise<{ items: ExtractedPaintRow[] }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "AI import is not configured. Add ANTHROPIC_API_KEY in Vercel → Settings → Environment Variables.",
    );
  }
  const b64 = body.image_base64?.trim();
  if (!b64) throw new Error("No image data.");

  let mediaType = body.media_type?.trim() || "image/jpeg";
  if (!mediaType.startsWith("image/")) mediaType = "image/jpeg";

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data: b64 },
            },
            { type: "text", text: EXTRACT_PAINT_PROMPT },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const err = (await response.json()) as { error?: { message?: string } };
      detail = err.error?.message ?? detail;
    } catch {
      /* ignore */
    }
    throw new Error(`Claude API error (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { content?: { type: string; text?: string }[] };
  let text = "";
  for (const block of data.content ?? []) {
    if (block.type === "text" && block.text) text = block.text.trim();
  }
  if (!text) throw new Error("Claude returned no text.");

  const arr = parseExtractedPaintJson(text);

  const items = mergeExtractedPaintRows(
    arr.map((row) => normalizeExtractedPaintRow(row)).filter((row): row is ExtractedPaintRow => row !== null),
  );

  if (!items.length) throw new Error("No paint items found in the image.");
  return { items };
}
