import { jsx as _jsx } from "react/jsx-runtime";
import { FieldNavCalendarIcon, FieldNavManpowerIcon, FieldNavPaintIcon, FieldNavWallcoveringIcon, FieldNavChangesIcon, FieldNavWorkloadIcon, } from "./FieldViewIcons";
export const FIELD_NAV_ITEMS = [
    {
        id: "paint",
        label: "Paint",
        shortLabel: "Paint",
        to: "/field/paint",
        icon: _jsx(FieldNavPaintIcon, {}),
    },
    {
        id: "wallcovering",
        label: "Wallcovering",
        shortLabel: "Wallcvr",
        to: "/field/wallcovering",
        icon: _jsx(FieldNavWallcoveringIcon, {}),
    },
    {
        id: "calendar",
        label: "Calendar",
        shortLabel: "Calendar",
        to: "/field/calendar",
        icon: _jsx(FieldNavCalendarIcon, {}),
    },
    {
        id: "manpower",
        label: "Labor Projection",
        shortLabel: "Labor",
        to: "/field/manpower",
        icon: _jsx(FieldNavManpowerIcon, {}),
    },
    {
        id: "changes",
        label: "COs",
        shortLabel: "COs",
        to: "/field/changes",
        icon: _jsx(FieldNavChangesIcon, {}),
    },
    {
        id: "workload",
        label: "Workload",
        shortLabel: "Workload",
        to: "/field/workload",
        icon: _jsx(FieldNavWorkloadIcon, {}),
    },
];
export function userInitials(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length)
        return "?";
    if (parts.length === 1)
        return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
