import { jsx as _jsx } from "react/jsx-runtime";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { MaterialPricesSettingsSection } from "../components/settings/MaterialPricesSettingsSection";
export function ReadInvoicePage() {
    const [params] = useSearchParams();
    const projectId = params.get("project")?.trim() || undefined;
    return (_jsx("div", { className: "stack read-invoice-page", children: _jsx(MaterialPricesSettingsSection, { invoiceOnly: true, projectId: projectId }) }));
}
export function ProjectReadInvoiceRedirect() {
    const { projectId } = useParams();
    return _jsx(Navigate, { to: projectId ? `/read-invoice?project=${projectId}` : "/read-invoice", replace: true });
}
