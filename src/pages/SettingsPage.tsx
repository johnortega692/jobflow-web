import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CompletedProjectsSettingsSection } from "../components/settings/CompletedProjectsSettingsSection";
import { StorageSettingsSection } from "../components/settings/StorageSettingsSection";
import { BudgetCatalogSettingsSection } from "../components/settings/BudgetCatalogSettingsSection";
import { MaterialPricesSettingsSection } from "../components/settings/MaterialPricesSettingsSection";
import { ReadInvoicesSettingsSection } from "../components/settings/ReadInvoicesSettingsSection";
import { DeliverySettingsSection } from "../components/settings/DeliverySettingsSection";
import { GoogleSheetsSettingsSection } from "../components/settings/GoogleSheetsSettingsSection";
import { PaintCatalogSettingsSection } from "../components/settings/PaintCatalogSettingsSection";
import { PaintVendorsSettingsSection } from "../components/settings/PaintVendorsSettingsSection";
import { AhaLibrarySettingsSection } from "../components/settings/AhaLibrarySettingsSection";
import { SpecSectionsSettingsSection } from "../components/settings/SpecSectionsSettingsSection";
import { TransmittalCategoriesSettingsSection } from "../components/settings/TransmittalCategoriesSettingsSection";
import { StartupChecklistSettingsSection } from "../components/settings/StartupChecklistSettingsSection";
import { EmailSignatureSettingsSection } from "../components/settings/EmailSignatureSettingsSection";
import { TrackerSchedulesSettingsSection } from "../components/settings/TrackerSchedulesSettingsSection";
import { ProjectStaffSettingsSection } from "../components/settings/ProjectStaffSettingsSection";
import { PdfFieldRow, PdfVisibilityPill } from "../components/settings/PdfFieldRow";
import type { SettingsSectionActions } from "../components/settings/settingsSectionTypes";
import { UnsavedChangesDialog } from "../components/UnsavedChangesDialog";
import { EmailAddressWarning } from "../components/EmailAddressWarning";
import { UserApprovalsSettingsSection } from "../components/settings/UserApprovalsSettingsSection";
import { VendorArchitectSettingsSection } from "../components/settings/VendorArchitectSettingsSection";
import { WorkOrderSettingsSection } from "../components/settings/WorkOrderSettingsSection";
import { useAuth } from "../contexts/AuthContext";
import { useLetterhead } from "../contexts/LetterheadContext";
import { uploadLetterheadLogo } from "../lib/letterheadSettings";
import { resolveLetterheadDisplayUrl } from "../lib/letterheadLogo";
import { LetterheadLogoImg } from "../components/LetterheadLogoImg";
import { useSettingsDirtyTracker } from "../lib/useSettingsDirtyTracker";
import { jobRoleLabel } from "../types/jobRoles";
import {
  SETTINGS_MENU_GROUP_META,
  SETTINGS_TABS,
  isSettingsTabVisible,
  settingsMenuGroup,
  settingsTabLabel,
  type SettingsMenuGroup,
  type SettingsTab,
  type SettingsTabId,
} from "../config/settingsTabs";
import type { LetterheadPdfVisibility } from "../types/letterheadSettings";

type ProfilePane = "details" | "signature";

type PendingLeave =
  | { kind: "tab"; tab: SettingsTabId }
  | { kind: "route"; to: string }
  | { kind: "profile-pane"; pane: ProfilePane };

function tabLabel(tabId: SettingsTabId): string {
  return settingsTabLabel(tabId);
}

function logoFileLabel(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  try {
    const path = /^https?:\/\//i.test(trimmed) ? new URL(trimmed).pathname : trimmed;
    const name = decodeURIComponent(path.split("/").filter(Boolean).pop() || "");
    return name.split("?")[0] || "logo";
  } catch {
    return "logo";
  }
}

export function SettingsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, roleLoading, jobRole, settingsTabAccess } = useAuth();
  const { profile, settings, loading, saving, error, setSettings, setProfile, save, reload } =
    useLetterhead();
  const fileRef = useRef<HTMLInputElement>(null);
  const labelFileRef = useRef<HTMLInputElement>(null);
  const fieldToolsFileRef = useRef<HTMLInputElement>(null);
  const logoUrlRef = useRef<HTMLInputElement>(null);
  const labelLogoUrlRef = useRef<HTMLInputElement>(null);
  const fieldToolsLogoUrlRef = useRef<HTMLInputElement>(null);
  const sectionActionsRef = useRef<Partial<Record<SettingsTabId, SettingsSectionActions>>>({});
  const [activeTab, setActiveTab] = useState<SettingsTabId>("profile");
  const [profilePane, setProfilePane] = useState<ProfilePane>("details");
  const [signatureDirty, setSignatureDirty] = useState(false);
  const signatureActionsRef = useRef<SettingsSectionActions | null>(null);
  const [dirtyTabs, setDirtyTabs] = useState<Partial<Record<SettingsTabId, true>>>({});
  const [pendingLeave, setPendingLeave] = useState<PendingLeave | null>(null);
  const [dialogSaving, setDialogSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [logoUrlOpen, setLogoUrlOpen] = useState(false);
  const [labelLogoUrlOpen, setLabelLogoUrlOpen] = useState(false);
  const [fieldToolsLogoUrlOpen, setFieldToolsLogoUrlOpen] = useState(false);
  const [labelUploading, setLabelUploading] = useState(false);
  const [fieldToolsUploading, setFieldToolsUploading] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  const setTabDirty = useCallback((tab: SettingsTabId, dirty: boolean) => {
    setDirtyTabs((prev) => {
      if (dirty) return prev[tab] ? prev : { ...prev, [tab]: true };
      if (!prev[tab]) return prev;
      const next = { ...prev };
      delete next[tab];
      return next;
    });
  }, []);

  const onProfileDirty = useCallback((dirty: boolean) => setTabDirty("profile", dirty), [setTabDirty]);
  const onVendorsDirty = useCallback((dirty: boolean) => setTabDirty("vendors", dirty), [setTabDirty]);
  const onDeliveryDirty = useCallback((dirty: boolean) => setTabDirty("delivery", dirty), [setTabDirty]);
  const onGoogleDirty = useCallback((dirty: boolean) => setTabDirty("google", dirty), [setTabDirty]);
  const onBudgetDirty = useCallback((dirty: boolean) => setTabDirty("budget", dirty), [setTabDirty]);
  const onMaterialPricesDirty = useCallback(
    (dirty: boolean) => setTabDirty("material-prices", dirty),
    [setTabDirty],
  );
  const onReadInvoicesDirty = useCallback(
    (dirty: boolean) => setTabDirty("read-invoices", dirty),
    [setTabDirty],
  );
  const onPaintCatalogDirty = useCallback(
    (dirty: boolean) => setTabDirty("paint-catalog", dirty),
    [setTabDirty],
  );
  const onSpecSectionsDirty = useCallback(
    (dirty: boolean) => setTabDirty("spec-sections", dirty),
    [setTabDirty],
  );
  const onAhaLibraryDirty = useCallback(
    (dirty: boolean) => setTabDirty("aha-library", dirty),
    [setTabDirty],
  );
  const onTransmittalCategoriesDirty = useCallback(
    (dirty: boolean) => setTabDirty("transmittal-categories", dirty),
    [setTabDirty],
  );
  const onStartupChecklistDirty = useCallback(
    (dirty: boolean) => setTabDirty("startup-checklist", dirty),
    [setTabDirty],
  );
  const onPaintVendorsDirty = useCallback(
    (dirty: boolean) => setTabDirty("paint-vendors", dirty),
    [setTabDirty],
  );
  const onEmailSignatureDirty = useCallback((dirty: boolean) => setSignatureDirty(dirty), []);
  const onTrackerSchedulesDirty = useCallback(
    (dirty: boolean) => setTabDirty("tracker-schedules", dirty),
    [setTabDirty],
  );
  const onProjectStaffDirty = useCallback(
    (dirty: boolean) => setTabDirty("project-staff", dirty),
    [setTabDirty],
  );
  const onWorkOrdersDirty = useCallback((dirty: boolean) => setTabDirty("work-orders", dirty), [setTabDirty]);

  const profileReady = !loading && Boolean(user);
  const { markSaved: markProfileSaved, getIsDirty: getProfileDirty } = useSettingsDirtyTracker(
    settings,
    profileReady,
    onProfileDirty,
  );

  const bindSectionActions = useCallback((tab: SettingsTabId, actions: SettingsSectionActions) => {
    sectionActionsRef.current[tab] = actions;
  }, []);

  useEffect(() => {
    if (!logoUrlOpen) return;
    logoUrlRef.current?.focus();
  }, [logoUrlOpen]);

  useEffect(() => {
    if (!labelLogoUrlOpen) return;
    labelLogoUrlRef.current?.focus();
  }, [labelLogoUrlOpen]);

  useEffect(() => {
    if (!fieldToolsLogoUrlOpen) return;
    fieldToolsLogoUrlRef.current?.focus();
  }, [fieldToolsLogoUrlOpen]);

  useEffect(() => {
    if (!profileReady) return;
    sectionActionsRef.current.profile = {
      save: async () => {
        setMessage(null);
        const err = await save();
        if (err) return false;
        markProfileSaved();
        setMessage(null);
        return true;
      },
      discard: () => reload(),
      getIsDirty: getProfileDirty,
    };
  }, [getProfileDirty, markProfileSaved, profileReady, reload, save]);

  const sharedSettingsReadOnly = !roleLoading && !isAdmin;
  const visibleTabs = useMemo(
    () => SETTINGS_TABS.filter((tab) => isSettingsTabVisible(tab, isAdmin, settingsTabAccess)),
    [isAdmin, settingsTabAccess],
  );
  const navGroups = useMemo(() => {
    const groups: { id: SettingsMenuGroup; tabs: SettingsTab[] }[] = [
      { id: "user", tabs: [] },
      { id: "admin", tabs: [] },
    ];
    for (const tab of visibleTabs) {
      const group = groups.find((row) => row.id === settingsMenuGroup(tab));
      group?.tabs.push(tab);
    }
    return groups.filter((group) => group.tabs.length > 0);
  }, [visibleTabs]);

  useEffect(() => {
    if (roleLoading) return;
    if (!visibleTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(visibleTabs[0]?.id ?? "profile");
    }
  }, [activeTab, roleLoading, visibleTabs]);

  useEffect(() => {
    if (roleLoading) return;
    const tab = (location.state as { tab?: string } | null)?.tab;
    if (!tab) return;
    const resolvedTab = tab === "paint-email" ? "paint-vendors" : tab;
    if (resolvedTab === "email-signature") {
      setActiveTab("profile");
      setProfilePane("signature");
      return;
    }
    const meta = SETTINGS_TABS.find((t) => t.id === resolvedTab);
    if (!meta) return;
    if (!isSettingsTabVisible(meta, isAdmin, settingsTabAccess)) return;
    setActiveTab(resolvedTab as SettingsTabId);
  }, [roleLoading, isAdmin, location.state, settingsTabAccess]);

  function activeSectionActions(): SettingsSectionActions | undefined {
    if (activeTab === "profile" && profilePane === "signature") {
      return signatureActionsRef.current ?? undefined;
    }
    return sectionActionsRef.current[activeTab];
  }

  function isActiveTabDirty(): boolean {
    if (activeTab === "profile" && profilePane === "signature") {
      return signatureActionsRef.current?.getIsDirty() ?? signatureDirty;
    }
    return sectionActionsRef.current[activeTab]?.getIsDirty() ?? Boolean(dirtyTabs[activeTab]);
  }

  function leaveTargetLabel(): string {
    if (activeTab === "profile") {
      return profilePane === "signature" ? "Email signature" : "Profile & letterhead";
    }
    return tabLabel(activeTab);
  }

  useEffect(() => {
    const hasDirty = Object.keys(dirtyTabs).length > 0 || signatureDirty;
    if (!hasDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirtyTabs, signatureDirty]);

  function completeLeave(next: PendingLeave) {
    if (next.kind === "tab") {
      setActiveTab(next.tab);
    } else if (next.kind === "profile-pane") {
      setProfilePane(next.pane);
    } else {
      navigate(next.to);
    }
    setPendingLeave(null);
  }

  function requestProfilePane(pane: ProfilePane) {
    if (pane === profilePane) return;
    if (isActiveTabDirty()) {
      setPendingLeave({ kind: "profile-pane", pane });
      return;
    }
    setProfilePane(pane);
  }

  function requestTabChange(tab: SettingsTabId) {
    if (tab === activeTab) {
      setNavOpen(false);
      return;
    }
    if (isActiveTabDirty()) {
      setPendingLeave({ kind: "tab", tab });
      return;
    }
    setActiveTab(tab);
    setNavOpen(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const err = await save();
    if (!err) {
      markProfileSaved();
      setMessage(null);
    }
  }

  function setPdfShow(key: keyof LetterheadPdfVisibility, show: boolean) {
    setSettings({ pdf_show: { ...settings.pdf_show, [key]: show } });
  }

  async function onLogoFile(file: File | null) {
    if (!file || !user) return;
    setUploading(true);
    setMessage(null);
    try {
      const url = await uploadLetterheadLogo(user.id, file, { orgShared: isAdmin });
      setSettings({ logo_url: await resolveLetterheadDisplayUrl(url) });
      setMessage("Logo uploaded. Save to keep it.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Logo upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onLabelLogoFile(file: File | null) {
    if (!file || !user) return;
    setLabelUploading(true);
    setMessage(null);
    try {
      const url = await uploadLetterheadLogo(user.id, file, { orgShared: isAdmin, kind: "label" });
      setSettings({ label_logo_url: await resolveLetterheadDisplayUrl(url) });
      setMessage("Label logo uploaded. Save to keep it.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Label logo upload failed");
    } finally {
      setLabelUploading(false);
      if (labelFileRef.current) labelFileRef.current.value = "";
    }
  }

  async function onFieldToolsLogoFile(file: File | null) {
    if (!file || !user) return;
    setFieldToolsUploading(true);
    setMessage(null);
    try {
      const url = await uploadLetterheadLogo(user.id, file, { orgShared: isAdmin, kind: "field" });
      setSettings({ field_tools_logo_url: await resolveLetterheadDisplayUrl(url) });
      setMessage("Field Tools logo uploaded. Save to keep it.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Field Tools logo upload failed");
    } finally {
      setFieldToolsUploading(false);
      if (fieldToolsFileRef.current) fieldToolsFileRef.current.value = "";
    }
  }

  async function onDialogSave() {
    const actions = activeSectionActions();
    if (!actions) {
      setPendingLeave(null);
      return;
    }
    setDialogSaving(true);
    const ok = await actions.save();
    setDialogSaving(false);
    if (!ok || !pendingLeave) return;
    completeLeave(pendingLeave);
  }

  function onDialogDiscard() {
    const leave = pendingLeave;
    if (!leave) return;
    const actions = activeSectionActions();
    void Promise.resolve(actions?.discard()).then(() => completeLeave(leave));
  }

  if (loading) return <p className="muted">Loading settings…</p>;

  const activeTabMeta = visibleTabs.find((t) => t.id === activeTab) ?? visibleTabs[0];

  return (
    <div className="page settings-page">
      <div className="page-header settings-page-header">
        <div>
          <h1>Settings</h1>
          {!roleLoading && !isAdmin && (
            <p className="muted">
              Company sections you can open are listed in the sidebar. You can edit your profile;
              shared company sections are view-only unless you are an admin.
            </p>
          )}
        </div>
        <div className="settings-page-header-actions">
          <button
            type="button"
            className="btn btn-secondary settings-nav-toggle"
            aria-expanded={navOpen}
            aria-controls="settings-sidebar"
            onClick={() => setNavOpen((open) => !open)}
          >
            Sections
          </button>
        </div>
      </div>

      <div className={`settings-shell${navOpen ? " settings-shell--nav-open" : ""}`}>
        {navOpen && (
          <button
            type="button"
            className="settings-nav-backdrop"
            aria-label="Close settings menu"
            onClick={() => setNavOpen(false)}
          />
        )}

        <aside id="settings-sidebar" className="settings-sidebar" aria-label="Settings sections">
          <nav className="settings-nav">
            {navGroups.map((group) => {
              const meta = SETTINGS_MENU_GROUP_META[group.id];
              return (
                <div key={group.id} className="settings-nav-group">
                  <p className="settings-nav-group-label" title={meta.hint}>
                    {meta.label}
                  </p>
                  {group.tabs.map((tab) => {
                    const itemDirty = tab.id === "profile" ? Boolean(dirtyTabs.profile) || signatureDirty : Boolean(dirtyTabs[tab.id]);
                    return (
                    <button
                      key={tab.id}
                      type="button"
                      className={`settings-nav-item${activeTab === tab.id ? " settings-nav-item--active" : ""}${itemDirty ? " settings-nav-item--dirty" : ""}`}
                      aria-current={activeTab === tab.id ? "page" : undefined}
                      onClick={() => requestTabChange(tab.id)}
                    >
                      <span className="settings-nav-item-label">{tab.label}</span>
                      {itemDirty ? (
                        <span className="settings-nav-item-dot" aria-label="Unsaved changes" title="Unsaved changes" />
                      ) : null}
                    </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </aside>

        <div className="settings-main">
          {activeTab !== "tracker-schedules" ? (
            <div className="settings-main-header">
              <h2 className="settings-main-title">{activeTabMeta?.label ?? "Settings"}</h2>
              {activeTabMeta ? (
                <span
                  className={`settings-menu-badge settings-menu-badge--${settingsMenuGroup(activeTabMeta)}`}
                  title={SETTINGS_MENU_GROUP_META[settingsMenuGroup(activeTabMeta)].hint}
                >
                  {SETTINGS_MENU_GROUP_META[settingsMenuGroup(activeTabMeta)].label}
                </span>
              ) : null}
            </div>
          ) : null}
          {activeTab === "profile" ? (
            <div className="settings-subtabs" role="tablist" aria-label="My Profile">
              <button
                type="button"
                role="tab"
                id="profile-tab-details"
                className={`settings-subtab${profilePane === "details" ? " is-on" : ""}`}
                aria-selected={profilePane === "details"}
                aria-controls="profile-panel-details"
                onClick={() => requestProfilePane("details")}
              >
                Profile &amp; letterhead
                {dirtyTabs.profile ? <span className="settings-nav-item-dot" aria-label="Unsaved changes" /> : null}
              </button>
              <button
                type="button"
                role="tab"
                id="profile-tab-signature"
                className={`settings-subtab${profilePane === "signature" ? " is-on" : ""}`}
                aria-selected={profilePane === "signature"}
                aria-controls="profile-panel-signature"
                onClick={() => requestProfilePane("signature")}
              >
                Email signature
                {signatureDirty ? <span className="settings-nav-item-dot" aria-label="Unsaved changes" /> : null}
              </button>
            </div>
          ) : null}

      <div
        id="profile-panel-details"
        role="tabpanel"
        aria-labelledby="profile-tab-details"
        className={`stack settings-form settings-tab-panel settings-tab-panel--flush${activeTab === "profile" && profilePane === "details" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "profile" || profilePane !== "details"}
      >
        {(error || message) && activeTab === "profile" && (
          <div className={`banner ${error ? "banner-error" : "banner-ok"}`}>{error ?? message}</div>
        )}

        <form className="stack plh-form" onSubmit={(e) => void onSubmit(e)}>
          <section className="plh-card">
            <div className="plh-card-head">
              <div>
                <h2>Your profile</h2>
                <p>From on RFIs · Prepared by on submittals · Transmittal By line</p>
              </div>
              <p className="plh-role">
                Role: <strong>{jobRoleLabel(jobRole)}</strong>
                <span> · set by admin</span>
              </p>
            </div>
            <div className="grid-2">
              <PdfFieldRow
                label="Full name"
                showInPdf={settings.pdf_show.signer_name}
                onShowInPdfChange={(show) => setPdfShow("signer_name", show)}
              >
                <input
                  value={profile.name}
                  onChange={(e) => setProfile({ name: e.target.value })}
                  placeholder="John Ortega"
                  autoComplete="name"
                />
              </PdfFieldRow>
              <PdfFieldRow
                label="Job title"
                showInPdf={settings.pdf_show.signer_title}
                onShowInPdfChange={(show) => setPdfShow("signer_title", show)}
              >
                <input
                  value={profile.title}
                  onChange={(e) => setProfile({ title: e.target.value })}
                  placeholder="Project Manager"
                  autoComplete="organization-title"
                />
              </PdfFieldRow>
              <PdfFieldRow
                label="Phone"
                showInPdf={settings.pdf_show.signer_phone}
                onShowInPdfChange={(show) => setPdfShow("signer_phone", show)}
              >
                <input
                  value={profile.phone}
                  onChange={(e) => setProfile({ phone: e.target.value })}
                  placeholder="(408) 960-3207"
                  autoComplete="tel"
                />
              </PdfFieldRow>
              <div>
                <PdfFieldRow
                  label="Email"
                  showInPdf={settings.pdf_show.signer_email}
                  onShowInPdfChange={(show) => setPdfShow("signer_email", show)}
                >
                  <input
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile({ email: e.target.value })}
                    placeholder="you@company.com"
                    autoComplete="email"
                  />
                </PdfFieldRow>
                <EmailAddressWarning value={profile.email} compact />
              </div>
            </div>
          </section>

          <section className="plh-card">
            <div className="plh-card-head">
              <div>
                <h2>Company &amp; letterhead</h2>
                <p>
                  PDF headers, footers and cover pages
                  {!isAdmin ? " · contact an admin to change" : ""}
                </p>
              </div>
            </div>
            <PdfFieldRow
              label="Company name"
              showInPdf={settings.pdf_show.company_name}
              onShowInPdfChange={(show) => setPdfShow("company_name", show)}
              disabled={!isAdmin}
            >
              <input
                value={settings.company_name}
                onChange={(e) => setSettings({ company_name: e.target.value })}
                placeholder="Ironwood Commercial Builders"
                readOnly={!isAdmin}
                disabled={!isAdmin}
              />
            </PdfFieldRow>
            <PdfFieldRow
              label="Company address"
              showInPdf={settings.pdf_show.company_address}
              onShowInPdfChange={(show) => setPdfShow("company_address", show)}
              disabled={!isAdmin}
            >
              <input
                value={settings.company_address}
                onChange={(e) => setSettings({ company_address: e.target.value })}
                placeholder="3953 Industrial Way, Suite E, Concord, CA 94520"
                readOnly={!isAdmin}
                disabled={!isAdmin}
              />
            </PdfFieldRow>
            <div className="grid-2">
              <PdfFieldRow
                label="Office phone"
                showInPdf={settings.pdf_show.company_phone}
                onShowInPdfChange={(show) => setPdfShow("company_phone", show)}
                hint={'"Office:" is added on the PDF'}
                disabled={!isAdmin}
              >
                <input
                  value={settings.company_phone}
                  onChange={(e) => setSettings({ company_phone: e.target.value })}
                  placeholder="925-609-8356"
                  readOnly={!isAdmin}
                  disabled={!isAdmin}
                />
              </PdfFieldRow>
              <PdfFieldRow
                label="License #"
                showInPdf={settings.pdf_show.company_license}
                onShowInPdfChange={(show) => setPdfShow("company_license", show)}
                hint={'"License #" is added on the PDF'}
                disabled={!isAdmin}
              >
                <input
                  value={settings.company_license}
                  onChange={(e) => setSettings({ company_license: e.target.value })}
                  placeholder="895364"
                  readOnly={!isAdmin}
                  disabled={!isAdmin}
                />
              </PdfFieldRow>
            </div>
          </section>

          <section className="plh-card">
            <div className="plh-card-head">
              <div>
                <h2>Logo</h2>
                <p>Top of printed PDFs</p>
              </div>
              <PdfVisibilityPill
                label="logo"
                showInPdf={settings.pdf_show.logo}
                onChange={(show) => setPdfShow("logo", show)}
                disabled={!isAdmin}
              />
            </div>
            <div className="plh-logo-pair">
              <div className="plh-logo-slot">
                <p className="plh-logo-slot-label">Logo</p>
                <div className="plh-logo-row">
                  <div className="plh-logo-preview">
                    {settings.logo_url ? (
                      <LetterheadLogoImg url={settings.logo_url} alt="Company logo preview" />
                    ) : (
                      <span className="plh-logo-placeholder">[Your logo]</span>
                    )}
                  </div>
                  <div className="plh-logo-meta">
                    <p className="plh-logo-file">
                      {settings.logo_url ? (
                        <>
                          {logoFileLabel(settings.logo_url)}
                          <span> · uploaded</span>
                        </>
                      ) : (
                        "No logo yet"
                      )}
                    </p>
                    {isAdmin ? (
                      <div className="plh-logo-actions">
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => void onLogoFile(e.target.files?.[0] ?? null)}
                        />
                        <button
                          type="button"
                          className="btn btn-outline-accent btn-small"
                          disabled={uploading}
                          onClick={() => fileRef.current?.click()}
                        >
                          {uploading ? "Uploading…" : settings.logo_url ? "Replace logo" : "Upload logo"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-small plh-btn-remove"
                          disabled={!settings.logo_url}
                          onClick={() => setSettings({ logo_url: "" })}
                        >
                          Remove
                        </button>
                      </div>
                    ) : null}
                    {isAdmin ? (
                      logoUrlOpen ? (
                        <input
                          ref={logoUrlRef}
                          value={settings.logo_url}
                          onChange={(e) => setSettings({ logo_url: e.target.value })}
                          placeholder="https://… or /logo.png"
                          aria-label="Logo image URL"
                          className="plh-logo-url"
                        />
                      ) : (
                        <button
                          type="button"
                          className="plh-url-link"
                          onClick={() => setLogoUrlOpen(true)}
                        >
                          Use an image URL instead
                        </button>
                      )
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="plh-logo-slot">
                <p className="plh-logo-slot-label">Label logo (black &amp; white)</p>
                <div className="plh-logo-row">
                  <div className="plh-logo-preview">
                    {settings.label_logo_url ? (
                      <LetterheadLogoImg url={settings.label_logo_url} alt="Black and white label logo preview" />
                    ) : (
                      <span className="plh-logo-placeholder">[Label logo]</span>
                    )}
                  </div>
                  <div className="plh-logo-meta">
                    <p className="plh-logo-file">
                      {settings.label_logo_url ? (
                        <>
                          {logoFileLabel(settings.label_logo_url)}
                          <span> · uploaded</span>
                        </>
                      ) : (
                        "No label logo yet"
                      )}
                    </p>
                    {isAdmin ? (
                      <div className="plh-logo-actions">
                        <input
                          ref={labelFileRef}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => void onLabelLogoFile(e.target.files?.[0] ?? null)}
                        />
                        <button
                          type="button"
                          className="btn btn-outline-accent btn-small"
                          disabled={labelUploading}
                          onClick={() => labelFileRef.current?.click()}
                        >
                          {labelUploading ? "Uploading…" : settings.label_logo_url ? "Replace logo" : "Upload logo"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-small plh-btn-remove"
                          disabled={!settings.label_logo_url}
                          onClick={() => setSettings({ label_logo_url: "" })}
                        >
                          Remove
                        </button>
                      </div>
                    ) : null}
                    {isAdmin ? (
                      labelLogoUrlOpen ? (
                        <input
                          ref={labelLogoUrlRef}
                          value={settings.label_logo_url}
                          onChange={(e) => setSettings({ label_logo_url: e.target.value })}
                          placeholder="https://… or /label-logo.png"
                          aria-label="Label logo image URL"
                          className="plh-logo-url"
                        />
                      ) : (
                        <button
                          type="button"
                          className="plh-url-link"
                          onClick={() => setLabelLogoUrlOpen(true)}
                        >
                          Use an image URL instead
                        </button>
                      )
                    ) : null}
                    <p className="plh-hint">Used on thermal sample labels. Pure black on white prints best.</p>
                  </div>
                </div>
              </div>
              <div className="plh-logo-slot">
                <p className="plh-logo-slot-label">Field Tools logo</p>
                <div className="plh-logo-row">
                  <div className="plh-logo-preview">
                    {settings.field_tools_logo_url ? (
                      <LetterheadLogoImg url={settings.field_tools_logo_url} alt="Field Tools logo preview" />
                    ) : (
                      <span className="plh-logo-placeholder">[Field Tools logo]</span>
                    )}
                  </div>
                  <div className="plh-logo-meta">
                    <p className="plh-logo-file">
                      {settings.field_tools_logo_url ? (
                        <>
                          {logoFileLabel(settings.field_tools_logo_url)}
                          <span> · uploaded</span>
                        </>
                      ) : (
                        "No Field Tools logo yet"
                      )}
                    </p>
                    {isAdmin ? (
                      <div className="plh-logo-actions">
                        <input
                          ref={fieldToolsFileRef}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => void onFieldToolsLogoFile(e.target.files?.[0] ?? null)}
                        />
                        <button
                          type="button"
                          className="btn btn-outline-accent btn-small"
                          disabled={fieldToolsUploading}
                          onClick={() => fieldToolsFileRef.current?.click()}
                        >
                          {fieldToolsUploading
                            ? "Uploading…"
                            : settings.field_tools_logo_url
                              ? "Replace logo"
                              : "Upload logo"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-small plh-btn-remove"
                          disabled={!settings.field_tools_logo_url}
                          onClick={() => setSettings({ field_tools_logo_url: "" })}
                        >
                          Remove
                        </button>
                      </div>
                    ) : null}
                    {isAdmin ? (
                      fieldToolsLogoUrlOpen ? (
                        <input
                          ref={fieldToolsLogoUrlRef}
                          value={settings.field_tools_logo_url}
                          onChange={(e) => setSettings({ field_tools_logo_url: e.target.value })}
                          placeholder="https://… or /field-tools-logo.png"
                          aria-label="Field Tools logo image URL"
                          className="plh-logo-url"
                        />
                      ) : (
                        <button
                          type="button"
                          className="plh-url-link"
                          onClick={() => setFieldToolsLogoUrlOpen(true)}
                        >
                          Use an image URL instead
                        </button>
                      )
                    ) : null}
                    <p className="plh-hint">
                      Used on Field Tools orders and extra-work PDFs. Leave this empty to use the company logo.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="plh-save-bar">
            <span className="muted">{getProfileDirty() ? "Unsaved changes" : "All changes saved"}</span>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save settings"}
            </button>
          </div>
        </form>
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "users" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "users"}
      >
        <UserApprovalsSettingsSection />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "storage" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "storage"}
      >
        <StorageSettingsSection />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "completed-projects" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "completed-projects"}
      >
        <CompletedProjectsSettingsSection />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "project-staff" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "project-staff"}
      >
        <ProjectStaffSettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={sharedSettingsReadOnly ? undefined : onProjectStaffDirty}
          onBindActions={(actions) => bindSectionActions("project-staff", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "vendors" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "vendors"}
      >
        <VendorArchitectSettingsSection
          onDirtyChange={onVendorsDirty}
          onBindActions={(actions) => bindSectionActions("vendors", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "delivery" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "delivery"}
      >
        <DeliverySettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={sharedSettingsReadOnly ? undefined : onDeliveryDirty}
          onBindActions={(actions) => bindSectionActions("delivery", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "google" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "google"}
      >
        <GoogleSheetsSettingsSection
          onDirtyChange={onGoogleDirty}
          onBindActions={(actions) => bindSectionActions("google", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "budget" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "budget"}
      >
        <BudgetCatalogSettingsSection
          onDirtyChange={onBudgetDirty}
          onBindActions={(actions) => bindSectionActions("budget", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "material-prices" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "material-prices"}
      >
        <MaterialPricesSettingsSection
          readOnly={!isAdmin}
          onDirtyChange={isAdmin ? onMaterialPricesDirty : undefined}
          onBindActions={(actions) => bindSectionActions("material-prices", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "read-invoices" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "read-invoices"}
      >
        <ReadInvoicesSettingsSection
          readOnly={!isAdmin}
          onDirtyChange={isAdmin ? onReadInvoicesDirty : undefined}
          onBindActions={(actions) => bindSectionActions("read-invoices", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "paint-catalog" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "paint-catalog"}
      >
        <PaintCatalogSettingsSection
          onDirtyChange={onPaintCatalogDirty}
          onBindActions={(actions) => bindSectionActions("paint-catalog", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "spec-sections" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "spec-sections"}
      >
        <SpecSectionsSettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={sharedSettingsReadOnly ? undefined : onSpecSectionsDirty}
          onBindActions={(actions) => bindSectionActions("spec-sections", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "aha-library" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "aha-library"}
      >
        <AhaLibrarySettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={sharedSettingsReadOnly ? undefined : onAhaLibraryDirty}
          onBindActions={(actions) => bindSectionActions("aha-library", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "transmittal-categories" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "transmittal-categories"}
      >
        <TransmittalCategoriesSettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={sharedSettingsReadOnly ? undefined : onTransmittalCategoriesDirty}
          onBindActions={(actions) => bindSectionActions("transmittal-categories", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "startup-checklist" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "startup-checklist"}
      >
        <StartupChecklistSettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={sharedSettingsReadOnly ? undefined : onStartupChecklistDirty}
          onBindActions={(actions) => bindSectionActions("startup-checklist", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "paint-vendors" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "paint-vendors"}
      >
        <PaintVendorsSettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={onPaintVendorsDirty}
          onBindActions={(actions) => bindSectionActions("paint-vendors", actions)}
        />
      </div>

      <div
        id="profile-panel-signature"
        role="tabpanel"
        aria-labelledby="profile-tab-signature"
        className={`stack settings-form settings-tab-panel settings-tab-panel--flush${activeTab === "profile" && profilePane === "signature" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "profile" || profilePane !== "signature"}
      >
        <EmailSignatureSettingsSection
          onDirtyChange={onEmailSignatureDirty}
          onBindActions={(actions) => {
            signatureActionsRef.current = actions;
          }}
        />
      </div>

      <div
        className={`stack settings-form settings-tab-panel settings-tab-panel--flush${activeTab === "tracker-schedules" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "tracker-schedules"}
      >
        <TrackerSchedulesSettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={onTrackerSchedulesDirty}
          onBindActions={(actions) => bindSectionActions("tracker-schedules", actions)}
        />
      </div>

      <div
        className={`card stack settings-form settings-tab-panel${activeTab === "work-orders" ? "" : " settings-tab-panel--hidden"}`}
        aria-hidden={activeTab !== "work-orders"}
      >
        <WorkOrderSettingsSection
          readOnly={sharedSettingsReadOnly}
          onDirtyChange={sharedSettingsReadOnly ? undefined : onWorkOrdersDirty}
          onBindActions={(actions) => bindSectionActions("work-orders", actions)}
        />
      </div>
        </div>
      </div>

      {pendingLeave && (
        <UnsavedChangesDialog
          targetLabel={leaveTargetLabel()}
          stayHint="stay on this tab"
          saving={dialogSaving}
          onSave={() => void onDialogSave()}
          onDiscard={onDialogDiscard}
          onCancel={() => setPendingLeave(null)}
        />
      )}
    </div>
  );
}
