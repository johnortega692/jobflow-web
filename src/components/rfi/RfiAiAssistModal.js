import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { requestRfiAssist } from "../../lib/rfiAssist";
export function RfiAiAssistModal({ projectName, subject, question, solutionText, onApply, onClose, }) {
    const hasExistingSolution = Boolean(solutionText.trim());
    const [generateSolution, setGenerateSolution] = useState(hasExistingSolution);
    const [aiSubject, setAiSubject] = useState("");
    const [aiQuestion, setAiQuestion] = useState("");
    const [aiSolution, setAiSolution] = useState("");
    const [status, setStatus] = useState("Click Generate to tighten your RFI wording.");
    const [statusOk, setStatusOk] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [hasResult, setHasResult] = useState(false);
    const showSolution = generateSolution || hasExistingSolution;
    async function onGenerate() {
        setGenerating(true);
        setHasResult(false);
        setStatusOk(false);
        setAiSubject("");
        setAiQuestion("");
        setAiSolution("");
        setStatus("Sending to Claude…");
        try {
            const result = await requestRfiAssist({
                project_name: projectName,
                subject,
                question,
                solution_text: solutionText,
                generate_solution: generateSolution || hasExistingSolution,
            });
            setAiSubject(result.subject);
            setAiQuestion(result.question);
            setAiSolution(result.solution_text ?? "");
            setHasResult(true);
            setStatusOk(true);
            setStatus("Review the tighter wording, edit if needed, then Apply to Form.");
        }
        catch (e) {
            setStatusOk(false);
            setStatus(e instanceof Error ? e.message : "AI assist failed");
        }
        finally {
            setGenerating(false);
        }
    }
    function onApplyToForm() {
        const subj = aiSubject.trim();
        const req = aiQuestion.trim();
        const sol = aiSolution.trim();
        if (!req && !sol && !subj) {
            setStatusOk(false);
            setStatus("Generate AI text first.");
            return;
        }
        onApply(req, sol || undefined, subj || undefined);
        setStatusOk(true);
        setStatus("Applied to form.");
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack rfi-ai-modal", onClick: (e) => e.stopPropagation(), role: "dialog", "aria-labelledby": "rfi-ai-title", children: [_jsxs("div", { className: "row-between wrap rfi-ai-header", children: [_jsxs("div", { children: [_jsx("h3", { id: "rfi-ai-title", children: "\u2726 AI Assist" }), _jsxs("p", { className: "muted small", children: ["Project: ", projectName || "—", " | Subject: ", subject || "—"] })] }), !hasExistingSolution && (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: generateSolution, onChange: (e) => setGenerateSolution(e.target.checked) }), "Also generate Proposed Solution"] }))] }), _jsxs("div", { className: "rfi-ai-col-labels", children: [_jsx("span", { className: "muted small", children: "ORIGINAL (current form text)" }), _jsx("span", { className: "small rfi-ai-accent-label", children: "AI GENERATED (editable before applying)" })] }), _jsxs("div", { className: "rfi-ai-columns", children: [_jsxs("div", { className: "stack", children: [_jsx("strong", { className: "small", children: "SUBJECT" }), _jsx("input", { readOnly: true, className: "rfi-ai-readonly", value: subject, placeholder: "(empty)" })] }), _jsxs("div", { className: "stack", children: [_jsx("strong", { className: "small", children: "SUBJECT" }), _jsx("input", { value: aiSubject, onChange: (e) => setAiSubject(e.target.value), placeholder: "AI suggested subject will appear here\u2026" })] })] }), _jsxs("div", { className: "rfi-ai-columns", children: [_jsxs("div", { className: "stack", children: [_jsx("strong", { className: "small", children: "THE REQUEST" }), _jsx("textarea", { rows: 8, readOnly: true, className: "rfi-ai-readonly", value: question })] }), _jsxs("div", { className: "stack", children: [_jsx("strong", { className: "small", children: "THE REQUEST" }), _jsx("textarea", { rows: 8, value: aiQuestion, onChange: (e) => setAiQuestion(e.target.value), placeholder: "AI-generated request will appear here\u2026" })] })] }), showSolution && (_jsxs("div", { className: "rfi-ai-columns", children: [_jsxs("div", { className: "stack", children: [_jsx("strong", { className: "small", children: "PROPOSED SOLUTION" }), _jsx("textarea", { rows: 5, readOnly: true, className: "rfi-ai-readonly", value: solutionText })] }), _jsxs("div", { className: "stack", children: [_jsx("strong", { className: "small", children: "PROPOSED SOLUTION" }), _jsx("textarea", { rows: 5, value: aiSolution, onChange: (e) => setAiSolution(e.target.value), placeholder: "AI-generated solution will appear here\u2026" })] })] })), _jsx("p", { className: `small ${statusOk ? "text-ok" : "muted"}`, children: status }), _jsxs("div", { className: "row-between wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: generating, onClick: () => void onGenerate(), children: generating ? "Generating…" : hasResult ? "Regenerate" : "Generate" }), _jsxs("div", { className: "row-gap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Close" }), _jsx("button", { type: "button", className: "btn btn-primary", disabled: !hasResult || generating, onClick: onApplyToForm, children: "Apply to Form" })] })] })] }) }));
}
