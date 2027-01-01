import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function SubmittalPackageTypeSelect({ label = "Package type", value, options, disabled, onChange, }) {
    return (_jsxs("label", { className: "submittal-package-type-field", children: [label, _jsx("select", { value: value, disabled: disabled, title: options.find((o) => o.id === value)?.label ?? value, onChange: (e) => onChange(e.target.value), children: options.map((opt) => (_jsx("option", { value: opt.id, children: opt.label }, opt.id))) })] }));
}
