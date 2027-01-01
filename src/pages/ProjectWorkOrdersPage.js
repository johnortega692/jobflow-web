import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import { useNavigate, useOutletContext } from "react-router-dom";
import { allocateEwoNumber, deleteExtraWorkTag, loadExtraWorkTags, openExtraWorkTagPdf, saveExtraWorkTagPrice, } from "../lib/extraWorkTags";
import { ContractListFilter } from "../components/jobinfo/ContractListFilter";
import { hasTransmittalContractSwitch, TRANSMITTAL_CONTRACT_LABELS, } from "../lib/jobInfo";
import { commitProjectUpdate, logProjectActivityEvent } from "../lib/projectActivity";
import { extraWorkSignatureContacts } from "../lib/jobInfo";
import { supabase } from "../lib/supabase";
import { computeBudgetFromCosts, formatMoney, nextEwoNumber, } from "../lib/workOrderCalc";
import { parseWorkOrderData } from "../types/workOrder";
import "./ProjectWorkOrdersPage.css";
function todayDisplay() {
    const d = new Date();
    return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;
}
/** List timestamp without seconds (e.g. 6/25/2026, 5:50 PM). */
function formatUpdatedAt(value) {
    if (!value)
        return "—";
    return new Date(value).toLocaleString(undefined, {
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}
function buildRowView(order) {
    const parsed = parseWorkOrderData(order.data);
    const budget = computeBudgetFromCosts(Number(order.material_cost), parsed.raw_cost, parsed.indirects);
    return { ...order, parsed, budget };
}
function moneyDraft(value) {
    return value == null ? "" : value.toFixed(2);
}
function parsePrice(value) {
    const trimmed = value.trim().replace(/[$,]/g, "");
    if (!trimmed)
        return null;
    const amount = Number(trimmed);
    if (!Number.isFinite(amount) || amount < 0 || amount > 9999999.99)
        return null;
    return Math.round(amount * 100) / 100;
}
function tagDateDisplay(iso) {
    const [year, month, day] = iso.split("-");
    if (!year || !month || !day)
        return iso || "—";
    return `${month}/${day}/${year}`;
}
function formatHourCount(value) {
    return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
function signedAtPhrase(value) {
    const formatted = formatUpdatedAt(value);
    if (!value || formatted === "—")
        return "";
    const comma = formatted.lastIndexOf(",");
    if (comma < 0)
        return formatted;
    return `${formatted.slice(0, comma)} at ${formatted.slice(comma + 1).trim()}`;
}
function tagNeedsPricing(tag) {
    return tag.status === "signed" && tag.laborAmount == null && tag.materialAmount == null;
}
function tagStatusLabel(status) {
    if (status === "waiting")
        return "Waiting for signature";
    if (status === "signed")
        return "Signed";
    if (status === "refused")
        return "Refused";
    return "Draft";
}
function tagStatusTone(status) {
    if (status === "waiting")
        return "waiting";
    if (status === "signed")
        return "signed";
    if (status === "refused")
        return "refused";
    return "draft";
}
function photoSrc(photo) {
    return photo.startsWith("data:") ? photo : `data:image/jpeg;base64,${photo}`;
}
function materialGroups(lines) {
    const groups = [];
    for (const line of lines) {
        const parts = line.name.split(" · ").map((part) => part.trim()).filter(Boolean);
        const label = parts.length >= 2 ? parts.slice(0, -1).join(" · ") : "Misc";
        const name = parts.length >= 2 ? parts[parts.length - 1] ?? line.name : line.name;
        const found = groups.find((group) => group.label === label);
        const item = { name, quantity: line.quantity };
        if (found)
            found.items.push(item);
        else
            groups.push({ label, items: [item] });
    }
    return groups;
}
function tagMatchesFilter(tag, filter) {
    if (filter === "needs")
        return tagNeedsPricing(tag);
    if (filter === "draft")
        return tag.status === "draft";
    if (filter === "waiting")
        return tag.status === "waiting";
    if (filter === "signed")
        return tag.status === "signed";
    return true;
}
function ExtraWorkPdfActions({ path, filename }) {
    const [busy, setBusy] = useState("");
    const [error, setError] = useState(null);
    async function open(download) {
        setBusy(download ? "download" : "view");
        setError(null);
        try {
            await openExtraWorkTagPdf(path, filename, download);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not open the PDF.");
        }
        finally {
            setBusy("");
        }
    }
    return (_jsxs("div", { className: "row wrap", style: { gap: 8, alignItems: "center" }, children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: busy !== "", onClick: () => void open(false), children: busy === "view" ? "Opening…" : "View PDF" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: busy !== "", onClick: () => void open(true), children: busy === "download" ? "Downloading…" : "Download PDF" }), error ? _jsx("span", { className: "muted small", children: error }) : null] }));
}
function FieldTagPhotos({ photos, tagNumber }) {
    const [viewIndex, setViewIndex] = useState(null);
    const [zipping, setZipping] = useState(false);
    const [zipError, setZipError] = useState("");
    useEffect(() => {
        if (viewIndex == null)
            return;
        function onKey(event) {
            if (event.key === "Escape")
                setViewIndex(null);
            if (event.key === "ArrowRight")
                setViewIndex((current) => (current == null ? current : (current + 1) % photos.length));
            if (event.key === "ArrowLeft")
                setViewIndex((current) => (current == null ? current : (current - 1 + photos.length) % photos.length));
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [photos.length, viewIndex]);
    async function downloadZip() {
        setZipping(true);
        setZipError("");
        try {
            const zip = new JSZip();
            for (let index = 0; index < photos.length; index += 1) {
                const src = photoSrc(photos[index] ?? "");
                const response = await fetch(src);
                if (!response.ok)
                    throw new Error("Could not read a photo.");
                const blob = await response.blob();
                const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
                zip.file(`${String(index + 1).padStart(2, "0")}.${ext}`, blob);
            }
            const file = await zip.generateAsync({ type: "blob" });
            const stem = tagNumber.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "field-tag";
            const url = URL.createObjectURL(file);
            const link = document.createElement("a");
            link.href = url;
            link.download = `${stem}-photos.zip`;
            link.click();
            URL.revokeObjectURL(url);
        }
        catch (e) {
            setZipError(e instanceof Error ? e.message : "Could not download the photos.");
        }
        finally {
            setZipping(false);
        }
    }
    const viewing = viewIndex != null ? photos[viewIndex] : "";
    return (_jsxs("div", { children: [_jsxs("div", { className: "field-tag-photo-head", children: [_jsxs("div", { className: "field-tag-block-label", children: ["Photos (", photos.length, ")"] }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: zipping, onClick: () => void downloadZip(), children: zipping ? "Preparing…" : "Download zip" })] }), _jsx("div", { className: "field-tag-photos", children: photos.map((photo, index) => (_jsx("button", { type: "button", onClick: () => setViewIndex(index), "aria-label": `View photo ${index + 1}`, children: _jsx("img", { src: photoSrc(photo), alt: "" }) }, index))) }), zipError ? _jsx("p", { className: "muted small", children: zipError }) : null, viewing ? (_jsx("div", { className: "field-tag-lightbox", role: "dialog", "aria-modal": "true", "aria-label": `Photo ${(viewIndex ?? 0) + 1} of ${photos.length}`, onClick: () => setViewIndex(null), children: _jsxs("div", { className: "field-tag-lightbox-frame", onClick: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "field-tag-lightbox-bar", children: [_jsxs("span", { children: [(viewIndex ?? 0) + 1, " of ", photos.length] }), _jsxs("span", { className: "field-tag-lightbox-actions", children: [photos.length > 1 ? (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: () => setViewIndex((current) => (current == null ? 0 : (current - 1 + photos.length) % photos.length)), children: "Previous" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: () => setViewIndex((current) => (current == null ? 0 : (current + 1) % photos.length)), children: "Next" })] })) : null, _jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: () => setViewIndex(null), children: "Close" })] })] }), _jsx("img", { src: photoSrc(viewing), alt: `Photo ${(viewIndex ?? 0) + 1}` })] }) })) : null] }));
}
const SIGN_EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
function ExtraWorkSignatureEmails({ project, projectId }) {
    const contacts = useMemo(() => extraWorkSignatureContacts(project.jobInfo), [project.jobInfo]);
    const saved = project.jobInfo.extra_work_sign_emails;
    const [checked, setChecked] = useState(saved);
    const [added, setAdded] = useState(() => saved.filter((email) => !extraWorkSignatureContacts(project.jobInfo).some((contact) => contact.email === email)));
    const [custom, setCustom] = useState("");
    const [saving, setSaving] = useState(false);
    const [note, setNote] = useState("");
    function toggle(email) {
        setChecked((current) => (current.includes(email) ? current.filter((item) => item !== email) : [...current, email]));
        setNote("");
    }
    function addCustom() {
        const email = custom.trim().toLowerCase();
        if (!SIGN_EMAIL_RE.test(email)) {
            setNote("Enter a valid email.");
            return;
        }
        setAdded((current) => (current.includes(email) || contacts.some((contact) => contact.email === email) ? current : [...current, email]));
        setChecked((current) => (current.includes(email) ? current : [...current, email]));
        setCustom("");
        setNote("");
    }
    async function save() {
        setSaving(true);
        setNote("");
        const data = project.data && typeof project.data === "object" && !Array.isArray(project.data)
            ? project.data
            : {};
        const jobInfo = data.job_info && typeof data.job_info === "object" && !Array.isArray(data.job_info)
            ? data.job_info
            : {};
        const message = await commitProjectUpdate({
            projectId,
            mergeData: { job_info: { ...jobInfo, extra_work_sign_emails: checked } },
            activity: { action: "project_data_saved", summary: "Extra work signature emails saved" },
        });
        setSaving(false);
        setNote(message ?? "Saved. Field Tools adds the checked emails to the signature.");
    }
    return (_jsxs("div", { className: "stack", children: [_jsxs("div", { children: [_jsx("h3", { children: "Signature emails" }), _jsx("p", { className: "muted small", children: "Checked emails are added to the extra work signature in Field Tools. Add anyone who is not already on the job." })] }), contacts.length === 0 && added.length === 0 ? (_jsx("p", { className: "muted small", children: "No emails are on this job yet." })) : (_jsxs("div", { className: "ewo-sign-email-list", children: [contacts.map((contact) => (_jsxs("label", { className: "ewo-sign-email", children: [_jsx("input", { type: "checkbox", checked: checked.includes(contact.email), onChange: () => toggle(contact.email) }), _jsxs("span", { className: "ewo-sign-email-text", children: [_jsx("span", { className: "ewo-sign-email-name", children: contact.label }), _jsx("span", { className: "ewo-sign-email-address", children: contact.email })] })] }, contact.email))), added.map((email) => (_jsxs("label", { className: "ewo-sign-email", children: [_jsx("input", { type: "checkbox", checked: checked.includes(email), onChange: () => toggle(email) }), _jsx("span", { className: "ewo-sign-email-text", children: _jsx("span", { className: "ewo-sign-email-name", children: email }) })] }, email)))] })), _jsxs("div", { className: "ewo-sign-add", children: [_jsx("input", { "aria-label": "Additional signature email", inputMode: "email", placeholder: "name@company.com", value: custom, onChange: (event) => setCustom(event.target.value), onKeyDown: (event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                addCustom();
                            }
                        } }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: addCustom, children: "Add email" }), _jsx("button", { type: "button", className: "btn btn-primary btn-small", disabled: saving, onClick: () => void save(), children: saving ? "Saving…" : "Save" })] }), note ? _jsx("span", { className: "muted small", children: note }) : null] }));
}
function FieldTagList({ tags, priceDrafts, setPriceDrafts, savingPriceId, savedPriceId, clearSaved, onSave, deletingId, onDelete, }) {
    const [filter, setFilter] = useState("all");
    const [openId, setOpenId] = useState(null);
    const counts = {
        all: tags.length,
        needs: tags.filter(tagNeedsPricing).length,
        draft: tags.filter((tag) => tag.status === "draft").length,
        waiting: tags.filter((tag) => tag.status === "waiting").length,
        signed: tags.filter((tag) => tag.status === "signed").length,
    };
    const chips = [
        { id: "all", label: "All" },
        { id: "needs", label: "Needs pricing" },
        { id: "draft", label: "Draft" },
        { id: "waiting", label: "Waiting" },
        { id: "signed", label: "Signed" },
    ];
    const visible = tags.filter((tag) => tagMatchesFilter(tag, filter));
    return (_jsxs("div", { className: "field-tags", children: [_jsx("div", { className: "field-tag-filters", role: "group", "aria-label": "Filter field tags", children: chips.map((chip) => (_jsxs("button", { type: "button", className: "field-tag-filter", "aria-pressed": filter === chip.id, onClick: () => setFilter(chip.id), children: [chip.label, _jsx("span", { className: "field-tag-chip-count", children: counts[chip.id] })] }, chip.id))) }), visible.length === 0 ? (_jsx("p", { className: "muted", children: "No tags match this filter." })) : (_jsxs("div", { className: "field-tag-list", children: [_jsxs("div", { className: "field-tag-head", "aria-hidden": "true", children: [_jsx("span", { children: "Tag" }), _jsx("span", { children: "Title" }), _jsx("span", { children: "Date" }), _jsx("span", { children: "Status" }), _jsx("span", {})] }), visible.map((tag) => {
                        const open = openId === tag.id;
                        const panelId = `field-tag-${tag.id}`;
                        const draft = priceDrafts[tag.id] ?? {
                            labor: moneyDraft(tag.laborAmount),
                            material: moneyDraft(tag.materialAmount),
                        };
                        const labor = parsePrice(draft.labor);
                        const material = parsePrice(draft.material);
                        const canSave = tag.status === "signed"
                            && (draft.labor.trim() !== moneyDraft(tag.laborAmount)
                                || draft.material.trim() !== moneyDraft(tag.materialAmount));
                        const hours = tag.hoursSummary;
                        const signedWhen = signedAtPhrase(tag.signedAt);
                        const signedWho = [tag.signerName, tag.signerCompany].filter(Boolean).join(", ");
                        const signedLine = [signedWho, signedWhen].filter(Boolean).join(", ");
                        const amount = tag.status === "signed" && (tag.laborAmount != null || tag.materialAmount != null)
                            ? formatMoney((tag.laborAmount ?? 0) + (tag.materialAmount ?? 0))
                            : "";
                        const title = tag.area.trim();
                        const statusNote = tag.status === "draft" || tag.status === "waiting"
                            ? "Not signed yet"
                            : tag.status === "signed" && tag.signerName.trim()
                                ? `Signed by ${tag.signerName.trim()}`
                                : amount;
                        const groups = materialGroups(tag.materialLines);
                        return (_jsxs("article", { className: `field-tag${open ? " field-tag--open" : ""}`, children: [_jsxs("button", { type: "button", className: "field-tag-row", "aria-expanded": open, "aria-controls": panelId, onClick: () => setOpenId((current) => (current === tag.id ? null : tag.id)), children: [_jsxs("span", { className: "field-tag-id", children: [_jsx("span", { className: "field-tag-number", children: tag.tagNumber || "—" }), _jsxs("span", { className: "field-tag-by", children: ["By ", tag.submittedByName] })] }), _jsx("span", { className: `field-tag-title${title ? "" : " field-tag-title--empty"}`, children: title || "No title" }), _jsx("span", { className: "field-tag-when", children: tagDateDisplay(tag.tagDate) }), _jsxs("span", { className: "field-tag-status", children: [_jsxs("span", { className: "field-tag-badges", children: [_jsxs("span", { className: `field-tag-badge field-tag-badge--${tagStatusTone(tag.status)}`, children: [_jsx("span", { className: "field-tag-dot", "aria-hidden": "true" }), tagStatusLabel(tag.status)] }), tagNeedsPricing(tag) ? _jsx("span", { className: "field-tag-needs", children: "Needs pricing" }) : null] }), statusNote ? _jsx("span", { className: "field-tag-pending", children: statusNote }) : null] }), _jsx("span", { className: "field-tag-chevron", "aria-hidden": "true", children: _jsx("svg", { width: "16", height: "16", viewBox: "0 0 16 16", fill: "none", children: _jsx("path", { d: "M4 6.2 8 10l4-3.8", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round" }) }) })] }), _jsx("div", { id: panelId, className: "field-tag-panel", hidden: !open, children: _jsxs("div", { className: "field-tag-detail", children: [_jsxs("div", { className: "field-tag-desc-block", children: [_jsx("div", { className: "field-tag-block-label", children: "Description" }), _jsx("div", { children: tag.description.trim() || "—" })] }), _jsxs("div", { className: "field-tag-detail-grid", children: [_jsxs("div", { className: "field-tag-detail-card", children: [_jsx("div", { className: "field-tag-block-label", children: "Hours" }), _jsx("div", { className: "field-tag-people", children: hours.people === 1 ? "1 person" : `${hours.people} people` }), _jsxs("div", { className: "field-tag-stats", children: [_jsxs("div", { className: "field-tag-stat", children: [_jsx("span", { children: "Reg" }), _jsx("strong", { children: formatHourCount(hours.regular) })] }), _jsxs("div", { className: "field-tag-stat", children: [_jsx("span", { children: "OT" }), _jsx("strong", { children: formatHourCount(hours.overtime) })] }), _jsxs("div", { className: "field-tag-stat", children: [_jsx("span", { children: "DT" }), _jsx("strong", { children: formatHourCount(hours.doubleTime) })] })] }), hours.premium > 0 ? (_jsxs("div", { className: "muted small", children: [formatHourCount(hours.premium), " premium only"] })) : null] }), _jsxs("div", { className: "field-tag-detail-card", children: [_jsxs("div", { className: "field-tag-block-label", children: ["Materials (", tag.materialLines.length, ")"] }), groups.length === 0 ? (_jsx("div", { className: "muted small", children: "No materials recorded" })) : (groups.map((group) => (_jsxs("div", { className: "field-tag-material-group", children: [_jsx("div", { className: "field-tag-block-label", children: group.label }), group.items.map((item, index) => (_jsxs("div", { className: "field-tag-material-row", children: [_jsx("span", { children: item.name }), item.quantity ? _jsxs("strong", { children: ["\u00D7 ", item.quantity] }) : null] }, `${item.name}-${index}`)))] }, group.label))))] }), _jsxs("div", { className: "field-tag-detail-card", children: [_jsx("div", { className: "field-tag-block-label", children: "Pricing" }), tag.status === "signed" ? (_jsxs(_Fragment, { children: [tagNeedsPricing(tag) ? _jsx("p", { className: "muted small", children: "Signed. Ready for labor and material pricing." }) : null, _jsxs("div", { className: "field-tag-price", children: [_jsxs("label", { children: ["Labor $", _jsx("input", { "aria-label": `Labor price for tag ${tag.tagNumber}`, inputMode: "decimal", value: draft.labor, onChange: (event) => {
                                                                                            if (savedPriceId === tag.id)
                                                                                                clearSaved();
                                                                                            const next = event.target.value;
                                                                                            setPriceDrafts((current) => ({
                                                                                                ...current,
                                                                                                [tag.id]: { ...(current[tag.id] ?? draft), labor: next },
                                                                                            }));
                                                                                        } })] }), _jsxs("label", { children: ["Material $", _jsx("input", { "aria-label": `Material price for tag ${tag.tagNumber}`, inputMode: "decimal", value: draft.material, onChange: (event) => {
                                                                                            if (savedPriceId === tag.id)
                                                                                                clearSaved();
                                                                                            const next = event.target.value;
                                                                                            setPriceDrafts((current) => ({
                                                                                                ...current,
                                                                                                [tag.id]: { ...(current[tag.id] ?? draft), material: next },
                                                                                            }));
                                                                                        } })] }), _jsxs("div", { className: "field-tag-price-total", children: [_jsx("span", { className: "muted small", children: "Total" }), _jsx("strong", { children: labor != null && material != null ? formatMoney(labor + material) : "—" }), canSave ? (_jsx("button", { type: "button", className: "btn btn-primary btn-small", disabled: savingPriceId === tag.id, onClick: () => onSave(tag), children: savingPriceId === tag.id ? "Saving…" : "Save" })) : savedPriceId === tag.id ? (_jsx("span", { className: "muted small", children: "Saved" })) : null] })] })] })) : (_jsxs("p", { className: "field-tag-locked muted small", children: [_jsxs("svg", { width: "14", height: "14", viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", children: [_jsx("rect", { x: "3.25", y: "7", width: "9.5", height: "6.5", rx: "1.4", stroke: "currentColor", strokeWidth: "1.4" }), _jsx("path", { d: "M5.25 7V5.1a2.75 2.75 0 0 1 5.5 0V7", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" })] }), "Available after the tag is signed."] }))] })] }), tag.status === "signed" ? (_jsxs("div", { className: "field-tag-detail-card", children: [_jsx("div", { className: "field-tag-block-label", children: "Files" }), tag.pdfPath ? (_jsx(ExtraWorkPdfActions, { path: tag.pdfPath, filename: tag.pdfFilename || `Extra work tag ${tag.tagNumber}.pdf` })) : (_jsx("p", { className: "muted small", children: "The PDF is saved when the signed tag is emailed." }))] })) : null, tag.status === "signed" ? (_jsxs("div", { className: "field-tag-detail-card", children: [_jsx("div", { className: "field-tag-block-label", children: "Signed by" }), signedLine ? _jsx("p", { className: "small", children: signedLine }) : null, tag.signaturePng ? (_jsx("img", { className: "field-tag-signature", src: tag.signaturePng, alt: "Signature" })) : null] })) : null, tag.status === "refused" && (tag.signerName || tag.refusedNote) ? (_jsxs("div", { className: "field-tag-detail-card", children: [_jsx("div", { className: "field-tag-block-label", children: "Refused by" }), _jsxs("p", { className: "small", children: [tag.signerName, tag.signerCompany ? `, ${tag.signerCompany}` : "", tag.refusedNote ? ` — ${tag.refusedNote}` : ""] })] })) : null, tag.photos.length > 0 ? (_jsx("div", { className: "field-tag-detail-card field-tag-photos-card", children: _jsx(FieldTagPhotos, { photos: tag.photos, tagNumber: tag.tagNumber }) })) : null, _jsx("div", { className: "field-tag-delete", children: _jsx("button", { type: "button", className: "btn btn-danger-soft btn-small", disabled: deletingId === tag.id, onClick: () => onDelete(tag), children: deletingId === tag.id ? "Deleting…" : "Delete tag" }) })] }) })] }, tag.id));
                    })] }))] }));
}
function StatusMark({ on, label }) {
    if (on) {
        return (_jsx("span", { className: "work-orders-status-ok", "aria-label": label, children: "\u2713" }));
    }
    return (_jsx("span", { className: "work-orders-status-empty", "aria-label": `Not ${label.toLowerCase()}`, children: "\u2014" }));
}
export function ProjectWorkOrdersPage() {
    const { project, projectId } = useOutletContext();
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [tags, setTags] = useState([]);
    const [priceDrafts, setPriceDrafts] = useState({});
    const [savingPriceId, setSavingPriceId] = useState(null);
    const [savedPriceId, setSavedPriceId] = useState(null);
    const [deletingTagId, setDeletingTagId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [contractFilter, setContractFilter] = useState("all");
    const [section, setSection] = useState("orders");
    const showContractColumn = hasTransmittalContractSwitch(project);
    async function load() {
        setLoading(true);
        const ordersPromise = supabase
            .from("work_orders")
            .select("*")
            .eq("project_id", projectId)
            .order("updated_at", { ascending: false });
        const tagsPromise = loadExtraWorkTags(projectId);
        const [{ data, error: err }, tagResult] = await Promise.all([ordersPromise, tagsPromise]);
        if (err)
            setError(err.message);
        else
            setOrders((data ?? []));
        if (tagResult.error)
            setError(tagResult.error);
        else
            setTags(tagResult.tags);
        setLoading(false);
    }
    useEffect(() => {
        void load();
    }, [projectId]);
    useEffect(() => {
        const next = {};
        for (const tag of tags) {
            if (tag.status !== "signed")
                continue;
            next[tag.id] = {
                labor: moneyDraft(tag.laborAmount),
                material: moneyDraft(tag.materialAmount),
            };
        }
        setPriceDrafts(next);
    }, [tags]);
    const rows = useMemo(() => orders.map(buildRowView), [orders]);
    const filteredRows = useMemo(() => {
        if (contractFilter === "all")
            return rows;
        return rows.filter((row) => row.parsed.contract === contractFilter);
    }, [contractFilter, rows]);
    const summary = useMemo(() => {
        let totalAmount = 0;
        let pendingFsi = 0;
        for (const row of filteredRows) {
            totalAmount += Number(row.total_amount);
            if (!row.parsed.fsi_checked)
                pendingFsi += 1;
        }
        return { totalAmount, pendingFsi, count: filteredRows.length };
    }, [filteredRows]);
    const showOrderTable = filteredRows.length > 0;
    useEffect(() => {
        setContractFilter("all");
        setSection("orders");
    }, [projectId]);
    function openOrder(id) {
        navigate(`/projects/${projectId}/work-orders/${id}`);
    }
    function onRowKeyDown(e, id) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openOrder(id);
        }
    }
    async function savePrice(tag) {
        const draft = priceDrafts[tag.id] ?? {
            labor: moneyDraft(tag.laborAmount),
            material: moneyDraft(tag.materialAmount),
        };
        const labor = parsePrice(draft.labor);
        const material = parsePrice(draft.material);
        if (labor == null || material == null) {
            setError("Enter a labor amount and a material amount.");
            return;
        }
        setSavingPriceId(tag.id);
        setError(null);
        const message = await saveExtraWorkTagPrice(tag.id, labor, material);
        setSavingPriceId(null);
        if (message) {
            setError(message);
            return;
        }
        setTags((current) => current.map((row) => (row.id === tag.id ? { ...row, laborAmount: labor, materialAmount: material } : row)));
        setSavedPriceId(tag.id);
    }
    async function deleteTag(tag) {
        const label = tag.tagNumber || "this tag";
        const signedNote = tag.status === "signed" ? " It is signed, so its signature and PDF are deleted too." : "";
        if (!window.confirm(`Delete field tag ${label}?${signedNote} This can't be undone.`))
            return;
        setDeletingTagId(tag.id);
        setError(null);
        const message = await deleteExtraWorkTag(tag.id);
        setDeletingTagId(null);
        if (message) {
            setError(message);
            return;
        }
        setTags((current) => current.filter((row) => row.id !== tag.id));
    }
    async function createWorkOrder() {
        const nextNum = await allocateEwoNumber(projectId, orders.map((o) => o.ewo_number), nextEwoNumber);
        const { data: userData } = await supabase.auth.getUser();
        const { data, error: err } = await supabase
            .from("work_orders")
            .insert({
            project_id: projectId,
            ewo_number: nextNum,
            ewo_date: todayDisplay(),
            created_by: userData.user?.id ?? null,
        })
            .select()
            .single();
        if (err) {
            setError(err.message);
            return;
        }
        await logProjectActivityEvent({
            projectId,
            action: "work_order_created",
            summary: `EWO #${nextNum} created`,
        });
        navigate(`/projects/${projectId}/work-orders/${data.id}`);
    }
    return (_jsxs("div", { className: "stack work-orders-page", children: [_jsxs("nav", { className: "submittals-hub-tabs job-tracker-tabs", role: "tablist", "aria-label": "Work order sections", children: [_jsx("button", { type: "button", role: "tab", id: "work-orders-tab-orders", "aria-selected": section === "orders", "aria-controls": "work-orders-panel-orders", className: `job-tracker-tab${section === "orders" ? " job-tracker-tab--active" : ""}`, onClick: () => setSection("orders"), children: "Work orders" }), _jsxs("button", { type: "button", role: "tab", id: "work-orders-tab-field", "aria-selected": section === "field", "aria-controls": "work-orders-panel-field", className: `job-tracker-tab${section === "field" ? " job-tracker-tab--active" : ""}`, onClick: () => setSection("field"), children: ["Field tags", tags.length > 0 ? _jsx("span", { className: "submittals-hub-tab-count", children: tags.length }) : null] })] }), _jsxs("section", { className: "card stack", children: [error && _jsx("div", { className: "banner banner-error", children: error }), section === "orders" && (_jsxs("div", { className: "stack", role: "tabpanel", id: "work-orders-panel-orders", "aria-labelledby": "work-orders-tab-orders", children: [_jsxs("div", { className: "work-orders-toolbar", children: [_jsx(ContractListFilter, { project: project, value: contractFilter, onChange: setContractFilter }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => void createWorkOrder(), children: "New EWO" })] }), loading ? (_jsx("p", { className: "muted", children: "Loading work orders\u2026" })) : !showOrderTable && orders.length === 0 ? (_jsx("p", { className: "muted", children: "No work orders yet. Create an EWO to enter labor, material, and totals." })) : !showOrderTable ? (_jsxs("p", { className: "muted", children: ["No work orders for", " ", contractFilter === "all" ? "this job" : TRANSMITTAL_CONTRACT_LABELS[contractFilter], "."] })) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "billing-calc-stat-strip work-orders-summary", children: [_jsxs("div", { className: "billing-calc-stat-tile", children: [_jsx("span", { className: "billing-calc-stat-label", children: "Total EWOs" }), _jsx("strong", { className: "billing-calc-stat-value", children: summary.count })] }), _jsxs("div", { className: "billing-calc-stat-tile", children: [_jsx("span", { className: "billing-calc-stat-label", children: "Total amount" }), _jsx("strong", { className: "billing-calc-stat-value work-orders-stat-ok", children: formatMoney(summary.totalAmount) })] }), _jsxs("div", { className: "billing-calc-stat-tile", children: [_jsx("span", { className: "billing-calc-stat-label", children: "Not added FSI" }), _jsx("strong", { className: `billing-calc-stat-value${summary.pendingFsi > 0 ? " work-orders-stat-warn" : ""}`, children: summary.pendingFsi })] })] }), _jsx("div", { className: "table-wrap work-orders-table-wrap", children: _jsxs("table", { className: "data-table work-orders-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "EWO #" }), showContractColumn && _jsx("th", { children: "Contract" }), _jsx("th", { children: "Date" }), _jsx("th", { className: "num", children: "Hrs" }), _jsx("th", { className: "num", children: "Total" }), _jsx("th", { className: "num", children: "Mat" }), _jsx("th", { className: "num", children: "Indirects" }), _jsx("th", { className: "num", children: "Raw Lab" }), _jsx("th", { className: "num", children: "Budget" }), _jsx("th", { className: "work-orders-status-col", children: "FSI" }), _jsx("th", { className: "work-orders-status-col", children: "Delivered" }), _jsx("th", { children: "Updated" }), _jsx("th", { className: "work-orders-chevron-col", "aria-hidden": "true" })] }) }), _jsx("tbody", { children: filteredRows.map((o) => (_jsxs("tr", { className: "work-orders-row", tabIndex: 0, role: "link", "aria-label": `Open EWO ${o.ewo_number}`, onClick: () => openOrder(o.id), onKeyDown: (e) => onRowKeyDown(e, o.id), children: [_jsx("td", { children: o.ewo_number }), showContractColumn && (_jsx("td", { className: "muted small", children: TRANSMITTAL_CONTRACT_LABELS[o.parsed.contract] })), _jsx("td", { children: o.ewo_date || "—" }), _jsx("td", { className: "num", children: o.parsed.hours > 0
                                                                    ? o.parsed.hours.toLocaleString(undefined, { maximumFractionDigits: 1 })
                                                                    : "—" }), _jsx("td", { className: "num", children: formatMoney(Number(o.total_amount)) }), _jsx("td", { className: "num", children: formatMoney(o.budget.material_minus_10) }), _jsx("td", { className: "num", children: formatMoney(o.budget.indirects) }), _jsx("td", { className: "num", children: formatMoney(o.budget.raw_labor) }), _jsx("td", { className: "num", children: formatMoney(o.budget.budget_total) }), _jsx("td", { className: "work-orders-status-col", children: _jsx(StatusMark, { on: o.parsed.fsi_checked, label: "Added FSI" }) }), _jsx("td", { className: "work-orders-status-col", children: _jsx(StatusMark, { on: o.delivered, label: "Delivered" }) }), _jsx("td", { className: "work-orders-updated", children: formatUpdatedAt(o.updated_at) }), _jsx("td", { className: "work-orders-chevron-col", "aria-hidden": "true", children: _jsx("span", { className: "work-orders-chevron", children: "\u203A" }) })] }, o.id))) })] }) })] }))] })), section === "field" && (_jsx("div", { className: "stack", role: "tabpanel", id: "work-orders-panel-field", "aria-labelledby": "work-orders-tab-field", children: loading ? (_jsx("p", { className: "muted", children: "Loading work orders\u2026" })) : (_jsxs(_Fragment, { children: [_jsx(ExtraWorkSignatureEmails, { project: project, projectId: projectId }), _jsxs("div", { children: [_jsx("h3", { children: "Field tags" }), _jsx("p", { className: "muted small field-tag-intro", children: "Tags saved from Field Tools. They share this job's EWO numbers. Enter labor and materials after a tag is signed." })] }), tags.length === 0 ? (_jsx("p", { className: "muted", children: "No field tags yet." })) : (_jsx(FieldTagList, { tags: tags, priceDrafts: priceDrafts, setPriceDrafts: setPriceDrafts, savingPriceId: savingPriceId, savedPriceId: savedPriceId, clearSaved: () => setSavedPriceId(null), onSave: (tag) => void savePrice(tag), deletingId: deletingTagId, onDelete: (tag) => void deleteTag(tag) }))] })) }))] })] }));
}
