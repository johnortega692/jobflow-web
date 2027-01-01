import { fetchLetterheadLogoBlob } from "./letterheadLogo.js";
function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(reader.error ?? new Error("Could not read logo image."));
        reader.readAsDataURL(blob);
    });
}
function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
/** Inline logo as a data URI so Gmail and other clients show it without loading external URLs. */
export async function embedLogoUrlInHtml(html, logoUrl) {
    let url = logoUrl.trim();
    if (!url || !html.trim())
        return html;
    if (url.startsWith("data:"))
        return html;
    if (url.startsWith("/") && typeof window !== "undefined") {
        url = `${window.location.origin}${url}`;
    }
    try {
        const blob = await fetchLetterheadLogoBlob(url);
        if (!blob?.size)
            return html;
        const dataUrl = await blobToDataUrl(blob);
        let out = html.replace(/cid:logo_image/gi, dataUrl);
        out = out.split(url).join(dataUrl);
        const encodedUrl = escapeRegExp(url);
        out = out.replace(new RegExp(encodedUrl, "g"), dataUrl);
        return out;
    }
    catch {
        return html;
    }
}
