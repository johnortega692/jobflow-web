import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { SegmentedControl } from "../SegmentedControl";
import {
  localIsoDate,
  noteIsFollowUp,
  saveProjectNoteEdit,
  shiftIsoDate,
  type ProjectNote,
  type ProjectNoteType,
} from "../../lib/projectNotes";
import { CorFlagButton } from "./CorFlagButton";
import { FollowUpHelp } from "./FollowUpHelp";
import "../../pages/NotesPage.css";

type DatePick = "tomorrow" | "plus3" | "nextWeek" | "custom";

const TYPE_OPTIONS: { value: Extract<ProjectNoteType, "note" | "follow_up">; label: string }[] = [
  { value: "note", label: "Note" },
  { value: "follow_up", label: "Follow-up" },
];

type Props = {
  note: ProjectNote;
  onClose: () => void;
  onSaved: (note: ProjectNote) => void;
};

export function EditNoteModal({ note, onClose, onSaved }: Props) {
  const [type, setType] = useState<Extract<ProjectNoteType, "note" | "follow_up">>(
    noteIsFollowUp(note) ? "follow_up" : "note",
  );
  const [problem, setProblem] = useState(note.type === "flag");
  const [cor, setCor] = useState(note.cor);
  const [body, setBody] = useState(note.body);
  const [waitingOn, setWaitingOn] = useState(note.waiting_on ?? "");
  const [datePick, setDatePick] = useState<DatePick | null>(note.follow_up_date ? "custom" : null);
  const [customDate, setCustomDate] = useState(note.follow_up_date ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const customDateRef = useRef<HTMLInputElement>(null);
  const focusCustomDate = useRef(false);
  const waitingId = useId();
  const customDateId = useId();
  const today = localIsoDate();
  const showSchedule = type === "follow_up";

  useEffect(() => {
    bodyRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  useEffect(() => {
    if (datePick === "custom" && focusCustomDate.current) customDateRef.current?.focus();
    focusCustomDate.current = false;
  }, [datePick]);

  function resolvedDate(): string | null {
    if (!showSchedule || !datePick) return null;
    if (datePick === "tomorrow") return shiftIsoDate(today, 1);
    if (datePick === "plus3") return shiftIsoDate(today, 3);
    if (datePick === "nextWeek") return shiftIsoDate(today, 7);
    return customDate.trim() || null;
  }

  function chooseDate(pick: DatePick) {
    setDatePick((current) => {
      const next = current === pick ? null : pick;
      focusCustomDate.current = next === "custom";
      return next;
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving || !body.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await saveProjectNoteEdit(note.id, {
        body,
        type: type === "follow_up" && problem ? "flag" : type,
        followUpDate: resolvedDate(),
        waitingOn,
        cor,
      });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the note.");
      setSaving(false);
    }
  }

  return createPortal(
    <div className="modal-backdrop" role="presentation" onClick={() => !saving && onClose()}>
      <form
        className="modal card stack edit-note-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-note-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => void onSubmit(event)}
      >
        <h3 id="edit-note-title">Edit note</h3>
        {error ? (
          <div className="banner banner-error" role="alert">
            {error}
          </div>
        ) : null}
        <SegmentedControl
          aria-label="Note type"
          options={TYPE_OPTIONS}
          value={type}
          onChange={(next) => {
            setType(next);
            if (next === "note") setProblem(false);
          }}
        />
        <label>
          Note
          <textarea
            ref={bodyRef}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={4}
            placeholder="Type the note…"
            disabled={saving}
          />
        </label>
        <div className="project-notes-meta">
          <CorFlagButton label="COR badge" on={cor} disabled={saving} onToggle={() => setCor((current) => !current)} />
        </div>
        {showSchedule ? (
          <div className="project-notes-meta">
            <button
              type="button"
              className={`filter-chip project-notes-flag-toggle${problem ? " project-notes-flag-toggle--on" : ""}`}
              aria-pressed={problem}
              disabled={saving}
              title="Marks the job as having a problem; it counts toward the job's attention"
              onClick={() => setProblem((current) => !current)}
            >
              ⚑ Flag as problem
            </button>
            <div className="project-notes-dates" role="group" aria-label="Follow-up date">
              <button
                type="button"
                className={`filter-chip${datePick === "tomorrow" ? " filter-chip--active" : ""}`}
                aria-pressed={datePick === "tomorrow"}
                disabled={saving}
                onClick={() => chooseDate("tomorrow")}
              >
                Tomorrow
              </button>
              <button
                type="button"
                className={`filter-chip${datePick === "plus3" ? " filter-chip--active" : ""}`}
                aria-pressed={datePick === "plus3"}
                disabled={saving}
                onClick={() => chooseDate("plus3")}
              >
                +3 days
              </button>
              <button
                type="button"
                className={`filter-chip${datePick === "nextWeek" ? " filter-chip--active" : ""}`}
                aria-pressed={datePick === "nextWeek"}
                disabled={saving}
                onClick={() => chooseDate("nextWeek")}
              >
                Next week
              </button>
              <button
                type="button"
                className={`filter-chip${datePick === "custom" ? " filter-chip--active" : ""}`}
                aria-pressed={datePick === "custom"}
                disabled={saving}
                onClick={() => chooseDate("custom")}
              >
                Custom
              </button>
              {datePick === "custom" ? (
                <input
                  ref={customDateRef}
                  id={customDateId}
                  className="project-notes-custom-date"
                  type="date"
                  value={customDate}
                  aria-label="Custom follow-up date"
                  disabled={saving}
                  onChange={(event) => setCustomDate(event.target.value)}
                />
              ) : null}
            </div>
            <label className="project-notes-waiting" htmlFor={waitingId}>
              <span>Waiting on</span>
              <input
                id={waitingId}
                type="text"
                value={waitingOn}
                placeholder="Optional"
                disabled={saving}
                onChange={(event) => setWaitingOn(event.target.value)}
              />
            </label>
            <FollowUpHelp />
          </div>
        ) : (
          <p className="project-notes-help">A note stays informational. Change it to a follow-up when it needs a date, waiting on, or Still waiting.</p>
        )}
        <div className="row-gap wrap">
          <button type="submit" className="btn btn-primary" disabled={saving || !body.trim()}>
            {saving ? "Saving…" : "Save"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
