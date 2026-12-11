import { imagesPdfFilename } from "./imagesToPdf.js";

/** Printed AWA tags use a short number. Job fragments and license lines fall outside this. */
export function normalizeAwaNumber(value: unknown): string | null {
  if (value == null) return null;
  const digits = String(value).replace(/\D/g, "");
  if (digits.length < 4 || digits.length > 8) return null;
  return digits;
}

/** Pulls the AWA number out of the model JSON, including a fenced reply. */
export function awaNumberFromModelText(text: string): string | null {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as { awaNumber?: unknown };
    return normalizeAwaNumber(parsed.awaNumber);
  } catch {
    return null;
  }
}

/** One PDF. Repeated reads of the same tag stay a single number. */
export function awaPdfFilename(numbers: Array<string | null | undefined>, fallbackNames: string[]): string {
  const unique: string[] = [];
  for (const value of numbers) {
    const number = normalizeAwaNumber(value);
    if (number && !unique.includes(number)) unique.push(number);
  }
  if (unique.length === 1) return `${unique[0]}.pdf`;
  if (unique.length > 1) return `${unique.join("-")}.pdf`;
  return imagesPdfFilename(fallbackNames);
}
