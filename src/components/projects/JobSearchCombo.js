import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import "./JobSearchCombo.css";
const MAX_MATCHES = 50;
export function jobSearchLabel(project) {
    const name = project.jobName.trim() || "Untitled job";
    const number = project.jobNumber.trim();
    return number ? `${number} · ${name}` : name;
}
function matchesQuery(project, query) {
    const haystack = `${project.jobNumber} ${project.jobName}`.toLowerCase();
    return query
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .every((token) => haystack.includes(token));
}
/** Type a job number or name to filter; arrows + Enter or click to pick. */
export function JobSearchCombo({ projects, value, onChange, onPicked, disabled, autoFocus, id, ariaLabel, placeholder = "Search job # or name…", className, }) {
    const selected = projects.find((project) => project.id === value);
    const [query, setQuery] = useState(selected ? jobSearchLabel(selected) : "");
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const listRef = useRef(null);
    const listId = useId();
    useEffect(() => {
        if (selected)
            setQuery(jobSearchLabel(selected));
    }, [selected]);
    const matches = useMemo(() => {
        const trimmed = query.trim();
        if (!trimmed || (selected && jobSearchLabel(selected) === query))
            return projects.slice(0, MAX_MATCHES);
        return projects.filter((project) => matchesQuery(project, trimmed)).slice(0, MAX_MATCHES);
    }, [projects, selected, query]);
    useEffect(() => {
        listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
    }, [activeIndex, open]);
    function choose(project) {
        onChange(project.id);
        setQuery(jobSearchLabel(project));
        setOpen(false);
        onPicked?.();
    }
    function onKeyDown(event) {
        if (event.key === "ArrowDown") {
            event.preventDefault();
            if (!open)
                setOpen(true);
            else
                setActiveIndex((index) => Math.min(matches.length - 1, index + 1));
        }
        else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => Math.max(0, index - 1));
        }
        else if (event.key === "Enter") {
            const pick = open ? matches[activeIndex] : undefined;
            if (pick) {
                event.preventDefault();
                choose(pick);
            }
            else if (value) {
                event.preventDefault();
                onPicked?.();
            }
        }
        else if (event.key === "Escape" && open) {
            event.stopPropagation();
            setOpen(false);
        }
    }
    return (_jsxs("div", { className: ["job-search-combo", className].filter(Boolean).join(" "), children: [_jsx("input", { id: id, type: "text", role: "combobox", "aria-label": ariaLabel, "aria-expanded": open, "aria-controls": listId, "aria-autocomplete": "list", "aria-activedescendant": open && matches[activeIndex] ? `${listId}-opt-${activeIndex}` : undefined, autoComplete: "off", autoFocus: autoFocus, placeholder: placeholder, value: query, disabled: disabled, onFocus: (event) => {
                    setOpen(true);
                    if (selected)
                        event.currentTarget.select();
                }, onBlur: () => {
                    setOpen(false);
                    if (selected)
                        setQuery(jobSearchLabel(selected));
                }, onChange: (event) => {
                    setQuery(event.target.value);
                    if (value)
                        onChange("");
                    setActiveIndex(0);
                    setOpen(true);
                }, onKeyDown: onKeyDown }), open ? (_jsx("ul", { ref: listRef, id: listId, role: "listbox", "aria-label": "Jobs", className: "job-search-combo-list", children: matches.length === 0 ? (_jsx("li", { className: "job-search-combo-empty", children: "No jobs match." })) : (matches.map((project, index) => (_jsxs("li", { id: `${listId}-opt-${index}`, role: "option", "data-index": index, "aria-selected": project.id === value, className: `job-search-combo-option${index === activeIndex ? " is-active" : ""}`, onMouseEnter: () => setActiveIndex(index), onMouseDown: (event) => event.preventDefault(), onClick: () => choose(project), children: [_jsx("span", { className: "job-search-combo-number", children: project.jobNumber || "—" }), _jsx("span", { className: "job-search-combo-name", children: project.jobName || "Untitled job" })] }, project.id)))) })) : null] }));
}
