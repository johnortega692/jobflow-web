import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { emptyArchitectEntry, emptyGcEntry, emptyMaterialVendor, loadContactDirectory, mergeArchitects, mergeGeneralContractors, mergeMaterialVendors, parseArchitectsFromRows, parseGeneralContractorsFromRows, parseMaterialVendorsFromRows, parseSpreadsheetFile, saveContactDirectory, } from "../../lib/contactDirectory";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { defaultContactDirectory, } from "../../types/contactDirectory";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
const DIRECTORY_TABS = [
    { id: "gcs", label: "GCs" },
    { id: "vendors", label: "Vendors" },
    { id: "architects", label: "Architects" },
];
export function VendorArchitectSettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const { user } = useAuth();
    const [tab, setTab] = useState("gcs");
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const [vendorImportMode, setVendorImportMode] = useState("merge");
    const [architectImportMode, setArchitectImportMode] = useState("merge");
    const [gcImportMode, setGcImportMode] = useState("merge");
    const vendorFileRef = useRef(null);
    const architectFileRef = useRef(null);
    const gcFileRef = useRef(null);
    const trackData = data ?? defaultContactDirectory();
    const ready = !loading && data !== null && Boolean(user?.id);
    const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);
    useEffect(() => {
        if (!user?.id)
            return;
        setLoading(true);
        void loadContactDirectory(user.id)
            .then(setData)
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load directory"))
            .finally(() => setLoading(false));
    }, [user?.id]);
    const persist = useCallback(async () => {
        if (!user?.id || !data)
            return false;
        setSaving(true);
        setMessage(null);
        setError(null);
        const err = await saveContactDirectory(user.id, data);
        setSaving(false);
        if (err) {
            setError(err);
            return false;
        }
        markSaved();
        setMessage("Directory saved.");
        return true;
    }, [data, markSaved, user?.id]);
    useEffect(() => {
        if (!ready || !onBindActions || readOnly)
            return;
        onBindActions({
            save: persist,
            discard: () => {
                const snapshot = readBaseline();
                if (snapshot)
                    setData(snapshot);
            },
            getIsDirty,
        });
    }, [ready, onBindActions, persist, readBaseline, getIsDirty, readOnly]);
    async function onSave(e) {
        e.preventDefault();
        await persist();
    }
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading contact directory\u2026" });
    if (!data || !user?.id)
        return null;
    const tabCounts = {
        gcs: data.general_contractors.length,
        vendors: data.material_vendors.length,
        architects: data.architects.length,
    };
    async function importVendors(file) {
        if (!file)
            return;
        setError(null);
        try {
            const rows = await parseSpreadsheetFile(file);
            const imported = parseMaterialVendorsFromRows(rows);
            if (!imported.length) {
                setError("No vendor rows found. Expected columns: Name, Email, Phone, Products.");
                return;
            }
            setData((d) => d
                ? {
                    ...d,
                    material_vendors: mergeMaterialVendors(d.material_vendors, imported, vendorImportMode),
                }
                : d);
            setMessage(`Imported ${imported.length} vendor row(s) (${vendorImportMode === "merge" ? "merged" : "replaced"}). Click Save to keep.`);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Vendor import failed");
        }
        finally {
            if (vendorFileRef.current)
                vendorFileRef.current.value = "";
        }
    }
    async function importArchitects(file) {
        if (!file)
            return;
        setError(null);
        try {
            const rows = await parseSpreadsheetFile(file);
            const imported = parseArchitectsFromRows(rows);
            if (!imported.length) {
                setError("No architect rows found. Expected columns: Company, Address.");
                return;
            }
            setData((d) => d
                ? {
                    ...d,
                    architects: mergeArchitects(d.architects, imported, architectImportMode),
                }
                : d);
            setMessage(`Imported ${imported.length} architect row(s) (${architectImportMode === "merge" ? "merged" : "replaced"}). Click Save to keep.`);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Architect import failed");
        }
        finally {
            if (architectFileRef.current)
                architectFileRef.current.value = "";
        }
    }
    async function importGcs(file) {
        if (!file)
            return;
        setError(null);
        try {
            const rows = await parseSpreadsheetFile(file);
            const imported = parseGeneralContractorsFromRows(rows);
            if (!imported.length) {
                setError("No GC rows found. Expected columns: Name, Address, Office Phone.");
                return;
            }
            setData((d) => d
                ? {
                    ...d,
                    general_contractors: mergeGeneralContractors(d.general_contractors, imported, gcImportMode),
                }
                : d);
            setMessage(`Imported ${imported.length} GC row(s) (${gcImportMode === "merge" ? "merged" : "replaced"}). Click Save to keep.`);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "GC import failed");
        }
        finally {
            if (gcFileRef.current)
                gcFileRef.current.value = "";
        }
    }
    function patchVendor(i, patch) {
        setData((d) => {
            if (!d)
                return d;
            const material_vendors = [...d.material_vendors];
            material_vendors[i] = { ...material_vendors[i], ...patch };
            return { ...d, material_vendors };
        });
    }
    function patchArchitect(i, patch) {
        setData((d) => {
            if (!d)
                return d;
            const architects = [...d.architects];
            architects[i] = { ...architects[i], ...patch };
            return { ...d, architects };
        });
    }
    function patchGc(i, patch) {
        setData((d) => {
            if (!d)
                return d;
            const general_contractors = [...d.general_contractors];
            general_contractors[i] = { ...general_contractors[i], ...patch };
            return { ...d, general_contractors };
        });
    }
    return (_jsxs("form", { className: "stack contact-directory-settings", onSubmit: (e) => void onSave(e), children: [readOnly && _jsx(SharedSettingsNotice, {}), (error || message) && (_jsx("div", { className: `banner ${error ? "banner-error" : "banner-ok"}`, children: error ?? message })), _jsxs("div", { className: "contact-directory-folders-wrap", children: [_jsx("div", { className: "contact-directory-folders", role: "tablist", "aria-label": "Contact directory", children: DIRECTORY_TABS.map((item) => (_jsxs("button", { type: "button", role: "tab", id: `contact-directory-tab-${item.id}`, "aria-selected": tab === item.id, "aria-controls": `contact-directory-panel-${item.id}`, className: `contact-directory-folder${tab === item.id ? " contact-directory-folder--active" : ""}`, onClick: () => {
                                setTab(item.id);
                                setError(null);
                                setMessage(null);
                            }, children: [item.label, _jsx("span", { className: "contact-directory-folder-count", children: tabCounts[item.id] })] }, item.id))) }), _jsxs("fieldset", { disabled: readOnly, className: "contact-directory-folder-panel stack settings-shared-fieldset", role: "tabpanel", id: `contact-directory-panel-${tab}`, "aria-labelledby": `contact-directory-tab-${tab}`, children: [tab === "gcs" && (_jsxs(_Fragment, { children: [_jsxs("p", { className: "muted small", children: ["Saved GCs for Job info. Pick a name in GC Info to fill address and office phone. Import CSV / Excel with columns ", _jsx("strong", { children: "Name" }), ", ", _jsx("strong", { children: "Address" }), ",", " ", _jsx("strong", { children: "Office Phone" }), "."] }), !readOnly && (_jsxs("div", { className: "row-gap wrap contact-import-bar", children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", name: "gc-import-mode", checked: gcImportMode === "merge", onChange: () => setGcImportMode("merge") }), "Merge (skip duplicates)"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", name: "gc-import-mode", checked: gcImportMode === "replace", onChange: () => setGcImportMode("replace") }), "Replace all"] }), _jsx("input", { ref: gcFileRef, type: "file", accept: ".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", className: "sr-only", onChange: (e) => void importGcs(e.target.files?.[0] ?? null) }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => gcFileRef.current?.click(), children: "Import CSV / Excel\u2026" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => setData((d) => d ? { ...d, general_contractors: [...d.general_contractors, emptyGcEntry()] } : d), children: "Add GC" })] })), _jsx("div", { className: "paint-settings-table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "paint-settings-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Name" }), _jsx("th", { children: "Address" }), _jsx("th", { children: "Office phone" }), _jsx("th", {})] }) }), _jsx("tbody", { children: data.general_contractors.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 4, className: "muted small", children: "No GCs yet \u2014 import a file or add one manually." }) })) : (data.general_contractors.map((g, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: g.name, onChange: (e) => patchGc(i, { name: e.target.value }) }) }), _jsx("td", { children: _jsx("input", { value: g.address, onChange: (e) => patchGc(i, { address: e.target.value }) }) }), _jsx("td", { children: _jsx("input", { value: g.office_phone, onChange: (e) => patchGc(i, { office_phone: e.target.value }) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setData((d) => d
                                                                        ? {
                                                                            ...d,
                                                                            general_contractors: d.general_contractors.filter((_, j) => j !== i),
                                                                        }
                                                                        : d), children: "Remove" }) })] }, `gc-${i}`)))) })] }) })] })), tab === "vendors" && (_jsxs(_Fragment, { children: [_jsxs("p", { className: "muted small", children: ["Wallcovering sample orders and ", _jsx("strong", { children: "Orders by Vendor" }), ". Import from CSV or Excel with columns ", _jsx("strong", { children: "Name" }), ", ", _jsx("strong", { children: "Email" }), ", ", _jsx("strong", { children: "Phone" }), ",", " ", _jsx("strong", { children: "Products" }), " (same as desktop vendors.xlsx)."] }), !readOnly && (_jsxs("div", { className: "row-gap wrap contact-import-bar", children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", name: "vendor-import-mode", checked: vendorImportMode === "merge", onChange: () => setVendorImportMode("merge") }), "Merge (skip duplicates)"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", name: "vendor-import-mode", checked: vendorImportMode === "replace", onChange: () => setVendorImportMode("replace") }), "Replace all"] }), _jsx("input", { ref: vendorFileRef, type: "file", accept: ".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", className: "sr-only", onChange: (e) => void importVendors(e.target.files?.[0] ?? null) }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => vendorFileRef.current?.click(), children: "Import CSV / Excel\u2026" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => setData((d) => d ? { ...d, material_vendors: [...d.material_vendors, emptyMaterialVendor()] } : d), children: "Add vendor" })] })), _jsx("div", { className: "paint-settings-table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "paint-settings-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Name" }), _jsx("th", { children: "Email" }), _jsx("th", { children: "Phone" }), _jsx("th", { children: "Products" }), _jsx("th", {})] }) }), _jsx("tbody", { children: data.material_vendors.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 5, className: "muted small", children: "No vendors yet \u2014 import a file or add one manually." }) })) : (data.material_vendors.map((v, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: v.name, onChange: (e) => patchVendor(i, { name: e.target.value }) }) }), _jsx("td", { children: _jsx("input", { type: "email", value: v.email, onChange: (e) => patchVendor(i, { email: e.target.value }) }) }), _jsx("td", { children: _jsx("input", { value: v.phone, onChange: (e) => patchVendor(i, { phone: e.target.value }) }) }), _jsx("td", { children: _jsx("input", { value: v.products, onChange: (e) => patchVendor(i, { products: e.target.value }) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setData((d) => d
                                                                        ? {
                                                                            ...d,
                                                                            material_vendors: d.material_vendors.filter((_, j) => j !== i),
                                                                        }
                                                                        : d), children: "Remove" }) })] }, `mv-${i}`)))) })] }) })] })), tab === "architects" && (_jsxs(_Fragment, { children: [_jsxs("p", { className: "muted small", children: ["Import from CSV or Excel with columns ", _jsx("strong", { children: "Company" }), " and", " ", _jsx("strong", { children: "Address" }), " (same as desktop architects.xlsx). Used for specifier address lookup."] }), !readOnly && (_jsxs("div", { className: "row-gap wrap contact-import-bar", children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", name: "architect-import-mode", checked: architectImportMode === "merge", onChange: () => setArchitectImportMode("merge") }), "Merge (skip duplicates)"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", name: "architect-import-mode", checked: architectImportMode === "replace", onChange: () => setArchitectImportMode("replace") }), "Replace all"] }), _jsx("input", { ref: architectFileRef, type: "file", accept: ".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", className: "sr-only", onChange: (e) => void importArchitects(e.target.files?.[0] ?? null) }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => architectFileRef.current?.click(), children: "Import CSV / Excel\u2026" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => setData((d) => d ? { ...d, architects: [...d.architects, emptyArchitectEntry()] } : d), children: "Add architect" })] })), _jsx("div", { className: "paint-settings-table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "paint-settings-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Company" }), _jsx("th", { children: "Address" }), _jsx("th", {})] }) }), _jsx("tbody", { children: data.architects.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 3, className: "muted small", children: "No architects yet \u2014 import a file or add one manually." }) })) : (data.architects.map((a, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: a.company, onChange: (e) => patchArchitect(i, { company: e.target.value }) }) }), _jsx("td", { children: _jsx("input", { value: a.address, onChange: (e) => patchArchitect(i, { address: e.target.value }) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setData((d) => d ? { ...d, architects: d.architects.filter((_, j) => j !== i) } : d), children: "Remove" }) })] }, `arch-${i}`)))) })] }) })] }))] })] }), !readOnly && (_jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save directory" }))] }));
}
