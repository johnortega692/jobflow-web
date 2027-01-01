import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { ManpowerPlanCard } from "../../components/billing/ManpowerPlanCard";
import { useAuth } from "../../contexts/AuthContext";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { billingFromLaborProjection, formatBudgetMakerHours, formatLaborHours, getFieldLaborProjection, listFieldLaborProjections, saveFieldLaborProjectionCells, } from "../../lib/fieldLaborProjection";
import { loadFieldViewSession } from "../../lib/fieldViewAuth";
import { openManpowerCalHandoff } from "../../lib/manpowerCalUrl";
import { formatJobDateLabel } from "../../lib/manpowerCalendar";
import { FieldLoadingPanel, useFieldDashboard } from "./FieldDashboardLayout";
function LaborHoursStatCards({ plan }) {
    // Variance = projected − budgeted (positive = over, negative = under)
    const variance = plan.projectionHours - plan.budgetHours;
    const tone = variance > 0 ? "over" : variance < 0 ? "under" : "even";
    const statusLabel = variance > 0 ? "Over budget" : variance < 0 ? "Under budget" : "On budget";
    const varianceText = variance > 0
        ? `+${formatLaborHours(variance)}`
        : formatLaborHours(variance);
    return (_jsxs("div", { className: "field-labor-stat-row", role: "group", "aria-label": "Budget vs projection hours", children: [_jsxs("div", { className: "field-labor-stat-card", children: [_jsx("span", { className: "field-labor-stat-label", children: "Budgeted" }), _jsx("span", { className: "field-labor-stat-value", children: formatBudgetMakerHours(plan.budgetHours) }), _jsx("span", { className: "field-labor-stat-unit", children: "hrs" })] }), _jsxs("div", { className: "field-labor-stat-card", children: [_jsx("span", { className: "field-labor-stat-label", children: "Projected" }), _jsx("span", { className: "field-labor-stat-value", children: formatLaborHours(plan.projectionHours) }), _jsx("span", { className: "field-labor-stat-unit", children: "hrs" })] }), _jsxs("div", { className: `field-labor-stat-card field-labor-stat-card--${tone}`, children: [_jsx("span", { className: "field-labor-stat-label", children: "Variance" }), _jsx("span", { className: "field-labor-stat-value", children: varianceText }), _jsx("span", { className: "field-labor-stat-unit field-labor-stat-status", children: statusLabel })] })] }));
}
export function FieldManpowerPlanPage() {
    const { toast, mobileView } = useFieldDashboard();
    const { user } = useAuth();
    const { profile } = useLetterhead();
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [plan, setPlan] = useState(null);
    const [billing, setBilling] = useState(null);
    const [saving, setSaving] = useState(false);
    const actorName = user
        ? profile.name.trim() || user.email?.trim() || "Office"
        : loadFieldViewSession()?.name.trim() || "Field view";
    const reloadList = useCallback(async () => {
        setLoading(true);
        setError(null);
        const result = await listFieldLaborProjections();
        setLoading(false);
        if (result.error) {
            setError(result.error);
            setPlans([]);
            return;
        }
        setPlans(result.plans);
    }, []);
    useEffect(() => {
        void reloadList();
    }, [reloadList]);
    const openPlan = useCallback(async (projectId) => {
        setSelectedId(projectId);
        setError(null);
        setLoading(true);
        const result = await getFieldLaborProjection(projectId);
        setLoading(false);
        if (result.error || !result.plan) {
            setError(result.error ?? "Could not load Labor Projection.");
            setPlan(null);
            setBilling(null);
            return;
        }
        setPlan(result.plan);
        setBilling(billingFromLaborProjection(result.plan));
    }, []);
    const persistQuiet = useCallback(async (next) => {
        if (!plan)
            return false;
        setSaving(true);
        const result = await saveFieldLaborProjectionCells(plan.projectId, next.manpowerCells, actorName, next.gcSchedule ?? null);
        setSaving(false);
        if (result.error || !result.plan) {
            setError(result.error ?? "Save failed");
            toast(result.error ?? "Could not save Labor Projection");
            return false;
        }
        setPlan(result.plan);
        setBilling(billingFromLaborProjection(result.plan));
        setPlans((prev) => prev.map((p) => (p.projectId === result.plan.projectId ? result.plan : p)));
        return true;
    }, [actorName, plan, toast]);
    if (loading && !plan && !selectedId) {
        return _jsx(FieldLoadingPanel, { message: "Loading Labor Projection\u2026" });
    }
    if (selectedId && plan && billing) {
        return (_jsxs("div", { className: `stack field-labor-page field-labor-page--detail${mobileView ? " field-labor-page--mobile" : ""}`, children: [_jsxs("header", { className: "field-labor-detail-header", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: () => setSelectedId(null), children: "\u2190 Jobs" }), _jsxs("div", { className: "field-labor-detail-identity", children: [_jsxs("h2", { className: "field-labor-job-title", children: [plan.jobNumber, plan.jobName ? ` — ${plan.jobName}` : ""] }), _jsx("p", { className: "muted small field-labor-detail-meta", children: "Cost codes from budget \u00B7 PM sets start/finish \u00B7 edit week hours below" })] }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small field-labor-cal-btn", onClick: () => void openManpowerCalHandoff(loadFieldViewSession(), toast), children: "Manpower Cal" })] }), error ? _jsx("div", { className: "banner banner-error", children: error }) : null, _jsx(LaborHoursStatCards, { plan: plan }), _jsx(ManpowerPlanCard, { billing: billing, projectStartIso: plan.startDate, projectEndIso: plan.endDate, saving: saving, canEditSchedule: false, canEditCells: true, variant: "field", onBillingChange: setBilling, onPersistQuiet: persistQuiet, projectId: plan.projectId, jobNumber: plan.jobNumber, jobName: plan.jobName })] }));
    }
    return (_jsxs("div", { className: `stack field-labor-page field-labor-page--list${mobileView ? " field-labor-page--mobile" : ""}`, children: [_jsxs("header", { className: "field-labor-list-header", children: [_jsx("div", { children: _jsx("p", { className: "muted small field-labor-list-lead", children: "Total hours from the budget vs hours in the projection \u2014 open a job to edit the full schedule." }) }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: () => void openManpowerCalHandoff(loadFieldViewSession(), toast), children: "Manpower Cal" })] }), error ? _jsx("div", { className: "banner banner-error", children: error }) : null, loading ? _jsx(FieldLoadingPanel, { message: "Loading jobs\u2026" }) : null, !loading && plans.length === 0 ? (_jsx("p", { className: "muted", children: "No jobs available." })) : (_jsx("ul", { className: "field-labor-job-grid", children: plans.map((p) => (_jsx("li", { children: _jsxs("button", { type: "button", className: "field-labor-job-item", onClick: () => void openPlan(p.projectId), children: [_jsxs("span", { className: "field-labor-job-item-title", children: [p.jobNumber, p.jobName ? ` — ${p.jobName}` : ""] }), _jsxs("span", { className: "muted small field-labor-job-item-dates", children: [formatJobDateLabel(p.startDate) || "No start", p.endDate ? ` → ${formatJobDateLabel(p.endDate)}` : ""] }), _jsx(LaborHoursStatCards, { plan: p })] }) }, p.projectId))) }))] }));
}
