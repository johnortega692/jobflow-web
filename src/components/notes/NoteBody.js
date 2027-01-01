import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function noteSubject(body) {
    const line = body.replace(/\r\n/g, "\n").split("\n").find((item) => item.trim());
    return line?.trim() || "Note";
}
function noteDetail(body) {
    const lines = body.replace(/\r\n/g, "\n").split("\n");
    const first = lines.findIndex((line) => line.trim());
    if (first === -1)
        return "";
    return lines.slice(first + 1).join("\n").trim();
}
export function NoteBody({ body }) {
    const subject = noteSubject(body);
    const detail = noteDetail(body);
    return (_jsxs("div", { className: "project-notes-body", children: [_jsx("div", { className: "project-notes-subject", children: subject }), detail ? (_jsxs("details", { className: "project-notes-details", onClick: (event) => event.stopPropagation(), children: [_jsx("summary", { children: "Message" }), _jsx("div", { className: "project-notes-details-body", children: detail })] })) : null] }));
}
