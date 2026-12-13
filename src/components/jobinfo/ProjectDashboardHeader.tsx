import { useState } from "react";
import { GcContactLine } from "./GcContactLine";
import { DashboardTablerIcon } from "./DashboardTablerIcon";
import {
  billingDueDayLabel,
  frpJobLabel,
  gcFloorSuperLabel,
  hasDistinctFrpContract,
  hasDistinctTrackContract,
  hasDistinctWcContract,
  icbiSuperEmail,
  icbiSuperintendent,
  projectForemanContacts,
  jobFullAddressOneLine,
  normalizeBillingDueDay,
  projectTeamName,
  trackJobLabel,
  wcTrackerJobLabel,
} from "../../lib/jobInfo";
import { paintPackageRevisionNumber, paintTrackerActiveFlags } from "../../lib/projectDashboardSnapshot";
import { SubmittalPipelineStepper } from "./SubmittalPipelineStepper";
import type { PaintTrackerState } from "../../types/fieldTracker";
import type { ProjectForm } from "../../types/database";

type ContactSlot = {
  key: string;
  role: string;
  icon: "user" | "hard-hat" | "shield-check";
  name: string;
  phone: string;
  email: string;
};

type Props = {
  project: ProjectForm;
  attentionCount: number;
  paintTracker: PaintTrackerState;
  onOpenJobSetup: () => void;
};

function displayName(name: string): string {
  const t = name.trim();
  return t.toUpperCase() === "TBD" ? "" : t;
}

export function ProjectDashboardHeader({
  project,
  attentionCount,
  paintTracker,
  onOpenJobSetup,
}: Props) {
  const [expandedContact, setExpandedContact] = useState<string | null>(null);
  const [showAllContacts, setShowAllContacts] = useState(false);
  const j = project.jobInfo;

  const contacts = (
    [
      {
        key: "gc-pm",
        role: "GC PM",
        icon: "user",
        name: displayName(j.gc_pm),
        phone: j.gc_pm_phone.trim(),
        email: j.gc_pm_email.trim(),
      },
      ...(j.gc_extra_pms ?? []).flatMap((row, index) => {
        const name = displayName(row.name);
        const phone = row.phone.trim();
        const email = row.email.trim();
        if (!name && !phone && !email) return [];
        return [{ key: `gc-pm-${index}`, role: "GC PM", icon: "user" as const, name, phone, email }];
      }),
      {
        key: "gc-super",
        role: "GC Super",
        icon: "hard-hat",
        name: displayName(j.gc_superintendent),
        phone: j.gc_super_phone.trim(),
        email: j.gc_super_email.trim(),
      },
      ...(j.gc_floor_supers ?? []).flatMap((row, index) => {
        const name = displayName(row.name);
        const phone = row.phone.trim();
        const email = row.email.trim();
        if (!name && !phone && !email) return [];
        return [
          {
            key: `gc-floor-super-${index}`,
            role: gcFloorSuperLabel(row, index),
            icon: "hard-hat" as const,
            name,
            phone,
            email,
          },
        ];
      }),
      {
        key: "gc-estimator",
        role: "Estimator",
        icon: "user",
        name: displayName(j.gc_estimator),
        phone: j.gc_estimator_phone?.trim() ?? "",
        email: j.gc_estimator_email?.trim() ?? "",
      },
      ...(j.gc_extra_estimators ?? []).flatMap((row, index) => {
        const name = displayName(row.name);
        const phone = row.phone.trim();
        const email = row.email.trim();
        if (!name && !phone && !email) return [];
        return [{ key: `gc-estimator-${index}`, role: "Estimator", icon: "user" as const, name, phone, email }];
      }),
      {
        key: "gc-pe",
        role: "PE",
        icon: "user",
        name: displayName(j.gc_engineer),
        phone: j.gc_engineer_phone?.trim() ?? "",
        email: j.gc_engineer_email?.trim() ?? "",
      },
      ...(j.gc_extra_engineers ?? []).flatMap((row, index) => {
        const name = displayName(row.name);
        const phone = row.phone.trim();
        const email = row.email.trim();
        if (!name && !phone && !email) return [];
        return [{ key: `gc-pe-${index}`, role: "PE", icon: "user" as const, name, phone, email }];
      }),
      {
        key: "icbi-super",
        role: "ICBI Super",
        icon: "shield-check",
        name: icbiSuperintendent(j),
        phone: "",
        email: icbiSuperEmail(j),
      },
    ] satisfies ContactSlot[]
  ).filter((c) => c.name || c.phone || c.email);

  const trackerFlags = paintTrackerActiveFlags(paintTracker);
  const jobAddress = jobFullAddressOneLine(project, j);
  const billingDueDay = normalizeBillingDueDay(j.billing_due_day);
  const billingDueLabel = billingDueDay ? billingDueDayLabel(billingDueDay) : "";
  const teamName = projectTeamName(j, paintTracker);

  return (
    <header className="job-dashboard-header job-dashboard-header--snapshot">
      <div className="job-dashboard-header-top">
      <div className="job-dashboard-header-main">
        <p className="job-dashboard-kicker muted small">
          {project.job_number || "—"}
          {project.contractor ? ` · ${project.contractor}` : ""}
        </p>
        <div className="job-dashboard-heading-row">
          <h2 className="job-dashboard-heading job-dashboard-heading--large">{project.job_name || "Untitled project"}</h2>
          <button
            type="button"
            className="job-dashboard-edit-info-btn"
            onClick={onOpenJobSetup}
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4" />
              <path d="M13.5 6.5l4 4" />
            </svg>
            Edit job info
          </button>
        </div>
        {jobAddress ? (
          <p className="job-dashboard-address muted small">{jobAddress}</p>
        ) : null}

        <div className="job-dashboard-pills" role="list">
          {attentionCount > 0 && (
            <span className="job-dashboard-pill job-dashboard-pill--attention" role="listitem">
              {attentionCount} {attentionCount === 1 ? "item needs" : "items need"} attention
            </span>
          )}
          {teamName && (
            <span className="job-dashboard-pill job-dashboard-pill--team" role="listitem">
              {teamName}
            </span>
          )}
          {j.public_works && (
            <span className="job-dashboard-pill job-dashboard-pill--public-works" role="listitem">
              Public works
            </span>
          )}
          {trackerFlags.map((flag) => (
            <span key={flag} className="job-dashboard-pill job-dashboard-pill--flag" role="listitem">
              {flag}
            </span>
          ))}
        </div>
      </div>
      {billingDueLabel ? (
        <div className="job-dashboard-billing-due" title={`Billing due on the ${billingDueLabel} of each month`}>
          <span className="job-dashboard-billing-due-label">Billing Due</span>
          <span className="job-dashboard-billing-due-day">{billingDueLabel}</span>
        </div>
      ) : null}
      </div>

      <div className="job-dashboard-header-divider" />

      <div className="job-dashboard-contacts-compact">
          {contacts.map((c) => (
            <div key={c.key} className="job-dashboard-contact-chip-wrap">
              <button
                type="button"
                className="job-dashboard-contact-chip"
                onClick={() => setExpandedContact((k) => (k === c.key ? null : c.key))}
              >
                <DashboardTablerIcon name={c.icon} size={14} />
                <span className="job-dashboard-contact-chip-role">{c.role}</span>
                <span className="job-dashboard-contact-chip-name">{c.name || "—"}</span>
              </button>
              {expandedContact === c.key && (c.phone || c.email) && (
                <div className="job-dashboard-contact-popover">
                  {c.phone && (
                    <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="job-dashboard-contact-link">
                      {c.phone}
                    </a>
                  )}
                  {c.email && (
                    <a href={`mailto:${c.email}`} className="job-dashboard-contact-link">
                      {c.email}
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
          <button
            type="button"
            className="link-btn job-dashboard-all-contacts"
            onClick={() => setShowAllContacts((v) => !v)}
          >
            {showAllContacts ? "Hide contacts" : "All contacts"}
          </button>
        </div>

        {showAllContacts && (
          <div className="job-dashboard-contacts-full">
            {hasDistinctWcContract(project) && (
              <p className="muted small job-dashboard-wc-contract">
                Wallcovering contract: {wcTrackerJobLabel(project)}
              </p>
            )}
            {hasDistinctFrpContract(project) && (
              <p className="muted small job-dashboard-wc-contract">FRP contract: {frpJobLabel(project)}</p>
            )}
            {hasDistinctTrackContract(project) && (
              <p className="muted small job-dashboard-wc-contract">Track contract: {trackJobLabel(project)}</p>
            )}
            <GcContactLine label="GC PM" name={j.gc_pm} phone={j.gc_pm_phone} email={j.gc_pm_email} />
            {(j.gc_extra_pms ?? []).map((row, index) => (
              <GcContactLine
                key={`gc-pm-${index}`}
                label="GC PM"
                name={row.name}
                phone={row.phone}
                email={row.email}
              />
            ))}
            <GcContactLine
              label="GC Super"
              name={j.gc_superintendent}
              phone={j.gc_super_phone}
              email={j.gc_super_email}
            />
            {(j.gc_floor_supers ?? []).map((row, index) => (
              <GcContactLine
                key={`gc-floor-super-${index}`}
                label={gcFloorSuperLabel(row, index)}
                name={row.name}
                phone={row.phone}
                email={row.email}
              />
            ))}
            <GcContactLine
              label="Estimator"
              name={j.gc_estimator}
              phone={j.gc_estimator_phone}
              email={j.gc_estimator_email}
            />
            {(j.gc_extra_estimators ?? []).map((row, index) => (
              <GcContactLine
                key={`gc-estimator-${index}`}
                label="Estimator"
                name={row.name}
                phone={row.phone}
                email={row.email}
              />
            ))}
            <GcContactLine
              label="PE"
              name={j.gc_engineer}
              phone={j.gc_engineer_phone}
              email={j.gc_engineer_email}
            />
            {(j.gc_extra_engineers ?? []).map((row, index) => (
              <GcContactLine
                key={`gc-pe-${index}`}
                label="PE"
                name={row.name}
                phone={row.phone}
                email={row.email}
              />
            ))}
            {(icbiSuperintendent(j) || icbiSuperEmail(j)) && (
              <GcContactLine label="ICBI Super" name={icbiSuperintendent(j)} phone="" email={icbiSuperEmail(j)} />
            )}
            {projectForemanContacts(j).map((foreman, index) => (
              <GcContactLine
                key={foreman.id || `${foreman.name}-${index}`}
                label="Foreman"
                name={foreman.name}
                phone=""
                email={foreman.email}
              />
            ))}
          </div>
        )}

      <div className="job-dashboard-header-divider" />

      <SubmittalPipelineStepper
        tracker={paintTracker}
        revisionNumber={paintPackageRevisionNumber(project.data)}
      />
    </header>
  );
}
