type Props = {
  label: string;
  disabled?: boolean;
  onClick: () => void;
};

export function EditNoteButton({ label, disabled, onClick }: Props) {
  return (
    <button
      type="button"
      className="btn btn-ghost btn-icon btn-small project-notes-edit-btn"
      aria-label={`Edit “${label}”`}
      title="Edit"
      disabled={disabled}
      onClick={onClick}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    </button>
  );
}
