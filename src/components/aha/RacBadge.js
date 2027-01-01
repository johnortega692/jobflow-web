import { jsx as _jsx } from "react/jsx-runtime";
import { RAC_COLORS } from "../../lib/aha/rac";
const RAC_WORDS = {
    E: "Extremely high",
    H: "High",
    M: "Moderate",
    L: "Low",
};
export function RacBadge({ level, size }) {
    const colors = RAC_COLORS[level];
    return (_jsx("span", { className: `aha-rac aha-rac--${size}`, style: { background: colors.background, color: colors.color }, "aria-label": `RAC ${level}, ${RAC_WORDS[level]}`, children: level }));
}
