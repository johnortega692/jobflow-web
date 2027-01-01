import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from "react";
import { browserTextWidth, layoutOverlaySegments, overlaySegments, spacingForOverlay } from "../../lib/workOrderOverlayLayout";
import { TOTAL_LABEL_AMOUNT_GAP, isTotalRowVisible } from "../../lib/workOrderTotalPositions";
import { WorkOrderScanBoxLayer } from "./WorkOrderScanBoxLayer";
const BASE_DISPLAY_WIDTH = 630;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;
function clampZoom(z) {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));
}
export function WorkOrderCanvas({ backgroundUrl, pageWidth, pageHeight, overlays, display, textSpacing, selectedId, onSelect, onMove, scanBoxes, showScanBoxes, selectedScanBox, onSelectScanBox, onScanBoxChange, scanSetupHint, }) {
    const [zoom, setZoom] = useState(1);
    const scrollRef = useRef(null);
    const displayWidth = BASE_DISPLAY_WIDTH * zoom;
    const scale = displayWidth / pageWidth;
    const displayHeight = pageHeight * scale;
    const dragRef = useRef(null);
    const [draggingId, setDraggingId] = useState(null);
    useEffect(() => {
        const el = scrollRef.current;
        if (!el)
            return;
        const onWheel = (e) => {
            if (!e.ctrlKey && !e.metaKey)
                return;
            e.preventDefault();
            setZoom((z) => clampZoom(z + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)));
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, []);
    const onPointerDown = useCallback((e, o) => {
        e.preventDefault();
        e.stopPropagation();
        onSelectScanBox(null);
        onSelect(o.id);
        e.target.setPointerCapture(e.pointerId);
        dragRef.current = {
            id: o.id,
            startX: e.clientX,
            startY: e.clientY,
            origX: o.x,
            origY: o.y,
        };
        setDraggingId(o.id);
    }, [onSelect, onSelectScanBox]);
    const onPointerMove = useCallback((e) => {
        const d = dragRef.current;
        if (!d)
            return;
        const dx = (e.clientX - d.startX) / scale;
        const dy = (e.clientY - d.startY) / scale;
        onMove(d.id, Math.max(0, d.origX + dx), Math.max(0, d.origY + dy));
    }, [onMove, scale]);
    const onPointerUp = useCallback(() => {
        dragRef.current = null;
        setDraggingId(null);
    }, []);
    if (!backgroundUrl) {
        return (_jsx("div", { className: "ewo-canvas-empty", children: _jsx("p", { className: "muted", children: "Upload a work order PDF or image to begin placing text overlays." }) }));
    }
    return (_jsxs("div", { className: "ewo-canvas-wrap", children: [_jsxs("div", { className: "ewo-canvas-toolbar row-between wrap", children: [_jsx("span", { className: "muted small", children: "Ctrl + scroll to zoom" }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: zoom <= MIN_ZOOM, onClick: () => setZoom((z) => clampZoom(z - ZOOM_STEP)), "aria-label": "Zoom out", children: "\u2212" }), _jsxs("span", { className: "ewo-canvas-zoom-label muted small", children: [Math.round(zoom * 100), "%"] }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: zoom >= MAX_ZOOM, onClick: () => setZoom((z) => clampZoom(z + ZOOM_STEP)), "aria-label": "Zoom in", children: "+" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: zoom === 1, onClick: () => setZoom(1), children: "Reset" })] })] }), _jsxs("div", { className: "ewo-canvas-scroll", ref: scrollRef, children: [scanSetupHint && (_jsx("div", { className: "ewo-canvas-setup-hint", role: "status", children: scanSetupHint })), _jsxs("div", { className: "ewo-canvas-stage", style: { width: displayWidth, height: displayHeight }, onClick: () => {
                            onSelect(null);
                            onSelectScanBox(null);
                        }, onPointerMove: onPointerMove, onPointerUp: onPointerUp, onPointerLeave: onPointerUp, children: [_jsx("img", { src: backgroundUrl, alt: "Work order background", className: "ewo-canvas-bg", draggable: false, width: displayWidth, height: displayHeight }), showScanBoxes && scanBoxes.ewo && (_jsx(WorkOrderScanBoxLayer, { kind: "ewo", bbox: scanBoxes.ewo, scale: scale, selected: selectedScanBox === "ewo", onSelect: () => {
                                    onSelect(null);
                                    onSelectScanBox("ewo");
                                }, onChange: (bbox) => onScanBoxChange("ewo", bbox) })), showScanBoxes && scanBoxes.job && (_jsx(WorkOrderScanBoxLayer, { kind: "job", bbox: scanBoxes.job, scale: scale, selected: selectedScanBox === "job", onSelect: () => {
                                    onSelect(null);
                                    onSelectScanBox("job");
                                }, onChange: (bbox) => onScanBoxChange("job", bbox) })), showScanBoxes && scanBoxes.date && (_jsx(WorkOrderScanBoxLayer, { kind: "date", bbox: scanBoxes.date, scale: scale, selected: selectedScanBox === "date", onSelect: () => {
                                    onSelect(null);
                                    onSelectScanBox("date");
                                }, onChange: (bbox) => onScanBoxChange("date", bbox) })), overlays.map((o) => {
                                if (o.section === "total" && !isTotalRowVisible(o.label, display))
                                    return null;
                                const isTotal = o.section === "total";
                                const totalGap = TOTAL_LABEL_AMOUNT_GAP * scale;
                                const rowGap = spacingForOverlay(o, textSpacing);
                                const segments = isTotal ? [] : overlaySegments(o, display);
                                const spaced = !isTotal && segments.length
                                    ? layoutOverlaySegments(segments, rowGap, o.font_size)
                                    : null;
                                const totalWidth = isTotal
                                    ? (TOTAL_LABEL_AMOUNT_GAP + browserTextWidth(o.amount, o.font_size)) * scale
                                    : undefined;
                                return (_jsx("div", { className: `ewo-overlay${isTotal ? " ewo-overlay-total" : " ewo-overlay-spaced"}${selectedId === o.id ? " ewo-overlay-selected" : ""}${draggingId === o.id ? " ewo-overlay-dragging" : ""}`, style: {
                                        left: o.x * scale,
                                        top: o.y * scale,
                                        color: o.color,
                                        fontSize: o.font_size * scale,
                                        ...(spaced ? { width: spaced.width * scale } : {}),
                                        ...(totalWidth != null ? { width: totalWidth } : {}),
                                    }, onPointerDown: (e) => onPointerDown(e, o), children: isTotal ? (_jsxs("span", { className: "ewo-total-row", children: [display.show_total_labels && (_jsx("span", { className: "ewo-total-label", children: o.label })), _jsx("span", { className: "ewo-total-amount", style: { left: totalGap }, children: o.amount })] })) : (_jsx("span", { className: "ewo-spaced-row", children: spaced?.segments.map((seg, i) => (_jsx("span", { className: "ewo-spaced-segment", style: { left: spaced.offsets[i] * scale }, children: seg.text }, i))) })) }, o.id));
                            })] })] })] }));
}
