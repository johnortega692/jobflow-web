import { sendVendorEmailAsOrderEmailViaGas } from "./sendOrderEmailGas.js";
import { sendVendorEmailFromApp } from "./sendVendorEmail.js";
export function resolveScheduleEmailUrls(googleUrls) {
    return {
        fieldOrderUrl: (googleUrls.field_request_order ?? "").trim(),
    };
}
export function hasScheduleEmailChannel(urls, resendOk = false) {
    return Boolean(urls.fieldOrderUrl || resendOk);
}
/**
 * Browser "Send now": Resend (`EMAIL_FROM` domain) first, then Field Request Gmail.
 */
export function createBrowserScheduleEmailPoster(urls) {
    const fieldUrl = urls.fieldOrderUrl.trim();
    return async (_baseUrl, payload) => {
        try {
            return await sendVendorEmailFromApp(payload);
        }
        catch (resendErr) {
            const msg = resendErr instanceof Error ? resendErr.message : "";
            const resendMissing = /RESEND_API_KEY|EMAIL_FROM|not configured/i.test(msg);
            if (!resendMissing || !fieldUrl)
                throw resendErr;
            return await sendVendorEmailAsOrderEmailViaGas(fieldUrl, payload);
        }
    };
}
