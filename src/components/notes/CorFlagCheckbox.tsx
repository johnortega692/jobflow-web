type Props = {
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
};

export function CorFlagCheckbox({ on, disabled, onToggle }: Props) {
  return (
    <label className="project-notes-cor-check" title="Turn on to add a COR badge. An open COR note shows in Needs attention.">
      <input type="checkbox" checked={on} disabled={disabled} onChange={onToggle} />
      COR badge
    </label>
  );
}
