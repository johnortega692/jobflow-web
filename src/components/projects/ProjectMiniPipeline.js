import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { paintSubmittalPipelineSteps } from "../../lib/projectDashboardSnapshot";
function stageLabelClass(stage) {
    if (stage === "Approved")
        return "project-mini-pipeline-stage project-mini-pipeline-stage--approved";
    if (stage === "Match Existing")
        return "project-mini-pipeline-stage project-mini-pipeline-stage--match";
    if (stage === "Not Needed")
        return "project-mini-pipeline-stage project-mini-pipeline-stage--not-needed";
    if (stage === "Not started")
        return "project-mini-pipeline-stage project-mini-pipeline-stage--muted";
    return "project-mini-pipeline-stage project-mini-pipeline-stage--active";
}
export function ProjectMiniPipeline({ tracker, stage }) {
    const steps = paintSubmittalPipelineSteps(tracker);
    return (_jsxs("div", { className: "project-mini-pipeline", "aria-label": `Submittal: ${stage}`, children: [_jsx("div", { className: "project-mini-pipeline-dots", "aria-hidden": true, children: steps.map((step, index) => (_jsxs("div", { className: "project-mini-pipeline-step", children: [_jsx("div", { className: `project-mini-pipeline-dot${step.tone === "match"
                                ? " project-mini-pipeline-dot--match"
                                : step.tone === "skipped"
                                    ? " project-mini-pipeline-dot--skipped"
                                    : step.done && step.tone === "approved"
                                        ? " project-mini-pipeline-dot--approved"
                                        : step.done && step.tone === "revision"
                                            ? " project-mini-pipeline-dot--revision"
                                            : step.done
                                                ? " project-mini-pipeline-dot--done"
                                                : step.current
                                                    ? " project-mini-pipeline-dot--current"
                                                    : ""}` }), index < steps.length - 1 && (_jsx("div", { className: `project-mini-pipeline-connector${step.done && step.tone === "revision"
                                ? " project-mini-pipeline-connector--revision"
                                : step.done
                                    ? " project-mini-pipeline-connector--done"
                                    : ""}` }))] }, step.id))) }), _jsx("span", { className: stageLabelClass(stage), children: stage })] }));
}
