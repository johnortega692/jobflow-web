import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { parseFlexibleDate } from "../lib/dateInputUtils";
import { packageLabelCopies } from "../lib/materialPackageLabel";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { TrackingLink } from "../components/TrackingLink";
const TEXT_KEYS = [
    "job_number",
    "job_name",
    "label",
    "material_name",
    "manufacturer",
    "product",
    "color",
    "package_qty",
    "order_qty",
    "order_unit",
    "order_notes",
    "lead_time",
    "approval_received",
    "date_ordered",
    "ship_date",
    "install_date",
    "follow_up",
    "esd_follow_up",
    "tracking",
    "delivery_notes",
    "revision_notes",
    "image_url",
    "document_url",
];
const FLAG_KEYS = [
    "ordered",
    "sent_for_approval",
    "revision",
    "approved",
    "field_measure",
    "shops",
    "panels",
    "material_order",
    "delivered",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function asText(value) {
    return typeof value === "string" ? value : value == null ? "" : String(value);
}
function asFlag(value) {
    return value === true || value === "true";
}
function asCard(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return null;
    const row = value;
    const card = {};
    for (const key of TEXT_KEYS)
        card[key] = asText(row[key]);
    for (const key of FLAG_KEYS)
        card[key] = asFlag(row[key]);
    return card;
}
function httpUrl(value) {
    const text = value.trim();
    if (/^https?:\/\//i.test(text))
        return text;
    return "";
}
function monthDay(date) {
    return `${date.getMonth() + 1}/${date.getDate()}`;
}
function weekdayMonthDay(date) {
    return `${WEEKDAYS[date.getDay()]} ${monthDay(date)}`;
}
function dayStart(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
function relativeDay(date, now = new Date()) {
    const days = Math.round((dayStart(date) - dayStart(now)) / 86_400_000);
    if (days === 0)
        return "today";
    if (days === 1)
        return "tomorrow";
    if (days === -1)
        return "yesterday";
    if (days > 1)
        return `in ${days} days`;
    return `${Math.abs(days)} days ago`;
}
function firstDate(text) {
    const match = text.match(/\d{1,2}\/\d{1,2}\/\d{2,4}/);
    return match ? parseFlexibleDate(match[0]) : parseFlexibleDate(text);
}
function packageStatus(card) {
    if (card.delivered) {
        const stamped = firstDate(card.delivery_notes);
        return { label: stamped ? `Delivered ${monthDay(stamped)}` : "Delivered", tone: "delivered" };
    }
    if (card.material_order)
        return { label: "Material order", tone: "ordered" };
    if (card.revision && !card.approved)
        return { label: "Needs revision", tone: "revision" };
    if (card.approved)
        return { label: "Approved", tone: "approved" };
    if (card.sent_for_approval)
        return { label: "Sent approval", tone: "sent" };
    if (card.ordered)
        return { label: "Ordered", tone: "submittal" };
    return { label: "Not started", tone: "idle" };
}
function materialTitle(card) {
    const product = card.product.trim();
    const color = card.color.trim();
    const maker = card.manufacturer.trim();
    if (product && color)
        return `${[maker, product].filter(Boolean).join(" ")} — ${color}`;
    return card.material_name.trim() || product || maker || "Material";
}
function leadTimeLabel(value) {
    const text = value.trim();
    if (!text || /week/i.test(text))
        return text;
    return `${text} weeks`;
}
function historyItems(card) {
    const dated = [];
    const addDate = (label, raw) => {
        const text = raw.trim();
        if (!text)
            return;
        const date = parseFlexibleDate(text) ?? firstDate(text);
        dated.push({ label, value: text, at: date ? date.getTime() : Number.MAX_SAFE_INTEGER });
    };
    addDate("Approval received", card.approval_received);
    addDate("Date ordered", card.date_ordered);
    addDate("Ship date", card.ship_date);
    addDate("Follow up", card.follow_up);
    addDate("ESD follow up", card.esd_follow_up);
    addDate("Delivered", card.delivery_notes);
    if (card.lead_time.trim()) {
        dated.push({ label: "Lead time", value: leadTimeLabel(card.lead_time), at: Number.MAX_SAFE_INTEGER - 2 });
    }
    if (card.tracking.trim()) {
        dated.push({ label: "Tracking", value: card.tracking.trim(), at: Number.MAX_SAFE_INTEGER - 1 });
    }
    return dated.sort((a, b) => a.at - b.at || a.label.localeCompare(b.label));
}
export function MaterialPackagePage() {
    const { token } = useParams();
    const [searchParams] = useSearchParams();
    const [card, setCard] = useState(null);
    const [missing, setMissing] = useState(false);
    const [imageHidden, setImageHidden] = useState(false);
    const [zoomed, setZoomed] = useState(false);
    useEffect(() => {
        const code = token?.trim() ?? "";
        if (!code || !isSupabaseConfigured) {
            setMissing(true);
            return;
        }
        let cancelled = false;
        setMissing(false);
        setCard(null);
        setImageHidden(false);
        setZoomed(false);
        void supabase
            .rpc("material_package_card", { p_token: code })
            .then(({ data, error }) => {
            if (cancelled)
                return;
            if (error) {
                setMissing(true);
                return;
            }
            const next = asCard(data);
            if (!next)
                setMissing(true);
            else
                setCard(next);
        });
        return () => {
            cancelled = true;
        };
    }, [token]);
    const job = [card?.job_number, card?.job_name].filter(Boolean).join(" ");
    const title = card ? materialTitle(card) : "Material";
    const image = httpUrl(card?.image_url ?? "");
    const showImage = Boolean(image) && !imageHidden;
    const link = httpUrl(card?.document_url ?? "");
    const status = card ? packageStatus(card) : null;
    const packageCount = card ? packageLabelCopies(card.package_qty) : 1;
    const hasPackageCount = Boolean(card?.package_qty.trim().match(/^\d+/));
    const boxNumber = Number(searchParams.get("n"));
    const box = hasPackageCount && Number.isFinite(boxNumber) && boxNumber >= 1
        ? Math.min(packageCount, Math.floor(boxNumber))
        : 0;
    const order = [card?.order_qty, card?.order_unit].filter(Boolean).join(" ");
    const install = card ? parseFlexibleDate(card.install_date) : null;
    const history = card ? historyItems(card) : [];
    const needsRevision = Boolean(card?.revision && !card.approved);
    return (_jsxs("main", { className: "pkg-page", children: [_jsxs("article", { className: "pkg-sheet", children: [!card && !missing ? _jsx("p", { className: "pkg-muted", children: "Loading\u2026" }) : null, missing ? _jsx("h1", { className: "pkg-missing", children: "This package label is no longer on the tracker." }) : null, card && status ? (_jsxs(_Fragment, { children: [_jsxs("header", { className: "pkg-head", children: [_jsxs("div", { children: [_jsx("p", { className: "pkg-kicker", children: "Job" }), _jsx("h1", { children: job || "Material package" })] }), _jsx("p", { className: `pkg-status pkg-status-${status.tone}`, children: status.label })] }), showImage ? (_jsxs("div", { className: "pkg-photo", children: [_jsx("button", { type: "button", className: "pkg-photo-open", onClick: () => setZoomed(true), children: _jsx("img", { src: image, alt: "", onError: () => setImageHidden(true) }) }), _jsx("button", { type: "button", className: "pkg-zoom", onClick: () => setZoomed(true), children: "Tap to zoom" })] })) : null, _jsxs("section", { className: "pkg-identity", children: [_jsxs("p", { className: "pkg-identity-kicker", children: [card.label.trim() ? _jsx("span", { className: "pkg-code", children: card.label.trim() }) : null, _jsx("span", { children: "Wallcovering" })] }), _jsx("h2", { children: title })] }), _jsxs("section", { className: `pkg-stats${install ? "" : " pkg-stats-one"}`, children: [_jsxs("div", { children: [_jsx("p", { className: "pkg-kicker", children: "This box" }), _jsx("p", { className: "pkg-stat", children: box ? `Pkg ${box} of ${packageCount}` : hasPackageCount ? `${packageCount} packages` : "1 package" }), order ? _jsxs("p", { className: "pkg-stat-sub", children: [order, " ordered total"] }) : null] }), install ? (_jsxs("div", { children: [_jsx("p", { className: "pkg-kicker", children: "Install" }), _jsx("p", { className: "pkg-stat", children: weekdayMonthDay(install) }), _jsx("p", { className: "pkg-stat-sub pkg-stat-soon", children: relativeDay(install) })] })) : null] }), needsRevision ? (_jsxs("section", { className: "pkg-alert", children: [_jsx("p", { children: "Needs revision" }), _jsx("p", { children: card.revision_notes.trim() || "Check with PM before installing." })] })) : null, history.length > 0 ? (_jsxs("details", { className: "pkg-history", children: [_jsxs("summary", { children: [_jsx("span", { children: "Procurement history" }), _jsxs("span", { children: [history.length, " ", history.length === 1 ? "item" : "items"] })] }), _jsx("ol", { children: history.map((item) => (_jsxs("li", { children: [_jsx("span", { children: item.label }), item.label === "Tracking" ? _jsx(TrackingLink, { value: item.value }) : _jsx("span", { children: item.value })] }, `${item.label}-${item.value}`))) })] })) : null, link ? (_jsx("a", { className: "pkg-docs", href: link, target: "_blank", rel: "noopener noreferrer", children: "Product page" })) : null] })) : null] }), zoomed && showImage ? (_jsxs("div", { className: "pkg-zoom-layer", role: "presentation", onClick: () => setZoomed(false), children: [_jsx("button", { type: "button", className: "pkg-zoom-close", "aria-label": "Close photo", onClick: () => setZoomed(false), children: "Close" }), _jsx("img", { src: image, alt: title, onClick: (event) => event.stopPropagation() })] })) : null] }));
}
