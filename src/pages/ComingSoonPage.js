import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useOutletContext } from "react-router-dom";
export function ComingSoonPage({ title, detail }) {
    const { project } = useOutletContext();
    return (_jsxs("section", { className: "card stack coming-soon", children: [_jsx("h2", { children: title }), _jsx("p", { className: "muted", children: detail }), _jsxs("p", { children: ["This module is on the roadmap for ", _jsx("strong", { children: project.job_number }), ". Desktop JobFlow already supports it \u2014 we're porting it to the web app in phases."] })] }));
}
