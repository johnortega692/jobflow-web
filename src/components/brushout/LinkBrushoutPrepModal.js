import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { formatDateTime } from "../../lib/strings";
export function LinkBrushoutPrepModal({ prep, onLink, onClose }) {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedId, setSelectedId] = useState("");
    const [mergeMode, setMergeMode] = useState("replace");
    const [error, setError] = useState(null);
    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const { data, error: err } = await supabase
                .from("projects")
                .select("*")
                .order("updated_at", { ascending: false });
            if (cancelled)
                return;
            setLoading(false);
            if (err) {
                setError(err.message);
                return;
            }
            setProjects(data ?? []);
        })();
        return () => {
            cancelled = true;
        };
    }, []);
    if (prep.status === "linked") {
        return (_jsx("div", { className: "modal-backdrop", onClick: onClose, children: _jsxs("div", { className: "modal card stack", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { children: "Already linked" }), _jsxs("p", { className: "muted", children: ["Prep ", prep.prep_id, " is already linked to a project.", prep.linked_job_key ? ` (project id: ${prep.linked_job_key})` : ""] }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Close" })] }) }));
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack paint-prep-modal", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { children: "Link prep to job" }), _jsxs("p", { className: "muted small", children: ["Select the project to receive these paint lines (", prep.line_count ?? prep.paint_items?.length ?? 0, " ", "line(s) from ", prep.prep_id, "). Only paint line data is copied into Paint submittals."] }), error && _jsx("div", { className: "banner banner-error", children: error }), loading ? (_jsx("p", { className: "muted", children: "Loading projects\u2026" })) : !projects.length ? (_jsx("p", { className: "muted", children: "No projects yet. Create a project first, then link this prep." })) : (_jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table compact selectable", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", {}), _jsx("th", { children: "Job #" }), _jsx("th", { children: "Name" }), _jsx("th", { children: "Updated" })] }) }), _jsx("tbody", { children: projects.map((p) => (_jsxs("tr", { className: selectedId === p.id ? "selected" : "", onClick: () => setSelectedId(p.id), children: [_jsx("td", { children: _jsx("input", { type: "radio", name: "link-project", checked: selectedId === p.id, onChange: () => setSelectedId(p.id) }) }), _jsx("td", { children: p.job_number }), _jsx("td", { children: p.job_name }), _jsx("td", { className: "muted small", children: formatDateTime(p.updated_at) })] }, p.id))) })] }) })), _jsxs("div", { className: "row-gap", children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", checked: mergeMode === "replace", onChange: () => setMergeMode("replace") }), "Replace existing paint lines"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", checked: mergeMode === "append", onChange: () => setMergeMode("append") }), "Append to existing lines"] })] }), _jsxs("div", { className: "row-gap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !selectedId, onClick: () => onLink(selectedId, mergeMode), children: "Link" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
