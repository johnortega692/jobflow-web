import { useMemo } from "react";
import { SavedNameCombobox } from "./GcNameCombobox";
import type { ArchitectEntry } from "../../types/contactDirectory";

type Props = {
  id: string;
  value: string;
  directory: ArchitectEntry[];
  className?: string;
  flash?: boolean;
  filledNotice: boolean;
  saving?: boolean;
  saveError?: string | null;
  onValueChange: (name: string) => void;
  onPick: (name: string) => void;
  onUndo: () => void;
  onSave: () => void;
};

function streetSegment(address: string): string {
  const line = address.split(/\r?\n/, 1)[0] ?? "";
  return line.split(",")[0]?.trim() ?? "";
}

export function ArchitectNameCombobox({ directory, saving = false, saveError, onSave, value, ...props }: Props) {
  const entries = useMemo(
    () =>
      directory
        .filter((entry) => entry.company.trim())
        .map((entry) => ({ name: entry.company, meta: streetSegment(entry.address) })),
    [directory],
  );
  const company = value.trim();
  const alreadySaved = entries.some((entry) => entry.name.trim().toLowerCase() === company.toLowerCase());
  const canSave = Boolean(company) && !alreadySaved;
  return (
    <>
      <SavedNameCombobox
        {...props}
        value={value}
        entries={entries}
        listLabel="Saved architects"
        emptyText="No saved architect matches."
        toggleLabel="Show saved architects"
        filledText="Filled address from saved architect."
        onSaveNew={canSave ? onSave : undefined}
        savingNew={saving}
        saveLabel={`Save “${company}”`}
      />
      {canSave ? (
        <button type="button" className="job-info-text-link" onClick={onSave} disabled={saving}>
          {saving ? "Saving…" : `Save “${company}”`}
        </button>
      ) : null}
      {saveError ? <p className="job-info-gc-filled">{saveError}</p> : null}
    </>
  );
}
