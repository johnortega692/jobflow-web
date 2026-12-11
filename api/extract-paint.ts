/** Vercel serverless — AI paint schedule import, and AWA number reads from tag photos. */

import { runReadAwa } from "../server/readAwaCore.js";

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

type ExtractedPaintRow = {
  label: string;
  manufacturer: string;
  color: string;
  product: string;
  sheen: string;
};

type PaintBody = { image_base64?: string; media_type?: string; task?: string };

type VercelRequest = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
};

type VercelResponse = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
  end: () => void;
};

function abbreviateManufacturer(name: string): string {
  const upper = name.toUpperCase().trim();
  for (const mfr of MANUFACTURERS) {
    if (upper.includes(mfr)) return MANUFACTURER_ABBREV[mfr] ?? mfr;
  }
  return name.trim();
}

function normalizeRow(raw: Record<string, unknown>): ExtractedPaintRow | null {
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
  const product = String(raw.product ?? "").trim();
  const sheen = String(raw.sheen ?? "").trim();

  return { label, manufacturer, color, product, sheen };
}

const PROMPT = `Look at this image of a paint schedule or paint color table. Extract every paint item you can see.

For each item return:
- label: item ID (e.g. PT-1, P-15, PT-02)
- manufacturer: paint manufacturer if visible (e.g. Benjamin Moore, Sherwin-Williams, Dunn-Edwards, Kelly Moore, PPG, Behr)
- color: color name and/or code WITHOUT the manufacturer prefix (e.g. "Simply White 2143-70", "Dark & Stormy DET572")
- product: paint product / system name if a product column is visible (e.g. SuperPaint Exterior, Speedhide Zero). Use "" if not shown. Do not invent a product.
- sheen: finish if visible (e.g. Satin, Eggshell, Semi-Gloss). Use "" if not shown. Do not invent a sheen.

Ignore floor and location columns.

Return ONLY a JSON array of objects with those keys. No markdown. Example:
[{"label":"PT-1","manufacturer":"Kelly Moore","color":"Whitest White KMW43","product":"Super Hide","sheen":"Eggshell"}]`;

function parseBody(raw: unknown): PaintBody {
  if (raw && typeof raw === "object" && !Buffer.isBuffer(raw)) {
    return raw as PaintBody;
  }
  if (typeof raw === "string" && raw.trim()) {
    return JSON.parse(raw) as PaintBody;
  }
  if (Buffer.isBuffer(raw)) {
    return JSON.parse(raw.toString("utf8")) as PaintBody;
  }
  return {};
}

async function runExtractPaint(body: PaintBody): Promise<{ items: ExtractedPaintRow[] }> {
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
            { type: "text", text: PROMPT },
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

  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "");
  const arr = JSON.parse(text) as Record<string, unknown>[];
  if (!Array.isArray(arr)) throw new Error("Claude did not return a JSON array.");

  const items = arr
    .map((row) => normalizeRow(row))
    .filter((row): row is ExtractedPaintRow => row !== null);

  if (!items.length) throw new Error("No paint items found in the image.");
  return { items };
}

async function verifySupabaseUser(authHeader: string | undefined): Promise<void> {
  const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new Error("Sign in required to use AI import.");

  const url = process.env.VITE_SUPABASE_URL?.trim();
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return;

  const response = await fetch(`${url}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: anonKey,
    },
  });
  if (!response.ok) throw new Error("Invalid or expired session. Sign in again.");
}

async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const auth = req.headers?.authorization;
    const authStr = Array.isArray(auth) ? auth[0] : auth;
    await verifySupabaseUser(authStr);
    const body = parseBody(req.body);
    const result = body.task === "awa" ? await runReadAwa(body) : await runExtractPaint(body);
    return res.status(200).json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Import failed";
    const status = message.includes("Sign in") || message.includes("session") ? 401 : 500;
    return res.status(status).json({ error: message });
  }
}

export default handler;
