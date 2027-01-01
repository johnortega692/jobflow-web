import { jsx as _jsx } from "react/jsx-runtime";
import { Navigate, useParams } from "react-router-dom";
/** Legacy route — Google Sheets lives on the project dashboard. */
export function GoogleSheetsPage() {
    const { projectId } = useParams();
    return _jsx(Navigate, { to: `/projects/${projectId}#startup-checklist`, replace: true });
}
