import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { rangeIsWeekendOnly, spreadActivityHours } from "../../lib/spreadBudgetHours";
export function SpreadBudgetHours({ activities, gridStart, weekCount, holidays = [], saving, canUndo, refreshToken, onRefresh, onPreview, onApply, onUndo, }) {
    const [mode, setMode] = useState("activity-days");
    const [lockedSignature, setLockedSignature] = useState(null);
    const result = useMemo(() => spreadActivityHours(activities, gridStart, weekCount, mode, holidays), [activities, gridStart, holidays, mode, weekCount]);
    const weekendCount = activities.filter((activity) => !activity.includeWeekends && rangeIsWeekendOnly(activity.startIso, activity.endIso)).length;
    const signature = `${mode}|${activities
        .map((activity) => `${activity.id}:${activity.phaseId}:${activity.hours}:${activity.budgetHours ?? 0}:${activity.startIso}:${activity.endIso}:${activity.includeWeekends ? "1" : "0"}`)
        .join(",")}|${gridStart}|${weekCount}`;
    const placed = signature === lockedSignature && result.totalHours > 0;
    const previewRows = placed ? null : result.rows;
    const previewKey = previewRows
        ? previewRows.map((row) => `${row.id}:${row.hours.join(",")}`).join("|")
        : "";
    useEffect(() => {
        onPreview(previewRows);
        // previewKey is the hour content. A new row array with the same hours must not update the grid.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [onPreview, previewKey]);
    useEffect(() => () => onPreview(null), [onPreview]);
    useEffect(() => {
        if (refreshToken === 0)
            return;
        setLockedSignature(null);
    }, [refreshToken]);
    return (_jsxs("section", { className: "spread-budget", children: [_jsxs("fieldset", { className: "spread-budget-weight", children: [_jsx("legend", { children: "Spread checked hours" }), _jsxs("label", { children: [_jsx("input", { type: "radio", name: "spread-budget-weight", checked: mode === "activity-days", disabled: saving, onChange: () => setMode("activity-days") }), "By activity days", _jsx("span", { className: "spread-budget-tip", role: "tooltip", children: "Gives more hours to weeks that have more activity days. A 5-day week gets more than a 1-day week." })] }), _jsxs("label", { children: [_jsx("input", { type: "radio", name: "spread-budget-weight", checked: mode === "even-per-week", disabled: saving, onChange: () => setMode("even-per-week") }), "Even per week", _jsx("span", { className: "spread-budget-tip", role: "tooltip", children: "Splits the hours evenly across every week the activities touch. A 1-day week gets the same as a full week." })] })] }), result.skippedBeforeGrid.length > 0 ? (_jsx("p", { className: "spread-budget-skip", children: "Workdays before the grid start on a checked activity were left out." })) : null, weekendCount > 0 ? (_jsx("p", { className: "spread-budget-weekend", role: "status", children: weekendCount === 1
                    ? "1 checked activity looks like weekend work, so that date stays out of the spread. Open it and turn on Include weekends."
                    : `${weekendCount} checked activities look like weekend work, so those dates stay out of the spread. Open one and turn on Include weekends.` })) : null, _jsx("p", { className: "spread-budget-help", children: "Each cost code shows its total hours on the grid. Give some of that total to the GC activities on that code, then Place on weeks. Those hours land on the weeks the activity covers, filling 8-hour days first. Leave Hours blank to use the whole total. Hidden cost codes are left out. Refresh from budget links the checked activities to the cost codes that have hours now. Spread again puts the same spread back after the weeks are cleared." }), _jsxs("div", { className: "spread-budget-footer", children: [_jsxs("span", { children: [result.totalHours, " hrs over ", result.activeWeekCount, " week", result.activeWeekCount === 1 ? "" : "s"] }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: saving, onClick: onRefresh, children: "Refresh from budget" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: !canUndo || saving, onClick: onUndo, children: "Undo" }), _jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: saving || result.totalHours <= 0 || (!previewRows && !placed), onClick: () => {
                            setLockedSignature(signature);
                            onApply(result.rows.filter((row) => row.hours.some((hours) => hours > 0)));
                        }, children: placed ? "Spread again" : "Place on weeks" })] })] }));
}
