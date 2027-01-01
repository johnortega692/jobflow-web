import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function ProjectNavIcon({ id, className = "project-nav-icon" }) {
    const common = {
        className,
        width: 18,
        height: 18,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.75,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": true,
    };
    switch (id) {
        case "overview":
            return (_jsxs("svg", { ...common, children: [_jsx("rect", { x: "3", y: "3", width: "7", height: "7", rx: "1.5" }), _jsx("rect", { x: "14", y: "3", width: "7", height: "7", rx: "1.5" }), _jsx("rect", { x: "3", y: "14", width: "7", height: "7", rx: "1.5" }), _jsx("rect", { x: "14", y: "14", width: "7", height: "7", rx: "1.5" })] }));
        case "rfis":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M7.5 8.5h9M7.5 12h6" }), _jsx("path", { d: "M6 4h12a2 2 0 0 1 2 2v10l-3-2.5H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" }), _jsx("circle", { cx: "16.5", cy: "7.5", r: "2.25", fill: "currentColor", stroke: "none" }), _jsx("path", { d: "M16 6.75v1.5M15.25 7.5h1.5", stroke: "var(--bg-elevated)", strokeWidth: "1.25" })] }));
        case "submittals":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M8 6h8M8 10h8M8 14h5" }), _jsx("rect", { x: "5", y: "4", width: "14", height: "16", rx: "2" })] }));
        case "excel-paste":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M7 3h7l5 5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" }), _jsx("path", { d: "M14 3v5h5" }), _jsx("path", { d: "M8 12h8M8 16h8M8 12v4M12 12v4M16 12v4" })] }));
        case "orders":
            return (_jsxs("svg", { ...common, children: [_jsx("rect", { x: "4", y: "6", width: "16", height: "14", rx: "2" }), _jsx("path", { d: "M8 10h8M8 14h5" }), _jsx("path", { d: "M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" })] }));
        case "po":
            return (_jsxs("svg", { ...common, children: [_jsx("rect", { x: "5", y: "4", width: "14", height: "16", rx: "2" }), _jsx("path", { d: "M8 8h8M8 12h5" }), _jsx("path", { d: "M9 16h6", strokeWidth: "2" })] }));
        case "budget":
            return (_jsxs("svg", { ...common, children: [_jsx("rect", { x: "5", y: "4", width: "14", height: "18", rx: "2" }), _jsx("path", { d: "M9 8h6M9 12h6" }), _jsx("path", { d: "M12 16v-1.5a1.5 1.5 0 1 0-3 0V16" })] }));
        case "billing":
            return (_jsxs("svg", { ...common, children: [_jsx("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }), _jsx("path", { d: "M3 10h18" }), _jsx("path", { d: "M7 15h3" })] }));
        case "work-orders":
            return (_jsxs("svg", { ...common, children: [_jsx("rect", { x: "5", y: "3", width: "14", height: "18", rx: "2" }), _jsx("path", { d: "M9 8h6M9 12h6M9 16h4" }), _jsx("path", { d: "M8.5 8.5l1 1 2.5-2.5", strokeWidth: "1.5" })] }));
        case "cor-log":
            return (_jsxs("svg", { ...common, children: [_jsx("rect", { x: "5", y: "3", width: "14", height: "18", rx: "2" }), _jsx("path", { d: "M8 8h8M8 12h8M8 16h5" })] }));
        case "material-tracker":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M12 3l9 5-9 5-9-5 9-5z" }), _jsx("path", { d: "M3 13l9 5 9-5" })] }));
        case "notes":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M6 4h9l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" }), _jsx("path", { d: "M15 4v4h4" }), _jsx("path", { d: "M8 12h8M8 16h5" })] }));
        case "aha":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M3 15h18" }), _jsx("path", { d: "M6 15v-1c0-3.3 2.7-6 6-6s6 2.7 6 6v1" }), _jsx("path", { d: "M9.5 5h5" }), _jsx("path", { d: "M12 8V5" })] }));
        case "toolbox-talks":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M8 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" }), _jsx("path", { d: "M9 9h6M9 12h6M9 15h4" })] }));
        case "safety-inspections":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" }), _jsx("path", { d: "M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z" }), _jsx("path", { d: "M9 12l2 2 4-4" })] }));
        case "field-reports":
            return (_jsxs("svg", { ...common, children: [_jsx("path", { d: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" }), _jsx("path", { d: "M14 3v5h5" }), _jsx("path", { d: "M8 13h8M8 17h5" })] }));
        default:
            return null;
    }
}
