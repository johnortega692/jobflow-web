import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DateInput } from "../DateInput";
import { FlagSwitch, StageStepper } from "./StageStepper";
import { addDaysToTodayDisplay } from "../../lib/dateInputUtils";
import { useAuth } from "../../contexts/AuthContext";
import { useLetterhead } from "../../contexts/LetterheadContext";
import {
  reloadProject,
  resolvePaintTracker,
  savePaintTrackerState,
} from "../../lib/fieldTrackerProject";
import { normalizePaintVendor } from "../../lib/paintTrackerSync";
import { paintTrackerJobLabel, resolveProjectPaintNotificationRecipients } from "../../lib/jobInfo";
import { JOBFLOW_SCHEDULE_FROM_NAME } from "../../lib/jobflowScheduleFrom";
import { loadPaintUserSettings } from "../../lib/paintUserSettings";
import {
  buildPaintApprovalOrderGroups,
  detectPaintTrackerNotificationKinds,
  sendPaintTrackerNotifications,
  type PaintTrackerNotificationKind,
} from "../../lib/trackerNotificationEmail";
import {
  applyPaintTrackerRevisionPatch,
  validatePaintTrackerRevisionSave,
} from "../../lib/paintTrackerRevision";
import { normalizePaintSubmittal, parseProjectTradeData } from "../../types/tradeDocuments";
import { loadPaintProducts } from "../../lib/paintCatalog";
import { paintPacketTrackingNumber } from "../../lib/paintPacketTracking";
import { TrackingLink } from "../TrackingLink";
import type { PaintTrackerState } from "../../types/fieldTracker";
import type { ProjectForm, Json } from "../../types/database";

type Props = {
  project: ProjectForm;
  projectId: string;
  onOpenJobSetup?: () => void;
  onProjectUpdate?: (project: ProjectForm) => void;
  showStatusPills?: boolean;
  /** Material Tracker editor layout. Dashboard card leaves this unset. */
  editorMode?: boolean;
};

const AUTO_SAVE_MS = 700;

function PacketTrackingField({ number }: { number: string }) {
  const text = number.trim();
  return (
    <div>
      <span className="paint-packet-tracking-label">Packet tracking</span>
      {text ? <TrackingLink value={text} /> : <span className="muted">—</span>}
      <span className="paint-editor-followup-caption">Mailed with the paint submittal</span>
    </div>
  );
}

function StatusPill({ label, on }: { label: string; on: boolean }) {
  return (
    <span className={`job-status-pill${on ? " job-status-pill--on" : ""}`}>{label}</span>
  );
}

function TrackerCheckbox({
  label,
  checked,
  onChange,
  disabled,
  muted,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  muted?: boolean;
}) {
  return (
    <label className={`checkbox-row paint-tracker-flag${muted ? " paint-tracker-flag--muted" : ""}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function notificationStatusLabel(sent: PaintTrackerNotificationKind[]): string {
  if (!sent.length) return "Saved.";
  const labels: Record<PaintTrackerNotificationKind, string> = {
    approval: "Approval",
    revision: "Revision",
    match_existing: "Match existing",
  };
  if (sent.length === 1) return `${labels[sent[0]!]} notification sent.`;
  return `Notifications sent: ${sent.map((k) => labels[k]).join(", ")}.`;
}

function trackerSnapshot(tracker: PaintTrackerState): string {
  return JSON.stringify(tracker);
}

export function PaintTrackerStatusSection({
  project,
  projectId,
  onOpenJobSetup,
  onProjectUpdate,
  showStatusPills = true,
  editorMode = false,
}: Props) {
  const { user } = useAuth();
  const { settings: letterhead, branding, profile } = useLetterhead();
  const [tracker, setTracker] = useState<PaintTrackerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gasUrl, setGasUrl] = useState("");
  const [sendRevisionEmailChecked, setSendRevisionEmailChecked] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [approvalNote, setApprovalNote] = useState("");
  const [sendingApproval, setSendingApproval] = useState(false);
  const approvalNoteRef = useRef<HTMLTextAreaElement | null>(null);

  const lastSavedRef = useRef<PaintTrackerState | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const trackerRef = useRef<PaintTrackerState | null>(null);
  const revisionNotesRef = useRef<HTMLTextAreaElement | null>(null);
  const focusRevisionNotesRef = useRef(false);

  useLayoutEffect(() => {
    if (!focusRevisionNotesRef.current || !revisionNotesRef.current) return;
    focusRevisionNotesRef.current = false;
    revisionNotesRef.current.focus();
  });

  const jobNumber = project.job_number.trim();

  const resolvedTracker = useMemo(() => {
    const trade = parseProjectTradeData(project.data as Json);
    return resolvePaintTracker(trade);
  }, [project.data]);

  useEffect(() => {
    setTracker(resolvedTracker);
    lastSavedRef.current = resolvedTracker;
    trackerRef.current = resolvedTracker;
    setLoading(false);
  }, [resolvedTracker]);

  useEffect(() => {
    trackerRef.current = tracker;
  }, [tracker]);

  useEffect(() => {
    if (!user?.id) return;
    void loadPaintUserSettings(user.id).then((s) => {
      setGasUrl((s.google_urls.field_request_order ?? "").trim());
    });
  }, [user?.id]);

  const persistTracker = useCallback(
    async (next: PaintTrackerState) => {
      setSaving(true);
      setError(null);
      const cloudErr = await savePaintTrackerState(projectId, next);
      setSaving(false);
      if (cloudErr) {
        setError(cloudErr);
        return false;
      }
      setTracker(next);
      const updated = await reloadProject(projectId);
      if (updated) onProjectUpdate?.(updated);
      return true;
    },
    [onProjectUpdate, projectId],
  );

  const flushSave = useCallback(async () => {
    const current = trackerRef.current;
    if (!current) return;
    const prev = lastSavedRef.current ?? resolvedTracker;
    if (trackerSnapshot(prev) === trackerSnapshot(current)) return;

    const revisionError = validatePaintTrackerRevisionSave(current, prev);
    if (revisionError) {
      setError(revisionError);
      revisionNotesRef.current?.focus();
      return;
    }

    // Approval mail goes out only from the Approved panel's Send button.
    const kinds = detectPaintTrackerNotificationKinds(prev, current).filter((kind) => kind !== "approval");
    const ok = await persistTracker(current);
    if (!ok) return;

    lastSavedRef.current = current;

    if (!kinds.length) {
      setStatus("Saved.");
      return;
    }

    const notify = resolveProjectPaintNotificationRecipients(project, profile);
    if (!notify) {
      setStatus("Saved. Set PM email in Job setup → ICBI Info (or email on your Profile) to send notifications.");
      return;
    }

    try {
      const sent = await sendPaintTrackerNotifications({
        kinds,
        project,
        tracker: current,
        primaryEmail: notify.primaryEmail,
        primaryName: notify.primaryName,
        cc: notify.cc,
        companyName: branding.companyName || letterhead.company_name,
        companyAddress: letterhead.company_address,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl,
        logoUrl: letterhead.logo_url || branding.logoUrl,
      });
      setStatus(notificationStatusLabel(sent));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Email send failed.";
      setError(`Saved, but notification email failed: ${msg}`);
    }
  }, [
    resolvedTracker,
    persistTracker,
    gasUrl,
    project,
    branding.companyName,
    branding.logoUrl,
    letterhead.company_name,
    letterhead.company_address,
    letterhead.logo_url,
    profile,
  ]);

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void flushSave();
    }, AUTO_SAVE_MS);
  }, [flushSave]);

  const sendRevisionEmailNotification = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const current = trackerRef.current;
    if (!current?.revisionNotes.trim()) {
      setError("Enter revision notes before sending the notification email.");
      setSendRevisionEmailChecked(false);
      revisionNotesRef.current?.focus();
      return;
    }

    const prev = lastSavedRef.current ?? resolvedTracker;
    const next = { ...current, revision: true };
    setTracker(next);
    trackerRef.current = next;

    const revisionError = validatePaintTrackerRevisionSave(next, prev);
    if (revisionError) {
      setError(revisionError);
      setSendRevisionEmailChecked(false);
      return;
    }

    setError(null);
    const ok = await persistTracker(next);
    if (!ok) {
      setSendRevisionEmailChecked(false);
      return;
    }

    lastSavedRef.current = next;

    const notify = resolveProjectPaintNotificationRecipients(project, profile);
    if (!notify) {
      setStatus(
        "Saved. Set PM email in Job setup → ICBI Info (or email on your Profile) to send notifications.",
      );
      setSendRevisionEmailChecked(false);
      return;
    }

    try {
      const sent = await sendPaintTrackerNotifications({
        kinds: ["revision"],
        project,
        tracker: next,
        primaryEmail: notify.primaryEmail,
        primaryName: notify.primaryName,
        cc: notify.cc,
        companyName: branding.companyName || letterhead.company_name,
        companyAddress: letterhead.company_address,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl,
        logoUrl: letterhead.logo_url || branding.logoUrl,
      });
      setStatus(notificationStatusLabel(sent));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Email send failed.";
      setError(`Saved, but notification email failed: ${msg}`);
    } finally {
      setSendRevisionEmailChecked(false);
    }
  }, [
    resolvedTracker,
    persistTracker,
    gasUrl,
    project,
    branding.companyName,
    branding.logoUrl,
    letterhead.company_name,
    letterhead.company_address,
    letterhead.logo_url,
    profile,
  ]);

  const closeApprovalPanel = useCallback(() => {
    if (sendingApproval) return;
    setApprovalOpen(false);
  }, [sendingApproval]);

  const openApprovalPanel = useCallback(() => {
    const current = trackerRef.current;
    if (!current) return;
    setApprovalNote(current.orderNote);
    setApprovalOpen(true);
  }, []);

  const sendApprovalFromPanel = useCallback(async () => {
    const current = trackerRef.current;
    if (!current || sendingApproval) return;

    const notify = resolveProjectPaintNotificationRecipients(project, profile);
    if (!notify) {
      setError("Set PM email in Job setup → ICBI Info (or email on your Profile) to send the approval email.");
      return;
    }

    const next: PaintTrackerState = {
      ...current,
      approved: true,
      orderNote: approvalNote,
      followUp: "",
    };
    setTracker(next);
    trackerRef.current = next;
    setError(null);
    setSendingApproval(true);

    const ok = await persistTracker(next);
    if (!ok) {
      setSendingApproval(false);
      return;
    }
    lastSavedRef.current = next;

    const items = normalizePaintSubmittal(
      parseProjectTradeData(project.data as Json).paint_submittal,
    ).items;
    let orderGroups: ReturnType<typeof buildPaintApprovalOrderGroups> = [];
    try {
      const products = await loadPaintProducts(user?.id, { includeHidden: true });
      orderGroups = buildPaintApprovalOrderGroups(items, products);
    } catch {
      orderGroups = buildPaintApprovalOrderGroups(items);
    }

    try {
      const sent = await sendPaintTrackerNotifications({
        kinds: ["approval"],
        project,
        tracker: next,
        primaryEmail: notify.primaryEmail,
        primaryName: notify.primaryName,
        cc: notify.cc,
        companyName: branding.companyName || letterhead.company_name,
        companyAddress: letterhead.company_address,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl,
        logoUrl: letterhead.logo_url || branding.logoUrl,
        orderGroups,
      });
      setStatus(notificationStatusLabel(sent));
      setApprovalOpen(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Email send failed.";
      setError(`Saved as Approved, but the email failed: ${msg}`);
    } finally {
      setSendingApproval(false);
    }
  }, [
    approvalNote,
    sendingApproval,
    persistTracker,
    gasUrl,
    project,
    branding.companyName,
    branding.logoUrl,
    letterhead.company_name,
    letterhead.company_address,
    letterhead.logo_url,
    profile,
    user?.id,
  ]);

  useEffect(() => {
    if (!approvalOpen) return;
    approvalNoteRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeApprovalPanel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [approvalOpen, closeApprovalPanel]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      void flushSave();
    };
  }, [flushSave]);

  function toggleSubmittalOrdered() {
    if (!tracker) return;
    if (tracker.submittalOrdered) {
      patchTracker({ submittalOrdered: false });
      return;
    }
    const trade = parseProjectTradeData(project.data as Json);
    const vendor = normalizePaintVendor(trade.paint_submittal?.paint_vendor ?? tracker.paintVendor);
    patchTracker({ submittalOrdered: true, paintVendor: vendor });
  }

  function patchTracker(patch: Partial<PaintTrackerState>) {
    const lastSaved = lastSavedRef.current ?? resolvedTracker;
    const hasRevisionPatch = "revisionNotes" in patch || "revision" in patch;

    if (hasRevisionPatch && trackerRef.current) {
      const { next, validationError, scheduleSave: shouldSave } = applyPaintTrackerRevisionPatch(
        trackerRef.current,
        patch,
        lastSaved,
      );
      setTracker(next);
      trackerRef.current = next;
      if (validationError) {
        setError(validationError);
        if ("revision" in patch && patch.revision) {
          focusRevisionNotesRef.current = true;
          revisionNotesRef.current?.focus();
        }
      } else {
        setError(null);
      }
      if (shouldSave) scheduleSave();
      return;
    }

    setTracker((t) => {
      if (!t) return t;
      const next = { ...t, ...patch };
      if (next.approved) next.followUp = "";
      trackerRef.current = next;
      return next;
    });
    setError(null);
    if ("noPaint" in patch) {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      void flushSave();
      return;
    }
    scheduleSave();
  }

  function selectSubmittalStage(key: string) {
    if (!tracker) return;
    if (key === "ordered") {
      toggleSubmittalOrdered();
      return;
    }
    if (key === "submitted") {
      patchTracker(
        tracker.submittedForApproval
          ? { submittedForApproval: false }
          : { submittedForApproval: true, followUp: addDaysToTodayDisplay(14) },
      );
      return;
    }
    openApprovalPanel();
  }

  function removeApproval() {
    closeApprovalPanel();
    patchTracker({ approved: false });
  }

  let body: ReactNode;
  const packetTrade = parseProjectTradeData(project.data as Json);
  const packetTracking = paintPacketTrackingNumber(
    packetTrade.paint_submittal,
    packetTrade.paint_submittal_history,
  );
  if (!jobNumber) {
    body = (
      <p className="muted small">
        Add a job number in{" "}
        {onOpenJobSetup ? (
          <button type="button" className="link-btn" onClick={onOpenJobSetup}>
            job setup
          </button>
        ) : (
          "job setup"
        )}{" "}
        to manage paint tracker status.
      </p>
    );
  } else if (loading || !tracker) {
    body = <p className="muted small">Loading paint tracker…</p>;
  } else if (editorMode) {
    const notesEmpty = !tracker.revisionNotes.trim();
    body = (
      <div
        className={`paint-editor-body${tracker.noPaint ? " paint-editor-dimmed" : ""}`}
        inert={tracker.noPaint ? true : undefined}
      >
        <div>
          <p className="muted small paint-tracker-subsection">Submittal status</p>
          <div className="wc-stage-stepper-row">
            {(() => {
              // Same three independent booleans the checkboxes wrote; a tap toggles
              // its flag exactly as the old checkbox did (incl. the follow-up side
              // effect on Submitted for approval).
              const flags = [tracker.submittalOrdered, tracker.submittedForApproval, tracker.approved];
              const currentIdx = flags.lastIndexOf(true);
              const stages = [
                { key: "ordered", label: "Submittal ordered" },
                { key: "submitted", label: "Submitted for approval" },
                { key: "approved", label: "Approved" },
              ];
              return (
                <StageStepper
                  ariaLabel="Submittal status"
                  disabled={saving || sendingApproval || tracker.noPaint}
                  items={stages.map((s, i) => ({
                    key: s.key,
                    label: s.label,
                    state: !flags[i] ? "todo" : i === currentIdx ? "current" : "done",
                    title: s.key === "approved" ? "Review and send the approval email" : `Toggle: ${s.label}`,
                  }))}
                  onSelect={selectSubmittalStage}
                />
              );
            })()}
          </div>
        </div>

        <div className="grid-2">
          <label>
            Paint vendor
            <input value={tracker.paintVendor} readOnly tabIndex={-1} />
            <span className="paint-editor-followup-caption">Set when brush-outs are ordered, or on Approved brush-outs</span>
          </label>
          <label>
            Follow up
            <DateInput
              value={tracker.followUp}
              disabled={saving || tracker.approved}
              onChange={(v) => patchTracker({ followUp: v })}
            />
            <span className="paint-editor-followup-caption">
              Sets to 14 days out when submitted for approval
            </span>
          </label>
          <PacketTrackingField number={packetTracking} />
        </div>

        <div className="paint-editor-flags">
          <FlagSwitch
            label="Match existing"
            tone="accent"
            checked={tracker.matchExisting}
            disabled={saving}
            onChange={(v) => patchTracker({ matchExisting: v })}
          />
          <FlagSwitch
            label="Nights / weekends"
            tone="accent"
            checked={tracker.nightsWeekends}
            disabled={saving}
            onChange={(v) => patchTracker({ nightsWeekends: v })}
          />
        </div>

        <div>
          <FlagSwitch
            label="Revision"
            tone="warn"
            checked={tracker.revision}
            disabled={saving || tracker.noPaint}
            onChange={(v) => patchTracker({ revision: v })}
          />
          {tracker.revision && (
            <div className="paint-editor-revision-panel">
              <p className="paint-editor-revision-title">Revision requested</p>
              <p className="paint-editor-revision-sub">
                Job is marked for Field View. No email goes out unless you send one below.
              </p>
              <label>
                What needs revision
                <textarea
                  ref={revisionNotesRef}
                  rows={3}
                  value={tracker.revisionNotes}
                  disabled={saving}
                  placeholder="Describe what needs revision — required before sending notification"
                  onChange={(e) => patchTracker({ revisionNotes: e.target.value })}
                />
              </label>
              <TrackerCheckbox
                label="Send revision notification email"
                checked={sendRevisionEmailChecked}
                disabled={saving || notesEmpty}
                muted={notesEmpty}
                onChange={(v) => {
                  setSendRevisionEmailChecked(v);
                  if (v) void sendRevisionEmailNotification();
                }}
              />
            </div>
          )}
        </div>

        <p className="muted small paint-editor-footer">
          Approved opens a panel to send the email. Other changes save automatically.
          {saving ? " Saving…" : status ? ` ${status}` : ""}
        </p>
      </div>
    );
  } else {
    body = (
      <>
        {showStatusPills && (
          <div className="job-status-pills" aria-label="Tracker status">
            <StatusPill label="Submittal ordered" on={tracker.submittalOrdered} />
            <StatusPill label="Submitted" on={tracker.submittedForApproval} />
            <StatusPill label="Approved" on={tracker.approved} />
            <StatusPill label="Revision" on={tracker.revision} />
            <StatusPill label="Not Needed" on={tracker.noPaint} />
            <StatusPill label="Nights" on={tracker.nightsWeekends} />
            <StatusPill label="Match existing" on={tracker.matchExisting} />
          </div>
        )}

        <div className="grid-2">
          <label>
            Paint vendor
            <input value={tracker.paintVendor} readOnly tabIndex={-1} />
            <span className="paint-editor-followup-caption">Set when brush-outs are ordered, or on Approved brush-outs</span>
          </label>
          <label>
            Follow up
            <DateInput
              value={tracker.followUp}
              disabled={saving || tracker.approved}
              onChange={(v) => patchTracker({ followUp: v })}
            />
          </label>
          <PacketTrackingField number={packetTracking} />
          <label className="grid-span-2">
            Revision notes
            <textarea
              ref={revisionNotesRef}
              rows={3}
              value={tracker.revisionNotes}
              disabled={saving}
              placeholder="Describe what needs revision — required before sending notification"
              onChange={(e) => patchTracker({ revisionNotes: e.target.value })}
            />
          </label>
        </div>

        <div className="paint-tracker-flags">
          <TrackerCheckbox
            label="Send revision notification email"
            checked={sendRevisionEmailChecked}
            disabled={saving || !tracker.revisionNotes.trim()}
            onChange={(v) => {
              setSendRevisionEmailChecked(v);
              if (v) void sendRevisionEmailNotification();
            }}
          />
        </div>

        <div className="paint-tracker-flags">
          <TrackerCheckbox
            label="Match existing"
            checked={tracker.matchExisting}
            disabled={saving}
            onChange={(v) => patchTracker({ matchExisting: v })}
          />
          <TrackerCheckbox
            label="Nights / weekends"
            checked={tracker.nightsWeekends}
            disabled={saving}
            onChange={(v) => patchTracker({ nightsWeekends: v })}
          />
        </div>

        <p className="muted small paint-tracker-subsection">Submittal status</p>
        <div className="wc-stage-stepper-row">
          {(() => {
            // Same three independent booleans the checkboxes wrote; a tap toggles
            // its flag exactly as the old checkbox did (incl. the follow-up side
            // effect on Submitted for approval).
            const flags = [tracker.submittalOrdered, tracker.submittedForApproval, tracker.approved];
            const currentIdx = flags.lastIndexOf(true);
            const stages = [
              { key: "ordered", label: "Submittal ordered" },
              { key: "submitted", label: "Submitted for approval" },
              { key: "approved", label: "Approved" },
            ];
            return (
              <StageStepper
                ariaLabel="Submittal status"
                disabled={saving || sendingApproval || tracker.noPaint}
                items={stages.map((s, i) => ({
                  key: s.key,
                  label: s.label,
                  state: !flags[i] ? "todo" : i === currentIdx ? "current" : "done",
                  title: s.key === "approved" ? "Review and send the approval email" : `Toggle: ${s.label}`,
                }))}
                onSelect={selectSubmittalStage}
              />
            );
          })()}
          <div className="wc-stage-stepper-extras">
            <FlagSwitch
              label="Revision"
              tone="warn"
              checked={tracker.revision}
              disabled={saving || tracker.noPaint}
              onChange={(v) => patchTracker({ revision: v })}
            />
            <FlagSwitch
              label="Not Needed"
              tone="accent"
              checked={tracker.noPaint}
              disabled={saving}
              onChange={(v) => patchTracker({ noPaint: v })}
            />
          </div>
        </div>

        <p className="muted small">
          Enter revision notes first, then check <strong>Send revision notification email</strong> when ready.
          Checking <strong>Revision</strong> marks the job for Field View without sending email. Approved opens a panel
          to send the email. Other changes save automatically.
          {saving ? " Saving…" : status ? ` ${status}` : ""}
        </p>
      </>
    );
  }

  const editorTracker = editorMode && jobNumber && tracker && !loading ? tracker : null;
  const approvalRecipients = resolveProjectPaintNotificationRecipients(project, profile);

  return (
    <div className="stack paint-tracker-section paint-tracker-section--dashboard">
      {editorMode && (
        <div className="paint-editor-jobline">
          <p className="muted small job-tracker-job-label">{paintTrackerJobLabel(project)}</p>
          {editorTracker && (
            <FlagSwitch
              label="Paint not needed"
              tone="neutral"
              checked={editorTracker.noPaint}
              disabled={saving}
              onChange={(v) => patchTracker({ noPaint: v })}
            />
          )}
        </div>
      )}
      {editorTracker?.noPaint && (
        <p className="paint-editor-not-needed-note">
          Paint isn't part of this job. Turn off Paint not needed to track submittals.
        </p>
      )}
      {error && !approvalOpen && <div className="banner banner-error">{error}</div>}
      {body}
      {approvalOpen && tracker && (
        <div className="paint-approval-panel-root">
          <button
            type="button"
            className="paint-approval-panel-backdrop"
            aria-label="Close approval panel"
            disabled={sendingApproval}
            onClick={closeApprovalPanel}
          />
          <aside className="paint-approval-panel" role="dialog" aria-modal="true" aria-labelledby="paint-approval-title">
            <header className="paint-approval-panel-head">
              <strong id="paint-approval-title">Approval email</strong>
              <button
                type="button"
                className="help-side-panel-close"
                aria-label="Close"
                disabled={sendingApproval}
                onClick={closeApprovalPanel}
              >
                ×
              </button>
            </header>
            <div className="paint-approval-panel-body">
              <p>
                {tracker.approved
                  ? "This submittal is already Approved. Send will email the product list again."
                  : "Send marks this submittal Approved and emails the product list."}
              </p>
              <ul>
                <li>Each product is listed with its colors and sheen.</li>
                <li>Primer and top coat show under the product when the catalog has them.</li>
                <li>Colors set to Track are marked.</li>
                <li>The note below sits above the product list. A blank note still sends.</li>
              </ul>
              {approvalRecipients ? (
                <p>
                  To {approvalRecipients.primaryName} ({approvalRecipients.primaryEmail})
                  {approvalRecipients.cc.length ? `. Cc ${approvalRecipients.cc.join(", ")}` : ""}
                </p>
              ) : (
                <p>Add a PM email in Job setup → ICBI Info before sending.</p>
              )}
              <label>
                Order note
                <textarea
                  ref={approvalNoteRef}
                  rows={4}
                  value={approvalNote}
                  disabled={sendingApproval}
                  placeholder="What to order first, or what to hold"
                  onChange={(e) => setApprovalNote(e.target.value)}
                />
              </label>
              {error && <div className="banner banner-error">{error}</div>}
            </div>
            <footer className="paint-approval-panel-actions">
              {tracker.approved && (
                <button type="button" className="link-btn paint-approval-remove" disabled={sendingApproval} onClick={removeApproval}>
                  Remove approval
                </button>
              )}
              <button type="button" className="btn" disabled={sendingApproval} onClick={closeApprovalPanel}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={sendingApproval || !approvalRecipients}
                onClick={() => void sendApprovalFromPanel()}
              >
                {sendingApproval ? "Sending…" : "Send"}
              </button>
            </footer>
          </aside>
        </div>
      )}
    </div>
  );
}
