import { authFetch } from "./apiAuth.js";
import { sendVendorEmailViaGas } from "./sendVendorEmailGas.js";
/** Prefer Gmail via Field Request Order when gasUrl is set; otherwise Resend API. */
export async function sendVendorEmail(payload, options) {
    const gasUrl = options?.gasUrl?.trim();
    if (gasUrl) {
        const id = await sendVendorEmailViaGas(gasUrl, payload, options?.gasAction);
        return { id, channel: "gas" };
    }
    const id = await sendVendorEmailFromApp(payload);
    return { id, channel: "resend" };
}
export async function sendVendorEmailFromApp(payload) {
    const res = await authFetch("/api/send-vendor-email", {
        method: "POST",
        body: JSON.stringify(payload),
    });
    const data = (await res.json());
    if (!res.ok)
        throw new Error(data.error ?? `Send failed (${res.status})`);
    return data.id ?? "sent";
}
