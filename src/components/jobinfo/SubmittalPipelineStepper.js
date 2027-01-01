import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { DashboardTablerIcon } from "./DashboardTablerIcon";
import { paintSubmittalPipelineSteps, } from "../../lib/projectDashboardSnapshot";
function stepNodeClass(step) {
    const base = "job-header-submittal-node";
    if (step.done && step.tone === "approved")
        return `${base} ${base}--approved`;
    if (step.done && step.tone === "revision")
        return `${base} ${base}--revision`;
    if (step.done)
        return `${base} ${base}--done`;
    if (step.current)
        return `${base} ${base}--current`;
    return `${base} ${base}--future`;
}
function stepLabelClass(step) {
    const base = "job-header-submittal-label";
    if (step.done && step.tone === "revision")
        return `${base} ${base}--revision`;
    if (step.done && step.tone === "approved")
        return `${base} ${base}--approved`;
    if (step.done)
        return `${base} ${base}--done`;
    if (step.current)
        return `${base} ${base}--current`;
    return `${base} ${base}--future`;
}
export function SubmittalPipelineStepper({ tracker, revisionNumber = 0 }) {
    const steps = paintSubmittalPipelineSteps(tracker, revisionNumber);
    return (_jsxs("div", { className: "job-header-submittal-row", children: [_jsx("span", { className: "job-header-submittal-kicker", children: "Submittal" }), _jsx("div", { className: "job-header-submittal-stepper", role: "list", "aria-label": "Submittal pipeline", children: steps.map((step, index) => (_jsxs("div", { className: `job-header-submittal-step${index === steps.length - 1 ? " job-header-submittal-step--last" : ""}`, role: "listitem", children: [_jsx("div", { className: "job-header-submittal-step-main", children: step.status ? (_jsx("span", { className: `job-header-submittal-status job-header-submittal-status--${step.tone}`, children: step.label })) : (_jsxs(_Fragment, { children: [_jsx("div", { className: stepNodeClass(step), children: step.done ? _jsx(DashboardTablerIcon, { name: "check", size: 12 }) : index + 1 }), _jsx("span", { className: stepLabelClass(step), children: step.label }), step.badge ? _jsx("span", { className: "job-header-submittal-badge", children: step.badge }) : null] })) }), index < steps.length - 1 && (_jsx("div", { className: `job-header-submittal-connector${step.done && step.tone === "revision"
                                ? " job-header-submittal-connector--revision"
                                : step.done
                                    ? " job-header-submittal-connector--done"
                                    : ""}`, "aria-hidden": true }))] }, step.id))) })] }));
}
