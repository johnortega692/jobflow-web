import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { formatDateTime } from "../../lib/strings";
import { FILE_STORAGE_QUOTA_BYTES, formatStorageBytes, loadStorageUsage, storageBucketLabel, storageFileName, } from "../../lib/storageUsage";
export function StorageSettingsSection() {
    const [usage, setUsage] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setUsage(await loadStorageUsage());
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not load storage.");
        }
        finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => {
        void load();
    }, [load]);
    const used = usage?.buckets.filter((row) => row.files > 0) ?? [];
    const widest = used.reduce((max, row) => Math.max(max, row.bytes), 0);
    return (_jsxs("div", { className: "stack", children: [_jsxs("div", { className: "settings-section-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "File storage" }), _jsx("p", { className: "muted", style: { margin: "4px 0 0", maxWidth: 640 }, children: "Uploaded files across the company, including SDS packets, receipts, work orders, and other attachments." })] }), _jsx("button", { type: "button", className: "btn", onClick: () => void load(), disabled: loading, children: loading ? "Refreshing…" : "Refresh" })] }), error ? _jsx("div", { className: "banner banner-error", children: error }) : null, loading && !usage ? _jsx("p", { className: "muted", children: "Loading storage\u2026" }) : null, usage ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "storage-usage-summary", children: [_jsxs("p", { className: "storage-usage-total", children: [_jsx("strong", { children: formatStorageBytes(usage.totalBytes) }), _jsxs("span", { className: "muted", children: ["used of ", formatStorageBytes(FILE_STORAGE_QUOTA_BYTES)] })] }), _jsx("span", { className: "storage-usage-quota", "aria-hidden": true, children: _jsx("span", { style: {
                                        width: `${Math.min(100, Math.max(usage.totalBytes > 0 ? 2 : 0, (usage.totalBytes / FILE_STORAGE_QUOTA_BYTES) * 100))}%`,
                                    } }) }), _jsxs("p", { className: "muted small storage-usage-left", children: [formatStorageBytes(Math.max(0, FILE_STORAGE_QUOTA_BYTES - usage.totalBytes)), " left", " · ", usage.totalFiles === 1 ? "1 file" : `${usage.totalFiles} files`] })] }), used.length === 0 ? (_jsx("p", { className: "muted", children: "No uploaded files yet." })) : (_jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Area" }), _jsx("th", { children: "Files" }), _jsx("th", { children: "Size" })] }) }), _jsx("tbody", { children: used.map((row) => (_jsxs("tr", { children: [_jsx("td", { children: storageBucketLabel(row.bucket) }), _jsx("td", { children: row.files }), _jsx("td", { children: _jsxs("div", { className: "storage-usage-size", children: [_jsx("span", { children: formatStorageBytes(row.bytes) }), _jsx("span", { className: "storage-usage-bar", "aria-hidden": true, children: _jsx("span", { style: { width: `${widest > 0 ? Math.max(4, (row.bytes / widest) * 100) : 0}%` } }) })] }) })] }, row.bucket))) })] }) })), usage.largest.length > 0 ? (_jsxs(_Fragment, { children: [_jsx("h3", { className: "storage-usage-subhead", children: "Largest files" }), _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "File" }), _jsx("th", { children: "Area" }), _jsx("th", { children: "Size" }), _jsx("th", { children: "Uploaded" })] }) }), _jsx("tbody", { children: usage.largest.map((file) => (_jsxs("tr", { children: [_jsx("td", { title: file.path, children: storageFileName(file.path) }), _jsx("td", { children: storageBucketLabel(file.bucket) }), _jsx("td", { children: formatStorageBytes(file.bytes) }), _jsx("td", { className: "muted", children: file.createdAt ? formatDateTime(file.createdAt) : "—" })] }, `${file.bucket}/${file.path}`))) })] }) })] })) : null] })) : null] }));
}
