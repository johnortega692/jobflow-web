import type { RacLevel } from "../../lib/aha/types";

const RAC_WORDS: Record<RacLevel, string> = {
  E: "Extremely high",
  H: "High",
  M: "Moderate",
  L: "Low",
};

type Props = {
  level: RacLevel;
  size: 30 | 36 | 48;
};

export function RacBadge({ level, size }: Props) {
  return (
    <span
      className={`aha-rac aha-rac--${size} aha-rac--${level}`}
      aria-label={`RAC ${level}, ${RAC_WORDS[level]}`}
    >
      {level}
    </span>
  );
}
