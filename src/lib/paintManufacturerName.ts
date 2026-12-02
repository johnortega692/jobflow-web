const FULL_NAME: Record<string, string> = {
  de: "Dunn Edwards",
  "dunn edwards": "Dunn Edwards",
  "dunn-edwards": "Dunn Edwards",
  sw: "Sherwin Williams",
  "sherwin williams": "Sherwin Williams",
  "sherwin-williams": "Sherwin Williams",
  bm: "Benjamin Moore",
  "benjamin moore": "Benjamin Moore",
  ppg: "PPG",
  "ppg paints": "PPG",
  behr: "Behr",
  vista: "Vista",
  "vista paints": "Vista",
};

/** Package sections use the vendor's name. The paint schedule stores the short code. */
export function paintManufacturerFullName(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return FULL_NAME[trimmed.toLowerCase().replace(/\s+/g, " ")] ?? trimmed;
}
