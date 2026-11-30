import { createOfficeUser } from "../server/createOfficeUserCore.js";

type VercelRequest = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined> & { get?: (name: string) => string | null };
};

type VercelResponse = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
  end: () => void;
};

function readAuthHeader(headers: VercelRequest["headers"] | undefined): string | undefined {
  if (!headers) return undefined;
  if (typeof headers.get === "function") {
    return headers.get("authorization") ?? headers.get("Authorization") ?? undefined;
  }
  const raw = headers.authorization ?? headers.Authorization;
  if (Array.isArray(raw)) return raw[0];
  return typeof raw === "string" ? raw : undefined;
}

function parseBody(raw: unknown): { email?: string; password?: string } {
  if (raw && typeof raw === "object" && !Buffer.isBuffer(raw)) return raw as { email?: string; password?: string };
  if (typeof raw === "string" && raw.trim()) return JSON.parse(raw) as { email?: string; password?: string };
  if (Buffer.isBuffer(raw)) return JSON.parse(raw.toString("utf8")) as { email?: string; password?: string };
  return {};
}

async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const result = await createOfficeUser(readAuthHeader(req.headers), parseBody(req.body));
    return res.status(200).json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not create that account.";
    const status = message.includes("Sign in") || message.includes("session") || message.includes("Only an admin") ? 401 : 400;
    return res.status(status).json({ error: message });
  }
}

export default handler;
