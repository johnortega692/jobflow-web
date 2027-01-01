import { jsx as _jsx } from "react/jsx-runtime";
function stageClass(stage) {
    if (stage === "Approved")
        return "project-submittal-pill project-submittal-pill--approved";
    if (stage === "Match Existing")
        return "project-submittal-pill project-submittal-pill--match";
    if (stage === "Not Needed")
        return "project-submittal-pill project-submittal-pill--not-needed";
    if (stage === "Not started")
        return "project-submittal-pill project-submittal-pill--not-started";
    return "project-submittal-pill project-submittal-pill--active";
}
export function SubmittalStagePill({ stage }) {
    return _jsx("span", { className: stageClass(stage), children: stage });
}
