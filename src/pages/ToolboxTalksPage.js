import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { formatDateTime } from "../lib/strings";
import { loadToolboxTalks } from "../lib/toolboxTalks";
function signedInLabel(count) {
    return count === 1 ? "1 signed in" : `${count} signed in`;
}
export function ToolboxTalksPage() {
    const { projectId } = useOutletContext();
    const [talks, setTalks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        void loadToolboxTalks(projectId).then((result) => {
            if (cancelled)
                return;
            setLoading(false);
            setError(result.error);
            setTalks(result.talks);
        });
        return () => {
            cancelled = true;
        };
    }, [projectId]);
    return (_jsxs("section", { className: "card stack", children: [_jsx("p", { className: "muted small", children: "Submitted from Field Tools for this job." }), error && _jsx("div", { className: "banner banner-error", children: error }), loading ? (_jsx("p", { className: "muted small", children: "Loading toolbox talks\u2026" })) : talks.length === 0 ? (_jsx("p", { className: "muted", children: "No toolbox talks have been submitted for this job yet." })) : (_jsx("div", { className: "stack", children: talks.map((talk) => (_jsxs("article", { className: "job-activity-item", children: [_jsx("div", { className: "job-activity-item-main", children: _jsx("span", { className: "job-activity-action", children: talk.title }) }), _jsxs("div", { className: "job-activity-meta muted small", children: [talk.submittedByName, " \u00B7 ", formatDateTime(talk.completedAt), " \u00B7 ", signedInLabel(talk.attendeeCount)] }), talk.notes ? _jsx("div", { className: "job-activity-summary", children: talk.notes }) : null] }, talk.id))) }))] }));
}
