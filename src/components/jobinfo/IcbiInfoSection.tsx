import { useEffect, useMemo, useRef, useState } from "react";
import { EmailAddressWarning } from "../EmailAddressWarning";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { useAuth } from "../../contexts/AuthContext";
import { buildIcbiPmOptions, shouldDefaultPmFromProfile } from "../../lib/icbiPmDefaults";
import { loadFieldToolsStaffForJobflow } from "../../lib/fieldToolsStaff";
import { icbiForemanPatch } from "../../lib/jobInfo";
import { jobInfoPatchFromStaffSelection, loadProjectStaffSettings } from "../../lib/projectStaffSettings";
import type { StaffContact } from "../../types/staffContacts";
import type { JobInfoData } from "../../types/jobInfo";

function isBlank(value: string): boolean {
  return value.trim() === "";
}

function inputClass(value: string): string | undefined {
  return isBlank(value) ? "job-info-input-empty" : undefined;
}

function fieldClass(filled: boolean, extra?: string): string {
  return [extra, "job-info-field", filled ? "is-filled" : ""].filter(Boolean).join(" ");
}

function roleLabel(role?: string): string {
  const value = role?.trim() ?? "";
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isGeneratedId(value: string): boolean {
  const text = value.trim();
  if (!text) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text);
}

function personLabel(name: string, email: string): string {
  const trimmed = name.trim();
  if (trimmed && !isGeneratedId(trimmed)) return trimmed;
  const mail = email.trim();
  if (mail && !isGeneratedId(mail)) return mail;
  return "";
}

function ForemanMultiSelect({
  options,
  selected,
  onToggle,
  onRemove,
}: {
  options: StaffContact[];
  selected: { id: string; name: string; email: string }[];
  onToggle: (contact: StaffContact, checked: boolean) => void;
  onRemove: (foreman: { id: string; name: string; email: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const focusTimer = window.setTimeout(() => searchRef.current?.focus(), 0);
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const needle = query.trim().toLowerCase();
  const rows = options.filter((contact) => {
    const name = personLabel(contact.name, contact.email);
    if (!name) return false;
    if (!needle) return true;
    return name.toLowerCase().includes(needle) || roleLabel(contact.role).toLowerCase().includes(needle);
  });
  const chips = selected
    .map((foreman) => ({ foreman, label: personLabel(foreman.name, foreman.email) }))
    .filter((chip) => chip.label);

  function checked(contact: StaffContact): boolean {
    return selected.some(
      (foreman) =>
        (foreman.id && foreman.id === contact.id) ||
        foreman.name.trim().toLowerCase() === contact.name.trim().toLowerCase(),
    );
  }

  return (
    <div ref={rootRef} style={{ position: "relative", minWidth: 0 }}>
      <div
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Foremen"
        onClick={() => setOpen((value) => !value)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          minHeight: 38,
          margin: 0,
          padding: "4px 8px",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          background: "var(--bg-elevated)",
          color: "var(--text)",
          cursor: "pointer",
        }}
      >
        <span style={{ display: "flex", flex: 1, flexWrap: "wrap", gap: 4, minWidth: 0 }}>
          {chips.length === 0 ? (
            <span style={{ color: "var(--muted)", fontSize: 13, padding: "2px 2px" }}>Select foremen</span>
          ) : (
            chips.map(({ foreman, label }) => (
              <span
                key={`${foreman.id}:${label}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  maxWidth: "100%",
                  padding: "1px 4px 1px 8px",
                  borderRadius: "var(--radius)",
                  background: "var(--surface2)",
                  color: "var(--text)",
                  fontSize: 12,
                  lineHeight: 1.4,
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
                <button
                  type="button"
                  aria-label={`Remove ${label}`}
                  onMouseDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove(foreman);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 16,
                    height: 16,
                    margin: 0,
                    padding: 0,
                    border: 0,
                    borderRadius: 999,
                    background: "transparent",
                    color: "var(--muted)",
                    cursor: "pointer",
                    fontSize: 14,
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              </span>
            ))
          )}
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
          style={{ flex: "0 0 auto", color: "var(--muted)", transform: open ? "rotate(180deg)" : undefined }}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </div>
      {open ? (
        <div
          style={{
            position: "absolute",
            zIndex: 40,
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            display: "flex",
            flexDirection: "column",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            background: "var(--surface)",
            boxShadow: "0 12px 32px color-mix(in srgb, var(--mix-shade) 40%, transparent)",
          }}
        >
          <div style={{ padding: 8, borderBottom: "1px solid var(--border)" }}>
            <input
              ref={searchRef}
              value={query}
              aria-label="Search foremen"
              placeholder="Search name or role"
              onChange={(event) => setQuery(event.target.value)}
              onClick={(event) => event.stopPropagation()}
              style={{ width: "100%", margin: 0 }}
            />
          </div>
          <div role="listbox" aria-label="Foremen" aria-multiselectable="true" style={{ maxHeight: 280, overflowY: "auto" }}>
            {rows.length === 0 ? (
              <p style={{ margin: 0, padding: "12px 10px", color: "var(--muted)", fontSize: 13 }}>No matches</p>
            ) : (
              rows.map((contact) => {
                const name = personLabel(contact.name, contact.email);
                const on = checked(contact);
                return (
                  <label
                    key={contact.id || name}
                    role="option"
                    aria-selected={on}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      margin: 0,
                      padding: "8px 10px",
                      cursor: "pointer",
                      fontSize: 13,
                      background: on ? "color-mix(in srgb, var(--accent) 18%, transparent)" : "transparent",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={(event) => onToggle(contact, event.target.checked)}
                      style={{ width: "auto", margin: 0, flex: "0 0 auto" }}
                    />
                    <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {name}
                    </span>
                    <span style={{ flex: "0 0 auto", color: "var(--muted)" }}>{roleLabel(contact.role)}</span>
                  </label>
                );
              })
            )}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "8px 10px",
              borderTop: "1px solid var(--border)",
            }}
          >
            <span style={{ color: "var(--muted)", fontSize: 12 }}>
              {selected.length === 1 ? "1 selected" : `${selected.length} selected`}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                margin: 0,
                padding: "4px 10px",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
                background: "var(--surface2)",
                color: "var(--text)",
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type Props = {
  jobInfo: JobInfoData;
  onChange: (patch: Partial<JobInfoData>) => void;
  /** Display-only filled/total for the section heading. */
  progress?: { filled: number; total: number };
};

/** ICBI staff — single source for Field Tools field orders and Manpower sync. */
export function IcbiInfoSection({ jobInfo, onChange, progress }: Props) {
  const { profile } = useLetterhead();
  const { jobRole } = useAuth();
  const [pmRoster, setPmRoster] = useState<StaffContact[]>([]);
  const [supers, setSupers] = useState<StaffContact[]>([]);
  const [foremen, setForemen] = useState<StaffContact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seededPmRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void Promise.all([loadFieldToolsStaffForJobflow(), loadProjectStaffSettings()])
      .then(([fieldStaff, officeStaff]) => {
        if (cancelled) return;
        setSupers(fieldStaff.lists.supers);
        setForemen(fieldStaff.lists.foremen);
        setPmRoster(officeStaff.project_staff_pms);
        if (fieldStaff.error) setError(fieldStaff.error);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Could not load staff lists.");
        setPmRoster([]);
        setSupers([]);
        setForemen([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const pmOptions = useMemo(() => buildIcbiPmOptions(profile, pmRoster, jobRole), [profile, pmRoster, jobRole]);
  const profileIsPm = shouldDefaultPmFromProfile(profile, pmRoster, jobRole);

  useEffect(() => {
    if (seededPmRef.current || jobInfo.icbi_pm.trim()) return;
    if (!profileIsPm || !profile.name.trim()) return;
    const match = pmOptions.find((o) => o.key === "profile") ?? pmOptions[0];
    if (!match) return;
    seededPmRef.current = true;
    onChange({ icbi_pm: match.name, icbi_pm_email: match.email });
  }, [jobInfo.icbi_pm, onChange, pmOptions, profile.name, profileIsPm]);

  const j = jobInfo;
  const superValue = j.field_request_super;
  const pmInOptions = pmOptions.some((o) => o.name === j.icbi_pm.trim());

  function onPmSelect(name: string) {
    const hit = pmOptions.find((o) => o.name === name);
    onChange({
      icbi_pm: name,
      icbi_pm_email: hit?.email ?? j.icbi_pm_email,
    });
  }

  function onForemanToggle(contact: StaffContact, checked: boolean) {
    const current = j.icbi_foremen ?? [];
    const samePerson = (foreman: { id: string; name: string }) =>
      foreman.id === contact.id || foreman.name.trim().toLowerCase() === contact.name.trim().toLowerCase();
    const next = checked
      ? [...current.filter((foreman) => !samePerson(foreman)), { id: contact.id, name: contact.name, email: contact.email }]
      : current.filter((foreman) => !samePerson(foreman));
    onChange(icbiForemanPatch(next));
  }

  function onSuperSelect(name: string) {
    const hit = supers.find((c) => c.name === name);
    onChange(
      hit
        ? jobInfoPatchFromStaffSelection(hit, undefined)
        : { field_request_super: name, staff_super_id: "", icbi_super_email: "" },
    );
  }

  const complete = progress != null && progress.total > 0 && progress.filled === progress.total;
  const pmNameFilled = pmOptions.length > 0 || !isBlank(j.icbi_pm);
  const superNameFilled = supers.length > 0 || !isBlank(j.field_request_super);

  return (
    <section id="job-info-sec-icbi" className="job-info-block stack">
      <h3 className="job-info-block-heading">
        <span>ICBI</span>
        {progress && (
          <span className={`job-info-count${complete ? " job-info-count--complete" : ""}`}>
            {progress.filled}/{progress.total}
          </span>
        )}
      </h3>
      {loading && <p className="muted small">Loading PM / super lists…</p>}
      {error && <p className="banner banner-warn">{error}</p>}
      <div className="job-info-nonfield">
        <label className="checkbox-row job-info-switch">
          <input
            type="checkbox"
            role="switch"
            checked={j.icbi_is_gc}
            onChange={(e) => onChange({ icbi_is_gc: e.target.checked })}
          />
          ICBI is the GC on this project
        </label>
        {j.icbi_is_gc && (
          <p className="muted small">
            Self-perform paint POs for this job get a trailing <strong>P</strong> (e.g.{" "}
            <code>1126-001P</code>) so they're distinguishable from ICBI's GC-side PO accounting.
          </p>
        )}
      </div>
      <div className="job-info-subgroup">
        <h4 className="job-info-subgroup-heading">People</h4>
        <div className="job-info-people job-info-people--icbi">
          <div className="job-info-people-head" aria-hidden="true">
            <span />
            <span>Name</span>
            <span>Email</span>
          </div>
          <div className={fieldClass(pmNameFilled && !isBlank(j.icbi_pm_email), "job-info-people-row")}>
            <span className="job-info-people-role">PM</span>
            <div className="job-info-people-cell">
              {pmOptions.length > 0 ? (
                <select value={j.icbi_pm} aria-label="PM" onChange={(e) => onPmSelect(e.target.value)}>
                  <option value="">Select PM…</option>
                  {pmOptions.map((o) => (
                    <option key={o.key} value={o.name}>
                      {o.label}
                    </option>
                  ))}
                  {j.icbi_pm.trim() && !pmInOptions && (
                    <option value={j.icbi_pm}>{j.icbi_pm} (current)</option>
                  )}
                </select>
              ) : (
                <input
                  aria-label="PM"
                  className={inputClass(j.icbi_pm)}
                  value={j.icbi_pm}
                  placeholder={profileIsPm ? profile.name.trim() || "Ironwood PM" : "Ironwood PM"}
                  onChange={(e) => onChange({ icbi_pm: e.target.value })}
                />
              )}
            </div>
            <div className="job-info-people-cell">
              <input
                aria-label="PM email"
                type="email"
                className={inputClass(j.icbi_pm_email)}
                value={j.icbi_pm_email}
                placeholder="CC on Field Tools orders"
                onChange={(e) => onChange({ icbi_pm_email: e.target.value })}
              />
              <EmailAddressWarning value={j.icbi_pm_email} compact />
            </div>
          </div>
          <div className={fieldClass(superNameFilled && !isBlank(j.icbi_super_email), "job-info-people-row")}>
            <span className="job-info-people-role">Super</span>
            <div className="job-info-people-cell">
              {supers.length > 0 ? (
                <select
                  aria-label="Super"
                  value={superValue}
                  onChange={(e) => onSuperSelect(e.target.value)}
                >
                  <option value="">Select super…</option>
                  {supers.map((contact) => (
                    <option key={contact.id} value={contact.name}>
                      {contact.name}
                    </option>
                  ))}
                  {superValue && !supers.some((c) => c.name === superValue) && (
                    <option value={superValue}>{superValue} (not in Field Tools)</option>
                  )}
                </select>
              ) : (
                <input
                  aria-label="Super"
                  className={inputClass(j.field_request_super)}
                  value={j.field_request_super}
                  placeholder="Super from Field Tools"
                  onChange={(e) => onChange({ field_request_super: e.target.value })}
                />
              )}
            </div>
            <div className="job-info-people-cell">
              <input
                aria-label="Super email"
                type="email"
                className={inputClass(j.icbi_super_email)}
                value={j.icbi_super_email}
                onChange={(e) => onChange({ icbi_super_email: e.target.value })}
              />
              <EmailAddressWarning value={j.icbi_super_email} compact />
            </div>
          </div>
          <div className={fieldClass((j.icbi_foremen ?? []).length > 0, "job-info-people-row")}>
            <span className="job-info-people-role">Foremen</span>
            <div className="job-info-foreman-picks">
              {foremen.length > 0 ? (
                <ForemanMultiSelect
                  options={foremen}
                  selected={j.icbi_foremen ?? []}
                  onToggle={onForemanToggle}
                  onRemove={(foreman) => {
                    const contact = foremen.find(
                      (row) =>
                        row.id === foreman.id ||
                        row.name.trim().toLowerCase() === foreman.name.trim().toLowerCase(),
                    );
                    if (contact) {
                      onForemanToggle(contact, false);
                      return;
                    }
                    onChange(
                      icbiForemanPatch(
                        (j.icbi_foremen ?? []).filter(
                          (row) =>
                            row.id !== foreman.id &&
                            row.name.trim().toLowerCase() !== foreman.name.trim().toLowerCase(),
                        ),
                      ),
                    );
                  }}
                />
              ) : (
                <>
                  <input
                    aria-label="Foreman"
                    className={inputClass(j.icbi_foreman)}
                    value={j.icbi_foreman}
                    onChange={(e) =>
                      onChange(
                        icbiForemanPatch(
                          e.target.value.trim() || j.icbi_foreman_email.trim()
                            ? [{ id: j.staff_foreman_id, name: e.target.value, email: j.icbi_foreman_email }]
                            : [],
                        ),
                      )
                    }
                  />
                  <input
                    aria-label="Foreman email"
                    type="email"
                    className={inputClass(j.icbi_foreman_email)}
                    value={j.icbi_foreman_email}
                    placeholder="CC on paint tracker and vendor emails"
                    onChange={(e) =>
                      onChange(
                        icbiForemanPatch(
                          j.icbi_foreman.trim() || e.target.value.trim()
                            ? [{ id: j.staff_foreman_id, name: j.icbi_foreman, email: e.target.value }]
                            : [],
                        ),
                      )
                    }
                  />
                  <EmailAddressWarning value={j.icbi_foreman_email} compact />
                </>
              )}
            </div>
          </div>
          <div className={fieldClass(!isBlank(j.icbi_estimator), "job-info-people-row")}>
            <span className="job-info-people-role">Estimator</span>
            <input
              aria-label="Estimator"
              className={inputClass(j.icbi_estimator)}
              value={j.icbi_estimator}
              onChange={(e) => onChange({ icbi_estimator: e.target.value })}
            />
            <span className="job-info-people-blank" aria-hidden="true">—</span>
          </div>
          <div className={fieldClass(!isBlank(j.icbi_engineer), "job-info-people-row")}>
            <span className="job-info-people-role">PE</span>
            <input
              aria-label="PE"
              className={inputClass(j.icbi_engineer)}
              value={j.icbi_engineer}
              onChange={(e) => onChange({ icbi_engineer: e.target.value })}
            />
            <span className="job-info-people-blank" aria-hidden="true">—</span>
          </div>
        </div>
      </div>
      <label className={fieldClass(!isBlank(j.icbi_team))}>
        Team
        <input
          className={inputClass(j.icbi_team)}
          value={j.icbi_team}
          placeholder="Internal trade or division sharing this job"
          onChange={(e) => onChange({ icbi_team: e.target.value })}
        />
      </label>
    </section>
  );
}
