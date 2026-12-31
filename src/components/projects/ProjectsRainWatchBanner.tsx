import { useLayoutEffect, useRef, useState } from "react";
import { RAIN_WATCH_BANNER_COLORS } from "../../lib/projectWeatherDisplay";

export type RainWatchJob = {
  id: string;
  jobNumber: string;
  jobName: string;
  label: string;
};

type Props = {
  jobs: RainWatchJob[];
  active: boolean;
  desktop?: boolean;
  heading?: string;
  onShowOnly: () => void;
  onOpen: (projectId: string) => void;
};

function RainIcon() {
  return (
    <svg
      className="projects-rain-watch-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 18a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7" />
      <path d="M11 13v2" />
      <path d="M15 13v2" />
      <path d="M11 19v2" />
      <path d="M15 19v2" />
    </svg>
  );
}

function JobBits({ job, onOpen }: { job: RainWatchJob; onOpen: (projectId: string) => void }) {
  return (
    <>
      <button type="button" title={job.jobName || "Untitled job"} onClick={() => onOpen(job.id)}>
        <span className="projects-rain-watch-job">{job.jobNumber}</span>
        <span className="projects-rain-watch-name">{job.jobName || "Untitled job"}</span>
      </button>
      <span className="projects-rain-watch-detail">{job.label}</span>
    </>
  );
}

export function ProjectsRainWatchBanner({ jobs, active, desktop = false, heading, onShowOnly, onOpen }: Props) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(jobs.length);
  const [fitEpoch, setFitEpoch] = useState(0);
  const jobsKey = jobs.map((job) => `${job.id}:${job.jobName}:${job.label}`).join("|");

  useLayoutEffect(() => {
    if (!desktop) return;
    setVisibleCount(jobs.length);
  }, [desktop, jobsKey, jobs.length, active]);

  useLayoutEffect(() => {
    if (!desktop) return;
    const row = rowRef.current;
    if (!row) return;
    if (visibleCount > 1 && row.scrollWidth > row.clientWidth + 1) {
      setVisibleCount((count) => count - 1);
    }
  }, [desktop, visibleCount, jobsKey, active, fitEpoch]);

  useLayoutEffect(() => {
    if (!desktop) return;
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(() => {
      setVisibleCount(jobs.length);
      setFitEpoch((value) => value + 1);
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [desktop, jobs.length]);

  if (!jobs.length) return null;

  if (!desktop) {
    return (
      <div
        className="projects-rain-watch"
        role="status"
        style={{
          background: RAIN_WATCH_BANNER_COLORS.background,
          color: RAIN_WATCH_BANNER_COLORS.color,
          borderColor: RAIN_WATCH_BANNER_COLORS.border,
        }}
      >
        <div className="projects-rain-watch-copy">
          <p className="projects-rain-watch-title">Rain watch</p>
          <ul className="projects-rain-watch-jobs">
            {jobs.map((job) => (
              <li key={job.id}>
                <button type="button" onClick={() => onOpen(job.id)}>
                  <span className="projects-rain-watch-job">{job.jobNumber}</span> {job.jobName || "Untitled job"}
                </button>
                <span className="projects-rain-watch-detail">{job.label}</span>
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          className={`projects-rain-watch-action${active ? " projects-rain-watch-action--on" : ""}`}
          style={{
            background: RAIN_WATCH_BANNER_COLORS.actionBackground,
            color: RAIN_WATCH_BANNER_COLORS.actionColor,
          }}
          aria-pressed={active}
          onClick={onShowOnly}
        >
          Show only these
        </button>
      </div>
    );
  }

  const hiddenCount = Math.max(0, jobs.length - visibleCount);
  const actionLabel = active ? `Showing ${jobs.length}` : hiddenCount > 0 ? `+${hiddenCount} more` : "Show jobs";

  return (
    <div className="projects-rain-watch projects-rain-watch--bar" role="status">
      <div className="projects-rain-watch-label">
        <RainIcon />
        <span>{heading || "Rain today"}</span>
      </div>
      <div className="projects-rain-watch-line" ref={rowRef}>
        {jobs.slice(0, visibleCount).map((job) => (
          <div className="projects-rain-watch-item" key={job.id}>
            <JobBits job={job} onOpen={onOpen} />
          </div>
        ))}
      </div>
      <button
        type="button"
        className={`projects-rain-watch-more${active ? " projects-rain-watch-more--on" : ""}`}
        aria-pressed={active}
        onClick={onShowOnly}
      >
        {actionLabel}
      </button>
    </div>
  );
}
