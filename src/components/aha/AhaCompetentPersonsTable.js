import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const QUALIFICATIONS = [
    { value: "competent", label: "Competent" },
    { value: "qualified", label: "Qualified" },
    { value: "trained", label: "Trained" },
    { value: "qualified_licensed", label: "Qualified-Licensed" },
];
export function AhaCompetentPersonsTable({ rows, disabled, onChange }) {
    function patch(id, partial) {
        onChange(rows.map((row) => (row.id === id ? { ...row, ...partial } : row)));
    }
    return (_jsxs("section", { className: "card stack aha-table-card", children: [_jsx("h3", { children: "Competent / qualified persons" }), _jsx("div", { className: "aha-table-scroll", children: _jsxs("table", { className: "aha-grid-table aha-persons-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Activity" }), _jsx("th", { children: "Qualification" }), _jsx("th", { children: "N/A" }), _jsx("th", { children: "Employee name" }), _jsx("th", { children: "Note" }), _jsx("th", { className: "aha-col-action", "aria-label": "Actions" })] }) }), _jsx("tbody", { children: rows.map((row, index) => (_jsxs("tr", { className: row.na ? "aha-person-row--na" : undefined, children: [_jsx("td", { children: _jsx("input", { value: row.activity, disabled: disabled, "aria-label": `Activity ${index + 1}`, onChange: (event) => patch(row.id, { activity: event.target.value }) }) }), _jsx("td", { children: _jsx("select", { className: "aha-select", value: row.qualification, disabled: disabled, "aria-label": `Qualification ${index + 1}`, onChange: (event) => patch(row.id, { qualification: event.target.value }), children: QUALIFICATIONS.map((option) => (_jsx("option", { value: option.value, children: option.label }, option.value))) }) }), _jsx("td", { children: _jsx("label", { className: "check aha-na-check", children: _jsx("input", { type: "checkbox", checked: row.na, disabled: disabled, "aria-label": `N/A for activity ${index + 1}`, onChange: (event) => patch(row.id, { na: event.target.checked }) }) }) }), _jsx("td", { children: _jsx("input", { value: row.employee, disabled: disabled || row.na, "aria-label": `Employee name ${index + 1}`, onChange: (event) => patch(row.id, { employee: event.target.value }) }) }), _jsx("td", { children: _jsx("input", { className: "aha-note-input", value: row.note, disabled: disabled, "aria-label": `Note ${index + 1}`, onChange: (event) => patch(row.id, { note: event.target.value }) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "aha-row-delete", "aria-label": `Remove activity ${index + 1}`, disabled: disabled, onClick: () => onChange(rows.filter((item) => item.id !== row.id)), children: "\u00D7" }) })] }, row.id))) })] }) }), _jsx("div", { className: "aha-step-actions", children: _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: disabled, onClick: () => onChange([
                        ...rows,
                        {
                            id: crypto.randomUUID(),
                            activity: "",
                            qualification: "competent",
                            na: false,
                            note: "",
                            employee: "",
                        },
                    ]), children: "+ Add activity" }) })] }));
}
