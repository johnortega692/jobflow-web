import { loadRawUserSettings } from "./budgetLibrary.js";
import { normalizeGoogleUrls } from "./googleSheetsConfig.js";
import { loadDefaultPaintVendorsFromJson, type PaintVendor } from "./paintVendorEmail.js";
import { loadPaintUserSettingsFromRaw } from "./paintUserSettingsLoad.js";
import { resolveLetterheadDisplayUrl } from "./letterheadLogo.js";
import type { TrackerEmailSchedule } from "./trackerEmailSchedule.js";

export type { PaintVendor } from "./paintVendorEmail.js";
import type { EmailSignatureSettings } from "./emailSignature.js";
export type { EmailSignatureSettings } from "./emailSignature.js";

export type SuperEmail = { name: string; email: string };

export type ComposeEmailMethod = "gmail" | "mailto";

export const COMPOSE_EMAIL_METHOD_LABELS: Record<ComposeEmailMethod, string> = {
  gmail: "Gmail (new browser tab)",
  mailto: "Windows default mail app (MAILTO)",
};

export function normalizeComposeEmailMethod(raw: unknown): ComposeEmailMethod {
  return raw === "mailto" ? "mailto" : "gmail";
}

export function composeEmailButtonLabel(method: ComposeEmailMethod): string {
  return method === "mailto" ? "Open in mail app" : "Open in Gmail";
}

export type BrushoutPrepRecord = {
  prep_id: string;
  site_location?: string;
  gc?: string;
  internal_reference?: string;
  paint_vendor?: string;
  status?: string;
  emailed_date?: string;
  linked_job_key?: string;
  linked_at?: string;
  created?: string;
  last_modified?: string;
  paint_items?: {
    label?: string;
    manufacturer?: string;
    floor?: string;
    color?: string;
    product?: string;
    sheen?: string;
    previous_color?: string;
  }[];
  line_count?: number;
};

export type PaintUserSettings = {
  google_urls: Record<string, string>;
  user_name: string;
  /** Primary To address for paint tracker approval/revision notifications (legacy EMAIL_CONFIG.PRIMARY). */
  notification_primary_email: string;
  /** Display name in notification subjects/headers (legacy EMAIL_CONFIG.PRIMARY_NAME). */
  notification_primary_name: string;
  super_emails: SuperEmail[];
  default_brushout_qty: number;
  brushout_preps: BrushoutPrepRecord[];
  vendors: PaintVendor[];
  signature: EmailSignatureSettings;
  /** Vercel cron auto-send for follow-up reminders and weekly digests. */
  tracker_email_schedule: TrackerEmailSchedule;
  /** How vendor / relay compose opens — Gmail tab or Windows MAILTO. */
  compose_email_method: ComposeEmailMethod;
};

export async function loadPaintUserSettings(userId: string): Promise<PaintUserSettings> {
  const raw = await loadRawUserSettings(userId);
  let vendorsOverride: PaintVendor[] | undefined;
  const hasVendors =
    Array.isArray(raw.vendors) &&
    (raw.vendors as PaintVendor[]).some((v) => v?.vendor_email?.trim());
  if (!hasVendors) {
    vendorsOverride = await loadDefaultPaintVendorsFromJson();
  }
  const settings = loadPaintUserSettingsFromRaw(raw, vendorsOverride);
  settings.google_urls = normalizeGoogleUrls(settings.google_urls as Record<string, string>);
  settings.signature = {
    ...settings.signature,
    signature_logo_url: await resolveLetterheadDisplayUrl(settings.signature.signature_logo_url),
  };
  return settings;
}

export { DEFAULT_TRACKER_EMAIL_SCHEDULE, type TrackerEmailSchedule } from "./trackerEmailSchedule.js";

export function listOpenBrushoutPreps(preps: BrushoutPrepRecord[]): BrushoutPrepRecord[] {
  return preps.filter((p) => {
    const status = (p.status || "open").toLowerCase();
    return status === "open" || status === "brushouts_emailed";
  });
}
