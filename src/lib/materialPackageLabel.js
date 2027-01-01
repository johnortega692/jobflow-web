import { resolveSampleLabelLogo } from "./sampleLabelLogo";
export function ensurePackageShareToken(line) {
    if (line.shareToken.trim())
        return line;
    return { ...line, shareToken: crypto.randomUUID() };
}
export function materialPackageUrl(token, origin = window.location.origin, box) {
    const base = origin.replace(/\/$/, "");
    const url = `${base}/pkg/${encodeURIComponent(token.trim())}`;
    const place = Math.floor(box ?? 0);
    if (!Number.isFinite(place) || place < 1)
        return url;
    return `${url}?n=${place}`;
}
/** "1 of 4" for the package at this position in the order. */
export function packageLabelMark(index, total) {
    const count = Math.min(99, Math.max(1, Math.floor(total)));
    const place = Math.min(count, Math.max(1, Math.floor(index)));
    return `${place} of ${count}`;
}
/** Leading number in "4" or "4 rolls" is how many packages, and how many labels. Otherwise one. */
export function packageLabelCopies(packageQty) {
    const match = packageQty.trim().match(/^(\d+)/);
    const count = match ? Number(match[1]) : 1;
    if (!Number.isFinite(count) || count < 1)
        return 1;
    return Math.min(99, Math.floor(count));
}
export function packageLabelInput(args) {
    const material = args.line.wallcoveringName.trim();
    const product = args.line.product.trim() || material;
    const project = [args.jobNumber.trim(), args.jobName.trim()].filter(Boolean).join(" ");
    return {
        logoUrl: args.colorLogo ? args.letterhead.logo_url.trim() : resolveSampleLabelLogo(args.letterhead).url,
        qrKind: "product",
        qrUrl: args.qrUrl,
        companyName: args.letterhead.company_name,
        itemLabel: args.line.label.trim(),
        manufacturer: args.line.manufacturer.trim(),
        product,
        color: args.line.color.trim(),
        project,
        submittal: "",
        date: "",
        spec: "",
        address: "",
        officeLine: "",
        orientation: args.orientation ?? "portrait",
        bandText: "",
        packageMark: args.packageMark?.trim() ?? "",
        packageLayout: true,
        blocks: {
            submittal: false,
            date: false,
            spec: false,
        },
    };
}
