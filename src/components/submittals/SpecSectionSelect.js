import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { loadSpecSections, specSectionSelectOptions, withEnsuredSpecSection, DEFAULT_PAINT_SECONDARY_SPEC_SECTION } from "../../lib/specSections";
export function SpecSectionSelect({ value, onChange, disabled, optional = true, id }) {
    const { user } = useAuth();
    const [options, setOptions] = useState([]);
    useEffect(() => {
        let cancelled = false;
        void loadSpecSections(user?.id)
            .then((list) => {
            if (!cancelled) {
                // Keep exterior paint CSI available even if a custom org list omitted it.
                setOptions(withEnsuredSpecSection(list, DEFAULT_PAINT_SECONDARY_SPEC_SECTION));
            }
        })
            .catch(() => {
            if (!cancelled)
                setOptions([DEFAULT_PAINT_SECONDARY_SPEC_SECTION]);
        });
        return () => {
            cancelled = true;
        };
    }, [user?.id]);
    const selectOptions = specSectionSelectOptions(options, value);
    return (_jsxs("select", { id: id, value: value, disabled: disabled, onChange: (e) => onChange(e.target.value), children: [optional && _jsx("option", { value: "", children: "None / not applicable" }), selectOptions.map((s) => (_jsx("option", { value: s, children: s }, s)))] }));
}
