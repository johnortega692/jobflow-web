export const SAMPLE_LABEL_PRINT_KEY = "sample_label_print";
export function defaultSampleLabelPrintPrefs() {
    return {
        logo: true,
        project: true,
        submittal: true,
        spec: true,
        date: true,
        addressPhone: true,
        license: true,
        companyWebsiteUrl: "",
        orientation: "portrait",
        bandText: "Wallcovering Sample",
        media: "niimbot",
    };
}
export function normalizeSampleLabelPrintPrefs(raw) {
    const base = defaultSampleLabelPrintPrefs();
    if (!raw || typeof raw !== "object")
        return base;
    const record = raw;
    const flag = (key) => typeof record[key] === "boolean" ? record[key] : base[key];
    return {
        logo: flag("logo"),
        project: flag("project"),
        submittal: flag("submittal"),
        spec: flag("spec"),
        date: flag("date"),
        addressPhone: flag("addressPhone"),
        license: flag("license"),
        companyWebsiteUrl: typeof record.companyWebsiteUrl === "string" ? record.companyWebsiteUrl.trim() : "",
        orientation: record.orientation === "landscape" ? "landscape" : "portrait",
        bandText: typeof record.bandText === "string" ? record.bandText : "Wallcovering Sample",
        media: record.media === "sheet" ? "sheet" : "niimbot",
    };
}
