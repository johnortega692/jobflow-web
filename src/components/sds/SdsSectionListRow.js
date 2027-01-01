import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { paintManufacturerFullName } from "../../lib/paintManufacturerName";
import { sectionAttachmentBadges } from "../../lib/sdsPacketRequirements";
import { intendedUseHasSelfPriming } from "../../lib/sdsSectionModel";
function colorPieces(color) {
    return color
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
        const splitAt = part.indexOf("—");
        if (splitAt === -1)
            return { tag: part, location: "" };
        return {
            tag: part.slice(0, splitAt).trim(),
            location: part.slice(splitAt + 1).trim(),
        };
    })
        .filter((piece) => piece.tag || piece.location);
}
export function SdsSectionListRow({ section, index, packetType, dragging, dragOver, onDragStart, onDragOver, onDragLeave, onDrop, onDragEnd, onEdit, onRemove, showSelfPriming = false, onSelfPrimingChange, primerHint = "", }) {
    const badges = sectionAttachmentBadges(section, packetType);
    const title = [paintManufacturerFullName(section.manufacturer), section.product.trim()].filter(Boolean).join(" · ") ||
        "Untitled section";
    const pieces = colorPieces(section.color);
    const locations = [...new Set(pieces.map((piece) => piece.location).filter(Boolean))];
    const detail = [section.finish_type.trim(), section.system_material.trim(), ...locations]
        .filter(Boolean)
        .join(" · ");
    const colorTags = pieces.map((piece) => piece.tag).filter(Boolean);
    const spec = section.spec_section.trim();
    return (_jsxs("li", { className: `sds-section-row${dragging ? " sds-section-row--dragging" : ""}${dragOver ? " sds-section-row--dragover" : ""}`, onDragOver: onDragOver, onDragLeave: onDragLeave, onDrop: (e) => {
            e.preventDefault();
            onDrop();
        }, children: [_jsx("button", { type: "button", className: "sds-section-row-handle", draggable: true, "aria-label": `Reorder section ${index + 1}`, title: "Drag to reorder", "data-help": "drag-to-reorder", onDragStart: (e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(index));
                    onDragStart();
                }, onDragEnd: onDragEnd, children: "\u22EE\u22EE" }), _jsxs("div", { className: "sds-section-row-body", onDoubleClick: onEdit, children: [_jsxs("div", { className: "sds-section-row-top", children: [spec ? _jsx("span", { className: "sds-section-row-spec", children: spec }) : null, _jsx("strong", { className: "sds-section-row-title", children: title })] }), detail ? _jsx("p", { className: "sds-section-row-sub muted small", children: detail }) : null, primerHint ? _jsx("p", { className: "sds-section-row-sub sds-section-primer-hint small", children: primerHint }) : null, showSelfPriming ? (_jsxs("label", { className: "check sds-self-prime", "data-help": "self-priming", onDoubleClick: (event) => event.stopPropagation(), children: [_jsx("input", { type: "checkbox", checked: intendedUseHasSelfPriming(section.intended_use), onChange: (event) => onSelfPrimingChange?.(event.target.checked) }), "Self-priming"] })) : null, section.intended_use.trim() ? (_jsxs("p", { className: "sds-section-row-sub sds-section-row-notes muted small", children: ["Notes: ", section.intended_use.trim()] })) : null, colorTags.length > 0 ? (_jsx("div", { className: "sds-section-colors", children: colorTags.map((tag, tagIndex) => (_jsx("span", { className: "sds-section-color-tag", children: tag }, `${tag}-${tagIndex}`))) })) : null, badges.length > 0 && (_jsx("div", { className: "sds-section-row-badges", "aria-label": "Attachments", children: badges.map((badge) => (_jsx("span", { className: `sds-att-badge${badge.state === "missing_required" ? " sds-att-badge--warn" : ""}`, title: badge.state === "missing_required" ? `Required: ${badge.label}` : badge.label, children: badge.state === "missing_required" ? `⚠ ${badge.label}` : badge.label }, badge.kind))) }))] }), _jsxs("div", { className: "sds-section-row-actions", children: [_jsx("button", { type: "button", className: "sds-section-icon-btn", title: "Edit", "aria-label": "Edit section", "data-help": "edit", onClick: onEdit, children: _jsxs("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": true, children: [_jsx("path", { d: "M12 20h9" }), _jsx("path", { d: "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" })] }) }), _jsx("button", { type: "button", className: "sds-section-icon-btn sds-section-icon-btn--danger", title: "Remove", "aria-label": "Remove section", "data-help": "remove", onClick: onRemove, children: _jsxs("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": true, children: [_jsx("path", { d: "M3 6h18" }), _jsx("path", { d: "M8 6V4h8v2" }), _jsx("path", { d: "M19 6l-1 14H6L5 6" }), _jsx("path", { d: "M10 11v6" }), _jsx("path", { d: "M14 11v6" })] }) })] })] }));
}
