import { authFetch } from "./apiAuth";
import { normalizeAwaNumber } from "./awaNumber";
import type { PdfImageSource } from "./imagesToPdf";

const MAX_BYTES = 2_500_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

/** Asks the existing image reader for the printed AWA number. Returns null when none is visible. */
export async function readAwaNumber(source: PdfImageSource): Promise<string | null> {
  if (source.bytes.byteLength > MAX_BYTES) {
    throw new Error("That photo is too large to read. Type the AWA number to name the PDF.");
  }
  const res = await authFetch("/api/extract-paint", {
    method: "POST",
    body: JSON.stringify({
      task: "awa",
      image_base64: bytesToBase64(source.bytes),
      media_type: source.kind === "jpg" ? "image/jpeg" : "image/png",
    }),
  });
  const text = await res.text();
  let body: { awa_number?: unknown; error?: string };
  try {
    body = JSON.parse(text) as { awa_number?: unknown; error?: string };
  } catch {
    throw new Error("Could not read the AWA number.");
  }
  if (!res.ok) throw new Error(body.error ?? "Could not read the AWA number.");
  return normalizeAwaNumber(body.awa_number);
}
