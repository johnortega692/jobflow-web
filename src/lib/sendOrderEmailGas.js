import { googleSheetsPost } from "./googleSheetsApi.js";
/** Tiny valid PDF — fallback if sendJobFlowEmail is not deployed yet. */
const DIGEST_PDF_NAME = "JobFlow-notification.pdf";
const DIGEST_PDF_BASE64 = "JVBERi0xLjAKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PgplbmRvYmoKMyAwIG9iago8PC9UeXBlL1BhZ2UvTWVkaWFCb3hbMCAwIDYxMiA3OTJdPj4KZW5kb2JqCnhyZWYKMCA0CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAxMCAwMDAwMCBuIAowMDAwMDAwMDYxIDAwMDAwIG4gCjAwMDAwMDAxMTggMDAwMDAgbiAKdHJhaWxlcgo8PC9TaXplIDQvUm9vdCAxIDAgUj4+CnN0YXJ0eHJlZgoxOTUKJSVFT0YK";
function vendorPayloadToJobFlowEmail(payload) {
    return {
        to: payload.to.filter(Boolean).join(", "),
        cc: (payload.cc ?? []).filter(Boolean).join(", "),
        subject: payload.subject,
        htmlBody: payload.html,
        senderName: payload.from_name?.trim() || "JobFlow",
    };
}
function vendorPayloadToOrderEmail(payload) {
    return {
        ...vendorPayloadToJobFlowEmail(payload),
        attachmentName: DIGEST_PDF_NAME,
        attachmentBase64: DIGEST_PDF_BASE64,
    };
}
function orderEmailBody(params) {
    return {
        to: params.to,
        cc: params.cc ?? "",
        subject: params.subject,
        htmlBody: params.htmlBody,
        attachmentName: params.attachmentName ?? "",
        attachmentBase64: params.attachmentBase64 ?? "",
        senderName: params.senderName,
    };
}
function parseOrderEmailResponse(ok, status, text) {
    let data = {};
    try {
        data = text ? JSON.parse(text) : {};
    }
    catch {
        data = {};
    }
    if (!ok || data.success === false) {
        const msg = data.error ?? data.message ?? (text.trim().startsWith("<") ? "Email service was busy" : text.slice(0, 200));
        throw new Error(msg || `Email send failed (${status}).`);
    }
    if (data.success === true)
        return data.message ?? data.id ?? "sent-order-email";
    // Some deployments return HTTP 200 with a plain success message and no `success` flag.
    if (ok && status >= 200 && status < 300) {
        return data.message ?? data.id ?? "sent-order-email";
    }
    throw new Error(data.error ?? data.message ?? `Email send failed (${status}).`);
}
/** Server / Node — POST directly to Field Request Order web app (same as Field Tools). */
export async function sendOrderEmailGasDirect(baseUrl, params, action = "sendOrderEmail") {
    const base = baseUrl.trim().replace(/\?.*$/, "");
    if (!base)
        throw new Error("Field Request Order URL not configured.");
    const url = `${base}?action=${action}`;
    const upstream = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderEmailBody(params)),
    });
    const text = await upstream.text();
    return parseOrderEmailResponse(upstream.ok, upstream.status, text);
}
/** Browser — via /api/google-sheets proxy (CORS-safe). */
export async function sendOrderEmailViaGas(baseUrl, params, action = "sendOrderEmail") {
    const { status, text, json } = await googleSheetsPost(baseUrl, orderEmailBody(params), { action });
    const bodyText = text ||
        (typeof json === "object" && json != null ? JSON.stringify(json) : "");
    // Proxy returns HTTP 200 even when upstream failed; prefer upstream status in body when present.
    const upstreamOk = status >= 200 && status < 300;
    return parseOrderEmailResponse(upstreamOk, status, bodyText);
}
/** Digests: HTML-only sendJobFlowEmail, then sendOrderEmail + dummy PDF if that action is not deployed. */
export async function sendVendorEmailAsOrderEmailDirect(baseUrl, payload) {
    try {
        return await sendOrderEmailGasDirect(baseUrl, vendorPayloadToJobFlowEmail(payload), "sendJobFlowEmail");
    }
    catch {
        return sendOrderEmailGasDirect(baseUrl, vendorPayloadToOrderEmail(payload), "sendOrderEmail");
    }
}
export async function sendVendorEmailAsOrderEmailViaGas(baseUrl, payload) {
    try {
        return await sendOrderEmailViaGas(baseUrl, vendorPayloadToJobFlowEmail(payload), "sendJobFlowEmail");
    }
    catch {
        return sendOrderEmailViaGas(baseUrl, vendorPayloadToOrderEmail(payload), "sendOrderEmail");
    }
}
