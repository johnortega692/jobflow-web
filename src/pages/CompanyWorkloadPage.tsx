import { useCallback, useEffect, useState } from "react";
import { CompanyWorkloadCalendar } from "../components/workload/CompanyWorkloadCalendar";
import {
  fetchCompanyManpowerActiveCrew,
  fetchCompanyManpowerActiveProjects,
  fetchCompanyManpowerWorkload,
} from "../lib/companyManpowerWorkload";
import { readOfficeTheme } from "../lib/officeTheme";
import "../field-dashboard.css";

function useOfficeDarkMode(): boolean {
  const [darkMode, setDarkMode] = useState(() => readOfficeTheme() === "dark");

  useEffect(() => {
    const sync = () => setDarkMode(readOfficeTheme() === "dark");
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    window.addEventListener("storage", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("storage", sync);
    };
  }, []);

  return darkMode;
}

export function CompanyWorkloadPage() {
  const darkMode = useOfficeDarkMode();

  const fetchWeeks = useCallback(
    (fromWeek: string, toWeek: string) => fetchCompanyManpowerWorkload(fromWeek, toWeek),
    [],
  );

  const fetchActiveCrew = useCallback(() => fetchCompanyManpowerActiveCrew(), []);
  const fetchActiveProjects = useCallback(() => fetchCompanyManpowerActiveProjects(), []);

  return (
    <div className={`field-dashboard field-dashboard--office${darkMode ? " field-dashboard--dark" : ""}`}>
      <div className="stack field-workload-page" style={{ maxWidth: 1200, margin: "0 auto" }}>
        <div>
          <h1 className="field-workload-page-title">Company workload</h1>
          <p className="field-workload-page-sub">
            Read-only calendar of planned manpower hours from all project billing plans. Use with supers to spot light
            weeks and plan hiring or pipeline.
          </p>
        </div>
        <CompanyWorkloadCalendar
          fetchWeeks={fetchWeeks}
          fetchActiveCrew={fetchActiveCrew}
          fetchActiveProjects={fetchActiveProjects}
          loadingMessage="Loading company workload…"
          darkMode={darkMode}
          showThemeToggle={false}
        />
      </div>
    </div>
  );
}
