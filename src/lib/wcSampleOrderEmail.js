import { buildEmailSignatureHtml, buildEmailSignaturePlain } from "./emailSignature";
import { emailParagraph } from "./outlookClipboard";
function escHtml(s) {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}
function firstName(vendor) {
    const word = vendor.trim().split(/\s+/)[0];
    return word || "Team";
}
export function sampleOrderGreeting(vendorName) {
    const name = vendorName.trim();
    if (!name)
        return "Dear Team,";
    return `Dear ${firstName(name)},`;
}
export function buildWcSampleOrderSubject(jobNumber, jobName) {
    return `Sample Request - Project ${jobNumber} ${jobName}`.trim();
}
function formatSpecifierLine(architect, specifierAddress) {
    const name = architect.trim() || "TBD";
    if (!architect.trim())
        return `${name} - TBD`;
    if (specifierAddress.trim())
        return `${name} - ${specifierAddress.trim()}`;
    return `${name} - TBD`;
}
function formatItemPlain(item, index) {
    const prefix = item.scope === "Wallcovering" ? "" : `[${item.scope}] `;
    let line = `${index}. ${prefix}${item.manufacturer} - `;
    if (item.color.trim())
        line += `${item.product} - Color: ${item.color}`;
    else
        line += item.product;
    if (item.scope === "Wallcovering" && item.qtyOrLabel.trim()) {
        line += ` (QTY: ${item.qtyOrLabel.trim()})`;
    }
    else if (item.scope === "FRP" && item.qtyOrLabel.trim()) {
        line += ` (Label: ${item.qtyOrLabel.trim()})`;
    }
    return line;
}
function formatItemHtml(item, index) {
    const typeTag = item.scope === "Wallcovering" ? "" : `<strong>[${escHtml(item.scope)}]</strong> `;
    let line = `${index}. ${typeTag}${escHtml(item.manufacturer)} - `;
    if (item.color.trim()) {
        line += `${escHtml(item.product)} - Color: ${escHtml(item.color)}`;
    }
    else {
        line += escHtml(item.product);
    }
    if (item.scope === "Wallcovering" && item.qtyOrLabel.trim()) {
        line += ` (QTY: ${escHtml(item.qtyOrLabel.trim())})`;
    }
    else if (item.scope === "FRP" && item.qtyOrLabel.trim()) {
        line += ` (Label: ${escHtml(item.qtyOrLabel.trim())})`;
    }
    return line;
}
function sampleQtyLine(qty) {
    const count = Math.max(1, Math.floor(qty ?? 6) || 6);
    return count === 1 ? "(Quantity: 1 sample each)" : `(Quantity: ${count} samples each)`;
}
export function buildWcSampleOrderPlainBody(params) {
    const greeting = sampleOrderGreeting(params.vendor);
    const shipping = params.shippingAddress.trim() || "[Please provide address for sample delivery]";
    const lines = [
        greeting,
        "",
        `I hope this email finds you well. We have been awarded Project ${params.jobNumber} - ${params.jobName} and would like to request material samples.`,
        "",
        "Requested Items",
        "",
    ];
    params.items.forEach((item, i) => {
        lines.push(formatItemPlain(item, i + 1));
    });
    lines.push("", sampleQtyLine(params.qty), "", "Project Information", `• Job Number: ${params.jobNumber}`, `• Project Name: ${params.jobName}`, `• Job Location: ${params.jobLocation.trim() || "TBD"}`, `• Specifier: ${formatSpecifierLine(params.architect, params.specifierAddress)}`, "", "Please ship samples to the following:", "", `Attn: ${params.pmName.trim() || "PM"}`, shipping, "", "Lead Time", "Could you please provide the current lead time for the requested material? If the lead time varies based on the requested quantity, please include the estimated lead time for the quantities listed above.");
    lines.push("", "Please let me know if you need any additional information to process this request. We appreciate your assistance and look forward to working with you on this project.", "", "Best regards,");
    if (params.signature) {
        lines.push("", buildEmailSignaturePlain(params.signature));
    }
    return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
export function buildWcSampleOrderHtmlBody(params) {
    const greeting = sampleOrderGreeting(params.vendor);
    const shipping = params.shippingAddress.trim() || "[Please provide address for sample delivery]";
    const shippingHtml = escHtml(shipping).replace(/\n/g, "<br>");
    let fragment = emailParagraph(escHtml(greeting)) +
        emailParagraph(`I hope this email finds you well. We have been awarded Project ${escHtml(params.jobNumber)} - ${escHtml(params.jobName)} and would like to request material samples.`) +
        emailParagraph("<strong>Requested Items</strong>");
    params.items.forEach((item, i) => {
        fragment += emailParagraph(formatItemHtml(item, i + 1));
    });
    fragment += emailParagraph(sampleQtyLine(params.qty));
    fragment += emailParagraph(`Project Information<br>
• Job Number: ${escHtml(params.jobNumber)}<br>
• Project Name: ${escHtml(params.jobName)}<br>
• Job Location: ${escHtml(params.jobLocation.trim() || "TBD")}<br>
• Specifier: ${escHtml(formatSpecifierLine(params.architect, params.specifierAddress))}`);
    fragment += emailParagraph(`Please ship samples to the following:<br>Attn: ${escHtml(params.pmName.trim() || "PM")}<br>${shippingHtml}`);
    fragment += emailParagraph("<strong>Lead Time</strong><br>Could you please provide the current lead time for the requested material? If the lead time varies based on the requested quantity, please include the estimated lead time for the quantities listed above.");
    fragment += emailParagraph("Please let me know if you need any additional information to process this request. We appreciate your assistance and look forward to working with you on this project.");
    fragment += emailParagraph("Best regards,");
    if (params.signature) {
        fragment += buildEmailSignatureHtml(params.signature, params.logoUrl ?? "");
    }
    return `<html><body style="font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.4; color: #333;">${fragment}</body></html>`;
}
/** @deprecated Prefer buildWcSampleOrderPlainBody + buildWcSampleOrderSubject */
export function buildWcSampleOrderEmail(params) {
    return {
        subject: buildWcSampleOrderSubject(params.jobNumber, params.jobName),
        body: buildWcSampleOrderPlainBody({
            vendor: params.vendor,
            jobNumber: params.jobNumber,
            jobName: params.jobName,
            jobLocation: params.jobLocation ?? "",
            architect: params.architect,
            specifierAddress: params.specifierAddress ?? "",
            shippingAddress: params.shippingAddress,
            pmName: params.pmName ?? "",
            items: params.items,
        }),
    };
}
export function orderedWallcoveringItems(items) {
    return items.flatMap((i, sourceIndex) => {
        if (!(i.manufacturer.trim() || i.product.trim() || i.color.trim()))
            return [];
        return [
            {
                scope: "Wallcovering",
                manufacturer: i.manufacturer,
                product: i.product,
                color: i.color,
                qtyOrLabel: i.qty,
                sourceIndex,
                order: Boolean(i.order),
            },
        ];
    });
}
export function orderedFrpItems(items) {
    return items.flatMap((i, sourceIndex) => {
        if (!(i.manufacturer.trim() || i.product.trim() || i.color.trim()))
            return [];
        return [
            {
                scope: "FRP",
                manufacturer: i.manufacturer,
                product: i.product,
                color: i.color,
                qtyOrLabel: i.label,
                sourceIndex,
                order: Boolean(i.order),
            },
        ];
    });
}
export const WC_SHIPPING_ADDRESS_KEY = "jobflow_wc_shipping_address";
export function loadWcShippingAddress() {
    try {
        return localStorage.getItem(WC_SHIPPING_ADDRESS_KEY) ?? "";
    }
    catch {
        return "";
    }
}
export function saveWcShippingAddress(address) {
    try {
        localStorage.setItem(WC_SHIPPING_ADDRESS_KEY, address);
    }
    catch {
        /* ignore */
    }
}
