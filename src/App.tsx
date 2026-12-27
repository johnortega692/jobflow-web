import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { LetterheadProvider } from "./contexts/LetterheadContext";
import { ProtectedRoute } from "./components/Layout";
import { ProjectLayout } from "./components/ProjectLayout";
import { LoginPage } from "./pages/LoginPage";
import { MaterialPackagePage } from "./pages/MaterialPackagePage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { ProjectsByGcPage } from "./pages/ProjectsByGcPage";
import { PmMaterialsPage } from "./pages/PmMaterialsPage";
import { ProjectOverviewPage } from "./pages/ProjectOverviewPage";
import { ProjectRfisPage } from "./pages/ProjectRfisPage";
import { RfiEditorPage } from "./pages/RfiEditorPage";
import { SubmittalsPage } from "./pages/SubmittalsPage";
import { PaintSubmittalsPage } from "./pages/PaintSubmittalsPage";
import { PaintImportedSchedulePage, PaintScheduleImportPage } from "./pages/PaintScheduleImportPage";
import { WallcoveringSubmittalsPage } from "./pages/WallcoveringSubmittalsPage";
import { TransmittalPage } from "./pages/TransmittalPage";
import { SdsPacketPage } from "./pages/SdsPacketPage";
import { GoogleSheetsPage } from "./pages/GoogleSheetsPage";
import { ExcelPasteHelperPage } from "./pages/ExcelPasteHelperPage";
import { BudgetPage } from "./pages/BudgetPage";
import { BillingPage } from "./pages/BillingPage";
import { ProjectWorkOrdersPage } from "./pages/ProjectWorkOrdersPage";
import { ProjectCorLogPage } from "./pages/ProjectCorLogPage";
import { MaterialTrackerPage } from "./pages/MaterialTrackerPage";
import { AllNotesPage } from "./pages/AllNotesPage";
import { MeetingEditorPage } from "./pages/MeetingEditorPage";
import { MeetingsPage } from "./pages/MeetingsPage";
import { NotesPage } from "./pages/NotesPage";
import { AhaPage } from "./pages/AhaPage";
import { ToolboxTalksPage } from "./pages/ToolboxTalksPage";
import { SafetyInspectionsPage } from "./pages/SafetyInspectionsPage";
import { FieldReportsPage } from "./pages/FieldReportsPage";
import { WorkOrderEditorPage } from "./pages/WorkOrderEditorPage";
import { FrpSubmittalsPage } from "./pages/FrpSubmittalsPage";
import { ApprovedBrushoutsPage } from "./pages/ApprovedBrushoutsPage";
import { ProjectOrdersPage } from "./pages/ProjectOrdersPage";
import { ProjectPoPage } from "./pages/ProjectPoPage";
import { ImagesToPdfPage } from "./pages/ImagesToPdfPage";
import { ProjectReadInvoiceRedirect, ReadInvoicePage } from "./pages/ReadInvoicePage";
import { SettingsPage } from "./pages/SettingsPage";
import { BrushOutRequestPage } from "./pages/BrushOutRequestPage";
import { FieldDashboardLayout } from "./pages/field/FieldDashboardLayout";
import { FieldCalendarDashboardPage } from "./pages/field/FieldCalendarDashboardPage";
import { FieldManpowerPlanPage } from "./pages/field/FieldManpowerPlanPage";
import { FieldWorkloadPage } from "./pages/field/FieldWorkloadPage";
import { FieldPaintDashboardPage } from "./pages/field/FieldPaintDashboardPage";
import { FieldWallcoveringDashboardPage } from "./pages/field/FieldWallcoveringDashboardPage";
import { FieldChangesPage } from "./pages/field/FieldChangesPage";
import { CompanyWorkloadPage } from "./pages/CompanyWorkloadPage";
import { SubmittalsHubLayout } from "./components/submittals/SubmittalsHubLayout";

export default function App() {
  return (
    <AuthProvider>
      <LetterheadProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/pkg/:token" element={<MaterialPackagePage />} />
          <Route path="/field" element={<FieldDashboardLayout />}>
            <Route index element={<Navigate to="paint" replace />} />
            <Route path="wallcovering" element={<FieldWallcoveringDashboardPage />} />
            <Route path="paint" element={<FieldPaintDashboardPage />} />
            <Route path="calendar" element={<FieldCalendarDashboardPage />} />
            <Route path="manpower" element={<FieldManpowerPlanPage />} />
            <Route path="workload" element={<FieldWorkloadPage />} />
            <Route path="changes" element={<FieldChangesPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Navigate to="/projects" replace />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/by-gc" element={<ProjectsByGcPage />} />
            <Route path="/projects/materials" element={<PmMaterialsPage />} />
            <Route path="/workload" element={<CompanyWorkloadPage />} />
            <Route path="/brush-out-request" element={<BrushOutRequestPage />} />
            <Route path="/read-invoice" element={<ReadInvoicePage />} />
            <Route path="/images-to-pdf" element={<ImagesToPdfPage />} />
            <Route path="/meetings" element={<MeetingsPage />} />
            <Route path="/meetings/:meetingId" element={<MeetingEditorPage />} />
            <Route path="/notes" element={<AllNotesPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/projects/:projectId" element={<ProjectLayout />}>
              <Route index element={<ProjectOverviewPage />} />
              <Route path="rfis" element={<ProjectRfisPage />} />
              <Route path="rfis/:rfiId" element={<RfiEditorPage />} />
              <Route path="submittals" element={<SubmittalsHubLayout />}>
                <Route index element={<SubmittalsPage />} />
                <Route path="paint" element={<PaintSubmittalsPage />} />
                <Route path="paint/import-schedule" element={<PaintScheduleImportPage />} />
                <Route path="paint/imported-schedule" element={<PaintImportedSchedulePage />} />
                <Route path="paint/imported-schedule/:importId" element={<PaintImportedSchedulePage />} />
                <Route path="wallcovering" element={<WallcoveringSubmittalsPage />} />
                <Route path="frp" element={<FrpSubmittalsPage />} />
                <Route path="package" element={<SdsPacketPage />} />
                <Route path="transmittal" element={<TransmittalPage />} />
              </Route>
              {/* Legacy: procurement log now lives in Material Tracker → Log tab */}
              <Route path="procurement-log" element={<Navigate to="../material-tracker?tab=log" replace />} />
              <Route path="google-sheets" element={<GoogleSheetsPage />} />
              <Route path="excel-paste" element={<ExcelPasteHelperPage />} />
              <Route path="approved-brushouts" element={<ApprovedBrushoutsPage />} />
              <Route path="track" element={<Navigate to="../orders" replace />} />
              <Route path="po" element={<ProjectPoPage />} />
              <Route path="read-invoice" element={<ProjectReadInvoiceRedirect />} />
              <Route path="orders" element={<ProjectOrdersPage />} />
              <Route path="budget" element={<BudgetPage />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="work-orders" element={<ProjectWorkOrdersPage />} />
              <Route path="cor-log" element={<ProjectCorLogPage />} />
              <Route path="work-orders/:workOrderId" element={<WorkOrderEditorPage />} />
              <Route path="material-tracker" element={<MaterialTrackerPage />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="aha" element={<AhaPage />} />
              <Route path="toolbox-talks" element={<ToolboxTalksPage />} />
              <Route path="safety-inspections" element={<SafetyInspectionsPage />} />
              <Route path="field-reports" element={<FieldReportsPage />} />
              {/* Legacy paths → Submittals hub */}
              <Route path="paint" element={<Navigate to="../submittals/paint" replace />} />
              <Route path="wallcovering" element={<Navigate to="../submittals/wallcovering" replace />} />
              <Route path="frp" element={<Navigate to="../submittals/frp" replace />} />
              <Route path="sds" element={<Navigate to="../submittals/package" replace />} />
              <Route path="transmittal" element={<Navigate to="../submittals/transmittal" replace />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/projects" replace />} />
        </Routes>
        </BrowserRouter>
      </LetterheadProvider>
    </AuthProvider>
  );
}
