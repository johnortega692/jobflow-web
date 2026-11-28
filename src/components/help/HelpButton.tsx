import { useHelpFrame } from "./HelpFrame";

type Props = {
  helpId: string;
};

export function HelpButton({ helpId }: Props) {
  const { openId, toggle } = useHelpFrame();
  const open = openId === helpId;
  return (
    <button
      type="button"
      className={`help-button${open ? " is-on" : ""}`}
      aria-label="Help"
      aria-expanded={open}
      title="Help"
      onClick={() => toggle(helpId)}
    >
      ?
    </button>
  );
}
