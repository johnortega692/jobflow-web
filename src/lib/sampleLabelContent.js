import { leadSpecSection } from "../types/tradeDocuments";
import { formatRevisionTag, formatSubmittalNumberDisplay } from "./printCore";
import { resolveSampleLabelLogo } from "./sampleLabelLogo";
/** NIIMBOT B1, 50 × 80 mm at 203 dpi. */
export const SAMPLE_LABEL_WIDTH = 384;
export const SAMPLE_LABEL_HEIGHT = 640;
export const SAMPLE_LABEL_DPI = 203;
export const SAMPLE_LABEL_MARGIN = 12;
export const SAMPLE_LABEL_QR_PX = 168;
export const SAMPLE_LABEL_QR_QUIET = 2;
export const SAMPLE_LABEL_LOGO_MAX_H = 92;
export const SAMPLE_LABEL_BAND_H = 64;
/** Landscape design canvas. Export rotates it to the 384 × 640 print page. */
export const SAMPLE_LABEL_LANDSCAPE_WIDTH = 640;
export const SAMPLE_LABEL_LANDSCAPE_HEIGHT = 384;
export const SAMPLE_LABEL_LANDSCAPE_MARGIN_TOP = 12;
export const SAMPLE_LABEL_LANDSCAPE_MARGIN_X = 14;
export const SAMPLE_LABEL_LANDSCAPE_MARGIN_BOTTOM = 10;
export const SAMPLE_LABEL_LANDSCAPE_COL_W = 208;
/** Inner inset. The sheet frame scales its own pad. */
export const SAMPLE_LABEL_LANDSCAPE_COL_PAD = 6;
export const SAMPLE_LABEL_LANDSCAPE_QR = 194;
export const SAMPLE_LABEL_LANDSCAPE_RULE = 2;
/** Space between a landscape rule and the type beside it, at 203 dpi. */
export const SAMPLE_LABEL_LANDSCAPE_RULE_PAD = 8;
export const SAMPLE_LABEL_LANDSCAPE_BAND_H = 56;
/** Column width minus the left and right inner padding. */
export const SAMPLE_LABEL_LANDSCAPE_LOGO_MAX_W = SAMPLE_LABEL_LANDSCAPE_COL_W - SAMPLE_LABEL_LANDSCAPE_COL_PAD * 2;
export function sampleLabelBlockOn(input, block) {
    return input.blocks?.[block] !== false;
}
/** Product page, then the project share link, then a company website, otherwise no QR. */
export function resolveSampleLabelQrTarget(input) {
    const product = input.productPageUrl?.trim() ?? "";
    if (product)
        return { kind: "product", url: product };
    const share = input.sampleShareUrl?.trim() ?? "";
    if (share)
        return { kind: "share", url: share };
    const site = input.companyWebsiteUrl?.trim() ?? "";
    if (site)
        return { kind: "website", url: site };
    return { kind: "none", url: "" };
}
export function formatSampleLabelSubmittal(submittalNumber, revisionNumber) {
    const num = formatSubmittalNumberDisplay(submittalNumber);
    const rev = formatRevisionTag(revisionNumber);
    if (!num)
        return rev;
    return rev ? `#${num} · ${rev}` : `#${num}`;
}
/** "Office ### · License # ###". Empty parts are omitted. */
export function formatSampleLabelOfficeLine(phone, license) {
    const parts = [];
    const ph = phone.trim();
    const lic = license.trim();
    if (ph) {
        const stripped = ph.replace(/^office\s*:?\s*/i, "").trim();
        parts.push(`Office ${stripped || ph}`);
    }
    if (lic) {
        const stripped = lic.replace(/^license\s*#?\s*/i, "").replace(/^#\s*/, "").trim();
        parts.push(`License # ${stripped || lic}`);
    }
    return parts.join(" · ");
}
/** "09 72 00 - Wall Coverings" → the number, then the name. */
export function sampleLabelSpecLines(section) {
    const text = section.trim();
    if (!text)
        return [];
    const match = text.match(/^(\d{2}\s*\d{2}\s*\d{2})\b\s*(?:[-–—]\s*)?([\s\S]*)$/);
    if (!match)
        return [text];
    const number = match[1].replace(/\s+/g, " ").trim();
    const name = (match[2] ?? "").trim();
    return name ? [number, name] : [number];
}
export function qrModuleGeometry(moduleCount, boxPx, quietModules = SAMPLE_LABEL_QR_QUIET) {
    const span = moduleCount + quietModules * 2;
    const modulePx = Math.max(1, Math.floor(boxPx / span));
    const drawn = span * modulePx;
    const offset = Math.floor((boxPx - drawn) / 2);
    return { span, modulePx, drawn, offset, quietModules };
}
export function wrapTextLines(text, maxWidth, maxLines, measure) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (!words.length || maxLines < 1 || maxWidth <= 0)
        return [];
    const lines = [];
    let index = 0;
    while (index < words.length && lines.length < maxLines) {
        let line = words[index] ?? "";
        index += 1;
        while (index < words.length) {
            const next = `${line} ${words[index]}`;
            if (measure(next) > maxWidth)
                break;
            line = next;
            index += 1;
        }
        const more = index < words.length;
        if (lines.length === maxLines - 1 && more) {
            line = `${line} ${words.slice(index).join(" ")}`.trim();
            index = words.length;
        }
        lines.push(measure(line) > maxWidth ? ellipsize(line, maxWidth, measure) : line);
    }
    return lines;
}
function ellipsize(text, maxWidth, measure) {
    if (measure(text) <= maxWidth)
        return text;
    const ellipsis = "…";
    if (measure(ellipsis) > maxWidth)
        return ellipsis;
    let lo = 0;
    let hi = text.length;
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const slice = `${text.slice(0, mid).trimEnd()}${ellipsis}`;
        if (measure(slice) <= maxWidth)
            lo = mid;
        else
            hi = mid - 1;
    }
    const cut = text.slice(0, lo).trimEnd();
    return cut ? `${cut}${ellipsis}` : ellipsis;
}
/** Product page is per item. Share folder and company website are one link on every label. */
export function sampleLabelQrForItem(args) {
    if (args.mode === "none")
        return { kind: "none", url: "" };
    if (args.mode === "product") {
        const url = args.productPageUrl?.trim() ?? "";
        return url ? { kind: "product", url } : { kind: "none", url: "" };
    }
    if (args.mode === "website") {
        const url = args.websiteUrl?.trim() ?? "";
        return url ? { kind: "website", url } : { kind: "none", url: "" };
    }
    const url = args.shareUrl?.trim() ?? "";
    return url ? { kind: "share", url } : { kind: "none", url: "" };
}
/** Dialog print path: the chosen QR mode and show toggles, not the automatic priority. */
export function sampleLabelInputForPrint(args) {
    const url = args.qrUrl.trim();
    const kind = args.qrKind === "none" || !url ? "none" : args.qrKind;
    const phone = args.show.addressPhone ? args.letterhead.company_phone : "";
    const license = args.show.license ? args.letterhead.company_license : "";
    return {
        logoUrl: args.colorLogo ? args.letterhead.logo_url.trim() : resolveSampleLabelLogo(args.letterhead).url,
        qrKind: kind,
        qrUrl: kind === "none" ? "" : url,
        companyName: args.letterhead.company_name,
        itemLabel: args.item.label.trim(),
        manufacturer: args.item.manufacturer.trim(),
        product: args.item.product.trim(),
        color: args.item.color.trim(),
        project: args.projectName.trim(),
        submittal: formatSampleLabelSubmittal(args.submittal.submittal_number, args.submittal.revision_number),
        date: args.submittal.date.trim(),
        spec: args.spec.trim(),
        address: args.show.addressPhone ? args.letterhead.company_address.trim() : "",
        officeLine: formatSampleLabelOfficeLine(phone, license),
        orientation: args.orientation ?? "portrait",
        bandText: args.bandText,
        blocks: {
            logo: args.show.logo,
            qr: kind !== "none",
            project: args.show.project,
            submittal: args.show.submittal,
            spec: args.show.spec,
            date: args.show.date,
        },
    };
}
export function sampleLabelInputFromWallcovering(args) {
    const show = args.letterhead.pdf_show;
    const qr = resolveSampleLabelQrTarget({
        productPageUrl: args.item.product_page_url,
        sampleShareUrl: args.sampleShareUrl,
        companyWebsiteUrl: args.companyWebsiteUrl,
    });
    const phone = show.company_phone ? args.letterhead.company_phone : "";
    const license = show.company_license ? args.letterhead.company_license : "";
    return {
        logoUrl: resolveSampleLabelLogo(args.letterhead).url,
        qrKind: qr.kind,
        qrUrl: qr.url,
        companyName: args.letterhead.company_name,
        itemLabel: args.item.label.trim(),
        manufacturer: args.item.manufacturer.trim(),
        product: args.item.product.trim(),
        color: args.item.color.trim(),
        project: args.projectName.trim(),
        submittal: formatSampleLabelSubmittal(args.submittal.submittal_number, args.submittal.revision_number),
        date: args.submittal.date.trim(),
        spec: leadSpecSection(args.submittal).trim(),
        address: show.company_address ? args.letterhead.company_address.trim() : "",
        officeLine: formatSampleLabelOfficeLine(phone, license),
        blocks: args.blocks,
    };
}
